/* =========================================================================
   办公小管家 · 企业滴滴
   —— 班车收车后（加班档 / 深夜 / 周末）从班车页一键进来
   —— 参照滴滴出行：地图 + 起终点 + 车型 + 估价 + 叫车 + 司机接单 + 行程
   —— 纯前端演示，不接真实地图与支付；所有状态存在本地，退出再进也能续上
   ========================================================================= */

const TAXI_PLACES = [
  { id: 'company', name: '公司 · 阳光大厦 A 座', addr: '滨江区阳光路 88 号', km: 1.2, tag: '默认终点' },
  { id: 'home', name: '家 · 滨江公寓', addr: '滨江区江陵路 120 号', km: 6.8, tag: '常去' },
  { id: 'metro', name: '地铁 2 号线 · 科技园站', addr: '科技园 B 口 · 步行 120m', km: 2.4, tag: '接驳' }
];

const TAXI_TYPES = [
  { id: 'express', name: '特惠快车', desc: '经济实惠 · 一口价', base: 8, per: 1.9, eta: 3, icon: '🚗', tag: '省 30%' },
  { id: 'fast', name: '快车', desc: '随叫随到', base: 10, per: 2.4, eta: 2, icon: '🚙' },
  { id: 'premium', name: '专车', desc: '舒适商务 · 免费等 15 分钟', base: 18, per: 3.6, eta: 4, icon: '🚘' },
  { id: 'pool', name: '拼车', desc: '一人一座 · 可能绕行', base: 5, per: 1.4, eta: 5, icon: '🚕', tag: '最便宜' },
  { id: 'six', name: '六座商务', desc: '多人同行 · 行李位', base: 26, per: 4.2, eta: 6, icon: '🚐' }
];

const TAXI_DRIVERS = [
  { name: '王师傅', car: '比亚迪 秦 PLUS', color: '珍珠白', plate: '浙A·8Q7K2', rating: 4.98, trips: 3260, avatar: '👨‍🦱' },
  { name: '李师傅', car: '广汽埃安 AION S', color: '星空灰', plate: '浙A·6M2P9', rating: 4.96, trips: 2841, avatar: '🧑‍🦲' },
  { name: '陈师傅', car: '大众 帕萨特', color: '曜石黑', plate: '浙A·3T8L5', rating: 4.99, trips: 4120, avatar: '👨‍🦳' }
];

function taxiState() {
  if (!Store.s.taxi || typeof Store.s.taxi !== 'object') {
    Store.s.taxi = { status: 'idle', type: 'express', dest: 'company', at: 0 };
  }
  const t = Store.s.taxi;
  if (!t.type) t.type = 'express';
  if (!t.dest) t.dest = 'company';
  if (!t.status) t.status = 'idle';
  return t;
}

function taxiDest() {
  const t = taxiState();
  return TAXI_PLACES.find(p => p.id === t.dest) || TAXI_PLACES[0];
}

function taxiType() {
  const t = taxiState();
  return TAXI_TYPES.find(x => x.id === t.type) || TAXI_TYPES[0];
}

function taxiFare(type, place) {
  const raw = type.base + place.km * type.per;
  return Math.round(raw * 10) / 10;
}

function taxiDriver() {
  const t = taxiState();
  if (t.driver) return t.driver;
  const d = TAXI_DRIVERS[Menu.hash(U.today() + t.type) % TAXI_DRIVERS.length];
  t.driver = d;
  return d;
}

function taxiElapsed() {
  const t = taxiState();
  return t.at ? Math.max(0, Math.round((Date.now() - t.at) / 1000)) : 0;
}

/* ------------------------------------------------------------------ 页面 */

