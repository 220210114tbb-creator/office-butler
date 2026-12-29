/* =========================================================================
   页面：首页 / 全部服务 / 消息 / 我的
   ========================================================================= */

var PAGES = PAGES || {};

/* ---------------------------------------------------------- 公共组件 */
function navBar(title, opts) {
  opts = opts || {};
  return `
    <div class="nav">
      <button class="back" data-act="${opts.backAct || 'back'}" aria-label="返回">${Icon.back}</button>
      <h1>${title}</h1>
      ${opts.sub ? `<span class="sub">${opts.sub}</span>` : ''}
      <div class="right">${opts.right || ''}</div>
    </div>`;
}

function pageHead(title, sub, icon) {
  return `
    <div class="phead">
      <svg class="cloud c1" style="top:20px;left:-10px;width:100px" viewBox="0 0 120 60">
        <ellipse cx="42" cy="38" rx="30" ry="16" fill="#fff" opacity=".9"/>
        <ellipse cx="72" cy="30" rx="24" ry="18" fill="#fff" opacity=".9"/>
        <ellipse cx="94" cy="40" rx="18" ry="12" fill="#fff" opacity=".85"/>
      </svg>
      <div style="position:relative;z-index:2">
        <div class="phead-brand">${CFG.company.toUpperCase()}</div>
        <h1>${title}</h1>
        <p>${sub}</p>
      </div>
      <div class="ph-art">${icon ? Mascot.art(icon) : ''}</div>
    </div>`;
}

ACT.back = function () {
  if (history.length > 1) history.back();
  else location.hash = '#/home';
};

/* ------------------------------------------------------------- 首页 */

/* 首页 11 宫格：高频入口一屏摆完，其余收进「全部服务」 */
const HOME_TILES = [
  { to: '/food', kind: 'food', img: 'food', t: '饿死了么', s: '点餐 · 取餐 · 送工位', bg: ['#FFF3CC', '#FFD96B'] },
  { to: '/punch', kind: 'punch', img: 'punch', t: '打卡通勤', s: '上下班打卡 · 考勤', bg: ['#E4F3FC', '#BFE3F7'] },
  { to: '/express', kind: 'express', img: 'express', t: '快递小飞侠', s: '机器人代拿 · 送到工位', bg: ['#FDF1E4', '#F7DCBE'], badge: 'exp' },
  { to: '/robot', kind: 'robot', img: 'robot', t: '宇树机器人', s: '巡检 · 配送 · 迎宾', bg: ['#EAF1F6', '#CBDDE9'], badge: 'live' },
  { to: '/fitness', kind: 'gym', img: 'gym', t: '飓风健身房', s: '练什么 · 团课 · 3D 看房', bg: ['#EBF6E4', '#CDEAB9'] },
  { to: '/massage', kind: 'massage', img: 'massage', t: '捏捏理疗', s: '房间 + 技师 + 时段', bg: ['#FDE9EE', '#F8CBD7'] },
  { to: '/leave', kind: 'leave', img: 'leave', t: '假期小助手', s: '年假 · 调休 · 请假', bg: ['#FBF0DC', '#F3DDB4'] },
  { to: '/lottery', kind: 'lottery', img: 'lottery', t: '欧气抽奖', s: '积分抽奖 · 每日 1 次', bg: ['#FFEEDF', '#FFD3B0'] },
  { to: '/photo', kind: 'photo', img: 'photo', t: '闪电拍档', s: '工牌照 · 即拍即用', bg: ['#E8F5FB', '#C7E6F6'] },
  { to: '/meeting', kind: 'meeting', img: 'meeting', t: '会议室', s: '空闲实时 · 一键预订', bg: ['#EFEDFB', '#DAD5F4'] },
  { to: '/expense', kind: 'expense', img: 'expense', t: '报销管家', s: '发票拍照 · 进度可查', bg: ['#FDF0E6', '#F8D8C0'] }
];

ACT.goTo = function (el) { App.go(el.dataset.to); };
ACT.goMessages = function () { App.go('/messages'); };

/* --------------------------------------------------- 首页「今天」用的小工具 */

/** 时间轴条目：{ t:'09:30', title, sub, icon, to, state } */
function homeAgenda() {
  const s = Store.s;
  const out = [];
  const now = U.hhmm();

  // 1) 今天的预约（会议室 / 车辆 / 工位）——按半小时粒度，显示起止时间
  const mine = (typeof BZ !== 'undefined' && BZ.mine && BZ.mine.items) || [];
  mine.filter(b => !b.date || b.date === U.today()).forEach(b => {
    const t = String(b.slots || '').split(',')[0] || '09:00';
    const people = String(b.invitees || '').split('、').filter(Boolean).length;
    const checked = Store.s.resCheckin && Store.s.resCheckin[b.id];
    const range = b.range || (typeof bzRangeText === 'function' ? bzRangeText(b.slots) : b.slots);
    const lastSlot = String(b.slots || '').split(',').filter(Boolean).sort().pop() || t;
    const end = typeof bzSlotEnd === 'function' ? bzSlotEnd(lastSlot) : '';
    out.push({
      t, title: b.name,
      sub: `${range} · ${b.floor}${people ? ' · ' + people + ' 人' : ''}${checked ? ' · 已签到' : ''}`,
      icon: '📅', to: '/book/mine', kind: 'res', id: b.id,
      range, people, purpose: b.purpose || '', checked: !!checked,
      end: end, endMins: end ? hhmmMins(end) : 0
    });
  });

  // 2) 已约的团课
  (s.myCourses || []).forEach(cid => {
    const c = (typeof COURSES !== 'undefined' ? COURSES : []).find(x => x.id === cid);
    if (c) out.push({ t: c.time, title: c.name, sub: `${c.coach} · ${c.room}`, icon: c.icon || '🏋️', to: '/gym', kind: 'gym' });
  });

  // 3) 理疗预约
  (s.massage.my || []).forEach(m => {
    out.push({ t: m.slot || '10:00', title: m.item || '理疗', sub: `${m.room || ''} ${m.therapist || ''}`.trim(), icon: '💆', to: '/massage', kind: 'spa' });
  });

  // 4) 待我审批（按 18:00 截止倒排）
  const actAp = ((typeof BizFeed !== 'undefined' && BizFeed.items) || []).filter(i => i.action && i.type === '审批');
  if (actAp.length) {
    out.push({ t: '18:00', title: `处理 ${actAp.length} 单待审批`, sub: '超过 24 小时会升级给上级', icon: '✅', to: '/approval', warn: true });
  }

  // 5) 待确认公告
  const actNo = ((typeof BizFeed !== 'undefined' && BizFeed.items) || []).filter(i => i.action && i.type === '公告');
  if (actNo.length) out.push({ t: '17:00', title: `确认 ${actNo.length} 条公告`, sub: '未确认会持续提醒', icon: '📢', to: '/notice' });

  // 6) 下班班车（取当前时间之后最近一班）
  const nextBus = (typeof BusLive !== 'undefined') ? BusLive.homeNext() : null;
  if (nextBus) out.push({
    t: nextBus.time, title: `${nextBus.line} 班车`,
    sub: `${nextBus.stop} 上车 · ${BusLive.span(nextBus.stay)}后`, icon: '🚌', to: '/bus', kind: 'bus'
  });

  // 7) 上班/下班打卡（已发生的作为已完成节点）
  if (s.punch.todayIn) out.push({ t: s.punch.todayIn, title: '上班打卡', sub: s.punch.method || '已记录', icon: '🕘', done: true });

  return out.sort((a, b) => String(a.t).localeCompare(String(b.t)));
}

/* --------------------------------------------------- 决策点提醒（不是事件通知） */

