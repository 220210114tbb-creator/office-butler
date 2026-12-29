/* =========================================================================
   办公小管家 · 实务办理
   -------------------------------------------------------------------------
   资源预约 / 审批中心 / 待办聚合 / 工单报修 / 低代码表单
   数据统一走 Biz 适配层（电脑端连服务端，手机端离线同构）
   ========================================================================= */

var PAGES = PAGES || {};

/* 页面级缓存：避免每次渲染都闪一下骨架屏 */
const BZ = {
  res: null, resKey: '',
  types: null,
  apAll: null,
  todo: null,
  tickets: null,
  dash: null,
  org: null
};

let bookType = 'all';
let bookDate = '';
let apScope = 'todo';
let apBatch = false;
let apPick = [];
let tkScope = 'mine';

/* ------------------------------------------------------------ 通用小组件 */

/* 骨架屏：数据还没回来时先撑住版面。
   ⚠️ 必须返回 { html }，不能直接返回字符串 —— view() 的返回值要拿去取 .html 和 .mount，
   返回字符串的话整页会被渲染成字面量 "undefined"，看着就是切页时白闪一下。 */
function bizSkeleton(title, sub) {
  return {
    html: `<div class="page no-tab">
    ${navBar(title, { sub: sub || '正在同步…' })}
    <div class="wrap">
      <div class="card" style="height:170px;display:grid;place-items:center">
        <div class="center">
          <div style="width:62px;margin:0 auto;animation:bob 1.6s ease-in-out infinite">${Mascot.empty()}</div>
          <div class="f12 sub" style="margin-top:8px">正在读取公司共享数据…</div>
        </div>
      </div>
    </div>
  </div>`
  };
}

function apStatusChip(st) {
  if (st === 'approved') return '<span class="chip green">已通过</span>';
  if (st === 'rejected') return '<span class="chip red">已驳回</span>';
  if (st === 'withdrawn') return '<span class="chip">已撤回</span>';
  return '<span class="chip orange">审批中</span>';
}

/** 流程小圆点串：用于列表卡片 */
function apFlowMini(steps) {
  return `<div class="ap-mini">${steps.map((s, i) => `
    <span class="n ${s.state}">${s.role}</span>
    ${i < steps.length - 1 ? '<i class="ln"></i>' : ''}`).join('')}</div>`;
}

/** 流程时间线：用于详情页 */
function apTimeline(steps, status) {
  return `<div class="ap-tl">
    ${steps.map((s, i) => `
      <div class="it ${s.state}">
        <span class="dot">${s.state === 'done' ? '✓' : s.state === 'rejected' ? '×' : i + 1}</span>
        <div class="bd">
          <div class="hd"><b>${s.role}</b><span>${s.name}</span><em>${s.at || (s.state === 'current' ? '处理中' : '待处理')}</em></div>
          ${s.note ? `<div class="nt">${U.escape(s.note)}</div>` : ''}
        </div>
      </div>`).join('')}
  </div>`;
}

/** "k=v;k=v" → 数组 */
function parseFields(str) {
  if (!str) return [];
  return str.split(';').filter(Boolean).map(pair => {
    const i = pair.indexOf('=');
    return i < 0 ? { k: pair, v: '' } : { k: pair.slice(0, i), v: pair.slice(i + 1) };
  });
}

function fieldLabel(typeId, key) {
  const t = (BZ.types || []).find(x => x.id === typeId);
  if (!t) return key;
  const f = (t.fields || []).find(x => x.k === key);
  return f ? f.label : key;
}

/* ============================================================ 资源预约 */

function bookCacheKey() {
  return bookType + '|' + (bookDate || U.today());
}

function loadRes(force) {
  const key = bookCacheKey();
  if (!force && BZ.resKey === key) return Promise.resolve(BZ.res);
  return Biz.res(bookType, bookDate || U.today()).then(o => {
    BZ.res = o;
    BZ.resKey = key;
    return o;
  });
}

PAGES.book = {
  tab: 'services',
  view(sub, q) {
    // 支持 /book?type=meeting 深链直接落到对应类型
    if (q && q.type && q.type !== bookType) {
      bookType = q.type;
      BZ.res = null;
    }
    if (sub === 'mine') return bookMineView();
    // 我的预约：选时段时要提示"和你自己的其它安排冲突"，先取一次缓存住
    if (BZ.mine === undefined && !BZ._mineTry) {
      BZ._mineTry = 1;
      Biz.resMine().then(o => { BZ.mine = o; App.refresh(true); }).catch(() => { });
    }
    if (!BZ.res || BZ.resKey !== bookCacheKey()) {
      loadRes().then(() => App.refresh(true)).catch(() => { });
      if (BZ.res) return bookHomeView(true);
      return bizSkeleton('资源预约', '会议室 / 车辆 / 工位 / 车位 / 设备');
    }
    return bookHomeView(false);
  }
};

function dateStrip() {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = bzDateAdd(i);
    days.push({
      d: d,
      label: i === 0 ? '今天' : i === 1 ? '明天' : i === 2 ? '后天' : bzWeekCN(d),
      md: d.slice(5).replace('-', '/')
    });
  }
  const cur = bookDate || U.today();
  return `<div class="date-strip">
    ${days.map(x => `<button class="date-cell ${x.d === cur ? 'on' : ''}" data-act="bookDate" data-v="${x.d}">
      <b>${x.label}</b><span>${x.md}</span></button>`).join('')}
  </div>`;
}

/* ---------------------------------------------------- 会议室筛选 */

let bookCap = 'all';
let bookGear = 'all';

const BOOK_CAPS = [
  { v: 'all', t: '不限' },
  { v: 's', t: '4–8 人' },
  { v: 'm', t: '9–14 人' },
  { v: 'l', t: '15 人以上' }
];

const BOOK_GEARS = [
  { v: 'all', t: '不限' },
  { v: 'projector', t: '投影' },
  { v: 'video', t: '视频会议' },
  { v: 'board', t: '白板' }
];

function bookMatch(r) {
  if (bookCap !== 'all') {
    if (bookCap === 's' && !(r.cap >= 4 && r.cap <= 8)) return false;
    if (bookCap === 'm' && !(r.cap >= 9 && r.cap <= 14)) return false;
    if (bookCap === 'l' && r.cap < 15) return false;
  }
  if (bookGear !== 'all') {
    const g = r.gear || '';
    if (bookGear === 'projector' && !/投影/.test(g)) return false;
    if (bookGear === 'video' && !/视频|同传|音视频/.test(g)) return false;
    if (bookGear === 'board' && !/白板/.test(g)) return false;
  }
  return true;
}

/** 25 格占用条：一眼看出上午/下午哪段挤 */
function resDayBar(r) {
  const now = U.hhmm();
  const nowIdx = r.slots.findIndex(s => s.t <= now && now < bzSlotEnd(s.t));
  return `
    <div class="day-bar">
      ${r.slots.map((s, i) => `<i class="db ${s.state}${i === nowIdx ? ' now' : ''}"
        title="${s.t} ${s.state === 'free' ? '空闲' : s.mine ? '我的预约' : '已被 ' + (s.by || '同事') + ' 占用'}"></i>`).join('')}
    </div>
    <div class="day-ticks"><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span></div>`;
}

/** 今天还空着的连续窗口，点一下直接从这个时间开始约（优先展示最长的几段） */
function resWindows(r) {
  const all = bzFreeWindows(r.slots);
  if (!all.length) return '<div class="rw-empty">今天已约满，可以看看同类资源的空档</div>';
  const show = all.slice()
    .sort((a, b) => b.mins - a.mins || a.from.localeCompare(b.from))
    .slice(0, 3)
    .sort((a, b) => a.from.localeCompare(b.from));
  return `
    <div class="res-windows">
      ${show.map(w => `<button class="rw-chip" data-act="bookRes" data-id="${r.id}" data-t="${w.from}">
        <b>${w.from}–${w.to}</b><em>${w.mins >= 60 ? (w.mins / 60) + ' 小时' : w.mins + ' 分钟'}</em>
      </button>`).join('')}
      ${all.length > show.length ? `<span class="rw-more">还有 ${all.length - show.length} 段空</span>` : ''}
    </div>`;
}

