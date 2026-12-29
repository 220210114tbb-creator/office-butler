/* =========================================================================
   办公小管家 · 商家与菜单
   —— 外卖平台不再只有"一家食堂"，而是像美团一样先选店、再进店点菜
   —— 三餐店和饮品店分开：三餐店只配常规小饮料，奶茶/果茶/咖啡/甜筒
      统一放在几家饮品品牌店里（每家品牌都有自己的菜单）
   —— 菜品图沿用 img/food/<id>.jpg（随安装包分发，离线可看）
   ========================================================================= */

/* 两个新 SKU：甜筒 / 圣代，补上饮品店的"冰品"档 */
FOOD_CATALOG.push(
  { id: 'i01', cat: 'sweet', name: '脆皮甜筒', desc: '现打奶浆 + 华夫脆筒', price: 4, old: 0, kcal: 180, icon: '🍦', sold: 2260, good: 98, tag: '人手一支', size: 1 },
  { id: 'i02', cat: 'sweet', name: '草莓圣代', desc: '草莓酱 + 奶油雪顶', price: 7, old: 9, kcal: 240, icon: '🍨', sold: 1180, good: 97, size: 1 }
);

/* 店铺标签（列表页顶部的快捷筛选） */
const SHOP_TABS = [
  { id: 'all', name: '全部', icon: '🍽️' },
  { id: 'meal', name: '三餐', icon: '🍚' },
  { id: 'drink', name: '奶茶饮品', icon: '🧋' },
  { id: 'coffee', name: '咖啡', icon: '☕' },
  { id: 'ice', name: '甜筒冰品', icon: '🍦' },
  { id: 'light', name: '轻食', icon: '🥗' },
  { id: 'night', name: '夜宵', icon: '🌙' }
];

/* -------------------------------------------------------------------------
   商家
   open : 哪些时段营业。work = 正常班 08:30-18:30；ot = 加班档 19:00-21:30
   kind : meal 三餐店 / drink 饮品店
   tags : 列表筛选用（meal / drink / coffee / ice / light / night）
   ------------------------------------------------------------------------- */
