/* =========================================================================
   办公小管家 · 网络层
   —— 所有"多人共享"的数据都从这里走：健身房预约、园区动态、食堂订单、抽奖
   —— 离线（file:// 打开 APK 时）自动降级为本地单机逻辑，功能不报错
   ========================================================================= */

/* 当前登录工号：
   正式环境由 SSO / 企业微信 OAuth 下发；测试阶段可以用 URL 参数模拟不同员工，
   例如 http://127.0.0.1:47120/index.html?emp=E0101#/gym —— 换个工号就是另一个同事，
   两个浏览器窗口各开一个工号，就能看到"同时使用、互相看得见预约"的效果。 */
const Net = {
  emp: (() => {
    try {
      const q = new URLSearchParams(location.search).get('emp');
      if (q) return q.toUpperCase();
    } catch (e) { }
    return (typeof CFG !== 'undefined' && CFG.emp) || 'E0128';
  })(),
  online: 0,
  roster: 52,
  serverTime: '',
  ok: false,          // 是否连上了多人后端

  /** 拼 URL：自动带上当前工号（正式环境这个参数由 SSO Token 替代） */
  url(path, params) {
    const base = CFG.api || '';
    const p = Object.assign({ emp: this.emp }, params || {});
    const qs = Object.keys(p)
      .filter(k => p[k] !== undefined && p[k] !== null && p[k] !== '')
      .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(p[k]))
      .join('&');
    return base + path + (qs ? '?' + qs : '');
  },

  async get(path, params) {
    if (!CFG.api) return null;
    try {
      const r = await fetch(this.url(path, params), { cache: 'no-store' });
      const o = await r.json();
      this.ok = true;
      return o;
    } catch (e) {
      this.ok = false;
      return null;
    }
  },

  async post(path, params) {
    if (!CFG.api) return null;
    try {
      const r = await fetch(this.url(path, params), { method: 'POST' });
      const o = await r.json();
      this.ok = true;
      return o;
    } catch (e) {
      this.ok = false;
      return null;
    }
  },

  /** 大参数（如头像 dataURL）走 POST body，避免超长 URL 被截断 */
  async postBody(path, params) {
    if (!CFG.api) return null;
    try {
      const base = CFG.api || '';
      const qs = Object.keys(params || {})
        .filter(k => params[k] !== undefined && params[k] !== null)
        .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
        .join('&');
      const r = await fetch(base + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: qs
      });
      const o = await r.json();
      this.ok = true;
      return o;
    } catch (e) {
      this.ok = false;
      return null;
    }
  }
};

/* ------------------------------------------------------------ 当前会话 */
const Session = {
  empId: Net.emp,
  name: '',
  dept: '',
  seat: '',

  /** 拉取登录态：工号 / 姓名 / 部门 / 在线人数 */
  async load() {
    const o = await Net.get('/session');
    if (o && o.ok && o.emp) {
      this.empId = o.emp.id;
      this.name = o.emp.name;
      this.dept = o.emp.dept;
      this.seat = o.emp.seat;
      Net.emp = o.emp.id;
      Net.online = o.online || 0;
      Net.roster = o.roster || 52;
      Net.serverTime = o.serverTime || '';
      return o;
    }
    return null;
  }
};

/* =========================================================================
   每日菜单
   —— 以"日期"为种子的确定性轮换：同一天所有人拿到同一份菜单，次日自动换一批。
   —— 与 Java 端 /api/food/menu 返回的规则一致（同日一致、次日轮换）。
   ========================================================================= */
