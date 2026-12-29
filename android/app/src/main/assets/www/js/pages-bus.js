/* =========================================================================
   通勤班车 · 线路总览 + 实时线路图
   —— 信息组织参考地铁：一条线、一串站、车上有个点、每站有到站时刻
   —— 服务时段内正常发车；加班时段引导到企业滴滴（pages-taxi.js）
   —— 实时靠 BusLive 每秒重算，DOM 只改数值节点，不整页重绘
   ========================================================================= */

/* 详情页当前选中的班次（跨 refresh 保留） */
let _busSel = { id: '', dir: '', stamp: '' };

PAGES.bus = {
  tab: 'services',

  view(sub, q) {
    const html = sub === 'line' ? busLineView(q) : busBoardView();
    return { html: html, mount: busMount };
  }
};

/* ------------------------------------------------------------ 挂载与心跳 */

function busMount() {
  /* 首帧直接把车放到位：.9s 的 top 过渡是给"以后每秒挪一点"用的，
     刚从顶部滑下来会像动画出错 */
  const bus = document.getElementById('bl-bus');
  if (bus) bus.style.transition = 'none';
  busTick();
  if (bus) requestAnimationFrame(function () { bus.style.transition = ''; });
  UI.every(busTick, 1000);
}

function busTick() {
  if (!document.querySelector('[data-bus]')) return;
  const now = Ops.now();

  const clk = document.querySelector('[data-live="clock"]');
  if (clk) clk.textContent = BusLive.hhmm(BusLive.min(now));

  busTickMine(now);
  busTickMap(now);
}

/* 总览：我的通勤倒计时 */
function busTickMine(now) {
  const card = document.querySelector('[data-mine-line]');
  if (!card) return;
  const line = BusLive.line(card.dataset.mineLine);
  if (!line) return;
  const dir = card.dataset.mineDir;
  const si = +card.dataset.mineStop;
  const nx = BusLive.nextAt(line, dir, si, now);

  const sec = card.querySelector('[data-live="mine-sec"]');
  const cap = card.querySelector('[data-live="mine-cap"]');
  const plate = card.querySelector('[data-live="mine-plate"]');
  const stamp = card.querySelector('[data-live="mine-stamp"]');
  const miss = card.querySelector('[data-live="mine-miss"]');

  const big = busMineBig(nx, nx ? nx.stop : null);
  if (sec) sec.textContent = big.big;
  if (cap) cap.textContent = big.cap;
  if (!nx || !nx.cur) {
    if (miss) miss.textContent = '收班后可用企业滴滴 · 加班档可报销';
    return;
  }
  if (plate) plate.textContent = nx.cur.code;
  if (stamp) stamp.textContent = nx.cur.stamp + ' 发车';
  if (miss) {
    miss.textContent = nx.next
      ? `错过这班 · 下一班 ${nx.next.stamp} 发车，${BusLive.hhmm(nx.next.at)} 到 ${nx.stop.name}（再等 ${Math.round(nx.next.at - nx.cur.at)} 分）`
      : '这是今天最后一班 · 收班后可叫企业滴滴';
  }
}

