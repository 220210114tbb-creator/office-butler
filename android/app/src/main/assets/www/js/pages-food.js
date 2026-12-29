/* =========================================================================
   办公小管家 · 饿死了么（多商家外卖）
   —— 先选店，再进店点菜；三餐店与奶茶/咖啡/甜筒店分开
   —— 非营业时段：菜单照常看、购物车照常加，只是提交订单会被拦下并说明原因
   —— 菜品数据见 data.js 的 FOOD_CATALOG，商家见 shops.js
   ========================================================================= */

let shopTab = 'all';          // 商家列表的分类：三餐 / 奶茶饮品 / 咖啡 …
let shopSort = 'smart';       // 综合 / 销量 / 距离
let shopOnlyOpen = false;     // 只看营业中
let shopKw = '';              // 商家列表搜索词
let foodCat = 'all';          // 店内分类
let foodKw = '';              // 店内搜索词
let foodMode = '送到工位';     // 送到工位 / 自取
let foodNote = '';
let foodModeTouched = false;
let foodShopId = '';          // 当前进入的店
let _foodTimer = null;
let _shopTimer = null;

const FOOD_FEE = { deliver: 2, min: 12 };

/* ---------------------------------------------------------------------
   购物车：按店分开存
   —— 美团里换一家店，上一家的购物车还在，回来能接着点
   --------------------------------------------------------------------- */
function cartStore() {
  if (!Store.s.carts || typeof Store.s.carts !== 'object') Store.s.carts = {};
  // 老版本只有一个全局 cartLines：迁到第一家店的购物车里，别让用户的东西丢了
  if (Array.isArray(Store.s.cartLines) && Store.s.cartLines.length && !Object.keys(Store.s.carts).length) {
    Store.s.carts[SHOPS[0].id] = Store.s.cartLines;
  }
  Store.s.cartLines = [];
  return Store.s.carts;
}

function lastShopId() {
  return Store.s.lastShop || SHOPS[0].id;
}

function currentShop() {
  return Shop.get(foodShopId) || Shop.get(lastShopId()) || SHOPS[0];
}

function cartLines(shopId) {
  const id = shopId || foodShopId || lastShopId();
  const c = cartStore();
  if (!Array.isArray(c[id])) c[id] = [];
  return c[id];
}

function cartCount(shopId) {
  return cartLines(shopId).reduce((a, l) => a + l.qty, 0);
}

function cartGoods(shopId) {
  return cartLines(shopId).reduce((a, l) => a + l.price * l.qty, 0);
}

function cartSpecText(l) {
  return Object.values(l.spec || {}).filter(Boolean).join(' · ');
}

function addToCart(shopId, id, spec, qty, price) {
  const d = Menu.get(id) || FOOD_CATALOG.find(x => x.id === id);
  if (!d) return;
  const cleanSpec = {};
  Object.keys(spec || {}).forEach(k => { if (spec[k]) cleanSpec[k] = spec[k]; });
  const key = id + '|' + Object.values(cleanSpec).join('/');
  const lines = cartLines(shopId);
  const hit = lines.find(l => l.key === key);
  const unit = price || d.price;
  if (hit) hit.qty += qty;
  else lines.push({ key: key, id: id, name: d.name, price: unit, qty: qty, spec: cleanSpec });
  Store.save();
}

/* ---------------------------------------------------------------------
   订单进度：按"这一单下了多久"往前推，不靠常驻定时器
   --------------------------------------------------------------------- */
const FOOD_PREP_MIN = 6;
const FOOD_STALE_MIN = 240;

function orderAgeMin(o) {
  if (!o) return null;
  let t = Number(o.at) || 0;
  if (!t) {
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(o.date || '');
    const h = /^(\d{1,2}):(\d{2})$/.exec(o.time || '');
    if (!d || !h) return null;
    t = new Date(+d[1], +d[2] - 1, +d[3], +h[1], +h[2], 0).getTime();
  }
  return Math.max(0, Math.round((Date.now() - t) / 60000));
}

function pumpOrders() {
  const list = Store.s.foodOrders || [];
  let picked = null;
  let changed = false;
  list.forEach(o => {
    if (!o || o.status === '已送达' || o.status === '已取消') return;
    const age = orderAgeMin(o);
    if (age == null) return;
    if (age >= FOOD_STALE_MIN) {
      o.status = '已送达';
      o.stale = 1;
      changed = true;
      return;
    }
    if (o.status === '备餐中' && age >= FOOD_PREP_MIN) {
      o.status = '待取餐';
      o.readyAt = U.hhmm();
      changed = true;
      if (!o.__notified) { o.__notified = 1; picked = o; }
    }
  });
  if (changed) Store.save();
  if (picked) {
    setTimeout(() => {
      UI.toast(`${picked.shopName || '食堂'}的餐好了，取餐码 ${picked.code}`);
    }, 700);
  }
  return picked;
}

function activeOrder() {
  return (Store.s.foodOrders || []).find(o =>
    o && o.date === U.today() && (o.status === '备餐中' || o.status === '待取餐')) || null;
}

function orderRemain(o) {
  if (!o) return 0;
  if (o.status === '待取餐') return 0;
  const age = orderAgeMin(o) || 0;
  return Math.max(0, (o.queue || 3) - Math.floor(age / 2));
}

/* 首页推荐卡上的那句话 */
const FoodQueue = {
  line() {
    const open = SHOPS.filter(s => Shop.open(s));
    if (!open.length) return `现在没有店接单 · ${Ops.nextOpen('food')} 开灶`;
    const best = open.map(s => ({ s: s, q: Shop.queue(s) })).sort((a, b) => a.q.wait - b.q.wait)[0];
    return `附近 ${open.length} 家营业 · ${best.s.short}最快，约 ${best.q.wait} 分钟`;
  }
};

/** 售罄：每天约 7% 的菜卖完，固定到当天 */
function dishSoldOut(d) {
  if (!d) return false;
  if (d.__so === undefined) d.__so = (Menu.hash(d.id + U.today() + 'soldout') % 100) < 7;
  return d.__so;
}

function foodMem() {
  if (!Store.s.foodMem || typeof Store.s.foodMem !== 'object') Store.s.foodMem = {};
  return Store.s.foodMem;
}

