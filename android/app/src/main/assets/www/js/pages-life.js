/* =========================================================================
   页面：打卡 / 食堂点餐 / 健身 / 理疗 / 快递代拿
   ========================================================================= */

var PAGES = PAGES || {};

/* ============================================================ 打卡通勤 */

PAGES.punch = {
  view() {
    const s = Store.s;
    const done = !!s.punch.todayOut;
    const label = !s.punch.todayIn ? '上班打卡' : done ? '今日已完成' : '下班打卡';
    const sub = !s.punch.todayIn ? '点击打卡 · 09:00 前为正常' : done ? `下班时间 ${s.punch.todayOut}` : `上班时间 ${s.punch.todayIn}`;

    // 日历
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth();
    const firstDay = new Date(y, m, 1).getDay();
    const total = new Date(y, m + 1, 0).getDate();
    let cells = '';
    for (let i = 0; i < firstDay; i++) cells += `<div class="d mute"></div>`;
    for (let d = 1; d <= total; d++) {
      const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const v = s.punch.records[key];
      const cls = v === 'late' ? 'late' : v === 'off' ? 'off' : v === 'in' ? 'on' : '';
      const isToday = key === U.today();
      cells += `<div class="d ${cls} ${isToday ? 'today' : ''}">${d}</div>`;
    }

    return {
      html: `
      <div class="page">
        ${navBar('打卡通勤', { sub: U.dateCN(), right: `<button class="btn sm ghost" data-act="fixPunch">补卡</button>` })}
        <div class="punch-hero">
          <div class="f11 sub b8" style="letter-spacing:2px">${U.week()} · ${CFG.building} A 座</div>
          <div style="font-size:44px;font-weight:900;letter-spacing:2px;margin:2px 0 14px" id="live-clock">${U.hhmm()}</div>
          <button class="punch-btn ${!s.punch.todayIn ? '' : done ? 'done' : ''}" data-act="doPunch">
            <div class="inner">
              <div style="text-align:center">
                <b>${label}</b>
                <small style="display:block;margin-top:4px;letter-spacing:.5px">${sub}</small>
              </div>
            </div>
          </button>
          <div class="f11 sub" style="margin-top:14px">
            <span class="chip green" style="margin-right:6px">✓ ${s.punch.method}</span>
          </div>
        </div>

        <div class="wrap">
          <div class="stats" style="margin-top:6px">
            <div class="stat"><b>${s.user.streak}</b><span>连续打卡（天）</span></div>
            <div class="stat"><b>21</b><span>本月出勤（天）</span></div>
            <div class="stat"><b>1</b><span>异常待处理</span></div>
          </div>

          <div class="card" style="margin-top:12px">
            <div class="card-h">
              <h3>${m + 1} 月考勤日历</h3>
              <span class="more">${done ? '今日已打下班卡' : '今日待打下班卡'}</span>
            </div>
            <div class="cal">
              <div class="w">日</div><div class="w">一</div><div class="w">二</div><div class="w">三</div><div class="w">四</div><div class="w">五</div><div class="w">六</div>
              ${cells}
            </div>
            <div class="flex f11 sub" style="gap:14px;margin-top:10px;flex-wrap:wrap">
              <span><i style="display:inline-block;width:8px;height:8px;border-radius:3px;background:#F7C13F;margin-right:4px"></i>正常</span>
              <span><i style="display:inline-block;width:8px;height:8px;border-radius:3px;background:#F0A28D;margin-right:4px"></i>迟到</span>
              <span><i style="display:inline-block;width:8px;height:8px;border-radius:3px;background:#B7E7A2;margin-right:4px"></i>休假</span>
            </div>
          </div>

          <div class="card">
            <div class="card-h"><h3>今日工时</h3><span class="more">标准 8 小时</span></div>
            <div class="between f12" style="margin-bottom:6px"><span class="sub">08:56 上班 → ${s.punch.todayOut || '进行中'}</span><span class="b8">${s.punch.todayOut ? '9 小时 12 分' : '已工作 ' + Math.max(1, parseInt(U.hhmm()) - 9) + ' 小时'}</span></div>
            <div class="bar"><i style="width:${s.punch.todayOut ? '100' : '76'}%"></i></div>
            <div class="f11 sub" style="margin-top:8px">打卡范围：${CFG.building} A/B 座（连接公司 WiFi 或定位 300 米内）</div>
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px">最近记录</div>
          <div class="card" style="padding:4px 14px">
            ${Object.entries(s.punch.records).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5).map(([k, v]) => `
              <div class="row">
                <div class="thumb" style="background:${v === 'late' ? '#FDECE8' : v === 'off' ? '#EAF6E2' : '#FFF4D6'}">${v === 'late' ? '⏰' : v === 'off' ? '🌴' : '✅'}</div>
                <div class="grow"><div class="t f13">${k}</div><div class="s">${v === 'late' ? '迟到 12 分钟 · 09:12 打卡' : v === 'off' ? '年假 · 已审批' : '08:5x 上班 · 18:3x 下班'}</div></div>
                <span class="chip ${v === 'late' ? 'red' : v === 'off' ? 'green' : ''}">${v === 'late' ? '异常' : v === 'off' ? '休假' : '正常'}</span>
              </div>`).join('')}
          </div>
        </div>
      </div>`,
      mount() {
        UI.every(() => {
          const el = document.getElementById('live-clock');
          if (el) el.textContent = U.hhmm();
        }, 1000 * 20);
      }
    };
  }
};

