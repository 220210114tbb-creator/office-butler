/* =========================================================================
   V2.4 · 空间与出行：差旅预订  |  生活与关怀：健康体检
   差旅这块的关键不是"能订"，而是"不用先垫钱"：企业月结、免垫资、免贴票。
   ========================================================================= */

var PAGES = PAGES || {};

/* ============================================================ 差旅预订 */

function travelSeed() {
  return [
    {
      id: 'TR-2026-0118', from: '深圳', to: '上海', dep: '2026-12-09', ret: '2026-12-11',
      why: '客户现场方案汇报', status: '待审批',
      flight: { no: 'CZ3591', dep: '08:20', arr: '10:45', price: 1180, cabin: '经济舱' },
      hotel: { name: '浦东张江智选假日', nights: 2, price: 480 },
      createAt: '2026-11-28 17:12'
    },
    {
      id: 'TR-2026-0092', from: '深圳', to: '北京', dep: '2026-11-17', ret: '2026-11-19',
      why: '行业峰会 + 合作伙伴拜访', status: '已完成',
      flight: { no: 'ZH9102', dep: '07:40', arr: '10:55', price: 1560, cabin: '经济舱' },
      hotel: { name: '中关村智选假日', nights: 2, price: 560 },
      createAt: '2026-11-10 09:30'
    }
  ];
}

function ensureTravel() {
  if (!Array.isArray(Store.s.travel) || !Store.s.travel.length) {
    Store.s.travel = travelSeed();
    Store.save();
  }
  return Store.s.travel;
}

/** 城市 → 住宿标准（一线 600 / 其他 450） */
function travelCityStd(city) {
  return ['北京', '上海', '广州', '深圳'].indexOf(city) >= 0 ? 600 : 450;
}

const FLIGHT_POOL = {
  '上海': [
    { no: 'CZ3591', dep: '08:20', arr: '10:45', price: 1180 },
    { no: 'MU5332', dep: '11:10', arr: '13:35', price: 980 },
    { no: 'ZH9805', dep: '18:40', arr: '21:05', price: 860 }
  ],
  '北京': [
    { no: 'ZH9102', dep: '07:40', arr: '10:55', price: 1560 },
    { no: 'CA1306', dep: '12:20', arr: '15:30', price: 1380 },
    { no: 'CZ3161', dep: '19:15', arr: '22:25', price: 1040 }
  ]
};

function flightPool(city) {
  return FLIGHT_POOL[city] || [
    { no: 'CZ6308', dep: '09:05', arr: '11:20', price: 920 },
    { no: 'MU2841', dep: '14:30', arr: '16:45', price: 780 },
    { no: 'ZH9218', dep: '20:10', arr: '22:25', price: 660 }
  ];
}

PAGES.travel = {
  tab: 'services',
  view() {
    const trips = ensureTravel();
    const live = trips.filter(t => t.status !== '已完成');

    return {
      html: `
      <div class="page">
        ${navBar('差旅预订', { sub: '企业月结 · 员工免垫资', right: `<button class="btn sm ghost" data-act="tripNew">新建</button>` })}
        <div class="wrap">
          <div class="hub-note">
            <b>不用先垫钱。</b>机票、酒店由公司统一结算，出差回来不用贴票、不用等报销；
            超标部分（住宿超过 ${'标准'}、公务舱）才需要自己补差额。
          </div>

          <div class="card" style="background:linear-gradient(120deg,#EAF3FB,#F8FCFF);padding:12px 14px">
            <div class="between f12"><span class="sub">差旅标准（每人每晚）</span><b>一线 ¥600 · 其他 ¥450</b></div>
            <div class="between f12 mt8"><span class="sub">机票</span><b>经济舱 · 提前 3 天订</b></div>
            <div class="between f12 mt8"><span class="sub">市内交通</span><b>实报实销 · 上限 ¥120/天</b></div>
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">进行中的行程</div>
          ${live.length ? live.map(t => tripCardHTML(t)).join('')
        : `<div class="hub-empty">没有在途行程<br>点右上角「新建」发起一次出差</div>`}

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">历史行程</div>
          ${trips.filter(t => t.status === '已完成').map(t => tripCardHTML(t, true)).join('') || '<div class="hub-empty">还没有完成过的行程</div>'}

          <div class="btn-row mt12">
            <button class="btn ghost" style="flex:1" data-act="tripPolicy">差旅制度</button>
            <button class="btn" style="flex:1" data-act="tripNew">发起出差</button>
          </div>
          <div class="center f11 sub" style="padding:12px 0">对接携程商旅 / 同程 · 企业协议价 · 月结账单每月 5 日出</div>
        </div>
      </div>`
    };
  }
};

