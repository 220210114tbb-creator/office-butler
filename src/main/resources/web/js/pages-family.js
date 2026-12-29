/* =========================================================================
   V2.6 · 家属与生活
   -------------------------------------------------------------------------
   把 App 的触角从"员工本人"延伸到"员工家里"，三块合成一个模块：
     1. 家属关怀   —— 补充医疗（家属可加入）、亲子开放日、家属体检套餐
     2. 政策助手   —— 租房补贴 / 人才落户 / 公积金提取：谁能办、要什么、几步走
     3. 安全测试   —— 防诈骗 + 消防答题，答对给积分
   第三块和「积分福利」共用一个账户：加分走 Store.addPoints()，抽奖页读的是同一个
   Store.s.user.points，所以答完题回到抽奖页，累计积分当场就是新的。
   ========================================================================= */

var PAGES = PAGES || {};

let _famTab = 'care';

/* ------------------------------------------------------- 数据容器 */

function ensureFamily() {
  const s = Store.s;
  if (!s.family || typeof s.family !== 'object') s.family = {};
  const f = s.family;

  if (!Array.isArray(f.members)) {
    f.members = [
      { id: 'FM1', rel: '配偶', name: '林小雨', plan: '进阶', fee: 680, since: '2026-01-01' },
      { id: 'FM2', rel: '子女', name: '陈一诺', plan: '基础', fee: 360, since: '2026-03-01' }
    ];
  }
  if (!f.openDay || typeof f.openDay !== 'object') f.openDay = { booked: false, code: '', at: '' };
  if (!f.checkup || typeof f.checkup !== 'object') f.checkup = null;
  if (!f.policy || typeof f.policy !== 'object') f.policy = {};
  if (!f.quiz || typeof f.quiz !== 'object') f.quiz = {};
  if (!Array.isArray(f.pointLog)) f.pointLog = [];
  Store.save();
  return f;
}

/** 家属补充医疗：公司承担 70%，个人 30%（从工资代扣） */
const FAM_PLANS = [
  { id: 'basic', n: '基础', fee: 360, d: '住院医疗 10 万 · 门诊 5000 · 含意外' },
  { id: 'plus', n: '进阶', fee: 680, d: '住院医疗 30 万 · 门诊 1 万 · 重疾一次性 10 万' },
  { id: 'elite', n: '尊享', fee: 1280, d: '住院 60 万 · 门诊 2 万 · 重疾 30 万 · 含齿科' }
];
function famPlanOf(n) {
  return FAM_PLANS.find(p => p.n === n) || FAM_PLANS[0];
}

/** 家属体检套餐 */
const FAM_CK = [
  { id: 'p1', n: '基础版', fee: 480, d: '血常规 / 肝肾功 / 胸片 / 腹部 B 超' },
  { id: 'p2', n: '进阶版', fee: 880, d: '加肿瘤标志物 / 甲状腺 / 颈动脉超声' },
  { id: 'p3', n: '长辈版', fee: 1280, d: '加心脏彩超 / 骨密度 / 幽门螺杆菌' }
];

/* ------------------------------------------------------- 政策知识 */

const FAM_POLICY = [
  {
    id: 'rent', n: '租房补贴', i: '🏠', tag: '每月到账',
    d: '本科 1000 / 硕士 1500 / 博士 2000 元/月，最长 3 年',
    who: '毕业 5 年内、在本市无自有住房、连续缴社保满 6 个月，且租住在公司周边 10 公里内',
    docs: ['身份证与毕业证', '租房合同（房管局备案版）', '房东房产证复印件', '近 6 个月社保缴纳记录', '本人一类银行卡'],
    steps: ['在公司 App 提交申请，行政初审（1 个工作日）', '区住建局线上核验租房备案', '审核通过后按月随工资发放', '每年复核一次社保与住房状态'],
    tip: '同一套房不能两人重复申领；合租需各自备案自己的那间。'
  },
  {
    id: 'hukou', n: '人才落户', i: '📮', tag: '一次性办理',
    d: '本科 40 岁以下 / 硕士 45 岁以下，社保满 6 个月可申请',
    who: '全日制本科及以上学历，年龄符合，在本市就业并连续缴社保满 6 个月，无刑事犯罪记录',
    docs: ['学历证书 + 学信网备案表', '身份证、户口本', '劳动合同', '社保缴纳记录', '落户地址证明（单位集体户 / 自购房 / 租赁备案）'],
    steps: ['App 内预审，HR 出具《就业证明》', '区人才中心线上提交材料', '调档与学历核验（约 10 个工作日）', '拿到《准迁证》后回原籍迁出，再到派出所落户'],
    tip: '档案在学校的先确认派遣去向；单位集体户名额每月 10 个，月初提交更快。'
  },
  {
    id: 'fund', n: '公积金提取', i: '🏦', tag: '线上秒办',
    d: '租房每月可提 1500 元（免发票），购房 / 还贷按实际支出',
    who: '连续足额缴存满 3 个月，本人及配偶在本市无自有住房（租房提取）',
    docs: ['身份证', '本人银行卡', '租房提取免发票，签《无房承诺书》', '购房提取另需网签合同与契税票'],
    steps: ['App 内选择提取类型', '签署承诺书并人脸核验', '公积金中心线上审批（1 个工作日）', '到账后可在「我的」查明细'],
    tip: '租房提取每季度可提一次，当年未提的部分不结转，别忘了。'
  }
];