ACT.doPunch = function () {
  const s = Store.s;
  const now = U.hhmm();
  if (!s.punch.todayIn) {
    s.punch.todayIn = now;
    s.punch.records[U.today()] = now > '09:00' ? 'late' : 'in';
    s.user.streak += 1;
    Store.save();
    UI.sheet(`
      <div style="text-align:center;padding:6px 0">
        <div style="width:96px;margin:0 auto">${Mascot.art('punch', { mood: 'happy' })}</div>
        <h3 style="margin-top:6px">打卡成功！</h3>
        <p class="desc">上班 ${now} · ${s.punch.method}</p>
        <div class="card" style="background:#fff;text-align:left">
          <div class="between f12"><span class="sub">今日状态</span><b>${now > '09:00' ? '迟到打卡' : '正常出勤'}</b></div>
          <div class="between f12 mt8"><span class="sub">连续打卡</span><b>${s.user.streak} 天 🔥</b></div>
          <div class="between f12 mt8"><span class="sub">积分奖励</span><b style="color:#E8873A">+5 积分</b></div>
        </div>
        <button class="btn block mt12" onclick="UI.closeSheet()">开启元气满满的一天</button>
      </div>`);
    Store.s.user.points += 5;
    Store.save();
  } else if (!s.punch.todayOut) {
    s.punch.todayOut = now;
    Store.save();
    const nb = (typeof BusLive !== 'undefined') ? BusLive.homeNext() : null;
    UI.sheet(`
      <div style="text-align:center;padding:6px 0">
        <div style="width:96px;margin:0 auto">${Mascot.art('punch', { mood: 'happy' })}</div>
        <h3 style="margin-top:6px">下班打卡成功</h3>
        <p class="desc">辛苦了，${now} 下班 · 今日工时 9 小时 12 分</p>
        <div class="card" style="background:#fff;text-align:left">
          <div class="between f12"><span class="sub">今日工时</span><b>9 小时 12 分</b></div>
          <div class="between f12 mt8"><span class="sub">本月累计</span><b>168 小时</b></div>
          <div class="between f12 mt8"><span class="sub">班车提醒</span><b>${nb ? nb.time + ' · ' + nb.line : '已收班 · 可叫企业滴滴'}</b></div>
        </div>
        <div class="btn-row mt12">
          <button class="btn ghost" style="flex:1" onclick="UI.closeSheet()">直接回家</button>
          <button class="btn" style="flex:1" onclick="UI.closeSheet();App.go('/bus')">看班车</button>
        </div>
      </div>`);
  } else {
    UI.toast('今天已经打完卡啦，早点休息 🌙');
    return;
  }
  App.refresh(true);
};

ACT.fixPunch = function () {
  UI.sheet(`
    <h3>补卡申请</h3>
    <p class="desc">忘记打卡可在 3 个工作日内提交补卡</p>
    <div class="field"><label>补卡日期</label><input type="date" id="f-date" value="${U.today()}"></div>
    <div class="field"><label>补卡时间</label><input type="time" id="f-time" value="08:55"></div>
    <div class="field"><label>补卡类型</label>
      <select id="f-type"><option>上班卡</option><option>下班卡</option></select>
    </div>
    <div class="field"><label>补卡原因</label><textarea id="f-reason" placeholder="例如：早上直接进会议室，忘记打卡"></textarea></div>
    <button class="btn block" data-act="submitFix">提交申请</button>
  `);
};

ACT.submitFix = function () {
  const reason = document.getElementById('f-reason').value.trim();
  if (!reason) return UI.toast('请填写补卡原因');
  UI.closeSheet();
  setTimeout(() => {
    UI.toast('补卡申请已提交，等待张启明审批');
    Store.s.messages.unshift({
      id: U.id('m'), type: '审批', title: '补卡申请已提交', body: `补卡申请（${reason}）已提交给张启明审批。`,
      time: U.hhmm(), icon: '📝', unread: true
    });
    Store.save();
    App.refresh(true);
  }, 180);
};

/* ============================================================ 食堂点餐 */

let foodTab = '午餐';
let foodWin = '自选餐';

function dishesOf(meal, win) {
  let list = DISHES.filter(d => d.win === win);
  if (meal === '夜宵') return win === '夜宵' || win === '面档' ? list : [];
  if (meal === '早餐') return win === '轻食' || win === '咖啡' ? list : [];
  return win === '夜宵' ? [] : list;
}

const WINDOWS = ['自选餐', '面档', '轻食', '咖啡', '夜宵'];

PAGES.food = {
  view(sub, q) {
    if (sub === 'checkout') return checkoutView();
    if (sub === 'ticket') return ticketView(q);
    return foodHomeView();
  }
};

function cartCount() {
  return Object.values(Store.s.cart).reduce((a, b) => a + b, 0);
}

function cartTotal() {
  return Object.entries(Store.s.cart).reduce((sum, [id, n]) => {
    const d = DISHES.find(x => x.id === id);
    return sum + (d ? d.price * n : 0);
  }, 0);
}

function foodHomeView() {
  const list = dishesOf(foodTab, foodWin);
  const cnt = cartCount();

  return {
    html: `
    <div class="page">
      ${navBar('饿死了么', { sub: 'A 座 2F 食堂', right: `<button class="btn sm ghost" data-act="go" data-to="/orders">订单</button>` })}
      <div class="wrap" style="padding-bottom:2px">
        <div class="card tight" style="display:flex;gap:10px;align-items:center;background:linear-gradient(120deg,#FFF7E2,#FFF1C9)">
          <div style="width:40px;height:40px;border-radius:13px;background:#fff;display:grid;place-items:center">${Mascot.art('food')}</div>
          <div style="flex:1">
            <div class="f13 b8">今日餐补余额 ¥ 486.50</div>
            <div class="f11 sub">11:00-13:30 供餐 · 当前排队 6 人</div>
          </div>
          <span class="chip orange">高峰</span>
        </div>
      </div>

      <div class="wrap" style="margin-top:10px">
        <div class="seg">
          ${['早餐', '午餐', '晚餐', '夜宵'].map(t => `<button class="${t === foodTab ? 'on' : ''}" data-act="foodTab" data-v="${t}">${t}</button>`).join('')}
        </div>
      </div>

      <div class="chips" style="margin-top:10px">
        ${WINDOWS.map(w => `<button class="${w === foodWin ? 'on' : ''}" data-act="foodWin" data-v="${w}">${w}</button>`).join('')}
      </div>

      <div class="wrap">
        ${list.length ? list.map(d => {
          const n = Store.s.cart[d.id] || 0;
          return `
          <div class="dish">
            <div class="pic">${d.icon}</div>
            <div class="info">
              <div class="n">${d.name} ${d.tag ? `<span class="chip orange" style="margin-left:4px">${d.tag}</span>` : ''}</div>
              <div class="d">${d.desc} · ${d.kcal} kcal</div>
              <div class="p">${U.money(d.price)} ${d.old ? `<small>${U.money(d.old)}</small>` : ''}</div>
            </div>
            <div class="qty">
              ${n ? `<button data-act="minusDish" data-id="${d.id}">−</button><span>${n}</span>` : ''}
              <button data-act="addDish" data-id="${d.id}" style="background:linear-gradient(180deg,#FFD95E,#F5BE33);color:#6A4A10;width:30px;height:30px;border-radius:10px;font-size:18px;box-shadow:0 3px 0 #DDA524">+</button>
            </div>
          </div>`;
        }).join('') : `<div class="empty">${Mascot.empty()}<div>这个时段 / 窗口暂时没有供应</div><div class="f11" style="margin-top:6px">换个窗口看看吧</div></div>`}
      </div>

      ${cnt ? `
      <div class="cartbar">
        <div style="width:34px;height:34px;border-radius:12px;background:#FFD95E;display:grid;place-items:center;font-size:17px">🛒</div>
        <div class="sum">已选 <b>${cnt}</b> 件 · 合计 <b>${U.money(cartTotal())}</b></div>
        <button class="btn sm" data-act="go" data-to="/food/checkout" style="height:38px">去结算</button>
      </div>` : ''}
    </div>`
  };
}