/* 详情：车辆位置 + 每站到站倒计时 */
function busTickMap(now) {
  const map = document.getElementById('bl-map');
  if (!map) return;
  const line = BusLive.line(map.dataset.line);
  if (!line) return;
  const runs = BusLive.runs(line, map.dataset.dir, now);
  const sel = runs.find(r => r.stamp === map.dataset.stamp);
  if (!sel) return;

  const rows = map.querySelectorAll('.bl-stop');
  const dots = map.querySelectorAll('.bl-dot');
  const bus = document.getElementById('bl-bus');
  const busT = map.querySelector('[data-live="bus-t"]');
  const el = BusLive.min(now) - sel.dep;

  let slot = 0, p = 0, nextRow = -1, running = false;
  if (sel.state === 'run') {
    const ps = BusLive.pos(sel, now);
    if (ps) {
      running = true;
      slot = ps.i;
      p = ps.p;
      nextRow = ps.i + 1;
      if (busT) busT.textContent = Math.max(1, Math.ceil(ps.eta)) + '′';
    }
  }

  /* 站点：已过 / 未到 / 下一站 */
  for (let i = 0; i < rows.length; i++) {
    const s = sel.seq[i];
    if (!s) continue;
    const over = sel.state !== 'wait' && el >= s.off;
    rows[i].classList.toggle('is-done', over);
    rows[i].classList.toggle('is-next', i === nextRow);
    const sub = rows[i].querySelector('[data-eta-sub]');
    if (!sub) continue;
    if (sel.state === 'wait') sub.textContent = '待发';
    else if (!over) {
      const left = s.off - el;
      sub.textContent = left <= 0.6 ? '即将到站' : '还有 ' + BusLive.span(left);
    } else {
      sub.textContent = (i === 0 && sel.state === 'run') ? '已发车' : '已过';
    }
  }

  busPlace('bl-bus-ghost', map, dots, now);
  if (!bus) return;
  if (!running) {
    bus.style.display = sel.state === 'wait' ? '' : 'none';
    if (sel.state === 'wait') {
      const inner = document.getElementById('bl-map-inner');
      if (inner && dots[0]) {
        bus.style.top = (dots[0].getBoundingClientRect().top
          + dots[0].getBoundingClientRect().height / 2
          - inner.getBoundingClientRect().top) + 'px';
      }
      if (busT) busT.textContent = '待发';
    }
    return;
  }

  const inner = document.getElementById('bl-map-inner');
  const a = dots[slot], b = dots[slot + 1];
  if (!inner || !a || !b) { bus.style.display = 'none'; return; }
  const ir = inner.getBoundingClientRect();
  const y1 = a.getBoundingClientRect().top + a.getBoundingClientRect().height / 2 - ir.top;
  const y2 = b.getBoundingClientRect().top + b.getBoundingClientRect().height / 2 - ir.top;
  bus.style.display = '';
  bus.style.top = (y1 + (y2 - y1) * p) + 'px';
}

/* 把一辆车摆到「第 slot 站 → 第 slot+1 站」之间的 p 处 */
function busPlace(id, map, dots, now) {
  const node = document.getElementById(id);
  if (!node) return;
  const stamp = id === 'bl-bus-ghost' ? map.dataset.ghost : map.dataset.stamp;
  const line = BusLive.line(map.dataset.line);
  if (!stamp || !line) { node.style.display = 'none'; return; }
  const run = BusLive.runs(line, map.dataset.dir, now).find(r => r.stamp === stamp);
  const ps = run && run.state === 'run' ? BusLive.pos(run, now) : null;
  if (!ps) { node.style.display = 'none'; return; }
  const inner = document.getElementById('bl-map-inner');
  const a = dots[ps.i], b = dots[ps.i + 1];
  if (!inner || !a || !b) { node.style.display = 'none'; return; }
  const ir = inner.getBoundingClientRect();
  const y1 = a.getBoundingClientRect().top + a.getBoundingClientRect().height / 2 - ir.top;
  const y2 = b.getBoundingClientRect().top + b.getBoundingClientRect().height / 2 - ir.top;
  node.style.display = '';
  node.style.top = (y1 + (y2 - y1) * ps.p) + 'px';
}

/* =========================================================================
   总览
   ========================================================================= */