PAGES.taxi = {
  view() {
    const s = taxiState();
    const dest = taxiDest();
    const type = taxiType();
    const drv = taxiDriver();
    const phase = Ops.phase();
    const fare = taxiFare(type, dest);
    const done = s.status === 'done';

    return {
      html: `
      <div class="page no-tab taxi-page st-${s.status}">
        ${taxiMapHtml(s, dest)}
        <div class="taxi-top">
          <button class="tx-back" data-act="back" aria-label="返回">${Icon.back}</button>
          <div class="tx-title">
            <b>${done ? '行程结束' : s.status === 'ontrip' ? '行程中' : s.status === 'matched' ? '司机正在赶来' : '现在用车'}</b>
            <span>企业版 · ${phase === 'ot' ? '加班打车可报销' : phase === 'work' ? '正常班用车' : '夜间用车'}</span>
          </div>
          <button class="tx-ent" data-act="taxiShare">分享</button>
        </div>

        <div class="taxi-sheet">
          <div class="tx-grab"></div>
          ${s.status === 'idle' ? taxiIdleHtml(dest, type, fare) : ''}
          ${s.status === 'matching' ? taxiMatchingHtml(dest) : ''}
          ${s.status === 'matched' ? taxiMatchedHtml(drv, dest, type) : ''}
          ${s.status === 'ontrip' ? taxiTripHtml(drv, dest, type) : ''}
          ${s.status === 'done' ? taxiDoneHtml(drv, dest, type, fare) : ''}
        </div>
      </div>`,
      mount() {
        const s2 = taxiState();
        if (s2.status === 'matching') {
          setTimeout(() => {
            if (taxiState().status !== 'matching') return;
            if ((location.hash || '').indexOf('/taxi') < 0) return;
            taxiState().status = 'matched';
            taxiState().at = Date.now();
            Store.save();
            App.refresh(true);
          }, 2600);
        }
      }
    };
  }
};

