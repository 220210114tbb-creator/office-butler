/* =========================================================================
   V2.4 · 生活与关怀：一起拼单  |  园区与智能：AI 知识库 / 室内导航
   这三块是"日常感"最强的三个入口：凑单、问一句话、找一间房。
   ========================================================================= */

var PAGES = PAGES || {};

/* ============================================================ 一起拼单 */

function groupbuySeed() {
  return [
    {
      id: 'GB-1201-01', title: '楼下霸王茶姬 · 满 5 杯免配送', shop: '霸王茶姬 A 座店',
      owner: '林小雨', dept: '设计中心', icon: '🧋', unit: '杯', need: 5,
      joined: [{ n: '林小雨', c: 1 }, { n: '周颖', c: 1 }],
      deadline: '12:40', status: '进行中', note: '配送费均摊 ¥2 / 人'
    },
    {
      id: 'GB-1201-02', title: '老陈海南鸡饭 · 满 ¥60 起送', shop: '老陈海南鸡饭',
      owner: '陈立', dept: '解决方案部', icon: '🍗', unit: '元', need: 60,
      joined: [{ n: '陈立', c: 28 }, { n: '王雅', c: 22 }],
      deadline: '11:50', status: '进行中', note: '11:50 截单，12:20 送到 12F'
    },
    {
      id: 'GB-1201-03', title: '周末羽毛球 · 4 人成局', shop: '园区体育馆 2 号场',
      owner: '赵敏', dept: '人力资源部', icon: '🏸', unit: '人', need: 4,
      joined: [{ n: '赵敏', c: 1 }, { n: '李思远', c: 1 }, { n: '肖正宏', c: 1 }],
      deadline: '今天 18:00', status: '进行中', note: '周六 15:00-17:00 · 场地费 AA'
    },
    {
      id: 'GB-1130-04', title: '山姆零食拼箱 · 已截团', shop: '山姆会员店（代购）',
      owner: '周颖', dept: '财务部', icon: '🛒', unit: '人', need: 8,
      joined: [{ n: '周' }, { n: '林' }, { n: '陈' }, { n: '王' }, { n: '李' }, { n: '赵' }, { n: '肖' }, { n: '吴' }].map(x => ({ n: x.n, c: 1 })),
      deadline: '已截团', status: '已成团', note: '已下单 · 明天下午到 B1 驿站'
    }
  ];
}

function ensureGroupbuy() {
  if (!Array.isArray(Store.s.groupbuy) || !Store.s.groupbuy.length) {
    Store.s.groupbuy = groupbuySeed();
    Store.save();
  }
  return Store.s.groupbuy;
}

function gbSum(g) {
  return (g.joined || []).reduce((a, x) => a + (Number(x.c) || 1), 0);
}