function tripCardHTML(t, done) {
  const flight = t.flight
    ? `<div class="s"><b>${t.flight.no}</b>${t.flight.dep} - ${t.flight.arr} · ${t.flight.cabin}</div>`
    : `<div class="s"><b>未订机票</b>点右侧去选航班</div>`;
  const hotel = t.hotel
    ? `<div class="s"><b>${t.hotel.name}</b>${t.hotel.nights} 晚 · ${U.money(t.hotel.price)}/晚</div>`
    : `<div class="s"><b>未订酒店</b>${t.to} · 标准 ${U.money(travelCityStd(t.to))}/晚</div>`;
  return `
    <div class="tv-trip">
      <div class="between">
        <div class="tv-route"><span>${t.from}</span><span class="ln"></span><span>${t.to}</span></div>
        <span class="chip ${t.status === '已完成' ? 'green' : t.status === '待审批' ? 'orange' : 'blue'}">${t.status}</span>
      </div>
      <div class="f11 sub" style="margin-top:4px">${t.dep} → ${t.ret} · ${t.why} · ${t.id}</div>
      <div class="tv-seg">${flight}${hotel}</div>
      ${done ? `
        <div class="between f11 sub" style="margin-top:8px">
          <span>行程结束 · 费用已并入月结账单</span>
          <button class="btn sm ghost" data-act="tripExpense" data-id="${t.id}">看账单</button>
        </div>` : `
        <div class="btn-row mt8">
          <button class="btn sm ghost" style="flex:1" data-act="tripFlight" data-id="${t.id}">${t.flight ? '改签' : '订机票'}</button>
          <button class="btn sm ghost" style="flex:1" data-act="tripHotel" data-id="${t.id}">${t.hotel ? '改酒店' : '订酒店'}</button>
          <button class="btn sm" style="flex:1" data-act="tripExpense" data-id="${t.id}">费用</button>
        </div>`}
    </div>`;
}

ACT.tripNew = function () {
  UI.sheet(`
    <h3>发起一次出差</h3>
    <p class="desc">填完直接生成行程，机票酒店可以随后再订</p>
    <div class="field"><label>去哪</label>
      <select id="tv-to">
        <option>上海</option><option>北京</option><option>杭州</option>
        <option>成都</option><option>广州</option><option>武汉</option>
      </select>
    </div>
    <div class="field"><label>去程</label><input id="tv-dep" type="date" value="${U.today()}"></div>
    <div class="field"><label>返程</label><input id="tv-ret" type="date" value="${U.today()}"></div>
    <div class="field"><label>出差事由</label><input id="tv-why" placeholder="例如：客户现场方案汇报"></div>
    <div class="hub-note" style="margin-bottom:10px">提交后自动发起「出差申请」审批，通过即可订票；紧急出差可勾选后补审批。</div>
    <button class="btn block" data-act="tripCreate">提交并生成行程</button>
  `);
};

ACT.tripCreate = function () {
  const to = (document.getElementById('tv-to') || {}).value || '上海';
  const dep = (document.getElementById('tv-dep') || {}).value || U.today();
  const ret = (document.getElementById('tv-ret') || {}).value || U.today();
  const why = ((document.getElementById('tv-why') || {}).value || '').trim() || '业务出差';
  const trips = ensureTravel();
  const id = 'TR-2026-' + String(1000 + trips.length * 7 + Math.floor(Math.random() * 60)).slice(-4);
  trips.unshift({
    id, from: '深圳', to, dep, ret, why, status: '待审批',
    flight: null, hotel: null, createAt: `${U.today()} ${U.hhmm()}`
  });
  Store.save();
  UI.closeSheet();
  setTimeout(() => {
    UI.toast('行程已生成，审批通过后即可订票');
    App.refresh(true);
  }, 220);
};

ACT.tripFlight = function (el) {
  const t = ensureTravel().find(x => x.id === el.dataset.id);
  if (!t) return;
  const pool = flightPool(t.to);
  UI.sheet(`
    <h3>${t.from} → ${t.to}</h3>
    <p class="desc">${t.dep} · 经济舱 · 企业协议价，下单不扣个人款</p>
    ${pool.map((f, i) => `
      <div class="card" style="background:#fff;display:flex;align-items:center;gap:12px">
        <div style="text-align:center;min-width:52px">
          <div class="b8 f14">${f.dep}</div>
          <div class="f11 sub">${f.arr}</div>
        </div>
        <div style="flex:1">
          <div class="b8 f12">${f.no} · 经济舱</div>
          <div class="f11 sub">含 20kg 托运 · 可改签 1 次</div>
        </div>
        <div style="text-align:right">
          <div class="b8 f13" style="color:#C4622B">${U.money(f.price)}</div>
          <button class="btn sm mt8" data-act="tripPickFlight" data-id="${t.id}" data-i="${i}">选它</button>
        </div>
      </div>`).join('')}
    <div class="hub-note">由公司账户月结，员工无需垫资；如超标（公务舱）需自行补差价。</div>
  `);
};