ACT.foodTab = function (el) {
  foodTab = el.dataset.v;
  if (foodTab === '早餐') foodWin = '轻食';
  if (foodTab === '夜宵') foodWin = '夜宵';
  if (foodTab === '午餐' || foodTab === '晚餐') foodWin = '自选餐';
  App.refresh();
};

ACT.foodWin = function (el) {
  foodWin = el.dataset.v;
  App.refresh();
};

ACT.addDish = function (el) {
  const id = el.dataset.id;
  Store.s.cart[id] = (Store.s.cart[id] || 0) + 1;
  Store.save();
  App.refresh();
};

ACT.minusDish = function (el) {
  const id = el.dataset.id;
  Store.s.cart[id] = (Store.s.cart[id] || 0) - 1;
  if (Store.s.cart[id] <= 0) delete Store.s.cart[id];
  Store.save();
  App.refresh();
};

function checkoutView() {
  const entries = Object.entries(Store.s.cart);
  if (!entries.length) {
    return { html: `<div class="page no-tab">${navBar('确认订单')}<div class="empty">${Mascot.empty()}<div>购物车是空的</div></div></div>` };
  }
  const mode = window._mode || '堂食自取';
  const extra = mode === '送到工位' ? 3 : mode === '机器人送到工位' ? 5 : 0;

  return {
    html: `
    <div class="page no-tab">
      ${navBar('确认订单')}
      <div class="wrap">
        <div class="card">
          <div class="card-h"><h3>取餐方式</h3></div>
          ${['堂食自取', '送到工位', '机器人送到工位'].map(m => `
            <div class="row tap" data-act="setMode" data-v="${m}" style="cursor:pointer;${m === mode ? 'background:#FFFDF4;border-radius:12px;padding:10px 8px' : ''}">
              <div class="thumb" style="background:${m === mode ? '#FFEFC0' : '#F6F1E6'}">${m === '堂食自取' ? '🍽️' : m === '送到工位' ? '🧍' : '🤖'}</div>
              <div class="grow">
                <div class="t f13">${m}${m === '机器人送到工位' ? ' <span class="chip green">推荐</span>' : ''}</div>
                <div class="s">${m === '堂食自取' ? 'A 座 2F 窗口自取，免配送费' : m === '送到工位' ? '行政小哥配送，约 15 分钟' : 'Unitree T1 配送，约 8 分钟，免排队'}</div>
              </div>
              <div class="b8 f13">${m === '堂食自取' ? '免费' : m === '送到工位' ? '+¥3' : '+¥5'}</div>
            </div>`).join('')}
        </div>

        <div class="card">
          <div class="card-h"><h3>餐品清单</h3><span class="more">${entries.length} 种</span></div>
          ${entries.map(([id, n]) => {
      const d = DISHES.find(x => x.id === id);
      if (!d) return '';
      return `<div class="row"><div class="thumb">${d.icon}</div><div class="grow"><div class="t f13">${d.name}</div><div class="s">${U.money(d.price)} × ${n}</div></div><div class="b8 f13">${U.money(d.price * n)}</div></div>`;
    }).join('')}
          <div class="hr"></div>
          <div class="between f12"><span class="sub">餐品小计</span><span>${U.money(cartTotal())}</span></div>
          <div class="between f12 mt8"><span class="sub">配送费</span><span>${extra ? U.money(extra) : '免费'}</span></div>
          <div class="between f12 mt8"><span class="sub">餐补抵扣</span><span style="color:#4E963A">- ${U.money(Math.min(30, cartTotal() + extra))}</span></div>
          <div class="hr"></div>
          <div class="between"><span class="b8 f13">实付</span><span class="b9" style="font-size:20px;color:#E8873A">${U.money(Math.max(0, cartTotal() + extra - Math.min(30, cartTotal() + extra)))}</span></div>
        </div>

        <div class="card">
          <div class="field" style="margin-bottom:8px"><label>期望时间</label><input type="time" id="ck-time" value="${U.hhmm()}"></div>
          <div class="field" style="margin-bottom:0"><label>备注</label><textarea id="ck-note" placeholder="例如：不要香菜，多要一份米饭"></textarea></div>
        </div>

        <button class="btn block mt8" data-act="submitOrder">提交订单 · ${U.money(Math.max(0, cartTotal() + extra - Math.min(30, cartTotal() + extra)))}</button>
        <div class="center f11 sub" style="margin-top:10px">下单即视为同意《食堂订餐规则》，取餐后 2 小时内可申请退单</div>
      </div>
    </div>`
  };
}

ACT.setMode = function (el) {
  window._mode = el.dataset.v;
  App.refresh();
};

ACT.submitOrder = function () {
  const mode = window._mode || '堂食自取';
  const extra = mode === '送到工位' ? 3 : mode === '机器人送到工位' ? 5 : 0;
  const total = cartTotal() + extra;
  const code = 'A' + Math.floor(Math.random() * 800 + 100);
  const items = Object.entries(Store.s.cart).map(([id, n]) => {
    const d = DISHES.find(x => x.id === id);
    return d ? `${d.name} ×${n}` : '';
  }).join('、');
  const order = {
    id: code, code, time: '今天 ' + U.hhmm(), total,
    items: items, status: mode === '机器人送到工位' ? '机器人配送中' : mode === '送到工位' ? '备餐中' : '备餐中',
    mode, note: document.getElementById('ck-note') ? document.getElementById('ck-note').value : ''
  };
  Store.s.orders.unshift(order);
  Store.s.cart = {};
  if (mode === '机器人送到工位') {
    Store.s.tasks.unshift({
      id: 'RB' + Math.floor(Math.random() * 90000 + 10000), type: 'meal', typeName: '送餐到工位',
      robot: 'T1-01 小飞', from: 'A 座 2F 食堂', to: Store.s.user.seat,
      status: '进行中', progress: 12, time: U.hhmm(), eta: 8
    });
  }
  Store.save();
  App.go('/food/ticket?id=' + code);
};

