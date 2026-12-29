/* =========================================================================
   页面：会议室 / 报销 / 通讯录 / 公告 / 班车 / 报修 / 访客 / 请假 / 抽奖 / 工牌照
   ========================================================================= */

var PAGES = PAGES || {};

/* ============================================================ 会议室 */
let _meetDate = '今天';

PAGES.meeting = {
  view() {
    const s = Store.s;
    return {
      html: `
      <div class="page">
        ${navBar('会议室预订', { sub: 'A 座 5F / 12F' })}
        <div class="chips">
          ${['今天', '明天', '后天'].map(d => `<button class="${d === _meetDate ? 'on' : ''}" data-act="meetDate" data-v="${d}">${d}</button>`).join('')}
        </div>
        <div class="wrap">
          ${MEETINGS.map(r => {
        const freeCount = SLOTS.filter(t => !r.busy.includes(t)).length;
        return `
            <div class="card">
              <div class="between">
                <div>
                  <div class="b8 f14">${r.name}</div>
                  <div class="f11 sub" style="margin-top:2px">${r.floor} · 可容纳 ${r.cap} 人 · ${r.devices.join(' / ')}</div>
                </div>
                <span class="chip ${freeCount > 6 ? 'green' : 'orange'}">${freeCount > 6 ? '空闲' : '紧张'}</span>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px">
                ${SLOTS.map(t => {
          const busy = r.busy.includes(t);
          return `<button ${busy ? 'disabled' : ''} data-act="bookRoom" data-room="${r.name}" data-slot="${t}" style="width:calc(14.28% - 6px);height:30px;border-radius:9px;font-size:10.5px;font-weight:800;background:${busy ? '#F3EDE1' : '#EAF6E2'};color:${busy ? '#BDB3A2' : '#4E963A'}">${t.slice(0, 5)}</button>`;
        }).join('')}
              </div>
            </div>`;
      }).join('')}

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:8px">我的预订</div>
          <div class="card" style="padding:4px 14px">
            ${s.meetings.length ? s.meetings.map(m => `
              <div class="row">
                <div class="thumb" style="background:#EFEDFB">🏛️</div>
                <div class="grow"><div class="t f13">${m.room}</div><div class="s">${m.date} ${m.slot} · ${m.purpose || '未填写用途'}</div></div>
                <span class="chip green">已预订</span>
              </div>`).join('') : `<div class="empty" style="padding:22px 0">${Mascot.empty()}<div>还没有预订会议室</div></div>`}
          </div>
        </div>
      </div>`
    };
  }
};

ACT.meetDate = function (el) {
  _meetDate = el.dataset.v;
  App.refresh();
};

ACT.bookRoom = function (el) {
  const room = el.dataset.room, slot = el.dataset.slot;
  UI.sheet(`
    <h3>${room}</h3>
    <p class="desc">${_meetDate} ${slot} · 30 分钟</p>
    <div class="field"><label>会议主题</label><input id="mt-p" placeholder="例如：周会 / 需求评审"></div>
    <div class="field"><label>时长</label>
      <select id="mt-d"><option>30 分钟</option><option>1 小时</option><option>2 小时</option></select>
    </div>
    <button class="btn block" id="mt-ok">确认预订</button>
  `, (sheet) => {
    sheet.querySelector('#mt-ok').addEventListener('click', () => {
      const purpose = sheet.querySelector('#mt-p').value || '临时讨论';
      Store.s.meetings.unshift({ room, date: _meetDate, slot, purpose });
      Store.save();
      UI.closeSheet();
      setTimeout(() => { UI.toast('预订成功，已同步到会议室门口屏'); App.refresh(true); }, 200);
    });
  });
};

/* ============================================================ 报销 */
PAGES.expense = {
  view() {
    const s = Store.s;
    const total = s.expenses.reduce((a, b) => a + b.amount, 0);
    return {
      html: `
      <div class="page">
        ${navBar('报销管家', { sub: '财务共享中心' })}
        <div class="wrap">
          <div class="card" style="background:linear-gradient(120deg,#FFF3D8,#FFE9B8)">
            <div class="f11" style="color:#A8843C;font-weight:800">本月报销总额</div>
            <div class="b9" style="font-size:32px;color:#7A5310;line-height:1.2">${U.money(total)}</div>
            <div class="f11" style="color:#A8843C;margin-top:4px">共 ${s.expenses.length} 单 · 已到账 ${s.expenses.filter(e => e.status === '已到账').length} 单</div>
          </div>

          <button class="btn block orange" data-act="newExpense">＋ 新建报销单</button>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:16px">报销记录</div>
          ${s.expenses.length ? s.expenses.map(e => `
            <div class="card">
              <div class="between">
                <div class="b8 f13">${e.type} · ${U.money(e.amount)}</div>
                <span class="chip ${e.status === '已到账' ? 'green' : 'orange'}">${e.status}</span>
              </div>
              <div class="f11 sub mt8">${e.desc}</div>
              <div class="f11 sub" style="margin-top:2px">消费日期 ${e.date} · 单号 ${e.id} · 提交 ${e.time}</div>
            </div>`).join('') : `<div class="empty">${Mascot.empty()}<div>还没有报销单</div></div>`}

          <div class="card" style="background:#F7F4EC">
            <div class="f11 b8" style="color:#8A7A56">报销小贴士</div>
            <div class="f11 sub" style="margin-top:6px;line-height:1.7">
              · 发票抬头：阳光科技有限公司（税号 91310000MA1FLxxx）<br>
              · 单张 ≤ ¥500 可走极速通道，2 小时内到账<br>
              · 差旅报销需附行程单与住宿水单
            </div>
          </div>
        </div>
      </div>`
    };
  }
};