/** 常点：只统计这家店点过的菜 */
function foodFavorites(n) {
  const shop = currentShop();
  const cnt = {};
  (Store.s.foodOrders || []).forEach(o => {
    if (o.shopId && o.shopId !== shop.id) return;
    (o.lines || []).forEach(l => { cnt[l.id] = (cnt[l.id] || 0) + l.qty; });
  });
  const menu = Shop.menu(shop).filter(d => !dishSoldOut(d));
  const arr = Object.keys(cnt).map(id => ({ id: id, qty: cnt[id], d: Menu.get(id) }))
    .filter(x => x.d && menu.indexOf(x.d) >= 0)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, n || 3);
  if (arr.length) return arr;
  return menu.slice().sort((a, b) => b.sold - a.sold).slice(0, n || 3).map(d => ({ id: d.id, qty: 0, d: d }));
}

/* ---------------------------------------------------------------------
   页面路由
   --------------------------------------------------------------------- */
PAGES.food = {
  view(sub, q) {
    if (sub === 'shop') return foodShopView(q);
    if (sub === 'checkout') return foodCheckoutView(q);
    if (sub === 'orders') return foodOrdersView();
    if (sub === 'order') return foodOrderView(q.id);
    return foodHomeView(q);
  }
};

/* =========================================================================
   一、商家列表（美团式：先挑店）
   ========================================================================= */

const SHOP_PROMOS = [
  { shop: 'stove', item: 'r01', tag: '今日主推', title: '黑椒牛柳饭 19 元', sub: '现炒牛柳 + 时蔬，出锅 8 分钟送到工位', cta: '去这家' },
  { shop: 'mixue', item: 'i01', tag: '下午茶 · 第二支半价', title: '脆皮甜筒 4 元', sub: '奶茶 / 果茶 / 咖啡 / 甜筒，一家全齐', cta: '去点单' },
  { shop: 'noodle', item: 'n01', tag: '暖胃首选', title: '红烧牛肉面 17 元', sub: '手工拉面 + 大块牛腩，汤头熬足 6 小时', cta: '去这家' }
];

function foodHomeView(q) {
  if (q && q.tab) shopTab = q.tab;
  if (q && q.kw !== undefined) shopKw = q.kw;
  if (q && q.open) shopOnlyOpen = q.open === '1';
  pumpOrders();
  migrateLastShop();

  const phase = Ops.phase();
  const all = Shop.list(shopTab, shopKw, shopOnlyOpen);
  const rows = sortShops(all);
  const openN = SHOPS.filter(s => Shop.open(s)).length;
  const active = activeOrder();
  const aRemain = orderRemain(active);
  const aAge = active ? (orderAgeMin(active) || 0) : 0;
  const kw = shopKw.trim();

  return {
    html: `
    <div class="page food-page shop-list-page">
      ${navBar('饿死了么', {
      sub: `${Store.s.user.seat.split('-')[0] || 'A 座'} · ${phase === 'work' ? '正常班' : phase === 'ot' ? '加班档' : '休息中'}`,
      right: `<button class="btn sm ghost" data-act="go" data-to="/food/orders">订单</button>`
    })}

      <div class="wrap" style="padding-bottom:0">
        <div class="shop-loc" data-act="foodAddr">
          <span class="pin">📍</span>
          <div class="grow">
            <b>${Store.s.user.seat}</b>
            <small>${foodMode === '自取' ? '到店自取 · 就近窗口' : '送到工位 · 配送费按店收取'}</small>
          </div>
          <span class="f11 sub">${foodMode} ›</span>
        </div>

        <div class="shop-search">
          <span>🔍</span>
          <input id="shop-search" type="search" placeholder="搜店名、菜品，如：牛肉面 / 奶茶 / 咖啡"
                 value="${U.escape(shopKw)}" autocomplete="off">
          ${shopKw ? '<button data-act="shopClearKw">✕</button>' : ''}
        </div>

        <div class="shop-tabs" data-xrail>
          ${SHOP_TABS.map(t => `
            <button class="${t.id === shopTab ? 'on' : ''}" data-act="shopTab" data-v="${t.id}">
              <i>${t.icon}</i><span>${t.name}</span>
            </button>`).join('')}
        </div>

        ${phase === 'closed' ? `
        <div class="food-closed" data-act="shopHours">
          <div class="fc-ico">🌙</div>
          <div class="grow">
            <b>这个点后厨都收摊了</b>
            <span>${openN ? openN + ' 家还在营业' : '菜单都能看，购物车也能加，' + Ops.nextOpen('food') + ' 开灶'} · 点我看看营业时间</span>
          </div>
          <span class="fc-arr">›</span>
        </div>` : phase === 'ot' ? `
        <div class="shop-phase ot">
          <span class="sp-ico">🌃</span>
          <div class="grow"><b>加班档 · ${openN} 家店还开着</b><span>19:00–21:30 只留部分档口，其他店可以看菜单</span></div>
        </div>` : `
        <div class="shop-phase work">
          <span class="sp-ico">🍚</span>
          <div class="grow"><b>正常班 · 全部 ${SHOPS.length} 家店营业中</b><span>08:30–18:30 全档口接单，${opsPeakText()}</span></div>
        </div>`}

        ${active ? `<div class="food-code" data-act="go" data-to="/food/order?id=${active.id}">
          <div class="fc-code"><span>取餐码</span><b>${active.code}</b></div>
          <div class="fc-tx">
            <b>${active.status === '待取餐' ? '可以去取餐了，别放凉' : '后厨正在做，先找个位子'}</b>
            <span>${active.shopName || '食堂'} · ${active.status === '待取餐' ? '已出餐' + (active.readyAt ? ' ' + active.readyAt : '') : `前面 ${aRemain} 单 · 已等 ${aAge} 分钟`}</span>
          </div>
          <span class="fc-go">${active.status === '待取餐' ? '去取餐 ›' : '看进度 ›'}</span>
        </div>` : ''}

        <div class="shop-promos" data-xrail>
          ${SHOP_PROMOS.map((b, i) => {
            const shop = Shop.get(b.shop);
            const open = Shop.open(shop);
            return `<button class="shop-promo ${i === 0 ? 'big' : ''}" data-act="shopOpen" data-id="${b.shop}">
              <img src="${b.item ? 'img/food/' + b.item + '.jpg' : shop.logo}" alt="${U.escape(b.title)}" loading="lazy">
              <div class="sp-grad"></div>
              <div class="sp-tx">
                <em>${b.tag}</em>
                <b>${b.title}</b>
                <span>${open ? b.sub : '休息中 · 可先看菜单'}</span>
              </div>
              <span class="sp-cta">${open ? b.cta : '看菜单'} ›</span>
            </button>`;
          }).join('')}
        </div>

        <div class="shop-sort">
          <button class="${shopSort === 'smart' ? 'on' : ''}" data-act="shopSort" data-v="smart">综合</button>
          <button class="${shopSort === 'sales' ? 'on' : ''}" data-act="shopSort" data-v="sales">销量</button>
          <button class="${shopSort === 'near' ? 'on' : ''}" data-act="shopSort" data-v="near">距离</button>
          <button class="only ${shopOnlyOpen ? 'on' : ''}" data-act="shopOnlyOpen">只看营业中</button>
        </div>
      </div>

      <div class="wrap shop-list-wrap">
        <div class="shop-result-tip" id="shop-result-tip" style="${kw ? '' : 'display:none'}">「${U.escape(kw)}」找到 <b>${rows.length}</b> 家店${rows.length ? '，挑一家进去点' : '，换个词试试'}</div>
        <div id="shop-list-box">
        ${rows.length ? rows.map(r => shopCardHtml(r)).join('') : `
          <div class="empty" style="padding:36px 0">${Mascot.empty()}
            <div>没有找到「${U.escape(kw || '这个分类')}」</div>
            <div class="f11" style="margin-top:6px">${kw ? '换个关键词，或看看全部商家' : '换个分类看看'}</div>
            <button class="btn sm mt12" data-act="shopReset">看看全部</button>
          </div>`}
        </div>
        <div class="center f11 sub" style="padding:12px 0 26px;line-height:1.7">
          ${Ops.foodHoursText()}<br>
          非营业时段可以逛菜单、加购物车，只是暂时提交不了订单
        </div>
      </div>
    </div>`
  };
}