const FAM_STATUS_CN = { none: '未申请', doing: '已受理', done: '已到账' };

/* ------------------------------------------------------- 题库 */

const FAM_QUIZ = {
  fraud: {
    name: '防诈骗测试', icon: '🕵️', full: 50,
    desc: '冒充公检法、假财务、快递赔付、刷单、冒充新同事',
    qs: [
      {
        q: '接到自称「市公安局」的电话，说你涉嫌洗钱，要求把钱转到「安全账户」自证清白。',
        a: ['按对方要求转账，越快越好', '立刻挂断，拨 96110 或 110 核实', '先加对方微信，发身份证照片确认身份', '先转一半，剩下的等核实完再说'],
        k: 1, tip: '公检法不会电话办案，更没有「安全账户」，凡是让你转账的一律是诈骗。'
      },
      {
        q: '公司群里「财务总监」突然私聊你，让把货款打到他的私人账户，说走对公太慢。',
        a: ['领导发话，先打款再补流程', '打款前用通讯录里的号码回拨本人核实', '在群里回一句「已转」让他放心', '让对方发个收款码，扫码付'],
        k: 1, tip: '冒充领导是财务类诈骗的头号套路，任何账户变更都必须电话/当面二次核实。'
      },
      {
        q: '收到短信：「您的快递丢失，点击链接可三倍赔付」，点进去要银行卡号和验证码。',
        a: ['填完等赔款到账', '先把验证码发给对方核对', '不点链接，去官方 App 或小程序查物流', '转发给同事一起领'],
        k: 2, tip: '验证码等于密码，任何人索要都是诈骗；赔付只走官方渠道。'
      },
      {
        q: '兼职群里说「刷单返现，先垫 200 返 260」，第二单要求垫 5000。',
        a: ['立刻停止并举报，前面返的钱也别再追', '再垫 5000，把本钱捞回来就收手', '找群主理论，让他先返上一单', '换个账号继续做小额'],
        k: 0, tip: '刷单本身违法，小额返现是钓饵，「连环单」是固定剧本，止损就是最快的止损。'
      },
      {
        q: '一位「新同事」请你帮忙扫个码登录内部系统，并把收到的验证码告诉他。',
        a: ['同事一场，帮一下', '把验证码发过去，但让他别乱操作', '录个屏发给他，省得来回问', '拒绝，并把情况报给 IT / 行政'],
        k: 3, tip: '扫码登录 + 索要验证码 = 盗号；内部系统不会让同事代登录。'
      }
    ]
  },
  fire: {
    name: '消防答题', icon: '🧯', full: 50,
    desc: '结合上次消防演习通知：疏散、灭火器、通道、浓烟、电器',
    qs: [
      {
        q: '办公区闻到焦糊味并看到明火，第一件事做什么？',
        a: ['先拍视频发群里问是不是演习', '大声示警，按疏散指示走楼梯撤离', '坐电梯下楼更快', '先把电脑和桌上的东西收好'],
        k: 1, tip: '先示警再撤离，火灾时电梯可能断电或成为烟囱，一律走疏散楼梯。'
      },
      {
        q: '手提式干粉灭火器的使用顺序是？',
        a: ['摇、压、提、扫', '提、拔、握、压，对准火焰根部', '拔、摇、喷，对准火苗上方', '直接压把手，站远处喷'],
        k: 1, tip: '提拔握压四步，站在上风口、对准根部左右扫射，别对着火苗顶端喷。'
      },
      {
        q: '发现 12F 消防通道被纸箱和旧椅子堵住了，怎么办？',
        a: ['不挡我走路就行，不管', '等保洁来处理', '当场清到不影响通行，并报行政整改', '拍张照发朋友圈吐槽'],
        k: 2, tip: '疏散通道堵塞是重大隐患，先消除眼前的，再让行政定人定责。'
      },
      {
        q: '走廊里已经浓烟滚滚，正确撤离姿势是？',
        a: ['直起身快跑，越快越好', '低姿弯腰，用湿毛巾捂住口鼻', '原地趴下等救援', '打开所有门窗让烟散出去'],
        k: 1, tip: '烟气向上聚集，低姿能多争取几十秒；开门窗会形成对流让火势更猛。'
      },
      {
        q: '工位插排冒烟起火，首先做什么？',
        a: ['泼一杯水浇灭', '先切断电源，再用干粉 / 二氧化碳灭火器', '拔掉插头继续用', '用外套拍打'],
        k: 1, tip: '带电起火先断电；水导电，泼水会把火引到自己身上。'
      }
    ]
  }
};