function hhmmMins(t) {
  const [h, m] = String(t || '0:0').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** 距离下一场会 / 团课 / 理疗不到 30 分钟时，告诉员工"现在该干嘛" */
function homeNextUp(agenda) {
  const nowM = hhmmMins(U.hhmm());
  // 已签到的场次不再提醒，卡片永远只指着"下一件要做的事"；
  // 会议室按结束时间算还在进行中，团课/理疗/班车只认开始时间。
  const next = (agenda || []).find(x => !x.done && !x.checked && x.kind
    && (x.endMins ? x.endMins >= nowM : hhmmMins(x.t) >= nowM - 10));
  if (!next) return '';
  if (Store.s.settings.hideNextTip === (next.t + next.title) + '|' + U.today()) return '';
  const diff = hhmmMins(next.t) - nowM;
  if (diff > 30) return '';

  let title, sub, icon, btn = '查看';
  let action = '';
  if (next.kind === 'res') {
    const started = diff <= 0;
    const canCheck = next.id && (started || diff <= 15);
    title = started ? `${next.t} ${next.title} 已开始 · 记得签到` : `${next.t} ${next.title} · ${diff} 分钟后`;
    sub = `${next.range || ''}${next.people ? ' · 参会 ' + next.people + ' 人' : ''} · `
      + (next.purpose ? `议题：${next.purpose} · 记得带材料` : '超时 10 分钟未签到自动释放');
    icon = started ? '🔔' : '📅';
    btn = '看日程';
    action = canCheck
      ? `<button class="btn sm" data-act="resCheckin" data-id="${next.id}">签到</button>`
      : '';
  } else if (next.kind === 'gym') {
    title = `${next.t} ${next.title} · ${diff <= 0 ? '已开课' : diff + ' 分钟后'}`;
    sub = `${next.sub} · 开课前 10 分钟签到，迟到名额自动释放`;
    icon = '🏋️';
    btn = '看课程';
  } else if (next.kind === 'spa') {
    title = `${next.t} ${next.title} · ${diff <= 0 ? '到点了' : diff + ' 分钟后'}`;
    sub = `${next.sub} · 提前 5 分钟到 3F 前台`;
    icon = '💆';
    btn = '查看';
  } else {
    title = `${next.t} ${next.title}`;
    sub = `还有 ${diff} 分钟 · ${next.sub}`;
    icon = '🚌';
  }

  return `<div class="home-remind green">
    <span class="hr-ic">${icon}</span>
    <div class="hr-tx"><b>${U.escape(title)}</b><span>${U.escape(sub)}</span></div>
    ${action || `<button class="btn sm" data-act="go" data-to="${next.to}">${btn}</button>`}
    <button class="hr-x" data-act="hideNextTip" data-id="${next.t + next.title}" aria-label="本次不再提醒">✕</button>
  </div>`;
}

/* 一键签到：把"到点该干什么"变成一次点击，不再只是跳去日程页 */
ACT.resCheckin = function (el) {
  const id = el.dataset.id;
  if (!id) return;
  Store.s.resCheckin = Store.s.resCheckin || {};
  Store.s.resCheckin[id] = Date.now();
  Store.save();
  UI.toast('已签到，房间给你留着了');
  App.refresh(true);
};

ACT.hideNextTip = function (el) {
  Store.s.settings.hideNextTip = el.dataset.id + '|' + U.today();
  Store.save();
  App.refresh(true);
};

function homePunchStrip() {
  const s = Store.s;
  const inT = s.punch.todayIn, outT = s.punch.todayOut;
  const state = !inT ? 'todo' : !outT ? 'in' : 'done';
  const title = !inT ? '今天还没打卡' : !outT ? `上班 ${inT} · 还没打下班卡` : `上班 ${inT} · 下班 ${outT}`;
  const sub = !inT ? '连公司 WiFi 或在园区 300 米内即可打' : !outT ? `已工作 ${workHours(inT)} · 18:00 后可打下班卡` : '今日考勤已完成，辛苦了';
  const btn = !inT ? '上班打卡' : !outT ? '下班打卡' : '已打卡';
  return `
    <div class="punch-strip ${state}">
      <div class="ps-ic">${state === 'done' ? '✅' : '⏱️'}</div>
      <div class="ps-tx">
        <b>${title}</b>
        <span>${sub}</span>
      </div>
      <button class="ps-btn" data-act="quickPunch" ${state === 'done' ? 'disabled' : ''}>${btn}</button>
    </div>`;
}

function workHours(inT) {
  try {
    const [h, m] = inT.split(':').map(Number);
    const now = new Date();
    const mins = Math.max(0, (now.getHours() * 60 + now.getMinutes()) - (h * 60 + m));
    return `${Math.floor(mins / 60)} 小时 ${mins % 60} 分`;
  } catch (e) { return '—'; }
}

/** 到岗 / 下班提醒：只在合适的时间段出现一次，可关掉 */
function homeReminder() {
  const s = Store.s;
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  if (s.settings.hidePunchTip === U.today()) return '';
  if (!s.punch.todayIn && h >= 8 && h < 11) {
    return `<div class="home-remind">
      <span class="hr-ic">📍</span>
      <div class="hr-tx"><b>已进入 ${CFG.building} 范围</b><span>记得打上班卡，30 秒搞定</span></div>
      <button class="btn sm" data-act="quickPunch">打卡</button>
      <button class="hr-x" data-act="hidePunchTip" aria-label="今天不再提醒">✕</button>
    </div>`;
  }
  if (s.punch.todayIn && !s.punch.todayOut && h >= 17.5 && h < 23) {
    return `<div class="home-remind blue">
      <span class="hr-ic">🌇</span>
      <div class="hr-tx"><b>${U.hhmm()} 了，别忘了下班打卡</b><span>打完卡就能看班车和今天的工时</span></div>
      <button class="btn sm" data-act="quickPunch">下班打卡</button>
      <button class="hr-x" data-act="hidePunchTip" aria-label="今天不再提醒">✕</button>
    </div>`;
  }
  return '';
}

/** 待办四个数字：待审批 / 公告确认 / 工单 / 快递 */
function todoQuad() {
  const feed = (typeof BizFeed !== 'undefined' && BizFeed.items) || [];
  const n = (type, actionOnly) => feed.filter(i => i.type === type && (!actionOnly || i.action)).length;
  const ap = n('审批', true);
  const no = n('公告', true);
  const tk = n('工单', false);
  const exp = Store.s.express.filter(e => e.status === '待取').length;
  const cells = [
    { k: '待审批', v: ap, i: '✅', to: '/approval', bg: '#FFF1D6' },
    { k: '公告确认', v: no, i: '📢', to: '/notice', bg: '#E9F2FD' },
    { k: '工单进度', v: tk, i: '🛠️', to: '/ticket', bg: '#EAF7E4' },
    { k: '待取快递', v: exp, i: '📦', to: '/express', bg: '#FDEFE2' }
  ];
  return `<div class="todo-quad">
    ${cells.map(c => `
      <button class="tq ${c.v ? 'has' : ''}" data-act="go" data-to="${c.to}" style="--bg:${c.bg}">
        <span class="tq-ic">${c.i}</span>
        <b>${c.v}</b>
        <em>${c.k}</em>
      </button>`).join('')}
  </div>`;
}

/** 当前时段的 3 个建议动作（复用语音助手的时段规则） */
function homeSuggest() {
  if (typeof Voice === 'undefined') return '';
  let items = [];
  try { items = Voice.suggest().items.slice(0, 3); } catch (e) { return ''; }
  if (!items.length) return '';
  return `
    <div class="sug-head"><b>这会儿可以做</b><span>${Voice.current().label} · 按你的习惯推</span></div>
    <div class="sug3">
      ${items.map((x, i) => `
        <button class="sg3 ${i === 0 ? 'on' : ''}" data-act="go" data-to="${x.to}">
          <span class="sg3-ic">${x.icon}</span>
          <span class="sg3-tx"><b>${x.title}</b><small>${x.desc}</small></span>
        </button>`).join('')}
    </div>`;
}

PAGES.home = {
  tab: 'home',
  view(sub, q) {
    const s = Store.s;
    const expCount = s.express.filter(e => e.status === '待取').length;
    const hour = Number(U.hhmm().slice(0, 2));
    const hi = hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好';

    // 公告与业务事件按需加载（不阻塞首屏）
    const noticeList = (typeof BZ_NOTICE !== 'undefined' && BZ_NOTICE.list && BZ_NOTICE.list.items) || [];
    const firstNotice = noticeList[0];
    if (typeof BZ_NOTICE !== 'undefined' && !BZ_NOTICE.list) {
      loadNotices().then(() => App.refresh(true)).catch(() => { });
    }
    if (typeof BizFeed !== 'undefined' && !BizFeed.loadedAt) {
      BizFeed.load().then(() => { syncMsgDot(); App.refresh(true); }).catch(() => { });
    }

    const tiles = HOME_TILES.map(t => {
      let badge = '';
      if (t.badge === 'exp' && expCount) badge = `<i class="badge-dot">${expCount}</i>`;
      if (t.badge === 'live') badge = `<i class="badge-dot" style="background:#4FBF9F">3</i>`;
      const art = t.cg
        ? `<div class="tile-art" style="--bg1:${t.bg[0]};--bg2:${t.bg[1]};padding:3px">${RobotCG[t.cg]()}</div>`
        : t.img
          ? `<div class="tile-art has-img"><img src="img/home/${t.img}.png" alt="${t.t}" width="84" height="84" loading="eager" decoding="async"></div>`
          : `<div class="tile-art" style="--bg1:${t.bg[0]};--bg2:${t.bg[1]}">${Mascot.art(t.kind)}</div>`;
      return `
        <a class="tile" href="#${t.to}">
          ${badge}
          ${art}
          <div class="tile-t">${t.t}</div>
          <div class="tile-s">${t.s}</div>
        </a>`;
    }).join('');

    return {
      html: `
      <div class="page home-page">
        <div class="hero">
          <div class="sun-ball"></div>
          <svg class="cloud c1" viewBox="0 0 120 60">
            <ellipse cx="42" cy="38" rx="30" ry="16" fill="#fff" opacity=".95"/>
            <ellipse cx="72" cy="30" rx="24" ry="18" fill="#fff" opacity=".95"/>
            <ellipse cx="96" cy="40" rx="17" ry="12" fill="#fff" opacity=".9"/>
          </svg>
          <svg class="cloud c2" viewBox="0 0 120 60">
            <ellipse cx="40" cy="38" rx="28" ry="15" fill="#fff" opacity=".9"/>
            <ellipse cx="70" cy="32" rx="22" ry="17" fill="#fff" opacity=".9"/>
            <ellipse cx="92" cy="40" rx="16" ry="11" fill="#fff" opacity=".8"/>
          </svg>

          <div class="logo-wrap">
            <div class="logo">
              ${'办公小管家'.split('').map((c, i) => {
      const colors = ['#F2762E', '#F5A623', '#5FBF6A', '#3AA6D8', '#9A7ED0'];
      return `<span style="--c:${colors[i % colors.length]};--d:${i * .12}s;--rot:${(i % 2 ? 2 : -2)}deg">${c}</span>`;
    }).join('')}
            </div>
            <div class="logo-en">OFFICE&nbsp;BUDDY</div>
          </div>

          <div class="hd-live" role="timer" aria-label="当前日期时间">
            <span class="hd-live-d">${U.dateFullCN()}</span>
            <span class="hd-live-w">${U.week()}</span>
            <span class="hd-live-t">${U.clock(true)}</span>
          </div>
        </div>

        <div class="greet">
          <div class="ava">${Avatar.me()}</div>
          <div class="grow" style="min-width:0">
            <h2>${hi}，${s.user.displayName || s.user.name.slice(1)}${U.genderSymbol(s.user.gender)}</h2>
            <p>${s.user.dept} · ${s.user.title} · 连续打卡 ${s.user.streak} 天</p>
            <div class="gmeta">
              <span class="gm"><i>📍</i>${CFG.building} ${s.user.floor}F</span>
              <span class="gm"><i>🌤️</i>22° 晴 · 空气优</span>
            </div>
          </div>
        </div>

        <div class="wrap hw">
          ${homeReminder()}
          ${homePunchStrip()}

          ${firstNotice ? `<div class="notice-bar" data-act="noticeFirst" style="margin:8px 0 0">
            <span class="tag">公告</span>
            <div class="marquee" style="text-overflow:ellipsis;white-space:nowrap;overflow:hidden">${firstNotice.title}</div>
            <span style="font-size:10px;color:#B9A47A">›</span>
          </div>` : ''}
        </div>

        <div class="section-title" style="margin-top:16px">常用服务<span class="more" data-act="go" data-to="/services">全部 ›</span></div>
        <div class="grid">
          ${tiles}
          <a class="tile wide" href="#/services">
            <div class="tile-art has-img"><img src="img/home/more.png" alt="全部服务" width="84" height="84" loading="eager" decoding="async"></div>
            <div class="txt">
              <div class="tile-t">全部服务</div>
              <div class="tile-s">行政 · 空间 · 生活 · 园区 · 协同，五大类一次看全</div>
            </div>
            <span style="color:#C9BCA2;font-size:20px">›</span>
          </a>
        </div>

        <div class="section-title" style="margin-top:18px">管家推荐</div>
        <div class="wrap">
          <div class="card" data-act="go" data-to="/food" style="display:flex;gap:12px;align-items:center">
            <div style="width:56px;height:56px;border-radius:18px;display:grid;place-items:center;font-size:28px;background:linear-gradient(160deg,#FFF3D0,#FFD96B)">🍱</div>
            <div style="flex:1;min-width:0">
              <div class="b8 f13">今日主打 · ${(typeof Menu !== 'undefined' && Menu.hot(1)[0]) ? Menu.hot(1)[0].name : '黑椒牛柳饭'} <span class="chip orange" style="margin-left:4px">补贴后 ${(typeof Menu !== 'undefined' && Menu.hot(1)[0]) ? U.money(Menu.hot(1)[0].price) : '¥22'}</span></div>
              <div class="f11 sub" style="margin-top:2px">${(typeof FoodQueue !== 'undefined') ? FoodQueue.line() : '11:30 开餐 · 支持机器人送到工位'}</div>
            </div>
            <span style="color:#C9BCA2;font-size:20px">›</span>
          </div>

          <div class="card" data-act="go" data-to="/gym" style="background:linear-gradient(120deg,#EBF6E4,#F3FAEE);display:flex;gap:10px;align-items:center">
            <div style="width:56px;height:56px;border-radius:18px;display:grid;place-items:center;background:#fff;font-size:28px">🏋️</div>
            <div style="flex:1;min-width:0">
              <div class="b8 f13">飓风健身房 · 3D 建模看房 <span class="chip green" style="margin-left:4px">可约</span></div>
              <div class="f11 sub" style="margin-top:2px">7 间房实时占用 · 卫生间/更衣间也可进 3D 看</div>
            </div>
            <span style="color:#9CB8A2;font-size:20px">›</span>
          </div>

          <div class="card" data-act="go" data-to="/benefits" style="display:flex;gap:12px;align-items:center">
            <div style="width:56px;height:56px;border-radius:18px;display:grid;place-items:center;font-size:26px;background:linear-gradient(160deg,#FFEEDF,#FFD3B0)">🎁</div>
            <div style="flex:1;min-width:0">
              <div class="b8 f13">积分福利 · 你还有 ${s.user.points} 分</div>
              <div class="f11 sub" style="margin-top:2px">iPhone 18 Pro · Switch 2 每周开奖</div>
            </div>
            <span style="color:#C9BCA2;font-size:20px">›</span>
          </div>
        </div>
      </div>`,
      mount() {
        if (q && q.voice) setTimeout(() => ACT.voiceOpen(), 320);
      }
    };
  }
};

/* ---------------------------------------------------------- 打卡（首页一步完成） */

ACT.quickPunch = function () {
  const s = Store.s;
  const now = U.hhmm();
  if (!s.punch.todayIn) {
    s.punch.todayIn = now;
    s.punch.records[U.today()] = now > '09:00' ? 'late' : 'in';
    s.user.streak += 1;
    s.user.points += 5;
    Store.save();
    UI.toast(`上班打卡成功 · ${now}${now > '09:00' ? '（迟到）' : ''}`);
    setTimeout(() => App.refresh(true), 240);
    return;
  }
  if (!s.punch.todayOut) {
    s.punch.todayOut = now;
    Store.save();
    const nb = (typeof BusLive !== 'undefined') ? BusLive.homeNext() : null;
    UI.sheet(`
      <div class="center" style="padding:4px 0 2px">
        <div style="width:84px;margin:0 auto">${Mascot.art('punch', { mood: 'happy' })}</div>
        <h3 style="margin-top:4px">下班打卡成功</h3>
        <p class="desc">${now} · 今日在岗 ${workHours(s.punch.todayIn)}</p>
      </div>
      <div class="card" style="background:#fff">
        <div class="between f12"><span class="sub">最近一班</span><b>${nb ? nb.time + ' · ' + nb.line : '今天已收班'}</b></div>
        <div class="between f12 mt8"><span class="sub">连续打卡</span><b>${s.user.streak} 天 🔥</b></div>
      </div>
      <div class="btn-row mt12">
        <button class="btn ghost" style="flex:1" onclick="UI.closeSheet()">直接回家</button>
        <button class="btn" style="flex:1" onclick="UI.closeSheet();App.go('/bus')">看班车</button>
      </div>
    `);
    setTimeout(() => App.refresh(true), 260);
    return;
  }
  UI.toast('今天两次卡都打完了，早点休息 🌙');
};

ACT.hidePunchTip = function () {
  Store.s.settings.hidePunchTip = U.today();
  Store.save();
  App.refresh(true);
};

/** 打不上卡：给三条明确的下一步，而不是一个红叉 */
ACT.punchHelp = function () {
  UI.sheet(`
    <h3>打不上卡？</h3>
    <p class="desc">先看下是哪种情况，30 秒能解决</p>
    <div class="card" style="padding:6px 0">
      <button class="row tap" data-act="punchFixWifi" style="width:100%;background:none;border:0;text-align:left">
        <div class="thumb" style="background:#E9F2FD">📶</div>
        <div class="grow"><div class="t f13">没连公司 WiFi</div><div class="s">连上 Yango-Office 后重试，定位也可打卡</div></div>
        <span style="color:#C9BCA2">›</span>
      </button>
      <button class="row tap" data-act="fixPunch" style="width:100%;background:none;border:0;text-align:left">
        <div class="thumb" style="background:#FFF4D6">📝</div>
        <div class="grow"><div class="t f13">确实忘了打卡</div><div class="s">3 个工作日内可提交补卡，主管审批</div></div>
        <span style="color:#C9BCA2">›</span>
      </button>
      <button class="row tap" data-act="punchField" style="width:100%;background:none;border:0;text-align:left">
        <div class="thumb" style="background:#EAF7E4">🚗</div>
        <div class="grow"><div class="t f13">今天在外勤</div><div class="s">外勤打卡：拍照 + 地点，不计迟到</div></div>
        <span style="color:#C9BCA2">›</span>
      </button>
    </div>
    <button class="btn block ghost" onclick="UI.closeSheet()">我再试试</button>
  `);
};

ACT.punchFixWifi = function () {
  UI.closeSheet();
  setTimeout(() => UI.toast('已尝试连接 Yango-Office，请 3 秒后重试打卡'), 200);
};

ACT.punchField = function () {
  UI.closeSheet();
  setTimeout(() => {
    const s = Store.s;
    s.punch.todayIn = s.punch.todayIn || U.hhmm();
    s.punch.method = '外勤打卡';
    s.punch.records[U.today()] = 'in';
    Store.save();
    UI.toast('外勤打卡已提交 · 已记录地点与照片');
    App.refresh(true);
  }, 220);
};

/* ---------------------------------------------------------- 语音助手 */

/** HTML 转义，防止用户输入破坏结构 */
function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** 一条对话气泡：role = me（用户，右）/ bot（小管，左），to 非空时带「去办」按钮 */
function voiceBubble(role, html, to) {
  return `<div class="vb vb-${role}">
    <div class="vb-ava">${role === 'bot' ? '🎙️' : '🙂'}</div>
    <div class="vb-body">
      <div class="vb-text">${html}</div>
      ${to ? `<button class="vb-go" data-act="voiceGo" data-to="${to}">去办 ›</button>` : ''}
    </div>
  </div>`;
}

/** 处理一句输入：追加用户气泡 → 小管理解并回复（匹配到就带「去办」） */
function voiceAsk(text) {
  const log = document.getElementById('voice-log');
  if (!log) return;
  log.insertAdjacentHTML('beforeend', voiceBubble('me', escHtml(text)));
  const r = Voice.parse(text);
  setTimeout(() => {
    log.insertAdjacentHTML('beforeend', voiceBubble('bot', escHtml(r.reply), r.to));
    log.scrollTop = log.scrollHeight;
  }, 280);
}

ACT.voiceOpen = function () {
  const { rule, items } = Voice.suggest();

  UI.sheet(`
    <div class="voice-head">
      <div class="vh-orb">🎙️</div>
      <div class="grow">
        <b>小管 · 语音助手</b>
        <span>${rule.label} ${U.hhmm()} · 打字或点🎤都能用</span>
      </div>
      <span class="chip">${rule.label}</span>
    </div>

    <div class="voice-log" id="voice-log">
      ${voiceBubble('bot', `你好，我是小管～ 现在是${rule.label}，${escHtml(rule.guess)}<br>可以打字，或点🎤直接跟我说。`, '')}
    </div>

    <div class="voice-inputbar">
      <input id="voice-input" placeholder="打字，或点🎤说话…" autocomplete="off" enterkeyhint="send">
      <button class="v-mic" id="voice-mic" type="button" aria-label="语音输入">🎤</button>
      <button class="v-send" id="voice-send" type="button">发送</button>
    </div>

    <div class="voice-guess">
      <div class="vg-label">猜你可能要…</div>
      <div class="vg-text">${rule.guess}</div>
    </div>

    <div class="voice-suggest">
      ${items.map((x, i) => `
        <button class="vs-card ${i === 0 ? 'on' : ''}" data-act="voiceGo" data-to="${x.to}" data-say="${x.title}">
          <span class="vs-ic">${x.icon}</span>
          <span class="vs-b"><b>${x.title}</b><small>${x.desc}</small></span>
          ${i === 0 ? '<em>猜你要</em>' : ''}
        </button>`).join('')}
    </div>

    <div class="voice-cmds">
      ${VOICE_HINTS.slice(0, 3).map((v, i) => `
        <button class="voice-cmd" data-act="voiceSay" data-say="${v.say}">
          <span class="ic">${['🍱', '📦', '🏆'][i] || '💬'}</span>${v.say}<small>›</small>
        </button>`).join('')}
    </div>

    <div class="center f11 sub" style="padding:2px 0 4px;line-height:1.6">
      支持键盘打字 + 🎤语音输入（语音识别需联网）<br>
      只是带你去办，不会自动替你操作
    </div>
  `, (sheet) => {
    const input = sheet.querySelector('#voice-input');
    const micBtn = sheet.querySelector('#voice-mic');

    const submit = () => {
      const v = input.value.trim();
      if (!v) { UI.toast('说点什么吧'); return; }
      input.value = '';
      voiceAsk(v);
      input.focus();
    };

    sheet.querySelector('#voice-send').addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });

    // 快捷命令：填入输入框并走对话流程
    sheet.querySelectorAll('[data-act="voiceSay"]').forEach(b => {
      b.addEventListener('click', () => {
        input.value = b.dataset.say;
        submit();
      });
    });

    // 麦克风语音输入
    micBtn.addEventListener('click', () => {
      micBtn.classList.add('listening');
      micBtn.textContent = '🔴';
      Voice.listen((txt) => {
        micBtn.classList.remove('listening');
        micBtn.textContent = '🎤';
        if (txt) { input.value = txt; submit(); }
      }, (err) => {
        micBtn.classList.remove('listening');
        micBtn.textContent = '🎤';
        if (err === 'unsupported') UI.toast('当前设备不支持语音识别，请用键盘输入');
        else if (err === 'silent') UI.toast('没听到声音，再试一次或改用键盘');
        else UI.toast('没听清，请再说一次');
      });
    });

    setTimeout(() => input.focus(), 320);
  });
};