function migrateLastShop() {
  if (Store.s.lastShop && Shop.get(Store.s.lastShop)) return;
  Store.s.lastShop = SHOPS[0].id;
}

function opsPeakText() {
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  if (h >= 11.3 && h <= 13.2) return '午高峰，建议提前 20 分钟下单';
  if (h >= 17.5 && h <= 18.5) return '晚高峰，面档和饭堂会慢一点';
  return '现在下单出餐最快';
}

function sortShops(rows) {
  const arr = rows.slice();
  if (shopSort === 'sales') arr.sort((a, b) => b.shop.months - a.shop.months);
  else if (shopSort === 'near') arr.sort((a, b) => shopMeters(a.shop) - shopMeters(b.shop));
  else arr.sort((a, b) => {
    const oa = Shop.open(a.shop) ? 1 : 0;
    const ob = Shop.open(b.shop) ? 1 : 0;
    if (oa !== ob) return ob - oa;
    if (a.nameHit && !b.nameHit) return -1;
    if (b.nameHit && !a.nameHit) return 1;
    return b.shop.rating - a.shop.rating;
  });
  return arr;
}

function shopMeters(shop) {
  const m = /(\d+)\s*m/.exec(shop.dist || '');
  return m ? +m[1] : 999;
}

function shopCardHtml(r) {
  const shop = r.shop;
  const st = Shop.status(shop);
  const q = Shop.queue(shop);
  return `
  <div class="shop-card ${st.open ? '' : 'closed'}" data-act="shopOpen" data-id="${shop.id}">
    <div class="sc-logo">
      <img src="${shop.logo}" alt="${U.escape(shop.name)}" loading="lazy" onerror="this.remove()">
      ${st.open ? '' : `<span class="sc-cover">${st.label}</span>`}
    </div>
    <div class="sc-main">
      <div class="sc-name">
        <b>${shop.name}</b>
        <span class="sc-state ${st.open ? 'on' : 'off'}">${st.label}</span>
      </div>
      <div class="sc-meta">
        <span class="star">★ ${shop.rating.toFixed(1)}</span>
        <i>月售 ${shop.months}</i>
        <i>${shop.eta} 分钟</i>
        <i>${shop.dist.split('·').pop().trim()}</i>
      </div>
      <div class="sc-tags">
        <span>${shop.cuisine}</span>
        ${st.open ? `<span class="q">${q.queue ? q.queue + ' 单在等' : '不用等'}</span>` : `<span class="off">${st.hint}</span>`}
      </div>
      ${r.hits && r.hits.length ? `<div class="sc-hit">含：${r.hits.slice(0, 2).map(U.escape).join(' / ')}${r.hits.length > 2 ? ' 等' : ''}</div>` : ''}
      <div class="sc-bottom">
        <span class="sc-promo">${shop.promo}</span>
        <span class="sc-fee">${shop.fee ? '配送 ¥' + shop.fee : '免配送'} · ${'¥' + shop.min + ' 起送'}</span>
      </div>
    </div>
  </div>`;
}

/* =========================================================================
   二、店内点菜
   ========================================================================= */