/* ------------------------------------------------------- 小工具 */

function famPoints() {
  return (Store.s.user && Store.s.user.points) || 0;
}
function famSum(f) {
  return f.members.reduce((a, m) => a + (m.fee || 0), 0);
}

/* ============================================================ 页面 */

PAGES.family = {
  tab: 'services',
  view(sub) {
    const f = ensureFamily();
    if (sub && ['care', 'policy', 'quiz'].includes(sub)) _famTab = sub;

    const tabs = `
      <div class="seg-tabs" style="margin-top:2px">
        <button class="${_famTab === 'care' ? 'on' : ''}" data-act="famTab" data-v="care">家属关怀</button>
        <button class="${_famTab === 'policy' ? 'on' : ''}" data-act="famTab" data-v="policy">政策助手</button>
        <button class="${_famTab === 'quiz' ? 'on' : ''}" data-act="famTab" data-v="quiz">安全答题</button>
      </div>`;

    const body = _famTab === 'policy' ? policyView(f)
      : _famTab === 'quiz' ? quizView(f)
        : careView(f);

    return {
      html: `
      <div class="page">
        ${navBar('家属与生活', { sub: '家里的事，也在这里办' })}
        <div class="wrap">
          ${tabs}
          ${body}
        </div>
      </div>`
    };
  }
};

/* ------------------------------------------------------- 一、家属关怀 */