ACT.voiceGo = function (el) {
  const to = el.dataset.to;
  UI.closeSheet();
  setTimeout(() => App.go(to), 180);
};

ACT.go = function (el) {
  App.go(el.dataset.to);
};

ACT.noticeFirst = function () {
  App.go('/notice/n1');
};

/* --------------------------------------------------------- 服务大厅 */

/**
 * V2.4 服务大厅：按「办什么事」分成五大类，而不是按部门罗列。
 * 每一类给一句人话说明它解决什么，员工不用先想"这归谁管"。
 */
const SVC_CATS = [
  {
    id: 'admin', t: '行政办事', em: '🏛️', d: '请假报销、资产领用、用印、报修',
    c: ['#FFF1DA', '#FFD98F'],
    items: [
      { to: '/approval', n: '审批中心', s: '请假 · 报销 · 采购 · 一张流跑完', i: '✅', bg: '#FFF3D6' },
      { to: '/assets', n: '资产管家', s: '电脑 / 显示器 / 工牌 一码可查', i: '💻', bg: '#EAF1F6', tag: 'NEW' },
      { to: '/seal', n: '用印台账', s: '谁借了公章 · 何时归还', i: '🔖', bg: '#FDECEA', tag: 'NEW' },
      { to: '/ticket', n: '工单报修', s: 'IT / 行政 / 设施 · SLA 派单', i: '🛠️', bg: '#EAF7E4' }
    ]
  },
  {
    id: 'space', t: '空间与出行', em: '🚇', d: '会议室车位、出差、班车、访客',
    c: ['#E6F2FB', '#C3E2F5'],
    items: [
      { to: '/book', n: '资源预约', s: '会议室 / 车位 / 工位 / 车辆', i: '📅', bg: '#E9F3FB' },
      { to: '/travel', n: '差旅预订', s: '机票酒店企业月结 · 免垫资', i: '✈️', bg: '#EAF1F6', tag: 'NEW' },
      { to: '/bus', n: '班车线路', s: '5 条线路 · 实时到站', i: '🚌', bg: '#EAF7E4' },
      { to: '/taxi', n: '企业滴滴', s: '加班打车 · 公司账户结算', i: '🚕', bg: '#FDF1E4' },
      { to: '/visitor', n: '访客邀约', s: '填车牌 → 短信 → 扫码过闸', i: '🎫', bg: '#FFF3D6', wide: true }
    ]
  },
  {
    id: 'life', t: '生活与关怀', em: '🍵', d: '吃饭拼单、快递、体检、说说话',
    c: ['#FDE9EE', '#F8CBD7'],
    items: [
      { to: '/food', n: '食堂点餐', s: '外卖式点单 · 每日换菜单', i: '🍱', bg: '#FFF3CC' },
      { to: '/groupbuy', n: '一起拼单', s: '奶茶 / 外卖 / 团建 凑起送', i: '🧋', bg: '#FDE9EE', tag: 'NEW' },
      { to: '/express', n: '快递代拿', s: '机器人送到工位', i: '📦', bg: '#FDF1E4' },
      { to: '/checkup', n: '健康体检', s: '年度套餐自选 · 疫苗预约', i: '🩺', bg: '#EAF7E4', tag: 'NEW' },
      { to: '/family', n: '家属与生活', s: '家属医疗 · 落户租房 · 答题赚积分', i: '👨‍👩‍👧', bg: '#FFF0F4', tag: 'NEW' },
      { to: '/treehole', n: '情感树洞', s: '匿名 · 不记名 · 有人听你说话', i: '🌿', bg: '#EAF7E4' },
      { to: '/treehole?tab=hotline', n: 'EAP 支持热线', s: '24 小时人工 · 公司付费', i: '☎️', bg: '#EFF3FB' }
    ]
  },
  {
    id: 'smart', t: '园区与智能', em: '🤖', d: '机器人跑腿、问制度、找房间',
    c: ['#EAF7E0', '#CFEDB8'],
    items: [
      { to: '/robot', n: '机器人代办', s: '送餐 / 取件 / 递送 / 领物料', i: '🤖', bg: '#EAF1F6' },
      { to: '/kb', n: 'AI 知识库', s: '问制度、问流程、问打印机', i: '💡', bg: '#FFF3D6', tag: 'AI' },
      { to: '/nav', n: '室内导航', s: '园区 3D 地图 · 带路到门口', i: '🧭', bg: '#E9F3FB', tag: 'NEW' },
      { to: '/feed', n: '园区动态', s: '谁约了哪间房 · 反馈墙', i: '📣', bg: '#FDECEA' }
    ]
  },
  {
    id: 'coop', t: '协同与沟通', em: '💬', d: '找人、办事、看公告',
    c: ['#F0EDFB', '#DCD5F4'],
    items: [
      { to: '/contacts', n: '企业通讯录', s: '按部门找人 · 一键拨号', i: '📇', bg: '#EFF3FB' },
      { to: '/todo', n: '我的待办', s: '所有流程集中一处 · 一键办理', i: '📌', bg: '#FFF3D6' },
      { to: '/notice', n: '公司公告', s: '分级发布 · 已读留痕', i: '📢', bg: '#FDE9EE' },
      { to: '/dashboard', n: '数据看板', s: '利用率 / 审批时效 / 触达率', i: '📊', bg: '#EAF7E4' }
    ]
  }
];

