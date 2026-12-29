/* =========================================================================
   办公小管家 · 状态仓库 + 通用 UI + 动作注册表
   ========================================================================= */

const Store = {
  s: null,
  _timer: null,
  _dirty: false,

  /** 读取顺序：Java 端磁盘状态 → 浏览器 localStorage → 内置种子数据 */
  async init() {
    const acc = Accounts.current();
    if (!acc) return { needLogin: true };

    // 本地多账号：每个账号的数据用独立 key 存储，互不相通
    let local = null;
    try {
      const t = localStorage.getItem(Accounts.stateKey(acc.phone));
      if (t) local = JSON.parse(t);
    } catch (e) { }

    const base = seedState();
    // 注意：这里必须拷到新对象，不能 Object.assign(base, pick) —— 那样会把 base 里的
    // 种子字段（尤其是 settings）就地覆盖掉，下面"补字段"就补不回来了，
    // 老版本存档升级后会出现新设置项全部丢失、角色退回普通员工的问题。
    this.s = local ? Object.assign({}, base, local) : base;

    // 兜底 / 迁移：老版本存档缺字段时，以种子数据补齐（新增功能不炸老数据）
    // 账号资料：身份字段（姓名/工号/手机）用账号库覆盖，保证与登录账号一致；
    // 性别/头像/头像框等个人资料保留账号数据里的值，资料页改完不会被重置。
    this.s.user = Object.assign({}, base.user, this.s.user || {});
    this.s.user.name = acc.name;
    this.s.user.displayName = acc.displayName || acc.name;
    this.s.user.empNo = 'YG' + String(acc.empId || acc.phone).replace(/\D/g, '');
    this.s.user.phone = acc.phone;
    this.s.punch = Object.assign({}, base.punch, this.s.punch || {});
    this.s.settings = Object.assign({}, base.settings, this.s.settings || {});
    this.s.leave = Object.assign({}, base.leave, this.s.leave || {});
    this.s.lottery = Object.assign({}, base.lottery, this.s.lottery || {});
    if (!this.s.lottery.won) this.s.lottery.won = {};
    this.s.robots = (this.s.robots && this.s.robots.length ? this.s.robots : ROBOTS.slice())
      .map(r => Object.assign({}, ROBOTS.find(x => x.id === r.id) || {}, r));

    // 新增功能的数据容器（老存档补齐）
    if (!Array.isArray(this.s.cartLines)) this.s.cartLines = [];
    if (!this.s.bus || typeof this.s.bus !== 'object') this.s.bus = {};
    if (!Array.isArray(this.s.foodOrders)) this.s.foodOrders = [];
    if (!Array.isArray(this.s.feedLocal)) this.s.feedLocal = [];
    // V2.2 情感树洞：对话与情绪轨迹只留本机
    if (!this.s.treehole || typeof this.s.treehole !== 'object') {
      this.s.treehole = { msgs: [], moods: [], voice: true };
    }
    if (!Array.isArray(this.s.treehole.msgs)) this.s.treehole.msgs = [];
    if (!Array.isArray(this.s.treehole.moods)) this.s.treehole.moods = [];
    if (!this.s.gymLocal || typeof this.s.gymLocal !== 'object') this.s.gymLocal = {};

    // V1.7：V1.6 的预约按每小时一格存（10:00,11:00），改成半小时粒度后
    // 要补成 10:00,10:30,11:00,11:30，否则旧预约中间那半小时会被重复约走。
    // 与 Java 端 BizStore.load() 的迁移规则保持一致，按 v 标记只跑一次。
    try {
      const bl = this.s.bizLocal;
      if (bl && Array.isArray(bl.bookings)) {
        bl.bookings.forEach(b => {
          if (!b || b.v === 2) return;
          const raw = String(b.slots || '').split(',').filter(Boolean);
          // 已经出现 :30 的，说明本来就是半小时格式（只是没写 v），不能再补
          const legacy = raw.length > 0 && raw.every(s => s.slice(-3) === ':00');
          if (legacy) {
            const out = [];
            raw.forEach(s => {
              if (out.indexOf(s) < 0) out.push(s);
              const half = s.slice(0, 2) + ':30';
              if (out.indexOf(half) < 0) out.push(half);
            });
            b.slots = out.sort().join(',');
          }
          b.v = 2;
        });
      }
    } catch (e) { }

    // 抽奖：每人每天 1 次，跨天自动恢复
    const lot = this.s.lottery;
    if (!lot.lastDate) lot.lastDate = '';
    if (lot.lastDate !== U.today()) {
      lot.freeLeft = 1;
      lot.todayPrize = '';
    }

    this.save();

    // 登录态：本地账号用自己的资料，这里只同步"在线人数"等展示信息，
    // 不再用后端花名册覆盖姓名 / 部门 / 工位。
    try {
      await Session.load();
      Net.emp = acc.empId || acc.phone; // 本地账号用自己工号，不被后端演示账号覆盖
    } catch (e) { /* 离线：保持本地资料 */ }

    return { ok: true };
  },

  save() {
    const acc = Accounts.current();
    const t = JSON.stringify(this.s);
    try {
      if (acc) localStorage.setItem(Accounts.stateKey(acc.phone), t);
    } catch (e) { }
  },

  reset() {
    this.s = seedState();
    this.save();
  },

  /** 积分增减（不足时返回 false） */
  addPoints(n) {
    if (this.s.user.points + n < 0) return false;
    this.s.user.points += n;
    this.save();
    return true;
  }
};