function foodShopView(q) {
  const shop = Shop.get(q.id) || Shop.get(lastShopId()) || SHOPS[0];
  foodShopId = shop.id;
  Store.s.lastShop = shop.id;
  if (q && q.cat) foodCat = q.cat;
  if (q && q.kw !== undefined) foodKw = q.kw;
  const mem = foodMem();
  if (!foodModeTouched && mem.mode) foodMode = mem.mode;
  if (!foodNote && mem.note) foodNote = mem.note;
  pumpOrders();

  const openNow = Shop.open(shop);
  const why = Ops.shopWhy(shop);
  const st = Shop.status(shop);
  const queue = Shop.queue(shop);
  const cats = Shop.cats(shop);
  if (!cats.some(c => c.id === foodCat)) foodCat = 'all';
  const list = foodListData(shop);
  const cnt = cartCount(shop.id);
  const favs = foodFavorites(3);
  const hot = Shop.menu(shop).slice().sort((a, b) => b.sold - a.sold).slice(0, 3);
  const soldN = Shop.menu(shop).filter(dishSoldOut).length;

  return {
    html: `
    <div class="page food-page shop-page">
      ${navBar(shop.short, {
      sub: openNow ? st.label + ' · ' + shop.eta + ' 分钟' : st.label + ' · 可看菜单',
      right: `<button class="btn sm ghost" data-act="go" data-to="/food">换一家</button>`
    })}

      <div class="wrap" style="padding-bottom:0">
        <div class="shop-hero">
          <img class="sh-logo" src="${shop.logo}" alt="${U.escape(shop.name)}" onerror="this.remove()">
          <div class="sh-main">
            <div class="sh-name">${shop.name}<span class="sc-state ${openNow ? 'on' : 'off'}">${st.label}</span></div>
            <div class="sh-meta"><span class="star">★ ${shop.rating.toFixed(1)}</span> 月售 ${shop.months} · ${shop.cuisine}</div>
            <div class="sh-tags">${shop.promo.split('·').map(x => `<span>${x.trim()}</span>`).join('')}</div>
            <div class="sh-deliver">${shop.eta} 分钟 · ${shop.dist} · ${shop.fee ? '配送 ¥' + shop.fee : '免配送'} · ¥${shop.min} 起送</div>
          </div>
        </div>

        <div class="shop-notice"><span>📢</span><div>${shop.notice}</div></div>

        ${!openNow && why ? `
        <div class="food-closed-card shop-closed-card" data-act="shopHours">
          <div class="fcc-ico">🌙</div>
          <div class="grow">
            <b>${why.title} · 可以先看菜单</b>
            <span>${why.desc} 现在加购也有效，开灶回来直接提交。</span>
          </div>
          <span class="fc-arr">›</span>
        </div>` : openNow && Ops.phase() === 'ot' ? `
        <div class="shop-ot-note"><span>🌃</span><div><b>加班档营业中</b><span>本店今晚开到 21:30，照常接单、照常配送</span></div></div>` : ''}

        <div class="food-addr" data-act="foodAddr">
          <span class="pin">📍</span>
          <div class="grow">
            <b>${foodMode === '自取' ? shop.pickup : Store.s.user.seat}</b>
            <small>${foodMode === '自取'
        ? (openNow ? '到店自取 · 免配送费' : '到店自取 · 开灶后可取')
        : (openNow ? `送到工位 · 约 ${queue.wait} 分钟` : `送到工位 · ${st.hint}`)}</small>
          </div>
          <span class="f11 sub">${foodMode} ›</span>
        </div>

        <div class="food-queue">
          <div class="fq-l"><b>${openNow ? queue.queue : 0}</b><span>单在等</span></div>
          <div class="fq-bar"><i style="width:${openNow ? queue.pct : 4}%"></i></div>
          <div class="fq-r">${openNow ? `${queue.wait} 分钟出餐 · ${queue.levelText}` : `后厨休息中 · ${st.hint}`}</div>
        </div>

        <div class="food-search">
          <span>🔍</span>
          <input id="food-search" type="search" placeholder="搜这家店的菜，如：牛肉 / 拿铁"
                 value="${U.escape(foodKw)}" autocomplete="off">
          ${foodKw ? '<button data-act="foodClearKw">✕</button>' : ''}
        </div>

        <div class="food-fav">
          <div class="ff-h"><b>${favs.some(f => f.qty) ? '在这家点过，一键复购' : '这家卖得好'}</b><span>按销量排</span></div>
          <div class="ff-row" data-xrail>
            ${favs.map(f => `
              <button class="ff-card ${dishSoldOut(f.d) ? 'off' : ''}" data-act="foodQuickAdd" data-id="${f.id}" ${dishSoldOut(f.d) ? 'disabled' : ''}>
                ${dishPhoto(f.d, 'sm')}
                <b>${f.d.name}</b>
                <span>${dishSoldOut(f.d) ? '今日售罄' : f.qty ? `点过 ${f.qty} 次` : U.money(f.d.price)}</span>
              </button>`).join('')}
          </div>
        </div>

        <div class="food-hot">
          <span class="f11 b8">本店爆款</span>
          ${hot.map(h => `<button class="hot-pill ${dishSoldOut(h) ? 'off' : ''}" data-act="foodQuickAdd" data-id="${h.id}">${h.icon} ${h.name}${dishSoldOut(h) ? ' · 售罄' : ''}</button>`).join('')}
        </div>

        <div class="f11 sub" style="padding:8px 2px 6px">
          ${Shop.menu(shop).length} 道菜在售${soldN ? ` · ${soldN} 道已售罄` : ''} · ${openNow ? '现在下单正常出餐' : st.hint}
        </div>
      </div>

      <div class="food-body">
        <div class="food-cats" id="food-cats">
          ${cats.map(c => `
            <button class="${c.id === foodCat ? 'on' : ''}" data-act="foodCat" data-v="${c.id}">
              <i>${c.icon}</i><span>${c.name}</span><em>${c.n}</em>
            </button>`).join('')}
        </div>
        <div class="food-list" id="food-list">${foodListHtml(list)}</div>
      </div>

      ${cnt ? foodCartBar(shop) : ''}
    </div>`
  };
}

function foodListData(shop) {
  const s = shop || currentShop();
  let list = Shop.byCat(s, foodCat);
  if (foodKw.trim()) {
    const k = foodKw.trim().toLowerCase();
    list = list.filter(x => x.name.toLowerCase().includes(k) || x.desc.toLowerCase().includes(k));
  }
  return list;
}

function foodListHtml(list) {
  if (!list.length) {
    return `<div class="empty" style="padding:40px 0">${Mascot.empty()}
      <div>这家没有「${U.escape(foodKw)}」</div>
      <div class="f11" style="margin-top:6px">换个关键词，或看看其他分类</div></div>`;
  }
  let html = '';
  let lastCat = '';
  list.forEach(d => {
    if (d.cat !== lastCat) {
      lastCat = d.cat;
      const c = FOOD_CATS.find(x => x.id === d.cat) || {};
      html += `<div class="food-cat-title">${c.icon || ''} ${c.name} <span>${list.filter(x => x.cat === d.cat).length} 道</span></div>`;
    }
    html += foodDishCard(d);
  });
  return html;
}

function foodDishCard(d) {
  const shopId = foodShopId;
  const inCart = cartLines(shopId).filter(l => l.id === d.id).reduce((a, l) => a + l.qty, 0);
  const out = dishSoldOut(d);
  const q = Shop.queue(currentShop());
  return `
  <div class="dish-card ${out ? 'soldout' : ''}">
    ${dishPhoto(d, out ? 'so' : '')}
    <div class="dc-info">
      <div class="dc-name">${d.name}${d.tag && !out ? `<span class="chip orange">${d.tag}</span>` : ''}</div>
      <div class="dc-desc">${d.desc}</div>
      <div class="dc-meta">${out ? '今天卖完了，明天早点来' : `月售 ${d.sold} · 好评 ${d.good}% · ${d.kcal} kcal · ${q.queue ? q.queue + ' 单在等' : '不用等'}`}</div>
      <div class="dc-bottom">
        <div class="dc-price">${U.money(d.price)}${d.old ? `<small>${U.money(d.old)}</small>` : ''}</div>
        ${out ? `<button class="btn-add sold" disabled>售罄</button>`
      : d.spicy || d.size
        ? `<button class="btn-add spec" data-act="foodSpec" data-id="${d.id}">选规格${inCart ? `<i>${inCart}</i>` : ''}</button>`
        : `<button class="btn-add" data-act="foodAdd" data-id="${d.id}">+${inCart ? `<i>${inCart}</i>` : ''}</button>`}
      </div>
    </div>
  </div>`;
}

