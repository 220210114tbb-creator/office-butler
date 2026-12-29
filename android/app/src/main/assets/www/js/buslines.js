/* =========================================================================
   通勤班车 · 线路数据与实时推算
   —— 纯前端：车辆没有真实 GPS，位置按「发车时刻 + 站间耗时」推算，
      秒级推进，所以看板上看到的位置和倒计时是随时间真正在动的。
   —— 站名参考北京公交真实站点（望京 / 天通苑 / 国贸 / 中关村 / 通州），
      公司端统一落在「阳光科技园」，和 A 座 / B 座同一套设定。
   —— 时间基准一律走 Ops.now()，Ops.fake 可以在演示与回归里"假装现在几点"。
   ========================================================================= */

const BUS_HUB = '阳光科技园';

/*  stops 按「早班行驶顺序」排（居住区 → 公司）
 *  off   = 从起点站算起的累计分钟
 *  dep   = 两个方向各自从起点站的发车时刻（am 从首站发，pm 从公司端发） */
const BUS_LINES = [
  {
    id: 'l1', no: '1', name: '望京线', short: '望京',
    color: '#D93A2B', soft: '#FDEDEA',
    km: 4.6, gap: 20, note: '接地铁 13 / 15 号线',
    stops: [
      { n: '望京西', off: 0, land: '地铁 13 / 15 号线 A 口' },
      { n: '阜通西大街', off: 4, land: '望京 SOHO 北侧' },
      { n: '望京南', off: 8, land: '地铁 14 号线 B 口' },
      { n: '广顺南大街', off: 12, land: '大望京公园东门' },
      { n: '阳光科技园', off: 18, land: 'A 座北门 · 落客区' }
    ],
    dep: {
      am: ['07:20', '07:40', '08:00', '08:20'],
      pm: ['17:40', '18:00', '18:20', '18:40', '19:00']
    }
  },
  {
    id: 'l2', no: '2', name: '天通苑线', short: '天通苑',
    color: '#2A6FBF', soft: '#EAF1FB',
    km: 17.8, gap: 20, note: '北五环外主力线',
    stops: [
      { n: '天通苑北', off: 0, land: '地铁 5 号线终点 · 公交场站' },
      { n: '天通苑南', off: 5, land: '龙德广场西门' },
      { n: '立水桥', off: 12, land: '地铁 13 / 5 号线换乘' },
      { n: '北苑', off: 20, land: '北苑路北 · 易初莲花' },
      { n: '大屯东', off: 30, land: '地铁 5 号线 D 口' },
      { n: '阳光科技园', off: 45, land: 'A 座北门 · 落客区' }
    ],
    dep: {
      am: ['07:00', '07:20', '07:40', '08:00'],
      pm: ['17:30', '17:50', '18:10']
    }
  },
  {
    id: 'l3', no: '3', name: '国贸线', short: '国贸',
    color: '#1E9E8A', soft: '#E6F6F3',
    km: 14.2, gap: 20, note: '东三环通勤走廊',
    stops: [
      { n: '国贸', off: 0, land: '地铁 1 / 10 号线 C 口' },
      { n: '团结湖', off: 6, land: '地铁 10 号线 A 口' },
      { n: '朝阳公园桥东', off: 13, land: '朝阳公园西门' },
      { n: '酒仙桥', off: 22, land: '798 艺术区南门' },
      { n: '大山桥东', off: 30, land: '望京南 · 京密路辅路' },
      { n: '阳光科技园', off: 40, land: 'B 座东门 · 落客区' }
    ],
    dep: {
      am: ['07:00', '07:20', '07:40', '08:00'],
      pm: ['17:30', '17:50', '18:10', '18:30']
    }
  },
  {
    id: 'l4', no: '4', name: '中关村线', short: '中关村',
    color: '#E0812B', soft: '#FDF2E4',
    km: 19.6, gap: 20, note: '海淀 → 望京 东西向',
    stops: [
      { n: '中关村', off: 0, land: '地铁 4 号线 A 口 · 海龙大厦' },
      { n: '海淀黄庄', off: 5, land: '地铁 10 号线 C 口' },
      { n: '知春路', off: 12, land: '地铁 10 / 13 号线' },
      { n: '健德门', off: 20, land: '地铁 10 号线 A 口' },
      { n: '安贞桥', off: 28, land: '北三环安贞桥东' },
      { n: '三元桥', off: 36, land: '地铁 10 号线 C 口' },
      { n: '阳光科技园', off: 46, land: 'A 座北门 · 落客区' }
    ],
    dep: {
      am: ['07:00', '07:20', '07:40'],
      pm: ['17:30', '17:50', '18:10']
    }
  },
  {
    id: 'l5', no: '5', name: '通州线', short: '通州',
    color: '#7B5BC4', soft: '#F0ECFA',
    km: 24.5, gap: 20, note: '跨城最长线 · 建议早班',
    stops: [
      { n: '通州北苑', off: 0, land: '地铁 6 号线 B 口' },
      { n: '八里桥', off: 6, land: '八通线八里桥站' },
      { n: '管庄', off: 14, land: '管庄路口北' },
      { n: '双桥', off: 22, land: '双桥路口东' },
      { n: '四惠', off: 32, land: '四惠交通枢纽' },
      { n: '大望路', off: 40, land: '地铁 1 号线 A 口' },
      { n: '阳光科技园', off: 58, land: 'B 座东门 · 落客区' }
    ],
    dep: {
      am: ['07:00', '07:20', '07:40'],
      pm: ['17:20', '17:40', '18:00']
    }
  }
];