function busBoardView() {
  const now = Ops.now();
  const st = BusLive.state(now);
  const cfg = (Store.s && Store.s.bus) || {};
  const mine = cfg.lineId ? BusLive.line(cfg.lineId) : null;
  const dir = st.dir || BusLive.dirNow(now);

  return `
  <div class="page no-tab" data-bus="board">
    ${navBar('通勤班车', {
    sub: '实时位置 · 到站预测',
    right: `<button class="btn sm ghost" data-act="go" data-to="/taxi">打车</button>`
  })}
    <div class="wrap">
      ${busStateBar(st, now)}
      ${st.k === 'ot' ? busTaxiCard('加班时段 · 企业账户结算', '班车 19:00 后收车，加班打车可走公司账户报销，平均 3 分钟接驾。') : ''}
      ${(st.k === 'run' || st.k === 'gap' || st.k === 'before')
      ? (mine ? busMineCard(mine, cfg, dir, now) : busEmptyCard()) : ''}

      <div class="section-title" style="display:flex;align-items:center;justify-content:space-between">
        <span>全部线路</span>
        <span class="f11 sub" style="font-weight:400">${BUS_LINES.length} 条 · 每 20 分一班</span>
      </div>
      <div class="bl-list">${BUS_LINES.map(l => busLineCard(l, now)).join('')}</div>

      <div class="card bl-tips">
        <div class="f11 b8" style="color:#8A7A56">乘车须知</div>
        <div class="bl-tip-line"><i>1</i>上车刷工牌，忘带可出示 App 内员工码</div>
        <div class="bl-tip-line"><i>2</i>发车前 3 分钟停止检票，请提前到站</div>
        <div class="bl-tip-line"><i>3</i>车辆位置按班次时刻表实时推算，路况拥堵可能晚 3~5 分钟</div>
        <div class="bl-tip-line"><i>4</i>加班到 19:00 之后没有班车，直接在「企业滴滴」下单</div>
      </div>

      <div class="bl-taxi-entry" data-act="go" data-to="/taxi">
        <span class="bl-taxi-ico">🚕</span>
        <div class="grow"><b>企业滴滴</b><small>24 小时可叫 · 公司账户结算</small></div>
        <span class="f11 sub">去看看 ›</span>
      </div>
    </div>
  </div>`;
}

/* 顶部状态条：营运中 / 平峰 / 收班 */
function busStateBar(st, now) {
  return `
  <div class="bl-state t-${st.tone}">
    <span class="bl-pulse"></span>
    <div class="grow">
      <b>${st.label}</b>
      <span>${st.sub}</span>
    </div>
    <span class="bl-clock" data-live="clock">${BusLive.hhmm(BusLive.min(now))}</span>
  </div>`;
}

/* 大数字区：两小时内走倒计时，再远就直接给发车时刻，免得出现 420:00 */
function busMineBig(nx, stop) {
  if (!nx || !nx.cur) return { big: '已收班', cap: '今天这条线没有更多班次了，加班可叫企业滴滴' };
  if (nx.stay > 120) {
    return {
      big: nx.cur.stamp,
      cap: nx.running
        ? `正在开来 · 还有 ${BusLive.span(nx.stay)} 到 ${stop.name}`
        : `发车时刻 · 还有 ${BusLive.span(nx.stay)} 到 ${stop.name}`
    };
  }
  return {
    big: BusLive.clock(nx.stay),
    cap: nx.running
      ? `正在开来 · 还有 ${BusLive.span(nx.stay)} 到 ${stop.name}`
      : `还有 ${BusLive.span(nx.stay)} 到 ${stop.name} · ${nx.cur.stamp} 发车`
  };
}

/* 我的通勤：大倒计时 */
function busMineCard(line, cfg, dir, now) {
  const si = dir === 'am'
    ? (cfg.stopIdx != null ? cfg.stopIdx : 1)
    : (line.stops.length - 1);
  const nx = BusLive.nextAt(line, dir, si, now);
  const stop = nx.stop;
  const dirTxt = dir === 'am' ? '去公司' : '回家';
  const big = busMineBig(nx, stop);

  return `
  <div class="card bl-mine" data-mine-line="${line.id}" data-mine-dir="${dir}" data-mine-stop="${si}"
       style="--lc:${line.color};--lc-soft:${line.soft}">
    <div class="bl-mine-h">
      <span class="bl-badge" style="background:${line.color}">${line.no}</span>
      <div class="grow">
        <b>${line.name}</b>
        <span>${stop.name} 上车 · ${dirTxt}</span>
      </div>
      <button class="btn sm ghost" data-act="busPick">换线路</button>
    </div>

    <div class="bl-count">
      <div class="grow">
        <div class="bl-count-num" data-live="mine-sec">${big.big}</div>
        <div class="bl-count-cap" data-live="mine-cap">${big.cap}</div>
      </div>
      <div class="bl-plate">
        <b data-live="mine-plate">${nx.cur ? nx.cur.code : '--'}</b>
        <span data-live="mine-stamp">${nx.cur ? nx.cur.stamp + ' 发车' : '—'}</span>
      </div>
    </div>

    <div class="bl-miss" data-live="mine-miss">${nx.cur
      ? (nx.next
        ? `错过这班 · 下一班 ${nx.next.stamp} 发车，${BusLive.hhmm(nx.next.at)} 到 ${stop.name}（再等 ${Math.round(nx.next.at - nx.cur.at)} 分）`
        : '这是今天最后一班 · 收班后可叫企业滴滴')
      : '收班后可用企业滴滴 · 加班档可报销'}</div>

    <button class="btn block mt12" data-act="go" data-to="/bus/line?id=${line.id}&dir=${dir}">看实时线路图 ›</button>
  </div>`;
}