function ticketView(q) {
  const id = (q.id || '').replace(/^id=/, '') || (Store.s.orders[0] && Store.s.orders[0].code);
  const order = Store.s.orders.find(o => o.code === id) || Store.s.orders[0];
  return {
    html: `
    <div class="page no-tab">
      ${navBar('取餐码')}
      <div class="wrap">
        <div class="ticket">
          <div style="font-size:11px;font-weight:800;letter-spacing:3px;color:#B08E4E">PICK-UP CODE</div>
          <div class="code" style="margin:6px 0 2px">${order ? order.code : 'A208'}</div>
          <div class="f12" style="color:#8A6B2E;font-weight:700">${order ? order.mode : '堂食自取'} · A 座 2F 自选餐 3 号窗口</div>
          <div class="cut"></div>
          <div class="between" style="padding:0 4px">
            <div style="text-align:left">
              <div class="f11" style="color:#A8843C">订单号</div>
              <div class="b8 f13" style="color:#6C4A0B">${order ? order.id : 'A208'}</div>
            </div>
            <div style="text-align:right">
              <div class="f11" style="color:#A8843C">实付</div>
              <div class="b9" style="font-size:18px;color:#E8873A">${order ? U.money(order.total) : '¥0'}</div>
            </div>
          </div>
        </div>

        <div class="card" style="margin-top:14px">
          <div class="card-h"><h3>取餐进度</h3><span class="more" id="tk-count">预计 12:20 可取</span></div>
          <div class="steps">
            <div class="st done">订单已提交 · ${order ? order.time : ''}</div>
            <div class="st done">后厨已接单，正在烹饪</div>
            <div class="st now">备餐完成，等待取餐</div>
            <div class="st">已取餐，祝用餐愉快</div>
          </div>
        </div>

        <div class="card" style="display:flex;align-items:center;gap:12px">
          <div style="width:46px;height:46px;border-radius:14px;background:#EAF6E2;display:grid;place-items:center;padding:2px">${RobotCG.cart()}</div>
          <div style="flex:1">
            <div class="f13 b8">下次试试机器人送餐</div>
            <div class="f11 sub">T1 配送车直达工位，免排队 · 仅 +¥5</div>
          </div>
          <button class="btn sm ghost" data-act="go" data-to="/robot">去看看</button>
        </div>

        <div class="btn-row mt12">
          <button class="btn ghost" style="flex:1" data-act="go" data-to="/orders">我的订单</button>
          <button class="btn" style="flex:1" data-act="go" data-to="/home">回首页</button>
        </div>
      </div>
    </div>`
  };
}

PAGES.orders = {
  view() {
    const list = Store.s.orders;
    return {
      html: `
      <div class="page no-tab">
        ${navBar('我的订单', { sub: list.length + ' 单' })}
        <div class="wrap">
          ${list.length ? list.map(o => `
            <div class="card">
              <div class="between">
                <div class="b8 f13">${o.items}</div>
                <span class="chip ${o.status === '已完成' ? 'green' : 'orange'}">${o.status}</span>
              </div>
              <div class="f11 sub mt8">${o.time} · ${o.mode} · 订单号 ${o.id}</div>
              <div class="hr"></div>
              <div class="between">
                <span class="f11 sub">共 ${o.items.split('、').length} 件</span>
                <span class="b9" style="color:#E8873A">${U.money(o.total)}</span>
              </div>
              ${o.status !== '已完成' ? `<button class="btn block sm mt12" data-act="viewTicket" data-code="${o.code}">查看取餐码</button>` : ''}
            </div>`).join('') : `<div class="empty">${Mascot.empty()}<div>还没有订单，去食堂看看吧</div></div>`}
        </div>
      </div>`
    };
  }
};

ACT.viewTicket = function (el) {
  App.go('/food/ticket?id=' + el.dataset.code);
};

/* ============================================================ 健身房 */

let fitTab = '今日团课';