function bookHomeView(loading) {
  const o = BZ.res;
  if (!o) return bizSkeleton('资源预约');
  const all = o.items || [];
  const isMeeting = bookType === 'meeting';
  const items = isMeeting ? all.filter(bookMatch) : all;
  const freeTotal = items.reduce((a, r) => a + (r.freeCount || 0), 0);
  const usedTotal = items.reduce((a, r) => a + ((r.slots || []).length - (r.freeCount || 0)), 0);
  const freeH = freeTotal * 0.5;

  return {
    html: `
    <div class="page">
      ${navBar('资源预约', {
      sub: `${items.length} 个资源 · 半小时起约`,
      right: `<button class="btn sm ghost" data-act="go" data-to="/book/mine">我的</button>`
    })}
      <div class="wrap">
        <div class="live-strip">
          <i class="dot"></i>
          <span>${Net.ok ? '已连接公司服务器 · 实时同步' : '离线演示 · 数据存本机'}</span>
          <b>还能空出 ${freeH % 1 ? freeH.toFixed(1) : freeH} 小时</b>
        </div>

        ${dateStrip()}

        <div class="chips" style="margin-top:10px">
          <button class="${bookType === 'all' ? 'on' : ''}" data-act="bookType" data-v="all">全部</button>
          ${(o.types || []).map(t => `<button class="${bookType === t.id ? 'on' : ''}" data-act="bookType" data-v="${t.id}">${t.icon} ${t.name}<em>${t.count}</em></button>`).join('')}
        </div>

        ${isMeeting ? `
        <div class="res-filter">
          <span class="rf-lb">容纳</span>
          ${BOOK_CAPS.map(x => `<button class="rf-chip ${bookCap === x.v ? 'on' : ''}" data-act="bookCap" data-v="${x.v}">${x.t}</button>`).join('')}
        </div>
        <div class="res-filter">
          <span class="rf-lb">设备</span>
          ${BOOK_GEARS.map(x => `<button class="rf-chip ${bookGear === x.v ? 'on' : ''}" data-act="bookGear" data-v="${x.v}">${x.t}</button>`).join('')}
        </div>` : ''}

        <div class="legend">
          <span><i class="lg free"></i>可预约</span>
          <span><i class="lg taken"></i>已被占用</span>
          <span><i class="lg mine"></i>我的预约</span>
          <span class="rt">今日已约 ${(usedTotal * 0.5) % 1 ? (usedTotal * 0.5).toFixed(1) : usedTotal * 0.5} 小时</span>
        </div>

        <div style="margin-top:6px">
          ${loading ? `<div class="card center f11 sub" style="padding:16px">正在同步 ${bookDate || '今天'} 的占用情况…</div>` : ''}
          ${items.length ? items.map(r => {
        const pct = r.slots.length ? Math.round((r.slots.length - r.freeCount) * 100 / r.slots.length) : 0;
        const fh = r.freeCount * 0.5;
        return `
            <div class="card res-card">
              <div class="flex" style="align-items:flex-start;gap:10px">
                <div class="res-ic ${r.type}">${(BZ_RES_TYPES.find(t => t.id === r.type) || {}).icon || '📌'}</div>
                <div style="flex:1;min-width:0">
                  <div class="flex" style="gap:6px;align-items:center;flex-wrap:wrap">
                    <b class="f14 b8">${r.name}</b>
                    <span class="chip ${r.approval === 'none' ? 'green' : r.approval === 'multi' ? 'red' : 'orange'}" style="font-size:9px">${r.approvalText}</span>
                  </div>
                  <div class="f11 sub" style="margin-top:2px">${r.floor} · 容纳 ${r.cap} 人 · ${r.gear}</div>
                </div>
                <div class="res-free">
                  <b>${fh % 1 ? fh.toFixed(1) : fh}</b><span>小时空</span>
                </div>
              </div>

              ${resWindows(r)}
              ${resDayBar(r)}

              <div class="res-foot">
                <span class="f11 sub">占用 ${pct}%${r.note ? ' · ' + r.note : ''}</span>
                <button class="btn sm ${r.freeCount ? '' : 'ghost'}" ${r.freeCount ? '' : 'disabled'} data-act="bookRes" data-id="${r.id}">
                  ${r.freeCount ? '选时段' : '今天已满'}
                </button>
              </div>
            </div>`;
      }).join('') : `<div class="empty">${Mascot.empty()}<div>没有符合条件的资源</div>
        <div class="f11" style="margin-top:6px">把「容纳 / 设备」放宽一点试试</div>
        <button class="btn sm ghost mt12" data-act="bookResetFilter">重置筛选</button></div>`}
        </div>

        <div class="center f11 sub" style="padding:14px 0 4px">
          半小时粒度 · 可邀参会人 · 支持每周重复；开始前 15 分钟提醒，超时未签到自动释放
        </div>
      </div>
    </div>`
  };
}