ACT.tripPickFlight = function (el) {
  const t = ensureTravel().find(x => x.id === el.dataset.id);
  if (!t) return;
  const f = flightPool(t.to)[Number(el.dataset.i)] || flightPool(t.to)[0];
  t.flight = Object.assign({}, f, { cabin: '经济舱' });
  if (t.status === '待审批') t.status = '已预订';
  Store.save();
  UI.closeSheet();
  setTimeout(() => {
    UI.toast(`${f.no} 已出票 · 企业月结，不用付款`);
    App.refresh(true);
  }, 200);
};

ACT.tripHotel = function (el) {
  const t = ensureTravel().find(x => x.id === el.dataset.id);
  if (!t) return;
  const std = travelCityStd(t.to);
  UI.sheet(`
    <h3>${t.to} · 住宿</h3>
    <p class="desc">标准 ${U.money(std)}/晚 · 超标部分自理</p>
    ${[
      { name: `${t.to}张江智选假日`, price: std, d: '距客户 1.2km · 含早' },
      { name: `${t.to}全季酒店`, price: Math.round(std * 0.8), d: '距地铁 300m · 含早' },
      { name: `${t.to}亚朵酒店`, price: std + 120, d: '超标 ¥120/晚 需自理' }
    ].map((h, i) => `
      <div class="card" style="background:#fff;display:flex;align-items:center;gap:10px">
        <div class="thumb" style="background:#EAF3FB">🏨</div>
        <div style="flex:1">
          <div class="b8 f12">${h.name}</div>
          <div class="f11 sub">${h.d}</div>
        </div>
        <div style="text-align:right">
          <div class="b8 f13" style="color:#C4622B">${U.money(h.price)}</div>
          <button class="btn sm mt8" data-act="tripPickHotel" data-id="${t.id}" data-i="${i}" data-name="${h.name}" data-price="${h.price}">选它</button>
        </div>
      </div>`).join('')}
  `);
};

ACT.tripPickHotel = function (el) {
  const t = ensureTravel().find(x => x.id === el.dataset.id);
  if (!t) return;
  t.hotel = { name: el.dataset.name, nights: 1, price: Number(el.dataset.price) };
  if (t.status === '待审批') t.status = '已预订';
  Store.save();
  UI.closeSheet();
  setTimeout(() => {
    UI.toast('酒店已预订 · 到店报公司名即可入住');
    App.refresh(true);
  }, 200);
};

ACT.tripExpense = function (el) {
  const t = ensureTravel().find(x => x.id === el.dataset.id);
  if (!t) return;
  const f = t.flight ? t.flight.price : 0;
  const h = t.hotel ? t.hotel.price * t.hotel.nights : 0;
  UI.sheet(`
    <h3>${t.to} 行程费用</h3>
    <p class="desc">${t.id} · 由公司账户月结，不占用个人额度</p>
    <div class="card" style="background:#fff">
      <div class="between f12"><span class="sub">机票</span><b>${f ? U.money(f) : '未订'}</b></div>
      <div class="between f12 mt8"><span class="sub">酒店</span><b>${h ? U.money(h) : '未订'}</b></div>
      <div class="between f12 mt8"><span class="sub">市内交通</span><b>凭票报销</b></div>
      <div class="between f12 mt8" style="border-top:1px dashed #EFE4CF;padding-top:8px">
        <span class="sub">合计（月结）</span><b style="color:#C4622B">${U.money(f + h)}</b>
      </div>
    </div>
    <div class="hub-note">只有打车、餐补这类零散费用需要回来报销，机票酒店已经在账单里了。</div>
    <button class="btn block mt12" data-act="tripToExpense">去报销零散费用</button>
  `);
};

ACT.tripToExpense = function () {
  UI.closeSheet();
  setTimeout(() => App.go('/expense'), 200);
};