function careView(f) {
  const sum = famSum(f);
  const od = f.openDay;
  const ck = f.checkup;

  return `
    <div class="fam-hero">
      <div class="fh-l">
        <div class="fh-t">家人也在保障里</div>
        <div class="fh-s">公司承担 70%，个人部分工资代扣</div>
      </div>
      <div class="fh-n"><b>${f.members.length}</b><span>位家属</span></div>
    </div>

    <div class="fam-card">
      <div class="fam-hd">
        <div class="fam-ic" style="background:#EAF7E4">🩺</div>
        <div style="flex:1;min-width:0">
          <div class="b8 f13">企业补充医疗保险</div>
          <div class="f11 sub">配偶 / 子女 / 父母都能加，同享门诊与住院</div>
        </div>
        <button class="btn sm" data-act="famAdd">加入</button>
      </div>

      ${f.members.length ? f.members.map(m => {
    const p = famPlanOf(m.plan);
    return `<div class="fam-mem">
          <div class="fm-av">${m.rel === '配偶' ? '👩' : m.rel === '子女' ? '🧒' : '🧓'}</div>
          <div style="flex:1;min-width:0">
            <div class="f12 b8">${m.name} <span class="fm-rel">${m.rel}</span></div>
            <div class="f10 sub">${p.n}方案 · ¥${m.fee}/年（自付 ¥${Math.round(m.fee * 0.3)}）</div>
            <div class="f10 sub">${m.since} 起保 · 含门诊与住院</div>
          </div>
          <button class="fm-x" data-act="famDrop" data-id="${m.id}" aria-label="移除">✕</button>
        </div>`;
  }).join('') : `<div class="fam-empty">还没给家人投保，点右上角「加入」试试</div>`}

      <div class="fam-sum">
        <span>年度总保费 ¥${sum}</span>
        <span>个人自付 ¥${Math.round(sum * 0.3)} / 年</span>
      </div>
      <div class="fam-link" data-act="famScope">保障范围与免责条款 ›</div>
    </div>

    <div class="fam-card">
      <div class="fam-hd">
        <div class="fam-ic" style="background:#FFF3D6">🎈</div>
        <div style="flex:1;min-width:0">
          <div class="b8 f13">亲子开放日</div>
          <div class="f11 sub">12 月 12 日 周六 10:00–16:00 · A 座中庭</div>
        </div>
        <span class="chip ${od.booked ? 'green' : 'orange'}">${od.booked ? '已报名' : '剩 8 组'}</span>
      </div>
      <div class="fam-note">带孩子来看看你上班的地方：机器人巡游、手工坊、亲子午餐，
        10 岁以下需一位家长全程陪同。</div>
      ${od.booked ? `
        <div class="fam-ticket">
          <div>
            <div class="f11 sub">报名编号</div>
            <div class="b9 f14">${od.code}</div>
          </div>
          <button class="btn sm ghost" data-act="famCancelDay">取消报名</button>
        </div>` : `
        <button class="btn block mt10" data-act="famBookDay">报名（2 大 1 小）</button>`}
    </div>

    <div class="fam-card">
      <div class="fam-hd">
        <div class="fam-ic" style="background:#EAF1F6">🧾</div>
        <div style="flex:1;min-width:0">
          <div class="b8 f13">家属体检套餐</div>
          <div class="f11 sub">自选项目 · 公司价，比门店便宜约 4 成</div>
        </div>
      </div>
      ${ck ? `
        <div class="fam-done">
          <div class="f12 b8">已预约 · ${ck.who}</div>
          <div class="f11 sub">${ck.plan} · ${ck.date} · 深圳南山分院 2F 团检区</div>
          <div class="f11 sub">凭工号 ${Store.s.user.empNo} 在前台登记，费用 ¥${ck.fee}</div>
          <button class="btn sm ghost mt10" data-act="famCkReset">改约</button>
        </div>` : `
        <div class="fam-plans">
          ${FAM_CK.map(p => `
            <button class="fam-plan" data-act="famCkPick" data-id="${p.id}">
              <b>${p.n}</b><em>¥${p.fee}</em>
              <i>${p.d}</i>
            </button>`).join('')}
        </div>`}
    </div>

    <div class="fam-foot">家属资料仅用于投保与预约，不会同步给同事。</div>
  `;
}

/* ------------------------------------------------------- 二、政策助手 */

function policyView(f) {
  return `
    <div class="fam-note" style="margin:0 0 12px">
      三件事最常被问：<b>租房补贴能不能领、户口怎么落、公积金怎么提</b>。
      点开就是「谁能办 · 要什么材料 · 几步走」，拿不准可以直接问 AI 知识库。
    </div>

    ${FAM_POLICY.map(p => {
    const st = (f.policy[p.id] || {}).status || 'none';
    return `
      <div class="fam-pol" data-act="famPolicy" data-id="${p.id}">
        <div class="fp-hd">
          <div class="fam-ic" style="background:#FFF3D6">${p.i}</div>
          <div style="flex:1;min-width:0">
            <div class="f13 b8">${p.n} <span class="fp-tag">${p.tag}</span></div>
            <div class="f11 sub">${p.d}</div>
          </div>
          <span class="chip ${st === 'done' ? 'green' : st === 'doing' ? 'orange' : ''}">${FAM_STATUS_CN[st]}</span>
        </div>
        <div class="fp-more">看条件与流程 ›</div>
      </div>`;
  }).join('')}

    <div class="fam-card" style="margin-top:12px">
      <div class="fam-hd" style="padding-bottom:2px">
        <div class="fam-ic" style="background:#EEF0FA">💡</div>
        <div style="flex:1;min-width:0">
          <div class="b8 f13">还有别的政策想问？</div>
          <div class="f11 sub">AI 知识库里已经装了 9 份制度，问一句就有答案</div>
        </div>
        <button class="btn sm ghost" data-act="famAskKb">去问</button>
      </div>
    </div>

    <div class="fam-foot">政策按本市 2026 年版整理，具体以经办窗口口径为准。</div>
  `;
}