PAGES.groupbuy = {
  tab: 'services',
  view() {
    const list = ensureGroupbuy();
    const live = list.filter(g => g.status === '进行中');
    const done = list.filter(g => g.status !== '进行中');

    return {
      html: `
      <div class="page">
        ${navBar('一起拼单', { sub: '凑起送 · 凑人数 · 顺手聊两句', right: `<button class="btn sm ghost" data-act="gbNew">开团</button>` })}
        <div class="wrap">
          <div class="hub-note">
            一个人凑不到起送价，喊一声就有人。发起人负责下单和分账，
            <b>成团后系统自动把账单按份数摊到每个人</b>，不用私下转账对账。
          </div>

          ${live.length ? live.map(g => {
        const s = gbSum(g);
        const pct = Math.min(100, Math.round(s / g.need * 100));
        const lack = Math.max(0, g.need - s);
        return `
            <div class="gb-card">
              <div class="gb-hd">
                <div class="ic" style="background:#FFF3D6">${g.icon}</div>
                <div style="flex:1;min-width:0">
                  <div class="b8 f13">${g.title}</div>
                  <div class="f11 sub" style="margin-top:2px">${g.shop} · ${g.owner}（${g.dept}）发起</div>
                </div>
                <span class="chip orange">${g.deadline} 截</span>
              </div>
              <div class="gb-meter"><i style="width:${pct}%"></i></div>
              <div class="between f11 sub" style="margin-top:6px">
                <span>已凑 <b style="color:#C4622B">${s}</b> / ${g.need} ${g.unit}</span>
                <span>${lack ? `还差 ${lack} ${g.unit}` : '已达标，可下单'}</span>
              </div>
              <div class="gb-people">
                ${(g.joined || []).slice(0, 6).map(x => `<span>${String(x.n).slice(0, 1)}</span>`).join('')}
                <em>${(g.joined || []).length} 人已加入 · ${g.note}</em>
              </div>
              <div class="btn-row mt8">
                <button class="btn sm ghost" style="flex:1" data-act="gbDetail" data-id="${g.id}">看清单</button>
                <button class="btn sm" style="flex:1" data-act="gbJoin" data-id="${g.id}">加入拼单</button>
              </div>
            </div>`;
      }).join('') : `<div class="hub-empty">这会儿没有在拼的单<br>点右上角开一个，第一个团通常五分钟就凑满</div>`}

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">已截团</div>
          ${done.map(g => `
            <div class="gb-card" style="opacity:.86">
              <div class="gb-hd">
                <div class="ic" style="background:#F4F0E5">${g.icon}</div>
                <div style="flex:1;min-width:0">
                  <div class="b8 f13">${g.title}</div>
                  <div class="f11 sub" style="margin-top:2px">${g.shop} · ${(g.joined || []).length} 人 · ${g.note}</div>
                </div>
                <span class="chip green">${g.status}</span>
              </div>
            </div>`).join('') || '<div class="hub-empty">还没有截团的记录</div>'}

          <button class="btn block mt12" data-act="gbNew">我要开个团</button>
          <div class="center f11 sub" style="padding:12px 0">拼单只限园区内同事 · 涉及金额由发起人统一结算</div>
        </div>
      </div>`
    };
  }
};

ACT.gbNew = function () {
  UI.sheet(`
    <h3>开个团</h3>
    <p class="desc">写清楚拼什么、凑到多少截，别人一看就懂</p>
    <div class="field"><label>拼什么</label>
      <select id="gb-kind">
        <option value="🧋">奶茶 / 咖啡</option>
        <option value="🍗">外卖正餐</option>
        <option value="🛒">超市代购</option>
        <option value="🏸">运动约局</option>
        <option value="🎁">团建 / 其他</option>
      </select>
    </div>
    <div class="field"><label>店名 / 场地</label><input id="gb-shop" placeholder="例如：瑞幸 A 座店"></div>
    <div class="field"><label>目标</label>
      <div style="display:flex;gap:8px">
        <input id="gb-need" type="number" value="5" style="flex:1">
        <select id="gb-unit" style="flex:1"><option>杯</option><option>份</option><option>元</option><option>人</option></select>
      </div>
    </div>
    <div class="field"><label>截止时间</label><input id="gb-deadline" value="12:00" placeholder="例如 12:00"></div>
    <div class="field"><label>备注</label><input id="gb-note" placeholder="配送费均摊 / 场地 AA …"></div>
    <button class="btn block" data-act="gbCreate">发布拼单</button>
  `);
};

ACT.gbCreate = function () {
  const v = id => ((document.getElementById(id) || {}).value || '').trim();
  const shop = v('gb-shop') || '园区内店铺';
  const kind = v('gb-kind') || '🧋';
  const need = Number(v('gb-need')) || 5;
  const unit = v('gb-unit') || '份';
  const deadline = v('gb-deadline') || '12:00';
  const note = v('gb-note') || '发起人统一结算';
  const list = ensureGroupbuy();
  list.unshift({
    id: 'GB-' + U.today().replace(/-/g, '').slice(4) + '-' + U.id(''),
    title: `${shop} · 凑 ${need} ${unit}`, shop, owner: Store.s.user.displayName || Store.s.user.name,
    dept: Store.s.user.dept, icon: kind, unit, need,
    joined: [{ n: Store.s.user.displayName || Store.s.user.name, c: 1 }],
    deadline, status: '进行中', note
  });
  Store.save();
  UI.closeSheet();
  setTimeout(() => { UI.toast('已发布，同事在服务大厅就能看到'); App.refresh(true); }, 220);
};