/* 地图：不引第三方地图，直接画一张干净的园区示意图 */
function taxiMapHtml(s, dest) {
  const onTrip = s.status === 'ontrip' || s.status === 'done';
  return `
  <div class="taxi-map">
    <svg viewBox="0 0 390 430" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="390" height="430" fill="#EAF1E6"/>
      <!-- 地块 -->
      <rect x="18" y="52" width="92" height="70" rx="10" fill="#DFEAD8"/>
      <rect x="132" y="40" width="88" height="52" rx="8" fill="#E4EDDD"/>
      <rect x="248" y="52" width="110" height="66" rx="10" fill="#DFEAD8"/>
      <rect x="40" y="170" width="76" height="60" rx="10" fill="#E2EDDB"/>
      <rect x="260" y="168" width="94" height="58" rx="10" fill="#E2EDDB"/>
      <rect x="42" y="300" width="84" height="54" rx="10" fill="#DFEAD8"/>
      <rect x="256" y="296" width="100" height="62" rx="10" fill="#E2EDDB"/>
      <!-- 公园 -->
      <rect x="140" y="128" width="104" height="78" rx="18" fill="#CFE6C4"/>
      <circle cx="170" cy="160" r="15" fill="#B7D9A8"/>
      <circle cx="205" cy="178" r="19" fill="#B7D9A8"/>
      <circle cx="222" cy="146" r="12" fill="#B7D9A8"/>
      <!-- 河 -->
      <path d="M-10 250 C70 236 96 300 170 300 C238 300 260 236 400 248 L400 292 C280 280 250 340 176 340 C100 340 68 278 -10 292 Z" fill="#CBE6F2"/>
      <path d="M-10 260 C70 246 100 310 172 310 C240 310 264 246 400 258" fill="none" stroke="#B5DAEC" stroke-width="3"/>
      <!-- 道路 -->
      <path d="M0 136 H390" stroke="#FFFFFF" stroke-width="18"/>
      <path d="M122 0 V430" stroke="#FFFFFF" stroke-width="16"/>
      <path d="M238 0 V430" stroke="#FFFFFF" stroke-width="14"/>
      <path d="M0 286 H390" stroke="#FFFFFF" stroke-width="20"/>
      <path d="M0 386 H390" stroke="#FFFFFF" stroke-width="14"/>
      <path d="M0 136 H390" stroke="#DCE6D5" stroke-width="1" stroke-dasharray="8 10"/>
      <!-- 路线 -->
      <path class="tx-route-casing" d="M86 396 L86 300 L210 300 L210 136 L300 136 L300 96" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>
      <path class="tx-route" d="M86 396 L86 300 L210 300 L210 136 L300 136 L300 96" fill="none" stroke="#FF7A00" stroke-width="5" stroke-linecap="round" stroke-dasharray="7 7"/>
      <!-- 楼名 -->
      <text x="52" y="30" fill="#8C9A83" font-size="9" font-weight="700">阳光路</text>
      <text x="252" y="222" fill="#8C9A83" font-size="9" font-weight="700">滨江大道</text>
      <text x="150" y="250" fill="#7FA36E" font-size="9" font-weight="800">阳光公园</text>
      <text x="300" y="282" fill="#7FA5B8" font-size="9" font-weight="700">滨江</text>
      <!-- 起点 -->
      <g transform="translate(86 396)">
        <circle r="9" fill="#1E9E63" opacity=".18"/>
        <circle r="5.5" fill="#1E9E63" stroke="#fff" stroke-width="2"/>
      </g>
      <!-- 终点 -->
      <g transform="translate(300 96)">
        <circle r="12" fill="#FF7A00" opacity=".16"/>
        <circle r="6" fill="#FF7A00" stroke="#fff" stroke-width="2.5"/>
        <text x="12" y="4" fill="#7A4A12" font-size="10" font-weight="800">${dest.id === 'company' ? '公司' : dest.id === 'home' ? '家' : '地铁'}</text>
      </g>
      <!-- 附近的车 -->
      ${s.status === 'idle' || s.status === 'matching' ? `
        <g class="tx-car idle a" transform="translate(58 170)"><text y="6" font-size="17" text-anchor="middle">🚗</text></g>
        <g class="tx-car idle b" transform="translate(272 252)"><text y="6" font-size="17" text-anchor="middle">🚙</text></g>
        <g class="tx-car idle c" transform="translate(158 70)"><text y="6" font-size="17" text-anchor="middle">🚕</text></g>
      ` : ''}
      ${s.status === 'matched' ? `
        <g class="tx-car matched" transform="translate(96 340)">
          <circle r="20" fill="#FF7A00" opacity=".12"/>
          <rect x="-12" y="-7" width="24" height="13" rx="4" fill="#FF7A00"/>
          <rect x="-6" y="-6" width="9" height="11" rx="2" fill="#FFF3E0"/>
          <circle cx="-7" cy="7" r="2.4" fill="#4A3B2A"/>
          <circle cx="7" cy="7" r="2.4" fill="#4A3B2A"/>
        </g>` : ''}
      ${onTrip ? `
        <g class="tx-car ontrip">
          <circle cx="0" cy="-14" r="14" fill="#FF7A00" opacity=".12"/>
          <rect x="-12" y="-7" width="24" height="13" rx="4" fill="#FF7A00"/>
          <rect x="-6" y="-6" width="9" height="11" rx="2" fill="#FFF3E0"/>
          <circle cx="-7" cy="7" r="2.4" fill="#4A3B2A"/>
          <circle cx="7" cy="7" r="2.4" fill="#4A3B2A"/>
        </g>` : ''}
    </svg>
    <div class="tx-map-chip">${Ops.phase() === 'ot' ? '🌃 加班档' : Ops.phase() === 'work' ? '🏢 园区' : '🌙 夜间'} · 阳光大厦</div>
  </div>`;
}