/** 分类条跳到对应块：滚动 + 立刻高亮（滚动过程中的联动见 mount） */
ACT.svcCat = function (el) {
  const id = el.dataset.id;
  const box = document.getElementById('svc-' + id);
  document.querySelectorAll('.svc2-pill').forEach(p => p.classList.toggle('on', p.dataset.id === id));
  if (!box) return;
  try { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  catch (e) { box.scrollIntoView(); }
};

PAGES.services = {
  tab: 'services',
  view() {
    const total = SVC_CATS.reduce((a, c) => a + c.items.length, 0);

    return {
      html: `
      <div class="page">
        ${pageHead('服务大厅', `全公司 ${CFG.employees} 位同事共用 · 5 大类 ${total} 项服务`, 'more')}
        <div class="wrap" style="margin-top:-12px">
          <div class="svc-hero" style="margin-bottom:12px">
            ${[
        { to: '/food', n: '点餐', i: '🍱', bg: '#FFF3CC' },
        { to: '/robot', n: '机器人代办', i: '🤖', bg: '#E8F1F6' },
        { to: '/kb', n: '问制度', i: '💡', bg: '#FFF6DE' },
        { to: '/book?type=meeting', n: '订会议室', i: '🏛️', bg: '#EFEDFB' }
      ].map(x => `<a href="#${x.to}"><div class="ic" style="background:${x.bg}">${x.i}</div>${x.n}</a>`).join('')}
          </div>

          <div class="svc2-cats" id="svc-cats">
            ${SVC_CATS.map((c, i) => `
              <button class="svc2-pill ${i === 0 ? 'on' : ''}" data-act="svcCat" data-id="${c.id}">
                ${c.em}${c.t}<i class="n">${c.items.length}</i>
              </button>`).join('')}
          </div>

          ${SVC_CATS.map(c => `
            <div class="svc2-cat" id="svc-${c.id}">
              <div class="svc2-cat-h">
                <div class="ic" style="background:linear-gradient(160deg,${c.c[0]},${c.c[1]})">${c.em}</div>
                <div class="tx"><b>${c.t}</b><span>${c.d}</span></div>
                <em>${c.items.length} 项</em>
              </div>
              <div class="svc2-grid">
                ${c.items.map(it => `
                  <a class="svc2-cell${it.wide ? ' wide' : ''}" href="#${it.to}">
                    ${it.tag ? `<span class="tag ${it.tag === 'NEW' ? 'new' : it.tag === 'AI' ? 'beta' : ''}">${it.tag}</span>` : ''}
                    <span class="ci" style="background:${it.bg}">${it.i}</span>
                    <span class="cb"><span class="cn">${it.n}</span><span class="cs">${it.s}</span></span>
                  </a>`).join('')}
              </div>
            </div>`).join('')}

          <div class="svc2-foot">
            拿不准该点哪个？在首页按住右下角语音球问一句「怎么办…」<br>
            ${CFG.company} · 数字化中心 &amp; 机器人实验室 联合运营
          </div>
        </div>
      </div>`,
      mount() {
        // 分类高亮跟随滚动：判断"哪一块的标题已经越过了吸顶条"，比 intersectionRatio 稳
        const app = document.getElementById('app');
        if (!app) return;
        const cats = Array.from(app.querySelectorAll('.svc2-cat'));
        const pills = Array.from(app.querySelectorAll('.svc2-pill'));
        if (!cats.length || !pills.length) return;
        if (window._svcScroll) {
          try { window._svcScroll.app.removeEventListener('scroll', window._svcScroll.fn); } catch (e) { }
        }
        let ticking = false;
        const onScroll = () => {
          // 页面已经被换掉：自己摘掉监听，别在别人的页面上空转
          if (!document.body.contains(cats[0])) {
            try { app.removeEventListener('scroll', onScroll); } catch (e) { }
            return;
          }
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            ticking = false;
            let cur = cats[0];
            cats.forEach(c => { if (c.getBoundingClientRect().top <= 92) cur = c; });
            // 滑到底时最后一类可能永远够不到吸顶线，直接点亮它，别让最后一块"名不正"
            if (app.scrollTop + app.clientHeight >= app.scrollHeight - 6) cur = cats[cats.length - 1];
            const id = cur.id.replace('svc-', '');
            pills.forEach(p => p.classList.toggle('on', p.dataset.id === id));
          });
        };
        app.addEventListener('scroll', onScroll, { passive: true });
        window._svcScroll = { app: app, fn: onScroll };
      }
    };
  }
};