PAGES.fitness = {
  view() {
    const s = Store.s;
    const list = s.courses;
    return {
      html: `
      <div class="page">
        ${pageHead('飓风健身房', 'A 座 3F · 06:00 - 22:00 · 免费对员工开放', 'gym')}
        <div class="wrap" style="margin-top:-12px">
          <div class="stats">
            <div class="stat grad"><b>3</b><span>本周运动（次）</span></div>
            <div class="stat"><b>1240</b><span>消耗（kcal）</span></div>
            <div class="stat"><b>5</b><span>连续打卡（天）</span></div>
          </div>

          <div style="margin-top:12px" class="seg">
            ${['今日团课', '场馆状态', '我的课程'].map(t => `<button class="${t === fitTab ? 'on' : ''}" data-act="fitTab" data-v="${t}">${t}</button>`).join('')}
          </div>

          ${fitTab === '今日团课' ? `
          <div style="margin-top:12px">
            ${list.map(c => {
        const full = c.taken >= c.cap;
        const booked = s.myCourses.includes(c.id);
        return `
              <div class="card">
                <div class="flex" style="align-items:flex-start">
                  <div style="width:52px;height:52px;border-radius:16px;background:linear-gradient(160deg,#EAF6E2,#CDEAB9);display:grid;place-items:center;font-size:24px">${c.icon}</div>
                  <div style="flex:1;min-width:0">
                    <div class="b8 f14" style="font-size:14px">${c.name} <span class="chip ${c.level === '高强度' ? 'red' : c.level === '低强度' ? 'green' : 'orange'}" style="margin-left:4px">${c.level}</span></div>
                    <div class="f11 sub" style="margin-top:3px">${c.time} · ${c.dur} 分钟 · ${c.room} · 教练 ${c.coach}</div>
                    <div class="flex mt8" style="gap:8px">
                      <div class="bar ${full ? 'blue' : ''}" style="flex:1"><i style="width:${c.taken / c.cap * 100}%"></i></div>
                      <span class="f11 sub">${c.taken}/${c.cap}</span>
                    </div>
                  </div>
                </div>
                <button class="btn block sm mt12 ${booked ? 'ghost' : full ? 'ghost' : 'green'}" ${full && !booked ? 'disabled' : ''} data-act="bookCourse" data-id="${c.id}">
                  ${booked ? '✓ 已预约 · 点击取消' : full ? '已满员' : '立即预约'}
                </button>
              </div>`;
      }).join('')}
          </div>` : ''}

          ${fitTab === '场馆状态' ? `
          <div style="margin-top:12px">
            ${[
          { n: '器械区', p: 45, t: 'B 座 2F', i: '🏋️' },
          { n: '有氧区', p: 70, t: 'A 座 3F', i: '🏃' },
          { n: '泳池', p: 30, t: 'B1', i: '🏊' },
          { n: '羽毛球馆', p: 85, t: 'B 座 4F', i: '🏸' }
        ].map(x => `
              <div class="card">
                <div class="between">
                  <div class="flex"><span style="font-size:20px">${x.i}</span><b class="f13">${x.n}</b><span class="f11 sub">${x.t}</span></div>
                  <span class="chip ${x.p > 70 ? 'red' : x.p > 50 ? 'orange' : 'green'}">${x.p > 70 ? '较拥挤' : x.p > 50 ? '适中' : '空闲'}</span>
                </div>
                <div class="bar ${x.p > 70 ? 'blue' : 'green'} mt8"><i style="width:${x.p}%"></i></div>
                <div class="f11 sub mt8">当前 ${x.p}% 使用率 · 建议 ${x.p > 70 ? '19:30 之后' : '现在就去'}</div>
              </div>`).join('')}
          </div>` : ''}

          ${fitTab === '我的课程' ? `
          <div style="margin-top:12px">
            ${s.myCourses.length ? s.myCourses.map(id => {
          const c = COURSES.find(x => x.id === id) || {};
          return `<div class="card"><div class="between"><b class="f13">${c.icon || ''} ${c.name || ''}</b><span class="chip green">已预约</span></div>
              <div class="f11 sub mt8">${c.time || ''} · ${c.room || ''} · 教练 ${c.coach || ''}</div>
              <div class="f11 sub mt8">开课前 10 分钟到场签到，迟到 10 分钟名额自动释放</div></div>`;
        }).join('') : `<div class="empty">${Mascot.empty()}<div>还没有预约课程</div><div class="f11" style="margin-top:6px">今日还有 3 节课可以约</div></div>`}
          </div>` : ''}
        </div>
      </div>`
    };
  }
};

ACT.fitTab = function (el) {
  fitTab = el.dataset.v;
  App.refresh();
};

ACT.bookCourse = function (el) {
  const c = COURSES.find(x => x.id === el.dataset.id);
  if (!c) return;
  const s = Store.s;
  const i = s.myCourses.indexOf(c.id);
  if (i >= 0) {
    s.myCourses.splice(i, 1);
    c.taken = Math.max(0, c.taken - 1);
    Store.save();
    UI.toast('已取消预约');
    return App.refresh(true);
  }
  if (c.taken >= c.cap) return UI.toast('这节课程已满员');
  UI.confirm('预约「' + c.name + '」？', `${c.time} · ${c.dur} 分钟 · ${c.room}`, '确认预约', () => {
    c.taken += 1;
    s.myCourses.push(c.id);
    s.user.points += 2;
    Store.save();
    UI.toast('预约成功，记得提前 10 分钟到场');
    App.refresh(true);
  });
};

/* ============================================================ 理疗 */

/* 选择状态：项目 / 房间 / 时段 / 按摩师，进门默认给一套可约的 */
let spaSel = null;

/** 时段占用：同一份本地种子，保证刷新不乱跳；已预约的会写进 taken */
function spaTaken() {
  const day = U.today();
  const map = {};
  MASSAGE_SLOTS.forEach(t => {
    let h = 7;
    const str = day + t + 'spa';
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    map[t] = Math.abs(h) % 100 < 34;
  });
  (Store.s.massage.taken || []).forEach(k => {
    const [d, t] = String(k).split('|');
    if (d === day) map[t] = true;
  });
  return map;
}

function spaFreeSlots() {
  const taken = spaTaken();
  return MASSAGE_SLOTS.filter(t => !taken[t]);
}

function spaEnsure() {
  const free = spaFreeSlots();
  if (!spaSel) {
    spaSel = {
      item: MASSAGE_ITEMS[0].id,
      room: MASSAGE_ROOMS[0].id,
      slot: free[0] || '',
      therapist: THERAPISTS[0].id
    };
  }
  if (!MASSAGE_ITEMS.some(x => x.id === spaSel.item)) spaSel.item = MASSAGE_ITEMS[0].id;
  if (!MASSAGE_ROOMS.some(x => x.id === spaSel.room)) spaSel.room = MASSAGE_ROOMS[0].id;
  if (!THERAPISTS.some(x => x.id === spaSel.therapist)) spaSel.therapist = THERAPISTS[0].id;
  if (!spaSel.slot || spaTaken()[spaSel.slot]) spaSel.slot = free[0] || '';
  return spaSel;
}

function spaItem(id) { return MASSAGE_ITEMS.find(x => x.id === id) || MASSAGE_ITEMS[0]; }
function spaRoom(id) { return MASSAGE_ROOMS.find(x => x.id === id) || MASSAGE_ROOMS[0]; }
function spaTh(id) { return THERAPISTS.find(x => x.id === id) || THERAPISTS[0]; }

/**
 * AI 推荐按摩师：按「项目匹配度 > 评分 > 工龄」打分
 * - 该项目在技师擅长清单里：+60
 * - 擅长领域文字与项目 focus 有词重合：每项 +8
 * - 评分 ×10、工龄（封顶 20 年）×0.6 作为基础分
 */
function spaAiPick(item) {
  let best = null;
  THERAPISTS.forEach(t => {
    // 基础分：评分（每 0.1 分 2 分）+ 工龄（每年 0.3，封顶 20 年）
    let s = (t.score - 4.5) * 20 + Math.min(t.years, 20) * 0.3;
    // 主攻项目权重最高，其次是他也能做的项目
    if ((t.star || []).indexOf(item.id) >= 0) s += 100;
    else if ((t.good || []).indexOf(item.id) >= 0) s += 45;
    // 擅长领域文字与项目部位有重合，再补一点
    String(item.focus || '').split('/').forEach(k => {
      k = k.trim();
      if (k && String(t.goodAt || '').indexOf(k) >= 0) s += 12;
    });
    if (!best || s > best.s) best = { t: t, s: s };
  });
  return best ? best.t : THERAPISTS[0];
}