/* ------------------------------------------------------- 奖品库（可自动更新） */
const Prizes = {
  list: (typeof PRIZE_CATALOG !== 'undefined' ? PRIZE_CATALOG.slice() : []),
  meta: { version: '2026 Q4', updatedAt: '2026-11-13', source: 'builtin', nextSync: '24 小时后' },
  _loaded: false,

  /** 从 Java 端拉取最新目录（离线时静默回退到内置库） */
  async load(force) {
    if (!CFG.api) return this.list;
    try {
      const r = await fetch(CFG.api + '/prizes' + (force ? '?refresh=1' : ''), { cache: 'no-store' });
      if (r.ok) {
        const o = await r.json();
        if (o && Array.isArray(o.items) && o.items.length) {
          this.list = o.items;
          this.meta = {
            version: o.version || this.meta.version,
            updatedAt: o.updatedAt || this.meta.updatedAt,
            source: o.source || 'builtin',
            nextSync: o.nextSync || '24 小时后'
          };
          this._loaded = true;
        }
      }
    } catch (e) { /* file:// 或离线：继续用内置库 */ }
    return this.list;
  }
};
window.Prizes = Prizes;

/* -------------------------------------------------------------- 工具函数 */

const U = {
  /** 今天 yyyy-MM-dd */
  today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
  /** 当前时间 HH:mm */
  hhmm() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  },
  /** 星期 */
  week() {
    return '星期' + '日一二三四五六'[new Date().getDay()];
  },
  dateCN() {
    const d = new Date();
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${U.week()}`;
  },
  /** 完整年月日（含年份），实时取系统时间 */
  dateFullCN() {
    const d = new Date();
    return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  },
  /** 实时时钟；withSec=true 时显示到秒 */
  clock(withSec) {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())}` + (withSec ? `:${p(d.getSeconds())}` : '');
  },
  /** 性别符号：男 ♂（天蓝）/ 女 ♀（粉红），返回可上色的 HTML 片段 */
  genderSymbol(g) {
    return g === 'male'
      ? '<span class="gd gd-m" title="男">♂</span>'
      : '<span class="gd gd-f" title="女">♀</span>';
  },
  /** 金额 */
  money(n) {
    return '¥' + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0);
  },
  /** 随机 ID */
  id(prefix) {
    return (prefix || '') + Math.floor(Math.random() * 9000 + 1000);
  },
  escape(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  /** 相对时间文案 */
  ago(mins) {
    if (mins < 1) return '刚刚';
    if (mins < 60) return mins + ' 分钟前';
    return Math.floor(mins / 60) + ' 小时前';
  }
};

/* -------------------------------------------------------------- 交互组件 */

const UI = {
  _timers: [],

  toast(msg, ms) {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .25s, transform .25s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(() => el.remove(), 260);
    }, ms || 1700);
  },

  sheet(html, after) {
    const root = document.getElementById('sheet-root');
    root.innerHTML = `<div class="sheet-mask" data-close="1"></div><div class="sheet"><div class="handle"></div>${html}</div>`;
    root.classList.add('on');
    root.querySelector('.sheet-mask').addEventListener('click', () => UI.closeSheet());
    if (after) after(root.querySelector('.sheet'));
    return root.querySelector('.sheet');
  },

  closeSheet() {
    const root = document.getElementById('sheet-root');
    root.classList.remove('on');
    setTimeout(() => { if (!root.classList.contains('on')) root.innerHTML = ''; }, 260);
  },

  /** 确认框 */
  confirm(title, desc, okText, onOk) {
    UI.sheet(`
      <h3>${title}</h3>
      <p class="desc">${desc || ''}</p>
      <div class="btn-row">
        <button class="btn ghost" style="flex:1" data-close="1" onclick="UI.closeSheet()">再想想</button>
        <button class="btn orange" style="flex:1" id="cfm-ok">${okText || '确定'}</button>
      </div>`, (sheet) => {
      sheet.querySelector('#cfm-ok').addEventListener('click', () => {
        UI.closeSheet();
        setTimeout(onOk, 120);
      });
    });
  },

  every(fn, ms) {
    const id = setInterval(fn, ms);
    UI._timers.push(id);
    return id;
  },

  clearTimers() {
    UI._timers.forEach(clearInterval);
    UI._timers = [];
  }
};

/* ---------------------------------------------------------- 全局动作注册表 */

const ACT = {};

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const fn = ACT[t.dataset.act];
  if (typeof fn === 'function') {
    e.preventDefault();
    fn(t, e);
  }
});

/* 数字输入联动（取消 iOS 缩放） */
document.addEventListener('focusin', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type === 'number') {
    e.target.style.fontSize = '16px';
  }
});