function taxiIdleHtml(dest, type, fare) {
  return `
    <div class="tx-hello">
      <div>
        <b>去哪儿？</b>
        <span>${Ops.phase() === 'ot' ? '班车已收车，企业账户直接结算' : '默认终点已设为公司，可一键切换'}</span>
      </div>
      <span class="tx-badge">企业支付</span>
    </div>

    <div class="tx-addr">
      <div class="tx-line"></div>
      <div class="tx-row">
        <i class="dot green"></i>
        <div class="grow"><small>上车点</small><b>公司北门 · 阳光大厦</b></div>
        <span class="tx-now">现在</span>
      </div>
      <div class="tx-row" data-act="taxiDest">
        <i class="dot orange"></i>
        <div class="grow"><small>终点</small><b>${dest.name}</b></div>
        <span class="f11 sub">${dest.km} 公里 ›</span>
      </div>
      <button class="tx-swap" data-act="taxiSwap" aria-label="交换起终点">⇅</button>
    </div>

    <div class="tx-quick">
      ${TAXI_PLACES.map(p => `<button class="${p.id === dest.id ? 'on' : ''}" data-act="taxiPlace" data-id="${p.id}">${p.tag || '常用'} · ${p.name.split('·')[0].trim()}</button>`).join('')}
    </div>

    <div class="tx-types" data-xrail>
      ${TAXI_TYPES.map(t => {
    const f = taxiFare(t, dest);
    return `<button class="tx-type ${t.id === type.id ? 'on' : ''}" data-act="taxiType" data-id="${t.id}">
          <span class="tt-ic">${t.icon}</span>
          <b>${t.name}</b>
          <small>${t.eta} 分钟接驾</small>
          <em>¥${f.toFixed(1)}</em>
          ${t.tag ? `<span class="tt-tag">${t.tag}</span>` : ''}
        </button>`;
  }).join('')}
    </div>

    <div class="tx-fare">
      <div><b>¥${fare.toFixed(1)}</b><span>预估 · ${type.name} · ${dest.km} 公里</span></div>
      <span class="tx-coupon">已用 8 折券</span>
    </div>

    <button class="btn block tx-call" data-act="taxiCall">立即叫车</button>

    <div class="tx-safe">
      <button data-act="taxiShare"><span>🛡️</span>行程分享</button>
      <button data-act="taxiSOS"><span>🆘</span>紧急联系人</button>
      <button data-act="taxiExpense"><span>🧾</span>企业报销</button>
    </div>

    <div class="tx-tip">🚕 加班到 21:30 后可走企业账户，无需个人垫付；行程结束自动开票</div>
  `;
}

function taxiMatchingHtml(dest) {
  return `
    <div class="tx-matching">
      <div class="tx-radar"><i></i><i></i><i></i><b>🚕</b></div>
      <h3>正在呼叫附近车辆…</h3>
      <p class="desc">已通知 ${dest.km < 3 ? '附近 12' : '附近 8'} 位司机 · 通常 30 秒内接单</p>
      <div class="tx-progress"><i></i></div>
      <button class="btn block ghost" style="margin-top:14px" data-act="taxiCancel">取消叫车</button>
      <div class="tx-tip">上车前核对车牌与司机姓名，行程已自动分享给紧急联系人</div>
    </div>`;
}

function taxiMatchedHtml(drv, dest, type) {
  return `
    <div class="tx-driver">
      <div class="td-ava">${drv.avatar}</div>
      <div class="grow">
        <div class="td-name">${drv.name} <span>★ ${drv.rating}</span></div>
        <div class="td-car">${drv.color} · ${drv.car}</div>
        <div class="td-plate">${drv.plate}</div>
      </div>
      <div class="td-eta"><b>3</b><span>分钟到达</span></div>
    </div>
    <div class="tx-arrive">
      <span class="ta-dot"></span>
      <div><b>司机正在赶来</b><span>上车点：公司北门 · 阳光大厦</span></div>
      <span class="ta-live">实时</span>
    </div>
    <div class="tx-order">
      <div><span>终点</span><b>${dest.name}</b></div>
      <div><span>车型</span><b>${type.name} · ${type.desc.split('·')[0]}</b></div>
    </div>
    <div class="tx-actions">
      <button class="btn ghost" data-act="taxiContact">联系司机</button>
      <button class="btn" data-act="taxiBoard">我已上车</button>
    </div>
    <button class="tx-cancel-link" data-act="taxiCancel">取消订单</button>
  `;
}