/* ------------------------------------------------------- 三、安全答题 */

function quizView(f) {
  const logs = f.pointLog.slice(0, 5);
  const need = ['fraud', 'fire'].filter(k => !(f.quiz[k] && f.quiz[k].best >= 5)).length;

  return `
    <div class="fam-pt">
      <div>
        <div class="f10" style="letter-spacing:2px;color:#9FB2C0;font-weight:800">MY POINTS</div>
        <div class="fm-pt-n">${famPoints()} <span>积分</span></div>
        <div class="f11" style="color:#9FB2C0;margin-top:2px">与积分福利同一个账户 · 抽奖、兑奖都能用</div>
      </div>
      <button class="btn sm" data-act="famGoLottery">去抽奖</button>
    </div>

    <div class="fam-note" style="margin:0 0 12px">
      每答对 1 题 <b>+10 积分</b>，一次全对再 <b>+10</b>（单个测试最高 60）。
      第一次作答才计分，之后重做只练手不重复发分${need ? `；本月还有 <b>${need}</b> 项没做` : '；本月两项都已完成 ✅'}。
    </div>

    ${['fraud', 'fire'].map(k => {
    const cfg = FAM_QUIZ[k];
    const rec = f.quiz[k] || {};
    const done = rec.best >= 0 && rec.tries > 0;
    return `
      <div class="fam-card">
        <div class="fam-hd">
          <div class="fam-ic" style="background:${k === 'fraud' ? '#FDE9EE' : '#FFF1DA'}">${cfg.icon}</div>
          <div style="flex:1;min-width:0">
            <div class="b8 f13">${cfg.name}</div>
            <div class="f11 sub">${cfg.qs.length} 题 · ${cfg.desc}</div>
          </div>
          ${rec.awarded
        ? `<span class="chip green">已得 ${rec.awarded} 分</span>`
        : done ? `<span class="chip">未通过</span>` : `<span class="chip orange">未做</span>`}
        </div>
        ${done ? `<div class="fam-qres">
            上次成绩 <b>${rec.best}/${cfg.qs.length}</b> · 已练 ${rec.tries} 次${rec.at ? ` · ${rec.at}` : ''}
          </div>` : ''}
        <button class="btn ${done ? 'ghost' : ''} block mt10" data-act="famQuiz" data-v="${k}">
          ${done ? '再练一次（不再加分）' : '开始答题'}
        </button>
      </div>`;
  }).join('')}

    ${logs.length ? `
      <div class="section-title" style="padding-left:2px;margin-top:16px">积分变动</div>
      <div class="fam-card" style="padding-top:2px">
        ${logs.map(l => `
          <div class="fam-log">
            <div style="flex:1;min-width:0"><div class="f12">${U.escape(l.why)}</div>
              <div class="f10 sub">${l.at}</div></div>
            <b class="fam-plus">+${l.n}</b>
          </div>`).join('')}
      </div>` : ''}

    <div class="fam-foot">题目每季度更新一次，答错不扣分，重做只练手。</div>
  `;
}

/* ============================================================ 动作 */

ACT.famTab = function (el) {
  _famTab = el.dataset.v;
  App.go('/family' + (_famTab === 'care' ? '' : '/' + _famTab));
};

ACT.famGoLottery = function () {
  App.go('/benefits');
};

/* ---------------- 家属补充医疗 ---------------- */