/* -------------------------------------------------------------- 消息 */
let msgFilter = '全部';

/** 稍后处理：按 id 记一个到期时间，到点自动回到列表（存本地，跨天不丢） */
function msgSnoozeMap() {
  if (!Store.s.msgSnooze || typeof Store.s.msgSnooze !== 'object') Store.s.msgSnooze = {};
  return Store.s.msgSnooze;
}

PAGES.messages = {
  tab: 'msg',
  view() {
    const all = BizFeed.items || [];
    const snooze = msgSnoozeMap();
    const now = Date.now();
    const list0 = BizFeed.list(msgFilter);
    const list = list0.filter(i => !(snooze[i.id] > now));
    const hidden = list0.length - list.length;
    const unread = BizFeed.unreadCount || 0;
    const todoN = BizFeed.actionCount || 0;
    const types = ['全部', '待办', '未读', '审批', '公告', '工单', '预约', '食堂', '机器人']
      .filter(t => t === '全部' || t === '待办' || t === '未读' || all.some(i => i.type === t));

    // 分组：要你动手（同时也在待办里）/ 只是告知
    const groups = [];
    const pending = list.filter(i => i.action);
    const rest = list.filter(i => !i.action);
    if (pending.length) groups.push({ name: '需要你处理', hint: '同一件事在「待办」也能办', items: pending });
    if (rest.length) groups.push({ name: '通知', hint: '进度与动态 · 不用动手', items: rest });

    const head = todoN
      ? `${unread} 条新消息 · 其中 ${todoN} 件要你动手（去「待办」集中处理）`
      : (unread ? `${unread} 条未读 · 都不需要你动手` : '全部已读 · 新的进度会出现在这里');

    return {
      html: `
      <div class="page">
        ${pageHead('消息中心', head, 'message')}
        ${all.length ? `<div class="msg-bar">
          <span>${unread ? `<b>${unread}</b> 条未读${todoN ? ` · <b>${todoN}</b> 件要处理` : ''}` : '没有未读，新的进度会自动进来'}</span>
          ${unread ? '<button class="btn sm ghost" data-act="msgAllRead">全部已读</button>' : ''}
        </div>` : ''}
        ${hidden ? `<div class="msg-snoozed">
          <span>⏰ 已稍后 ${hidden} 条，到点会自动提醒</span>
          <button data-act="msgRestore">立即恢复</button>
        </div>` : ''}
        <div class="chips">
          ${types.map(t => `<button class="${t === msgFilter ? 'on' : ''}" data-act="msgFilter" data-v="${t}">${t}${t === '待办' && todoN ? `<i class="chip-n">${todoN}</i>` : ''}</button>`).join('')}
        </div>
        <div class="wrap">
          ${all.length === 0 ? `
            <div class="empty">${Mascot.empty()}<div>正在同步业务消息…</div>
              <button class="btn sm ghost mt12" data-act="msgRefresh">重新加载</button></div>` :
          list.length === 0 ? `
            <div class="empty">${Mascot.empty()}
              <div>${hidden ? `这里的 ${hidden} 条都被你稍后了` : msgFilter === '未读' ? '没有未读消息' : msgFilter === '待办' ? '没有待你处理的事' : '这个分类下暂时没有消息'}</div>
              <div class="f11" style="margin-top:6px">${msgFilter === '未读' || msgFilter === '待办' ? '所有事情都处理完了' : '换个分类看看'}</div>
              <button class="btn sm ghost mt12" data-act="msgFilter" data-v="全部">看全部消息</button></div>` :
          groups.map(g => `
            <div class="section-title" style="padding-left:4px">${g.name}<span class="more">${g.hint} · ${g.items.length} 条</span></div>
            ${g.items.map(m => `
              <div class="msg ${m.action ? 'is-todo' : ''} ${m.unread ? 'unread' : ''}" data-act="readMsg" data-id="${m.id}">
                <div class="ava">${m.icon}</div>
                <div class="b">
                  <div class="h">${U.escape(m.title)}<span class="tm">${m.time}</span></div>
                  <p>${U.escape(m.body)}</p>
                  <div class="flex" style="gap:5px;margin-top:5px">
                    <span class="chip" style="font-size:9px;padding:1px 6px">${m.tag || m.type}</span>
                    ${m.to && !m.action ? '<span class="f11" style="font-size:10px;color:#4C9FDC;font-weight:800">查看详情 ›</span>' : ''}
                  </div>
                  ${(m.action || m.type === '公告') ? `<div class="msg-ops">
                    ${m.to ? `<button class="mo pri" data-act="readMsg" data-id="${m.id}">${m.type === '公告' ? '去确认' : m.type === '审批' ? '去审批' : '去处理'}</button>` : ''}
                    ${m.type === '公告' && !m.action ? `<button class="mo" data-act="msgToTodo" data-id="${m.id}">转待办</button>` : ''}
                    <button class="mo" data-act="msgSnooze" data-id="${m.id}">稍后 1 小时</button>
                  </div>` : ''}
                </div>
              </div>`).join('')}
          `).join('') + '<div class="list-end">— 没有更多了 —</div><div class="fab-gap"></div>'}
        </div>
      </div>`
    };
  }
};