ACT.gbJoin = function (el) {
  const g = ensureGroupbuy().find(x => x.id === el.dataset.id);
  if (!g) return;
  const me = Store.s.user.displayName || Store.s.user.name;
  if ((g.joined || []).some(x => x.n === me)) { UI.toast('你已经在团里了'); return; }
  UI.sheet(`
    <h3>加入「${g.title}」</h3>
    <p class="desc">${g.shop} · ${g.owner} 发起 · ${g.deadline} 截单</p>
    <div class="field"><label>我要几 ${g.unit}</label>
      <div style="display:flex;align-items:center;gap:10px">
        <button class="btn sm ghost" data-gb-minus style="width:44px">－</button>
        <input id="gb-count" type="number" value="1" min="1" max="20" style="flex:1;text-align:center">
        <button class="btn sm ghost" data-gb-plus style="width:44px">＋</button>
      </div>
    </div>
    <div class="hub-note">加入后发起人下单，账单按份数自动摊，成团会推消息给你。</div>
    <button class="btn block" data-act="gbJoinOk" data-id="${g.id}">确认加入</button>
  `, (sheet) => {
    const inp = sheet.querySelector('#gb-count');
    sheet.querySelector('[data-gb-minus]').addEventListener('click', () => {
      inp.value = Math.max(1, Number(inp.value) - 1);
    });
    sheet.querySelector('[data-gb-plus]').addEventListener('click', () => {
      inp.value = Math.min(20, Number(inp.value) + 1);
    });
  });
};

ACT.gbJoinOk = function (el) {
  const g = ensureGroupbuy().find(x => x.id === el.dataset.id);
  if (!g) return;
  const inp = document.getElementById('gb-count');
  const c = Math.max(1, Number(inp && inp.value) || 1);
  const me = Store.s.user.displayName || Store.s.user.name;
  g.joined = g.joined || [];
  g.joined.push({ n: me, c });
  const sum = gbSum(g);
  const full = sum >= g.need;
  if (full) g.status = '进行中';   // 达标仍等发起人下单，这里只做提示
  Store.save();
  UI.closeSheet();
  setTimeout(() => {
    UI.toast(full ? `凑够了！${g.owner} 可以下单了` : `已加入，还差 ${g.need - sum} ${g.unit}`);
    App.refresh(true);
  }, 200);
};

ACT.gbDetail = function (el) {
  const g = ensureGroupbuy().find(x => x.id === el.dataset.id);
  if (!g) return;
  UI.sheet(`
    <h3>${g.title}</h3>
    <p class="desc">${g.shop} · ${g.owner} 发起 · ${g.deadline} 截单</p>
    <div class="card" style="background:#fff;padding:6px 14px">
      ${(g.joined || []).map(x => `
        <div class="row">
          <div class="thumb" style="background:#FFF3D6">${String(x.n).slice(0, 1)}</div>
          <div class="grow"><div class="t f12">${x.n}</div><div class="s">${g.unit === '元' ? '点了 ' + U.money(x.c) : x.c + ' ' + g.unit}</div></div>
        </div>`).join('')}
    </div>
    <div class="hub-note">${g.note}</div>
    <button class="btn block" onclick="UI.closeSheet()">关闭</button>
  `);
};

/* ============================================================ AI 知识库 */