/* =========================================================================
   BusLive：把「时刻表」算成「车在哪、还有多久到」
   ========================================================================= */

const BusLive = {

  /* ---------------------------------------------------------- 基础换算 */

  now() { return Ops.now(); },

  /** 一天中的分钟数，带秒的小数（车辆才能平滑移动） */
  min(d) {
    const t = d || this.now();
    return t.getHours() * 60 + t.getMinutes() + t.getSeconds() / 60;
  },

  hhmm(v) {
    const m = Math.round(v);
    const h2 = Math.floor(m / 60) % 24;
    return String(h2).padStart(2, '0') + ':' + String(((m % 60) + 60) % 60).padStart(2, '0');
  },

  /** 4 -> "4 分"；1.5 -> "1 分 30 秒" */
  span(v) {
    if (v == null || isNaN(v)) return '—';
    if (v <= 0) return '即将到站';
    if (v < 1) return Math.round(v * 60) + ' 秒';
    if (v >= 60) {
      const h = Math.floor(v / 60), m = Math.round(v - h * 60);
      return m ? `${h} 小时 ${m} 分` : `${h} 小时`;
    }
    const m = Math.floor(v), s = Math.round((v - m) * 60);
    return s >= 30 ? `${m} 分 30 秒` : `${m} 分`;
  },

  /** 倒计时 mm:ss（超过 99 分钟就只说分钟） */
  clock(v) {
    if (v == null || isNaN(v)) return '--:--';
    if (v <= 0) return '00:00';
    if (v >= 100) return Math.floor(v) + '′';
    const m = Math.floor(v), s = Math.floor((v - m) * 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  },

  line(id) { return BUS_LINES.find(l => l.id === id) || null; },

  /* ---------------------------------------------------------- 站点序列 */

  /** 按行驶方向排好的站点：am 首站→公司，pm 公司→首站 */
  seq(line, dir) {
    const total = line.stops[line.stops.length - 1].off;
    const arr = line.stops.map((s, i) => ({
      name: s.n, land: s.land, idx: i,
      off: dir === 'pm' ? total - s.off : s.off
    }));
    if (dir === 'pm') arr.reverse();
    return arr;
  },

  total(line, dir) {
    const st = this.seq(line, dir);
    return st[st.length - 1].off;
  },

  /** 两个端点名 */
  ends(line, dir) {
    const st = this.seq(line, dir);
    return { from: st[0].name, to: st[st.length - 1].name };
  },

  /* ---------------------------------------------------------- 班次 */

  /** 这条线这个方向今天的所有班次（含未发车 / 已到站） */
  runs(line, dir, now) {
    const st = this.seq(line, dir);
    const total = st[st.length - 1].off;
    const n = this.min(now);
    return (line.dep[dir] || []).map((t, k) => {
      const dep = Ops.toMin(t);
      return {
        line: line, dir: dir, seq: st, total: total,
        stamp: t, dep: dep, arr: dep + total, k: k,
        code: line.no + '-' + String(k + 1).padStart(2, '0'),
        state: n < dep ? 'wait' : (n >= dep + total ? 'done' : 'run')
      };
    });
  },

  /** 正在路上的班次 */
  live(line, dir, now) {
    return this.runs(line, dir, now).filter(r => r.state === 'run');
  },

  /** 全线在跑的班次数 */
  liveAll(now) {
    let n = 0;
    BUS_LINES.forEach(l => { n += this.live(l, 'am', now).length + this.live(l, 'pm', now).length; });
    return n;
  },

  /** 某一班此刻在哪个区间、区间内走了多少 */
  pos(run, now) {
    const el = this.min(now) - run.dep;
    if (el < 0 || el > run.total) return null;
    const st = run.seq;
    for (let i = 0; i < st.length - 1; i++) {
      if (el <= st[i + 1].off) {
        const span = st[i + 1].off - st[i].off;
        const p = span > 0 ? (el - st[i].off) / span : 1;
        return {
          i: i, p: Math.max(0, Math.min(1, p)),
          from: st[i], to: st[i + 1],
          el: el, eta: st[i + 1].off - el,
          atFrom: run.dep + st[i].off,
          atTo: run.dep + st[i + 1].off
        };
      }
    }
    const last = st.length - 1;
    return { i: last - 1, p: 1, from: st[last - 1], to: st[last], el: el, eta: 0, atFrom: run.arr, atTo: run.arr };
  },

  /** 某站在某方向上的下一班（还没到站的，含正在开过来的） */
  nextAt(line, dir, stopIdx, now) {
    const st = this.seq(line, dir);
    const s = st.find(x => x.idx === stopIdx);
    if (!s) return null;
    const n = this.min(now);
    const list = (line.dep[dir] || []).map((t, k) => ({
      stamp: t, k: k, dep: Ops.toMin(t), at: Ops.toMin(t) + s.off,
      code: line.no + '-' + String(k + 1).padStart(2, '0')
    }));
    let hit = null, hi = -1;
    for (let i = 0; i < list.length; i++) {
      if (list[i].at >= n) { hit = list[i]; hi = i; break; }
    }
    return {
      stop: s, cur: hit, next: hi >= 0 ? (list[hi + 1] || null) : null,
      stay: hit ? hit.at - n : 0,
      running: hit ? n >= hit.dep : false,
      all: list
    };
  },

  /* ---------------------------------------------------------- 时段与状态 */

  /** 早班 / 晚班：用来决定总览页默认看哪个方向 */
  dirNow(now) {
    const n = this.min(now);
    if (n >= 16 * 60 + 30 && n < 20 * 60 + 30) return 'pm';
    return 'am';
  },

  /** 全站班车状态：run / gap / before / after / ot / rest */
  state(now) {
    const t = now || this.now();
    const w = Ops.HOURS.bus;
    if (w.days.indexOf(t.getDay()) < 0) {
      return { k: 'rest', tone: 'grey', label: '周末停运', sub: '周一 07:00 首班' };
    }
    const n = this.min(t);
    const amLive = BUS_LINES.reduce((a, l) => a + this.live(l, 'am', t).length, 0);
    const pmLive = BUS_LINES.reduce((a, l) => a + this.live(l, 'pm', t).length, 0);
    if (amLive) return { k: 'run', tone: 'green', dir: 'am', label: '早高峰 · 去公司', sub: `${amLive} 班在路上 · 5 条线` };
    if (pmLive) return { k: 'run', tone: 'green', dir: 'pm', label: '晚高峰 · 回家', sub: `${pmLive} 班在路上 · 5 条线` };

    const firstAm = Math.min.apply(null, BUS_LINES.map(l => Ops.toMin(l.dep.am[0])));
    const lastPm = Math.max.apply(null, BUS_LINES.map(l => Ops.toMin(l.dep.pm[l.dep.pm.length - 1]) + this.total(l, 'pm')));
    if (n < firstAm) return { k: 'before', tone: 'grey', label: '今日未开班', sub: `${this.hhmm(firstAm)} 首班发车` };
    if (n > lastPm) {
      if (Ops.otOpen(t) || n >= 19 * 60) {
        return { k: 'ot', tone: 'orange', label: '班车已收班', sub: '加班时段 · 打车可报销' };
      }
      return { k: 'after', tone: 'grey', label: '今日已收班', sub: '明天 07:00 首班' };
    }
    // 09:30–17:20 之间的空窗
    const firstPm = Math.min.apply(null, BUS_LINES.map(l => Ops.toMin(l.dep.pm[0])));
    return { k: 'gap', tone: 'grey', label: '平峰停运', sub: `晚班 ${this.hhmm(firstPm)} 首班` };
  },

  /* ---------------------------------------------------------- 首页联动 */

  /** 首页"下一班"：优先用户设定的线路与上车站，10 小时内没有车就不占位 */
  homeNext(now) {
    const t = now || this.now();
    /* 注意：Store 是 const 声明的，不会挂到 window 上，不能写 window.Store */
    const cfg = (typeof Store !== 'undefined' && Store.s && Store.s.bus) || null;
    const dir = this.dirNow(t);
    const mine = cfg && cfg.lineId ? this.line(cfg.lineId) : null;
    const list = mine ? [mine].concat(BUS_LINES.filter(l => l.id !== mine.id)) : BUS_LINES;

    for (let k = 0; k < list.length; k++) {
      const l = list[k];
      const st = this.seq(l, dir);
      const si = (mine && l.id === mine.id && cfg.stopIdx != null)
        ? cfg.stopIdx : (dir === 'am' ? 1 : st.length - 2);
      const s = st.find(x => x.idx === si) || st[0];
      const nx = this.nextAt(l, dir, s.idx, t);
      if (nx && nx.cur && nx.stay <= 600) {
        return {
          time: this.hhmm(nx.cur.at),
          stamp: nx.cur.stamp,
          line: l.name,
          color: l.color,
          stop: s.name,
          dir: dir,
          stay: nx.stay
        };
      }
    }
    return null;
  }
};