function taxiTripHtml(drv, dest, type) {
  const pct = Math.min(94, 18 + (taxiElapsed() % 40) * 2);
  return `
    <div class="tx-trip-head">
      <div><b>前往 ${dest.name.split('·')[0].trim()}</b><span>预计 ${Math.max(6, Math.round(dest.km * 2.6))} 分钟到达 · ${dest.km} 公里</span></div>
      <span class="tx-trip-plate">${drv.plate}</span>
    </div>
    <div class="tx-tripbar"><i style="width:${pct}%"></i><span>🚕</span></div>
    <div class="tx-trip-steps">
      <span class="done">已接驾</span><span class="cur">行程中</span><span>到达</span>
    </div>
    <div class="tx-driver small">
      <div class="td-ava">${drv.avatar}</div>
      <div class="grow"><div class="td-name">${drv.name} <span>★ ${drv.rating}</span></div><div class="td-car">${drv.car} · ${drv.plate}</div></div>
      <button class="tx-round" data-act="taxiContact">📞</button>
    </div>
    <div class="tx-actions">
      <button class="btn ghost" data-act="taxiSOS">紧急求助</button>
      <button class="btn" data-act="taxiArrive">到达目的地</button>
    </div>
    <div class="tx-tip">行程已录音保护 · 分享给 1 位紧急联系人</div>
  `;
}

function taxiDoneHtml(drv, dest, type, fare) {
  return `
    <div class="tx-done">
      <div class="tx-done-ic">🎉</div>
      <h3>已到达目的地</h3>
      <p class="desc">${dest.name} · ${dest.km} 公里 · ${Math.max(6, Math.round(dest.km * 2.6))} 分钟</p>
      <div class="tx-receipt">
        <div><span>车费</span><b>¥${fare.toFixed(1)}</b></div>
        <div><span>企业支付</span><b style="color:#1E9E63">-¥${fare.toFixed(1)}</b></div>
        <div><span>个人支付</span><b>¥0.00</b></div>
      </div>
      <div class="tx-rate">
        <span>给 ${drv.name} 评个分</span>
        <div class="tx-stars">${[1, 2, 3, 4, 5].map(i => `<button data-act="taxiRate" data-v="${i}">★</button>`).join('')}</div>
      </div>
      <div class="tx-actions">
        <button class="btn ghost" data-act="taxiExpense">去报销</button>
        <button class="btn" data-act="taxiReset">再叫一辆</button>
      </div>
      <div class="tx-tip">电子发票将在 5 分钟内发到企业邮箱</div>
    </div>`;
}

/* ------------------------------------------------------------------ 动作 */

ACT.taxiType = function (el) {
  taxiState().type = el.dataset.id;
  Store.save();
  App.refresh(true);
};

ACT.taxiDest = function () {
  const cur = taxiDest();
  UI.sheet(`
    <h3>选择终点</h3>
    <p class="desc">默认终点是公司，也可以直接选常去地址</p>
    <div class="tx-place-list">
      ${TAXI_PLACES.map(p => `
        <button class="${p.id === cur.id ? 'on' : ''}" data-place="${p.id}">
          <span class="tp-ic">${p.id === 'company' ? '🏢' : p.id === 'home' ? '🏠' : '🚇'}</span>
          <span class="grow"><b>${p.name}</b><small>${p.addr} · ${p.km} 公里</small></span>
          ${p.id === cur.id ? '<em>当前</em>' : ''}
        </button>`).join('')}
    </div>
    <div class="f11 sub center" style="padding:8px 0 2px">演示版只提供这三个地址，真实版本可搜索任意地点</div>
  `, (sheet) => {
    sheet.querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
      taxiState().dest = b.dataset.place;
      Store.save();
      UI.closeSheet();
      App.refresh(true);
    });
  });
};

ACT.taxiPlace = function (el) {
  taxiState().dest = el.dataset.id;
  Store.save();
  App.refresh(true);
};

ACT.taxiSwap = function () {
  UI.toast('上车点已固定为当前定位，演示版不支持反向叫车');
};

ACT.taxiCall = function () {
  const s = taxiState();
  s.status = 'matching';
  s.at = Date.now();
  s.driver = null;
  Store.save();
  App.refresh(true);
  setTimeout(() => {
    if (taxiState().status !== 'matching') return;
    if ((location.hash || '').indexOf('/taxi') < 0) return;
    taxiState().status = 'matched';
    taxiState().at = Date.now();
    Store.save();
    App.refresh(true);
  }, 2600);
};