const KB_DOCS = [
  {
    id: 'kb-marry', title: '婚假有几天？', cat: '假期',
    q: ['婚假', '结婚', '领证', '几天婚假'],
    a: '婚假按法定给 <b>3 个工作日</b>，领证后 1 年内有效。入职满 1 年的同事可以把它和<b>年假连起来休</b>，但一次连休不超过 10 个工作日。',
    src: [['《员工假期管理制度》2026 版 · 3.2 婚假', '/notice'], ['请假审批入口', '/approval?type=leave']],
    follow: ['年假怎么算？', '请假审批要几级？']
  },
  {
    id: 'kb-annual', title: '年假怎么算？', cat: '假期',
    q: ['年假', '休假', '几天年假', '年休假'],
    a: '入职满 1 年给 <b>5 天</b>，之后每满 1 年加 1 天，<b>上限 15 天</b>。当年有效，最多延到次年 3 月 31 日；没休完也不折现。',
    src: [['《员工假期管理制度》2026 版 · 3.1 年休假', '/notice']],
    follow: ['请假审批要几级？', '加班能换调休吗？']
  },
  {
    id: 'kb-travel', title: '出差住宿标准是多少？', cat: '差旅',
    q: ['住宿标准', '出差住宿', '酒店标准', '差旅费', '住多少钱'],
    a: '北京、上海、广州、深圳 <b>¥600/晚</b>，其他城市 <b>¥450/晚</b>；机票统一经济舱、建议提前 3 天订。超标部分自付。',
    src: [['《差旅管理办法》2026 版 · 4.1', '/travel'], ['去订机票酒店', '/travel']],
    follow: ['出差要先审批吗？', '打车费怎么报？']
  },
  {
    id: 'kb-print', title: '打印机连不上怎么办？', cat: 'IT',
    q: ['打印机', '打印', '连不上打印机', '扫描'],
    a: '按这个顺序试：① 确认电脑连的是 <b>Yango-Office</b>，不是访客网络；② 重启 Print Spooler 服务；③ 重新添加 <b>\\\\print-sz\\HP-M404</b>。三步都不行就提 IT 工单，4 小时内响应。',
    src: [['《IT 自助手册》· 打印与扫描', '/ticket?type=it'], ['提 IT 工单', '/ticket?type=it']],
    follow: ['电脑坏了找谁？', '公司 WiFi 怎么连？']
  },
  {
    id: 'kb-seal', title: '借公章要走什么流程？', cat: '行政',
    q: ['公章', '用印', '盖章', '合同章', '借章'],
    a: '先在「审批中心 - 用印」提申请，拿到 <b>审批号</b>；到 3F 前台领章，登记文件名和份数；<b>当天归还</b>并在用印台账确认。逾期未还会自动提醒行政和你主管。',
    src: [['《印章管理规定》· 2.4 借用与归还', '/seal'], ['打开用印台账', '/seal']],
    follow: ['公章和合同章有什么区别？', '营业执照副本能借吗？']
  },
  {
    id: 'kb-visitor', title: '访客来了怎么接待？', cat: '行政',
    q: ['访客', '接待', '客人', '来访', '通行码'],
    a: '提前在「访客邀约」填对方手机号和车牌，系统会给访客发<b>短信二维码</b>；到大堂闸机扫码进园，机器人可以接到会议室。临时来访直接带到大堂前台登记。',
    src: [['《访客接待流程》· 1.3', '/visitor'], ['发起访客邀约', '/visitor']],
    follow: ['访客的车停哪里？', '机器人怎么接待访客？']
  },
  {
    id: 'kb-ot', title: '加班能换调休吗？', cat: '考勤',
    q: ['加班', '调休', '加班费', '996'],
    a: '工作日加班 <b>1:1</b> 换调休，周末 <b>1:1.5</b>，法定节假日按法规给加班费。调休 <b>3 个月内</b>用完，过期作废，记得在考勤里确认加班时长。',
    src: [['《考勤管理制度》· 5.3 加班与调休', '/punch']],
    follow: ['年假怎么算？', '打卡打不上怎么办？']
  },
  {
    id: 'kb-wifi', title: '公司 WiFi 怎么连？', cat: 'IT',
    q: ['wifi', 'WiFi', '无线', '网络', '上网'],
    a: '员工连 <b>Yango-Office</b>，账号是工号、密码同 SSO；访客连 <b>Yango-Guest</b>，手机号验证码登录，单次 4 小时。连不上先忘掉网络重连一次。',
    src: [['《IT 自助手册》· 网络接入', '/ticket?type=it']],
    follow: ['打印机连不上怎么办？', '电脑坏了找谁？']
  },
  {
    id: 'kb-asset', title: '电脑坏了找谁？', cat: 'IT',
    q: ['电脑坏了', '报修', '设备', '笔记本', '蓝屏'],
    a: '两种方式：在「资产管家」里点到这台设备直接<b>报修</b>（会自动带上序列号，IT 一眼看到机型）；或者提一张 IT 工单。备机在 B1 资产库，当天可借。',
    src: [['《IT 资产管理规范》· 3.1 报修', '/assets'], ['打开资产管家', '/assets']],
    follow: ['公司 WiFi 怎么连？', '离职要交回什么？']
  }
];