const SHOPS = [
  {
    id: 'stove', name: '灶台·现炒饭堂', short: '灶台饭堂', kind: 'meal',
    cuisine: '现炒盖饭 · 家常菜', logo: 'img/food/r01.jpg',
    rating: 4.8, months: 3260, eta: 18, dist: 'A 座 2F · 80m', fee: 2, min: 12,
    promo: '满 30 减 5 · 送餐到工位', tags: ['meal', 'night'],
    open: ['work', 'ot'], pickup: 'A 座 2F 食堂 3 号窗口',
    notice: '11:30–13:00 是高峰，提前 20 分钟下单不用等',
    items: ['r01', 'r02', 'r03', 'r04', 'r05', 'r06', 'r07', 'r08', 't02']
  },
  {
    id: 'noodle', name: '老街面馆', short: '老街面馆', kind: 'meal',
    cuisine: '手工面 · 馄饨 · 汤粉', logo: 'img/food/n01.jpg',
    rating: 4.7, months: 2840, eta: 16, dist: 'A 座 2F · 110m', fee: 2, min: 10,
    promo: '加面免费 · 汤底每日现熬', tags: ['meal', 'night'],
    open: ['work', 'ot'], pickup: 'A 座 2F 食堂 5 号窗口',
    notice: '面现煮，出餐约 6 分钟，建议到窗口取',
    items: ['n01', 'n02', 'n03', 'n04', 'n05', 'n06', 'n07', 'n08', 't01', 't05', 's04']
  },
  {
    id: 'xiang', name: '湘辣小炒', short: '湘辣小炒', kind: 'meal',
    cuisine: '湖南小炒 · 下饭神器', logo: 'img/food/c09.jpg',
    rating: 4.6, months: 1960, eta: 22, dist: 'B 座 1F · 260m', fee: 2, min: 15,
    promo: '两人拼单减 6 元', tags: ['meal'],
    open: ['work'], pickup: 'B 座 1F 美食档 8 号',
    notice: '辣度可备注：微辣 / 中辣 / 特辣，厨师现炒',
    items: ['c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08', 'c09', 'c10', 'r03']
  },
  {
    id: 'burger', name: '堡堡工坊', short: '堡堡工坊', kind: 'meal',
    cuisine: '手作汉堡 · 炸物小食', logo: 'img/food/h01.jpg',
    rating: 4.7, months: 2410, eta: 20, dist: 'A 座 1F · 150m', fee: 3, min: 15,
    promo: '套餐立减 4 元 · 薯条买一送一', tags: ['meal', 'night'],
    open: ['work', 'ot'], pickup: 'A 座 1F 西侧取餐柜',
    notice: '汉堡现做，高峰期建议提前下单',
    items: ['h01', 'h02', 'h03', 'h04', 'h05', 'h06', 'h07', 's01', 's02', 's03', 's07']
  },
  {
    id: 'pizza', name: '那不勒斯披萨', short: '那不勒斯', kind: 'meal',
    cuisine: '手工披萨 · 意式烤炉', logo: 'img/food/p02.jpg',
    rating: 4.5, months: 980, eta: 28, dist: 'C 座 1F · 380m', fee: 3, min: 30,
    promo: '9 寸升 12 寸 +12 元', tags: ['meal'],
    open: ['work'], pickup: 'C 座 1F 披萨窗口',
    notice: '披萨现烤，约 15 分钟出炉，建议提前点',
    items: ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 's01', 's04', 's08', 'w01']
  },
  {
    id: 'light', name: '轻食研究所', short: '轻食研究所', kind: 'meal',
    cuisine: '沙拉 · 低脂 · 高蛋白', logo: 'img/food/l01.jpg',
    rating: 4.9, months: 1520, eta: 15, dist: 'A 座 3F · 200m', fee: 2, min: 12,
    promo: '健身打卡立减 3 元', tags: ['meal', 'light'],
    open: ['work'], pickup: 'A 座 3F 健身区前台',
    notice: '所有沙拉现拌，酱汁默认分装',
    items: ['l01', 'l02', 'l03', 'l04', 'l05', 'l06', 'l07', 't04', 't06', 'w04']
  },
  {
    id: 'porridge', name: '深夜粥铺', short: '深夜粥铺', kind: 'meal',
    cuisine: '砂锅粥 · 夜宵 · 小吃', logo: 'img/food/t01.jpg',
    rating: 4.8, months: 1180, eta: 20, dist: 'A 座 2F · 90m', fee: 2, min: 10,
    promo: '21:00 后夜宵 9 折', tags: ['meal', 'night'],
    open: ['work', 'ot'], pickup: 'A 座 2F 食堂 9 号窗口',
    notice: '加班档照常营业，粥一直温着',
    items: ['t01', 't02', 't03', 't04', 't05', 't06', 'w03', 'w06', 's05', 's06']
  },

  /* ------------------------------ 饮品品牌 ------------------------------ */
  {
    id: 'mixue', name: '蜜雪冰城', short: '蜜雪冰城', kind: 'drink',
    cuisine: '奶茶 · 果茶 · 咖啡 · 甜筒', logo: 'img/food/i01.jpg',
    rating: 4.8, months: 5620, eta: 12, dist: 'A 座 1F · 60m', fee: 1, min: 6,
    promo: '甜筒第二支半价 · 满 20 减 3', tags: ['drink', 'coffee', 'ice'],
    open: ['work', 'ot'], pickup: 'A 座 1F 饮品吧台',
    notice: '自带杯减 2 元，冰量/糖度可备注',
    items: ['d05', 'd06', 'd08', 'd02', 'd01', 'd22', 'i01', 'i02', 'd04']
  },
  {
    id: 'goodme', name: '古茗', short: '古茗', kind: 'drink',
    cuisine: '奶茶 · 果茶 · 轻乳茶', logo: 'img/food/d03.jpg',
    rating: 4.7, months: 4380, eta: 14, dist: 'A 座 1F · 90m', fee: 1, min: 8,
    promo: '第二杯半价 · 少冰少糖可备注', tags: ['drink', 'coffee'],
    open: ['work'], pickup: 'A 座 1F 饮品吧台',
    notice: '鲜果现切，果茶可能含少量果肉',
    items: ['d03', 'd05', 'd08', 'd21', 'd25', 'd01', 'd04', 'd06']
  },
  {
    id: 'luckin', name: '瑞幸咖啡', short: '瑞幸咖啡', kind: 'drink',
    cuisine: '现磨咖啡 · 生椰 · 瑞纳冰', logo: 'img/food/d10.jpg',
    rating: 4.9, months: 6140, eta: 10, dist: 'A 座 1F · 40m', fee: 1, min: 9,
    promo: '周一咖啡 9.9 · 自带杯减 3', tags: ['drink', 'coffee', 'ice'],
    open: ['work', 'ot'], pickup: 'A 座 1F 咖啡吧台',
    notice: '咖啡豆每日现磨，可备注少冰 / 去糖',
    items: ['d01', 'd02', 'd09', 'd10', 'd11', 'd12', 'd13', 'd16', 'd17', 'd18', 'd23', 'd24']
  },
  {
    id: 'chabaidao', name: '茶百道', short: '茶百道', kind: 'drink',
    cuisine: '奶茶 · 果茶 · 冰沙', logo: 'img/food/d21.jpg',
    rating: 4.6, months: 3120, eta: 15, dist: 'A 座 1F · 120m', fee: 1, min: 8,
    promo: '大杯免费升 · 满 25 减 4', tags: ['drink', 'ice'],
    open: ['work'], pickup: 'A 座 1F 饮品吧台',
    notice: '珍珠每小时现煮一锅，口感更弹',
    items: ['d03', 'd05', 'd06', 'd08', 'd21', 'd22', 'd25', 'd04']
  }
];

