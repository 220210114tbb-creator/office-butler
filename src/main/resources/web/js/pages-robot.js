/* =========================================================================
   具身智能服务（宇树机器人）
   —— 不是"机器人监控台"，而是"让机器人替你把事办了"
   —— 入口散落在点餐 / 快递 / 访客 / 物料等真实场景，本页是统一代办台
   ========================================================================= */

var PAGES = PAGES || {};

PAGES.robot = {
  view(sub, q) {
    if (sub === 'remote') return remoteView(q);
    return robotHome(q);
  }
};

function cgOf(robotId) {
  if (!robotId) return 'cart';
  if (robotId.indexOf('go2') === 0) return 'dog';
  if (robotId.indexOf('g1') === 0) return 'human';
  return 'cart';
}

/* ------------------------------------------------------------ 催促冷却
   机器人本来就在路上，催一下是"插队"，不是"刷新按钮" ——
   连点没有意义，还会让进度条按假数字一路蹿到 96%。所以给每张任务记一个
   urgedAt，60 秒内再点只提示、不动进度；退出页面再进来照样有效。
   ------------------------------------------------------------------------- */
const HURRY_CD = 60 * 1000;   // 冷却时长：一分钟催一次

/** 还剩多少毫秒能再催（0 = 现在就能催） */
function hurryLeft(t) {
  if (!t || !t.urgedAt) return 0;
  const left = HURRY_CD - (Date.now() - t.urgedAt);
  return left > 0 ? left : 0;
}

/** 把冷却状态画到按钮上：冷却期显示倒计时，到点自己变回「催一下」 */
function paintHurry(btn, left) {
  if (!btn) return;
  const cooling = left > 0;
  btn.classList.toggle('is-cool', cooling);
  btn.textContent = cooling ? `已催 · ${Math.ceil(left / 1000)}s` : '催一下';
}

var _hurryTimer = null;

function stopHurryTimer() {
  if (_hurryTimer) { clearInterval(_hurryTimer); _hurryTimer = null; }
}

/** 只在还有冷却的时候跑秒表：按钮不在页面上（切走了）或倒计时归零，自己停掉 */
function startHurryTimer() {
  stopHurryTimer();
  const btn = document.querySelector('[data-act="robotHurry"]');
  if (!btn) return;
  const left = hurryLeft(Store.s.tasks.find(x => x.id === btn.dataset.id));
  paintHurry(btn, left);
  if (left <= 0) return;        // 没在冷却，不用白跑一个每秒一次的定时器
  _hurryTimer = setInterval(() => {
    const b = document.querySelector('[data-act="robotHurry"]');
    if (!b) { stopHurryTimer(); return; }
    const l = hurryLeft(Store.s.tasks.find(x => x.id === b.dataset.id));
    paintHurry(b, l);
    if (l <= 0) stopHurryTimer();
  }, 1000);
}