ACT.taxiCancel = function () {
  UI.confirm('要取消这次叫车吗？', '加班档车辆紧张，取消后可能需要重新排队。', '取消叫车', () => {
    const s = taxiState();
    s.status = 'idle';
    s.at = 0;
    s.driver = null;
    Store.save();
    App.refresh(true);
    UI.toast('已取消，需要用车随时再叫');
  });
};

ACT.taxiBoard = function () {
  const s = taxiState();
  s.status = 'ontrip';
  s.at = Date.now();
  Store.save();
  App.refresh(true);
  UI.toast('已上车，系好安全带');
};

ACT.taxiArrive = function () {
  const s = taxiState();
  s.status = 'done';
  s.at = Date.now();
  Store.save();
  App.refresh(true);
};

ACT.taxiReset = function () {
  const s = taxiState();
  s.status = 'idle';
  s.at = 0;
  s.driver = null;
  Store.save();
  App.refresh(true);
};

ACT.taxiContact = function () {
  const drv = taxiDriver();
  UI.sheet(`
    <div class="center" style="padding:6px 0 2px">
      <div class="td-ava" style="margin:0 auto;width:64px;height:64px;font-size:34px">${drv.avatar}</div>
      <h3 style="margin-top:8px">${drv.name}</h3>
      <p class="desc">${drv.car} · ${drv.plate}</p>
      <div class="card" style="background:#FFF8E8;text-align:left">
        <div class="between f12"><span class="sub">评分</span><b>★ ${drv.rating}</b></div>
        <div class="between f12" style="margin-top:6px"><span class="sub">已完成</span><b>${drv.trips} 单</b></div>
        <div class="between f12" style="margin-top:6px"><span class="sub">联系电话</span><b>138****${String(Menu.hash(drv.plate) % 9000 + 1000)}</b></div>
      </div>
      <button class="btn block" style="margin-top:12px" data-act="taxiFakeCall">拨打电话</button>
      <button class="btn block ghost" style="margin-top:8px" onclick="UI.closeSheet()">先不联系</button>
    </div>
  `);
};

ACT.taxiFakeCall = function () {
  UI.closeSheet();
  setTimeout(() => UI.toast('演示模式：已模拟拨号，司机说马上到'), 200);
};

ACT.taxiShare = function () {
  UI.sheet(`
    <h3>分享行程</h3>
    <p class="desc">把实时位置发给同事或家人，到达后自动通知</p>
    <div class="tx-share-row">
      ${['微信', '企业微信', '短信', '复制链接'].map(x => `<button data-share="${x}"><span>${x === '微信' ? '💬' : x === '企业微信' ? '🏢' : x === '短信' ? '✉️' : '🔗'}</span>${x}</button>`).join('')}
    </div>
    <div class="f11 sub center" style="padding:10px 0 2px">演示模式不会真的发送，只做界面展示</div>
  `, (sheet) => {
    sheet.querySelectorAll('[data-share]').forEach(b => b.onclick = () => {
      UI.closeSheet();
      setTimeout(() => UI.toast(`已模拟分享到${b.dataset.share}`), 180);
    });
  });
};

ACT.taxiSOS = function () {
  UI.sheet(`
    <div class="center ops-sheet">
      <div style="font-size:48px">🆘</div>
      <h3>紧急求助</h3>
      <p class="desc">遇到危险先保证自身安全，再联系以下任一渠道</p>
      <div class="addr-list">
        <button><b>110 报警</b><span>直接接通当地警方</span></button>
        <button><b>联系紧急联系人</b><span>妈妈 · 138****2233</span></button>
        <button><b>平台安全中心</b><span>7×24 小时人工客服</span></button>
      </div>
      <button class="btn block" style="margin-top:12px" data-close="1" onclick="UI.closeSheet()">我知道了</button>
    </div>`);
};

ACT.taxiExpense = function () {
  App.go('/approval?type=expense');
};

ACT.taxiRate = function (el) {
  const v = +el.dataset.v;
  const box = el.parentNode;
  Array.from(box.children).forEach((b, i) => b.classList.toggle('on', i < v));
  UI.toast(v >= 4 ? '谢谢，已给司机五星好评' : '已记录，我们会改进');
};