/* -------------------------------------------------------------------------
   店铺工具
   ------------------------------------------------------------------------- */
const Shop = {
  all() { return SHOPS; },

  get(id) { return SHOPS.find(s => s.id === id) || null; },

  /** 当前处在哪个时段：work / ot / closed */
  phase() { return (window.Ops && Ops.phase()) || 'work'; },

  /** 这家店现在接不接单 */
  open(shop) {
    if (!shop) return false;
    return (shop.open || []).indexOf(this.phase()) >= 0;
  },

  /** 列表页 / 店头用的状态文案 */
  status(shop) {
    const open = this.open(shop);
    const phase = this.phase();
    if (open) return {
      open: 1,
      label: phase === 'ot' ? '加班档营业中' : '营业中',
      short: phase === 'ot' ? '加班档' : '营业',
      hint: phase === 'ot' ? '21:30 收档' : '正常接单'
    };
    return {
      open: 0,
      label: phase === 'ot' ? '休息中' : '已打烊',
      short: '休息中',
      hint: this.nextText(shop)
    };
  },

  /** "今晚 19:00 开加班档" / "明早 08:30 开灶" */
  nextText(shop) {
    const phase = this.phase();
    const canOt = (shop.open || []).indexOf('ot') >= 0;
    if (phase === 'work') return canOt ? '今晚 19:00 开加班档' : '明天 08:30 开灶';
    if (phase === 'ot') return '明天 08:30 开灶';
    // closed：18:30-19:00 之间，或者 21:30 之后 / 早上 8:30 前
    const now = Ops.nowMin();
    if (now >= Ops.toMin('18:30') && now < Ops.toMin('19:00')) {
      return canOt ? '今晚 19:00 开加班档' : '明天 08:30 开灶';
    }
    if (now < Ops.toMin('08:30')) return '今早 08:30 开灶';
    return '明早 08:30 开灶';
  },

  /** 这家店上架的全部菜品（含每日售罄标记） */
  menu(shop) {
    if (!shop) return [];
    return (shop.items || []).map(id => Menu.get(id)).filter(Boolean);
  },

  /** 按分类取这家店的菜 */
  byCat(shop, cat) {
    const list = this.menu(shop);
    return cat && cat !== 'all' ? list.filter(x => x.cat === cat) : list;
  },

  /** 这家店有哪些分类（带数量），用于店内的左侧分类栏 */
  cats(shop) {
    const list = this.menu(shop);
    const out = [{ id: 'all', name: '全部', icon: '🍽️', n: list.length }];
    FOOD_CATS.forEach(c => {
      if (c.id === 'all') return;
      const n = list.filter(x => x.cat === c.id).length;
      if (n) out.push({ id: c.id, name: c.name, icon: c.icon, n: n });
    });
    return out;
  },

  /** 这道菜在哪些店能买到（语音/搜索要让人自己选店） */
  ofItem(itemId, kw) {
    const k = String(kw || '').toLowerCase();
    return SHOPS.filter(s => {
      if ((s.items || []).indexOf(itemId) < 0) return false;
      if (!k) return true;
      return true;
    });
  },

  /**
   * 搜店 / 搜菜：返回 { shop, hits:[菜名] }
   * 搜"奶茶"能出所有卖奶茶的店；搜"牛肉面"只出有这道菜的店
   */
  search(kw) {
    const k = String(kw || '').trim().toLowerCase();
    if (!k) return SHOPS.map(s => ({ shop: s, hits: [] }));
    const out = [];
    SHOPS.forEach(s => {
      const hits = [];
      if (s.name.toLowerCase().indexOf(k) >= 0 || s.cuisine.toLowerCase().indexOf(k) >= 0) {
        out.push({ shop: s, hits: [], nameHit: 1 });
        return;
      }
      (s.items || []).forEach(id => {
        const d = Menu.get(id);
        if (!d) return;
        if (d.name.toLowerCase().indexOf(k) >= 0 || d.desc.toLowerCase().indexOf(k) >= 0) {
          if (hits.indexOf(d.name) < 0) hits.push(d.name);
        }
      });
      if (hits.length) out.push({ shop: s, hits: hits });
    });
    return out;
  },

  /** 列表筛选：tab + 关键词 + 只看营业中 */
  list(tab, kw, onlyOpen) {
    let rows = this.search(kw);
    if (tab && tab !== 'all') rows = rows.filter(r => (r.shop.tags || []).indexOf(tab) >= 0);
    if (onlyOpen) rows = rows.filter(r => this.open(r.shop));
    return rows;
  },

  /** 这家店的起送 / 配送费 */
  fee(shop) { return shop ? shop.fee : 2; },
  min(shop) { return shop ? shop.min : 12 },

  /** 出餐排队：按店铺 + 小时做种子，同一天不会乱跳 */
  queue(shop) {
    const phase = this.phase();
    if (!this.open(shop)) return { queue: 0, wait: 0, pct: 4, level: '休息', levelText: '暂停接单' };
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    const peak = (h >= 11.3 && h <= 13.2) || (h >= 17.8 && h <= 18.6) ? 1.7 : 1;
    const seed = Menu.hash(shop.id + U.today() + new Date().getHours());
    const q = Math.max(0, Math.round((3 + (seed % 9)) * peak * (shop.kind === 'drink' ? 0.8 : 1)));
    const wait = Math.max(3, Math.round(q * (shop.kind === 'drink' ? 1.2 : 2.1) + 4));
    const level = q <= 3 ? '空' : q <= 8 ? '适中' : '较挤';
    return {
      queue: q, wait: wait, level: level,
      levelText: level === '空' ? '不用等' : level === '适中' ? '等一会儿' : '建议错峰',
      pct: Math.min(100, Math.round(q * 7 + 16))
    };
  }
};

window.Shop = Shop;