function bookMineView() {
  if (!BZ.mine) {
    Biz.resMine().then(o => { BZ.mine = o; App.refresh(true); }).catch(() => { });
    return bizSkeleton('我的预约', '正在读取…');
  }
  const items = (BZ.mine.items || []).slice().sort((a, b) =>
    (a.date + String(a.slots || '')).localeCompare(b.date + String(b.slots || '')));
  const todayN = items.filter(b => b.date === U.today()).length;
  const checkinAt = id => (Store.s.resCheckin || {})[id];
  const clockOf = ts => {
    const d = new Date(Number(ts));
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  const mins = t => {
    const [h, m] = String(t || '0:0').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  // 签到只在"开始前 2 小时 ~ 结束后 30 分钟"开放，过去的会直接显示已同步
  const canCheckin = b => {
    if (b.date !== U.today() || b.status !== 'confirmed' || checkinAt(b.id)) return false;
    const list = String(b.slots || '').split(',').filter(Boolean).sort();
    if (!list.length) return false;
    const start = mins(list[0]);
    const end = mins(bzSlotEnd(list[list.length - 1]));
    const now = mins(U.hhmm());
    return now >= start - 120 && now <= end + 30;
  };
  return {
    html: `
    <div class="page no-tab">
      ${navBar('我的预约', { sub: `${items.length} 条进行中${todayN ? ' · 今天 ' + todayN + ' 场' : ''}` })}
      <div class="wrap">
        ${items.length ? items.map(b => {
      const checked = checkinAt(b.id);
      const canCheck = canCheckin(b);
      return `
          <div class="card">
            <div class="between">
              <div class="flex" style="gap:6px;min-width:0">
                <b class="f13">${b.name}</b>
                ${b.series ? '<span class="chip" style="font-size:9px">重复</span>' : ''}
              </div>
              <span class="chip ${b.status === 'pending' ? 'orange' : 'green'}">${b.status === 'pending' ? '待审批' : '已确认'}</span>
            </div>
            <div class="f11 sub mt8">${bzBookDate(b.date)} ${bzWeekCN(b.date)} · ${b.range || bzRangeText(b.slots)} · ${b.floor}</div>
            ${b.invitees ? `<div class="f11 sub" style="margin-top:2px">参会：${U.escape(b.invitees)}</div>` : ''}
            ${b.purpose ? `<div class="f11 sub" style="margin-top:2px">用途：${U.escape(b.purpose)}</div>` : ''}
            <div class="hr"></div>
            <div class="between">
              <span class="f11 sub">${checked ? '已签到 ' + clockOf(checked) + ' · 房间保留' : canCheck ? '开始前 15 分钟提醒 · 超时未签到自动释放' : '已同步到日程'}</span>
              <div class="flex" style="gap:6px">
                ${canCheck ? `<button class="btn sm" data-act="resCheckin" data-id="${b.id}">签到</button>` : ''}
                ${checked ? '<span class="chip green">已签到</span>' : ''}
                <button class="btn sm ghost" data-act="cancelRes" data-id="${b.id}">取消</button>
              </div>
            </div>
          </div>`;
    }).join('') : `<div class="empty">${Mascot.empty()}<div>还没有预约</div><div class="f11" style="margin-top:6px">去订一间会议室或一台车吧</div></div>`}
      </div>
    </div>`
  };
}

ACT.bookDate = function (el) {
  bookDate = el.dataset.v;
  BZ.resKey = '';
  App.refresh();
};

ACT.bookType = function (el) {
  bookType = el.dataset.v;
  // 容量 / 设备只对会议室有意义，切走就重置，避免下次进来莫名空列表
  if (bookType !== 'meeting') { bookCap = 'all'; bookGear = 'all'; }
  BZ.resKey = '';
  App.refresh();
};

ACT.bookCap = function (el) {
  bookCap = el.dataset.v;
  App.refresh(true);
};

ACT.bookGear = function (el) {
  bookGear = el.dataset.v;
  App.refresh(true);
};

ACT.bookResetFilter = function () {
  bookCap = 'all';
  bookGear = 'all';
  App.refresh(true);
};

ACT.cancelRes = function (el) {
  UI.confirm('取消这条预约？', '取消后时段会立刻释放给同事。', '确认取消', () => {
    Biz.resCancel(el.dataset.id).then(o => {
      UI.toast((o && o.msg) || '已取消');
      BZ.mine = null;
      BZ.resKey = '';
      if (window.BizFeed) BizFeed.refresh();
      App.refresh(true);
    });
  });
};

/* ---------------------------------------------------------- 预约弹层 */

/** "2026-11-14" → "11 月 14 日" */
function bzBookDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
  return m ? `${Number(m[2])} 月 ${Number(m[3])} 日` : (date || '');
}

/** 重复预约要落到哪几天：每周共 4 次 / 每天共 5 天 */
function bkRepeatDates(base, mode) {
  if (mode === 'none') return [base];
  const step = mode === 'weekly' ? 7 : 1;
  const n = mode === 'weekly' ? 4 : 5;
  return Array.from({ length: n }, (_, i) => bzDateShift(base, i * step));
}

/** 和我自己其它预约撞没撞（同一天、同一批半小时时段） */
function bkMyOverlaps(date, slots, excludeRid) {
  const mine = (BZ.mine && BZ.mine.items) || [];
  const set = new Set(slots);
  return mine.filter(b => b.date === date && b.rid !== excludeRid &&
    String(b.slots || '').split(',').some(x => set.has(x)));
}

/** 找 10 位同事：本部门优先，选人不用翻通讯录 */
function bkPeopleList() {
  const me = Net.emp;
  const myDept = bzStaff(me).dept;
  return BZ_STAFF.filter(x => x.id !== me)
    .sort((a, b) => (a.dept === myDept ? 0 : 1) - (b.dept === myDept ? 0 : 1) || a.name.localeCompare(b.name))
    .slice(0, 10);
}

ACT.bookRes = function (el) {
  const rid = el.dataset.id;
  const item = (BZ.res.items || []).find(x => x.id === rid);
  if (!item) return;
  const date = bookDate || U.today();
  const meeting = item.type === 'meeting';
  const preselect = el.dataset.t ? [el.dataset.t] : [];
  const people = meeting ? bkPeopleList() : [];
  const wd = '日一二三四五六'[new Date(date + 'T00:00:00').getDay()];

  UI.sheet(`
    <h3>${item.name}</h3>
    <p class="desc">${item.floor} · 容纳 ${item.cap} 人 · ${item.gear}</p>
    <div class="bk-date">📅 ${bzBookDate(date)} · 周${wd}</div>

    <div class="bk-grid" id="bk-grid">
      ${item.slots.map(s => {
        const on = preselect.indexOf(s.t) >= 0;
        const dis = s.state !== 'free' && !on;
        return `<button class="bk-cell ${s.state} ${on ? 'on' : ''}" data-slot="${s.t}" ${dis ? 'disabled' : ''}
          title="${s.state === 'free' ? '空闲' : '已被 ' + (s.by || '同事') + ' 预约'}">
          <b>${s.t}</b><em>${on ? '已选' : s.state === 'free' ? '' : s.mine ? '我的' : '占用'}</em>
        </button>`;
      }).join('')}
    </div>
    <div class="bk-sum" id="bk-sum"></div>

    <div class="bk-quick" id="bk-quick">
      <span>常用时长</span>
      <button data-min="60">1 小时</button>
      <button data-min="90">1.5 小时</button>
      <button data-min="120">2 小时</button>
    </div>

    <div class="field"><label>用途 / 议题</label><input id="bk-purpose" placeholder="例如：V1.3 需求评审" value=""></div>

    ${meeting ? `<div class="field"><label>参会人 <em id="bk-pc">未邀请</em></label>
      <div class="bk-people" id="bk-people">
        ${people.map(p => `<button class="bk-person" data-nm="${U.escape(p.name)}">${U.escape(p.name)}<small>${U.escape(p.dept)}</small></button>`).join('')}
      </div>
      <div class="f11 sub" style="margin-top:4px">选中后会收到日程邀请，会议开始前 10 分钟提醒带材料</div>
    </div>` : ''}

    <div class="field"><label>重复</label>
      <div class="bk-repeat" id="bk-repeat">
        <button class="on" data-v="none">不重复</button>
        <button data-v="weekly">每周${wd} · 共 4 次</button>
        <button data-v="daily">每天 · 共 5 天</button>
      </div>
    </div>

    <div class="bk-warn" id="bk-warn"></div>
    <button class="btn block" id="bk-ok">确认预约</button>
  `, (sheet) => {
    let sel = preselect.slice();
    let repeat = 'none';
    let forceSubmit = false;
    const grid = sheet.querySelector('#bk-grid');
    const sum = sheet.querySelector('#bk-sum');
    const warn = sheet.querySelector('#bk-warn');
    const okBtn = sheet.querySelector('#bk-ok');
    const peopleBox = sheet.querySelector('#bk-people');
    const peopleCnt = sheet.querySelector('#bk-pc');

    const paint = () => {
      // 改了时段就重新算冲突，之前点过的"仍然提交"失效
      if (forceSubmit) {
        forceSubmit = false;
        okBtn.textContent = '确认预约';
        okBtn.classList.remove('orange');
      }
      sel.sort();
      grid.querySelectorAll('[data-slot]').forEach(b => {
        const on = sel.indexOf(b.dataset.slot) >= 0;
        b.classList.toggle('on', on);
        const em = b.querySelector('em');
        em.textContent = on ? '已选' : b.classList.contains('free') ? '' : b.classList.contains('mine') ? '我的' : '占用';
      });
      sum.innerHTML = sel.length
        ? `<b>${bzRangeText(sel)}</b><span>共 ${bzSlotHours(sel)} · 按半小时计</span>`
        : '<span>还没选时段，点上面的时间格</span>';
      const hit = bkMyOverlaps(date, sel, item.id);
      warn.className = 'bk-warn' + (hit.length ? ' on' : '');
      warn.innerHTML = hit.length
        ? `⚠️ 与你 ${hit[0].range || bzRangeText(hit[0].slots)} 的「${hit[0].name}」重叠，确认后可以继续`
        : '';
    };

    grid.querySelectorAll('[data-slot]').forEach(b => {
      b.addEventListener('click', () => {
        if (b.disabled) return;
        const i = sel.indexOf(b.dataset.slot);
        if (i >= 0) sel.splice(i, 1);
        else sel.push(b.dataset.slot);
        paint();
      });
    });

    // 常用时长：从最早选中的那一格往后连选，遇到已占用的就停
    sheet.querySelectorAll('#bk-quick button').forEach(b => {
      b.addEventListener('click', () => {
        const need = Math.round(Number(b.dataset.min) / 30);
        const startT = sel.length ? sel.slice().sort()[0] : (item.slots.find(s => s.state === 'free') || {}).t;
        if (!startT) return UI.toast('今天没有可约的时段了');
        const idx = item.slots.findIndex(s => s.t === startT);
        const pick = [];
        for (let i = 0; i < need; i++) {
          const s = item.slots[idx + i];
          if (!s || s.state !== 'free') break;
          pick.push(s.t);
        }
        if (!pick.length) return UI.toast('这个时间点已经被占了');
        sel = pick;
        if (pick.length < need) UI.toast(`后面被占了，先按 ${pick.length * 0.5} 小时选`);
        paint();
      });
    });

    if (peopleBox) {
      peopleBox.querySelectorAll('.bk-person').forEach(b => {
        b.addEventListener('click', () => {
          b.classList.toggle('on');
          const n = peopleBox.querySelectorAll('.bk-person.on').length;
          peopleCnt.textContent = n ? `已邀 ${n} 人` : '未邀请';
        });
      });
    }

    const rep = sheet.querySelector('#bk-repeat');
    rep.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        repeat = b.dataset.v;
        rep.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === repeat));
      });
    });

    okBtn.addEventListener('click', () => {
      if (!sel.length) return UI.toast('先选一个时段');
      const purpose = (sheet.querySelector('#bk-purpose').value || '').trim();
      const names = peopleBox
        ? Array.from(peopleBox.querySelectorAll('.bk-person.on')).map(b => b.dataset.nm)
        : [];
      const dates = bkRepeatDates(date, repeat);
      const clash = dates
        .map(d => ({ d, hit: bkMyOverlaps(d, sel, item.id) }))
        .filter(x => x.hit.length);
      // 撞车不弹新弹层（会把填了一半的表单顶掉），改成按钮二次确认
      if (clash.length && !forceSubmit) {
        forceSubmit = true;
        warn.className = 'bk-warn on';
        warn.innerHTML = `⚠️ ${clash.slice(0, 2).map(x => `${x.d.slice(5)} ${x.hit[0].range || bzRangeText(x.hit[0].slots)}「${x.hit[0].name}」`).join('、')}`
          + ' 和你自己的安排重叠，再点一次「仍然提交」就会下单';
        okBtn.textContent = '仍然提交';
        okBtn.classList.add('orange');
        return;
      }
      UI.closeSheet();
      setTimeout(() => doBook(item, dates, sel, purpose, names.join('、'), repeat), 160);
    });

    paint();
  });
};

/** 真正下单：单次直接约，重复则逐天约，冲突的按天列出来 */
async function doBook(item, dates, sel, purpose, invitees, repeat) {
  const series = repeat === 'none' ? '' : 'S' + Date.now();
  const okList = [];
  const fail = [];
  for (const d of dates) {
    const o = await Biz.resBook(item.id, d, sel.join(','), purpose, invitees, series);
    if (o && o.ok) okList.push(d);
    else fail.push({ d, o });
  }
  BZ.resKey = '';
  BZ.mine = null;
  if (window.BizFeed) BizFeed.refresh();

  if (!okList.length) {
    const first = fail[0] || {};
    if (first.o && first.o.code === 'CONFLICT') return showConflict(first.o, item, sel, purpose, invitees);
    UI.toast((first.o && first.o.msg) || '预约失败，请稍后再试');
    return App.refresh(true);
  }

  const inviteText = invitees ? ` · 已邀 ${invitees.split('、').length} 人` : '';
  if (!fail.length) {
    UI.toast(repeat === 'none'
      ? `已预约 ${bzRangeText(sel)}${inviteText}`
      : `已预约 ${okList.length} 次${inviteText}`);
    App.refresh(true);
    return;
  }

  UI.sheet(`
    <h3>部分约上了</h3>
    <p class="desc">${okList.length} 次成功 · ${fail.length} 次没约上</p>
    <div class="card" style="background:#fff">
      ${fail.map(f => `<div class="kv"><span>${bzBookDate(f.d)}</span><b style="color:#C24A34">${f.o && f.o.code === 'CONFLICT' ? '这个时段被占了' : ((f.o && f.o.msg) || '没约上')}</b></div>`).join('')}
    </div>
    <div class="f11 sub" style="text-align:center;padding:6px 0 10px">下次可以换个时段，或看看替代资源</div>
    <button class="btn block" onclick="UI.closeSheet()">知道了</button>
  `);
  App.refresh(true);
}

