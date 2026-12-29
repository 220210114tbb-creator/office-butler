/* =========================================================================
   办公小管家 · 路由与应用启动
   ========================================================================= */

/** 详情类路由：一律隐藏底部五页签与语音球（避免压住"预约 / 同意 / 提交"等主按钮） */
const DETAIL_ROUTES = {
  gym: s => s === 'room',
  bus: s => s === 'line',                 // 班车线路详情：全屏看线路图
  meeting: s => s === 'room',             // 会议室 3D 预览：全屏，不放页签
  approval: s => ['new', 'detail', 'form'].includes(s),
  ticket: s => ['new', 'detail'].includes(s),
  book: s => ['detail', 'new'].includes(s),
  notice: s => !!s,                       // 公告详情 / 发布
  settings: s => !!s,
  search: () => true,
  avatarAudit: () => true
};

const App = {
  _scroll: 0,
  _stack: [],          // 走过来的路由栈：用来判断这一下是"进"还是"退"
  _key: '',            // 上一页的页面 key（外卖过渡动画要判断从哪儿进来）
  _route: '',          // 当前路由（用来记住每一页滚到哪儿）
  _scrollMem: {},      // 路由 -> 滚动位置：返回时回到离开时的那一屏

  /**
   * 跳转。
   * 以前点"当前所在的页签"也会走一次 render()，整页 DOM 被拆掉重建，
   * 视觉上就是一次闪屏。现在同路由默认什么都不做，只把列表带回顶部（各家 App 的惯例）；
   * 确实需要重建的场合（比如派单成功后要刷新状态）传 second=true。
   */
  go(path, force) {
    if (location.hash !== '#' + path) {
      location.hash = '#' + path;
      return;
    }
    if (force) { this.refresh(true); return; }
    const el = document.getElementById('app');
    if (el && el.scrollTop > 4) {
      try { el.scrollTo({ top: 0, behavior: 'smooth' }); }
      catch (e) { el.scrollTop = 0; }
    }
  },

  /** 重渲染（保留滚动位置） */
  refresh(keepScroll) {
    const el = document.getElementById('app');
    this._scroll = keepScroll ? el.scrollTop : 0;
    this.render();
  },

  /* ---------------------------------------------------------------
     转场：同一个路由栈里，往前压栈＝进、往回弹栈＝退，
     刷新（路由没变）不播动画，免得每次点按钮整页都在动
     --------------------------------------------------------------- */
  nav(route) {
    const st = this._stack;
    const i = st.lastIndexOf(route);
    if (i >= 0 && i === st.length - 1) return 'same';   // 栈空时 lastIndexOf 也是 -1，必须连 i 一起判
    if (i >= 0) {
      st.length = i + 1;
      return 'back';
    }
    st.push(route);
    if (st.length > 24) st.shift();
    return 'fwd';
  },

  /**
   * 每类页面配一种最合适的进场方式：
   *   tab   —— 底部页签之间平级切换：淡入 + 轻微上浮
   *   push  —— 进入详情：从右侧推入
   *   pop   —— 返回：从左侧回推
   *   sheet —— 下单确认/订单详情：像抽屉一样从底部升起
   *   fade  —— 登录注册：淡入缩放
   */
  animKind(key, sub, dir) {
    if (dir === 'same') return '';
    if (key === 'login' || key === 'register') return 'fade';
    if (key === 'taxi') return dir === 'back' ? 'pop' : 'sheet';
    const page = PAGES[key] || PAGES.home;
    const isDetail = !!(DETAIL_ROUTES[key] && DETAIL_ROUTES[key](sub));
    // 落到五个主页面：不管进退都按"页签切换"走，来回都顺
    if (page.tab && !isDetail) return 'tab';
    if (key === 'food' && (sub === 'checkout' || sub === 'order')) return 'sheet';
    return dir === 'back' ? 'pop' : 'push';
  },

  /* 外卖平台的"推门进店"过场：一眼知道进了食堂，顺带把营业状态说清楚 */
  foodGate() {
    const phone = document.querySelector('.phone');
    if (!phone || document.getElementById('food-gate')) return;
    const openN = (window.SHOPS ? SHOPS.filter(s => Shop.open(s)).length : 0);
    const open = openN > 0;
    const g = document.createElement('div');
    g.id = 'food-gate';
    g.className = 'food-gate' + (open ? '' : ' is-closed');
    g.innerHTML = `
      <div class="fg-glow"></div>
      <div class="fg-steam"><i></i><i></i><i></i></div>
      <div class="fg-box">
        <div class="fg-art">${Mascot.art('food')}</div>
        <div class="fg-name">饿死了么</div>
        <div class="fg-slogan">${open ? `附近 ${openN} 家店在营业，先挑一家？` : '后厨这会儿都熄着火，先逛逛菜单吧'}</div>
        <div class="fg-bar"><i></i></div>
        <div class="fg-chip">${open ? `🍚 ${openN} 家营业 · ${Ops.phaseText()}` : '🕘 非营业时段 · 可逛可加购'}</div>
      </div>`;
    phone.appendChild(g);
    let dead = false;
    const kill = () => {
      if (dead) return;
      dead = true;
      g.classList.add('out');
      setTimeout(() => g.remove(), 420);
    };
    g.addEventListener('click', kill);
    setTimeout(kill, 1050);
  },

  parse() {
    const raw = (location.hash || '#/home').replace(/^#/, '');
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    const q = {};
    if (qs) {
      qs.split('&').forEach(pair => {
        const [k, v] = pair.split('=');
        if (k) q[decodeURIComponent(k)] = decodeURIComponent(v || '');
      });
    }
    return { key: parts[0] || 'home', sub: parts[1] || '', q };
  },

  render() {
    // 清理上一页的定时器与动画帧
    UI.clearTimers();
    if (window._raf) {
      cancelAnimationFrame(window._raf);
      window._raf = null;
    }

    // 主题 / 圆角 / 动效：每次渲染前同步到 <html>，任何入口进入都保持一致
    // 预览用：index.html?appearance=dark 可临时覆盖深浅色（不写回本地设置）
    if (!this._apDone) {
      this._apDone = true;
      try {
        const ap = new URLSearchParams(location.search).get('appearance');
        if (ap === 'light' || ap === 'dark' || ap === 'system') Store.s.settings.appearance = ap;
      } catch (e) { }
    }
    if (window.Settings) Settings.apply();

    let { key, sub, q } = this.parse();
    // 未登录守卫：非登录/注册页一律回登录页（防直接改 hash 绕过）
    if (!Accounts.current() && key !== 'login' && key !== 'register') {
      key = 'login'; sub = ''; q = {};
    }
    const page = PAGES[key] || PAGES.home;
    const el = document.getElementById('app');

    /* 判断这一下是"进 / 退 / 刷新"，据此挑转场动作 */
    const route = (location.hash || '#/home').replace(/^#/, '') || '/home';
    const dir = this.nav(route);
    const kind = dir === 'same' ? '' : this.animKind(key, sub, dir);
    this._lastAnim = kind || dir;   // 留给回归脚本判断这一下用的是什么转场
    const prevKey = this._key;
    // 离开前记住这一页滚到哪儿，返回时还原；进新页一律从顶部开始
    if (dir !== 'same' && this._route) this._scrollMem[this._route] = el.scrollTop;
    const targetTop = dir === 'same' ? (this._scroll || 0)
      : dir === 'back' ? (this._scrollMem[route] || 0)
        : 0;

    let result;
    try {
      result = page.view(sub, q) || { html: '' };
      // 兜底：页面若误返回字符串，包一层，免得 innerHTML 被写成字面量 undefined
      if (typeof result === 'string') result = { html: result };
      if (!result.html) result.html = '';
    } catch (err) {
      console.error(err);
      result = {
        html: `<div class="page no-tab"><div class="empty">${Mascot.empty()}<div>页面加载出错了</div>
               <button class="btn sm mt12" onclick="location.reload()">重新加载</button></div></div>`
      };
    }

    /* 旧页留一张"残影"叠在新页下面，一进一出才有推拉的方向感；
       3D 页面里的 canvas 克隆出来是空白，会把残影变成一张白纸，
       所以先把原画布的像素刷进克隆体，3D 页也能正常退场 */
    const oldPage = kind ? el.querySelector('.page') : null;
    const oldTop = el.scrollTop;
    let ghost = null;
    if (oldPage && kind !== 'fade') {
      ghost = oldPage.cloneNode(true);
      const srcCv = oldPage.querySelectorAll('canvas');
      const dstCv = ghost.querySelectorAll('canvas');
      srcCv.forEach((c, i) => {
        const d = dstCv[i];
        if (!d || !c.width || !c.height) return;
        try {
          d.width = c.width;
          d.height = c.height;
          d.getContext('2d').drawImage(c, 0, 0);
        } catch (e) { }
      });
      // 残影只是"一张会动的图"：去掉所有 id，别让 document.getElementById 抓到它
      ghost.removeAttribute('id');
      ghost.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      ghost.setAttribute('aria-hidden', 'true');
      ghost.inert = true;
    }

    el.innerHTML = result.html;
    // 直接跳，别让 scroll-behavior:smooth 把"恢复到上次位置"演成一段滚动动画
    const _sb = el.style.scrollBehavior;
    el.style.scrollBehavior = 'auto';
    el.scrollTop = targetTop;
    el.style.scrollBehavior = _sb;

    const pageEl = el.querySelector('.page');
    // 首屏（启动图 → 第一页）没有旧页可参照，不做推拉，只淡入一次
    const firstPaint = !this._painted;
    if (pageEl && kind && !firstPaint) {
      pageEl.classList.add('pg-in-' + kind);
      setTimeout(() => pageEl.classList.remove('pg-in-' + kind), 520);
    }
    if (pageEl && firstPaint) {
      this._painted = true;
      pageEl.classList.add('pg-first');
      setTimeout(() => pageEl.classList.remove('pg-first'), 460);
    }
    if (ghost && pageEl) {
      // 残影挂在视口上（不是滚动容器里），页面滚到哪都能原样盖住；
      // 克隆整页再往上偏移 oldTop，看到的就是用户离开时的那一屏
      const ar = el.getBoundingClientRect();
      const wrap = document.createElement('div');
      wrap.className = 'pg-ghost-wrap pg-out-' + kind;
      wrap.style.cssText = `left:${ar.left}px;top:${ar.top}px;width:${ar.width}px;height:${ar.height}px`;
      ghost.className += ' pg-ghost';
      ghost.style.top = (-oldTop) + 'px';
      wrap.appendChild(ghost);
      (document.querySelector('.phone') || document.body).appendChild(wrap);
      setTimeout(() => wrap.remove(), 470);
    }

    // 横向卡片条 / 轮播：渲染完立刻挂上，鼠标拖拽与自动切换才有反应
    if (window.ScrollX) {
      try { ScrollX.bind(el); } catch (e) { console.error(e); }
    }
    if (window.Carousel) {
      try { Carousel.bind(el); } catch (e) { console.error(e); }
    }

    // 页面标识：自适应样式按页面做分栏（如点单/消息在平板走两列）
    el.dataset.page = key;
    el.dataset.sub = sub || '';

    // 底部导航只在五个主页面出现；详情页由 DETAIL_ROUTES 统一拦掉
    const tabbar = document.getElementById('tabbar');
    let tabKey = result.tab === undefined ? page.tab : result.tab;
    if (tabKey && DETAIL_ROUTES[key] && DETAIL_ROUTES[key](sub)) tabKey = false;
    if (tabKey) {
      tabbar.style.display = '';
      document.querySelectorAll('.tab').forEach(t => {
        t.classList.toggle('on', t.dataset.tab === tabKey);
      });
    } else {
      tabbar.style.display = 'none';
    }

    // 详情页：底部安全区加厚，内容不被屏幕圆角/手势条切掉
    el.classList.toggle('is-detail', !tabKey);

    // 语音助手悬浮键只在主页面出现，避免遮挡内页表单
    const vfab = document.getElementById('voice-fab');
    if (vfab) vfab.style.display = tabKey ? 'grid' : 'none';

    if (typeof result.mount === 'function') {
      try {
        result.mount();
      } catch (e) {
        console.error(e);
      }
    }

    // 消息红点与业务事件保持同步
    if (window.BizFeed) {
      try { syncMsgDot(); } catch (e) { }
    }

    // 从别的模块进外卖：先走一段"推门进食堂"的过场，顺带提示今天开不开灶
    if (key === 'food' && !sub && prevKey && prevKey !== 'food' && dir === 'fwd' && window.Ops) {
      try { this.foodGate(); } catch (e) { console.error(e); }
    }
    this._key = key;
    this._route = route;

    // 记录浏览历史深度，供返回使用
    this.depth = (this.depth || 0) + 1;
  },

  boot() {
    const el = document.getElementById('app');
    el.innerHTML = `
      <div style="height:100%;display:grid;place-items:center;text-align:center">
        <div>
          <div style="width:110px;margin:0 auto;animation:bob 2s ease-in-out infinite">${Mascot.art('me')}</div>
          <div style="margin-top:10px;font-weight:900;font-size:16px;letter-spacing:1px">办公小管家</div>
          <div class="f11 sub" style="margin-top:4px">正在唤醒你的公司生活管家…</div>
        </div>
      </div>`;

    Store.init().then((r) => {
      if (r && r.needLogin) {
        // 未登录：强制进入登录页
        location.hash = '#/login';
      }
      this.render();
      // 奖品库异步同步（不阻塞首屏；失败自动回退内置库）
      if (window.Prizes) Prizes.load().catch(() => { });
    }).catch(err => {
      console.error(err);
      Store.s = seedState();
      this.render();
    });
  }
};

/* 底部导航 */
ACT.tabTo = function (el) {
  App.go(el.dataset.to);
};

window.addEventListener('hashchange', () => App.render());
window.addEventListener('load', () => App.boot());

/* 安卓返回键 / 浏览器返回：交给 history 处理，无需额外逻辑 */

/* 避免双指缩放导致的布局错乱（桌面端） */
document.addEventListener('gesturestart', e => e.preventDefault());