ACT.newExpense = function () {
  UI.sheet(`
    <h3>新建报销单</h3>
    <p class="desc">支持拍照识别发票，自动填金额</p>
    <div class="field"><label>费用类型</label>
      <select id="ex-type"><option>差旅费</option><option>交通费</option><option>招待费</option><option>办公用品</option><option>培训费</option></select>
    </div>
    <div class="field-row">
      <div class="field"><label>金额（元）</label><input id="ex-amt" type="number" placeholder="0.00"></div>
      <div class="field"><label>消费日期</label><input id="ex-date" type="date" value="${U.today()}"></div>
    </div>
    <div class="field"><label>费用说明</label><textarea id="ex-desc" placeholder="例如：11 月 12 日拜访客户打车费"></textarea></div>
    <div class="field"><label>发票</label>
      <div class="tap" data-act="fakeInvoice" style="border:1.5px dashed #E4D9C2;border-radius:14px;padding:16px;text-align:center;background:#FCF9F2">
        <div style="font-size:22px">📷</div><div class="f11 sub" style="margin-top:4px">点击拍照 / 从相册选择</div>
      </div>
    </div>
    <button class="btn block" id="ex-ok">提交报销</button>
  `, (sheet) => {
    sheet.querySelector('#ex-ok').addEventListener('click', () => {
      const amt = parseFloat(sheet.querySelector('#ex-amt').value || 0);
      const desc = sheet.querySelector('#ex-desc').value.trim();
      if (!amt || amt <= 0) return UI.toast('请填写正确金额');
      if (!desc) return UI.toast('请填写费用说明');
      Store.s.expenses.unshift({
        id: 'X' + U.today().replace(/-/g, '') + Math.floor(Math.random() * 90 + 10),
        type: sheet.querySelector('#ex-type').value, amount: amt,
        date: sheet.querySelector('#ex-date').value, desc, status: '审批中', time: U.hhmm()
      });
      Store.save();
      UI.closeSheet();
      setTimeout(() => { UI.toast('报销单已提交，预计 2 小时内完成审批'); App.refresh(true); }, 200);
    });
  });
};

ACT.fakeInvoice = function () { UI.toast('已识别发票：金额 ¥128.00，抬头 阳光科技'); };

/* ============================================================ 通讯录 */
let _cq = '';

PAGES.contacts = {
  view() {
    return {
      html: `
      <div class="page no-tab">
        ${navBar('企业通讯录', { sub: '共 ' + DEPTS.reduce((a, b) => a + b.members.length, 0) + ' 人' })}
        <div class="wrap">
          <div class="field" style="margin-bottom:12px">
            <input id="ct-search" placeholder="🔍 搜索姓名 / 岗位 / 分机号" value="${_cq}" >
          </div>
          <div id="ct-list">
            ${DEPTS.map((d, i) => `
              <div class="dept ${_cq || i === 0 ? 'open' : ''}" data-dept>
                <div class="h" data-act="toggleDept">
                  <span style="font-size:16px">🏢</span>${d.name}
                  <span class="cnt">${d.members.length} 人</span>
                </div>
                <div class="body">
                  ${d.members.map(m => `
                    <div class="row" data-name="${m.name}${m.title}${m.ext}">
                      <div class="thumb" style="font-size:20px;background:${m.me ? '#FFEFC0' : '#F4F0E6'}">${m.icon}</div>
                      <div class="grow">
                        <div class="t f13">${m.name} ${m.me ? '<span class="chip orange" style="font-size:9px">我</span>' : ''}</div>
                        <div class="s">${m.title} · 分机 ${m.ext}</div>
                      </div>
                      <button class="btn sm ghost" data-act="callOne" data-name="${m.name}" data-phone="${m.phone}">联系</button>
                    </div>`).join('')}
                </div>
              </div>`).join('')}
          </div>
        </div>
      </div>`,
      mount() {
        const input = document.getElementById('ct-search');
        if (!input) return;
        input.addEventListener('input', () => {
          const q = input.value.trim();
          _cq = q;
          document.querySelectorAll('.dept').forEach(d => {
            let shown = 0;
            d.querySelectorAll('.row').forEach(r => {
              const hit = !q || r.dataset.name.includes(q);
              r.style.display = hit ? '' : 'none';
              if (hit) shown++;
            });
            d.style.display = shown || !q ? '' : 'none';
            if (q) d.classList.add('open');
          });
        });
      }
    };
  }
};

ACT.toggleDept = function (el) {
  el.parentElement.classList.toggle('open');
};

ACT.callOne = function (el) {
  const { name, phone } = el.dataset;
  UI.sheet(`
    <h3>${name}</h3>
    <p class="desc">${phone}</p>
    <div class="btn-row">
      <button class="btn ghost" style="flex:1" onclick="UI.closeSheet()">取消</button>
      <button class="btn green" style="flex:1" onclick="UI.closeSheet();UI.toast('正在呼叫 ${name}（演示）')">拨打</button>
    </div>
  `);
};

/* ============================================================ 公告 */
PAGES.notice = {
  view(sub) {
    if (sub) {
      const n = NOTICES.find(x => x.id === sub) || NOTICES[0];
      return {
        html: `
        <div class="page no-tab">
          ${navBar('公告详情')}
          <div class="wrap">
            <div class="card">
              <div class="f11 sub">${n.from} · ${n.time}</div>
              <h2 style="font-size:18px;font-weight:900;margin:8px 0 4px;line-height:1.4">${n.title}</h2>
              <span class="chip orange">${n.tag}</span>
              <div class="hr"></div>
              <div class="f13" style="line-height:1.9;color:#4F4A42">${n.body}</div>
            </div>
            <button class="btn block ghost" data-act="back">返回公告列表</button>
          </div>
        </div>`
      };
    }
    return {
      html: `
      <div class="page no-tab">
        ${navBar('公司公告', { sub: NOTICES.length + ' 条' })}
        <div class="wrap">
          ${NOTICES.map(n => `
            <div class="card tap" data-act="openNotice" data-id="${n.id}" style="cursor:pointer">
              <div class="between">
                <span class="chip orange">${n.tag}</span>
                <span class="f11 sub">${n.time}</span>
              </div>
              <div class="b8 f14" style="margin-top:8px;line-height:1.45">${n.title}</div>
              <div class="f11 sub" style="margin-top:6px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${n.body}</div>
              <div class="f11 sub" style="margin-top:8px">${n.from} · 阅读 128</div>
            </div>`).join('')}
        </div>
      </div>`
    };
  }
};