ACT.famAdd = function () {
  UI.sheet(`
    <h3>为家人加入补充医疗</h3>
    <p class="desc">同享门诊与住院，公司承担 70%，个人部分随工资代扣</p>
    <div class="field"><label>与本人关系</label>
      <select id="fm-rel"><option>配偶</option><option>子女</option><option>父母</option></select>
    </div>
    <div class="field"><label>姓名</label><input id="fm-name" placeholder="与证件一致"></div>
    <div class="field"><label>证件号码</label><input id="fm-idno" placeholder="身份证号，仅用于投保核验"></div>
    <div class="field"><label>保障方案</label>
      <select id="fm-plan">
        ${FAM_PLANS.map(p => `<option value="${p.n}">${p.n} · ¥${p.fee}/年（自付 ¥${Math.round(p.fee * 0.3)}）</option>`).join('')}
      </select>
    </div>
    <div class="f11 sub" style="margin:2px 0 10px">投保后 3 个工作日内生效，生效前可随时撤保。</div>
    <button class="btn block" id="fm-ok">确认加入</button>
  `, (sheet) => {
    sheet.querySelector('#fm-ok').addEventListener('click', () => {
      const rel = sheet.querySelector('#fm-rel').value;
      const name = sheet.querySelector('#fm-name').value.trim();
      const idno = sheet.querySelector('#fm-idno').value.trim();
      const planN = sheet.querySelector('#fm-plan').value;
      if (!name) return UI.toast('填一下家人姓名');
      if (idno.length < 6) return UI.toast('证件号码看起来不对');
      const f = ensureFamily();
      if (f.members.some(m => m.name === name)) return UI.toast('这位家人已经在保了');
      const p = famPlanOf(planN);
      f.members.push({
        id: 'FM' + Date.now().toString().slice(-5),
        rel, name, plan: p.n, fee: p.fee, since: U.today()
      });
      Store.save();
      UI.closeSheet();
      setTimeout(() => { UI.toast(`${name} 已加入${p.n}方案`); App.refresh(true); }, 200);
    });
  });
};

ACT.famDrop = function (el) {
  const id = el.dataset.id;
  const f = ensureFamily();
  const m = f.members.find(x => x.id === id);
  if (!m) return;
  UI.confirm('撤保？', `${m.name} 的补充医疗会在本月底终止，下月起不再代扣保费。`, '确认撤保', () => {
    f.members = f.members.filter(x => x.id !== id);
    Store.save();
    App.refresh(true);
    UI.toast('已撤保');
  });
};

ACT.famScope = function () {
  UI.sheet(`
    <h3>保障范围与免责</h3>
    <div class="card" style="background:#fff;line-height:1.75;font-size:12.5px">
      <b>保什么</b><br>
      · 住院医疗：医保目录内自付部分按 90% 报销，年度限额按方案<br>
      · 门诊医疗：二级及以上公立医院普通门诊，年度限额按方案<br>
      · 重大疾病：确诊即给付（进阶 / 尊享方案）<br>
      · 意外伤害：含意外身故与伤残<br><br>
      <b>不保什么</b><br>
      · 投保前已存在的疾病及其并发症<br>
      · 美容、牙科正畸、视力矫正、体检类项目<br>
      · 非医保定点机构、境外就医（急诊除外）<br>
      · 生育及计划生育相关费用
    </div>
    <div class="f11 sub" style="margin:8px 0 10px">理赔走「阳光保险」App 线上提交，3 个工作日内到账。</div>
    <button class="btn block" onclick="UI.closeSheet()">知道了</button>
  `);
};

/* ---------------- 亲子开放日 ---------------- */

ACT.famBookDay = function () {
  const f = ensureFamily();
  if (f.openDay.booked) return UI.toast('已经报名过了');
  UI.confirm('报名亲子开放日？', '12 月 12 日 周六 10:00–16:00，2 位家长 + 1 位小朋友，含午餐。', '确认报名', () => {
    f.openDay = { booked: true, code: 'OD-' + U.id(''), at: U.today() };
    Store.s.messages.unshift({
      id: U.id('m'), type: '活动', title: '亲子开放日报名成功',
      body: '12 月 12 日 10:00 A 座中庭签到，凭报名编号入场，含亲子午餐。',
      time: U.hhmm(), icon: '🎈', unread: true
    });
    Store.save();
    App.refresh(true);
    UI.toast('报名成功，编号 ' + f.openDay.code);
  });
};

ACT.famCancelDay = function () {
  const f = ensureFamily();
  UI.confirm('取消报名？', '名额会释放给其他同事，活动前 3 天可再报。', '取消报名', () => {
    f.openDay = { booked: false, code: '', at: '' };
    Store.save();
    App.refresh(true);
    UI.toast('已取消');
  });
};

/* ---------------- 家属体检 ---------------- */