function busEmptyCard() {
  return `
  <div class="card bl-empty">
    <div class="bl-empty-ico">🚏</div>
    <div class="grow">
      <b>还没设置通勤线路</b>
      <span>选一条线，再选你每天上车的那一站，首页就会开始提醒你下一班</span>
    </div>
    <button class="btn sm" data-act="busPick">去选</button>
  </div>`;
}

/* 线路列表行 */
function busLineCard(l, now) {
  const amN = BusLive.live(l, 'am', now).length;
  const pmN = BusLive.live(l, 'pm', now).length;
  const n = amN + pmN;
  const total = BusLive.total(l, 'am');
  const amTxt = l.dep.am[0] + '–' + l.dep.am[l.dep.am.length - 1];
  const pmTxt = l.dep.pm[0] + '–' + l.dep.pm[l.dep.pm.length - 1];

  return `
  <div class="bl-item" data-act="go" data-to="/bus/line?id=${l.id}">
    <span class="bl-badge" style="background:${l.color}">${l.no}</span>
    <div class="grow">
      <div class="bl-item-t">
        <b>${l.name}</b>
        ${n ? `<em class="bl-runchip">${n} 班在跑</em>` : `<em class="bl-idle">停运中</em>`}
      </div>
      <div class="bl-item-s">${l.stops[0].n} → ${BUS_HUB} · ${total} 分 · ${l.km} km</div>
      <div class="bl-item-m">早 ${amTxt} · 晚 ${pmTxt} · ${l.note}</div>
    </div>
    <span class="bl-arrow">›</span>
  </div>`;
}

function busTaxiCard(title, desc) {
  return `
  <div class="bl-taxi-card" data-act="go" data-to="/taxi">
    <div class="btc-ico">🚕</div>
    <div class="grow">
      <b>${title}</b>
      <span>${desc}</span>
    </div>
    <span class="btc-go">去叫车 ›</span>
  </div>`;
}

/* =========================================================================
   线路详情
   ========================================================================= */