const Menu = {
  _key: '',
  _list: null,

  hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  },

  /** 今天的菜单（约 70% 的 SKU 上架，剩下的明天再上） */
  today() {
    const key = U.today();
    if (this._key === key && this._list) return this._list;
    this._key = key;
    this._list = this._build(key);
    return this._list;
  },

  _build(dateKey) {
    const groups = {};
    FOOD_CATALOG.forEach(it => {
      (groups[it.cat] = groups[it.cat] || []).push(it);
    });
    const out = [];
    Object.keys(groups).forEach(cat => {
      const arr = groups[cat].slice().sort((a, b) =>
        (this.hash(a.id + dateKey) % 1000) - (this.hash(b.id + dateKey) % 1000));
      // 每个分类至少留 3 个，避免某天出现空分类
      const keep = Math.max(3, Math.round(arr.length * 0.7));
      arr.slice(0, keep).forEach(x => out.push(x));
    });
    const order = FOOD_CATS.map(c => c.id);
    out.sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat) || b.sold - a.sold);
    return out;
  },

  /** 今日推荐（销量最高的 3 个） */
  hot(n) {
    return this.today().slice().sort((a, b) => b.sold - a.sold).slice(0, n || 3);
  },

  /** 按分类取 */
  byCat(cat) {
    return cat && cat !== 'all' ? this.today().filter(x => x.cat === cat) : this.today();
  },

  /** 搜索：菜名 / 描述 / 分类名 */
  search(kw) {
    const k = (kw || '').trim().toLowerCase();
    if (!k) return this.today();
    return this.today().filter(x =>
      x.name.toLowerCase().includes(k) ||
      x.desc.toLowerCase().includes(k) ||
      (FOOD_CATS.find(c => c.id === x.cat) || {}).name.includes(k));
  },

  /** 取单个菜品（含下架判断） */
  get(id) {
    return this.today().find(x => x.id === id) || FOOD_CATALOG.find(x => x.id === id) || null;
  },

  /** 距下次换菜单还有多久 */
  nextSwap() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const mins = Math.max(1, Math.round((next - now) / 60000));
    const h = Math.floor(mins / 60);
    return h > 0 ? `${h} 小时 ${mins % 60} 分后换新` : `${mins} 分钟后换新`;
  }
};

/* ------------------------------------------------------------ 语音时段推测 */
const Voice = {
  /** 当前时段规则 */
  current() {
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    for (const r of VOICE_RULES) {
      if (h >= r.from && h < r.to) return r;
    }
    return VOICE_RULES[VOICE_RULES.length - 1];
  },

  /** 结合真实数据把建议补得更具体（有空房、有快递等） */
  suggest() {
    const rule = this.current();
    const items = rule.items.map(x => Object.assign({}, x));
    const s = Store.s;

    // 中午：把头衔换成今日真实爆款
    if (rule.label === '中午') {
      const hot = Menu.hot(1)[0];
      if (hot) {
        items[0].desc = `${hot.name} · ${hot.sold} 人点过`;
        items[0].to = '/food';
      }
    }
    // 傍晚/下午：如果健身房还有空时段，给出真实房间
    if (rule.label === '傍晚' || rule.label === '下午') {
      const free = (Store.gymCache || []).filter(r => (r.freeCount || 0) > 0);
      if (free.length) {
        const r0 = free[0];
        items[1].desc = `${r0.name} 还有 ${r0.freeCount} 个时段可约`;
        items[1].to = '/gym';
      }
    }
    // 快递：按真实待取数量
    if (rule.label === '午后' && s.express) {
      const n = (s.express || []).filter(e => e.status === '待取件').length;
      if (n) items[2].desc = `B1 驿站 ${n} 件待取`;
    }
    return { rule, items };
  }
};

/* ------------------------------------------------------------ 语音助手理解
   用户键盘输入 / 语音转写后的文字，按关键词匹配到跳转目标；
   匹配不到就给出友好兜底。 */