function spaAiWhy(t, item) {
  return `${t.goodAt} · ${t.years} 年经验 · ${t.score.toFixed(1)} 分，最匹配「${item.name}」`;
}

/* 顶部轮播：每屏一个主推项目，点按钮直接选中，4.6 秒自动换下一屏 */
const SPA_SLIDES = [
  {
    item: 'm1', img: 'img/spa/hero.jpg', cta: '免费肩颈测评',
    title: '把肩颈，交给专业的人',
    sub: '独立理疗室 · 持证按摩师 · 午休 30 分钟就够'
  },
  {
    item: 'm14', img: 'img/spa/m14.jpg', cta: '约精油 SPA',
    title: '90 分钟，把自己彻底放空',
    sub: '芳香精油全身手法 · 含淋浴 · 本周会员 8 折'
  },
  {
    item: 'm7', img: 'img/spa/m7.jpg', cta: '约热石 SPA',
    title: '热石顺着经络走一遍',
    sub: '45℃ 玄武岩 · 腰背僵硬的冬天最舒服的一场'
  },
  {
    item: 'm9', img: 'img/spa/m9.jpg', cta: '约泰式拉伸',
    title: '久坐的腰胯，拉一拉',
    sub: '泰式被动拉伸 · 强度偏高 · 建议留够 60 分钟'
  },
  {
    item: 'm4', img: 'img/spa/yb.jpg', cta: '约温灸调理',
    title: '手脚冰凉？来一场温灸',
    sub: '艾灸温敷腰背 · 女生友好 · 下班后最放松'
  }
];

/** 把选中的卡片挪到轨道中间——只在它露不全的时候动，避免手滑被拽回 */
function centerRail(rail) {
  if (!rail) return;
  const cur = rail.querySelector('.on');
  if (!cur) return;
  const r = cur.getBoundingClientRect();
  const rr = rail.getBoundingClientRect();
  if (r.left >= rr.left + 4 && r.right <= rr.right - 4) return;
  rail.scrollLeft += (r.left - rr.left) - (rr.width - r.width) / 2;
}

PAGES.massage = {
  view() {
    const s = Store.s;
    const sel = spaEnsure();
    const item = spaItem(sel.item);
    const room = spaRoom(sel.room);
    const th = spaTh(sel.therapist);
    const ai = spaAiPick(item);
    const taken = spaTaken();
    const freeCount = MASSAGE_SLOTS.filter(t => !taken[t]).length;
    const my = s.massage.my || [];

    return {
      html: `
      <div class="page spa-page" style="padding-bottom:calc(var(--tab-h) + 96px)">
        ${navBar('捏捏理疗', { sub: 'A 座 3F 健康中心 · 房间 + 技师 + 时段' })}
        <div class="wrap">

          <div class="spa-hero" data-caro data-caro-auto="4600">
            <div class="caro-track sh-track">
              ${SPA_SLIDES.map((sd, i) => `
                <div class="sh-slide ${i === 0 ? 'on' : ''}">
                  <img src="${sd.img}" alt="${sd.title}" draggable="false">
                  <div class="sh-grad"></div>
                  <div class="sh-tx">
                    <em>0${i + 1} / 0${SPA_SLIDES.length} · 理疗项目</em>
                    <b>${sd.title}</b>
                    <span>${sd.sub}</span>
                  </div>
                  <button class="sh-btn" data-act="spaPick" data-id="${sd.item}">${sd.cta}</button>
                </div>`).join('')}
            </div>
            <div class="sh-badge">今天还可约 <b>${freeCount}</b> 个时段</div>
            <div class="caro-dots">
              ${SPA_SLIDES.map((sd, i) => `<button class="caro-dot ${i === 0 ? 'on' : ''}" aria-label="第 ${i + 1} 屏"></button>`).join('')}
            </div>
          </div>

          <div class="spa-h"><i>1</i><b>想解决哪儿</b><span>${MASSAGE_ITEMS.length} 个项目 · 拖动或点箭头</span></div>
          <div class="spa-items" data-xrail>
            ${MASSAGE_ITEMS.map(m => `
              <button class="spa-item ${m.id === sel.item ? 'on' : ''}" data-act="spaItem" data-id="${m.id}">
                <span class="si-img">
                  <img src="${m.img}" alt="${m.name}" loading="lazy" draggable="false">
                  <i class="si-dur">${m.dur}′</i>
                </span>
                <b>${m.name}</b>
                <span class="si-p">${U.money(m.price)}</span>
              </button>`).join('')}
          </div>
          <div class="spa-note">${item.desc} · ${(item.tags || []).join(' · ')}</div>

          <div class="spa-h"><i>2</i><b>在哪个房间</b><span>${MASSAGE_ROOMS.length} 个区域 · 拖动或点箭头</span></div>
          <div class="spa-rooms" data-xrail>
            ${MASSAGE_ROOMS.map(r => `
              <button class="spa-room ${r.id === sel.room ? 'on' : ''}" data-act="spaRoom" data-id="${r.id}">
                <span class="sr-img">
                  <img src="${r.img}" alt="${r.name}" loading="lazy" draggable="false">
                  ${r.tag ? `<i class="sr-tag">${r.tag}</i>` : ''}
                </span>
                <b>${r.name}</b>
                <em>${r.floor.split('·').pop().trim()} · ${r.cap} 人</em>
              </button>`).join('')}
          </div>
          <div class="spa-note">${room.name} · ${room.gear}</div>

          <div class="spa-h"><i>3</i><b>约哪个时段</b><span>灰色已被约走</span></div>
          <div class="spa-slots">
            ${MASSAGE_SLOTS.map(t => `
              <button class="spa-slot ${taken[t] ? 'taken' : ''} ${t === sel.slot ? 'on' : ''}"
                      data-act="spaSlot" data-t="${t}" ${taken[t] ? 'disabled' : ''}>
                <b>${t}</b><em>${taken[t] ? '已约' : '可约'}</em>
              </button>`).join('')}
          </div>

          <div class="spa-h"><i>4</i><b>谁来按</b><span>${THERAPISTS.length} 位 · 可拖动 / 滚轮挑</span></div>
          <div class="spa-ai ${ai.id === sel.therapist ? 'sel' : ''}">
            <span class="ai-ic">✨</span>
            <div class="ai-tx">
              <b>AI 推荐 · ${ai.name}</b>
              <span>${spaAiWhy(ai, item)}</span>
            </div>
            <button class="ai-go" data-act="spaAi" ${ai.id === sel.therapist ? 'disabled' : ''}>${ai.id === sel.therapist ? '已选' : '就 TA 了'}</button>
          </div>
          <div class="spa-ths" data-xrail>
            ${THERAPISTS.map(t => `
              <button class="spa-th ${t.id === sel.therapist ? 'on' : ''} ${t.id === ai.id ? 'ai' : ''}" data-act="spaTherapist" data-id="${t.id}">
                ${t.id === ai.id ? '<span class="st-ai">AI 推荐</span>' : ''}
                <span class="st-img"><img src="${t.img}" alt="${t.name}" loading="lazy" draggable="false"></span>
                <b>${t.name}</b>
                <em>${t.years} 年经验 · ${t.score.toFixed(1)} 分</em>
                <span class="st-good">${t.goodAt}</span>
              </button>`).join('')}
          </div>
          <div class="spa-note">擅长领域写在卡片上，点一下就能指定；不想挑就让 AI 帮你安排</div>

          <div class="spa-h" style="margin-top:16px"><i>✓</i><b>我的理疗预约</b><span>${my.length} 条</span></div>
          <div class="card" style="padding:4px 14px">
            ${my.length ? my.map((x, i) => {
              const nm = x.item || x.name || '理疗';
              const tm = x.slot ? `${x.dateLabel || '今天'} ${x.slot}` : (x.time || '');
              const rm = x.room || '';
              const thn = x.therapist || '';
              return `
              <div class="row">
                <div class="thumb spa-thumb"><img src="${x.img || (MASSAGE_ITEMS.find(m => m.name === nm) || {}).img || 'img/spa/hero.jpg'}" alt=""></div>
                <div class="grow">
                  <div class="t f13">${nm}</div>
                  <div class="s">${tm}${rm ? ' · ' + rm : ''}${thn ? ' · ' + thn : ''}</div>
                </div>
                <button class="btn sm ghost" data-act="spaCancel" data-i="${i}">取消</button>
              </div>`;
            }).join('') : `<div class="empty" style="padding:22px 0">${Mascot.empty()}<div>还没有预约，肩颈不舒服就来捏捏</div></div>`}
          </div>

          <div class="f11 sub center" style="padding:12px 0 4px;line-height:1.7">
            预约成功后请提前 5 分钟到 3F 前台签到<br>如需改期，取消后重新预约即可
          </div>
        </div>

        <div class="spa-bar">
          <div class="sb-l">
            <b>${item.name}</b>
            <span>${room.name} · ${sel.slot || '暂无时段'} · ${th.name}</span>
          </div>
          <div class="sb-p">${U.money(item.price)}</div>
          <button class="btn ${sel.slot ? '' : 'ghost'}" data-act="spaBook" ${sel.slot ? '' : 'disabled'}>确认预约</button>
        </div>
      </div>`,
      mount() {
        // 三条横向轨道各自把选中的那张摆到中间（只在不露全的时候动）
        ['.spa-items', '.spa-rooms', '.spa-ths'].forEach(sel => centerRail(document.querySelector(sel)));
      }
    };
  }
};