function busLineView(q) {
  const now = Ops.now();
  const line = BusLive.line(q.id) || BUS_LINES[0];
  const dir = q.dir === 'pm' ? 'pm' : (q.dir === 'am' ? 'am' : BusLive.dirNow(now));
  const seq = BusLive.seq(line, dir);
  const runs = BusLive.runs(line, dir, now);
  const ends = BusLive.ends(line, dir);
  const total = line.stops[line.stops.length - 1].off;
  const cfg = (Store.s && Store.s.bus) || {};

  /* 用户在这条线上的上车点（没设置时：回家方向默认公司端） */
  const myIdx = (cfg.lineId === line.id && cfg.stopIdx != null)
    ? cfg.stopIdx
    : (dir === 'am' ? -1 : line.stops.length - 1);

  /* 选中的班次：先看缓存；其次"我还能赶上的那一班"；再次在跑的 / 待发的 / 末班 */
  let sel = runs.find(r => _busSel.id === line.id && _busSel.dir === dir && r.stamp === _busSel.stamp);
  if (!sel && myIdx >= 0) {
    const catchable = BusLive.nextAt(line, dir, myIdx, now);
    if (catchable && catchable.cur) sel = runs.find(r => r.stamp === catchable.cur.stamp);
  }
  if (!sel) {
    const running = runs.filter(r => r.state === 'run');
    sel = running.length ? running[running.length - 1]
      : (runs.find(r => r.state === 'wait') || runs[runs.length - 1]);
  }
  if (!sel) return `<div class="page no-tab"><div class="empty">这条线今天没有班次</div></div>`;

  const liveN = runs.filter(r => r.state === 'run').length;
  const el = BusLive.min(now) - sel.dep;
  /* 选中的是"还没发车/已到站"的班次时，另画一辆淡色的在跑车，
     这样进线路图仍然看得到路上那份实时位置 */
  const running = runs.filter(r => r.state === 'run');
  const ghostRun = (sel.state !== 'run' && running.length) ? running[running.length - 1] : null;

  const amTxt = line.dep.am[0] + '–' + line.dep.am[line.dep.am.length - 1];
  const pmTxt = line.dep.pm[0] + '–' + line.dep.pm[line.dep.pm.length - 1];

  /* 底部"错过这班"：落在我这一站（没设置就用本次行程的终点） */
  const footIdx = myIdx >= 0 ? myIdx : (dir === 'am' ? line.stops.length - 1 : 0);
  const footStop = line.stops[footIdx];
  const footOff = BusLive.seq(line, dir).find(x => x.idx === footIdx).off;
  const nextRun = runs.filter(r => r.dep > sel.dep)[0] || null;

  /* 这班到我这一站：已过 / 还有几分钟
     上车点正好是始发站时，"18:10 到、18:10 过"会读成重复数字，改说"从 X 始发" */
  const footAt = sel.dep + footOff;
  const footPassed = BusLive.min(now) >= footAt;
  const footIsFrom = footOff === 0;
  const footLine = sel.state === 'wait'
    ? (footIsFrom
      ? `这班 <b>${sel.stamp}</b> 还没发车 · 从 ${footStop.n} 始发`
      : `这班 <b>${sel.stamp}</b> 还没发车，预计 <b>${BusLive.hhmm(footAt)}</b> 到 ${footStop.n}`)
    : footIsFrom
      ? `这班 <b>${sel.stamp}</b> 从 ${footStop.n} 始发${sel.state === 'done' ? '，已发车' : ''}`
      : footPassed
        ? `这班 <b>${sel.stamp}</b> 已于 <b>${BusLive.hhmm(footAt)}</b> 过 ${footStop.n}`
        : `这班 <b>${sel.stamp}</b> 预计 <b>${BusLive.hhmm(footAt)}</b> 到 ${footStop.n}，还有 ${BusLive.span(footAt - BusLive.min(now))}`;

  return `
  <div class="page no-tab" data-bus="line">
    ${navBar(line.name, {
    sub: `${line.no} 号线 · ${ends.from} → ${ends.to}`,
    right: `<button class="btn sm ghost" data-act="go" data-to="/taxi">打车</button>`
  })}
    <div class="wrap">
      <div class="bl-dir">
        <button class="${dir === 'am' ? 'on' : ''}" data-act="go" data-to="/bus/line?id=${line.id}&dir=am">
          去公司<i>早班 ${amTxt}</i>
        </button>
        <button class="${dir === 'pm' ? 'on' : ''}" data-act="go" data-to="/bus/line?id=${line.id}&dir=pm">
          回家<i>晚班 ${pmTxt}</i>
        </button>
      </div>

      <div class="card bl-head" style="--lc:${line.color};--lc-soft:${line.soft}">
        <div class="bl-head-top">
          <span class="bl-badge" style="background:${line.color}">${line.no}</span>
          <div class="grow">
            <b>${line.name}</b>
            <span>${line.note}</span>
          </div>
          ${liveN ? `<em class="bl-runchip">${liveN} 班在跑</em>` : `<em class="bl-idle">暂无在跑</em>`}
        </div>
        <div class="bl-route">
          <span>${ends.from}</span>
          <i></i>
          <span>${ends.to}</span>
        </div>
        <div class="bl-meta">
          <span><b>${line.stops.length}</b> 站</span>
          <span><b>${total}</b> 分</span>
          <span><b>${line.km}</b> km</span>
          <span><b>${line.gap}</b> 分一班</span>
        </div>
      </div>

      <div class="section-title" style="display:flex;align-items:center;justify-content:space-between">
        <span>今日班次</span>
        <span class="f11 sub" style="font-weight:400">点一个班次看它的实时位置</span>
      </div>
      <div class="bl-runs">
        ${runs.map(r => `
          <button class="bl-run ${r === sel ? 'on' : ''}" data-act="busRun"
                  data-id="${line.id}" data-dir="${dir}" data-stamp="${r.stamp}">
            <b>${r.stamp}</b>
            <i>${r.state === 'run' ? '路上' : r.state === 'wait' ? '待发' : '已到'}</i>
          </button>`).join('')}
      </div>

      <div class="card bl-map" id="bl-map" data-line="${line.id}" data-dir="${dir}" data-stamp="${sel.stamp}"
           data-ghost="${ghostRun ? ghostRun.stamp : ''}" style="--lc:${line.color}">
        <div class="bl-map-h">
          <b>${sel.stamp} 发车 · ${sel.code}</b>
          <span>${ghostRun ? `${ghostRun.stamp} 班在路上` : (sel.state === 'run' ? '正在运行' : sel.state === 'wait' ? '尚未发车' : '已到达终点')}</span>
        </div>
        <div class="bl-map-inner" id="bl-map-inner">
          <div class="bl-rail"></div>
          ${seq.map((s, i) => busStopRow(line, s, i, seq, sel, el, myIdx, dir)).join('')}
          ${ghostRun ? `<div class="bl-bus ghost" id="bl-bus-ghost"><span>🚌</span></div>` : ''}
          <div class="bl-bus" id="bl-bus" style="${sel.state === 'done' ? 'display:none' : ''}">
            <span>🚌</span><b data-live="bus-t">—</b>
          </div>
        </div>
      </div>

      <div class="card bl-foot">
        <div class="bl-foot-h">这班 · 下一班</div>
        <div class="bl-foot-b">${footLine}</div>
        ${nextRun
      ? `<div class="bl-foot-b">下一班 <b>${nextRun.stamp}</b> 发车，<b>${BusLive.hhmm(nextRun.dep + footOff)}</b> 到 ${footStop.n}</div>
           <div class="bl-foot-s">两班相隔 <b>${nextRun.dep - sel.dep} 分钟</b> · 发车前 3 分钟停止检票</div>`
      : `<div class="bl-foot-s">这是今天最后一班了 · 收班后建议用企业滴滴，公司账户结算可报销</div>`}
        <div class="bl-foot-btns">
          <button class="btn ghost" style="flex:1" data-act="busStops" data-line="${line.id}">设为通勤</button>
          <button class="btn" style="flex:1" data-act="go" data-to="/taxi">叫企业滴滴</button>
        </div>
      </div>

      <div class="bl-note">
        车辆位置与到站时间由「发车时刻 + 站间耗时」实时推算，路况拥堵可能晚 3~5 分钟。
      </div>
    </div>
  </div>`;
}