function kbNorm(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, '');
}

/** 极简检索：关键词命中 + 标题相似 + 正文片段匹配，取分最高的一条 */
function kbMatch(text) {
  const t = kbNorm(text);
  if (!t) return null;
  let best = null, bestScore = 0;
  KB_DOCS.forEach(d => {
    let sc = 0;
    d.q.forEach(k => { if (t.indexOf(kbNorm(k)) >= 0) sc += 2; });
    if (t.indexOf(kbNorm(d.title.replace(/[？?]/g, ''))) >= 0) sc += 3;
    if (t.indexOf(kbNorm(d.cat)) >= 0) sc += 1;
    // 正文片段：用户把制度里的半句话抄过来也能命中
    d.a.replace(/<[^>]+>/g, '').split(/[，。、；：（）\s]/).forEach(seg => {
      if (seg.length >= 3 && t.indexOf(kbNorm(seg)) >= 0) sc += 1;
    });
    if (sc > bestScore) { bestScore = sc; best = d; }
  });
  return bestScore >= 2 ? best : null;
}

function ensureKbLog() {
  if (!Store.s.kb || !Array.isArray(Store.s.kb.log)) {
    Store.s.kb = { log: [] };
    Store.save();
  }
  return Store.s.kb.log;
}

PAGES.kb = {
  tab: 'services',
  view() {
    const log = ensureKbLog().slice(-4);

    return {
      html: `
      <div class="page">
        ${navBar('AI 知识库', { sub: '公司制度 · 问一句就有答案' })}
        <div class="wrap">
          <div class="kb-ask">
            <input id="kb-input" placeholder="问点什么… 例如「婚假几天」" autocomplete="off" enterkeyhint="send">
            <button class="kb-mic" id="kb-mic" aria-label="语音提问">🎤</button>
            <button class="kb-send" data-act="kbSend" aria-label="发送">↑</button>
          </div>

          <div class="kb-q">
            ${['婚假有几天？', '出差住宿标准', '打印机连不上', '借公章流程'].map(q =>
        `<button data-act="kbQuick" data-q="${q}">${q}</button>`).join('')}
          </div>

          ${log.length ? log.map(item => {
          if (item.miss) {
            return `
              <div class="kb-mine">${U.escape(item.q)}</div>
              <div class="kb-ans">
                <div class="who"><i>🔍</i><b>小管</b><span>制度库未命中</span></div>
                <div class="kb-txt">制度库里没找到和「${U.escape(item.q)}」直接对应的条款。可以换个说法再问一次，或者直接找人：
                  <b>行政 分机 8002</b>、<b>HR 分机 8005</b>。</div>
                <div class="kb-src">
                  <div class="lb">没解决？</div>
                  <button data-act="kbTicket">提一张工单，让真人接手 <small>4 小时响应 ›</small></button>
                </div>
              </div>`;
          }
          const d = KB_DOCS.find(x => x.id === item.id);
          if (!d) return '';
          return `
            <div class="kb-mine">${U.escape(item.q)}</div>
            <div class="kb-ans">
              <div class="who"><i>💡</i><b>小管</b><span>依据 ${d.src.length} 条制度</span></div>
              <div class="kb-txt">${d.a}</div>
              <div class="kb-src">
                <div class="lb">依据</div>
                ${d.src.map(s => `<button data-act="go" data-to="${s[1]}">📄 ${s[0]} <small>查看 ›</small></button>`).join('')}
              </div>
              <div class="kb-q" style="margin:10px 0 0">
                ${d.follow.map(f => `<button data-act="kbQuick" data-q="${f}">${f}</button>`).join('')}
              </div>
            </div>`;
        }).join('') : `
            <div class="kb-ans" style="background:linear-gradient(140deg,#FFFBF0,#fff)">
              <div class="who"><i>💡</i><b>小管</b><span>已接入 ${KB_DOCS.length} 份制度</span></div>
              <div class="kb-txt">把问题丢给我就行，我按公司制度回答，并且把<b>依据条款</b>一起给你。
                答不上来的，我会直说，不瞎编。</div>
              <div class="kb-src">
                <div class="lb">大家常问</div>
                ${KB_DOCS.slice(0, 4).map(d =>
          `<button data-act="kbQuick" data-q="${d.title}">${d.title} <small>${d.cat} ›</small></button>`).join('')}
              </div>
            </div>`}

          <div class="hub-note" style="margin-top:6px">
            答案来自《员工手册》《差旅管理办法》等 ${KB_DOCS.length} 份制度，条款更新会同步。
            涉及个人情况（病假、薪资、纠纷）请直接找 HR，不要只信我。
          </div>
        </div>
      </div>`,
      mount() {
        const inp = document.getElementById('kb-input');
        if (inp) {
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); ACT.kbSend(); }
          });
        }
        const mic = document.getElementById('kb-mic');
        if (mic) {
          mic.addEventListener('click', () => {
            mic.classList.add('listening');
            Voice.listen((txt) => {
              mic.classList.remove('listening');
              if (!txt) { UI.toast('没听清，再说一次'); return; }
              const box = document.getElementById('kb-input');
              if (box) box.value = txt;
              ACT.kbSend();
            }, (err) => {
              mic.classList.remove('listening');
              if (err === 'unsupported') UI.toast('当前设备不支持语音识别，用键盘输入吧');
              else if (err === 'silent') UI.toast('没听到声音');
              else UI.toast('没听清，再试一次');
            });
          });
        }
      }
    };
  }
};