ACT.tripPolicy = function () {
  UI.sheet(`
    <h3>差旅制度（摘要）</h3>
    <p class="desc">2026 版 · 生效中</p>
    <div class="card" style="background:#fff;padding:12px 14px">
      <div class="as-kv" style="border-top:0"><span>住宿（一线）</span><b>¥600 / 晚</b></div>
      <div class="as-kv"><span>住宿（其他城市）</span><b>¥450 / 晚</b></div>
      <div class="as-kv"><span>机票</span><b>经济舱 · 提前 3 天</b></div>
      <div class="as-kv"><span>餐补</span><b>¥100 / 天（含在月结）</b></div>
      <div class="as-kv" style="border-bottom:0"><span>出差审批</span><b>直属主管 → 部门负责人</b></div>
    </div>
    <button class="btn block mt12" onclick="UI.closeSheet()">知道了</button>
  `);
};

/* ============================================================ 健康体检 */

const CK_PACKAGES = [
  {
    id: 'basic', n: '基础体检', price: 0, tag: '公司承担', icon: '🧾',
    d: '18 项 · 血常规、肝肾功能、胸片、心电图'
  },
  {
    id: 'plus', n: '进阶体检', price: 0, tag: '公司承担', icon: '🔬',
    d: '26 项 · 基础 + 甲状腺彩超、肿瘤标志物 5 项'
  },
  {
    id: 'female', n: '女性专项', price: 260, tag: '自付 ¥260', icon: '🌸',
    d: '进阶 + 乳腺/妇科彩超、HPV + TCT'
  },
  {
    id: 'male', n: '男性专项', price: 180, tag: '自付 ¥180', icon: '🍀',
    d: '进阶 + 前列腺彩超、PSA'
  }
];

const CK_SLOTS = [
  { k: '12-12 周五', t: '08:00' },
  { k: '12-15 周一', t: '08:30' },
  { k: '12-18 周四', t: '09:00' }
];

function ckSlotTime(k) {
  const s = CK_SLOTS.find(x => x.k === k);
  return s ? s.t : '';
}

function ensureCheckup() {
  const c = Store.s.checkup;
  if (!c || typeof c !== 'object') {
    Store.s.checkup = {
      plan: Store.s.user.gender === 'female' ? 'female' : 'male',
      slot: '', booked: false, vaccine: '',
      report: {
        year: 2025, date: '2025-12-16', org: '美年大健康 · 深圳南山分院',
        items: [
          { k: '血压', v: '112/72 mmHg', ok: true },
          { k: '空腹血糖', v: '5.1 mmol/L', ok: true },
          { k: '总胆固醇', v: '4.2 mmol/L', ok: true },
          { k: '尿酸', v: '452 μmol/L', ok: false, tip: '偏高 · 少喝浓汤、啤酒' },
          { k: '甲状腺', v: '未见异常', ok: true }
        ]
      }
    };
    Store.save();
  }
  return Store.s.checkup;
}