/* 一行站点：圆点 + 站名 + 到站时刻 + 状态 */
function busStopRow(line, s, i, seq, sel, el, myIdx, dir) {
  const last = seq.length - 1;
  const nextOff = i < last ? seq[i + 1].off : 0;
  const seg = i < last ? nextOff - s.off : 0;
  const over = sel.state !== 'wait' && el >= s.off;
  const cls = [
    i === 0 ? 'is-first' : '',
    i === last ? 'is-last' : '',
    over ? 'is-done' : '',
    myIdx === s.idx ? 'is-mine' : ''
  ].filter(Boolean).join(' ');

  const tag = i === 0 ? '<em class="bl-tag">起点</em>'
    : i === last ? '<em class="bl-tag">终点</em>' : '';
  const myTag = myIdx === s.idx ? '<em class="bl-tag mine">我的上车点</em>' : '';

  const arr = BusLive.hhmm(sel.dep + s.off);
  let sub;
  if (sel.state === 'wait') sub = '待发';
  else if (!over) {
    const left = s.off - el;
    sub = left <= 0.6 ? '即将到站' : '还有 ' + BusLive.span(left);
  } else {
    sub = (i === 0 && sel.state === 'run') ? '已发车' : '已过';
  }

  return `
  <div class="bl-stop ${cls}" data-i="${i}" data-act="busStop" data-line="${line.id}" data-idx="${s.idx}">
    <span class="bl-dot"></span>
    <div class="bl-info">
      <div class="bl-n">${s.name}${tag}${myTag}</div>
      <div class="bl-l">${s.land}${i < last ? ` · 下一站 ${seg} 分` : ''}</div>
    </div>
    <div class="bl-eta">
      <b data-eta>${arr}</b>
      <span data-eta-sub>${sub}</span>
    </div>
  </div>`;
}