ACT.msgFilter = function (el) {
  msgFilter = el.dataset.v;
  App.refresh(true);      // 保留滚动位置，不再跳回顶部
};

ACT.msgAllRead = async function () {
  await BizFeed.markAll();
  // 公告确认在服务端已经落库，重新聚一次，待办数字与「待办」页保持一致
  await BizFeed.load(true);
  syncMsgDot();
  UI.toast('已全部标记为已读');
  App.refresh(true);
};

ACT.msgSnooze = function (el) {
  msgSnoozeMap()[el.dataset.id] = Date.now() + 3600 * 1000;
  Store.save();
  UI.toast('已稍后 1 小时，到点会重新提醒');
  App.refresh(true);
};

ACT.msgRestore = function () {
  Store.s.msgSnooze = {};
  Store.save();
  App.refresh(true);
};

/** 公告类通知一键转成待办，不用点进详情再转 */
ACT.msgToTodo = async function (el) {
  const id = String(el.dataset.id || '').replace(/^(notice|todo):/, '');
  if (!id) return;
  const o = await Biz.noticeToTodo(id);
  UI.toast((o && o.msg) || '已转成待办');
  BizFeed.load(true).then(() => { syncMsgDot(); App.refresh(true); }).catch(() => App.refresh(true));
};

ACT.msgRefresh = function () {
  BizFeed.load(true).then(() => { syncMsgDot(); App.refresh(true); }).catch(() => UI.toast('同步失败，请稍后再试'));
};

