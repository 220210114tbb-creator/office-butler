/* =========================================================================
   办公小管家 · 全局搜索（Ctrl/Cmd + K）
   -------------------------------------------------------------------------
   统一搜：功能入口 / 同事 / 公告 / 审批 / 资源 / 菜品 / 健身房 / 机器人任务。
   设置页写了快捷键，这里把它真正做出来（桌面上 Ctrl+K、Cmd+K，手机端点搜索框）。
   ========================================================================= */

const Search = {
  q: '',
  recent: [],
  _index: null,
  _loading: false,

  init() {
    try {
      this.recent = JSON.parse(localStorage.getItem('officebuddy.search.recent') || '[]');
    } catch (e) { this.recent = []; }
  },

  saveRecent(q) {
    q = (q || '').trim();
    if (!q || q.length < 1) return;
    this.recent = [q].concat(this.recent.filter(x => x !== q)).slice(0, 8);
    try { localStorage.setItem('officebuddy.search.recent', JSON.stringify(this.recent)); } catch (e) { }
  },

  clearRecent() {
    this.recent = [];
    try { localStorage.removeItem('officebuddy.search.recent'); } catch (e) { }
  },

  /** 打开搜索页（保留当前页面，返回时能回去） */
  open() {
    App.go('/search');
  },

  /** 构建索引：先用已加载的数据，缺的异步补齐 */
  index() {
    // 注意：这些数据都是普通脚本里的顶层 const/let（词法作用域），
    // 不会挂到 window 上，所以必须按名字直接取，不能用 window.XXX。
    const g = (fn, dflt) => { try { const v = fn(); return v == null ? dflt : v; } catch (e) { return dflt; } };
    const feats = g(() => SEARCH_FEATURES, []);
    const bz = g(() => BZ, null);
    const notice = g(() => BZ_NOTICE, { list: null });
    const foods = g(() => FOOD_CATALOG, []);
    const gyms = g(() => GYM_ROOMS, []);
    const robots = g(() => ROBOTS, []);

    const idx = [];
    const T = (t, name, sub, to, icon, extra) => idx.push({ t, name: name || '', sub: sub || '', to, icon, kw: extra || '' });

    // 1) 功能入口
    feats.forEach(f => T('功能', f.name, f.sub || '', f.to, f.icon, f.kw));

    // 2) 同事（通讯录）
    const org = bz && bz.org;
    if (org && org.depts) {
      org.depts.forEach(d => (d.members || []).forEach(m => {
        T('同事', m.name, `${d.name} · ${m.title || ''}`, '/contacts?who=' + m.id, '👤', `${m.seat || ''} ${m.id || ''} ${d.name}`);
      }));
    }

    // 3) 公告
    const nl = notice && notice.list;
    if (nl && nl.items) {
      nl.items.forEach(n => T('公告', n.title, `${n.cat} · ${n.author} · ${n.date || ''}`, '/notice/' + n.id, '📢', n.cat));
    }

    // 4) 审批
    const ap = (bz && bz.apAll) || [];
    ap.forEach(a => T('审批', a.title, `${a.typeName || a.name} · ${a.statusText || a.status}`, '/approval/detail?id=' + a.id, a.icon || '📄', a.name));

    // 5) 资源
    const res = bz && bz.res;
    if (res && res.items) {
      res.items.forEach(r => T('资源', r.name, `${r.floor} · 容纳 ${r.cap} 人 · ${r.gear || ''}`, '/book', '📅', r.typeName || ''));
    }

    // 6) 菜品
    foods.forEach(f => T('菜品', f.name, `${f.desc || ''} · ${U.money(f.price)}`, '/food', '🍽️', f.cat));

    // 7) 健身房
    gyms.forEach(gr => T('健身房', gr.name, `${gr.floor} · ${gr.area} · 容纳 ${gr.cap} 人`, '/gym/room?id=' + gr.id, '🏋️', (gr.gear || '') + ' ' + (gr.type || '')));

    // 8) 机器人
    robots.forEach(r => T('机器人', r.name, `${r.kind} · 电量 ${r.battery}%`, '/robot', '🤖', r.task || ''));

    this._index = idx;
    return idx;
  },

  /** 执行搜索 */
  run(q) {
    q = (q || '').trim().toLowerCase();
    // 即使没关键词也要先把索引建起来（空态要显示各类别条数）
    const idx = this._index || this.index();
    if (!q) return [];
    const hits = [];
    idx.forEach(it => {
      const hay = (it.name + ' ' + it.sub + ' ' + it.kw + ' ' + it.t).toLowerCase();
      let score = -1;
      if (it.name.toLowerCase() === q) score = 100;
      else if (it.name.toLowerCase().startsWith(q)) score = 80;
      else if (it.name.toLowerCase().includes(q)) score = 60;
      else if (hay.includes(q)) score = 30;
      if (score > 0) hits.push({ it, score });
    });
    // 类型聚合后按分数排序，同类型保持原始顺序
    hits.sort((a, b) => b.score - a.score);
    // 每类最多 6 条，避免一类刷屏
    const per = {};
    return hits.filter(h => {
      per[h.it.t] = (per[h.it.t] || 0) + 1;
      return per[h.it.t] <= 6;
    }).map(h => h.it);
  },

  /** 预热数据（打开搜索页时调用，加载完通知页面刷新） */
  async warm(onDone) {
    if (this._loading) { if (onDone) onDone(); return; }
    this._loading = true;
    const tasks = [];
    try {
      if (window.Biz) {
        if (!BZ.org) tasks.push(Biz.org().then(o => { BZ.org = o; }).catch(() => { }));
        if (!BZ_NOTICE.list) tasks.push(Biz.noticeList('all').then(o => { BZ_NOTICE.list = o; }).catch(() => { }));
        if (!BZ.apAll) tasks.push(Biz.apList('all').then(o => { BZ.apAll = o.items || []; }).catch(() => { }));
        if (!BZ.res) tasks.push(Biz.res('all', U.today()).then(o => { BZ.res = o; }).catch(() => { }));
      }
    } catch (e) { }
    try { await Promise.all(tasks); } catch (e) { }
    this._loading = false;
    this.index();
    if (onDone) onDone();
  }
};