ACT.openNotice = function (el) { App.go('/notice/' + el.dataset.id); };

/* ============================================================ IT 报修 */
PAGES.it = {
  view() {
    const s = Store.s;
    return {
      html: `
      <div class="page no-tab">
        ${navBar('IT 报修', { sub: '工作日 9:00-19:00' })}
        <div class="wrap">
          <div class="card">
            <div class="card-h"><h3>提交报修</h3><span class="more">平均响应 12 分钟</span></div>
            <div class="field"><label>设备类型</label>
              <select id="it-type"><option>笔记本电脑</option><option>显示器</option><option>网络 / WiFi</option><option>账号权限</option><option>打印机</option><option>其他</option></select>
            </div>
            <div class="field"><label>问题描述</label><textarea id="it-desc" placeholder="例如：连不上 5G 办公 WiFi，提示认证失败"></textarea></div>
            <button class="btn block blue" data-act="submitIT">提交工单</button>
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px">我的工单</div>
          ${s.itTickets.length ? s.itTickets.map(t => `
            <div class="card">
              <div class="between"><b class="f13">${t.type}</b><span class="chip ${t.status === '已完成' ? 'green' : 'orange'}">${t.status}</span></div>
              <div class="f11 sub mt8">${t.desc}</div>
              <div class="f11 sub" style="margin-top:2px">工单 ${t.id} · ${t.time} · 工程师 ${t.engineer || '待分配'}</div>
            </div>`).join('') : `<div class="card center f11 sub" style="padding:22px">暂无工单，设备健康 👍</div>`}
        </div>
      </div>`
    };
  }
};

ACT.submitIT = function () {
  const type = document.getElementById('it-type').value;
  const desc = document.getElementById('it-desc').value.trim();
  if (!desc) return UI.toast('请描述一下问题');
  Store.s.itTickets.unshift({
    id: 'IT' + Math.floor(Math.random() * 9000 + 1000), type, desc,
    status: '已派单', time: U.hhmm(), engineer: '王工'
  });
  Store.save();
  UI.toast('工单已提交，IT 小哥马上来');
  App.refresh(true);
};

/* ============================================================ 访客邀请 */
PAGES.visitor = {
  view() {
    const s = Store.s;
    return {
      html: `
      <div class="page no-tab">
        ${navBar('访客邀请', { sub: 'A 座 1F 前台' })}
        <div class="wrap">
          <div class="card">
            <div class="field"><label>访客姓名</label><input id="vs-name" placeholder="请输入访客真实姓名"></div>
            <div class="field"><label>所属公司</label><input id="vs-comp" placeholder="例如：某某科技有限公司"></div>
            <div class="field-row">
              <div class="field"><label>来访时间</label><input id="vs-time" type="time" value="14:00"></div>
              <div class="field"><label>人数</label><input id="vs-num" type="number" value="1" min="1"></div>
            </div>
            <div class="field" style="margin-bottom:0"><label>来访事由</label><input id="vs-why" placeholder="例如：商务洽谈 / 面试"></div>
          </div>
          <button class="btn block" data-act="makePass">生成访客通行码</button>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:16px">邀请记录</div>
          <div class="card" style="padding:4px 14px">
            ${s.visitors.length ? s.visitors.map(v => `
              <div class="row">
                <div class="thumb" style="background:#EAF4FB">🎫</div>
                <div class="grow"><div class="t f13">${v.name} · ${v.comp}</div><div class="s">${v.time} 到访 · ${v.why || '未填写'} · 码 ${v.code}</div></div>
                <span class="chip green">有效</span>
              </div>`).join('') : `<div class="empty" style="padding:22px 0">${Mascot.empty()}<div>还没有邀请记录</div></div>`}
          </div>
        </div>
      </div>`
    };
  }
};