/** 冲突提示 + 替代推荐（同类资源 + 这间房今天其它空档） */
function showConflict(o, item, sel, purpose, invitees) {
  o = o || {};
  const sug = o.suggest || [];
  const windows = bzFreeWindows(item.slots).slice(0, 3);
  UI.sheet(`
    <div style="text-align:center;padding:2px 0 4px">
      <div style="width:74px;margin:0 auto">${Mascot.art('me', { mood: 'think' })}</div>
      <h3 style="margin-top:4px">这个时段被抢先了</h3>
      <p class="desc">${o.msg || '该时段已被占用'}</p>
    </div>
    ${(o.conflict || []).length ? `<div class="card" style="background:#FDECE8;padding:10px 12px">
      <div class="f11" style="color:#A2452F;font-weight:700">冲突时段：${(o.conflict || []).map(c => c.t + (c.by ? '(' + c.by + ')' : '')).join('、')}</div>
    </div>` : ''}

    ${windows.length ? `
      <div class="section-title" style="padding-left:2px">这间今天还空着</div>
      <div class="res-windows" style="padding:0 0 4px">
        ${windows.map(w => `<button class="rw-chip" data-act="bookRes" data-id="${item.id}" data-t="${w.from}">
          <b>${w.from}–${w.to}</b><em>${w.mins >= 60 ? (w.mins / 60) + ' 小时' : w.mins + ' 分钟'}</em>
        </button>`).join('')}
      </div>` : ''}

    ${sug.length ? `
      <div class="section-title" style="padding-left:2px">同类资源这些时段也空着</div>
      ${sug.map(s => `<div class="row tap" data-act="pickAlt" data-id="${s.id}" data-slots="${sel.join(',')}" data-purpose="${U.escape(purpose || '')}" data-invitees="${U.escape(invitees || '')}" style="cursor:pointer">
        <div class="thumb" style="background:#EAF6E2">${(BZ_RES_TYPES.find(t => t.id === item.type) || {}).icon || '📌'}</div>
        <div class="grow"><div class="t f13">${s.name}</div><div class="s">${s.floor} · 容纳 ${s.cap} 人 · ${s.gear}</div></div>
        <span class="chip green">可约</span>
      </div>`).join('')}` : ''}

    <button class="btn block ghost mt12" onclick="UI.closeSheet()">我再看看</button>
  `);
}

ACT.pickAlt = function (el) {
  const id = el.dataset.id;
  const slots = el.dataset.slots;
  const purpose = el.dataset.purpose || '';
  const invitees = el.dataset.invitees || '';
  UI.closeSheet();
  setTimeout(() => {
    Biz.resBook(id, bookDate || U.today(), slots, purpose, invitees).then(o => {
      if (o && o.ok) {
        UI.toast(o.msg || '预约成功');
        BZ.resKey = '';
        BZ.mine = null;
        App.refresh(true);
      } else {
        UI.toast((o && o.msg) || '这间也被约了');
      }
    });
  }, 160);
};

/* ============================================================ 审批中心 */

function loadAp(force) {
  if (BZ.types && BZ.apAll && !force) return Promise.resolve();
  return Promise.all([Biz.apTypes(), Biz.apList('all')]).then(([t, l]) => {
    BZ.types = (t && t.items) || [];
    BZ.apAll = (l && l.items) || [];
    // 归一化：种子数据里当前节点是 pending，统一标成 current，时间线/卡点才好算
    BZ.apAll.forEach(a => {
      if (a.status !== 'pending' || !Array.isArray(a.steps)) return;
      if (a.steps.some(x => x.state === 'current')) return;
      const i = a.steps.findIndex(x => x.state === 'pending');
      if (i >= 0) a.steps[i].state = 'current';
    });
  });
}

PAGES.approval = {
  tab: 'services',
  view(sub, q) {
    // /approval?type=leave 直接从「发起请假」进入（旧 /leave 入口已收敛到这条）
    if (!sub && q && q.type) return apNewView(q.type);
    if (q && q.batch === '1') apBatch = true;
    if (sub === 'new') return apNewView(q.type || 'leave');
    if (sub === 'detail') return apDetailView(q.id);
    if (sub === 'form') return apFormView();
    if (!BZ.types || !BZ.apAll) {
      loadAp().then(() => App.refresh(true)).catch(() => { });
      return bizSkeleton('审批中心', '请假 / 报销 / 用印 / 采购');
    }
    return apHomeView();
  }
};

function apHomeView() {
  const all = BZ.apAll || [];
  const me = Net.emp;
  const mine = all.filter(a => a.emp === me);
  const todo = all.filter(a => a.myTurn);
  const list = apScope === 'todo' ? todo : apScope === 'mine' ? mine : all;

  const quick = [
    { t: 'leave', n: '请假', i: '🌴' },
    { t: 'expense', n: '报销', i: '🧾' },
    { t: 'seal', n: '用印', i: '🔖' },
    { t: 'purchase', n: '采购', i: '🛒' },
    { t: 'supply', n: '用品', i: '📦' },
    { t: 'repair', n: '报修', i: '🛠️' }
  ];

  const selected = apPick.filter(id => todo.some(a => a.id === id));
  const allPicked = todo.length && selected.length === todo.length;

  return {
    html: `
    <div class="page">
      ${navBar('审批中心', {
      sub: `${BZ.types.length} 类流程 · 待我处理 ${todo.length} 单`,
      right: `<button class="btn sm ${apBatch ? '' : 'ghost'}" data-act="apBatchToggle">${apBatch ? '退出批量' : '批量'}</button>`
    })}
      <div class="wrap">
        <div class="quick-grid">
          ${quick.map(x => `<button class="quick" data-act="go" data-to="/approval/new?type=${x.t}">
            <span>${x.i}</span><b>${x.n}</b></button>`).join('')}
        </div>
        <div class="f11 sub" style="margin:8px 2px 0;line-height:1.6">
          「${quick[5].n}」走 SLA 自动派单，其它类型按金额 / 天数自动匹配审批层级
        </div>

        <div class="seg" style="margin-top:12px">
          <button class="${apScope === 'todo' ? 'on' : ''}" data-act="apScope" data-v="todo">待我审批${todo.length ? ' ' + todo.length : ''}</button>
          <button class="${apScope === 'mine' ? 'on' : ''}" data-act="apScope" data-v="mine">我发起的</button>
          <button class="${apScope === 'all' ? 'on' : ''}" data-act="apScope" data-v="all">全部</button>
        </div>

        ${apBatch && apScope === 'todo' && todo.length ? `
          <div class="ap-batch-bar">
            <button class="btn sm ghost" data-act="apPickAll">${allPicked ? '取消全选' : '全选'}</button>
            <span class="f11 sub">已选 ${selected.length} 单</span>
            <button class="btn sm" data-act="apBatchAct" data-v="approve" ${selected.length ? '' : 'disabled'}>批量同意</button>
            <button class="btn sm ghost" data-act="apBatchAct" data-v="reject" ${selected.length ? '' : 'disabled'}>批量驳回</button>
          </div>` : ''}

        <div style="margin-top:10px">
          ${list.length ? list.map(a => {
            const st = apStall(a);
            const picked = apPick.indexOf(a.id) >= 0;
            return `
            <div class="card ap-card ${apBatch && apScope === 'todo' && a.myTurn ? 'picking' : ''}" ${apBatch && apScope === 'todo' && a.myTurn ? `data-act="apPick" data-id="${a.id}"` : `data-act="go" data-to="/approval/detail?id=${a.id}"`}>
              <div class="flex" style="align-items:flex-start;gap:10px">
                ${apBatch && apScope === 'todo' && a.myTurn ? `<span class="ap-check ${picked ? 'on' : ''}">${picked ? '✓' : ''}</span>` : ''}
                <div class="ap-ic">${a.icon}</div>
                <div style="flex:1;min-width:0">
                  <div class="flex" style="gap:6px;align-items:center;flex-wrap:wrap">
                    <b class="f13">${U.escape(a.title)}</b>
                    ${a.myTurn ? '<span class="chip orange" style="font-size:9px">待我处理</span>' : ''}
                    ${st && st.escalated ? '<span class="chip red" style="font-size:9px">超时升级</span>' : ''}
                  </div>
                  <div class="f11 sub" style="margin-top:2px">${a.typeName} · ${a.name} · ${a.dept}</div>
                </div>
                ${apStatusChip(a.status)}
              </div>
              ${a.status === 'pending' && st ? `<div class="ap-stall ${st.escalated ? 'red' : st.overdue ? 'orange' : ''}">
                <span>⏳ ${st.text}</span>
                <em>${st.dueText}</em>
                ${a.myTurn ? '<b>等你处理</b>' : ''}
              </div>` : ''}
              ${apFlowMini(a.steps)}
              <div class="between f11 sub" style="margin-top:6px">
                <span>${bzAgo(a.createdAt)}</span>
                <span>${a.amount ? '¥' + a.amount : a.days ? a.days + ' 天' : ''}</span>
              </div>
            </div>`;
          }).join('') : `<div class="empty">${Mascot.empty()}<div>${apScope === 'todo' ? '没有待你处理的单子' : '还没有单据'}</div><div class="f11" style="margin-top:6px">${apScope === 'todo' ? '同事提交后会出现在这里' : '点上面的快捷入口发起一个'}</div></div>`}
        </div>
      </div>
    </div>`
  };
}

ACT.apBatchToggle = function () {
  apBatch = !apBatch;
  if (!apBatch) apPick = [];
  App.refresh(true);
};

ACT.apPick = function (el) {
  const id = el.dataset.id;
  const i = apPick.indexOf(id);
  if (i >= 0) apPick.splice(i, 1);
  else apPick.push(id);
  App.refresh(true);
};

ACT.apPickAll = function () {
  const todo = (BZ.apAll || []).filter(a => a.myTurn).map(a => a.id);
  apPick = apPick.length === todo.length ? [] : todo;
  App.refresh(true);
};