ACT.kbAsk = function (q) {
  const text = String(q || '').trim();
  if (!text) return;
  const log = ensureKbLog();
  const hit = kbMatch(text);
  log.push(hit ? { q: text, id: hit.id } : { q: text, miss: true });
  if (log.length > 12) log.splice(0, log.length - 12);
  Store.save();
  App.refresh(true);
  // 回答在页面下方，滚过去让人看见
  setTimeout(() => {
    const app = document.getElementById('app');
    if (app) {
      const items = app.querySelectorAll('.kb-ans');
      const last = items[items.length - 1];
      if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const inp = document.getElementById('kb-input');
    if (inp) inp.value = '';
  }, 120);
};

ACT.kbSend = function () {
  const inp = document.getElementById('kb-input');
  ACT.kbAsk(inp ? inp.value : '');
};

ACT.kbQuick = function (el) {
  ACT.kbAsk(el.dataset.q);
};

ACT.kbTicket = function () {
  App.go('/ticket?type=it');
};

/* ============================================================ 室内导航 */

/** 上排 4 间 / 下排 4 间，坐标与 svg 平面图对齐 */
const NAV_PLACES = [
  {
    id: 'fin', n: '财务部', floor: '12F', room: '12F-06', icon: '💰', side: 'up', idx: 2,
    steps: [
      ['出电梯厅，右转进主走廊', '12F 电梯厅 → 走廊'],
      ['沿走廊直走约 26 米，路过茶水间', '右手边是打印区'],
      ['左手第 3 间，门牌 12F-06', '门口有财务部绿色标识']
    ]
  },
  {
    id: 'hr', n: '人力资源部', floor: '3F', room: '3F-02', icon: '🧑‍💼', side: 'down', idx: 1,
    steps: [
      ['出电梯厅，右转进主走廊', '3F 电梯厅 → 走廊'],
      ['直走约 12 米，看到蓝色洽谈区', '前台在走廊尽头'],
      ['右手第 2 间，门牌 3F-02', '找 HR 记得带工牌']
    ]
  },
  {
    id: 'meet', n: '云杉厅（会议室）', floor: '3F', room: 'MR-301', icon: '🏛️', side: 'up', idx: 1,
    steps: [
      ['出电梯厅，右转进主走廊', '3F 电梯厅 → 走廊'],
      ['直走约 12 米，左手边', '门口有预约屏，扫码签到'],
      ['第 2 间，门牌 MR-301', '12 人 · 含投影与白板']
    ]
  },
  {
    id: 'canteen', n: '员工食堂', floor: '1F', room: '1F-B04', icon: '🍱', side: 'down', idx: 3,
    steps: [
      ['出电梯厅，直走到底', '1F 大堂 → 后勤通道'],
      ['右转，跟着饭点的香味走', '路过快递驿站'],
      ['走廊尽头右手，门牌 1F-B04', '11:30 开餐 · 刷工牌']
    ]
  },
  {
    id: 'gym', n: '飓风健身房', floor: '5F', room: '5F-01', icon: '🏋️', side: 'up', idx: 0,
    steps: [
      ['出电梯厅，右转进主走廊', '5F 电梯厅 → 走廊'],
      ['直走约 6 米，左手第一间', '门口有储物柜区'],
      ['门牌 5F-01，刷工牌进', '7 间房 · 团课在里侧']
    ]
  },
  {
    id: 'it', n: 'IT 服务台', floor: '12F', room: '12F-01', icon: '🛠️', side: 'up', idx: 0,
    steps: [
      ['出电梯厅，右转进主走廊', '12F 电梯厅 → 走廊'],
      ['直走约 6 米，左手第一间', '门口可取备机与线材'],
      ['门牌 12F-01，分机 8001', '报修 4 小时内响应']
    ]
  },
  {
    id: 'express', n: '快递驿站', floor: 'B1', room: 'B1-02', icon: '📦', side: 'down', idx: 1,
    steps: [
      ['出电梯厅，右转进主走廊', 'B1 电梯厅 → 走廊'],
      ['直走约 12 米，经过自动售货机', '货架按尾号分区'],
      ['右手第 2 间，门牌 B1-02', '凭取件码自助取件']
    ]
  }
];

const NAV_FLOORS = ['B1', '1F', '3F', '5F', '12F'];

/** 楼层平面图：电梯井 + 一条主走廊 + 上下各 4 间房 */
function navMapSVG(target) {
  const upX = [80, 156, 232, 308];
  const W = 72;
  const rooms = [];
  for (let i = 0; i < 4; i++) {
    rooms.push({ x: upX[i], y: 42, w: W, h: 94, side: 'up', i });
    rooms.push({ x: upX[i], y: 184, w: W, h: 86, side: 'down', i });
  }
  const hit = target ? rooms.find(r => r.side === target.side && r.i === target.idx) : null;
  const cx = hit ? hit.x + W / 2 : 0;

  // 路径：电梯厅 → 走廊 → 目标房间
  let path = '';
  if (hit) {
    const endY = hit.side === 'up' ? hit.y + hit.h : hit.y;
    path = `M48,160 H76 H${cx} V${endY}`;
  }

  return `
  <svg viewBox="0 0 400 290" role="img" aria-label="楼层平面示意图">
    <rect x="10" y="20" width="380" height="262" rx="20" fill="#FFFDF7" stroke="#E7DCC6" stroke-width="1.6"/>
    <!-- 电梯井 -->
    <rect x="18" y="42" width="56" height="220" rx="12" fill="#F1EADB" stroke="#E3D7C0" stroke-width="1.2"/>
    <text x="46" y="104" font-size="9" fill="#A2937A" text-anchor="middle">电梯厅</text>
    <!-- 主走廊 -->
    <rect x="76" y="140" width="304" height="40" fill="#F7F1E4" stroke="#EBE0CA" stroke-width="1"/>
    <text x="330" y="164" font-size="9" fill="#B6A98F" text-anchor="end">主走廊</text>
    ${rooms.map(r => {
    const on = hit && hit.side === r.side && hit.i === r.i;
    return `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="10"
        fill="${on ? '#E9F8DE' : '#FFFDF7'}"
        stroke="${on ? '#7FC55F' : '#E7DCC6'}" stroke-width="${on ? 2 : 1.2}"/>
      ${on ? `<text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 - 2}" font-size="9.5" fill="#4F8C3C" text-anchor="middle" font-weight="700">目的地</text>
             <text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 + 13}" font-size="9" fill="#6FA85C" text-anchor="middle">${(target && target.room) || ''}</text>` : ''}`;
  }).join('')}
    ${hit ? `
      <path d="${path}" fill="none" stroke="#7FC55F" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="9 7" opacity=".95">
        <animate attributeName="stroke-dashoffset" from="0" to="-32" dur="1.1s" repeatCount="indefinite"/>
      </path>
      <circle cx="48" cy="160" r="7" fill="#4C9FDC" stroke="#fff" stroke-width="2.5"/>
      <text x="48" y="185" font-size="9" fill="#4C9FDC" text-anchor="middle" font-weight="700">你在这</text>
      <circle cx="${cx}" cy="${hit.side === 'up' ? hit.y + hit.h - 10 : hit.y + 10}" r="6" fill="#F0743A" stroke="#fff" stroke-width="2.5"/>
    ` : ''}
  </svg>`;
}

PAGES.nav = {
  tab: 'services',
  view(sub, q) {
    const floor = q && q.floor && NAV_FLOORS.indexOf(q.floor) >= 0 ? q.floor : '12F';
    const places = NAV_PLACES.filter(p => p.floor === floor);
    const pickId = (q && q.to) || (places[0] && places[0].id) || '';
    const target = NAV_PLACES.find(p => p.id === pickId) || places[0] || null;

    return {
      html: `
      <div class="page">
        ${navBar('室内导航', { sub: '园区 3D 地图 · 带路到门口' })}
        <div class="wrap">
          <div class="chips" style="padding:0 0 10px">
            ${NAV_FLOORS.map(f => `<button class="${f === floor ? 'on' : ''}" data-act="navFloor" data-v="${f}">${f}</button>`).join('')}
          </div>

          <div class="nav3-map">${navMapSVG(target)}</div>

          <div class="section-title" style="padding-left:4px;padding-right:4px">${floor} 层可以去</div>
          <div class="svc2-grid">
            ${places.length ? places.map(p => `
              <a class="svc2-cell" href="#/nav?floor=${floor}&to=${p.id}">
                <span class="ci" style="background:${p.id === (target && target.id) ? '#E9F8DE' : '#F5EFE0'}">${p.icon}</span>
                <span class="cb"><span class="cn">${p.n}</span><span class="cs">${p.room}</span></span>
              </a>`).join('') : '<div class="hub-empty" style="grid-column:1/-1">这层暂时没有登记的目的地</div>'}
          </div>

          ${target ? `
            <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">
              怎么走 · ${target.n}
              <span class="more" data-act="navVoice" data-n="${target.n}">语音播报 ›</span>
            </div>
            <div class="card" style="padding:6px 14px;background:#fff">
              ${target.steps.map((s, i) => `
                <div class="nav3-step">
                  <div class="n">${i + 1}</div>
                  <div style="flex:1">
                    ${s[0]}
                    <small>${s[1]}</small>
                  </div>
                </div>`).join('')}
            </div>
            <div class="btn-row mt12">
              <button class="btn ghost" style="flex:1" data-act="nav3d">看 3D 实景</button>
              <button class="btn" style="flex:1" data-act="navVoice" data-n="${target.n}">开始带路</button>
            </div>
          ` : ''}

          <div class="hub-note" style="margin-top:12px">
            平面图是园区实际户型的简化版，标注了电梯井与主走廊的位置；
            <b>3D 实景来自会议室与健身房的建模</b>，可以先看看门口长什么样再过去。
          </div>
        </div>
      </div>`
    };
  }
};

ACT.navFloor = function (el) {
  App.go('/nav?floor=' + el.dataset.v);
};

ACT.navVoice = function (el) {
  const name = (el && el.dataset && el.dataset.n) || '目的地';
  const line = `去${name}：出电梯厅右转，沿主走廊直走，看门牌就到了。`;
  try {
    if (window.TreeHole && typeof TreeHole.speak === 'function') {
      TreeHole.speak(line);
      UI.toast('正在语音播报路线');
      return;
    }
  } catch (e) { }
  try {
    if (!window.speechSynthesis) throw new Error('no tts');
    const u = new SpeechSynthesisUtterance(line);
    u.lang = 'zh-CN';
    u.rate = 0.96;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    UI.toast('正在语音播报路线');
  } catch (e) {
    UI.toast(line);
  }
};

ACT.nav3d = function () {
  App.go('/gym');
  setTimeout(() => UI.toast('这里是园区 3D 实景，先看个大概'), 260);
};
