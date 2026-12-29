/* =========================================================================
   办公小管家 · 运营时段
   —— 正常班 08:30-18:30；加班档 19:00-21:30；班车 07:00-19:20（工作日）
   —— 页面随时能看；"能不能真的下单 / 叫车"统一看这里
   —— 只改 Ops.HOURS 就能调全站作息
   ========================================================================= */

const Ops = {
  HOURS: {
    work: { start: '08:30', end: '18:30', days: [0, 1, 2, 3, 4, 5, 6], name: '正常班' },
    ot: { start: '19:00', end: '21:30', days: [1, 2, 3, 4, 5], name: '加班档' },
    /* 首班 07:00 发车；末班 19:00 发车、19:20 前陆续到站 */
    bus: { start: '07:00', end: '19:20', days: [1, 2, 3, 4, 5], name: '工作日' }
  },

  /* 时间段文案里那个"–"用短横，避免部分安卓字体把它渲染成方块 */
  DASH: '–',

  /* 演示 / 联调用：给个 Date 就能"假装现在是几点"，不改系统时钟 */
  fake: null,
  now() { return this.fake || new Date(); },

  toMin(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
    return m ? (+m[1]) * 60 + (+m[2]) : 0;
  },

  nowMin(d) {
    const t = d || this.now();
    return t.getHours() * 60 + t.getMinutes();
  },

  /** "正常班 08:30–18:30" */
  text(key) {
    const w = this.HOURS[key] || this.HOURS.work;
    return `${w.name} ${w.start}${this.DASH}${w.end}`;
  },

  /** 外卖页脚用的一句话营业时间 */
  foodHoursText() {
    return `正常班 ${this.HOURS.work.start}${this.DASH}${this.HOURS.work.end} · 加班档 ${this.HOURS.ot.start}${this.DASH}${this.HOURS.ot.end}`;
  },

  /** 这一天的这个时段开不开门 */
  open(key, d) {
    const w = this.HOURS[key] || this.HOURS.work;
    const t = d || this.now();
    if (w.days.indexOf(t.getDay()) < 0) return false;
    const n = this.nowMin(t);
    return n >= this.toMin(w.start) && n < this.toMin(w.end);
  },

  /** 为什么关着：weekend / before / after / ''（开着） */
  why(key, d) {
    if (this.open(key, d)) return '';
    const w = this.HOURS[key] || this.HOURS.work;
    const t = d || this.now();
    if (w.days.indexOf(t.getDay()) < 0) return 'weekend';
    return this.nowMin(t) < this.toMin(w.start) ? 'before' : 'after';
  },

  workOpen() { return this.open('work'); },
  otOpen() { return this.open('ot'); },
  busOpen() { return this.open('bus'); },

  /** 当前处于哪个时段：work / ot / closed */
  phase() {
    if (this.open('work')) return 'work';
    if (this.open('ot')) return 'ot';
    return 'closed';
  },

  phaseText() {
    const p = this.phase();
    return p === 'work' ? '正常班' : p === 'ot' ? '加班档' : '休息中';
  },

  /** 外卖总开关：只要有一个时段开着，就还有店在营业 */
  foodOpen() { return this.phase() !== 'closed'; },

  /* ------------------------------------------------------------ 下一次开门 */

  /** 下一次这个时段的开始时间（Date） */
  nextStart(key, d) {
    const w = this.HOURS[key] || this.HOURS.work;
    const t = d || this.now();
    const start = this.toMin(w.start);
    for (let i = 0; i <= 7; i++) {
      const day = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i);
      if (w.days.indexOf(day.getDay()) < 0) continue;
      if (i === 0 && this.nowMin(t) >= start) continue;
      day.setHours(Math.floor(start / 60), start % 60, 0, 0);
      return day;
    }
    return null;
  },

  /** 下一次有饭吃：正常班 / 加班档里挑最早的那个 */
  nextMeal(d) {
    const t = d || this.now();
    const list = [this.nextStart('work', t), this.nextStart('ot', t)].filter(Boolean);
    if (!list.length) return null;
    return list.sort((a, b) => a - b)[0];
  },

  dayWord(date) {
    const t = this.now();
    const d0 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    const d1 = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = Math.round((d1 - d0) / 86400000);
    if (diff === 0) return '今天';
    if (diff === 1) return '明天';
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()];
  },

  hhmm(date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  },

  /** 把 Date 说成人话："今早 08:30" / "今晚 19:00" / "明天 08:30" */
  sayTime(date) {
    if (!date) return '稍后';
    const word = this.dayWord(date);
    const hm = this.hhmm(date);
    if (word === '今天') return (date.getHours() < 12 ? '今早 ' : '今晚 ') + hm;
    if (word === '明天') return (date.getHours() < 12 ? '明早 ' : '明天 ') + hm;
    return `${word} ${hm}`;
  },

  /** 兼容老调用：nextOpen('food') 之类 */
  nextOpen(key, d) {
    if (key === 'food') return this.sayTime(this.nextMeal(d));
    return this.sayTime(this.nextStart(key, d));
  },

  /* ------------------------------------------------------------ 商家状态 */

  /** 这家店为什么关着；开着返回 null */
  shopWhy(shop) {
    if (!shop || (window.Shop && Shop.open(shop))) return null;
    const canOt = (shop.open || []).indexOf('ot') >= 0;
    const p = this.phase();
    const n = this.nowMin();

    if (p === 'ot') return {
      code: 'otClosed',
      title: '这家今晚不开加班档',
      desc: `本店只在正常班接单，菜单随时能看；想吃的话 ${this.nextOpen('food')} 见。`
    };

    if (p === 'closed' && n < this.toMin('08:30')) return {
      code: 'before',
      title: '后厨还没生火',
      desc: `本店 ${this.HOURS.work.start} 开灶，先看看菜单，开灶就能下单。`
    };

    if (p === 'closed' && n >= this.toMin('18:30') && n < this.toMin('19:00')) {
      return canOt ? {
        code: 'otSoon',
        title: '后厨在备加班档',
        desc: `本店 ${this.HOURS.ot.start} 开加班档，先挑好，开灶直接下。`
      } : {
        code: 'break',
        title: '晚饭档收啦',
        desc: `本店今天不打加班档，${this.nextOpen('food')} 再开灶。`
      };
    }

    return {
      code: 'after',
      title: '今天收摊啦',
      desc: `本店 ${this.HOURS.work.start}${this.DASH}${this.HOURS.work.end} 接单，购物车帮你留着，${this.nextOpen('food')} 开灶。`
    };
  },

  /** 商家打烊提示（进店 / 下单被拦时弹的那张卡） */
  shopClosedSheet(shop) {
    const r = this.shopWhy(shop) || {
      title: '这家现在不接单',
      desc: '菜单可以先看，开灶后再来下单。'
    };
    const canOt = (shop.open || []).indexOf('ot') >= 0;
    UI.sheet(`
      <div class="center ops-sheet">
        <div class="ops-art">${Mascot.art('food')}</div>
        <h3>${r.title}</h3>
        <p class="desc">${r.desc}</p>
        <div class="ops-hours">
          <span>正常班</span><b>${this.text('work').replace('正常班 ', '')}</b>
        </div>
        ${canOt ? `<div class="ops-hours" style="margin-top:8px">
          <span>加班档</span><b>${this.text('ot').replace('加班档 ', '')}</b>
        </div>` : ''}
        <div class="ops-hours" style="margin-top:8px">
          <span>下次开灶</span><b>${Shop.nextText(shop)}</b>
        </div>
        <button class="btn block" style="margin-top:14px" data-close="1" onclick="UI.closeSheet()">好，先看菜单</button>
        <button class="btn block ghost" style="margin-top:8px" id="ops-remind">开灶提醒我</button>
      </div>`, (sheet) => {
      const r2 = sheet.querySelector('#ops-remind');
      if (r2) r2.onclick = () => {
        UI.closeSheet();
        setTimeout(() => UI.toast(`已记下 · ${Shop.nextText(shop)}喊你吃饭`, 2000), 200);
      };
    });
  },

  /** 兼容老调用：整站关门的提示 */
  foodClosedSheet() {
    this.shopClosedSheet(SHOPS[0]);
  },

  /** 班车不在运营时段的提示语 */
  busNote() {
    const w = this.why('bus');
    if (w === 'before') return {
      title: '首班车还没发',
      desc: `班车 ${this.text('bus')} 运营，时刻表随时可查，先看看几点走。`,
      taxi: 0
    };
    if (w === 'weekend') return {
      title: '周末班车停运',
      desc: `班车只在${this.text('bus')}跑，今天想走可以叫辆企业滴滴。`,
      taxi: 1
    };
    return {
      title: '末班车已收车',
      desc: `班车 ${this.text('bus')} 运营，这个点已经没有班次了，加班打车可以走企业账户。`,
      taxi: 1
    };
  }
};

window.Ops = Ops;