function catTint(cat) {
  const map = {
    rice: '#FFF3DE', noodle: '#FFEFE3', dish: '#FFE9E9', burger: '#FFF0D9',
    pizza: '#FFEBD6', drink: '#E6F4FB', snack: '#FFF6DC', light: '#EAF7E7',
    soup: '#F0EFE6', sweet: '#FDE9F1'
  };
  return map[cat] || '#FFF3DE';
}

/** 菜品实拍图（离线随包分发；加载失败退回 emoji，不出现破图） */
function dishPhoto(d, extra) {
  return `<div class="dc-pic ${extra || ''}" style="background:${catTint(d.cat)}">
    <span class="dc-emoji">${d.icon || '🍽️'}</span>
    <img src="img/food/${d.id}.jpg" alt="${U.escape(d.name)}" loading="lazy"
         onerror="this.remove()">
  </div>`;
}

function foodCartBar(shop) {
  const n = cartCount(shop.id);
  const goods = cartGoods(shop.id);
  const min = Shop.min(shop);
  return `
  <div class="cartbar food-cart" data-act="foodCart">
    <div class="cc-left">
      <div class="cc-ico">🛒${n ? `<i>${n}</i>` : ''}</div>
      <div class="cc-sum">
        <b>${U.money(goods)}</b>
        <span>${goods >= min ? '已满足起送价' : `差 ${U.money(min - goods)} 起送`}</span>
      </div>
    </div>
    <button class="btn sm ${goods >= min ? '' : 'ghost'}" data-act="foodCheckout" ${goods >= min ? '' : 'disabled'}>
      去结算
    </button>
  </div>`;
}

/* =========================================================================
   三、动作
   ========================================================================= */

ACT.shopTab = function (el) {
  shopTab = el.dataset.v;
  App.refresh(true);
};

ACT.shopSort = function (el) {
  shopSort = el.dataset.v;
  App.refresh(true);
};

ACT.shopOnlyOpen = function () {
  shopOnlyOpen = !shopOnlyOpen;
  App.refresh(true);
};

ACT.shopClearKw = function () {
  shopKw = '';
  App.refresh(true);
};

ACT.shopReset = function () {
  shopTab = 'all';
  shopKw = '';
  shopOnlyOpen = false;
  App.refresh(true);
};

ACT.shopOpen = function (el) {
  App.go('/food/shop?id=' + el.dataset.id);
};

ACT.shopHours = function () {
  Ops.shopClosedSheet(currentShop());
};

ACT.foodHours = function () {
  Ops.shopClosedSheet(currentShop());
};

ACT.foodCat = function (el) {
  foodCat = el.dataset.v;
  const list = foodListData();
  document.querySelectorAll('#food-cats button').forEach(b => b.classList.toggle('on', b.dataset.v === foodCat));
  const box = document.getElementById('food-list');
  if (box) box.innerHTML = foodListHtml(list);
};

ACT.foodClearKw = function () {
  foodKw = '';
  App.refresh(true);
};

ACT.foodAdd = function (el) {
  addToCart(foodShopId, el.dataset.id, {}, 1);
  App.refresh(true);
};

ACT.foodQuickAdd = function (el) {
  const d = Menu.get(el.dataset.id);
  if (!d) return;
  if (d.spicy || d.size) return ACT.foodSpec(el);
  addToCart(foodShopId, d.id, {}, 1);
  UI.toast(`已加入购物车 · ${d.name}`);
  App.refresh(true);
};

/** 规格弹层 */
ACT.foodSpec = function (el) {
  const d = Menu.get(el.dataset.id);
  if (!d) return;
  const mem = foodMem();
  const lv = ['不辣', '微辣', '中辣', '特辣'];
  const defSpicy = d.spicy ? (lv.indexOf(mem.spicy) >= 0 ? mem.spicy : lv[Math.min(d.spicy, 3)]) : '';
  const sel = { 份量: '标准份', 辣度: defSpicy, 加料: '不加' };
  const priceOf = () => d.price + (sel.份量 === '大份' ? 3 : 0) + (sel.加料 === '加蛋' ? 2 : sel.加料 === '加肉' ? 5 : sel.加料 === '加芝士' ? 3 : 0);

  UI.sheet(`
    <div class="spec-head">
      ${dishPhoto(d, 'lg')}
      <div>
        <b>${d.name}</b>
        <div class="f11 sub">${d.desc}</div>
        <div class="f14 b8" style="color:#E8873A;margin-top:4px" id="sp-price">${U.money(priceOf())}</div>
      </div>
    </div>

    <div class="spec-group">
      <div class="sg-title">份量</div>
      <div class="sg-opts" data-group="份量">
        ${['标准份', '大份'].map(v => `<button class="${sel.份量 === v ? 'on' : ''}" data-v="${v}" data-add="${v === '大份' ? 3 : 0}">${v}${v === '大份' ? ' +¥3' : ''}</button>`).join('')}
      </div>
    </div>

    ${d.spicy ? `
    <div class="spec-group">
      <div class="sg-title">辣度${mem.spicy ? `<span class="sg-hint">默认按你上次的「${mem.spicy}」</span>` : ''}</div>
      <div class="sg-opts" data-group="辣度">
        ${['不辣', '微辣', '中辣', '特辣'].map(v => `<button class="${sel.辣度 === v ? 'on' : ''}" data-v="${v}" data-add="0">${v}</button>`).join('')}
      </div>
    </div>` : ''}

    <div class="spec-group">
      <div class="sg-title">加料</div>
      <div class="sg-opts" data-group="加料">
        ${[['不加', 0], ['加蛋', 2], ['加肉', 5], ['加芝士', 3]].map(([v, p]) =>
    `<button class="${sel.加料 === v ? 'on' : ''}" data-v="${v}" data-add="${p}">${v}${p ? ` +¥${p}` : ''}</button>`).join('')}
      </div>
    </div>

    <div class="spec-foot">
      <div><b id="sp-total">${U.money(priceOf())}</b><span class="f11 sub">已选规格</span></div>
      <button class="btn" id="sp-add">加入购物车</button>
    </div>
  `, (sheet) => {
    const refresh = () => {
      sheet.querySelectorAll('.sg-opts').forEach(g => {
        g.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === sel[g.dataset.group]));
      });
      const p = priceOf();
      sheet.querySelector('#sp-price').textContent = U.money(p);
      sheet.querySelector('#sp-total').textContent = U.money(p);
    };
    sheet.querySelectorAll('.sg-opts').forEach(g => {
      g.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        sel[g.dataset.group] = b.dataset.v;
        refresh();
      });
    });
    sheet.querySelector('#sp-add').addEventListener('click', () => {
      if (sel.辣度) mem.spicy = sel.辣度;
      addToCart(foodShopId, d.id, sel, 1, priceOf());
      Store.save();
      UI.closeSheet();
      UI.toast(`已加入购物车 · ${d.name}`);
      App.refresh(true);
    });
  });
};