function robotHome(q) {
  const s = Store.s;
  const live = s.tasks.find(t => t.status === '进行中') || {
    id: 'RB88201', typeName: '园区巡检', robot: 'Go2-01 小黄',
    from: 'B 座 1F 大堂', to: 'B 座 3F 走廊', progress: 62, eta: 8
  };
  const liveRobot = s.robots.find(r => live.robot.indexOf(r.name) >= 0) || s.robots[0];
  const online = s.robots.filter(r => r.status !== '充电中');
  const liveLeft = hurryLeft(live);
  const preset = q && q.service;

  return {
    html: `
    <div class="page no-tab">
      ${navBar('机器人代办', { sub: 'Unitree · 全员可用', right: `<span class="chip green">${online.length} 台在线</span>` })}
      <div class="wrap" style="padding-top:4px">

        <div class="live-card">
          <div class="live-top">
            <div class="live-robot">${RobotCG[cgOf(liveRobot.id)]()}</div>
            <div style="min-width:0;flex:1">
              <div class="live-tag"><i></i>UNITREE ${liveRobot.model.replace('Unitree ', '').toUpperCase()} · 执行中</div>
              <div class="live-title">${liveRobot.name} 正在${live.typeName}</div>
              <div class="live-sub">${live.from} → ${live.to}<br>任务号 ${live.id} · 已避开人流密集区</div>
            </div>
            <div class="live-eta">
              <b>${live.eta || 8}<span style="font-size:11px">分</span></b>
              <span>预计到达</span>
            </div>
          </div>

          <div class="live-track">
            <div class="between"><span>运输进度</span><span>${live.progress || 20}%</span></div>
            <div class="bar"><i style="width:${live.progress || 20}%"></i></div>
            <div class="route">
              <div class="node"><span class="dot"></span>${live.from}</div>
              <div class="line"></div>
              <div class="node"><span class="dot now"></span>电梯厅</div>
              <div class="line"></div>
              <div class="node"><span class="dot"></span>${live.to}</div>
            </div>
          </div>
        </div>

        <div class="btn-row" style="margin-top:12px">
          <button class="btn ghost${liveLeft > 0 ? ' is-cool' : ''}" style="flex:1" data-act="robotHurry" data-id="${live.id}">${liveLeft > 0 ? `已催 · ${Math.ceil(liveLeft / 1000)}s` : '催一下'}</button>
          <button class="btn blue" style="flex:1.3" data-act="robotTrack" data-id="${live.id}">看它现在在哪</button>
        </div>

        <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:18px">让它替你办
          <span class="more">选择后 30 秒内接单</span>
        </div>
        <div class="svc-grid">
          ${ROBOT_SERVICES.map(sv => `
            <button class="svc-card tap" data-act="robotAsk" data-service="${sv.id}">
              <div class="art">${RobotCG[sv.cg]()}</div>
              <div class="nm">${sv.icon} ${sv.name}</div>
              <div class="ds">${sv.desc}</div>
              <div class="ft"><span>约 ${sv.eta}</span><span class="go">召唤 ›</span></div>
            </button>`).join('')}
        </div>

        <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:18px">附近可召唤
          <span class="more">${CFG.building} · 实时位置</span>
        </div>
        <div class="bot-scroll">
          ${s.robots.map(r => `
            <div class="bot-mini tap" data-act="robotDetail" data-id="${r.id}">
              <div class="art">${RobotCG[cgOf(r.id)]()}</div>
              <div class="nm">${r.name}</div>
              <div class="st">${r.status} · ${r.distance ? r.distance + 'm' : '充电中'}</div>
              <div class="bat">
                <div class="bar ${r.battery < 30 ? 'blue' : 'green'}"><i style="width:${r.battery}%"></i></div>
                <span>${r.battery}%</span>
              </div>
            </div>`).join('')}
        </div>

        <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:6px">代办记录</div>
        ${s.tasks.length ? s.tasks.slice(0, 4).map(t => `
          <div class="card" style="padding:12px 14px">
            <div class="between">
              <b class="f13">${t.typeName} · ${t.robot}</b>
              <span class="chip ${t.status === '已完成' ? 'green' : 'orange'}">${t.status}</span>
            </div>
            <div class="f11 sub mt8">${t.from} → ${t.to} · ${t.time} 下单 · 预计 ${t.eta || 8} 分钟</div>
            <div class="bar mt8"><i style="width:${t.progress}%"></i></div>
          </div>`).join('') : `<div class="card center f11 sub" style="padding:22px">还没有代办记录</div>`}

        <div class="lab-link" data-act="go" data-to="/robot/remote">
          🔧 实验室模式 · 遥控台（仅机器人实验室授权人员）
        </div>
      </div>
    </div>`,
    mount() {
      startHurryTimer();
      if (preset) setTimeout(() => ACT.robotAsk({ dataset: { service: preset } }), 260);
    }
  };
}