ACT.makePass = function () {
  const name = document.getElementById('vs-name').value.trim();
  const comp = document.getElementById('vs-comp').value.trim() || '外部访客';
  const time = document.getElementById('vs-time').value || '14:00';
  const why = document.getElementById('vs-why').value.trim();
  const num = document.getElementById('vs-num').value || 1;
  if (!name) return UI.toast('请填写访客姓名');

  const code = 'V' + Math.floor(Math.random() * 9000 + 1000);
  Store.s.visitors.unshift({ name, comp, time, why, code, num });
  Store.save();

  UI.sheet(`
    <h3>访客通行码</h3>
    <p class="desc">${name} · ${comp} · ${num} 人</p>
    <div class="qr"><canvas id="qr-canvas" width="220" height="220" style="width:160px;height:160px"></canvas></div>
    <div class="center b8 f13">通行码 ${code}</div>
    <div class="center f11 sub" style="margin-top:6px">有效期 ${time} - 20:00 · A 座 1F 闸机扫码进入</div>
    <button class="btn block mt12" onclick="UI.closeSheet();UI.toast('已发送给访客')">发送给访客</button>
  `, () => {
    const cv = document.getElementById('qr-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const N = 25, cell = 220 / N;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 220, 220);
    let seed = code.split('').reduce((a, c) => a + c.charCodeAt(0), 7);
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    ctx.fillStyle = '#2E2A26';
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const corner = (x < 7 && y < 7) || (x > N - 8 && y < 7) || (x < 7 && y > N - 8);
        if (corner) continue;
        if (rnd() > 0.52) ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
    // 三个定位角
    const eye = (x, y) => {
      ctx.fillStyle = '#2E2A26'; ctx.fillRect(x * cell, y * cell, 7 * cell, 7 * cell);
      ctx.fillStyle = '#fff'; ctx.fillRect((x + 1) * cell, (y + 1) * cell, 5 * cell, 5 * cell);
      ctx.fillStyle = '#2E2A26'; ctx.fillRect((x + 2) * cell, (y + 2) * cell, 3 * cell, 3 * cell);
    };
    eye(0, 0); eye(N - 7, 0); eye(0, N - 7);
  });
};

/* ============================================================ 请假 */
PAGES.leave = {
  view() {
    const s = Store.s;
    return {
      html: `
      <div class="page">
        ${pageHead('假期小助手', '年假 / 调休 / 病假 · 实时余额', 'leave')}
        <div class="wrap" style="margin-top:-12px">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">
            ${s.leave.balances.map(b => `
              <div class="card" style="text-align:center;padding:14px 6px;margin:0">
                <div class="b9" style="font-size:24px;color:${b.color}">${b.v}<span style="font-size:11px">${b.unit}</span></div>
                <div class="f11 sub" style="margin-top:2px">${b.k}余额</div>
              </div>`).join('')}
          </div>

          <button class="btn block mt12" data-act="newLeave">＋ 发起请假申请</button>

          <div class="card mt12" style="background:#F7F4EC">
            <div class="f11 b8" style="color:#8A7A56">今年还有这些假期</div>
            <div class="flex f11 sub mt8" style="gap:14px;flex-wrap:wrap">
              <span>🎉 元旦 3 天</span><span>🧧 春节 9 天</span><span>🌿 清明 3 天</span><span>🚩 国庆 7 天</span>
            </div>
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">我的申请</div>
          ${s.leave.applications.length ? s.leave.applications.map(a => `
            <div class="card">
              <div class="between">
                <b class="f13">${a.type} · ${a.days} 天</b>
                <span class="chip ${a.status === '已通过' ? 'green' : a.status === '已驳回' ? 'red' : 'orange'}">${a.status}</span>
              </div>
              <div class="f11 sub mt8">${a.range} · ${a.reason}</div>
              <div class="f11 sub" style="margin-top:2px">审批人 ${a.approver} · 提交 ${a.time}</div>
              ${a.status === '待审批' ? `<div class="steps mt12">
                <div class="st done">已提交申请 · ${a.time}</div>
                <div class="st now">${a.approver} 审批中</div>
                <div class="st">HR 备案</div>
              </div>` : ''}
            </div>`).join('') : `<div class="empty">${Mascot.empty()}<div>还没有请假记录</div></div>`}
        </div>
      </div>`
    };
  }
};

ACT.newLeave = function () {
  UI.sheet(`
    <h3>发起请假</h3>
    <p class="desc">提前 1 天申请，3 天以上需二级审批</p>
    <div class="field"><label>假期类型</label>
      <select id="lv-type"><option>年假</option><option>调休</option><option>病假</option><option>事假</option><option>婚假</option></select>
    </div>
    <div class="field-row">
      <div class="field"><label>开始日期</label><input id="lv-s" type="date" value="${U.today()}"></div>
      <div class="field"><label>结束日期</label><input id="lv-e" type="date" value="${U.today()}"></div>
    </div>
    <div class="field"><label>请假事由</label><textarea id="lv-r" placeholder="简单说明一下原因"></textarea></div>
    <div class="field"><label>审批人</label><input value="张启明（研发总监）" disabled style="background:#F2EADA"></div>
    <button class="btn block" id="lv-ok">提交申请</button>
  `, (sheet) => {
    sheet.querySelector('#lv-ok').addEventListener('click', () => {
      const type = sheet.querySelector('#lv-type').value;
      const s1 = sheet.querySelector('#lv-s').value, e1 = sheet.querySelector('#lv-e').value;
      const reason = sheet.querySelector('#lv-r').value.trim();
      if (!reason) return UI.toast('请填写请假事由');
      const days = Math.max(1, Math.round((new Date(e1) - new Date(s1)) / 86400000) + 1);
      Store.s.leave.applications.unshift({
        id: 'L' + Date.now().toString().slice(-8), type, range: `${s1} ~ ${e1}`,
        days, reason, approver: '张启明', status: '待审批', time: U.hhmm()
      });
      Store.s.messages.unshift({
        id: U.id('m'), type: '审批', title: '请假申请已提交',
        body: `${type} ${days} 天（${s1} ~ ${e1}）已提交给张启明审批。`,
        time: U.hhmm(), icon: '📝', unread: true
      });
      Store.save();
      UI.closeSheet();
      setTimeout(() => { UI.toast('已提交，等待张启明审批'); App.refresh(true); }, 200);
    });
  });
};

/* ============================================================ 福利中心 */
let _benefitTab = 'wheel';
let _spinning = false;
let _wheelAngle = 0;

/* 奖品库（本地缓存 + Java 端自动同步） */
function prizeList() {
  return (window.Prizes && Prizes.list && Prizes.list.length) ? Prizes.list : PRIZE_CATALOG;
}
function prizeOf(id) {
  return prizeList().find(p => p.id === id) || PRIZE_CATALOG.find(p => p.id === id) || null;
}
function prizeStock(p) {
  const won = (Store.s.lottery.won || {})[p.id] || 0;
  return Math.max(0, (p.stock || 0) - won);
}
function chanceText(p) {
  if (!p.chance) return '积分兑换';
  const v = p.chance * 100;
  return v >= 0.1 ? v.toFixed(1) + '%' : v.toFixed(2) + '%';
}

/* 各款奖品的真机配色：机身三段渐变 + 屏幕主色，避免所有数码长得一模一样 */
const PRIZE_SKIN = {
  ip18p: { body: ['#4B5159', '#22262B', '#3F454D'], hue: '#7D8794' },   // 深空黑
  mate90p: { body: ['#8C7241', '#3B2F1D', '#715B35'], hue: '#C9A25C' }, // 曜金黑
  mi18p: { body: ['#F2DCE1', '#C79EA9', '#EAD0D6'], hue: '#EE9FB2' },   // 雪山粉
  ipadp: { body: ['#5B636D', '#2C3138', '#4F575F'], hue: '#9AA4B2' },   // 深空灰
  watch12: { body: ['#BCC3CB', '#6F767E', '#A9B0B8'], hue: '#F2A9BE' }, // 星光色
  airpods3: { body: ['#EDF1F4', '#BAC3CB', '#DFE6EB'], hue: '#FFFFFF' },// 白
  switch2: { body: ['#E4572E', '#AF3020', '#D94A28'], hue: '#4C9FDC' }, // 红蓝
  pocket3: { body: ['#3B434C', '#1B1F24', '#30373E'], hue: '#5AC8C0' }  // 哑光黑
};

/** 统一出口：真机图优先（透明底产品图），没有图才退回插画 */
function prizeArt(p) {
  const img = (window.PRIZE_IMG || {})[p.id];
  if (img) {
    return `<img class="pa-img" src="${img}" alt="${U.escape(p.name)}" loading="lazy" draggable="false">`;
  }
  const k = PRIZE_SKIN[p.id] || {};
  return RobotCG.device(p.kind, { body: k.body, hue: k.hue });
}

function rankData() {
  const s = Store.s;
  const wins = s.lottery.records.filter(r => r.prizeId).length;
  const myScore = s.lottery.weekScore || 0;
  const list = LOTTERY_RANK.map(x => Object.assign({}, x));
  list.push({
    name: s.user.name, dept: s.user.dept, score: myScore, wins,
    best: (s.lottery.records.find(r => r.prizeId) || {}).name || '—',
    avatar: '😊', me: true
  });
  list.sort((a, b) => b.score - a.score);
  return { list, myIdx: list.findIndex(x => x.me), total: CFG.employees };
}

PAGES.benefits = {
  tab: 'me',
  view(sub) {
    const tab = sub === 'rank' ? 'rank' : sub === 'prizes' ? 'prizes' : (_benefitTab || 'wheel');
    _benefitTab = tab;
    const s = Store.s;

    const tabs = `
      <div class="seg-tabs">
        <button class="${tab === 'wheel' ? 'on' : ''}" data-act="benefitTab" data-v="wheel">抽奖</button>
        <button class="${tab === 'rank' ? 'on' : ''}" data-act="benefitTab" data-v="rank">欧气榜</button>
        <button class="${tab === 'prizes' ? 'on' : ''}" data-act="benefitTab" data-v="prizes">奖品库</button>
      </div>`;

    return {
      html: `
      <div class="page">
        ${pageHead('积分福利', `数码大奖 · 全公司 ${CFG.employees} 人同榜`, 'lottery')}
        <div class="wrap" style="margin-top:-12px">
          ${tabs}
          ${tab === 'wheel' ? wheelView(s) : tab === 'rank' ? rankView(s) : prizesView(s)}
        </div>
      </div>`,
      mount() {
        // 和服务端对一下"今天抽没抽过"，避免换设备重复抽
        syncLotteryState().then(changed => {
          if (changed) App.refresh(true);
        }).catch(() => { });
      }
    };
  }
};

/* 兼容旧路由 */
PAGES.lottery = PAGES.benefits;

/* 抽奖页 → 安全答题：积分的另一个来路，点一下直接过去 */
ACT.earnPoints = function () {
  App.go('/family/quiz');
};

ACT.benefitTab = function (el) {
  _benefitTab = el.dataset.v;
  App.go('/benefits' + (_benefitTab === 'wheel' ? '' : '/' + _benefitTab));
};

/* ---------------------------------------------------------------- 抽奖 */
function wheelView(s) {
  const grad = PRIZE_WHEEL.map((p, i) => `${p.color} ${i * 45}deg ${(i + 1) * 45}deg`).join(', ');
  const myScore = s.lottery.weekScore || 0;

  return `
    <div class="card" style="background:linear-gradient(150deg,#2E3742,#1B2229);color:#fff;padding:14px 16px;margin-bottom:12px">
      <div class="between">
        <div>
          <div style="font-size:10px;letter-spacing:2px;color:#8FA3B2;font-weight:800">WEEKLY LUCK</div>
          <div style="font-size:19px;font-weight:900;margin-top:2px">本周欧气值 ${myScore}</div>
          <div class="f11" style="color:#9FB2C0;margin-top:2px">本周已抽 ${s.lottery.weekDraws || 0} 次 · 周一 00:00 清零</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:26px;font-weight:900;color:#FFD453;line-height:1">${s.user.points}</div>
          <div class="f11" style="color:#9FB2C0">可用积分</div>
        </div>
      </div>
    </div>

    <div class="wheel-wrap">
      <div class="wheel-pin"></div>
      <div class="wheel ${lotteryLeft() ? '' : 'used'}" id="wheel" style="background:conic-gradient(${grad});transform:rotate(${_wheelAngle}deg)">
        ${PRIZE_WHEEL.map((p, i) => `<div class="wheel-lab" style="transform:translate(-50%,-50%) rotate(${i * 45 + 22.5}deg) translateY(-88px) rotate(-${i * 45 + 22.5}deg)">${p.label}</div>`).join('')}
      </div>
      <button class="wheel-center ${lotteryLeft() ? '' : 'used'}" data-act="spin" ${lotteryLeft() ? '' : 'disabled'}>
        ${lotteryLeft() ? '抽<br>一次' : '今日<br>已抽'}
      </button>
    </div>

    <div class="center f11 sub" style="margin-bottom:12px">
      ${lotteryLeft()
      ? '每人每天 <b style="color:#E8873A">1</b> 次机会 · 100% 有奖 · 全公司同规则'
      : `今日次数已用完 · <b style="color:#B8433A">明日 00:00</b> 重置${s.lottery.todayPrize ? ` · 今天抽到「${s.lottery.todayPrize}」` : ''}`}
    </div>

    <button class="earn-tip" data-act="earnPoints">
      <span class="et-ic">🎯</span>
      <span class="et-tx"><b>答题也能赚积分</b><em>防诈骗 / 消防各 5 题，答对一题 +10</em></span>
      <span class="et-go">去答题 ›</span>
    </button>

    <div class="card" style="background:#FFF8E8;border:1.5px dashed #F0D68E;padding:11px 13px">
      <div class="f11 b8" style="color:#8A6B2E;margin-bottom:6px">本期头奖（按官方在售价同步）</div>
      <div class="headline-prizes">
        ${['ip18p', 'mate90p', 'mi18p', 'watch12'].map(id => {
    const p = prizeOf(id);
    if (!p) return '';
    return `<div class="hp">
            <div class="prize-art">${prizeArt(p)}</div>
            <div class="nm">${p.name}</div>
          </div>`;
  }).join('')}
      </div>
    </div>

    <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">我的中奖记录</div>
    <div class="card" style="padding:4px 14px">
      ${s.lottery.records.length ? s.lottery.records.map(r => `
        <div class="row">
          <div class="thumb" style="background:${r.prizeId ? '#EAF7EF' : '#FFF4D6'}">${r.prizeId ? '🎁' : '🪙'}</div>
          <div class="grow"><div class="t f13">${r.name}</div><div class="s">${r.time} · ${r.note}</div></div>
          <span class="chip ${r.prizeId ? 'green' : ''}">${r.prizeId ? '待发放' : '已到账'}</span>
        </div>`).join('') : `<div class="empty" style="padding:22px 0">${Mascot.empty()}<div>还没有中奖记录，试试手气？</div></div>`}
    </div>
  `;
}

/* ---------------------------------------------------------------- 榜单 */
function rankView(s) {
  const { list, myIdx, total } = rankData();
  const top = list.slice(0, 10);
  const me = list[myIdx];
  const beat = Math.max(1, Math.round((1 - myIdx / total) * 100));

  return `
    <div class="my-rank" style="margin-bottom:12px">
      <div class="between" style="position:relative;z-index:2">
        <div>
          <div style="font-size:10px;letter-spacing:2px;color:#9FB2C0;font-weight:800">MY RANK · 本周</div>
          <div class="rk" style="margin-top:4px">${myIdx + 1}<small>/ ${total}</small></div>
          <div class="f11" style="color:#C9D3DC;margin-top:4px">${me.dept} · 欧气值 ${me.score} · 已中 ${me.wins} 次</div>
        </div>
        <div style="text-align:right">
          <div style="font-size:11px;color:#9FB2C0">超过</div>
          <div style="font-size:22px;font-weight:900;color:#FFD453;line-height:1.1">${beat}%</div>
          <div style="font-size:10px;color:#9FB2C0">的同事</div>
        </div>
      </div>
    </div>

    <div class="section-title" style="padding-left:4px;padding-right:4px">本周欧气榜 TOP 10</div>
    <div class="rank-list">
      ${top.map((r, i) => `
        <div class="rank-row ${r.me ? 'me' : ''}">
          <div class="no ${i < 3 ? 'm' + (i + 1) : ''}">${i === 0 ? '👑' : i + 1}</div>
          <div class="av">${r.avatar || '🙂'}</div>
          <div>
            <div class="nm">${r.me ? r.name + '（我）' : r.name}</div>
            <div class="dp">${r.dept} · 最佳 ${r.best}</div>
          </div>
          <div class="sc"><b>${r.score}</b><span>欧气值</span></div>
        </div>`).join('')}
    </div>

    ${myIdx >= 10 ? `
      <div class="card mt12" style="padding:4px 14px">
        <div class="rank-row me" style="margin:0">
          <div class="no">${myIdx + 1}</div>
          <div class="av">😊</div>
          <div><div class="nm">${me.name}（我）</div><div class="dp">${me.dept} · 最佳 ${me.best}</div></div>
          <div class="sc"><b>${me.score}</b><span>欧气值</span></div>
        </div>
      </div>` : ''}

    <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">部门榜</div>
    <div class="card">
      ${DEPT_RANK.map((d, i) => `
        <div class="dept-row" style="margin-bottom:${i === DEPT_RANK.length - 1 ? 0 : 12}px">
          <div class="nm">${d.dept}</div>
          <div class="bar"><i style="width:${Math.round(d.score / DEPT_RANK[0].score * 100)}%;background:linear-gradient(90deg,${d.color},${d.color}aa)"></i></div>
          <div class="sc">${(d.score / 1000).toFixed(1)}k</div>
        </div>`).join('')}
      <div class="f11 sub" style="margin-top:10px">部门欧气值 = 成员中奖积分总和 ÷ 部门人数，人少的部门也有机会冲榜。</div>
    </div>

    <div class="card" style="background:#F7F4EC;margin-top:12px">
      <div class="f11 b8" style="color:#8A7A56;margin-bottom:6px">抽奖规则</div>
      <div class="f11 sub" style="line-height:1.7">
        1. <b>每人每天 1 次</b>，次日 00:00 恢复；全公司（含管理员）同一规则，不可用积分额外购买次数。<br>
        2. 次数由服务端按"工号 + 日期"记账，换设备、清缓存都不能重复抽。<br>
        3. 欧气值来自抽奖结果：积分按面值计，实物按官方售价折算（1 元 ≈ 0.05 欧气值）。<br>
        4. 每周一 00:00 清零，周榜前三名额外获得 500 / 300 / 100 积分。<br>
        5. 实物大奖中奖后由行政人事部统一采购发放，榜单仅作氛围激励。
      </div>
    </div>
  `;
}

/* -------------------------------------------------------------- 奖品库 */
function prizesView(s) {
  const meta = (window.Prizes && Prizes.meta) || { updatedAt: '2026-11-13', version: '2026 Q4', source: 'builtin' };
  return `
    <div class="sync-bar" style="margin-bottom:12px">
      <span style="font-size:16px">🔄</span>
      <div style="flex:1">
        奖品库 ${meta.version} · 更新于 ${meta.updatedAt}<br>
        已对齐官方在售价，后续新品发布会自动同步（Java 端每 24 小时拉取一次）
      </div>
      <button class="btn sm ghost" data-act="syncPrizes" style="flex:0 0 auto">检查更新</button>
    </div>

    <div class="prize-grid">
      ${prizeList().map(p => {
    const stock = prizeStock(p);
    return `
        <div class="prize-card">
          <span class="tier">${p.tier || 'A'} 级</span>
          <span class="stock">${stock > 0 ? '剩 ' + stock : '已抽完'}</span>
          <div class="prize-art">${prizeArt(p)}</div>
          <div class="nm">${p.name}</div>
          <div class="sp">${p.spec}</div>
          <div class="pr"><b>¥${p.price.toLocaleString()}</b><span>官方参考价</span></div>
          <div class="ch"><span>中奖率 ${chanceText(p)}</span><span>${p.tag || ''}</span></div>
        </div>`;
  }).join('')}
    </div>

    <div class="card" style="background:#F7F4EC;margin-top:12px">
      <div class="f11 b8" style="color:#8A7A56;margin-bottom:6px">奖品说明</div>
      <div class="f11 sub" style="line-height:1.7">
        · 奖品按"当前已发布并在售"的数码产品维护，价格取官方起售价。<br>
        · 中奖后 3 个工作日内由行政统一采购，凭工牌到 A 座 1F 前台领取。<br>
        · 库存为 0 的奖品自动下架，替换为等值积分（100 积分）。
      </div>
    </div>
  `;
}

/* ---------------------------------------------------------------- 抽奖动作 */

/** 今天还剩几次：每人每天 1 次，跨天自动恢复（全公司同一规则） */
function lotteryLeft() {
  const l = Store.s.lottery;
  if (l.lastDate !== U.today()) return 1;
  return (l.freeLeft || 0) > 0 ? 1 : 0;
}

/** 与服务端对齐：服务端说抽过就是抽过（换设备/清缓存也绕不过） */
async function syncLotteryState() {
  const o = await Net.get('/lottery/state');
  if (!o || !o.ok) return;
  const l = Store.s.lottery;
  const before = l.lastDate + '|' + l.freeLeft;
  if (o.drawn) {
    l.lastDate = U.today();
    l.freeLeft = 0;
    l.todayPrize = o.prize || l.todayPrize || '';
    l.todayAt = o.at || '';
  } else if (l.lastDate === U.today()) {
    // 本地说抽过、服务端没有：以服务端为准（比如清过服务器数据）
    l.lastDate = '';
    l.freeLeft = 1;
    l.todayPrize = '';
  }
  if (before !== l.lastDate + '|' + l.freeLeft) {
    Store.save();
    return true;
  }
  return false;
}

ACT.spin = async function () {
  if (_spinning) return;
  const s = Store.s;

  // ① 本地先挡一层：今天已抽过就不让点
  if (!lotteryLeft()) {
    return UI.toast(`今日次数已用完${s.lottery.todayPrize ? '（' + s.lottery.todayPrize + '）' : ''}，明日再来`);
  }

  // ② 服务端再挡一层：防止换设备/清缓存重抽
  const st = await Net.get('/lottery/state');
  if (st && st.ok && st.drawn) {
    s.lottery.lastDate = U.today();
    s.lottery.freeLeft = 0;
    s.lottery.todayPrize = st.prize || '';
    Store.save();
    App.refresh(true);
    return UI.toast('今天已经抽过了，明天 00:00 再来');
  }

  // 加权抽奖
  const total = PRIZE_WHEEL.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * total, idx = 1;
  for (let i = 0; i < PRIZE_WHEEL.length; i++) {
    r -= PRIZE_WHEEL[i].weight;
    if (r <= 0) { idx = i; break; }
  }

  const wheel = document.getElementById('wheel');
  const base = _wheelAngle % 360;
  const target = (360 - (idx * 45 + 22.5)) % 360;
  const delta = (target - base + 360) % 360;
  _wheelAngle += 360 * 5 + delta;
  _spinning = true;

  // 先占住今天的名额，避免连点两次
  s.lottery.lastDate = U.today();
  s.lottery.freeLeft = 0;

  if (wheel) wheel.style.transform = `rotate(${_wheelAngle}deg)`;

  setTimeout(async () => {
    _spinning = false;
    const seg = PRIZE_WHEEL[idx];
    const cat = seg.prizeId ? prizeOf(seg.prizeId) : null;
    const outOfStock = cat && prizeStock(cat) <= 0;

    let name, note, score, prizeId = null;
    if (cat && !outOfStock) {
      name = cat.name;
      note = '已登记，3 个工作日内发放';
      score = cat.score;
      prizeId = cat.id;
      s.lottery.won = s.lottery.won || {};
      s.lottery.won[cat.id] = (s.lottery.won[cat.id] || 0) + 1;
    } else if (cat && outOfStock) {
      name = '100 积分（大奖已抽完）';
      note = '等值积分已到账';
      score = 60;
      s.user.points += 100;
    } else {
      name = seg.label.replace(/<br>/g, ' ');
      note = '积分已到账';
      score = seg.val;
      s.user.points += seg.val;
    }

    // 落库：服务端记录今天这一次（同一工号同一天只允许一条）
    const rec = await Net.post('/lottery/draw', { prize: name, score: String(score) });
    if (rec && rec.ok === false) {
      // 服务端判定已抽过（例如另一台设备刚抽完）——不重复发奖
      s.lottery.lastDate = U.today();
      s.lottery.freeLeft = 0;
      Store.save();
      App.refresh(true);
      return UI.toast(rec.msg || '今天已经抽过了');
    }

    s.lottery.todayPrize = name;
    s.lottery.todayAt = U.hhmm();
    s.lottery.weekScore = (s.lottery.weekScore || 0) + score;
    s.lottery.weekDraws = (s.lottery.weekDraws || 0) + 1;
    s.lottery.records.unshift({ name, time: '今天 ' + U.hhmm(), note, prizeId });
    if (s.lottery.records.length > 20) s.lottery.records.length = 20;
    Store.save();

    UI.sheet(`
      <div style="text-align:center;padding:2px 0">
        ${prizeId ? `<div style="width:110px;margin:0 auto">${prizeArt(cat)}</div>`
        : `<div style="width:96px;margin:0 auto">${Mascot.art('lottery', { mood: seg.val >= 100 ? 'wow' : 'happy' })}</div>`}
        <h3 style="margin-top:4px">${prizeId ? '恭喜中大奖！' : '恭喜获得'}</h3>
        <p class="desc">${name}</p>
        <div class="card" style="background:#fff;text-align:left">
          <div class="between f12"><span class="sub">欧气值</span><b style="color:#E8873A">+${score}</b></div>
          <div class="between f12 mt8"><span class="sub">当前积分</span><b>${s.user.points}</b></div>
          <div class="between f12 mt8"><span class="sub">本周排名</span><b>第 ${rankData().myIdx + 1} 名</b></div>
        </div>
        <div class="f11 sub" style="margin:8px 0 10px">${note}</div>
        <div class="btn-row">
          <button class="btn ghost" style="flex:1" data-act="benefitTab" data-v="rank">看榜单</button>
          <button class="btn" style="flex:1.2" onclick="UI.closeSheet();App.refresh(true)">收下啦</button>
        </div>
      </div>`);
    App.refresh(true);
  }, 4400);
};

ACT.syncPrizes = async function () {
  UI.toast('正在同步官方在售机型…');
  if (window.Prizes) await Prizes.load(true);
  setTimeout(() => {
    UI.toast('奖品库已是最新：' + ((window.Prizes && Prizes.meta.version) || '2026 Q4'));
    App.refresh(true);
  }, 700);
};

/* ============================================================ 工牌照 */
let _photo = { url: '', bg: 'linear-gradient(160deg,#9CC8E8,#6FA9D4)' };

PAGES.photo = {
  view() {
    const bgs = [
      { k: '蓝底', v: 'linear-gradient(160deg,#9CC8E8,#6FA9D4)' },
      { k: '白底', v: 'linear-gradient(160deg,#FFFFFF,#EFEFEF)' },
      { k: '红底', v: 'linear-gradient(160deg,#E4735C,#C2432C)' },
      { k: '灰底', v: 'linear-gradient(160deg,#CFD4D8,#A9B1B7)' }
    ];
    return {
      html: `
      <div class="page no-tab">
        ${navBar('闪电拍档', { sub: '工牌照即拍即用' })}
        <div class="wrap">
          <div class="viewfinder" style="background:${_photo.url ? '#2C2A26' : '#2C2A26'}">
            ${_photo.url
          ? `<img src="${_photo.url}" style="width:100%;height:100%;object-fit:cover">`
          : `<div style="width:100%;height:100%;display:grid;place-items:center">
                     <div style="text-align:center">
                       ${Mascot.silhouette()}
                       <div class="f11" style="color:#9AA6AF;margin-top:8px">请将面部置于虚线框内</div>
                     </div>
                   </div>`}
            <div class="frame"></div>
            <div class="hint">自然光 · 免冠 · 露耳 · 不佩戴夸张饰品</div>
          </div>

          <div class="btn-row mt12">
            <label class="btn ghost" style="flex:1;margin:0">
              📷 拍摄 / 选图
              <input type="file" accept="image/*" capture="user" id="ph-file" style="display:none">
            </label>
            <button class="btn" style="flex:1" data-act="phDemo">用示例形象</button>
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:16px">选择底色</div>
          <div class="flex" style="gap:10px">
            ${bgs.map(b => `
              <button class="tap" data-act="phBg" data-v="${b.v}" style="flex:1;text-align:center">
                <div style="height:46px;border-radius:12px;background:${b.v};box-shadow:${_photo.bg === b.v ? '0 0 0 3px #F0A63A' : 'inset 0 0 0 1px #fff'}"></div>
                <div class="f11 b8" style="margin-top:4px">${b.k}</div>
              </button>`).join('')}
          </div>

          <div class="card mt12" style="display:flex;gap:12px;align-items:center">
            <div style="width:74px;height:96px;border-radius:10px;background:${_photo.bg};display:grid;place-items:center;overflow:hidden;box-shadow:var(--shadow-sm)">
              ${_photo.url ? `<img src="${_photo.url}" style="width:100%;height:100%;object-fit:cover">` : `<div style="width:44px">${Mascot.art('me')}</div>`}
            </div>
            <div style="flex:1">
              <div class="b8 f13">${Store.s.user.name}</div>
              <div class="f11 sub" style="margin-top:2px">${Store.s.user.dept} · ${Store.s.user.title}</div>
              <div class="f11 sub">工号 ${Store.s.user.empNo}</div>
              <div class="f11" style="color:#4E963A;margin-top:4px">✓ 符合工牌照规范（480×640）</div>
            </div>
          </div>

          <button class="btn block mt12" data-act="savePhoto">保存到「我的证件照」</button>

          ${Store.s.photos.length ? `<div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:16px">我的证件照</div>
          <div class="flex" style="gap:10px;overflow-x:auto">
            ${Store.s.photos.map((p, i) => `<div style="flex:0 0 auto;width:70px;height:92px;border-radius:10px;background:${p.bg};overflow:hidden;box-shadow:var(--shadow-sm)">${p.url ? `<img src="${p.url}" style="width:100%;height:100%;object-fit:cover">` : `<div style="width:44px;margin:18px auto 0">${Mascot.art('me')}</div>`}</div>`).join('')}
          </div>` : ''}
        </div>
      </div>`,
      mount() {
        const f = document.getElementById('ph-file');
        if (f) {
          f.addEventListener('change', () => {
            const file = f.files && f.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              _photo.url = reader.result;
              App.refresh();
              UI.toast('拍摄成功，可以换底色了');
            };
            reader.readAsDataURL(file);
          });
        }
      }
    };
  }
};

ACT.phBg = function (el) {
  _photo.bg = el.dataset.v;
  App.refresh();
};

ACT.phDemo = function () {
  _photo.url = '';
  UI.toast('已使用示例形象（演示环境）');
  App.refresh();
};

ACT.savePhoto = function () {
  Store.s.photos.unshift({ url: _photo.url, bg: _photo.bg, time: U.today() });
  Store.save();
  UI.toast('已保存到我的证件照');
  App.refresh(true);
};