/* 购物车明细弹层 */
ACT.foodCart = function () {
  const shop = currentShop();
  const lines = cartLines(shop.id);
  if (!lines.length) return;
  UI.sheet(`
    <div class="between" style="margin-bottom:6px">
      <h3 style="margin:0">${shop.short} · 购物车</h3>
      <button class="f11 sub" data-clear="1">清空</button>
    </div>
    <div class="cart-lines">
      ${lines.map(l => `
        <div class="cart-line">
          <div class="cl-pic">${(Menu.get(l.id) || {}).icon || '🍽️'}</div>
          <div class="grow">
            <div class="f13 b8">${l.name}</div>
            <div class="f11 sub">${cartSpecText(l) || '标准'}</div>
            <div class="f13 b8" style="color:#E8873A;margin-top:2px">${U.money(l.price)}</div>
          </div>
          <div class="stepper">
            <button data-minus="${l.key}">−</button><span>${l.qty}</span><button data-plus="${l.key}">+</button>
          </div>
        </div>`).join('')}
    </div>
    <div class="between" style="margin-top:10px;padding-top:10px;border-top:1px dashed #E8DDC8">
      <span class="f12">合计 <b style="color:#E8873A;font-size:16px">${U.money(cartGoods(shop.id))}</b></span>
      <button class="btn" data-go-checkout="1">去结算</button>
    </div>
  `, (sheet) => {
    const rerender = () => {
      UI.closeSheet();
      setTimeout(() => ACT.foodCart(), 200);
      App.refresh(true);
    };
    sheet.querySelectorAll('[data-minus]').forEach(b => b.onclick = () => {
      const l = cartLines(shop.id).find(x => x.key === b.dataset.minus);
      if (l) {
        l.qty -= 1;
        if (l.qty <= 0) cartStore()[shop.id] = cartLines(shop.id).filter(x => x !== l);
      }
      Store.save();
      rerender();
    });
    sheet.querySelectorAll('[data-plus]').forEach(b => b.onclick = () => {
      const l = cartLines(shop.id).find(x => x.key === b.dataset.plus);
      if (l) l.qty += 1;
      Store.save();
      rerender();
    });
    sheet.querySelector('[data-clear]').onclick = () => {
      cartStore()[shop.id] = [];
      Store.save();
      UI.closeSheet();
      App.refresh(true);
    };
    sheet.querySelector('[data-go-checkout]').onclick = () => {
      UI.closeSheet();
      setTimeout(() => App.go('/food/checkout?shop=' + shop.id), 160);
    };
  });
};

ACT.foodCheckout = function () {
  const shop = currentShop();
  const min = Shop.min(shop);
  if (cartGoods(shop.id) < min) return UI.toast(`还差 ${U.money(min - cartGoods(shop.id))} 起送`);
  App.go('/food/checkout?shop=' + shop.id);
};

ACT.foodAddr = function () {
  const shop = currentShop();
  UI.sheet(`
    <h3>送到哪里</h3>
    <p class="desc">${shop.name} · 选择取餐方式</p>
    <div class="addr-list">
      <button class="${foodMode === '送到工位' ? 'on' : ''}" data-mode="送到工位">
        <b>送到工位</b><span>${Store.s.user.seat} · 约 ${shop.eta} 分钟 · 配送费 ¥${shop.fee}</span>
      </button>
      <button class="${foodMode === '自取' ? 'on' : ''}" data-mode="自取">
        <b>到店自取</b><span>${shop.pickup} · 免配送费 · 约 8 分钟</span>
      </button>
    </div>
    <button class="btn block" style="margin-top:12px" data-close="1" onclick="UI.closeSheet()">确定</button>
  `, (sheet) => {
    sheet.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
      foodMode = b.dataset.mode;
      foodModeTouched = true;
      foodMem().mode = foodMode;
      Store.save();
      UI.closeSheet();
      App.refresh(true);
    });
  });
};

/* =========================================================================
   四、结算
   ========================================================================= */