ACT.spaItem = function (el) {
  spaEnsure().item = el.dataset.id;
  App.refresh(true);
};

/** 轮播上的按钮：直接选中这一屏主推的项目 */
ACT.spaPick = function (el) {
  const id = el.dataset.id;
  if (!MASSAGE_ITEMS.some(x => x.id === id)) return;
  spaEnsure().item = id;
  App.refresh(true);
  const it = spaItem(id);
  UI.toast(`已选「${it.name}」· ${it.dur} 分钟 · ${U.money(it.price)}`);
};

ACT.spaRoom = function (el) {
  spaEnsure().room = el.dataset.id;
  App.refresh(true);
};

ACT.spaSlot = function (el) {
  if (el.disabled) return;
  spaEnsure().slot = el.dataset.t;
  App.refresh(true);
};

ACT.spaTherapist = function (el) {
  spaEnsure().therapist = el.dataset.id;
  App.refresh(true);
};

ACT.spaAi = function () {
  const sel = spaEnsure();
  const item = spaItem(sel.item);
  const ai = spaAiPick(item);
  sel.therapist = ai.id;
  App.refresh(true);
  UI.toast(`已为你安排 ${ai.name} · ${ai.goodAt}`);
};

ACT.freeCheck = function () {
  const sel = spaEnsure();
  sel.item = 'm1';
  App.refresh(true);
  setTimeout(() => UI.toast('已选好肩颈测评，挑个时段就能约'), 260);
};

ACT.spaBook = function () {
  const sel = spaEnsure();
  if (!sel.slot) return UI.toast('今天的时段都约满了，明天 10:00 开放');
  if (spaTaken()[sel.slot]) return UI.toast('这个时段刚被约走了，换一个吧');
  const item = spaItem(sel.item);
  const room = spaRoom(sel.room);
  const th = spaTh(sel.therapist);
  const s = Store.s;
  s.massage.my.unshift({
    id: 'ms' + Date.now(),
    item: item.name, itemId: item.id, img: item.img,
    room: room.name, roomId: room.id,
    slot: sel.slot, date: U.today(), dateLabel: '今天',
    therapist: th.name, therapistId: th.id,
    price: item.price, icon: item.icon
  });
  s.massage.taken = s.massage.taken || [];
  s.massage.taken.push(U.today() + '|' + sel.slot);
  Store.save();
  UI.toast(`已预约 ${sel.slot} · ${room.name} · ${th.name}`);
  App.refresh(true);
};

ACT.spaCancel = function (el) {
  const i = Number(el.dataset.i);
  const s = Store.s;
  const x = (s.massage.my || [])[i];
  if (!x) return;
  UI.confirm('取消这次理疗？', `${x.item || x.name} · ${x.slot || x.time} · ${x.therapist || ''}`, '确认取消', () => {
    s.massage.my.splice(i, 1);
    if (s.massage.taken && x.slot) {
      const k = (x.date || U.today()) + '|' + x.slot;
      s.massage.taken = s.massage.taken.filter(v => v !== k);
    }
    Store.save();
    UI.toast('已取消预约');
    App.refresh(true);
  });
};