/* ------------------------------------------------------------ 搜索页 */

let searchQ = '';

PAGES.search = {
  tab: false,
  view(sub, query) {
    // 支持 #/search?q=牛肉面 深链（分享 / 桌面快捷入口也能直达结果）
    if (query && typeof query.q === 'string' && query.q) searchQ = query.q;
    Search.init();
    const q = searchQ;
    const results = Search.run(q);
    const grouped = [];
    results.forEach(r => {
      let g = grouped.find(x => x.name === r.t);
      if (!g) { g = { name: r.t, items: [] }; grouped.push(g); }
      g.items.push(r);
    });

    // 索引概况：让空态不只是一整屏留白
    const idx = Search._index || [];
    const cnt = t => idx.filter(x => x.t === t).length;
    const cats = [
      { t: '功能', i: '⚡', d: '入口直达', to: '/services' },
      { t: '同事', i: '👤', d: '按名字找人', to: '/contacts' },
      { t: '公告', i: '📢', d: '制度与通知', to: '/notice' },
      { t: '审批', i: '🧾', d: '单据与流程', to: '/approval' },
      { t: '资源', i: '📅', d: '会议室与车', to: '/book' },
      { t: '菜品', i: '🍱', d: '今天吃什么', to: '/food' }
    ].filter(c => cnt(c.t) > 0);

    return {
      tab: false,
      html: `
      <div class="page no-tab">
        <div class="srch-head">
          <button class="srch-back" data-act="srchClose" aria-label="返回">‹</button>
          <div class="srch-input">
            <span>🔍</span>
            <input id="srch-q" placeholder="搜同事 / 公告 / 审批 / 资源 / 菜品 / 机器人" value="${U.escape(q)}" autocomplete="off">
            ${q ? '<button data-act="srchClear" aria-label="清空">✕</button>' : ''}
          </div>
        </div>

        <div class="wrap" style="padding-top:4px">
          ${!q ? `
            ${Search.recent.length ? `
              <div class="section-title" style="padding-left:4px">最近搜索<span class="more" data-act="srchClearRecent">清空</span></div>
              <div class="flex" style="flex-wrap:wrap;gap:7px">
                ${Search.recent.map(x => `<button class="chip tap" style="min-height:34px;padding:7px 13px" data-act="srchPick" data-v="${U.escape(x)}">${U.escape(x)}</button>`).join('')}
              </div>` : ''}

            <div class="section-title" style="padding-left:4px;margin-top:14px">按类别找<span class="more">已索引 ${idx.length} 条</span></div>
            <div class="srch-cats">
              ${cats.map(c => `
                <button class="srch-cat tap" data-act="goTo" data-to="${c.to}">
                  <i>${c.i}</i>
                  <b>${c.t}</b>
                  <span>${c.d} · ${cnt(c.t)}</span>
                </button>`).join('')}
            </div>

            <div class="section-title" style="padding-left:4px;margin-top:14px">试试搜这些</div>
            <div class="flex" style="flex-wrap:wrap;gap:7px">
              ${['会议室', '年假', '报销', '王', '牛肉面', '跑步机', '公告'].map(x =>
        `<button class="chip tap" style="min-height:34px;padding:7px 13px" data-act="srchPick" data-v="${x}">${x}</button>`).join('')}
            </div>
            <div class="srch-tip">桌面端按 <b>Ctrl / ⌘ + K</b> 随时唤起搜索 · Esc 退出</div>
          ` : ''}

          ${q && !results.length ? `
            <div class="empty">${Mascot.empty()}
              <div>没有找到「${U.escape(q)}」</div>
              <div class="f11" style="margin-top:6px">换个关键词试试，或直接进功能入口</div>
              <div class="flex" style="flex-wrap:wrap;gap:7px;justify-content:center;margin-top:10px">
                <button class="btn sm ghost" data-act="srchPick" data-v="会议室">会议室</button>
                <button class="btn sm ghost" data-act="srchPick" data-v="年假">年假</button>
                <button class="btn sm ghost" data-act="srchClear">清空</button>
              </div>
            </div>` : ''}

          ${q && results.length ? `
            <div class="srch-sum">找到 <b>${results.length}</b> 条与「${U.escape(q)}」相关的内容</div>` : ''}

          ${grouped.map(g => `
            <div class="section-title" style="padding-left:4px">${g.name}<span class="more">${g.items.length} 条</span></div>
            ${g.items.map(r => `
              <div class="card srch-row tap" data-act="srchGo" data-to="${r.to}" data-q="${U.escape(q)}">
                <div class="srch-ic">${r.icon || '•'}</div>
                <div style="flex:1;min-width:0">
                  <div class="f13 b8" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${U.escape(r.name)}</div>
                  <div class="f11 sub" style="margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${U.escape(r.sub)}</div>
                </div>
                <span class="srch-tag">${r.t}</span>
              </div>`).join('')}
          `).join('')}
        </div>
      </div>`,
      mount() {
        Search.init();
        const input = document.getElementById('srch-q');
        if (!input) return;
        // 自动聚焦（桌面端）
        setTimeout(() => { try { input.focus(); } catch (e) { } }, 60);
        let timer = null;
        input.addEventListener('input', () => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            searchQ = input.value;
            App.refresh(true);
            const el = document.getElementById('srch-q');
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          }, 180);
        });
        input.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            searchQ = input.value;
            Search.saveRecent(searchQ);
            App.refresh(true);
          }
        });
        // 首次进入预热索引（通讯录 / 公告 / 审批 / 资源多为异步数据）
        if (!Search._warmed) {
          Search._warmed = true;
          Search.warm(() => App.refresh(true));
        }
      }
    };
  }
};