function foodCheckoutView(q) {
  const shop = Shop.get((q && q.shop) || foodShopId) || currentShop();
  foodShopId = shop.id;
  Store.s.lastShop = shop.id;
  const lines = cartLines(shop.id);
  if (!lines.length) {
    return {
      html: `<div class="page no-tab">${navBar('确认订单')}<div class="empty">${Mascot.empty()}<div>购物车是空的</div>
      <button class="btn sm mt12" data-act="go" data-to="/food/shop?id=${shop.id}">去点餐</button></div></div>`
    };
  }
  const goods = cartGoods(shop.id);
  const fee = foodMode === '送到工位' ? shop.fee : 0;
  const coupon = goods >= 30 ? 5 : 0;
  const total = Math.max(0, goods + fee - coupon);
  const openNow = Shop.open(shop);
  const why = Ops.shopWhy(shop);
  const eta = (mins) => {
    const d = new Date(Date.now() + mins * 60000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const etaText = openNow
    ? (foodMode === '送到工位' ? `预计 ${eta(shop.eta)} 送到工位` : `预计 ${eta(Math.max(8, Math.round(shop.eta * 0.6)))} 可取`)
    : `${Shop.status(shop).hint} · 开灶后配送`;

  return {
    html: `
    <div class="page no-tab">
      ${navBar('确认订单', { sub: shop.short + (openNow ? '' : ' · 预点单') })}
      <div class="wrap">
        ${!openNow && why ? `
        <div class="food-closed-card" data-act="shopHours">
          <div class="fcc-ico">🌙</div>
          <div class="grow">
            <b>${why.title}，这一单先下不了</b>
            <span>购物车会原样留着，${Shop.status(shop).hint}回来点「提交订单」就行，价格和餐补都不变。</span>
          </div>
        </div>` : ''}

        <div class="card pay-addr" data-act="foodAddr">
          <div class="pin">📍</div>
          <div class="grow">
            <b>${foodMode === '送到工位' ? Store.s.user.seat : shop.pickup}</b>
            <div class="f11 sub">${Store.s.user.name} · ${Store.s.user.phone}</div>
          </div>
          <span class="f11 sub">切换 ›</span>
        </div>

        <div class="card">
          <div class="card-h"><h3>${etaText}</h3>
            <span class="chip ${openNow ? 'orange' : ''}">${openNow ? '现在下单' : '预点单'}</span>
          </div>
          <div class="co-shop"><img src="${shop.logo}" alt="" onerror="this.remove()"><b>${shop.name}</b><span>${shop.cuisine}</span></div>
          ${lines.map(l => `
            <div class="co-line">
              <div class="cl-pic">${(Menu.get(l.id) || {}).icon || '🍽️'}</div>
              <div class="grow">
                <div class="f13 b8">${l.name}</div>
                <div class="f11 sub">${cartSpecText(l) || '标准'} × ${l.qty}</div>
              </div>
              <b class="f13">${U.money(l.price * l.qty)}</b>
            </div>`).join('')}
          <div class="co-row"><span>打包费</span><b>¥0</b></div>
          <div class="co-row"><span>配送费</span><b>${fee ? U.money(fee) : '免配送费'}</b></div>
          ${coupon ? `<div class="co-row"><span>满 30 减 5</span><b style="color:#2E7D5B">-${U.money(coupon)}</b></div>` : ''}
        </div>

        <div class="card">
          <div class="co-row" style="border:0;padding-top:0"><span>备注</span>
            <input id="co-note" class="co-note" placeholder="口味 / 餐具 / 放前台" value="${U.escape(foodNote)}">
          </div>
          <div class="co-row" style="border:0"><span>餐补余额</span><b>¥486.50</b></div>
        </div>

        <div class="f11 sub" style="text-align:center;line-height:1.7;padding:4px 0 90px">
          ${openNow ? '下单后商家同步接单，出餐后机器人或骑手送到工位'
      : `现在是预点单，${Shop.status(shop).hint}统一出餐 · 不会插队也不会多收钱`}
        </div>
      </div>

      <div class="cartbar food-cart">
        <div class="cc-left">
          <div class="cc-sum"><b>${U.money(total)}</b><span>含配送费 · 已优惠 ${U.money(coupon)}</span></div>
        </div>
        <button class="btn sm${openNow ? '' : ' ghost'}" data-act="foodSubmit">${openNow ? '提交订单' : '暂不接单'}</button>
      </div>
    </div>`,
    mount() {
      const n = document.getElementById('co-note');
      if (n) n.addEventListener('input', () => { foodNote = n.value; });
    }
  };
}

ACT.foodSubmit = function (el) {
  const shop = currentShop();
  const lines = cartLines(shop.id);
  if (!lines.length) return;
  if (!Shop.open(shop)) {
    if (el) {
      el.classList.add('btn-nope');
      setTimeout(() => el.classList.remove('btn-nope'), 460);
    }
    return Ops.shopClosedSheet(shop);
  }
  const goods = cartGoods(shop.id);
  const fee = foodMode === '送到工位' ? shop.fee : 0;
  const coupon = goods >= 30 ? 5 : 0;
  const total = Math.max(0, goods + fee - coupon);
  const items = lines.map(l => `${l.name}${cartSpecText(l) ? '(' + cartSpecText(l) + ')' : ''}×${l.qty}`).join('、');

  UI.confirm('确认下单？', `${shop.short}｜${items}｜合计 ${U.money(total)}`, '提交', async () => {
    const o = await Net.post('/food/order', { total, items, shop: shop.name });
    const code = (o && o.order && o.order.code) || String(100 + Math.floor(Math.random() * 900));
    const queue = (o && o.order && o.order.queue) || 3;
    const noteText = foodNote;
    const order = {
      id: (o && o.order && o.order.id) || ('FO' + Date.now()),
      time: U.hhmm(),
      date: U.today(),
      at: Date.now(),
      total,
      items,
      lines: lines.map(l => ({ id: l.id, qty: l.qty })),
      code,
      queue,
      mode: foodMode,
      status: '备餐中',
      note: noteText,
      shopId: shop.id,
      shopName: shop.name
    };
    Store.s.foodOrders = Store.s.foodOrders || [];
    Store.s.foodOrders.unshift(order);
    cartStore()[shop.id] = [];
    Store.s.orders.unshift({
      id: code, time: '今天 ' + U.hhmm(), total, items, status: '备餐中', mode: foodMode, code
    });
    const mem = foodMem();
    mem.mode = foodMode;
    if (noteText.trim()) mem.note = noteText.trim();
    foodNote = '';
    Store.save();

    UI.sheet(`
      <div class="center" style="padding:6px 0 2px">
        <div style="width:96px;margin:0 auto">${Mascot.art('food')}</div>
        <h3 style="margin-top:6px">下单成功</h3>
        <p class="desc">${shop.name} · 取餐码 <b style="font-size:20px;color:#E8873A">${code}</b></p>
        <div class="card" style="background:#FFF8E8;text-align:left">
          <div class="between f12"><span class="sub">当前排队</span><b>前面 ${queue} 单</b></div>
          <div class="between f12" style="margin-top:6px"><span class="sub">预计可取</span><b>约 ${FOOD_PREP_MIN} 分钟</b></div>
          <div class="between f12" style="margin-top:6px"><span class="sub">取餐位置</span><b>${foodMode === '自取' ? shop.pickup : Store.s.user.seat}</b></div>
          <div class="f11 sub" style="margin-top:6px">${items}</div>
        </div>
        <button class="btn block" style="margin-top:12px" data-go-order="${order.id}">查看订单进度</button>
      </div>
    `, (sheet) => {
      sheet.querySelector('[data-go-order]').onclick = () => {
        UI.closeSheet();
        setTimeout(() => App.go('/food/order?id=' + order.id), 160);
      };
    });
  });
};

/* =========================================================================
   五、订单
   ========================================================================= */

function foodOrdersView() {
  const list = Store.s.foodOrders || [];
  pumpOrders();
  return {
    html: `
    <div class="page no-tab">
      ${navBar('我的订单', { sub: `共 ${list.length} 单 · 全部商家` })}
      <div class="wrap">
        ${list.length ? list.map(o => {
      const s = Shop.get(o.shopId);
      return `
          <div class="card tap" data-act="go" data-to="/food/order?id=${o.id}">
            <div class="between">
              <b class="f13">${o.shopName || (s ? s.name : '食堂')}</b>
              <span class="chip ${o.status === '待取餐' ? 'green' : o.status === '已送达' ? '' : 'orange'}">${o.status}</span>
            </div>
            <div class="f11 sub" style="margin-top:6px">取餐码 ${o.code} · ${o.date || ''} ${o.time} · ${o.mode}${o.status === '待取餐' ? ' · 已等 ' + (orderAgeMin(o) || 0) + ' 分钟' : ''}</div>
            <div class="f12" style="margin-top:6px;line-height:1.5">${o.items}</div>
            <div class="between" style="margin-top:8px">
              <span class="f11 sub">共 ${U.money(o.total)}</span>
              <span class="f11 b8" style="color:#E8873A">再来一单 ›</span>
            </div>
          </div>`;
    }).join('') : `<div class="empty">${Mascot.empty()}<div>还没有点过餐</div>
          <button class="btn sm mt12" data-act="go" data-to="/food">去点餐</button></div>`}
      </div>
    </div>`
  };
}

function foodOrderView(id) {
  const o = (Store.s.foodOrders || []).find(x => x.id === id) || (Store.s.foodOrders || [])[0];
  if (!o) return { html: `<div class="page no-tab">${navBar('订单')}<div class="empty">订单不存在</div></div>` };
  pumpOrders();
  const shop = Shop.get(o.shopId);
  const steps = ['已下单', '备餐中', '待取餐', '已送达'];
  const idx = Math.max(1, Math.min(steps.length - 1, steps.indexOf(o.status)));
  const age = orderAgeMin(o) || 0;
  const done = o.status === '已送达';
  const ready = o.status === '待取餐';
  const head = done ? '已取餐，请慢用' : ready ? '出餐了，可以去取' : `${o.shopName || '商家'}正在做 · 已等 ${age} 分钟`;
  const sub = done ? `已送达 · ${o.mode}` : ready ? `已出餐${o.readyAt ? ' ' + o.readyAt : ''} · ${o.mode}`
    : `还要约 ${Math.max(1, FOOD_PREP_MIN - age)} 分钟 · ${o.mode}`;

  return {
    html: `
    <div class="page no-tab">
      ${navBar('订单详情', { sub: `${o.shopName || '食堂'} · 取餐码 ${o.code}` })}
      <div class="wrap">
        <div class="card order-hero ${ready ? 'ready' : ''}">
          <div class="oh-code">
            <span>取餐码</span>
            <b>${o.code}</b>
          </div>
          <div class="oh-info">
            <b class="f14">${head}</b>
            <div class="f11 sub" style="margin-top:4px">${sub}</div>
            <div class="f11 sub">${o.date || ''} ${o.time} 下单</div>
          </div>
        </div>

        ${ready ? `<div class="food-ready">🍱 现在到 <b>${shop ? shop.pickup : 'A 座 2F 取餐台'}</b>，报取餐码 <b>${o.code}</b> 就行</div>` : ''}

        <div class="card">
          <div class="timeline">
            ${steps.map((s, i) => `
              <div class="tl ${i <= idx ? 'on' : ''} ${i === idx ? 'cur' : ''}">
                <i></i>
                <div><b>${s}</b><span>${i === 0 ? o.time : i === 2 && o.readyAt ? o.readyAt : i === idx ? '进行中' : ''}</span></div>
              </div>`).join('')}
          </div>
        </div>

        <div class="card">
          <div class="co-line" style="border:0">
            <div class="grow">
              <div class="f12" style="line-height:1.6">${o.items}</div>
              ${o.note ? `<div class="f11 sub" style="margin-top:4px">备注：${U.escape(o.note)}</div>` : ''}
            </div>
          </div>
          <div class="co-row"><span>合计</span><b style="color:#E8873A">${U.money(o.total)}</b></div>
          ${o.lines && o.lines.length ? `<div class="co-row" style="border:0"><span>再来一单</span>
            <button class="f11 b8" style="color:#E8873A" data-act="foodAgain" data-id="${o.id}">一键加回购物车 ›</button></div>` : ''}
        </div>

        <div class="btn-row" style="margin-top:12px">
          <button class="btn ghost" style="flex:1" data-act="go" data-to="/food">再去逛逛</button>
          ${done ? `<button class="btn" style="flex:1" data-act="foodAgain" data-id="${o.id}">再来一单</button>`
      : `<button class="btn" style="flex:1" data-act="foodDone" data-id="${o.id}" ${ready ? '' : 'disabled'}>${ready ? '确认取餐' : '还在做…'}</button>`}
        </div>
      </div>
    </div>`
  };
}

ACT.foodAgain = function (el) {
  const o = (Store.s.foodOrders || []).find(x => x.id === el.dataset.id);
  if (!o || !o.lines || !o.lines.length) return App.go('/food');
  const shop = Shop.get(o.shopId) || currentShop();
  foodShopId = shop.id;
  Store.s.lastShop = shop.id;
  let n = 0;
  o.lines.forEach(l => {
    const d = Menu.get(l.id);
    if (!d || dishSoldOut(d)) return;
    addToCart(shop.id, l.id, {}, l.qty || 1);
    n += l.qty || 1;
  });
  if (!n) return UI.toast('这几道今天都卖完了，换一批？');
  UI.toast(`已加回 ${n} 件 · 合计 ${U.money(cartGoods(shop.id))}`);
  App.go('/food/checkout?shop=' + shop.id);
};

ACT.foodDone = function (el) {
  const o = (Store.s.foodOrders || []).find(x => x.id === el.dataset.id);
  if (!o) return;
  o.status = '已送达';
  o.doneAt = U.hhmm();
  Store.save();
  UI.toast('已取餐，感谢反馈');
  App.refresh(true);
};

/* =========================================================================
   六、搜索输入
   ========================================================================= */

document.addEventListener('input', (e) => {
  if (e.target.id === 'food-search') {
    foodKw = e.target.value;
    clearTimeout(_foodTimer);
    _foodTimer = setTimeout(() => {
      const box = document.getElementById('food-list');
      if (box) box.innerHTML = foodListHtml(foodListData());
    }, 180);
    return;
  }
  if (e.target.id === 'shop-search') {
    shopKw = e.target.value;
    clearTimeout(_shopTimer);
    _shopTimer = setTimeout(() => {
      const box = document.querySelector('.shop-list-wrap');
      if (!box) return;
      // 只重画列表区：输入框不丢焦点
      const rows = sortShops(Shop.list(shopTab, shopKw, shopOnlyOpen));
      const listBox = document.getElementById('shop-list-box');
      if (listBox) listBox.innerHTML = rows.length ? rows.map(r => shopCardHtml(r)).join('') : `<div class="empty" style="padding:36px 0">${Mascot.empty()}<div>没有找到「${U.escape(shopKw)}」</div></div>`;
      const tip = document.getElementById('shop-result-tip');
      if (tip) tip.innerHTML = shopKw.trim() ? `「${U.escape(shopKw.trim())}」找到 <b>${rows.length}</b> 家店` : '';
    }, 180);
  }
});