/* ============================================================ 快递代拿 */

PAGES.express = {
  view() {
    const s = Store.s;
    const waiting = s.express.filter(e => e.status === '待取');

    return {
      html: `
      <div class="page">
        ${navBar('快递小飞侠', { sub: '菜鸟驿站 · B1', right: `<button class="btn sm ghost" data-act="scanExpress">扫码</button>` })}
        <div class="wrap">
          <div class="stats">
            <div class="stat grad"><b>${waiting.length}</b><span>待取件</span></div>
            <div class="stat"><b>${s.expressOrders.filter(o => o.status !== '已送达').length}</b><span>代拿中</span></div>
            <div class="stat"><b>${s.expressOrders.filter(o => o.status === '已送达').length}</b><span>已送达</span></div>
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:16px">待取快递</div>
          ${waiting.length ? waiting.map(e => `
            <div class="card">
              <div class="flex">
                <div class="thumb" style="width:52px;height:52px;font-size:24px">${e.icon}</div>
                <div style="flex:1">
                  <div class="b8 f13">${e.comp} <span class="chip" style="margin-left:4px">${e.size}</span></div>
                  <div class="f11 sub" style="margin-top:3px">货架 ${e.shelf} · 取件码 <b style="color:#E8873A">${e.code}</b> · ${e.time} 到件</div>
                </div>
              </div>
              <div class="btn-row mt12">
                <button class="btn ghost sm" style="flex:1" data-act="showCode" data-code="${e.code}" data-comp="${e.comp}">取件码</button>
                <button class="btn sm green" style="flex:1.4" data-act="robotFetch" data-id="${e.id}">让机器人代拿</button>
              </div>
            </div>`).join('') : `<div class="empty">${Mascot.empty()}<div>没有待取快递，真清爽</div></div>`}

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:8px">代拿订单</div>
          ${s.expressOrders.length ? s.expressOrders.map(o => `
            <div class="card">
              <div class="between">
                <b class="f13">${o.comp} · ${o.robot}</b>
                <span class="chip ${o.status === '已送达' ? 'green' : 'orange'}">${o.status}</span>
              </div>
              <div class="f11 sub mt8">${o.from} → ${o.to} · 下单 ${o.time}</div>
              <div class="bar mt8"><i style="width:${o.progress}%"></i></div>
              <div class="steps mt12">
                ${['已接单', '前往驿站', '已取件', '配送中', '已送达'].map((st, i) => `<div class="st ${o.progress >= i * 25 ? 'done' : ''} ${o.progress >= i * 25 && o.progress < (i + 1) * 25 ? 'now' : ''}">${st}</div>`).join('')}
              </div>
            </div>`).join('') : `<div class="card center f11 sub" style="padding:22px">还没有代拿订单，点上面按钮叫一台机器人吧</div>`}
        </div>
      </div>`
    };
  }
};

ACT.scanExpress = function () {
  UI.toast('请将取件码二维码对准摄像头（演示环境）');
};

ACT.showCode = function (el) {
  UI.sheet(`
    <h3>${el.dataset.comp} 取件码</h3>
    <p class="desc">B1 菜鸟驿站 · 自助取件柜</p>
    <div class="ticket" style="padding:16px">
      <div class="code" style="font-size:44px">${el.dataset.code}</div>
    </div>
    <button class="btn block mt12" onclick="UI.closeSheet()">关闭</button>
  `);
};

ACT.robotFetch = function (el) {
  const e = Store.s.express.find(x => x.id === el.dataset.id);
  if (!e) return;
  UI.sheet(`
    <h3>让机器人代拿</h3>
    <p class="desc">${e.comp} · 货架 ${e.shelf} · 取件码 ${e.code}</p>
    <div class="field"><label>选择机器人</label>
      <div style="display:flex;gap:8px">
        <button class="tap" data-r="T1-01 小飞" style="flex:1;background:#EAF6E2;border-radius:14px;padding:10px 4px">
          <div style="width:44px;margin:0 auto">${RobotCG.cart()}</div>
          <div class="f11 b8">T1 配送车</div>
          <div class="f11 sub" style="font-size:9px">最快 8 分钟</div>
        </button>
        <button class="tap" data-r="Go2-01 小黄" style="flex:1;background:#fff;border-radius:14px;padding:10px 4px">
          <div style="width:44px;margin:0 auto">${RobotCG.dog()}</div>
          <div class="f11 b8">Go2 巡检犬</div>
          <div class="f11 sub" style="font-size:9px">可上楼梯</div>
        </button>
      </div>
    </div>
    <div class="field"><label>送达地点</label><input id="ex-to" value="${Store.s.user.seat}"></div>
    <div class="field"><label>期望时间</label>
      <select id="ex-time"><option>尽快送达</option><option>12:30 前</option><option>18:00 后</option></select>
    </div>
    <div class="card" style="background:#FFF9E6;padding:10px 12px">
      <div class="f11 sub">机器人将凭取件码 ${e.code} 到 B1 驿站取件，全程可在「机器人代办」查看轨迹。</div>
    </div>
    <button class="btn block mt12" id="ex-ok">确认下单</button>
  `, (sheet) => {
    let robot = 'T1-01 小飞';
    sheet.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
      robot = b.dataset.r;
      sheet.querySelectorAll('[data-r]').forEach(x => x.style.background = '#fff');
      b.style.background = '#EAF6E2';
    }));
    sheet.querySelector('#ex-ok').addEventListener('click', () => {
      const to = sheet.querySelector('#ex-to').value || Store.s.user.seat;
      const order = {
        comp: e.comp, robot, from: 'B1 菜鸟驿站', to,
        status: '配送中', progress: 55, time: U.hhmm()
      };
      Store.s.expressOrders.unshift(order);
      e.status = '代拿中';
      Store.s.tasks.unshift({
        id: 'RB' + Math.floor(Math.random() * 90000 + 10000), type: 'express', typeName: '快递代拿',
        robot, from: 'B1 菜鸟驿站', to, status: '进行中', progress: 20, time: U.hhmm(), eta: 8
      });
      Store.save();
      UI.closeSheet();
      setTimeout(() => {
        UI.toast(robot + ' 已接单，正在前往驿站');
        App.refresh(true);
      }, 200);
    });
  });
};