ACT.srchPick = function (el) {
  searchQ = el.dataset.v;
  Search.saveRecent(searchQ);
  App.refresh(true);
};

ACT.srchClear = function () {
  searchQ = '';
  App.refresh(true);
};

ACT.srchClearRecent = function () {
  Search.clearRecent();
  UI.toast('已清空最近搜索');
  App.refresh(true);
};

ACT.srchGo = function (el) {
  Search.saveRecent(el.dataset.q || searchQ);
  App.go(el.dataset.to);
};

ACT.srchClose = function () {
  // 返回上一页：优先浏览器历史
  if (history.length > 1) history.back();
  else App.go('/home');
};

ACT.srchOpen = function () {
  Search.open();
};

/* ------------------------------------------------------------ 快捷键 */

document.addEventListener('keydown', e => {
  const isK = (e.key === 'k' || e.key === 'K');
  if ((e.ctrlKey || e.metaKey) && isK) {
    e.preventDefault();
    Search.open();
    return;
  }
  // 在搜索页按 Esc 退出
  if (e.key === 'Escape' && location.hash.indexOf('/search') >= 0) {
    ACT.srchClose();
  }
});

/* 功能索引（搜索「功能」分类用） */
window.SEARCH_FEATURES = [
  { name: '健身房预约', to: '/gym', icon: '🏋️', sub: '3D 看房 · 房间时段预约', kw: '健身 运动 预约 3D' },
  { name: '资源预约', to: '/book', icon: '📅', sub: '会议室 / 车辆 / 工位 / 设备', kw: '会议室 车辆 工位 车位' },
  { name: '我的预约', to: '/book/mine', icon: '📋', sub: '进行中 / 历史', kw: '我的 预约 记录' },
  { name: '审批中心', to: '/approval', icon: '✅', sub: '请假 / 报销 / 用印 / 采购', kw: '审批 请假 报销 采购' },
  { name: '发起审批', to: '/approval/new', icon: '📝', sub: '新建一张单子', kw: '发起 申请 新建' },
  { name: '工单报修', to: '/ticket', icon: '🛠️', sub: 'IT / 物业 / 设备报修', kw: '报修 工单 IT 维修' },
  { name: '公司公告', to: '/notice', icon: '📢', sub: '制度 / 人事 / 活动 / 紧急', kw: '公告 通知' },
  { name: '企业通讯录', to: '/contacts', icon: '👤', sub: '按部门找人', kw: '通讯录 同事 找人' },
  { name: '食堂点餐', to: '/food', icon: '🍱', sub: '今日菜单 · 外卖式点餐', kw: '食堂 点餐 外卖 菜单' },
  { name: '我的订单', to: '/food/orders', icon: '🧾', sub: '取餐码 / 订单进度', kw: '订单 取餐' },
  { name: '待办', to: '/todo', icon: '📌', sub: '审批 / 公告 / 工单 / 预约', kw: '待办 待处理' },
  { name: '数据看板', to: '/dashboard', icon: '📊', sub: '预约 / 审批 / 工单统计', kw: '看板 统计 数据' },
  { name: '机器人调度', to: '/robot', icon: '🤖', sub: '配送 / 巡检 / 清洁', kw: '机器人 调度 配送' },
  { name: '班车', to: '/bus', icon: '🚌', sub: '线路 / 到站时间', kw: '班车 通勤' },
  { name: '访客邀请', to: '/visitor', icon: '🎫', sub: '通行码 / 访客登记', kw: '访客 邀请 通行码' },
  { name: '我的资料', to: '/me', icon: '🪪', sub: '头像 / 部门 / 工位', kw: '资料 头像 个人' },
  { name: '设置', to: '/settings', icon: '⚙️', sub: '主题 / 字号 / 通知', kw: '设置 主题 字号' },
  { name: '帮助与反馈', to: '/help', icon: '❓', sub: '常见问题 / 联系 IT', kw: '帮助 反馈 FAQ' }
];