const VOICE_INTENTS = [
  /* 饮品：不直接进某一家店，先把卖这个的店都列出来，让用户自己挑 */
  { keys: ['奶茶', '果茶', '咖啡', '拿铁', '美式', '甜筒', '圣代', '冰沙', '珍珠', '杨枝甘露', '柠檬水', '果汁', '喝点', '喝什么', '喝杯'], to: '/food', say: '饮品', food: 1, tab: 'drink' },
  /* 三餐：同样先到商家列表，搜到有这道菜的店 */
  { keys: ['牛肉面', '牛柳饭', '盖饭', '炒饭', '披萨', '汉堡', '沙拉', '轻食', '粥', '馄饨', '酸辣粉', '炸鸡', '薯条', '关东煮'], to: '/food', say: '这道菜', food: 1, tab: 'meal' },
  { keys: ['点餐', '点饭', '点个', '点份', '点一份', '吃饭', '饿了', '午饭', '晚饭', '早餐', '中午吃', '晚上吃', '食堂', '外卖', '点单'], to: '/food', say: '外卖点餐' },
  { keys: ['快递', '取件', '拿快递', '取快递', '包裹', '驿站'], to: '/robot?service=express', say: '机器人取快递' },
  { keys: ['打卡', '考勤', '上班', '下班', '迟到'], to: '/punch', say: '打卡' },
  { keys: ['请假', '请个假', '想请假', '休假', '年假', '调休', '病假', '事假'], to: '/leave', say: '请假' },
  { keys: ['会议室', '订房', '订会议室', '预约房间', '开会', '会议', '约个房'], to: '/book?type=meeting', say: '订会议室' },
  { keys: ['健身房', '健身', '锻炼', '运动', '瑜伽', '私教', '团操', '跑步'], to: '/gym', say: '健身房' },
  { keys: ['欧气榜', '抽奖', '积分', '奖品', '排名', '抽一个'], to: '/benefits/rank', say: '欧气榜' },
  { keys: ['按摩', '理疗', '放松', '肩颈', '推拿'], to: '/massage', say: '按摩' },
  { keys: ['工牌', '拍照', '工牌照', '证件照', '拍照片'], to: '/photo', say: '工牌照' },
  { keys: ['报销', '发票', '费用', '差旅', '报销单'], to: '/approval?type=expense', say: '报销' },
  { keys: ['报修', '工单', '维修', '电脑坏了', '网络', '设备故障'], to: '/ticket', say: '报修' },
  { keys: ['班车', '公交', '出行', '坐车', '通勤', '时刻'], to: '/bus', say: '班车' },
  { keys: ['通讯录', '找人', '同事', '电话', '联系'], to: '/contacts', say: '通讯录' },
  { keys: ['公告', '通知', '消息中心'], to: '/notice', say: '公告' },
  { keys: ['机器人', '代办', '送餐', '送东西', '宇树', '取东西'], to: '/robot', say: '机器人代办' },
  { keys: ['访客', '接待', '邀请'], to: '/visitor', say: '访客' },
  { keys: ['车位', '停车', '工位', '设备预约', '预约'], to: '/book', say: '预约资源' },
  { keys: ['天气'], to: '', reply: '今天 22° 晴，空气优，适合去园区散个步～' },
  { keys: ['时间', '几点', '现在几点', '几点了'], to: '', reply: '@time' },
  { keys: ['你是谁', '你好', '嗨', '在吗', '介绍一下'], to: '', reply: '我是小管，你的办公智能助手～ 点餐、打卡、请假、订会议室、取快递……一句话我就能带你办。' }
];

Object.assign(Voice, {
  /** 理解一句话，返回 { to, reply, say }；to 为空表示纯对话（不跳转） */
  parse(text) {
    const t = String(text || '').trim();
    if (!t) return { to: '', reply: '我没听清，能再说一遍吗？' };
    for (const it of VOICE_INTENTS) {
      const hit = it.keys.find(k => t.indexOf(k) >= 0);
      if (!hit) continue;
      /* 吃的喝的：先给商家列表，别替用户决定进哪家 */
      if (it.food) {
        const rows = (window.Shop ? Shop.search(hit) : []);
        const openN = rows.filter(r => Shop.open(r.shop)).length;
        const to = `/food?kw=${encodeURIComponent(hit)}${it.tab ? '&tab=' + it.tab : ''}`;
        const reply = rows.length
          ? `有 ${rows.length} 家店卖「${hit}」${openN ? `，其中 ${openN} 家现在营业` : '，现在都休息了但可以先看菜单'}。你想进哪家？`
          : `暂时没找到卖「${hit}」的店，带你去商家列表看看？`;
        return { to: to, reply: reply, say: it.say };
      }
      let reply = it.reply;
      if (reply === '@time') reply = `现在是 ${U.clock(true)}，工作再忙也别忘了喝水～`;
      if (!reply) reply = it.say ? `好的，这就带你去「${it.say}」` : '好的，我来处理';
      return { to: it.to || '', reply: reply, say: it.say };
    }
    return { to: '', reply: `这个我还在学，暂时没听懂「${t}」。你可以试试：点份牛肉面 / 叫机器人取快递 / 帮我请个假 / 订会议室` };
  },

  /** 麦克风语音识别（Web Speech API）；cb(转写文字)，onerr(错误码)
   *  错误码：unsupported（设备不支持）/ silent（没声音）/ error（识别失败） */
  listen(cb, onerr) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { if (onerr) onerr('unsupported'); return; }
    let rec;
    try { rec = new SR(); } catch (e) { if (onerr) onerr('unsupported'); return; }
    rec.lang = 'zh-CN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let done = false;
    rec.onresult = (e) => {
      done = true;
      const txt = (e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript) || '';
      if (cb) cb(txt);
    };
    rec.onerror = (e) => { done = true; if (onerr) onerr(e.error || 'error'); };
    rec.onend = () => { if (!done && onerr) onerr('silent'); };
    try { rec.start(); } catch (e) { if (onerr) onerr('start-fail'); }
  }
});