/* =========================================================================
   交互
   ========================================================================= */

ACT.busRun = function (el) {
  _busSel = { id: el.dataset.id, dir: el.dataset.dir, stamp: el.dataset.stamp };
  App.refresh(true);
};

ACT.busPick = function () {
  const list = document.querySelector('.bl-list');
  if (list) {
    list.scrollIntoView({ behavior: 'smooth', block: 'center' });
    UI.toast('挑一条线，进去选上车站');
    return;
  }
  App.go('/bus', true);
};

/* 点站点：看该站两个方向的到站时刻，并设为我的上车站 */
ACT.busStop = function (el) {
  const line = BusLive.line(el.dataset.line);
  if (!line) return;
  const idx = +el.dataset.idx;
  const s = line.stops[idx];
  const total = line.stops[line.stops.length - 1].off;
  const amList = line.dep.am.map(t => BusLive.hhmm(Ops.toMin(t) + s.off));
  const pmList = line.dep.pm.map(t => BusLive.hhmm(Ops.toMin(t) + (total - s.off)));
  const mine = Store.s.bus && Store.s.bus.lineId === line.id && Store.s.bus.stopIdx === idx;

  UI.sheet(`
    <h3>${s.n}</h3>
    <p class="desc">${s.land}</p>
    <div class="bl-sheet-row"><b>早班到站</b><span>${amList.join(' · ')}</span></div>
    <div class="bl-sheet-row"><b>晚班到站</b><span>${pmList.join(' · ')}</span></div>
    <div class="bl-sheet-row"><b>站间耗时</b><span>${idx > 0 ? `距上一站 ${s.off - line.stops[idx - 1].off} 分` : '始发站'}${idx < line.stops.length - 1 ? ` · 距下一站 ${line.stops[idx + 1].off - s.off} 分` : ' · 终点站'}</span></div>
    <div class="btn-row mt12">
      <button class="btn ghost" style="flex:1" onclick="UI.closeSheet()">关闭</button>
      <button class="btn" style="flex:1" data-act="busSetStop" data-line="${line.id}" data-idx="${idx}">
        ${mine ? '取消这个上车站' : '设为我的上车站'}
      </button>
    </div>
  `);
};

/* 选上车站：列出这条线所有站，点了就存 */
ACT.busStops = function (el) {
  const line = BusLive.line(el.dataset.line);
  if (!line) return;
  UI.sheet(`
    <h3>选上车站</h3>
    <p class="desc">${line.name} · 每天上班从这一站上车，首页会按它提醒你</p>
    ${line.stops.map((s, i) => `
      <div class="bl-stop-pick" data-act="busSetStop" data-line="${line.id}" data-idx="${i}">
        <span class="bl-pick-i">${i === 0 ? '起' : (i === line.stops.length - 1 ? '终' : i + 1)}</span>
        <div class="grow">
          <b>${s.n}</b>
          <span>${s.land}</span>
        </div>
        <span class="bl-pick-go">选这站 ›</span>
      </div>`).join('')}
  `);
};

ACT.busSetStop = function (el) {
  const lineId = el.dataset.line;
  const idx = +el.dataset.idx;
  const mine = Store.s.bus && Store.s.bus.lineId === lineId && Store.s.bus.stopIdx === idx;
  Store.s.bus = mine ? {} : { lineId: lineId, stopIdx: idx };
  Store.save();
  UI.closeSheet();
  UI.toast(mine ? '已取消通勤设置' : '已设为我的上车站，首页会提醒你下一班');
  App.refresh(true);
};