PAGES.checkup = {
  tab: 'services',
  view() {
    const c = ensureCheckup();
    const plan = CK_PACKAGES.find(p => p.id === c.plan) || CK_PACKAGES[1];
    const bad = (c.report.items || []).filter(i => !i.ok).length;

    return {
      html: `
      <div class="page">
        ${navBar('健康体检', { sub: '年度体检 · 疫苗预约' })}
        <div class="wrap">
          <div class="hub-note">
            2026 年度体检由公司承担，<b>家属可按同价加购</b>；体检报告只发给你本人，
            不进任何系统、不给主管看。
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px">选一个套餐</div>
          ${CK_PACKAGES.map(p => `
            <div class="ck-plan ${c.plan === p.id ? 'on' : ''}" data-act="ckPick" data-id="${p.id}">
              <div class="ic">${p.icon}</div>
              <div class="tx">
                <div class="b8 f13">${p.n} <span class="chip ${p.price ? 'orange' : 'green'}" style="margin-left:4px">${p.tag}</span></div>
                <div class="f11 sub" style="margin-top:3px">${p.d}</div>
              </div>
              <div style="font-size:18px;color:${c.plan === p.id ? '#57A94C' : '#D8CDB8'}">${c.plan === p.id ? '✓' : '○'}</div>
            </div>`).join('')}

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">预约时间</div>
          ${c.booked ? `
            <div class="card" style="background:linear-gradient(120deg,#F6FCF0,#fff)">
              <div class="between">
                <div>
                  <div class="b8 f13">已预约 · ${c.slot} ${ckSlotTime(c.slot)}</div>
                  <div class="f11 sub" style="margin-top:3px">${plan.n} · 深圳南山分院 · 空腹前往</div>
                </div>
                <span class="chip green">已确认</span>
              </div>
              <div class="btn-row mt12">
                <button class="btn sm ghost" style="flex:1" data-act="ckCancel">改期</button>
                <button class="btn sm" style="flex:1" data-act="ckTicket">体检指引</button>
              </div>
            </div>` : `
            <div style="display:flex;gap:8px;margin-bottom:4px">
              ${CK_SLOTS.map(s => `<button class="btn sm ${c.slot === s.k ? '' : 'ghost'}" style="flex:1;min-width:0;padding:0 4px;font-size:12px" data-act="ckSlot" data-v="${s.k}">${s.k}</button>`).join('')}
            </div>
            <div class="f11 sub" style="padding:0 2px 10px">开始时间 ${c.slot ? ckSlotTime(c.slot) : '08:00'} · 深圳南山分院 2F 团检区</div>
            <button class="btn block mt12" data-act="ckBook">确认预约 ${plan.n}</button>`}

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:16px">流感疫苗</div>
          <div class="card" style="display:flex;align-items:center;gap:12px">
            <div class="thumb" style="background:#EAF7E4">💉</div>
            <div style="flex:1;min-width:0">
              <div class="b8 f13">四价流感疫苗 · 免费</div>
              <div class="f11 sub" style="margin-top:2px">${c.vaccine ? `已预约 ${c.vaccine}` : '公司统一采购 · 医务室接种 · 名额 200'}</div>
            </div>
            ${c.vaccine
        ? '<span class="chip green">已预约</span>'
        : '<button class="btn sm" data-act="ckVaccine">预约</button>'}
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:16px">
            ${c.report.year} 年度报告
            ${bad ? `<span class="more" style="color:#E4583F">${bad} 项异常</span>` : ''}
          </div>
          <div class="card" style="padding:12px 14px">
            <div class="between f11 sub" style="margin-bottom:4px"><span>${c.report.org}</span><span>${c.report.date}</span></div>
            ${c.report.items.map(it => `
              <div class="ck-row">
                <span class="k">${it.k}</span>
                <span class="v ${it.ok ? '' : 'ck-bad'}">${it.v}</span>
                ${it.ok ? '' : `<span class="chip red">${it.tip || '偏高'}</span>`}
              </div>`).join('')}
          </div>
          <div class="center f11 sub" style="padding:12px 0">报告仅本人可见 · 医务室 3F · 分机 8010</div>
        </div>
      </div>`
    };
  }
};

ACT.ckPick = function (el) {
  const c = ensureCheckup();
  c.plan = el.dataset.id;
  Store.save();
  App.refresh(true);
};

ACT.ckSlot = function (el) {
  const c = ensureCheckup();
  c.slot = el.dataset.v;
  Store.save();
  App.refresh(true);
};

ACT.ckBook = function () {
  const c = ensureCheckup();
  if (!c.slot) { UI.toast('先挑一个时间段'); return; }
  c.booked = true;
  Store.save();
  UI.toast('预约成功，体检前一天会发短信提醒');
  App.refresh(true);
};

ACT.ckCancel = function () {
  const c = ensureCheckup();
  c.booked = false;
  Store.save();
  UI.toast('已取消，可以重新选时间');
  App.refresh(true);
};

ACT.ckTicket = function () {
  const c = ensureCheckup();
  const plan = CK_PACKAGES.find(p => p.id === c.plan) || CK_PACKAGES[1];
  UI.sheet(`
    <h3>体检指引</h3>
    <p class="desc">${c.slot} · ${plan.n}</p>
    <div class="card" style="background:#fff;padding:12px 14px">
      <div class="as-kv" style="border-top:0"><span>地点</span><b>深圳南山分院 · 2F 团检区</b></div>
      <div class="as-kv"><span>前一晚</span><b>22:00 后禁食，可少量饮水</b></div>
      <div class="as-kv"><span>当天</span><b>带身份证 · 空腹 · 不化妆</b></div>
      <div class="as-kv"><span>报告</span><b>7 个工作日后在「我的」可见</b></div>
      <div class="as-kv" style="border-bottom:0"><span>班车</span><b>07:30 A 座大堂集合</b></div>
    </div>
    <button class="btn block mt12" onclick="UI.closeSheet()">知道了</button>
  `);
};

ACT.ckVaccine = function () {
  const c = ensureCheckup();
  UI.confirm('预约流感疫苗', '接种时间：12-10 起每周三 14:00-17:00<br>地点：B 座 3F 医务室', '预约周三下午', () => {
    c.vaccine = '12-10 周三 14:30';
    Store.save();
    UI.toast('已预约 · 记得带工牌');
    App.refresh(true);
  });
};