ACT.apBatchAct = async function (el) {
  const action = el.dataset.v;
  const ids = apPick.slice();
  if (!ids.length) return;
  const label = action === 'reject' ? '驳回' : '同意';
  UI.confirm(`${label}选中的 ${ids.length} 单？`, action === 'reject' ? '需要逐单填写意见时请进详情页' : '将按各自流程流转到下一节点', `批量${label}`, async () => {
    let ok = 0, fail = 0;
    for (const id of ids) {
      const o = await Biz.apAct(id, action, action === 'approve' ? '批量同意' : '批量驳回');
      if (o && o.ok) ok++; else fail++;
    }
    apPick = [];
    await loadAp(true);
    BZ.todo = null;
    if (window.BizFeed) BizFeed.refresh();
    UI.toast(`${label}完成：成功 ${ok} 单${fail ? '，失败 ' + fail + ' 单' : ''}`);
    App.refresh(true);
  });
};

ACT.apScope = function (el) {
  apScope = el.dataset.v;
  App.refresh();
};

function apDetailView(id) {
  const a = (BZ.apAll || []).find(x => x.id === id);
  if (!a) {
    if (!BZ.apAll) {
      loadAp().then(() => App.refresh(true)).catch(() => { });
      return bizSkeleton('审批详情');
    }
    return { html: `<div class="page no-tab">${navBar('审批详情')}<div class="empty">${Mascot.empty()}<div>单据不存在</div></div></div>` };
  }
  const flds = parseFields(a.fields).filter(f => !(f.k === 'amount' && a.amount) && !(f.k === 'days' && a.days));
  const total = a.steps.length;
  const shown = flds.length + (a.amount ? 1 : 0) + (a.days ? 1 : 0) + (a.reason ? 1 : 0);
  const st = apStall(a);
  const curStep = a.steps.find(s => s.state === 'current') || {};

  return {
    html: `
    <div class="page no-tab">
      ${navBar('审批详情', { sub: a.typeName })}
      <div class="wrap">
        <div class="card ap-hero ${a.status}">
          <div class="flex" style="align-items:center;gap:10px">
            <div class="ap-ic big">${a.icon}</div>
            <div style="flex:1;min-width:0">
              <div class="f15 b9">${U.escape(a.title)}</div>
              <div class="f11" style="margin-top:2px;opacity:.8">${a.typeName} · 单号 ${a.id}</div>
            </div>
            ${apStatusChip(a.status)}
          </div>
          <div class="ap-hero-bar">
            <i style="width:${a.status === 'pending' ? Math.round((a.steps.filter(s => s.state === 'done').length / Math.max(1, total)) * 100) : 100}%"></i>
          </div>
          <div class="between f11" style="margin-top:6px;opacity:.75">
            <span>${a.name} · ${a.dept}</span>
            <span>${bzDT(a.createdAt)}</span>
          </div>
        </div>

        ${a.status === 'pending' && st ? `
        <div class="ap-stall-big ${st.escalated ? 'red' : st.overdue ? 'orange' : ''}">
          <div class="asb-l">
            <span>当前卡在</span>
            <b>${curStep.role || ''} ${curStep.name || ''}</b>
          </div>
          <div class="asb-r">
            <b>${st.text.replace('卡了 ', '')}</b>
            <em>${st.dueText}</em>
          </div>
        </div>` : ''}

        <div class="card">
          <div class="card-h"><h3>申请内容</h3><span class="more">${shown ? shown + ' 项' : ''}</span></div>
          ${flds.length ? flds.map(f => `
            <div class="kv"><span>${fieldLabel(a.type, f.k)}</span><b>${U.escape(f.v || '—')}</b></div>`).join('') : ''}
          ${a.amount ? `<div class="kv"><span>金额</span><b style="color:#E8873A">¥ ${a.amount}</b></div>` : ''}
          ${a.days ? `<div class="kv"><span>天数</span><b>${a.days} 天</b></div>` : ''}
          ${a.reason ? `<div class="kv col"><span>事由</span><p>${U.escape(a.reason)}</p></div>` : ''}
        </div>

        <div class="card">
          <div class="card-h"><h3>审批流程</h3><span class="more">${a.steps.filter(s => s.state === 'done').length}/${total} 已完成${st && a.status === 'pending' ? ' · ' + st.dueText : ''}</span></div>
          ${apTimeline(a.steps, a.status)}
        </div>

        ${a.myTurn ? `
        <div class="card" style="background:#FFFBF0">
          <div class="f12 b8" style="margin-bottom:8px">轮到你了</div>
          <div class="ap-note-chips">
            ${AP_NOTES.map(t => `<button class="chip-btn" data-act="apNote" data-v="${U.escape(t)}">${t}</button>`).join('')}
          </div>
          <div class="field" style="margin-bottom:8px"><label>审批意见（可空）</label>
            <input id="ap-note" placeholder="例如：同意，注意控制预算">
          </div>
          <div class="btn-row">
            <button class="btn ghost" style="flex:1" data-act="apAct" data-id="${a.id}" data-v="reject">驳回</button>
            <button class="btn green" style="flex:1.6" data-act="apAct" data-id="${a.id}" data-v="approve">同意</button>
          </div>
          <div class="ap-ops">
            <button data-act="apTransfer" data-id="${a.id}">转交同事</button>
            <button data-act="apAddSign" data-id="${a.id}">加签</button>
            <button data-act="apUrge" data-id="${a.id}" data-urge-key="ap:${a.id}" data-urge-label="催一下">催一下</button>
          </div>
        </div>` : `
        <div class="card">
          <div class="f11 sub" style="padding:2px 0 8px">
            ${a.status === 'pending' ? `当前在 ${curStep.role || ''} ${curStep.name || ''} 手上${st ? '，已停留 ' + st.text.replace('卡了 ', '') : ''}` : (a.status === 'approved' ? '流程已结束，全部通过' : a.status === 'withdrawn' ? '已撤回' : '已被驳回')}
          </div>
          ${a.status === 'pending' ? `<div class="ap-ops wide">
            <button data-act="apUrge" data-id="${a.id}" data-urge-key="ap:${a.id}" data-urge-label="催一下">催一下</button>
            ${a.mine ? `<button data-act="apWithdraw" data-id="${a.id}">撤回重提</button>` : ''}
          </div>` : (a.mine && a.status === 'rejected' ? `<button class="btn block ghost" data-act="apResubmit" data-id="${a.id}">改一下重新提交</button>` : '')}
        </div>`}

        <div class="center f11 sub" style="padding:12px 0 2px">
          审批结果会通过消息中心通知申请人 · 全流程可追溯
        </div>
      </div>
    </div>`,
    mount() { Urge.sync(); }
  };
}

/* 点常用意见直接填进输入框 */
ACT.apNote = function (el) {
  const box = document.getElementById('ap-note');
  if (box) { box.value = el.dataset.v; box.focus(); }
};

/* 选人：转交 / 加签共用 */
function apPickPerson(title, hint, cb) {
  const me = Net.emp;
  const list = BZ_STAFF.filter(x => x.id !== me).slice(0, 60);
  UI.sheet(`
    <h3>${title}</h3>
    <p class="desc">${hint || '选一位同事'}</p>
    <div class="field"><input id="ap-pp-kw" placeholder="搜姓名 / 部门"></div>
    <div class="ap-people" id="ap-people">
      ${list.map(x => `<button class="ap-person" data-id="${x.id}" data-nm="${x.name}" data-dept="${x.dept}">
        <b>${x.name}</b><span>${x.dept}</span></button>`).join('')}
    </div>
    <button class="btn block ghost mt12" onclick="UI.closeSheet()">取消</button>
  `, (sheet) => {
    const box = sheet.querySelector('#ap-people');
    const render = kw => {
      const k = (kw || '').trim();
      const arr = list.filter(x => !k || x.name.includes(k) || x.dept.includes(k));
      box.innerHTML = arr.map(x => `<button class="ap-person" data-id="${x.id}" data-nm="${x.name}" data-dept="${x.dept}">
        <b>${x.name}</b><span>${x.dept}</span></button>`).join('') || '<div class="f11 sub" style="padding:10px">没找到这位同事</div>';
      bind();
    };
    const bind = () => box.querySelectorAll('.ap-person').forEach(b => {
      b.onclick = () => { UI.closeSheet(); setTimeout(() => cb(b.dataset.id, b.dataset.nm), 160); };
    });
    sheet.querySelector('#ap-pp-kw').addEventListener('input', e => render(e.target.value));
    bind();
  });
}

ACT.apTransfer = function (el) {
  const id = el.dataset.id;
  apPickPerson('转交给谁', '转交后由 TA 处理这张单，你不再收到提醒', (emp, name) => {
    Biz.apAct(id, 'transfer', '', emp).then(o => {
      UI.toast((o && o.msg) || ('已转交给 ' + name));
      loadAp(true).then(() => {
        if (window.BizFeed) BizFeed.refresh();
        App.refresh(true);
      });
    });
  });
};

ACT.apAddSign = function (el) {
  const id = el.dataset.id;
  apPickPerson('加签给谁', 'TA 会插在你后面审批，通过后再往下走', (emp, name) => {
    Biz.apAct(id, 'addsign', '', emp).then(o => {
      UI.toast((o && o.msg) || ('已加签 ' + name));
      loadAp(true).then(() => {
        if (window.BizFeed) BizFeed.refresh();
        App.refresh(true);
      });
    });
  });
};

ACT.apUrge = function (el) {
  const id = el.dataset.id;
  if (!Urge.fire(el, 'ap', id)) return;   // 冷却中：只提示，不再发请求
  Biz.apAct(id, 'urge', '').then(o => {
    UI.toast((o && o.msg) || '已催办，对方会收到提醒');
  });
};