ACT.readMsg = async function (el) {
  const m = (BizFeed.items || []).find(x => x.id === el.dataset.id);
  if (!m) return;
  const wasUnread = m.unread;
  if (wasUnread) {
    await BizFeed.markRead(m);
    syncMsgDot();
  }
  if (m.to) {
    // 深链直达详情页，不再只弹一个 sheet
    App.go(m.to);
  } else {
    UI.sheet(`
      <h3>${U.escape(m.title)}</h3>
      <p class="desc">${m.type} · ${m.time}</p>
      <div class="card" style="background:#fff">${U.escape(m.body)}</div>
      <div class="btn-row">
        <button class="btn ghost" style="flex:1" data-act="msgSnooze" data-id="${m.id}">稍后 1 小时</button>
        <button class="btn" style="flex:1.2" onclick="UI.closeSheet()">知道了</button>
      </div>
    `);
    if (wasUnread) setTimeout(() => App.refresh(true), 60);
  }
};

/* -------------------------------------------------------------- 我的 */
PAGES.me = {
  tab: 'me',
  view() {
    const s = Store.s;
    // 合并重复入口：资源预约 / 会议室 / 理疗 / 团课统一进「我的预约」，
    // 请假 + 报销统一进「我的审批」，不再四套并行的假入口。
    const feed = (typeof BizFeed !== 'undefined' && BizFeed.items) || [];
    const cnt = t => feed.filter(i => i.type === t).length;
    const services = [
      { n: '我的订单', v: (s.foodOrders || []).length, to: '/food/orders', i: '🍱', bg: '#FFF0DC' },
      { n: '我的预约', v: cnt('预约'), to: '/book/mine', i: '📅', bg: '#FDE8F1' },
      { n: '我的审批', v: cnt('审批'), to: '/approval', i: '🧾', bg: '#F3ECFB' },
      { n: '我的工单', v: cnt('工单'), to: '/ticket', i: '🛠️', bg: '#E9F7E2' },
      { n: '我的快递', v: (s.expressOrders || []).length, to: '/express', i: '📦', bg: '#EAF2FB' },
      { n: '我的证件照', v: (s.photos || []).length, to: '/photo', i: '📸', bg: '#E8F6F4' }
    ];
    if (typeof BizFeed !== 'undefined' && !BizFeed.loadedAt) {
      BizFeed.load().then(() => App.refresh(true)).catch(() => { });
    }

    return {
      html: `
      <div class="page">
        <div class="phead me-head">
          <svg class="cloud c2" style="top:10px;width:96px" viewBox="0 0 120 60">
            <ellipse cx="40" cy="38" rx="28" ry="15" fill="#fff" opacity=".9"/>
            <ellipse cx="70" cy="32" rx="22" ry="17" fill="#fff" opacity=".9"/>
          </svg>
          <div style="display:flex;gap:14px;align-items:center;position:relative;z-index:2;margin-top:6px">
            <div class="av-edit tap" data-act="editAvatar">
              ${Avatar.me()}
              <span class="av-badge">📷</span>
            </div>
            <div class="me-head-tx">
              <div class="me-head-nm">${s.user.name}${U.genderSymbol(s.user.gender)}</div>
              <div class="f11 phead-sub" style="font-weight:700;margin-top:2px;color:#4A6E80">${s.user.dept} · ${s.user.title}</div>
              <div class="f11 phead-sub-2" style="color:#5C8496;margin-top:3px">工号 ${s.user.empNo} · 工位 ${s.user.seat}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;flex:0 0 auto">
              <button class="btn sm ghost phead-chip" data-act="editProfile">资料</button>
              <button class="btn sm ghost phead-chip" data-act="editFrame">头像框</button>
            </div>
          </div>
        </div>

        <div class="wrap" style="margin-top:-22px">
          <div class="card" style="display:flex;align-items:center;gap:10px;background:linear-gradient(120deg,#EAF7EF,#F8FDF5);margin-bottom:10px">
            <div style="width:38px;height:38px;border-radius:12px;background:#fff;display:grid;place-items:center;font-size:18px">🏢</div>
            <div style="flex:1;min-width:0">
              <div class="b8 f12">${CFG.company} · 已认证员工 <span class="chip green" style="margin-left:2px">企业版</span></div>
              <div class="f11 sub" style="margin-top:2px">全公司 ${CFG.employees} 位同事在用 · 账号由 HR 统一开通</div>
            </div>
            <span style="font-size:18px;color:#9CB8A2">✓</span>
          </div>

          <div class="card points-card">
            <div class="pc-coin">🪙</div>
            <div style="flex:1">
              <div class="b9 pc-num">${s.user.points} <span class="f11">积分</span></div>
              <div class="f11 sub" style="margin-top:3px;line-height:1.35">iPhone 18 Pro 等数码大奖</div>
            </div>
            <button class="btn sm" data-act="go" data-to="/benefits">去抽奖</button>
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px">我的服务<span class="more" data-act="go" data-to="/services">全部 ›</span></div>
          <div class="card" style="padding:6px 4px">
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">
              ${services.map(x => `
                <div class="tap" data-act="go" data-to="${x.to}" style="text-align:center;padding:10px 2px;cursor:pointer">
                  <div class="qk-ic" style="width:38px;height:38px;margin:0 auto;border-radius:13px;background:${x.bg};display:grid;place-items:center;font-size:19px;line-height:1;box-shadow:inset 0 -2px 0 rgba(150,120,60,.07)">${x.i}</div>
                  <div class="f11 b8" style="margin-top:5px">${x.n}</div>
                  <div class="f11 sub" style="font-size:10px">${x.v} 条</div>
                </div>`).join('')}
            </div>
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px">设置</div>
          <div class="card" style="padding:4px 14px">
            <div class="row tap" data-act="go" data-to="/settings" style="cursor:pointer">
              <div class="thumb" style="background:#EEF0FA">⚙️</div>
              <div class="grow"><div class="t f13">偏好设置</div><div class="s">外观主题 · 消息通知 · 安全锁定 · 存储与${(window.Device && Device.isPhone && Device.isPhone()) ? '手势' : '快捷键'}</div></div>
              <span style="color:#C9BCA2;font-size:18px">›</span>
            </div>
            <div class="row tap" data-act="invite" style="cursor:pointer">
              <div class="thumb" style="background:#EAF7EF">📲</div>
              <div class="grow"><div class="t f13">邀请同事下载</div><div class="s">企业内部分发 · 扫码即装 · 支持安卓 / 电脑</div></div>
              <span style="color:#C9BCA2;font-size:18px">›</span>
            </div>
            <div class="row">
              <div class="thumb" style="background:#EAF4FB">🔔</div>
              <div class="grow"><div class="t f13">消息通知</div><div class="s">审批 / 机器人 / 食堂提醒</div></div>
              <button class="btn sm ${s.settings.notify ? 'green' : 'ghost'}" data-act="toggleNotify">${s.settings.notify ? '已开启' : '已关闭'}</button>
            </div>
            <div class="row tap" data-act="clearCache">
              <div class="thumb" style="background:#F3EEE2">🧹</div>
              <div class="grow"><div class="t f13">清除本地缓存</div><div class="s">仅清除界面缓存，订单数据保留</div></div>
              <span style="color:#C9BCA2;font-size:18px">›</span>
            </div>
            <div class="row tap" data-act="about">
              <div class="thumb" style="background:#EFF6E8">ℹ️</div>
              <div class="grow"><div class="t f13">关于办公小管家</div><div class="s">v${CFG.version} · ${CFG.company}数字化中心</div></div>
              <span style="color:#C9BCA2;font-size:18px">›</span>
            </div>
            <div class="row tap" data-act="logout">
              <div class="thumb" style="background:#FDECE8">🚪</div>
              <div class="grow"><div class="t f13" style="color:#C24A34">退出登录</div><div class="s">下次进入需重新验证</div></div>
            </div>
          </div>

          <div class="center f11 sub" style="padding:14px 0 4px">
            ${CFG.company} · 办公小管家 v${CFG.version} · Powered by Java 21 + Unitree<br>
            ${s.user.joinDays} 天的陪伴，感谢每一个加班的夜晚 ☕
          </div>
        </div>
      </div>`
    };
  }
};