ACT.famCkPick = function (el) {
  const p = FAM_CK.find(x => x.id === el.dataset.id);
  if (!p) return;
  const f = ensureFamily();
  const opts = f.members.map(m => `<option value="${m.name}">${m.name}（${m.rel}）</option>`).join('');
  UI.sheet(`
    <h3>${p.n} · ¥${p.fee}</h3>
    <p class="desc">${p.d}</p>
    <div class="field"><label>体检人</label>
      <select id="ck-who">${opts || '<option value="家属">家属</option>'}</select>
    </div>
    <div class="field"><label>预约日期</label><input id="ck-date" type="date" value="${U.today()}"></div>
    <div class="f11 sub" style="margin:2px 0 10px">深圳南山分院 2F 团检区 · 需空腹 8 小时，7:30 开始登记</div>
    <button class="btn block" id="ck-ok">确认预约</button>
  `, (sheet) => {
    sheet.querySelector('#ck-ok').addEventListener('click', () => {
      const who = sheet.querySelector('#ck-who').value;
      const date = sheet.querySelector('#ck-date').value || U.today();
      f.checkup = { plan: p.n, fee: p.fee, who, date };
      Store.save();
      UI.closeSheet();
      setTimeout(() => { UI.toast('已预约，前一天会收到短信提醒'); App.refresh(true); }, 200);
    });
  });
};

ACT.famCkReset = function () {
  const f = ensureFamily();
  UI.confirm('改约？', '改约后原预约自动取消，体检前 1 天不可改。', '重新选择', () => {
    f.checkup = null;
    Store.save();
    App.refresh(true);
  });
};

/* ---------------- 政策助手 ---------------- */

ACT.famPolicy = function (el) {
  const p = FAM_POLICY.find(x => x.id === el.dataset.id);
  if (!p) return;
  const f = ensureFamily();
  const st = (f.policy[p.id] || {}).status || 'none';

  UI.sheet(`
    <h3>${p.i} ${p.n}</h3>
    <p class="desc">${p.d}</p>

    <div class="fam-sec">谁能办</div>
    <div class="fam-txt">${p.who}</div>

    <div class="fam-sec">要准备什么</div>
    <div class="fam-txt">
      ${p.docs.map((d, i) => `<div class="fam-doc"><i>${i + 1}</i><span>${d}</span></div>`).join('')}
    </div>

    <div class="fam-sec">怎么走</div>
    <div class="steps" style="margin-top:6px">
      ${p.steps.map((s, i) => `<div class="st ${i === 0 ? 'done' : i === 1 && st !== 'none' ? 'now' : ''}">${s}</div>`).join('')}
    </div>

    <div class="fam-tip">💡 ${p.tip}</div>

    ${st === 'none'
      ? `<button class="btn block mt12" id="fp-ok">发起申请</button>`
      : `<div class="fam-done" style="margin-top:12px">
           <div class="f12 b8">当前状态：${FAM_STATUS_CN[st]}</div>
           <div class="f11 sub">提交于 ${(f.policy[p.id] || {}).at || U.today()} · 有进展会推消息给你</div>
         </div>
         <button class="btn ghost block mt10" onclick="UI.closeSheet()">知道了</button>`}
  `, (sheet) => {
    const ok = sheet.querySelector('#fp-ok');
    if (!ok) return;
    ok.addEventListener('click', () => {
      f.policy[p.id] = { status: 'doing', at: U.today() };
      Store.s.messages.unshift({
        id: U.id('m'), type: '政策', title: `${p.n}申请已受理`,
        body: `材料已提交行政初审，1 个工作日内会有人联系你补充材料。`,
        time: U.hhmm(), icon: '📄', unread: true
      });
      Store.save();
      UI.closeSheet();
      setTimeout(() => { UI.toast('已受理，进度可在本页查看'); App.refresh(true); }, 200);
    });
  });
};

ACT.famAskKb = function () {
  App.go('/kb');
};

/* ---------------- 安全答题 ---------------- */