ACT.apWithdraw = function (el) {
  UI.confirm('撤回这张单？', '撤回后审批人不再看到它，你可以修改后重新提交。', '撤回', () => {
    Biz.apAct(el.dataset.id, 'withdraw', '').then(o => {
      UI.toast((o && o.msg) || '已撤回');
      loadAp(true).then(() => {
        if (window.BizFeed) BizFeed.refresh();
        App.refresh(true);
      });
    });
  });
};

ACT.apResubmit = function () {
  UI.toast('已带入原单内容，改完提交即可');
  App.go('/approval/new');
};

ACT.apAct = function (el) {
  const id = el.dataset.id;
  const action = el.dataset.v;
  const noteEl = document.getElementById('ap-note');
  const note = noteEl ? noteEl.value.trim() : '';
  const label = action === 'reject' ? '驳回' : '同意';
  UI.confirm(`确认${label}这张单子？`, note ? '意见：' + note : '将按流程流转到下一节点。', label, () => {
    Biz.apAct(id, action, note).then(o => {
      UI.toast((o && o.msg) || '已处理');
      loadAp(true).then(() => {
        if (window.BizFeed) BizFeed.refresh();
        App.refresh(true);
      });
    });
  });
};

/* ---------------------------------------------------------- 发起申请 */

function apNewView(typeId) {
  if (!BZ.types) {
    loadAp().then(() => App.refresh(true)).catch(() => { });
    return bizSkeleton('发起申请');
  }
  const t = BZ.types.find(x => x.id === typeId) || BZ.types[0];
  if (!t) return { html: `<div class="page no-tab">${navBar('发起申请')}<div class="empty">没有可用的表单</div></div>` };
  const fields = t.fields || [];

  const fieldHtml = fields.map(f => {
    const id = 'f-' + f.k;
    const req = f.required ? ' *' : '';
    if (f.type === 'select') {
      return `<div class="field"><label>${f.label}${req}</label>
        <select id="${id}">${(f.options || []).map(o => `<option>${o}</option>`).join('')}</select></div>`;
    }
    if (f.type === 'textarea') {
      return `<div class="field"><label>${f.label}${req}</label>
        <textarea id="${id}" placeholder="${f.ph || ''}"></textarea></div>`;
    }
    if (f.type === 'date') {
      return `<div class="field"><label>${f.label}${req}</label>
        <input type="date" id="${id}" value="${U.today()}"></div>`;
    }
    if (f.type === 'number') {
      return `<div class="field"><label>${f.label}${req}</label>
        <input type="number" inputmode="decimal" id="${id}" placeholder="${f.ph || ''}"></div>`;
    }
    if (f.type === 'photo') {
      return `<div class="field"><label>${f.label}</label>
        <button class="btn ghost sm" style="width:100%" data-act="addPhoto">＋ 拍照 / 从相册选择</button></div>`;
    }
    return `<div class="field"><label>${f.label}${req}</label>
      <input type="text" id="${id}" placeholder="${f.ph || ''}"></div>`;
  }).join('');

  return {
    html: `
    <div class="page no-tab">
      ${navBar(t.name, { sub: t.flow })}
      <div class="wrap">
        <div class="card" style="background:linear-gradient(120deg,#FFF7E2,#FFF1C9);display:flex;gap:10px;align-items:center">
          <div class="ap-ic big" style="background:#fff">${t.icon}</div>
          <div style="flex:1">
            <div class="f13 b8">${t.name}</div>
            <div class="f11 sub" style="margin-top:2px">${t.desc || ''}</div>
          </div>
        </div>

        <div class="card">
          ${fieldHtml}
        </div>

        <div class="card" style="background:#F7FBF2">
          <div class="f11" style="color:#4E7A38;font-weight:700;line-height:1.7">
            审批路径：${t.flow}<br>
            提交后可在「待办」与「消息中心」跟踪进度，每个节点都会留下时间与意见。
          </div>
        </div>

        <button class="btn block mt8" data-act="apSubmit" data-type="${t.id}">提交申请</button>
      </div>
    </div>`
  };
}

ACT.addPhoto = function () {
  Avatar.pickFile(f => {
    UI.toast('已添加 1 张现场照片');
  });
};

ACT.apSubmit = function (el) {
  const type = el.dataset.type;
  const t = (BZ.types || []).find(x => x.id === type);
  if (!t) return;
  const vals = {};
  let missing = '';
  (t.fields || []).forEach(f => {
    const node = document.getElementById('f-' + f.k);
    if (!node) return;
    vals[f.k] = node.value;
    if (f.required && !String(node.value).trim()) missing = f.label;
  });
  if (missing) return UI.toast('请填写「' + missing + '」');

  // 标题按类型拼，尽量一眼能看懂
  let title = t.name;
  if (type === 'leave') title = `${vals.leaveType || '请假'} ${vals.days || ''} 天`;
  else if (type === 'expense') title = `${vals.costType || '报销'} · ¥${vals.amount || 0}`;
  else if (type === 'seal') title = `${vals.doc || '用印'}（${vals.sealType || ''} ${vals.count || 1} 份）`;
  else if (type === 'purchase') title = `${vals.item || '采购'} ×${vals.qty || 1}`;
  else if (type === 'asset') title = `${vals.assetType || '资产'} ×${vals.qty || 1}`;
  else if (type === 'supply') title = `${vals.item || '办公用品'} ×${vals.qty || 1}`;
  else if (type === 'repair') title = `${vals.kind || '报修'} · ${vals.place || ''}`;

  const payload = {
    title: title,
    amount: vals.amount || 0,
    days: vals.days || 0,
    reason: vals.reason || '',
    extra: vals.urgent || vals.leaveType || vals.costType || vals.sealType || '',
    fields: (t.fields || []).map(f => f.k + '=' + (vals[f.k] || '')).join(';')
  };

  Biz.apSubmit(type, payload).then(o => {
    if (!o || !o.ok) return UI.toast((o && o.msg) || '提交失败');
    UI.sheet(`
      <div style="text-align:center;padding:4px 0">
        <div style="width:82px;margin:0 auto">${Mascot.art('me', { mood: 'happy' })}</div>
        <h3 style="margin-top:4px">已提交</h3>
        <p class="desc">${o.msg || '等待审批'}</p>
        <button class="btn block" onclick="UI.closeSheet();App.go('/approval')">查看进度</button>
      </div>
    `);
    loadAp(true).then(() => {
      if (window.BizFeed) BizFeed.refresh();
    });
  });
};

/* ---------------------------------------------------------- 低代码表单 */

function apFormView() {
  return {
    html: `
    <div class="page no-tab">
      ${navBar('搭建表单', { sub: '行政 / 业务部门零代码配置' })}
      <div class="wrap">
        <div class="card" style="background:#EAF4FB">
          <div class="f11" style="color:#2E5F80;font-weight:700;line-height:1.7">
            新增场景不用再找 IT：这里配好的表单会立刻出现在「审批中心」，员工提交后按你设定的流程走。
          </div>
        </div>

        <div class="card">
          <div class="field"><label>表单名称</label>
            <input id="fm-name" placeholder="例如：入证申请 / 名片印制 / 培训报名"></div>
          <div class="field"><label>图标</label>
            <div class="pick-grid" id="fm-icons">
              ${['📋', '🎫', '💳', '🎓', '🚪', '📦', '🔧', '🧾'].map((i, n) => `
                <button class="pick ${n === 0 ? 'on' : ''}" data-icon="${i}" style="font-size:15px">${i}</button>`).join('')}
            </div>
          </div>
          <div class="field"><label>审批流程</label>
            <select id="fm-flow">
              <option>部门负责人</option>
              <option>部门负责人 → 行政</option>
              <option>部门负责人 → 财务</option>
              <option>部门负责人 → 法务</option>
              <option>免审（登记即可）</option>
            </select>
          </div>
        </div>

        <div class="section-title" style="padding-left:2px">表单字段</div>
        <div class="card" id="fm-fields">
          <div class="fm-row">
            <input class="fm-label" placeholder="字段名称，如：入证事由" value="事由">
            <select class="fm-type">
              <option value="text">单行文本</option>
              <option value="textarea" selected>多行文本</option>
              <option value="number">数字</option>
              <option value="date">日期</option>
              <option value="select">下拉选择</option>
            </select>
            <button class="fm-del" data-act="fmDel">✕</button>
          </div>
        </div>
        <button class="btn ghost block sm mt8" data-act="fmAdd">＋ 再加一个字段</button>

        <button class="btn block mt12" data-act="fmSave">保存并上线</button>
        <div class="center f11 sub" style="padding:10px 0">保存后员工端立即可用，无需发版</div>
      </div>
    </div>`
  };
}

ACT.fmAdd = function () {
  const box = document.getElementById('fm-fields');
  if (!box) return;
  const div = document.createElement('div');
  div.className = 'fm-row';
  div.innerHTML = `
    <input class="fm-label" placeholder="字段名称">
    <select class="fm-type">
      <option value="text">单行文本</option>
      <option value="textarea">多行文本</option>
      <option value="number">数字</option>
      <option value="date">日期</option>
      <option value="select">下拉选择</option>
    </select>
    <button class="fm-del" data-act="fmDel">✕</button>`;
  box.appendChild(div);
};

ACT.fmDel = function (el) {
  const row = el.closest('.fm-row');
  const box = document.getElementById('fm-fields');
  if (row && box && box.querySelectorAll('.fm-row').length > 1) row.remove();
  else UI.toast('至少保留一个字段');
};

