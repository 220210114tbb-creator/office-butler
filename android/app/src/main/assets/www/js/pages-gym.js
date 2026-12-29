/* =========================================================================
   办公小管家 · 健身房（多员工共享预约 + 按房型加载 3D 场景）
   —— 房间与时段的占用状态来自 Java 端 /api/gym/rooms，全公司看到的是同一份
   —— 3D 按 room.scene 加载对应房型场景，卫浴附楼作为 GYM-01 的子场景
   ========================================================================= */

let gymTab = '预约房间';
let gymFilter = 'all';        // all | free | big
let gymSort = 'rec';          // rec | free | cap
let _r3 = null;               // 当前详情页的 3D 实例
let _r3Room = null;           // 当前详情页的房间
let _r3SceneId = null;        // 当前 3D 场景（可切到 wash 子场景；离开房间即清空）
let _r3MapTimer = null;

/** 机位表 */
function gymZones() {
  if (_r3 && _r3.ZONES) return _r3.ZONES;
  return [];
}

/* ------------------------------------------------------------ 数据获取 */

/** 拉取房间状态；离线时用本地种子数据兜底（保证 APK 也能演示） */
async function gymLoad(date) {
  // Net.get 在纯离线（APK 里用 file:// 打开）时可能直接抛错，这里必须兜住，
  // 否则详情页拿不到 slots 会显示成"已约满 + 空条"。
  let o = null;
  try { o = await Net.get('/gym/rooms', { date: date || U.today() }); } catch (e) { o = null; }
  if (o && o.ok && Array.isArray(o.rooms)) {
    const rooms = o.rooms.map(r => Object.assign({}, GYM_ROOMS.find(g => g.id === r.id) || {}, r));
    Store.gymCache = rooms;
    Store.gymSlots = o.slots || [];
    return rooms;
  }
  // —— 离线兜底：本地按日期生成一份，规则与服务端一致 ——
  const slots = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
  const key = date || U.today();
  const local = Store.s.gymLocal || (Store.s.gymLocal = {});
  const rooms = GYM_ROOMS.map(r => {
    const sl = slots.map(t => {
      const mine = local[r.id + '|' + key + '|' + t];
      const h = Math.abs((r.id + key + t).split('').reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % 100;
      if (mine) return { t, state: 'taken', by: Store.s.user.name, dept: Store.s.user.dept, mine: true };
      if (h < (t >= '18:00' ? 52 : 38)) {
        const pick = LOTTERY_RANK[h % LOTTERY_RANK.length];
        return { t, state: 'taken', by: pick.name, dept: pick.dept, mine: false };
      }
      return { t, state: 'free' };
    });
    return Object.assign({}, r, {
      slots: sl,
      freeCount: sl.filter(x => x.state === 'free').length,
      mineCount: sl.filter(x => x.mine).length
    });
  });
  Store.gymCache = rooms;
  Store.gymSlots = slots;
  return rooms;
}

function gymRoomOf(id) {
  return (Store.gymCache || []).find(r => r.id === id) || GYM_ROOMS.find(r => r.id === id) || null;
}

/* ------------------------------------------------------------ 列表页 */

PAGES.gym = {
  tab: 'services',
  view(sub, q) {
    // 离开房间页就忘掉「上次看到卫浴」：从列表重新进力量间必须回到训练区，
    // 否则会出现「点力量训练间，进去却是厕所」。
    if (sub !== 'room') {
      _r3Room = null;
      _r3SceneId = null;
    }
    // 详情页：不显示底部五页签，避免压住预约按钮
    if (sub === 'room') return gymRoomView(q.id, q.scene);
    // 渲染必须是同步的：先用手上这份渲染，缺数据就后台拉一次再刷新
    if (!Store.gymCache) {
      gymLoad().then(() => App.refresh(true)).catch(() => { });
      return { html: gymSkeleton(q.id) };
    }
    return gymHomeView(Store.gymCache);
  }
};
PAGES.fitness = PAGES.gym;   // 旧入口 /fitness 继续可用

function gymSkeleton(id) {
  return `<div class="page no-tab">
    ${navBar(id ? '正在打开房间…' : '飓风健身房', { sub: '正在同步全公司预约状态' })}
    <div class="wrap">
      <div class="card" style="height:180px;display:grid;place-items:center">
        <div class="center">
          <div style="width:64px;margin:0 auto;animation:bob 1.6s ease-in-out infinite">${Mascot.empty()}</div>
          <div class="f12 sub" style="margin-top:8px">正在读取房间占用情况…</div>
        </div>
      </div>
    </div>
  </div>`;
}

/** 过滤 + 排序 */
function gymList(rooms) {
  let list = rooms.slice();
  if (gymFilter === 'free') list = list.filter(r => (r.freeCount || 0) > 0);
  if (gymFilter === 'big') list = list.filter(r => (r.cap || 0) >= 10);
  if (gymSort === 'free') list.sort((a, b) => (b.freeCount || 0) - (a.freeCount || 0));
  else if (gymSort === 'cap') list.sort((a, b) => (b.cap || 0) - (a.cap || 0));
  return list;
}

const GYM_FILTERS = [
  { id: 'all', name: '全部' },
  { id: 'free', name: '还有空' },
  { id: 'big', name: '大空间 10 人+' }
];
const GYM_SORTS = [
  { id: 'rec', name: '推荐' },
  { id: 'free', name: '空闲多' },
  { id: 'cap', name: '容量大' }
];

function gymHomeView(rooms) {
  const totalFree = rooms.reduce((a, r) => a + (r.freeCount || 0), 0);
  const busy = rooms.filter(r => (r.freeCount || 0) === 0).length;
  const list = gymList(rooms);
  const nextFree = gymNextFree(rooms);

  return {
    html: `
    <div class="page">
      ${pageHead('飓风健身房', `A 座 3F · 06:00 - 22:00 · 今日 ${totalFree} 个时段可约`, 'gym')}
      <div class="wrap" style="margin-top:-10px">
        <div class="stats">
          <div class="stat grad"><b>${Net.online || 12}</b><span>当前在线（人）</span></div>
          <div class="stat"><b>${totalFree}</b><span>可约时段</span></div>
          <div class="stat"><b>${busy}</b><span>已约满房间</span></div>
        </div>

        <div class="live-strip">
          <i class="dot"></i>
          <span>全员可见 · 房间占用实时同步</span>
          <b>${Net.ok ? '已连接公司服务器' : '离线演示模式'}</b>
        </div>

        ${nextFree ? `
        <div class="card next-free">
          <div class="between">
            <div style="min-width:0">
              <div class="f11 b8 nf-t">最近可约</div>
              <div class="f13 b8" style="margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                ${nextFree.room.name} · ${nextFree.slot.t} - ${addHour(nextFree.slot.t)}
              </div>
            </div>
            <button class="btn sm green" data-act="gymQuick" data-id="${nextFree.room.id}" data-t="${nextFree.slot.t}">一键预约</button>
          </div>
        </div>` : ''}

        <div class="seg" style="margin-top:12px">
          ${['预约房间', '团课', '我的预约'].map(t => `<button class="${t === gymTab ? 'on' : ''}" data-act="gymTab" data-v="${t}">${t}</button>`).join('')}
        </div>

        ${gymTab === '预约房间' ? `
        <div class="flex" style="gap:6px;margin-top:12px;overflow-x:auto;padding-bottom:2px">
          ${GYM_FILTERS.map(f => `<button class="chip tap" style="flex:0 0 auto;min-height:32px;padding:6px 12px;${gymFilter === f.id ? 'background:#FFF0BC;color:#6B4A0B;border-color:#F0C33E' : ''}" data-act="gymFilter" data-v="${f.id}">${f.name}</button>`).join('')}
          <span style="flex:0 0 auto;width:1px;background:#EADFC8;margin:0 3px"></span>
          ${GYM_SORTS.map(s => `<button class="chip tap" style="flex:0 0 auto;min-height:32px;padding:6px 12px;${gymSort === s.id ? 'background:#EAF3F8;color:#2E5A72;border-color:#BFDCEA' : ''}" data-act="gymSort" data-v="${s.id}">${s.name}</button>`).join('')}
        </div>

        <div style="margin-top:10px">
          ${list.length ? list.map(r => {
      const free = r.freeCount || 0;
      const takenSample = (r.slots || []).find(s => s.state === 'taken' && !s.mine);
      const firstFree = (r.slots || []).find(s => s.state === 'free');
      return `
            <div class="card gym-card tap" data-act="go" data-to="/gym/room?id=${r.id}">
              <div class="flex" style="align-items:flex-start;gap:12px">
                <div class="gym-thumb" style="--tint:${r.tint || '#F0743A'}">
                  <span>${r.cap}<small>人</small></span>
                </div>
                <div style="flex:1;min-width:0">
                  <div class="flex" style="gap:6px;align-items:center">
                    <b class="f14 b8">${r.name}</b>
                    <span class="chip" style="background:${(r.tint || '#F0743A')}22;color:${r.tint || '#F0743A'}">${r.type}</span>
                    ${r.mineCount ? '<span class="chip green">已预约</span>' : ''}
                  </div>
                  <div class="f11 sub" style="margin-top:3px">${r.floor} · ${r.area} · 容纳 ${r.cap} 人</div>
                  <div class="f11 sub" style="margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.gear}</div>
                </div>
                <span class="r3-corner">3D</span>
              </div>

              <div class="gym-slots">
                ${(r.slots || []).map(s => `
                  <span class="gs ${s.state === 'free' ? 'free' : s.mine ? 'mine' : 'taken'}" title="${s.by || ''}">
                    ${s.t.slice(0, 2)}${s.state === 'free' ? '' : `<i>${s.mine ? '我' : '满'}</i>`}
                  </span>`).join('')}
              </div>

              <div class="between" style="margin-top:10px">
                <span class="f11 ${free ? 'sub' : 'warn'}">
                  ${free ? `今日还有 <b style="color:#2E7D5B">${free}</b> 个时段可约`
        : (takenSample ? `房间已预约 · ${takenSample.by} 等已约满` : '今日已约满')}
                </span>
                ${firstFree
        ? `<button class="btn sm green" data-act="gymQuick" data-id="${r.id}" data-t="${firstFree.t}" onclick="event.stopPropagation()">约 ${firstFree.t}</button>`
        : `<span class="f11 b8" style="color:${r.tint || '#F0743A'}">3D 看房 ›</span>`}
              </div>
            </div>`;
    }).join('') : `<div class="empty">${Mascot.empty()}<div>这个筛选下没有房间</div>
        <button class="btn sm ghost mt12" data-act="gymFilter" data-v="all">看全部房间</button></div>`}
        </div>` : ''}

        ${gymTab === '团课' ? `
        <div style="margin-top:12px">
          ${Store.s.courses.map(c => {
      const full = c.taken >= c.cap;
      const booked = Store.s.myCourses.includes(c.id);
      return `<div class="card">
              <div class="flex" style="align-items:flex-start">
                <div class="course-ico">${c.icon}</div>
                <div style="flex:1;min-width:0">
                  <div class="b8 f14">${c.name} <span class="chip ${c.level === '高强度' ? 'red' : c.level === '低强度' ? 'green' : 'orange'}">${c.level}</span></div>
                  <div class="f11 sub" style="margin-top:3px">${c.time} · ${c.dur} 分钟 · ${c.room} · 教练 ${c.coach}</div>
                  <div class="flex mt8" style="gap:8px">
                    <div class="bar" style="flex:1"><i style="width:${c.taken / c.cap * 100}%"></i></div>
                    <span class="f11 sub">${c.taken}/${c.cap}</span>
                  </div>
                </div>
              </div>
              ${full && !booked ? `<div class="f11 sub" style="margin-top:8px">已满员 · 可加入候补，有人取消会通知你</div>` : ''}
              <button class="btn block sm mt12 ${booked ? 'ghost' : full ? 'ghost' : 'green'}" ${full && !booked ? 'disabled' : ''} data-act="bookCourse" data-id="${c.id}">
                ${booked ? '✓ 已预约 · 点击取消' : full ? '已满员' : '立即预约'}
              </button>
            </div>`;
    }).join('')}
        </div>` : ''}

        ${gymTab === '我的预约' ? `
        <div style="margin-top:12px">
          ${gymMyBookings(rooms)}
        </div>` : ''}
      </div>
    </div>`
  };
}

function gymNextFree(rooms) {
  let best = null;
  rooms.forEach(r => (r.slots || []).forEach(s => {
    if (s.state !== 'free') return;
    if (!best || s.t < best.slot.t) best = { room: r, slot: s };
  }));
  return best;
}

function gymMyBookings(rooms) {
  const list = [];
  rooms.forEach(r => (r.slots || []).forEach(s => {
    if (s.mine) list.push({ room: r, slot: s });
  }));
  if (!list.length) {
    return `<div class="empty">${Mascot.empty()}<div>今天还没有预约</div>
      <div class="f11" style="margin-top:6px">挑一间房，先看看 3D 布局</div>
      <button class="btn sm mt12" data-act="gymTab" data-v="预约房间">去看看房间</button></div>`;
  }
  return list.map(({ room, slot }) => `
    <div class="card">
      <div class="between">
        <b class="f13">${room.name}</b>
        <span class="chip green">${slot.t} - ${addHour(slot.t)}</span>
      </div>
      <div class="f11 sub" style="margin-top:6px">${room.floor} · ${room.area} · 容纳 ${room.cap} 人</div>
      <div class="f11 sub" style="margin-top:3px">预约码 GYM-${(room.id + slot.t).replace(/\D/g, '').slice(-6)} · 提前 10 分钟到场</div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn sm ghost" style="flex:1" data-act="gym3d" data-id="${room.id}">3D 看房</button>
        <button class="btn sm" style="flex:1;background:#F3E6E6;color:#B8433A" data-act="gymCancel" data-id="${room.id}" data-t="${slot.t}">取消预约</button>
      </div>
    </div>`).join('');
}

function addHour(t) {
  const h = parseInt(t, 10) + 2;
  return String(h).padStart(2, '0') + ':00';
}

/* ------------------------------------------------------------ 房间详情 */

let _gymRoomTried = false;     // 详情页直链进入时只自动拉一次，失败就用静态资料渲染，防止死循环

function gymRoomView(id, initialScene) {
  // 直链（分享链接 / 刷新页面）进来时缓存是空的，先拉一次再渲染，
  // 否则 r.slots 为空，页面会误显示「已约满」和一条空白时段条。
  if (!Store.gymCache && !_gymRoomTried) {
    _gymRoomTried = true;
    gymLoad().then(() => App.refresh(true)).catch(() => App.refresh(true));
    return { tab: false, html: gymSkeleton(id) };
  }
  const r = gymRoomOf(id);
  if (!r) {
    return { html: `<div class="page no-tab">${navBar('房间不存在')}<div class="empty">${Mascot.empty()}<div>换一间看看吧</div></div></div>` };
  }
  const free = r.freeCount || 0;
  // 只认两条来源：分享链接里的 ?scene=wash，或房间自己的主场景。
  // 不再「记住上次看的子场景」——那会让力量训练间重新打开时还是厕所。
  const scene = initialScene || r.scene || 'strength';
  const baseScene = r.scene || 'strength';
  const isWashRoom = scene === 'wash';
  const canSwitchScene = baseScene === 'strength';

  return {
    // tab:false —— 详情页不显示底部五页签，预约按钮不再被压住
    tab: false,
    html: `
    <div class="page no-tab">
      ${navBar(r.name, { sub: `${r.floor} · ${r.area} · 容纳 ${r.cap} 人` })}

      <div class="r3-shell" id="r3-shell">
        <div id="r3-inline" class="r3root"></div>
        <div class="r3-head">
          <b id="r3-title">${isWashRoom ? `${r.name} · 卫浴附楼` : r.name}</b>
          <span>${r.cap} 人</span>
          <span id="r3-zone-name">入口</span>
        </div>
        <div class="r3-tip" id="r3tip">拖动可环视 · 点黄色热点看设施说明 · 双击画面进入全屏</div>
        <div class="r3-badge" id="r3-badge">3D 实体建模 · ${r.area}</div>
        <button class="r3-full" data-act="gym3dFull" data-id="${r.id}">全屏</button>
        <div class="r3-map" id="r3-map"><canvas id="r3-map-cv" width="184" height="124"></canvas><span class="r3-map-tag">平面导览</span></div>
      </div>

      <div class="wrap" style="margin-top:10px">
        <div class="r3-ctrl">
          <div class="r3-views">
            <button class="on" data-act="gymView" data-v="fp">第一视角</button>
            <button data-act="gymView" data-v="wide">广角全景</button>
            <button data-act="gymView" data-v="top">俯瞰全局</button>
          </div>
          <div class="r3-move">
            <button data-act="gymMove" data-d="l" data-hold="1">←</button>
            <button data-act="gymMove" data-d="f" data-hold="1">↑</button>
            <button data-act="gymMove" data-d="b" data-hold="1">↓</button>
            <button data-act="gymMove" data-d="r" data-hold="1">→</button>
          </div>
        </div>

        <div class="r3-zones" id="r3-zones"></div>

        ${canSwitchScene ? `<div id="r3-sub">${subSceneCard(scene)}</div>` : ''}

        <div class="r3-slotbar">
          <div class="between">
            <span class="ttl">今天可约时段（${U.dateCN()}）</span>
            <span class="f11 sub" id="r3-slot-hint">${free ? `剩 ${free} 个` : '已约满'}</span>
          </div>
          <div class="slots" id="r3-slots">
            ${(r.slots || []).map(s => `
              <button class="sl ${s.state === 'free' ? 'free' : s.mine ? 'mine' : 'taken'}"
                data-act="gymSlot" data-id="${r.id}" data-t="${s.t}" data-state="${s.state}" data-mine="${s.mine ? 1 : 0}"
                title="${s.by ? s.by + ' 已约' : '可预约'}">
                ${s.t}<br><small style="font-size:9px;font-weight:700">${s.state === 'free' ? '可约' : s.mine ? '我的' : '已约'}</small>
              </button>`).join('')}
          </div>
        </div>

        <div class="card" style="margin-top:12px">
          <div class="between">
            <b class="f13">房间设施</b>
            <span class="chip" style="background:${r.tint}22;color:${r.tint}">${r.type}</span>
          </div>
          <div class="f12 sub" style="margin-top:6px;line-height:1.7">${r.gear}</div>
          <div class="flex" style="flex-wrap:wrap;gap:6px;margin-top:8px">
            ${(r.highlights || []).map(h => `<span class="chip">${h}</span>`).join('')}
          </div>
          <div class="f11 sub" style="margin-top:8px" id="r3-scene-note">
            3D 场景：${sceneLabel(scene)} · 第一视角视高 1.65m，可拖动环视 / 方向键移动
          </div>
        </div>

        <div class="section-title" style="padding-left:4px">今日时段（${U.dateCN()}）</div>
        <div class="card" style="padding:8px 12px">
          ${(r.slots || []).length === 0 ? `
            <div class="f12 sub" style="padding:14px 2px;text-align:center;line-height:1.7">
              今天暂无可约时段数据<br>
              <button class="btn sm ghost mt12" data-act="gymReload">重新同步</button>
            </div>` : (r.slots || []).map(s => {
      const state = s.state;
      return `
            <div class="slot-row ${state === 'free' ? 'free' : s.mine ? 'mine' : 'taken'}">
              <div class="sr-time">${s.t}<span>${addHour(s.t)}</span></div>
              <div class="sr-info">
                ${state === 'free'
          ? '<b class="ok">可预约</b><span>这一间这个时段还空着</span>'
          : s.mine
            ? '<b class="me">我的预约</b><span>提前 10 分钟到场即可</span>'
            : `<b class="no">房间已预约</b><span>已被 ${s.by}（${s.dept}）预约</span>`}
              </div>
              ${state === 'free'
          ? `<button class="btn sm green" data-act="gymBook" data-id="${r.id}" data-t="${s.t}">预约</button>`
          : s.mine
            ? `<button class="btn sm ghost" data-act="gymCancel" data-id="${r.id}" data-t="${s.t}">取消</button>`
            : `<button class="btn sm ghost" disabled>已约</button>`}
            </div>`;
    }).join('')}
        </div>

        <div class="f11 sub" style="text-align:center;line-height:1.7;padding:8px 0 20px">
          全员共享同一份预约表 · 你约了别人就约不了<br>
          ${!(r.slots || []).length
        ? '正在同步最新占用情况 · 点上面按钮可重试'
        : free ? `今天还剩 <b style="color:#2E7D5B">${free}</b> 个时段` : '今天已全部约满，明天 00:00 开放'}
        </div>
      </div>
    </div>`,
    mount() {
      _r3Room = r;
      _r3SceneId = scene;
      mountInline3D(r, scene);
      // 分享链接可直接带 ?scene=wash 进来；也用于回归测试切换链路
      if (initialScene && initialScene !== scene) {
        setTimeout(() => switchScene(initialScene), 320);
      }
    }
  };
}

function sceneLabel(id) {
  if (typeof Room3DScenes !== 'undefined' && Room3DScenes.LABELS[id]) return Room3DScenes.LABELS[id];
  if (id === 'wash') return '卫浴 / 更衣区';
  return '标准训练间';
}

/** 子场景切换卡：进入卫浴 / 返回训练区，跟着当前场景换文案与图标 */
function subSceneCard(sceneId) {
  if (sceneId === 'wash') {
    return `<div class="r3-sub back">
      <div class="ic">🏋️</div>
      <div class="tx">
        <b>力量训练区</b>
        <span>深蹲架 · 卧推凳 · 哑铃架 · 整面镜墙 · 免费器械指导</span>
      </div>
      <button data-act="gymScene" data-v="strength">返回训练区</button>
    </div>`;
  }
  return `<div class="r3-sub">
      <div class="ic">🚿</div>
      <div class="tx">
        <b>更衣 / 淋浴 / 卫生间</b>
        <span>独立附楼 · 干湿分离 · 男卫 6 小便池 + 6 坑位 · 女卫 12 坑位</span>
      </div>
      <button data-act="gymScene" data-v="wash">进入 3D</button>
    </div>`;
}

/* ------------------------------------------------------------ 3D 挂载 */

function mountInline3D(r, sceneId) {
  const root = document.getElementById('r3-inline');
  if (!root) return;
  if (_r3) { try { _r3.destroy(); } catch (e) { } _r3 = null; }
  // 彻底清空容器：destroy 万一没摘掉旧 canvas，就会留下上一套房间的画面，
  // 出现「切到卫浴但画面还是健身房」的假象。
  root.innerHTML = '';
  root._useWebGL = false;
  _r3SceneId = sceneId || r.scene || 'strength';

  const useWebGL = typeof Room3DWebGL !== 'undefined' && typeof THREE !== 'undefined'
    && typeof TexLib !== 'undefined' && typeof Room3DScenes !== 'undefined';

  if (useWebGL) {
    try {
      _r3 = Room3DWebGL.create(root, {
        scene: _r3SceneId,
        onHotspot: openHotspot
      });
      root._useWebGL = !!_r3;
    } catch (e) {
      console.warn('WebGL 引擎初始化失败，回退 CSS 3D', e);
      root._useWebGL = false;
    }
  }
  if (!root._useWebGL) {
    // 回退也要用当前子场景，不能永远拿房间主场景
    _r3 = Room3D.create(root, _r3SceneId);
    if (_r3) {
      try { _r3.goto('entry', false); } catch (e) { }
      const tip = document.getElementById('r3tip');
      if (tip) tip.textContent = '当前设备不支持 WebGL，已切换简易 3D 模式';
      const badge = document.getElementById('r3-badge');
      if (badge) badge.textContent = '简易模式 · 部分细节省略';
    }
  }

  renderZoneChips();
  startMiniMap();
  updateZoneName('entry');
  syncSceneChrome(_r3SceneId);

  const tip = document.getElementById('r3tip');
  if (tip) setTimeout(() => { if (tip) tip.classList.add('hide'); }, 4200);
}

/** 场景切换后，把标题 / 子场景卡 / 说明文字一次性对齐，避免各说各话 */
function syncSceneChrome(sceneId) {
  const room = _r3Room;
  if (!room) return;
  const title = document.getElementById('r3-title');
  if (title) title.textContent = sceneId === 'wash' ? `${room.name} · 卫浴附楼` : room.name;
  const sub = document.getElementById('r3-sub');
  if (sub && (room.scene || 'strength') === 'strength') sub.innerHTML = subSceneCard(sceneId);
  const note = document.getElementById('r3-scene-note');
  if (note) note.textContent = `3D 场景：${sceneLabel(sceneId)} · 第一视角视高 1.65m，可拖动环视 / 方向键移动`;
}

/** 机位胶囊：按当前场景动态渲染 */
function renderZoneChips() {
  const box = document.getElementById('r3-zones');
  if (!box) return;
  const zones = gymZones();
  if (!zones.length) { box.innerHTML = ''; return; }
  box.innerHTML = zones.map((z, i) =>
    `<button class="${i === 0 ? 'on' : ''}" data-act="gymZone" data-v="${z.id}">${z.name}</button>`
  ).join('');
}

function updateZoneName(id) {
  const el = document.getElementById('r3-zone-name');
  if (!el) return;
  const z = gymZones().find(v => v.id === id);
  el.textContent = z ? z.name : '入口';
}

/** 小地图：房间轮廓 + 机位点 + 当前朝向 */
function startMiniMap() {
  if (_r3MapTimer) { clearInterval(_r3MapTimer); _r3MapTimer = null; }
  const cv = document.getElementById('r3-map-cv');
  if (!cv || !_r3) return;
  const g = cv.getContext('2d');
  const spec = _r3.spec;
  if (!spec) return;
  const b = spec.bounds;
  const W = cv.width, H = cv.height, PAD = 10;
  const sx = (W - PAD * 2) / (b.x[1] - b.x[0]);
  const sz = (H - PAD * 2) / (b.z[1] - b.z[0]);
  const s = Math.min(sx, sz);
  const ox = PAD + ((W - PAD * 2) - (b.x[1] - b.x[0]) * s) / 2;
  const oz = PAD + ((H - PAD * 2) - (b.z[1] - b.z[0]) * s) / 2;
  const px = x => ox + (x - b.x[0]) * s;
  const pz = z => oz + (z - b.z[0]) * s;

  const draw = () => {
    if (!_r3) return;
    try {
    g.clearRect(0, 0, W, H);
    // 地面
    const rw = (b.x[1] - b.x[0]) * s, rh = (b.z[1] - b.z[0]) * s;
    g.fillStyle = 'rgba(126,168,196,.22)';
    g.fillRect(px(b.x[0]), pz(b.z[0]), rw, rh);
    g.strokeStyle = 'rgba(198,224,240,.75)';
    g.lineWidth = 2;
    g.strokeRect(px(b.x[0]), pz(b.z[0]), rw, rh);

    // 机位点
    gymZones().forEach(z => {
      g.fillStyle = 'rgba(226,240,250,.8)';
      g.beginPath();
      g.arc(px(z.pos[0]), pz(z.pos[2]), 2.4, 0, 7);
      g.fill();
    });

    // 当前位置 + 朝向扇形
    const pose = _r3.getPose();
    const cx = px(pose.x), cz = pz(pose.z);
    if (pose.view !== 'top') {
      const dir = Math.atan2(-Math.cos(pose.yaw), -Math.sin(pose.yaw));
      g.fillStyle = 'rgba(255,212,83,.45)';
      g.beginPath();
      g.moveTo(cx, cz);
      g.arc(cx, cz, 16, dir - 0.5, dir + 0.5);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#FFD453';
    g.beginPath();
    g.arc(cx, cz, 3.6, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(20,24,30,.8)';
    g.lineWidth = 1.2;
    g.stroke();
    } catch (err) {
      if (!draw._warned) { draw._warned = true; console.warn('小地图绘制失败', err); }
    }
  };
  draw();
  _r3MapTimer = setInterval(draw, 120);
  UI._timers.push(_r3MapTimer);
}

/** 热点说明卡片 */
function openHotspot(h) {
  UI.sheet(`
    <div class="hs-card">
      <h3>${h.name}</h3>
      <p>${h.desc || ''}</p>
      <div class="meta">
        <span class="chip">视高 1.65m</span>
        <span class="chip">实体建模</span>
        <span class="chip">可第一视角走进查看</span>
      </div>
      <button class="btn block mt12" data-close="1" onclick="UI.closeSheet()">知道了</button>
    </div>`);
}

/** 切换 3D 子场景（力量训练间 ⇄ 卫浴附楼） */
function switchScene(sceneId) {
  if (!_r3Room) return;
  if (!sceneId) return;
  if (sceneId === _r3SceneId && _r3) return;
  mountInline3D(_r3Room, sceneId);
  // 把当前子场景写进分享链接：页面后台重渲染时不会弹回训练区，
  // 但离开房间后链接恢复成不带 scene 的默认训练区。
  try {
    const id = _r3Room.id;
    const path = '/gym/room?id=' + id + (sceneId === 'wash' ? '&scene=wash' : '');
    history.replaceState(null, '', '#' + path);
  } catch (e) { }
  UI.toast(sceneId === 'wash' ? '已进入卫浴附楼 · 点隔间门可开合' : '已返回训练区');
}

/* ------------------------------------------------------------ 动作 */

ACT.gymTab = function (el) {
  gymTab = el.dataset.v;
  App.refresh(true);
};

ACT.gymFilter = function (el) {
  gymFilter = el.dataset.v;
  App.refresh(true);
};

ACT.gymSort = function (el) {
  gymSort = el.dataset.v;
  App.refresh(true);
};

ACT.gymZone = function (el) {
  if (!_r3) return;
  const id = el.dataset.v;
  _r3.goto(id, true);
  updateZoneName(id);
  document.querySelectorAll('.r3-zones button').forEach(b => b.classList.toggle('on', b.dataset.v === id));
};

ACT.gymScene = function (el) {
  switchScene(el.dataset.v);
};

ACT.gymView = function (el) {
  if (!_r3) return;
  const v = el.dataset.v;   // fp | wide | top
  _r3.setView(v);
  const shell = document.getElementById('r3-shell');
  if (shell) shell.classList.toggle('is-top', v === 'top');
  const tip = document.getElementById('r3tip');
  if (tip) {
    tip.classList.remove('hide');
    tip.textContent = v === 'top'
      ? '俯瞰全局 · 点区域按钮跳转，点全屏看细节'
      : v === 'wide'
        ? '广角全景 · 100° 视场，一眼看完整个空间'
        : '第一视角 · 拖动环视，方向键移动，点门可开合';
    setTimeout(() => { if (tip) tip.classList.add('hide'); }, 3200);
  }
  document.querySelectorAll('.r3-views button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
};

ACT.gymMove = function (el) {
  if (!_r3) return;
  _r3.move(el.dataset.d);
};

/** 时段快捷条：点一下选中并可直接预约 */
ACT.gymSlot = function (el) {
  const id = el.dataset.id, t = el.dataset.t, state = el.dataset.state;
  document.querySelectorAll('#r3-slots .sl').forEach(b => b.classList.toggle('on', b === el));
  if (state === 'free') {
    ACT.gymBook({ dataset: { id, t } });
  } else if (el.dataset.mine === '1') {
    ACT.gymCancel({ dataset: { id, t } });
  } else {
    UI.toast('该时段已被同事预约');
  }
};

ACT.gymQuick = function (el) {
  ACT.gymBook(el);
};

/** 详情页「重新同步」：清掉缓存重拉一次占用状态 */
ACT.gymReload = function () {
  _gymRoomTried = false;
  UI.toast('正在重新同步…');
  gymLoad().then(() => App.refresh(true)).catch(() => App.refresh(true));
};

ACT.gymBook = function (el) {
  const id = el.dataset.id, t = el.dataset.t;
  const r = gymRoomOf(id);
  if (!r) return;
  const slot = (r.slots || []).find(s => s.t === t);
  if (slot && slot.state !== 'free') {
    return UI.toast(slot.mine ? '这个时段你已经约过了' : `房间已预约 · ${slot.by} 已约`);
  }
  UI.confirm(`预约「${r.name}」${t} - ${addHour(t)}？`,
    `${r.floor} · ${r.area} · 免费对员工开放，提前 10 分钟到场`,
    '确认预约', async () => {
      const o = await Net.post('/gym/book', { room: id, slot: t, date: U.today() });
      if (o && o.ok) {
        UI.toast('预约成功，已同步给全公司');
      } else if (o && o.msg) {
        UI.toast(o.msg);
      } else {
        // 离线兜底
        const key = id + '|' + U.today() + '|' + t;
        (Store.s.gymLocal = Store.s.gymLocal || {})[key] = true;
        Store.save();
        UI.toast('已预约（离线演示）');
      }
      await gymLoad();
      App.refresh(true);
    });
};

ACT.gymCancel = function (el) {
  const id = el.dataset.id, t = el.dataset.t;
  UI.confirm('取消这次预约？', '取消后这个时段会释放给其他同事', '确认取消', async () => {
    const o = await Net.post('/gym/cancel', { room: id, slot: t, date: U.today() });
    if (o && o.ok) {
      UI.toast('已取消');
    } else {
      const key = id + '|' + U.today() + '|' + t;
      if (Store.s.gymLocal) delete Store.s.gymLocal[key];
      Store.save();
      UI.toast(o && o.msg ? o.msg : '已取消（离线演示）');
    }
    await gymLoad();
    App.refresh(true);
  });
};

/* ------------------------------------------------------------ 全屏 3D */

ACT.gym3d = function (el) {
  open3D(el.dataset.id);
};

ACT.gym3dFull = function (el) {
  open3D(el.dataset.id);
};

let _r3FullInst = null;
let _r3FullScene = null;

function open3D(roomId) {
  const r = gymRoomOf(roomId) || GYM_ROOMS.find(x => x.id === roomId);
  if (!r) return;
  let host = document.getElementById('r3-full');
  if (!host) {
    host = document.createElement('div');
    host.id = 'r3-full';
    document.body.appendChild(host);
  }
  host.className = 'r3-overlay on';
  const scene0 = _r3SceneId || r.scene || 'strength';
  _r3FullScene = scene0;
  host.innerHTML = `
    <div class="r3f-top">
      <div>
        <b>${_r3SceneId === 'wash' ? `${r.name} · 卫浴附楼` : r.name}</b>
        <span>${r.floor} · ${r.area} · ${r.cap} 人</span>
      </div>
      <div class="r3f-actions">
        ${scene0 === 'wash' ? '<button class="r3f-back" data-back="1">返回训练区</button>' : ''}
        <button data-close="1">✕</button>
      </div>
    </div>
    <div id="r3-full-root" class="r3root"></div>
    <div class="r3f-bottom">
      <div class="r3-zones" id="r3f-zones"></div>
      <div class="r3-ctrl">
        <div class="r3-views">
          <button class="on" data-view="fp">第一视角</button>
          <button data-view="wide">广角全景</button>
          <button data-view="top">俯瞰全局</button>
        </div>
        <div class="r3-move">
          <button data-move="l">←</button><button data-move="f">↑</button>
          <button data-move="b">↓</button><button data-move="r">→</button>
        </div>
      </div>
    </div>`;

  if (_r3FullInst) { try { _r3FullInst.destroy(); } catch (e) { } _r3FullInst = null; }
  const rootEl = host.querySelector('#r3-full-root');
  if (typeof Room3DWebGL !== 'undefined' && typeof THREE !== 'undefined' && typeof TexLib !== 'undefined') {
    try {
      _r3FullInst = Room3DWebGL.create(rootEl, {
        scene: scene0,
        onHotspot: openHotspot
      });
      rootEl._useWebGL = true;
    } catch (e) {
      console.warn('WebGL 引擎初始化失败，回退 CSS 3D', e);
      rootEl._useWebGL = false;
    }
  }
  if (!rootEl._useWebGL) {
    _r3FullInst = Room3D.create(rootEl, _r3FullScene);
    _r3FullInst.goto('entry', false);
  }

  const zones = (_r3FullInst && _r3FullInst.ZONES) || [];
  host.querySelector('#r3f-zones').innerHTML = zones.map((z, i) =>
    `<button class="${i === 0 ? 'on' : ''}" data-zone="${z.id}">${z.name}</button>`).join('');

  host.querySelectorAll('[data-zone]').forEach(b => b.onclick = () => {
    _r3FullInst.goto(b.dataset.zone, true);
    host.querySelectorAll('[data-zone]').forEach(x => x.classList.toggle('on', x === b));
  });
  host.querySelectorAll('[data-view]').forEach(b => b.onclick = () => {
    const v = b.dataset.view;
    _r3FullInst.setView(v);
    host.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('on', x === b));
  });
  host.querySelectorAll('[data-move]').forEach(b => b.onclick = () => _r3FullInst.move(b.dataset.move));
  const backBtn = host.querySelector('[data-back]');
  if (backBtn) backBtn.onclick = () => {
    // 全屏看卫浴时给一条明确的回头路，不再只能关掉重进
    close3D();
    App.go('/gym/room?id=' + r.id);
  };
  host.querySelector('[data-close]').onclick = close3D;
}

function close3D() {
  const host = document.getElementById('r3-full');
  if (!host) return;
  host.classList.remove('on');
  if (_r3FullInst) { try { _r3FullInst.destroy(); } catch (e) { } _r3FullInst = null; }
  setTimeout(() => { host.innerHTML = ''; }, 220);
}

/* ------------------------------------------------------------ 方向键长按连续移动 */
(function bindHoldMove() {
  let holdTimer = null;
  const stop = () => {
    if (holdTimer) { clearInterval(holdTimer); holdTimer = null; }
  };
  document.addEventListener('pointerdown', e => {
    const btn = e.target.closest('[data-act="gymMove"]');
    if (!btn) return;
    stop();
    holdTimer = setInterval(() => {
      if (!_r3) { stop(); return; }
      _r3.move(btn.dataset.d);
    }, 90);
  });
  document.addEventListener('pointerup', stop);
  document.addEventListener('pointercancel', stop);
  document.addEventListener('pointerleave', stop);
})();

/* 双击 3D 画面进入全屏 */
document.addEventListener('dblclick', e => {
  const shell = e.target.closest('#r3-shell');
  if (!shell || !_r3Room) return;
  open3D(_r3Room.id);
});