ACT.famQuiz = function (el) {
  const kind = el.dataset.v;
  const cfg = FAM_QUIZ[kind];
  if (!cfg) return;
  const f = ensureFamily();
  const rec = f.quiz[kind] || {};

  let i = 0, right = 0;

  UI.sheet(`<div id="qwrap"></div>`, (sheet) => {
    const wrap = sheet.querySelector('#qwrap');

    const finish = () => {
      const total = cfg.qs.length;
      const first = !rec.awarded;
      const gain = first ? right * 10 + (right === total ? 10 : 0) : 0;

      rec.tries = (rec.tries || 0) + 1;
      rec.best = Math.max(rec.best || 0, right);
      rec.last = right;
      rec.at = U.today();
      if (first) {
        rec.awarded = gain;
        if (gain > 0) {
          Store.addPoints(gain);
          f.pointLog.unshift({
            n: gain, why: `${cfg.name} ${right}/${total}${right === total ? ' 全对' : ''}`,
            at: `今天 ${U.hhmm()}`
          });
          if (f.pointLog.length > 20) f.pointLog.length = 20;
        }
        // 顺带把"本月已完成"记进消息，方便在消息中心回看
        Store.s.messages.unshift({
          id: U.id('m'), type: '活动', title: `${cfg.name}已完成`,
          body: `答对 ${right}/${total}，获得 ${gain} 积分，已计入积分福利账户。`,
          time: U.hhmm(), icon: cfg.icon, unread: false
        });
      }
      f.quiz[kind] = rec;
      Store.save();

      const perfect = right === total;
      wrap.innerHTML = `
        <div style="text-align:center;padding:4px 0 2px">
          <div class="fq-badge ${perfect ? 'ok' : ''}">${perfect ? '🏅' : right >= 3 ? '👍' : '📘'}</div>
          <h3 style="margin:6px 0 2px">${perfect ? '全对，漂亮' : right >= 3 ? '及格了' : '再练一遍吧'}</h3>
          <p class="desc">${cfg.name} · 答对 ${right} / ${cfg.qs.length}</p>
        </div>
        <div class="card" style="background:#fff">
          <div class="between f12"><span class="sub">本次获得</span><b style="color:#E8873A">${gain ? '+' + gain + ' 积分' : '0（已练过，不再加分）'}</b></div>
          <div class="between f12 mt8"><span class="sub">账户积分</span><b>${famPoints()}</b></div>
          <div class="between f12 mt8"><span class="sub">本项最好成绩</span><b>${rec.best} / ${cfg.qs.length}</b></div>
        </div>
        <div class="f11 sub" style="margin:8px 0 10px">积分与「积分福利」共用同一账户，可直接去抽奖或兑奖。</div>
        <div class="btn-row">
          <button class="btn ghost" style="flex:1" id="q-again">再练一次</button>
          <button class="btn" style="flex:1.3" id="q-done">${gain ? '去看看积分' : '收下'}</button>
        </div>`;

      wrap.querySelector('#q-done').addEventListener('click', () => {
        UI.closeSheet();
        if (gain) setTimeout(() => App.go('/benefits'), 220);
        else setTimeout(() => App.refresh(true), 200);
      });
      wrap.querySelector('#q-again').addEventListener('click', () => {
        i = 0; right = 0;
        draw();
      });
      if (gain) setTimeout(() => UI.toast('+' + gain + ' 积分已到账'), 260);
    };

    const draw = () => {
      const total = cfg.qs.length;
      if (i >= total) return finish();
      const q = cfg.qs[i];
      wrap.innerHTML = `
        <div class="between" style="align-items:baseline">
          <h3 style="margin:0">${cfg.icon} ${cfg.name}</h3>
          <span class="f11 sub">第 ${i + 1} / ${total} 题</span>
        </div>
        <div class="fam-qbar"><i style="width:${Math.round(i * 100 / total)}%"></i></div>
        <p class="desc" style="margin:10px 0 12px">${q.q}</p>
        <div class="fam-qopts">
          ${q.a.map((t, k) => `<button class="fam-qo" data-k="${k}"><b>${String.fromCharCode(65 + k)}</b><span>${t}</span></button>`).join('')}
        </div>
        <div id="qtip"></div>`;

      wrap.querySelectorAll('.fam-qo').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = Number(btn.dataset.k);
          const yes = k === q.k;
          if (yes) right++;
          wrap.querySelectorAll('.fam-qo').forEach((b, bi) => {
            b.disabled = true;
            if (bi === q.k) b.classList.add('ok');
            else if (bi === k) b.classList.add('bad');
          });
          wrap.querySelector('#qtip').innerHTML = `
            <div class="fam-qtip ${yes ? 'ok' : 'bad'}">${yes ? '✅ 答对了' : '❌ 正确答案是 ' + String.fromCharCode(65 + q.k)} · ${q.tip}</div>
            <button class="btn block" id="qnext">${i === total - 1 ? '看成绩' : '下一题'}</button>`;
          wrap.querySelector('#qnext').addEventListener('click', () => { i++; draw(); });
        });
      });
    };

    draw();
  });
};