ACT.fmSave = function () {
  const name = (document.getElementById('fm-name').value || '').trim();
  if (!name) return UI.toast('给表单起个名字');
  const iconEl = document.querySelector('#fm-icons .pick.on');
  const icon = iconEl ? iconEl.dataset.icon : '📋';
  const flow = document.getElementById('fm-flow').value;
  const fields = [];
  document.querySelectorAll('#fm-fields .fm-row').forEach(row => {
    const label = (row.querySelector('.fm-label').value || '').trim();
    const type = row.querySelector('.fm-type').value;
    if (!label) return;
    fields.push({
      k: 'c' + (fields.length + 1),
      label: label,
      type: type,
      required: false,
      options: type === 'select' ? ['选项一', '选项二'] : undefined
    });
  });
  if (!fields.length) return UI.toast('至少加一个字段');

  Biz.formCreate(name, icon, flow, fields).then(o => {
    if (!o || !o.ok) return UI.toast((o && o.msg) || '保存失败');
    UI.toast(o.msg || '已上线');
    loadAp(true).then(() => setTimeout(() => App.go('/approval', true), 500));
  });
};

document.addEventListener('click', e => {
  const b = e.target.closest('#fm-icons .pick');
  if (!b) return;
  document.querySelectorAll('#fm-icons .pick').forEach(x => x.classList.remove('on'));
  b.classList.add('on');
});

/* ============================================================ 待办聚合 */

/* 审批时效：24 小时内处理算正常，48 小时升级 */
const AP_SLA_H = 24;
const AP_ESC_H = 48;

/** 'MM-dd HH:mm' → 时间戳（跨年不敏感，够用） */
function apParseAt(str) {
  const m = /(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})/.exec(String(str || ''));
  if (!m) return 0;
  return new Date(new Date().getFullYear(), +m[1] - 1, +m[2], +m[3], +m[4]).getTime();
}

/**
 * 单据在当前节点卡了多久 + 预计什么时候能过
 * 以「上一节点通过时间」为起点，没有就用提交时间
 */
function apStall(a) {
  if (!a) return null;
  const idx = (a.steps || []).findIndex(s => s.state === 'current');
  let since = a.createdAt || Date.now();
  if (idx > 0) {
    const prev = a.steps[idx - 1];
    const t = prev && prev.at ? apParseAt(prev.at) : 0;
    if (t) since = t;
  }
  const ms = Math.max(0, Date.now() - since);
  const h = ms / 3600000;
  const due = since + AP_SLA_H * 3600000;
  const leftH = (due - Date.now()) / 3600000;
  const clock = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const dayText = d => {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const diff = Math.floor((new Date(d).setHours(0, 0, 0, 0) - t0) / 86400000);
    return diff <= 0 ? '今天' : diff === 1 ? '明天' : `${d.getMonth() + 1}/${d.getDate()}`;
  };
  return {
    hours: h,
    text: h < 1 ? '刚刚提交' : h < 24 ? `卡了 ${Math.floor(h)} 小时` : `卡了 ${Math.floor(h / 24)} 天`,
    overdue: h >= AP_SLA_H,
    escalated: h >= AP_ESC_H,
    dueText: h >= AP_SLA_H ? `已超 ${Math.floor(h - AP_SLA_H)} 小时` : `预计${dayText(new Date(due))} ${clock(new Date(due))} 前`,
    leftH: leftH
  };
}

/** 常用审批意见：一键填入，少打字 */
const AP_NOTES = ['同意', '同意，注意控制预算', '材料齐全，通过', '金额需再核，请补充发票', '与制度不符，暂缓'];

PAGES.todo = {
  tab: 'todo',
  view() {
    // 审批明细要拿「卡了多久」，顺手把审批列表读进来
    if (typeof BZ !== 'undefined' && !BZ.apAll) loadAp().then(() => App.refresh(true)).catch(() => { });
    if (!BZ.todo) {
      Biz.todo().then(o => { BZ.todo = o; App.refresh(true); }).catch(() => { });
      return bizSkeleton('我的待办', '把审批、公告、工单聚在一起');
    }
    const o = BZ.todo;
    const apAll = BZ.apAll || [];
    const pickAp = id => apAll.find(a => a.id === id);

    // 只把「要我做」的组放到前面；进度类折叠到最后
    const ACTION_GROUPS = /待我审批|公告待确认/;
    const actGroups = o.groups.filter(g => ACTION_GROUPS.test(g.name));
    const infoGroups = o.groups.filter(g => !ACTION_GROUPS.test(g.name));
    const actCount = actGroups.reduce((a, g) => a + g.items.length, 0);
    const infoCount = infoGroups.reduce((a, g) => a + g.items.length, 0);

    // 最久卡了多久 / 有没有超时
    let worst = null, overdue = 0;
    actGroups.forEach(g => g.items.forEach(it => {
      const a = pickAp(it.id);
      const st = a ? apStall(a) : null;
      if (!st) return;
      if (st.overdue) overdue++;
      if (!worst || st.hours > worst.hours) worst = st;
    }));

    const itemRow = (it, g) => {
      const a = /审批/.test(g.name) ? pickAp(it.id) : null;
      const st = a ? apStall(a) : null;
      return `
        <div class="row tap td-row" data-act="go" data-to="${it.to}" style="cursor:pointer">
          <div class="thumb" style="background:#FFF6DC">${it.icon}</div>
          <div class="grow">
            <div class="t f13">${U.escape(it.title)}</div>
            <div class="s">${U.escape(it.sub)}</div>
            ${st ? `<div class="td-time ${st.escalated ? 'red' : st.overdue ? 'orange' : ''}">
              <span>⏳ ${st.text}</span><em>${st.dueText}</em>
            </div>` : ''}
          </div>
          <span style="color:#C9BCA2;font-size:17px">›</span>
        </div>`;
    };

    return {
      html: `
      <div class="page">
        ${pageHead('待办', actCount ? `${actCount} 件要你做 · 消息只负责告知` : '全部处理完了', 'todo')}
        <div class="wrap" style="margin-top:-8px">
          <div class="td-stats">
            <div class="td-s"><b>${actCount}</b><span>要我做</span></div>
            <div class="td-s"><b>${overdue}</b><span>已超 24h</span></div>
            <div class="td-s"><b>${worst ? (worst.hours < 1 ? '<1' : Math.floor(worst.hours)) : 0}${worst && worst.hours >= 1 ? 'h' : ''}</b><span>最久停留</span></div>
            <div class="td-s"><b>${infoCount}</b><span>进度跟进</span></div>
          </div>

          ${actCount ? `<button class="btn block td-batch" data-act="go" data-to="/approval?batch=1">批量处理待我审批（${actGroups.filter(g => /审批/.test(g.name)).reduce((a, g) => a + g.items.length, 0)} 单）</button>` : ''}

          ${actCount ? actGroups.map(g => `
            <div class="todo-group">
              <div class="tg-h"><span>${g.icon}</span><b>${g.name}</b><em>${g.items.length}</em></div>
              ${g.items.map(it => itemRow(it, g)).join('')}
            </div>`).join('') : `<div class="empty">${Mascot.empty()}<div>没有要你动手的事</div>
              <div class="f11" style="margin-top:6px">新的审批、需要确认的公告会出现在这里</div></div>`}

          ${infoGroups.length ? `
            <div class="section-title" style="padding-left:4px;margin-top:14px">进度 · 不用你动手<span class="more">${infoCount} 条</span></div>
            ${infoGroups.map(g => `
              <div class="todo-group quiet">
                <div class="tg-h"><span>${g.icon}</span><b>${g.name}</b><em>${g.items.length}</em></div>
                ${g.items.map(it => itemRow(it, g)).join('')}
              </div>`).join('')}` : ''}

          <div class="td-note">
            <b>待办 = 要我做，消息 = 告知我</b>
            <span>红点只给要你动手的事；进度和通知去<a data-act="go" data-to="/messages">消息中心</a>看，不会两边重复冒红点。</span>
          </div>
          <div style="height:10px"></div>
        </div>
      </div>`
    };
  }
};

ACT.refreshTodo = function () {
  BZ.todo = null;
  App.refresh();
};

/* ============================================================ 工单报修 */

/** 报修前的自助排查：三类最常见的"其实不用等工程师"的情况 */
const TICKET_KB = {
  'IT 运维': [
    { t: 'WiFi 连不上 / 认证失败', s: '忘记网络后重连，改用 5G 办公；仍失败多半是账号被锁，先试 OA 扫码登录' },
    { t: '电脑卡顿 / 风扇狂转', s: '打开任务管理器看占用最高的进程，退出后重启一次；临时文件多也会卡' },
    { t: '打印机提示脱机', s: '确认选的是本层打印机、纸盒没空；取消队列里卡住的任务再重打' }
  ],
  '行政设施': [
    { t: '空调不制冷', s: '先看面板是不是制冷模式、温度低于 26℃；出风口一直常温再报修' },
    { t: '门禁刷不开', s: '看下门禁权限是否过期，或换另一扇门试试；全楼层都刷不开多半是系统维护' },
    { t: '工位灯 / 插座没电', s: '先看邻座是否也断电：只有你这里断是插排问题，整片断是空开跳了' }
  ]
};