ACT.toggleNotify = function () {
  Store.s.settings.notify = !Store.s.settings.notify;
  Store.save();
  UI.toast(Store.s.settings.notify ? '消息通知已开启' : '消息通知已关闭');
  App.refresh(true);
};

ACT.clearCache = function () {
  UI.confirm('清除本地缓存？', '订单、审批等业务数据不受影响，仅清理界面缓存。', '清除', () => {
    try { localStorage.removeItem('officebuddy.cache'); } catch (e) { }
    UI.toast('缓存已清理');
  });
};

ACT.about = function () {
  UI.sheet(`
    <div style="text-align:center;padding:6px 0 2px"><div style="width:88px;margin:0 auto">${Mascot.art('me')}</div></div>
    <h3>办公小管家 v${CFG.version}</h3>
    <p class="desc">${CFG.company} · 全员生活服务一体化平台</p>
    <div class="card" style="background:#fff">
      <div class="row"><div class="grow f12">桌面端</div><div class="f11 sub">Java 21 + 内置 HttpServer</div></div>
      <div class="row"><div class="grow f12">移动端</div><div class="f11 sub">Java + Android WebView</div></div>
      <div class="row"><div class="grow f12">具身智能</div><div class="f11 sub">Unitree Go2 / G1 / T1</div></div>
      <div class="row"><div class="grow f12">覆盖范围</div><div class="f11 sub">全公司 ${CFG.employees} 人</div></div>
      <div class="row" style="border:0"><div class="grow f12">数据存储</div><div class="f11 sub">本地 JSON 持久化</div></div>
    </div>
    <button class="btn block" onclick="UI.closeSheet()">好的</button>
  `);
};

/* 通用二维码绘制（访客通行码 / 同事下载码共用） */
function drawQR(cv, code, size) {
  if (!cv) return;
  const S = size || 220;
  const ctx = cv.getContext('2d');
  const N = 25, cell = S / N;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, S, S);
  let seed = String(code).split('').reduce((a, c) => a + c.charCodeAt(0), 7);
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  ctx.fillStyle = '#2E2A26';
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const corner = (x < 7 && y < 7) || (x > N - 8 && y < 7) || (x < 7 && y > N - 8);
      if (corner) continue;
      if (rnd() > 0.52) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  const eye = (x, y) => {
    ctx.fillStyle = '#2E2A26'; ctx.fillRect(x * cell, y * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = '#fff'; ctx.fillRect((x + 1) * cell, (y + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#2E2A26'; ctx.fillRect((x + 2) * cell, (y + 2) * cell, 3 * cell, 3 * cell);
  };
  eye(0, 0); eye(N - 7, 0); eye(0, N - 7);
}

ACT.invite = function () {
  const code = 'OB-' + CFG.companyEn.replace(/\s/g, '') + '-2026';
  UI.sheet(`
    <h3>邀请同事下载</h3>
    <p class="desc">${CFG.company} 全员版 · 内部渠道分发，无需上架应用商店</p>
    <div class="qr" style="margin:4px auto 8px"><canvas id="inv-qr" width="240" height="240" style="width:168px;height:168px"></canvas></div>
    <div class="center b8 f13">扫码安装 · 企业内网直发</div>
    <div class="center f11 sub" style="margin-top:6px">安装包由 IT 服务台签名，装完用企业账号登录</div>
    <div class="card" style="background:#fff;margin-top:12px">
      <div class="row"><div class="grow f12">安卓</div><div class="f11 sub">办公小管家.apk · 4.2 MB</div></div>
      <div class="row"><div class="grow f12">Windows</div><div class="f11 sub">办公小管家.exe · 免装 JDK</div></div>
      <div class="row" style="border:0"><div class="grow f12">覆盖</div><div class="f11 sub">全公司 ${CFG.employees} 人已开通</div></div>
    </div>
    <div class="btn-row">
      <button class="btn ghost" style="flex:1" onclick="UI.closeSheet()">关闭</button>
      <button class="btn" style="flex:1.2" onclick="UI.toast('下载链接已复制到剪贴板')">复制链接</button>
    </div>
  `, () => drawQR(document.getElementById('inv-qr'), code, 240));
};

ACT.logout = function () {
  UI.confirm('要退出登录吗？', '退出后将返回登录页，本机数据仍会保留，可随时重新登录。', '退出', () => {
    Accounts.logout();
    App.go('/login');   // 交给路由去渲染，别自己再 render 一次（会把转场动画顶掉）
  });
};

ACT.editAvatar = function () {
  Avatar.openPicker();
};

ACT.editProfile = function () {
  UI.sheet(`
    <h3>个人资料</h3>
    <p class="desc">头像与性别可自行修改，其余资料由 HR 系统同步</p>
    <div class="card" style="background:#fff">
      <div class="row">
        <div class="grow f12 sub">头像</div>
        <div style="display:flex;align-items:center;gap:8px">
          <div style="width:34px;height:34px;border-radius:11px;overflow:hidden">${Avatar.me()}</div>
          <button class="btn sm ghost" data-act="editAvatar">更换</button>
        </div>
      </div>
      <div class="row"><div class="grow f12 sub">姓名</div><div class="b8 f13">${Store.s.user.name}${U.genderSymbol(Store.s.user.gender)}</div></div>
      <div class="row">
        <div class="grow f12 sub">性别</div>
        <div class="b8 f13" style="display:flex;gap:8px">
          <button class="gd-btn ${Store.s.user.gender === 'male' ? 'on' : ''}" data-gd="male" type="button">♂ 男</button>
          <button class="gd-btn ${Store.s.user.gender === 'female' ? 'on' : ''}" data-gd="female" type="button">♀ 女</button>
        </div>
      </div>
      <div class="row"><div class="grow f12 sub">工号</div><div class="b8 f13">${Store.s.user.empNo}</div></div>
      <div class="row"><div class="grow f12 sub">部门</div><div class="b8 f13">${Store.s.user.dept}</div></div>
      <div class="row"><div class="grow f12 sub">岗位</div><div class="b8 f13">${Store.s.user.title}</div></div>
      <div class="row"><div class="grow f12 sub">手机</div><div class="b8 f13">${Store.s.user.phone}</div></div>
      <div class="row" style="border:0"><div class="grow f12 sub">邮箱</div><div class="b8 f13">${Store.s.user.email}</div></div>
    </div>
    <button class="btn block" onclick="UI.closeSheet()">关闭</button>
  `, (sheet) => {
    sheet.querySelectorAll('[data-gd]').forEach(b => {
      b.addEventListener('click', () => {
        const g = b.dataset.gd;
        if (Store.s.user.gender === g) return;
        Store.s.user.gender = g;
        Store.save();
        sheet.querySelectorAll('[data-gd]').forEach(x => x.classList.toggle('on', x.dataset.gd === g));
        // 同步更新 sheet 内姓名行右侧的性别符号
        const gd = sheet.querySelector('.b8.f13 .gd');
        if (gd) {
          gd.textContent = g === 'male' ? '♂' : '♀';
          gd.className = 'gd ' + (g === 'male' ? 'gd-m' : 'gd-f');
          gd.title = g === 'male' ? '男' : '女';
        }
        UI.toast('性别已更新为「' + (g === 'male' ? '男' : '女') + '」');
        App.refresh(true);
      });
    });
  });
};

/* ------------------------------------------------------------------
   首页顶部日期条实时刷新
   每秒读取系统时间：日期/星期跨天自动变化，时钟实时走动；
   用选择器而非缓存节点，页面重渲染后依然能命中新的 DOM。
   ------------------------------------------------------------------ */
(function liveDateClock() {
  function tick() {
    var d = document.querySelector('.hd-live-d');
    var w = document.querySelector('.hd-live-w');
    var t = document.querySelector('.hd-live-t');
    if (!d && !w && !t) return;
    if (d) d.textContent = U.dateFullCN();
    if (w) w.textContent = U.week();
    if (t) t.textContent = U.clock(true);
  }
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', tick);
})();