/* ------------------------------------------------------------ 召唤流程 */
ACT.robotAsk = function (el) {
  const svc = ROBOT_SERVICES.find(x => x.id === el.dataset.service) || ROBOT_SERVICES[0];
  const candidates = Store.s.robots.filter(r =>
    r.status !== '充电中' && (ROBOT_SKILLS[r.id] || []).indexOf(svc.id) >= 0);
  const pool = candidates.length ? candidates : Store.s.robots.filter(r => r.status !== '充电中');

  UI.sheet(`
    <div style="display:flex;gap:10px;align-items:center;margin-bottom:4px">
      <div style="width:56px;height:56px;flex:0 0 auto">${RobotCG[svc.cg]()}</div>
      <div>
        <h3 style="margin:0">${svc.name}</h3>
        <p class="desc" style="margin:2px 0 0">${svc.desc}</p>
      </div>
    </div>

    <div class="field"><label>从哪儿取</label>
      <select id="ra-from">
        ${[svc.from, 'A 座 2F 食堂取餐柜', 'B1 菜鸟驿站', 'B1 行政仓库', 'A 座 1F 大堂'].filter((v, i, a) => a.indexOf(v) === i)
      .map(v => `<option ${v === svc.from ? 'selected' : ''}>${v}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>送到哪儿</label>
      <input id="ra-to" value="${svc.id === 'guide' ? 'A 座 5F 星辰会议室' : Store.s.user.seat}">
    </div>
    <div class="field"><label>谁来跑这趟</label>
      <div style="display:flex;gap:8px;overflow-x:auto;padding:2px 0">
        ${pool.map((r, i) => `
          <button class="tap" data-pick="${r.id}" style="flex:0 0 auto;width:88px;border-radius:16px;padding:8px 4px;background:${i === 0 ? '#EAF7EF' : '#fff'};box-shadow:var(--shadow-sm)">
            <div style="width:46px;height:46px;margin:0 auto">${RobotCG[cgOf(r.id)]()}</div>
            <div class="f11 b8">${r.name}</div>
            <div class="f11 sub" style="font-size:9px">${r.distance ? r.distance + 'm · ' + r.eta + ' 分' : '充电中'}</div>
          </button>`).join('')}
      </div>
    </div>
    <div class="field"><label>什么时候要</label>
      <div class="seg">
        <button class="on" data-when="立即">立即</button>
        <button data-when="30 分钟后">30 分钟后</button>
        <button data-when="预约">预约</button>
      </div>
    </div>
    <div class="field" style="margin-bottom:6px"><label>备注（选填）</label>
      <textarea id="ra-note" placeholder="例如：汤比较烫请慢一点；到 12F 后企业微信呼我"></textarea>
    </div>

    <div class="card" style="background:#F2FAF6;padding:10px 12px;margin-bottom:10px">
      <div class="f11" style="color:#4F7A5E;line-height:1.6">任务由 Java 调度算法分配最近的一台，全程可在本页看到它走到哪一步。</div>
    </div>

    <button class="btn block green" id="ra-ok">确认召唤</button>
  `, (sheet) => {
    let robotId = (pool[0] || Store.s.robots[0]).id;
    let when = '立即';
    sheet.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
      robotId = b.dataset.pick;
      sheet.querySelectorAll('[data-pick]').forEach(x => x.style.background = '#fff');
      b.style.background = '#EAF7EF';
    }));
    sheet.querySelectorAll('[data-when]').forEach(b => b.addEventListener('click', () => {
      when = b.dataset.when;
      sheet.querySelectorAll('[data-when]').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
    }));

    sheet.querySelector('#ra-ok').addEventListener('click', async () => {
      const from = sheet.querySelector('#ra-from').value;
      const to = sheet.querySelector('#ra-to').value.trim() || Store.s.user.seat;
      const note = sheet.querySelector('#ra-note').value.trim();
      const r = Store.s.robots.find(x => x.id === robotId) || Store.s.robots[0];
      const robotName = (r.id.indexOf('t1') === 0 ? 'T1-01 ' : r.id.indexOf('g1') === 0 ? 'G1-01 ' : 'Go2-01 ') + r.name;

      UI.closeSheet();
      UI.toast('正在为它规划路线…');
      const plan = await planTask(svc.id, from, to, robotName, Store.s.user.floor);

      setTimeout(() => {
        UI.sheet(`
          <div style="text-align:center">
            <div style="width:92px;margin:0 auto">${RobotCG[svc.cg]()}</div>
            <h3 style="margin-top:2px">${r.name} 已接单</h3>
            <p class="desc">${svc.name} · ${when === '立即' ? '马上出发' : when}</p>
          </div>
          <div class="stats" style="margin-bottom:10px">
            <div class="stat"><b>${plan.distance}<span style="font-size:11px">m</span></b><span>路径距离</span></div>
            <div class="stat"><b>${plan.eta}<span style="font-size:11px">分</span></b><span>预计送达</span></div>
            <div class="stat"><b>${plan.batteryCost}%</b><span>电量消耗</span></div>
          </div>
          <div class="card" style="background:#fff">
            <div class="steps">
              ${plan.steps.map((st, i) => `<div class="st ${i === 0 ? 'done' : i === 1 ? 'now' : ''}">${U.escape(st.text)}</div>`).join('')}
            </div>
          </div>
          ${note ? `<div class="f11 sub" style="margin-bottom:10px">备注：${U.escape(note)}</div>` : ''}
          <div class="btn-row">
            <button class="btn ghost" style="flex:1" onclick="UI.closeSheet()">留在此页</button>
            <button class="btn green" style="flex:1.2" id="ra-done">看实时进度</button>
          </div>
        `, (sheet2) => {
          sheet2.querySelector('#ra-done').addEventListener('click', () => {
            Store.s.tasks.unshift({
              id: plan.taskId, type: svc.id, typeName: svc.name, robot: robotName,
              from, to, status: '进行中', progress: 8, time: U.hhmm(), eta: plan.eta
            });
            Store.s.messages.unshift({
              id: U.id('m'), type: '机器人', title: r.name + ' 正在为你' + svc.name,
              body: `${from} → ${to}，预计 ${plan.eta} 分钟到达，可在「机器人代办」查看进度。`,
              time: U.hhmm(), icon: '🤖', unread: true
            });
            Store.save();
            UI.closeSheet();
            setTimeout(() => App.go('/robot', true), 180);
          });
        });
      }, 500);
    });
  });
};

/* 任务规划：优先调用 Java 端 /api/robot/plan，失败则本地兜底 */
async function planTask(type, from, to, robot, floor) {
  if (CFG.api) {
    try {
      const url = `${CFG.api}/robot/plan?type=${encodeURIComponent(type)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&robot=${encodeURIComponent(robot)}&floor=${floor}`;
      const r = await fetch(url, { cache: 'no-store' });
      if (r.ok) {
        const o = await r.json();
        if (o && o.taskId) return o;
      }
    } catch (e) { }
  }
  const dist = 80 + Math.floor(Math.random() * 90);
  const eta = Math.max(2, Math.round(dist / 90) + 2);
  return {
    taskId: 'RB' + Math.floor(Math.random() * 90000 + 10000),
    type, typeName: (ROBOT_SERVICES.find(t => t.id === type) || {}).name || '配送',
    robot, from, to, distance: dist, eta, batteryCost: 4, speed: 0.9,
    steps: [
      { text: '任务已下发至 ' + robot, at: 0 },
      { text: `路径规划：${from} → 1F 大堂 → 2 号电梯`, at: Math.round(eta * .2) },
      { text: '机器人正在乘电梯上行至 ' + floor + 'F', at: Math.round(eta * .5) },
      { text: `已抵达 ${to}，发送取件提醒`, at: Math.round(eta * .85) },
      { text: '等待取件人确认，任务完成', at: eta }
    ]
  };
}

ACT.robotDetail = function (el) {
  const r = Store.s.robots.find(x => x.id === el.dataset.id);
  if (!r) return;
  const skills = (ROBOT_SKILLS[r.id] || []).map(id => (ROBOT_SERVICES.find(s => s.id === id) || {}).name).filter(Boolean);
  UI.sheet(`
    <div style="text-align:center;margin-top:2px">
      <div style="width:104px;margin:0 auto">${RobotCG[cgOf(r.id)]()}</div>
      <h3 style="margin-top:2px">${r.name} · ${r.kind}</h3>
      <p class="desc">${r.model} · 编号 ${r.id.toUpperCase()}</p>
    </div>
    <div class="stats" style="margin-bottom:12px">
      <div class="stat"><b>${r.battery}%</b><span>电量</span></div>
      <div class="stat"><b>${r.distance || '—'}${r.distance ? 'm' : ''}</b><span>距你</span></div>
      <div class="stat"><b>${r.temp}°</b><span>机身温度</span></div>
    </div>
    <div class="card" style="background:#fff">
      <div class="row"><div class="grow f12 sub">当前状态</div><span class="chip ${r.status === '待命' ? 'green' : 'orange'}">${r.status}</span></div>
      <div class="row"><div class="grow f12 sub">所在位置</div><div class="b8 f12">${r.loc}</div></div>
      <div class="row" style="border:0"><div class="grow f12 sub">能替你办</div><div class="f11" style="text-align:right">${skills.join(' / ') || '巡检'}</div></div>
    </div>
    <div class="btn-row">
      <button class="btn ghost" style="flex:1" data-act="robotRemote">遥控（实验室）</button>
      <button class="btn green" style="flex:1.2" data-act="robotCall" data-id="${r.id}">叫它过来</button>
    </div>
  `);
};

ACT.robotRemote = function () {
  UI.closeSheet();
  setTimeout(() => App.go('/robot/remote'), 200);
};

ACT.robotCall = function (el) {
  const r = Store.s.robots.find(x => x.id === el.dataset.id);
  UI.closeSheet();
  setTimeout(() => {
    Store.s.tasks.unshift({
      id: 'RB' + Math.floor(Math.random() * 90000 + 10000), type: 'doc', typeName: '前往工位',
      robot: r.name, from: r.loc, to: Store.s.user.seat, status: '进行中', progress: 15, time: U.hhmm(), eta: 4
    });
    Store.save();
    UI.toast(r.name + ' 已接单，正在赶来（约 4 分钟）');
    App.refresh(true);
  }, 240);
};

ACT.robotHurry = function (el) {
  const t = Store.s.tasks.find(x => x.id === el.dataset.id);
  if (!t) return;

  // 冷却期内再点：只说明情况，不推进度，也不刷新页面（刷新会打断用户手上别的事）
  const left = hurryLeft(t);
  if (left > 0) {
    UI.toast('你已经催过了，过一会儿再试试看');
    paintHurry(el, left);
    return;
  }

  t.urgedAt = Date.now();
  t.urgeCount = (t.urgeCount || 0) + 1;
  t.progress = Math.min(96, (t.progress || 20) + 8);
  Store.save();
  UI.toast('已催促，机器人正在加速（优先级 +1）');
  App.refresh(true);
};

ACT.robotTrack = function (el) {
  const t = Store.s.tasks.find(x => x.id === el.dataset.id);
  if (!t) return;
  UI.sheet(`
    <h3>它现在在这儿</h3>
    <p class="desc">${t.robot} · ${t.typeName}</p>
    <div class="map">
      <canvas id="mini-map" style="height:150px"></canvas>
    </div>
    <div class="card" style="background:#fff;margin-top:12px">
      <div class="between f12"><span class="sub">当前位置</span><b>${t.progress > 80 ? t.to : t.progress > 40 ? '2 号电梯厅' : t.from}</b></div>
      <div class="between f12 mt8"><span class="sub">剩余</span><b>${Math.max(1, Math.round((t.eta || 8) * (100 - t.progress) / 100))} 分钟</b></div>
      <div class="between f12 mt8"><span class="sub">电量</span><b>${Store.s.robots[0].battery}%</b></div>
    </div>
    <button class="btn block mt12" onclick="UI.closeSheet()">知道了</button>
  `);
};

/* -------------------------------------------------------------- 遥控台 */
function remoteView(q) {
  return {
    tab: false,
    html: `
    <div class="page no-tab">
      ${navBar('遥控台', { sub: '实验室模式 · 低延迟直连', right: `<span class="chip green">● 已连接</span>` })}
      <div class="wrap">
        <div class="card" style="display:flex;gap:10px;align-items:center;padding:10px 12px">
          <div style="width:58px;height:58px;flex:0 0 auto">${RobotCG.human()}</div>
          <div style="flex:1">
            <div class="b8 f13">G1-01 阿铁 <span class="chip green" style="margin-left:2px">站立</span></div>
            <div class="f11 sub" style="margin-top:2px">电量 64% · 关节温度正常 · A 座 1F 大堂</div>
          </div>
        </div>

        <div class="map" style="background:#22282E;margin-top:12px">
          <canvas id="cam-canvas" style="height:200px"></canvas>
          <div style="position:absolute;left:10px;top:8px;font-size:10px;color:#8DE6B0;font-weight:800;letter-spacing:1px">● REC · G1-01 阿铁</div>
          <div style="position:absolute;right:10px;top:8px;font-size:10px;color:#9FE0FF;font-weight:700">1080P 30fps</div>
          <div style="position:absolute;left:10px;bottom:8px;font-size:10px;color:#B9C6CF">机体温度 41° · 电量 64% · 位置 A 座 1F</div>
        </div>

        <div class="card tight mt12" style="display:flex;gap:8px;text-align:center">
          <div style="flex:1"><div class="f11 sub">线速度</div><div class="b8 f13" id="rm-v">0.0 m/s</div></div>
          <div style="flex:1;border-left:1px solid var(--line);border-right:1px solid var(--line)"><div class="f11 sub">角速度</div><div class="b8 f13" id="rm-w">0.0 rad/s</div></div>
          <div style="flex:1"><div class="f11 sub">姿态</div><div class="b8 f13">站立</div></div>
        </div>

        <div class="joypad mt12">
          <button class="key up" data-act="joy" data-dir="前进">${Icon.up}</button>
          <button class="key down" data-act="joy" data-dir="后退">${Icon.up}</button>
          <button class="key left" data-act="joy" data-dir="左转">${Icon.up}</button>
          <button class="key right" data-act="joy" data-dir="右转">${Icon.up}</button>
          <button class="stop" data-act="estop">急停</button>
        </div>

        <div class="card mt12">
          <div class="between f12"><span class="sub">速度上限</span><b id="rm-sp">0.6 m/s</b></div>
          <input type="range" min="1" max="15" value="6" id="rm-range" style="width:100%;margin-top:10px;accent-color:#F0A63A">
        </div>

        <div class="btn-row">
          <button class="btn ghost" style="flex:1" data-act="quickPatrol">一键巡检</button>
          <button class="btn ghost" style="flex:1" data-act="quickCharge">回充电桩</button>
        </div>

        <div class="card mt12" style="background:#FFF9E6">
          <div class="f11" style="color:#8A6B2E;line-height:1.6">
            ⚠️ 安全提示：遥控仅限实验室与授权人员使用，公共区域请切换到自动模式；急停后需到机身手动复位。
          </div>
        </div>
      </div>
    </div>`,
    mount() {
      const cv = document.getElementById('cam-canvas');
      if (cv) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cv.width = cv.clientWidth * dpr;
        cv.height = 200 * dpr;
        const ctx = cv.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const W = cv.clientWidth, H = 200;
        let a = 0;
        function draw() {
          ctx.fillStyle = '#1E2429';
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = 'rgba(120,190,230,.18)';
          ctx.lineWidth = 1;
          for (let i = 0; i < 8; i++) {
            const y = H * 0.42 + i * i * 2.4;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
          }
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(W / 2 + i * 26, H * 0.42);
            ctx.lineTo(W / 2 + i * 130, H);
            ctx.stroke();
          }
          const g = ctx.createRadialGradient(W / 2, H * 0.2, 8, W / 2, H * 0.2, W * 0.6);
          g.addColorStop(0, 'rgba(255,240,190,.28)');
          g.addColorStop(1, 'rgba(255,240,190,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
          a = (a + 1) % H;
          ctx.fillStyle = 'rgba(140,230,180,.10)';
          ctx.fillRect(0, a, W, 2);
          window._raf = requestAnimationFrame(draw);
        }
        draw();
      }
    }
  };
}

ACT.joy = function (el) {
  const dir = el.dataset.dir;
  const v = document.getElementById('rm-v');
  const w = document.getElementById('rm-w');
  if (v) v.textContent = dir === '前进' || dir === '后退' ? '0.6 m/s' : '0.0 m/s';
  if (w) w.textContent = dir === '左转' || dir === '右转' ? '0.4 rad/s' : '0.0 rad/s';
  UI.toast('指令已发送：' + dir);
  setTimeout(() => {
    if (v) v.textContent = '0.0 m/s';
    if (w) w.textContent = '0.0 rad/s';
  }, 900);
};

ACT.estop = function () {
  UI.confirm('确认触发急停？', '机器人将立即停止所有运动，需到机身手动复位。', '立即急停', () => {
    UI.toast('⚠️ 急停已触发，机器人已停止');
    document.querySelectorAll('.joypad .key').forEach(k => k.style.opacity = '.4');
  });
};

ACT.quickPatrol = function () {
  UI.toast('已切换自动巡检模式，正在返回巡检路线');
};

ACT.quickCharge = function () {
  UI.toast('已规划回充路径，前往 B1 充电桩');
};