/** 工单 SLA 剩余时间：用创建时间 + SLA 小时数反推，超时的标红 */
function tkSla(t) {
  if (!t || t.status === '已完成') return null;
  const m = /(\d+(?:\.\d+)?)/.exec(String(t.sla || ''));
  if (!m) return null;       // 公告转来的待办没有 SLA，不硬套一个倒计时
  const h = parseFloat(m[1]) || 24;
  const due = (Number(t.createdAt) || Date.now()) + h * 3600 * 1000;
  const left = due - Date.now();
  const abs = Math.abs(left);
  if (abs < 60 * 1000) {
    return { left: left, overdue: left < 0, text: left < 0 ? 'SLA 刚到时限' : 'SLA 还剩不到 1 分钟' };
  }
  const hh = Math.floor(abs / 3600000);
  const mm = Math.floor((abs % 3600000) / 60000);
  const txt = hh >= 24 ? `${Math.floor(hh / 24)} 天 ${hh % 24} 小时` : hh >= 1 ? `${hh} 小时 ${mm} 分` : `${mm} 分钟`;
  return { left: left, overdue: left < 0, text: left >= 0 ? `SLA 还剩 ${txt}` : `已超 SLA ${txt}` };
}

/** 满意度：只存在本机，跨刷新不丢 */
function tkRating(id) {
  return (Store.s.ticketRating || {})[id];
}

PAGES.ticket = {
  tab: 'services',
  view() {
    if (!BZ.tickets || BZ.tkScope !== tkScope) {
      Biz.ticketList(tkScope).then(o => {
        BZ.tickets = o.items || [];
        BZ.tkScope = tkScope;
        App.refresh(true);
      }).catch(() => { });
      if (!BZ.tickets) return bizSkeleton('工单报修', 'IT / 行政 / 设施');
    }
    const list = BZ.tickets || [];
    return {
      html: `
      <div class="page no-tab">
        ${navBar('工单报修', { sub: 'SLA 自动派单 · 实时看进度', right: `<button class="btn sm" data-act="newTicket">新建</button>` })}
        <div class="wrap">
          <div class="seg">
            <button class="${tkScope === 'mine' ? 'on' : ''}" data-act="tkScope" data-v="mine">我的工单</button>
            <button class="${tkScope === 'all' ? 'on' : ''}" data-act="tkScope" data-v="all">全部（管理）</button>
          </div>

          <div style="margin-top:12px">
            ${list.length ? list.map(t => {
        const sla = tkSla(t);
        const rate = tkRating(t.id);
        return `
              <div class="card">
                <div class="between">
                  <div class="flex" style="gap:8px;align-items:center;min-width:0">
                    <span class="chip" style="font-size:9px">${t.kind}</span>
                    <b class="f13" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${U.escape(t.title)}</b>
                  </div>
                  <span class="chip ${t.status === '已完成' ? 'green' : t.status === '处理中' ? 'orange' : ''}">${t.status}</span>
                </div>
                <div class="f11 sub mt8">${t.name || ''} · ${t.assigneeName} · ${bzAgo(t.createdAt)}</div>
                <div class="f11 sub" style="margin-top:2px">${U.escape(t.desc || '')}</div>
                ${sla ? `<div class="tk-sla ${sla.overdue ? 'red' : ''}">⏱ ${sla.text} · 超时会自动升级</div>` : ''}
                <div class="tk-log">
                  ${(t.logs || []).map(l => `<div class="l"><i></i><span>${U.escape(l.s)}</span><em>${l.t}</em></div>`).join('')}
                </div>
                ${t.status !== '已完成' ? `<div class="btn-row mt8">
                  <button class="btn sm ghost" style="flex:1" data-act="tkAct" data-id="${t.id}" data-v="done">标记完成</button>
                  <button class="btn sm" style="flex:1" data-act="tkUrge" data-id="${t.id}" data-urge-key="tk:${t.id}" data-urge-label="催一下">催一下</button>
                </div>` : (rate
            ? `<div class="tk-rate"><b>${'★'.repeat(rate.score)}<i>${'★'.repeat(Math.max(0, 5 - rate.score))}</i></b>
                     <span>${(rate.tags || []).join(' · ') || '已评价'}</span></div>`
            : `<div class="btn-row mt8">
                     <button class="btn sm ghost" style="flex:1" data-act="tkRate" data-id="${t.id}" data-title="${U.escape(t.title)}">评价这次服务</button>
                   </div>`)}
              </div>`;
      }).join('') : `<div class="empty">${Mascot.empty()}<div>还没有工单</div>
        <div class="f11" style="margin-top:6px">报修前可以先花 30 秒自查，也许不用等工程师</div></div>`}
          </div>
        </div>
      </div>`,
      mount() { Urge.sync(); }
    };
  }
};

/* 评价：星级 + 标签，评价结果直接跟工单卡片展示 */
ACT.tkRate = function (el) {
  const id = el.dataset.id;
  const tags = ['响应快', '解决彻底', '态度好', '等待久', '没解决'];
  let score = 0;
  const picked = new Set();
  UI.sheet(`
    <h3>这次修得怎么样？</h3>
    <p class="desc">${el.dataset.title || '工单'} · 你的评价会同步给服务团队</p>
    <div class="rate-stars" id="rate-stars">
      ${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" aria-label="${n} 分">★</button>`).join('')}
    </div>
    <div class="rate-tags" id="rate-tags">
      ${tags.map(t => `<button data-t="${t}">${t}</button>`).join('')}
    </div>
    <div class="field"><label>补充说明（选填）</label><input id="rate-note" placeholder="例如：配件带齐了，一次搞定"></div>
    <button class="btn block" id="rate-ok" disabled>提交评价</button>
  `, (sheet) => {
    const starBox = sheet.querySelector('#rate-stars');
    const tagBox = sheet.querySelector('#rate-tags');
    const ok = sheet.querySelector('#rate-ok');
    starBox.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        score = Number(b.dataset.n);
        starBox.querySelectorAll('button').forEach(x => x.classList.toggle('on', Number(x.dataset.n) <= score));
        ok.disabled = false;
      });
    });
    tagBox.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        const t = b.dataset.t;
        if (picked.has(t)) picked.delete(t); else picked.add(t);
        b.classList.toggle('on', picked.has(t));
      });
    });
    ok.addEventListener('click', () => {
      if (!score) return;
      Store.s.ticketRating = Store.s.ticketRating || {};
      Store.s.ticketRating[id] = {
        score: score, tags: Array.from(picked),
        note: (sheet.querySelector('#rate-note').value || '').trim(),
        at: Date.now()
      };
      Store.save();
      UI.closeSheet();
      setTimeout(() => {
        UI.toast(picked.has('没解决') ? '已反馈给服务团队，会安排复核' : '谢谢评价，已同步给服务团队');
        App.refresh(true);
      }, 150);
    });
  });
};

ACT.tkScope = function (el) {
  tkScope = el.dataset.v;
  BZ.tickets = null;
  App.refresh();
};

ACT.tkUrge = function (el) {
  const id = el.dataset.id;
  if (!Urge.fire(el, 'tk', id)) return;   // 冷却中：只提示，不写工单日志
  Biz.ticketAct(id, 'urge').then(o => {
    UI.toast((o && o.msg) || '已催办，工程师会收到提醒');
    BZ.tickets = null;
    if (window.BizFeed) BizFeed.refresh();
    App.refresh(true);
  });
};

ACT.tkAct = function (el) {
  Biz.ticketAct(el.dataset.id, el.dataset.v).then(o => {
    UI.toast((o && o.msg) || '已更新');
    BZ.tickets = null;
    if (window.BizFeed) BizFeed.refresh();
    App.refresh(true);
  });
};

/** 新建工单：先给三条自助排查，再让人决定要不要占一张工单 */
ACT.newTicket = function () {
  UI.sheet(`
    <h3>新建工单</h3>
    <p class="desc">描述越清楚，工程师带对工具的概率越高</p>
    <div class="tk-help" id="tk-help"></div>
    <div class="field"><label>类型</label>
      <select id="tk-kind"><option>IT 运维</option><option>行政设施</option></select></div>
    <div class="field"><label>标题</label><input id="tk-title" placeholder="例如：工位网线口不通"></div>
    <div class="field"><label>紧急程度</label>
      <select id="tk-urgent"><option>一般（24 小时）</option><option>较急（8 小时）</option><option>紧急（2 小时）</option></select></div>
    <div class="field"><label>问题描述</label><textarea id="tk-desc" placeholder="现象、报错信息、已尝试的处理"></textarea></div>
    <button class="btn block" id="tk-ok">提交工单</button>
  `, (sheet) => {
    const help = sheet.querySelector('#tk-help');
    const kindBox = sheet.querySelector('#tk-kind');
    const paintKb = (kind) => {
      help.innerHTML = `
        <div class="th-h">先花 30 秒自查<span>能自己解决就不用排队</span></div>
        ${(TICKET_KB[kind] || []).map(x => `<div class="th-item">
          <b>${x.t}</b><span>${x.s}</span>
        </div>`).join('')}
        <div class="th-foot">都没解决？下面继续提交，工程师会按 SLA 接单</div>`;
    };
    paintKb(kindBox.value);
    kindBox.addEventListener('change', () => paintKb(kindBox.value));

    sheet.querySelector('#tk-ok').addEventListener('click', () => {
      const title = (sheet.querySelector('#tk-title').value || '').trim();
      if (!title) return UI.toast('给工单起个标题');
      const q = {
        kind: kindBox.value,
        title: title,
        desc: sheet.querySelector('#tk-desc').value,
        urgent: sheet.querySelector('#tk-urgent').value
      };
      UI.closeSheet();
      setTimeout(() => {
        Biz.ticketCreate(q).then(o => {
          UI.toast((o && o.msg) || '已提交');
          BZ.tickets = null;
          if (window.BizFeed) BizFeed.refresh();
          App.refresh(true);
        });
      }, 160);
    });
  });
};
