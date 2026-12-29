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

        ${gymTourCard()}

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
          ${['预约房间', '练什么', '团课', '我的预约'].map(t => `<button class="${t === gymTab ? 'on' : ''}" data-act="gymTab" data-v="${t}">${t}</button>`).join('')}
        </div>

        ${gymTab === '练什么' ? `<div style="margin-top:12px">${gymRecView()}</div>` : ''}

        ${gymTab === '预约房间' ? `
        ${gymRecEntry()}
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

/** 预约页顶部的一条推荐入口：不知道练什么的人，别逼他先学会挑房间 */
function gymRecEntry() {
  const mine = ((Store.s && Store.s.gymPlan) || []).length;
  return `<button class="gym-rec-entry" data-act="gymTab" data-v="练什么">
    <i>🎯</i>
    <div style="flex:1;min-width:0;text-align:left">
      <b>不知道练什么？</b>
      <span>女生 / 男生爆款训练计划，30 秒帮你选一套</span>
    </div>
    <em>${mine ? `我的计划 ${mine}` : '去看看'} ›</em>
  </button>`;
}

/** 列表页顶部的「3D 逛场馆」：入口厅 + 6 间卫浴直接摆在外面。
 *  以前要先进某间房、再往下滑、再横滑区域条才摸得到厕所，现在列表上就能点进去。 */
function gymTourCard() {
  const id = (GYM_ROOMS[0] && GYM_ROOMS[0].id) || 'GYM-01';
  return `<div class="card gym-tour">
    <div class="between">
      <b class="f13">3D 逛场馆</b>
      <span class="f11 sub">同层 ${GYM_AREAS.length} 个区域</span>
    </div>
    <div class="f11 sub" style="margin-top:4px;line-height:1.6">不用先约房，点一下直接走进去看：入口厅、更衣、淋浴、卫生间</div>
    <div class="gt-grid">
      ${GYM_TOUR.map(k => {
        const a = GYM_AREAS.find(x => x.id === k);
        return `<button data-act="go" data-to="/gym/room?id=${id}&scene=${a.id}"><i>${a.i}</i><b>${a.n}</b></button>`;
      }).join('')}
    </div>
  </div>`;
}

function gymNextFree(rooms) {  let best = null;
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

/* =========================================================================
   健身推荐（练什么）· 男女爆款训练计划
   —— 解决"想练但不知道练什么"：按性别给 8 套馆里最热的计划，
      再配一个 4 题小测按目标 / 部位 / 时间 / 器械排个序
   —— 推荐只是参考，最终练哪套由用户点（两套都能翻）
   ========================================================================= */

let gymSex = '';            // '' | f | m —— 进页时按资料性别定一次，之后跟用户点
let gymGoal = 'all';        // all | 减脂 | 塑形 | 增肌 | 体态 | 恢复
let gymShort = false;       // 只看 30 分钟内
let _wrQuiz = null;         // 小测中间状态 { step, sex, ans:{} }

/** 当前看的性别（默认取个人资料，没填就按女生） */
function wrSex() {
  if (!gymSex) {
    const g = (Store.s && Store.s.user && Store.s.user.gender) || 'female';
    gymSex = g === 'male' ? 'm' : 'f';
  }
  return gymSex;
}

/** 某性别下按热度排好的全部计划（名次按这份算，筛选时不会乱跳） */
function wrAll(sex) {
  return GYM_PLANS.filter(p => p.sex === (sex || wrSex()))
    .slice().sort((a, b) => b.hot - a.hot);
}

function wrNum(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function wrRoomOf(id) {
  return GYM_ROOMS.find(r => r.id === id) || { name: '训练区', floor: 'A 座 3F', area: '', cap: 0 };
}

function wrPicked(id) {
  return ((Store.s && Store.s.gymPlan) || []).indexOf(id) >= 0;
}

function wrDoneDate(id) {
  return ((Store.s && Store.s.gymDone) || {})[id] || '';
}

/** 本周练过几套：只看每套最后一次打卡日期，落在最近 7 天内就算 */
function wrWeekCount() {
  const d = (Store.s && Store.s.gymDone) || {};
  const now = new Date();
  const days = [];
  for (let i = 0; i < 7; i++) {
    const x = new Date(now.getTime() - i * 86400000);
    days.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`);
  }
  return Object.keys(d).filter(k => days.indexOf(d[k]) >= 0).length;
}

/** 全公司本周练过的人次：按周做种子，同一天刷新不会乱跳，也不写死 */
function wrWeekHeat() {
  const wk = Math.floor(Date.now() / 86400000 / 7);
  return 1080 + Math.abs((wk * 137 + 61) % 240);
}

/** 我的计划（按加入顺序，id 找不到的自动忽略） */
function wrMyPlan() {
  return ((Store.s && Store.s.gymPlan) || [])
    .map(id => GYM_PLANS.find(p => p.id === id)).filter(Boolean);
}

/** 推荐页主体 */
function gymRecView() {
  const sex = wrSex();
  const all = wrAll(sex);
  const isM = sex === 'm';
  const mine = wrMyPlan();
  let list = all.slice();
  if (gymGoal !== 'all') list = list.filter(p => p.goal === gymGoal);
  if (gymShort) list = list.filter(p => p.dur <= 30);

  return `<div class="wr-wrap ${isM ? 'm' : ''}">
    <div class="wr-hero">
      <div class="wr-glow"></div>
      <div class="wr-kick">${isM ? 'MALE · 本周男生热度榜' : 'FEMALE · 本周女生热度榜'}</div>
      <h2>${isM ? '男生都在练这些' : '女生都在练这些'}</h2>
      <div class="wr-sub">${isM
      ? `按馆内打卡热度排的 ${all.length} 套，从第一次进力量区到五分化都齐了。挑一套就开练。`
       : `按馆内打卡热度排的 ${all.length} 套，塑形 / 减脂 / 体态都有。挑一套就开练。`}</div>
      <div class="wr-nums">
        <div><b>${all.length}</b><span>爆款计划</span></div>
        <div><b>${wrNum(wrWeekHeat())}</b><span>本周练过（人次）</span></div>
        <div><b>${mine.length}</b><span>我的计划</span></div>
      </div>
      <div class="wr-sex">
        <button class="${!isM ? 'on' : ''}" data-act="gymSex" data-v="f"><i>♀</i>女生热门</button>
        <button class="${isM ? 'on' : ''}" data-act="gymSex" data-v="m"><i>♂</i>男生热门</button>
      </div>
      <div class="wr-note">两套都能看 · 推荐只是参考，练哪套你自己定</div>
    </div>

    ${mine.length ? wrPlanStrip(mine) : ''}

    <div class="wr-quiz" data-act="gymQuiz">
      <div class="q-ic">🎯</div>
      <div style="flex:1;min-width:0">
        <b>不知道练什么？30 秒帮你选</b>
        <span>4 个问题：想练哪 · 有多少时间 · 习惯什么器械</span>
      </div>
      <em class="q-go">开始 ›</em>
    </div>

    <div class="wr-fw">
      <div class="wr-filters">
        ${GYM_GOALS.map(g => `<button class="wr-f ${gymGoal === g.id ? 'on' : ''}" data-act="gymGoal" data-v="${g.id}">${g.name}</button>`).join('')}
        <button class="wr-f wr-short ${gymShort ? 'on' : ''}" data-act="gymShort">≤30 分钟</button>
      </div>
    </div>

    ${list.length ? list.map(p => {
      const rank = all.indexOf(p) + 1;
      const picked = wrPicked(p.id);
      const done = wrDoneDate(p.id);
      const room = wrRoomOf(p.room);
      return `<div class="wr-card ${picked ? 'picked' : ''}" data-act="gymPlanMore" data-id="${p.id}">
        <div class="wr-top">
          <div class="wr-rank"><b>${String(rank).padStart(2, '0')}</b><span>排名</span></div>
          <div style="flex:1;min-width:0">
            <div class="wr-name">${p.name}${p.badge ? `<i class="wr-badge">${p.badge}</i>` : ''}</div>
            <div class="wr-line">${p.focus} · ${p.dur} 分钟 · ${p.level}强度 · 约 ${p.kcal} kcal</div>
            <div class="wr-heat">🔥 ${wrNum(p.hot)} 人练过 · ${p.rating} 分 · 教练 ${p.coach}${done === U.today() ? ' · 今天已练 ✓' : ''}</div>
          </div>
        </div>
        <div class="wr-meta">
          <div><b>${p.dur}<small>分</small></b><span>时长</span></div>
          <div><b>${p.kcal}</b><span>千卡</span></div>
          <div><b>${p.level}</b><span>强度</span></div>
          <div><b>${p.moves.length}</b><span>动作</span></div>
        </div>
        <div class="wr-mv">
          ${p.moves.slice(0, 3).map(m => `<span>${m.n}</span>`).join('')}
          ${p.moves.length > 3 ? `<span>+${p.moves.length - 3}</span>` : ''}
        </div>
        <div class="wr-act">
          <button class="wr-room" data-act="gymPlanRoom" data-id="${p.id}">📍 ${room.name}</button>
          <button class="wr-add ${picked ? 'on' : ''}" data-act="gymPlanAdd" data-id="${p.id}">${picked ? '✓ 已加入' : '加入计划'}</button>
          <button class="wr-go" data-act="gymPlanMore" data-id="${p.id}">看动作 ›</button>
        </div>
      </div>`;
    }).join('') : `<div class="empty">${Mascot.empty()}<div>这个筛选下没有合适的计划</div>
      <button class="btn sm ghost mt12" data-act="gymGoal" data-v="all">看全部计划</button></div>`}

    ${mine.length ? '' : wrPlanStrip(mine)}
  </div>`;
}

/** 我的计划：已加入的套数 + 打卡状态，没加入时给一句引导 */
function wrPlanStrip(mine) {
  const week = wrWeekCount();
  return `<div class="card wr-mine">
    <div class="between">
      <b class="f13">我的计划</b>
      <span class="f11 sub">本周已练 <b style="color:#2E7D5B">${week}</b> 次</span>
    </div>
    ${mine.length ? mine.map(p => {
    const done = wrDoneDate(p.id);
    const today = done === U.today();
    return `<div class="wr-mrow">
        <div class="wr-mdot ${today ? 'on' : ''}">${today ? '✓' : p.dur}</div>
        <div style="flex:1;min-width:0">
          <div class="f12 b8" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.name}</div>
          <div class="f11 sub">${p.goal} · ${p.dur} 分钟 · ${today ? '今天已打卡' : done ? '上次 ' + done.slice(5) : '还没打卡'}</div>
        </div>
        <button class="wr-mini" data-act="gymPlanMore" data-id="${p.id}">${today ? '看动作' : '去练'}</button>
        <button class="wr-mini ghost" data-act="gymPlanAdd" data-id="${p.id}">移出</button>
      </div>`;
  }).join('') : `<div class="f11 sub" style="margin-top:8px;line-height:1.7">
        还没有加入的套数。挑中哪套点「加入计划」，就会收在这里，练完点一下打卡。
      </div>`}
  </div>`;
}

/* ------------------------------------------------------------ 详情弹层 */

function wrDetail(id) {
  const p = GYM_PLANS.find(x => x.id === id);
  if (!p) return;
  const room = wrRoomOf(p.room);
  const picked = wrPicked(id);
  const done = wrDoneDate(id);
  const rank = wrAll(p.sex).indexOf(p) + 1;
  UI.sheet(`<div class="wr-wrap ${p.sex === 'm' ? 'm' : ''}">
    <div class="wr-dh">
      <div class="wr-dh-top">
        <div class="wr-rank"><b>${String(rank).padStart(2, '0')}</b><span>排名</span></div>
        <div style="flex:1;min-width:0">
          <div class="wr-dh-name">${p.name}</div>
          <div class="wr-line">${p.focus} · ${p.dur} 分钟 · ${p.level}强度 · 约 ${p.kcal} kcal</div>
          <div class="wr-heat">🔥 ${wrNum(p.hot)} 人练过 · ${p.rating} 分 · 教练 ${p.coach}</div>
        </div>
      </div>
      <div class="wr-desc">${p.desc}</div>
      <div class="wr-suit"><b>适合</b>${p.suit}</div>

      <div class="wr-sec">动作清单<span>共 ${p.moves.length} 个</span></div>
      ${p.moves.map((m, i) => `<div class="wr-move">
        <i>${i + 1}</i>
        <div style="flex:1;min-width:0">
          <div class="wr-mn">${m.n}<em>${m.s}</em></div>
          <p>${m.d}</p>
        </div>
      </div>`).join('')}

      <div class="wr-sec">教练提示</div>
      <div class="wr-tips">${p.tips.map(t => `<div><span>●</span>${t}</div>`).join('')}</div>

      <div class="wr-room-box" data-act="gymPlanRoom" data-id="${p.id}">
        <div style="flex:1;min-width:0">
          <b>${room.name}</b>
          <span>${room.floor} · ${room.area} · 需要 ${p.gear}</span>
        </div>
        <em>去这间房 ›</em>
      </div>

      <div class="btn-row" style="margin-top:12px">
        <button class="btn ghost" style="flex:1" data-act="gymPlanAdd" data-id="${p.id}">${picked ? '✓ 已在计划里' : '加入我的计划'}</button>
        <button class="btn wr-primary" style="flex:1" data-act="gymPlanDone" data-id="${p.id}">${done === U.today() ? '今天已练 ✓' : '我练完了'}</button>
      </div>
      <div class="f11 sub wr-dh-hint" style="text-align:center;margin-top:8px">${wrHintText(id)}</div>
    </div>
  </div>`);
}

/** 详情页底部那行小字：按当前计划 / 打卡状态说话 */
function wrHintText(id) {
  const done = wrDoneDate(id);
  if (done === U.today()) return '今天这套已打卡，明天再来';
  if (done) return `上次打卡 ${done.slice(5)}，练完记得点一下`;
  return wrPicked(id) ? '练完点一下打卡，会记进「我的计划」并 +5 积分' : '练完点一下打卡，会自动收进「我的计划」并 +5 积分';
}

/** 弹层开着时只改按钮文字：重建整个弹层会把滚动位置顶回最上面 */
function wrSyncSheet(id) {
  const root = document.getElementById('sheet-root');
  if (!root || !root.classList.contains('on')) return;
  const picked = wrPicked(id);
  const add = root.querySelector('.sheet [data-act="gymPlanAdd"]');
  if (add) add.textContent = picked ? '✓ 已在计划里' : '加入我的计划';
  const done = root.querySelector('.sheet [data-act="gymPlanDone"]');
  if (done) done.textContent = wrDoneDate(id) === U.today() ? '今天已练 ✓' : '我练完了';
  const hint = root.querySelector('.sheet .wr-dh-hint');
  if (hint) hint.textContent = wrHintText(id);
}

/** 点「去这间房」：直接进那间房看 3D 并约时段 */
function wrGoRoom(id) {
  const p = GYM_PLANS.find(x => x.id === id);
  if (!p) return;
  UI.closeSheet();
  App.go('/gym/room?id=' + p.room);
}

/* ------------------------------------------------------------ 30 秒小测 */

const WR_QUIZ = [
  {
    k: 'goal', t: '这次主要想……', opts: [
      { v: '减脂', i: '🔥', n: '减脂掉秤', s: '想轻一点、出汗多一点' },
      { v: '塑形', i: '✨', n: '塑形收紧', s: '体重不变但线条更好' },
      { v: '增肌', i: '💪', n: '增肌变壮', s: '想把围度练起来' },
      { v: '体态', i: '🧘', n: '体态矫正', s: '圆肩驼背、骨盆前倾' },
      { v: '恢复', i: '🌿', n: '放松恢复', s: '缓解酸痛、睡得更好' }
    ]
  },
  {
    k: 'focus', t: '最想练哪个部位？', opts: [
      { v: '全身', i: '🌐', n: '全身', s: '不挑，整体练一遍' },
      { v: '臀腿', i: '🍑', n: '臀腿', s: '臀、大腿、小腿' },
      { v: '核心', i: '🎯', n: '腹核心', s: '马甲线、腰腹' },
      { v: '上半身', i: '🏋️', n: '上半身', s: '胸、背、肩' },
      { v: '手臂', i: '🦾', n: '手臂', s: '二头三头' }
    ]
  },
  {
    k: 'dur', t: '一次能挤出多少时间？', opts: [
      { v: 15, i: '⏱️', n: '15 分钟', s: '午休快练一套' },
      { v: 30, i: '⏲️', n: '30 分钟', s: '标准半小时' },
      { v: 45, i: '⏳', n: '45 分钟', s: '能完整练一套' },
      { v: 60, i: '🕐', n: '1 小时以上', s: '时间充裕' }
    ]
  },
  {
    k: 'gear', t: '习惯用什么器械？', opts: [
      { v: '徒手', i: '🙌', n: '徒手 / 垫上', s: '一块垫子就够' },
      { v: '自由', i: '🏋️', n: '哑铃 / 杠铃', s: '喜欢自由重量' },
      { v: '器械', i: '⚙️', n: '固定器械', s: '好上手、不用人保护' },
      { v: '有氧', i: '🏃', n: '有氧器械', s: '跑步机、椭圆机、划船机' }
    ]
  }
];

function wrQuizStart() {
  _wrQuiz = { step: 0, sex: wrSex(), ans: {} };
  UI.sheet(wrQuizHtml());
}

/** 只换弹层里的内容，遮罩不重建，点选题不会闪 */
function wrQuizRepaint() {
  const sheet = document.querySelector('#sheet-root .sheet');
  if (!sheet || !_wrQuiz) return;
  sheet.innerHTML = `<div class="handle"></div>` + wrQuizHtml();
  sheet.scrollTop = 0;
}

function wrQuizHtml() {
  const q = _wrQuiz;
  const isM = q.sex === 'm';
  if (q.step >= WR_QUIZ.length) return wrQuizResult(isM);
  const item = WR_QUIZ[q.step];
  return `<div class="wr-wrap ${isM ? 'm' : ''} wr-quizsheet">
    <div class="wq-head">
      <div class="wq-bar"><i style="width:${(q.step + 1) / WR_QUIZ.length * 100}%"></i></div>
      <b>${item.t}</b>
      <span>第 ${q.step + 1} / ${WR_QUIZ.length} 题 · ${isM ? '按男生爆款排' : '按女生爆款排'}</span>
    </div>
    <div class="wq-opts">
      ${item.opts.map(o => `<button data-act="gymQuizPick" data-v="${o.v}">
        <i>${o.i}</i>
        <div style="flex:1;min-width:0;text-align:left"><b>${o.n}</b><span>${o.s}</span></div>
      </button>`).join('')}
    </div>
    <div class="wq-foot">
      ${q.step > 0 ? `<button class="btn ghost sm" data-act="gymQuizBack">上一步</button>` : ''}
      <button class="btn ghost sm" data-close="1" onclick="UI.closeSheet()">先不测了</button>
      <button class="wq-switch" data-act="gymQuizSex">换成${isM ? '女生' : '男生'}推荐</button>
    </div>
  </div>`;
}

/** 打分：目标 46 分最重，部位 26，时间够不够 16，器械合不合手 12，热度做微调 */
function wrGearScore(gear, ans) {
  if (ans === '徒手') return /徒手/.test(gear) ? 12 : -4;
  if (ans === '自由') return /哑铃|杠铃|曲杆/.test(gear) ? 12 : 2;
  if (ans === '器械') return /器械|腿举|高位下拉/.test(gear) ? 12 : 3;
  if (ans === '有氧') return /跑步机|椭圆机|划船机/.test(gear) ? 14 : -6;
  return 0;
}

function wrQuizRank() {
  if (!_wrQuiz) return [];
  const a = _wrQuiz.ans;
  const out = GYM_PLANS.filter(p => p.sex === _wrQuiz.sex).map(p => {
    let s = 0;
    if (p.goal === a.goal) s += 46;
    else if (a.goal === '塑形' && p.goal === '体态') s += 10;
    if (a.focus) {
      if (p.focus === a.focus) s += 26;
      else if (p.focus === '全身' || a.focus === '全身') s += 12;
    }
    if (a.dur) s += p.dur <= a.dur ? 16 : Math.max(-28, 16 - (p.dur - a.dur) * 1.2);
    s += wrGearScore(p.gear, a.gear);
    s += p.hot / 6000;
    return { p, s };
  });
  out.sort((x, y) => y.s - x.s);
  return out;
}

function wrQuizResult(isM) {
  const rk = wrQuizRank();
  if (!rk.length) return '';
  const top = rk[0].p;
  const alt = rk.slice(1, 3).map(x => x.p);
  const room = wrRoomOf(top.room);
  return `<div class="wr-wrap ${isM ? 'm' : ''}">
    <div class="wq-done">✨ 测完了 · 按你的选择排了个序</div>
    <div class="wq-pick">
      <div class="wq-kick">今天最推荐</div>
      <div class="wr-dh-name">${top.name}</div>
      <div class="wr-line">${top.focus} · ${top.dur} 分钟 · ${top.level}强度 · 约 ${top.kcal} kcal</div>
      <div class="wr-desc">${top.desc}</div>
      <div class="wr-suit"><b>适合</b>${top.suit}</div>
      <div class="wr-mv">${top.moves.map(m => `<span>${m.n}</span>`).join('')}</div>
      <div class="wr-room-box" data-act="gymPlanRoom" data-id="${top.id}">
        <div style="flex:1;min-width:0"><b>${room.name}</b><span>${room.floor} · 需要 ${top.gear}</span></div>
        <em>去这间房 ›</em>
      </div>
      <button class="btn block wr-primary" style="margin-top:12px" data-act="gymPlanMore" data-id="${top.id}">看这套的完整动作</button>
    </div>
    <div class="wr-sec">如果这套不合适，还可以试</div>
    ${alt.map(p => `<div class="wq-alt" data-act="gymPlanMore" data-id="${p.id}">
      <div class="wr-rank"><b>${p.dur}</b><span>分钟</span></div>
      <div style="flex:1;min-width:0">
        <div class="f12 b8">${p.name}</div>
        <div class="f11 sub">${p.goal} · ${p.focus} · ${p.level}强度</div>
      </div>
      <em>›</em>
    </div>`).join('')}
    <div class="wq-foot" style="justify-content:center;gap:10px;margin-top:12px">
      <button class="btn ghost sm" data-act="gymQuizAgain">重新测一次</button>
      <button class="btn ghost sm" data-close="1" onclick="UI.closeSheet()">先随便看看</button>
    </div>
  </div>`;
}

/* ------------------------------------------------------------ 推荐相关动作 */

ACT.gymSex = function (el) {
  gymSex = el.dataset.v === 'm' ? 'm' : 'f';
  App.refresh(true);
};

ACT.gymGoal = function (el) {
  gymGoal = el.dataset.v;
  App.refresh(true);
};

ACT.gymShort = function () {
  gymShort = !gymShort;
  App.refresh(true);
};

ACT.gymPlanMore = function (el) {
  wrDetail(el.dataset.id);
};

ACT.gymPlanRoom = function (el) {
  wrGoRoom(el.dataset.id);
};

ACT.gymPlanAdd = function (el) {
  const id = el.dataset.id;
  if (!GYM_PLANS.some(p => p.id === id)) return;
  Store.s.gymPlan = Store.s.gymPlan || [];
  const i = Store.s.gymPlan.indexOf(id);
  if (i >= 0) {
    Store.s.gymPlan.splice(i, 1);
    UI.toast('已移出我的计划');
  } else {
    Store.s.gymPlan.push(id);
    UI.toast('已加入我的计划，练完记得打卡');
  }
  Store.save();
  App.refresh(true);
  wrSyncSheet(id);
};

ACT.gymPlanDone = function (el) {
  const id = el.dataset.id;
  const p = GYM_PLANS.find(x => x.id === id);
  if (!p) return;
  Store.s.gymDone = Store.s.gymDone || {};
  if (Store.s.gymDone[id] === U.today()) return UI.toast('这套今天已经打过卡了');
  Store.s.gymDone[id] = U.today();
  if (((Store.s.gymPlan) || []).indexOf(id) < 0) (Store.s.gymPlan = Store.s.gymPlan || []).push(id);
  Store.addPoints(5);
  Store.save();
  UI.toast(`打卡成功 · 本周第 ${wrWeekCount()} 次，+5 积分`);
  App.refresh(true);
  wrSyncSheet(id);
};

ACT.gymQuiz = function () {
  wrQuizStart();
};

ACT.gymQuizPick = function (el) {
  if (!_wrQuiz) return;
  const item = WR_QUIZ[_wrQuiz.step];
  if (!item) return;
  let v = el.dataset.v;
  if (item.k === 'dur') v = parseInt(v, 10);
  _wrQuiz.ans[item.k] = v;
  _wrQuiz.step++;
  wrQuizRepaint();
};

ACT.gymQuizBack = function () {
  if (!_wrQuiz || _wrQuiz.step <= 0) return;
  _wrQuiz.step--;
  wrQuizRepaint();
};

ACT.gymQuizSex = function () {
  if (!_wrQuiz) return;
  _wrQuiz.sex = _wrQuiz.sex === 'm' ? 'f' : 'm';
  wrQuizRepaint();
};

ACT.gymQuizAgain = function () {
  wrQuizStart();
};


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
  // 直接进公共区域（入口厅 / 更衣 / 淋浴 / 卫生间）时，标题只写这间区域的名字，
  // 别再挂「力量训练间 · 女更衣室」这种自相矛盾的头衔
  const isBaseScene = scene === baseScene;
  const sceneTitle = isBaseScene ? r.name : sceneLabel(scene);
  const navTitle = isBaseScene ? r.name : sceneLabel(scene);
  const navSub = isBaseScene ? `${r.floor} · ${r.area} · 容纳 ${r.cap} 人` : `${r.floor} · 公共区域 · 同层可直达`;
  // 同一层（A 座 3F）的公共区域都能直接走进去看：入口厅、男女更衣 / 淋浴 / 卫生间
  const canSwitchScene = true;

  return {
    // tab:false —— 详情页不显示底部五页签，预约按钮不再被压住
    tab: false,
    html: `
    <div class="page no-tab">
      ${navBar(navTitle, { sub: navSub })}

      <div class="r3-shell" id="r3-shell">
        <div id="r3-inline" class="r3root"></div>
        <div class="r3-head">
          <b id="r3-title">${sceneTitle}</b>
          <span>${isBaseScene ? r.cap + ' 人' : '公共区域'}</span>
          <span id="r3-zone-name">入口</span>
        </div>
        <div class="r3-tip" id="r3tip">拖动可环视 · 点「门 / 指示牌」直接走进去 · 双击画面全屏</div>
        <div class="r3-badge" id="r3-badge">3D 实体建模 · ${isBaseScene ? r.area : '公共区域'}</div>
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
        <p class="r3-movenote">键盘 <b>WASD / 方向键</b> 走动 · 走到门前<b>点门</b>或按 <b>F</b> 开门</p>

        <div class="r3-zones" id="r3-zones"></div>

        ${canSwitchScene ? `<div id="r3-sub">${subSceneCard(scene)}</div>` : ''}
        <div id="r3-area-info"></div>

        <div class="r3-slotbar" id="r3-book">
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

        <div class="card" id="r3-gear" style="margin-top:12px">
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

        <div id="r3-slots-wrap">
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

/** 场馆区域（同一层的公共空间，按实景照片分格）
 *  g：分组。以前是一条横滑条，13 个胶囊挤成一行，更衣 / 淋浴 / 卫生间被推到
 *  屏幕外面，得先猜到「要横滑」才找得到 —— 现在按组分块、整块摊开，
 *  一眼全看得见，点一下就走进对应房间，不用退出重进。 */
const GYM_AREAS = [
  { id: 'lobby', n: '入口厅', i: '🛎️', g: 'train' },
  { id: 'strength', n: '力量训练', i: '🏋️', g: 'train' },
  { id: 'cardio', n: '有氧运动', i: '🏃', g: 'train' },
  { id: 'group', n: '团操房', i: '🤸', g: 'train' },
  { id: 'yoga', n: '瑜伽室', i: '🧘', g: 'train' },
  { id: 'stretch', n: '拉伸区', i: '🤾', g: 'train' },
  { id: 'ball', n: '球类', i: '🏓', g: 'train' },
  { id: 'lockerF', n: '女更衣', i: '🚺', g: 'f' },
  { id: 'showerF', n: '女淋浴', i: '🚿', g: 'f' },
  { id: 'wcF', n: '女卫生间', i: '🚽', g: 'f' },
  { id: 'lockerM', n: '男更衣', i: '🚹', g: 'm' },
  { id: 'showerM', n: '男淋浴', i: '🚿', g: 'm' },
  { id: 'wcM', n: '男卫生间', i: '🚽', g: 'm' }
];

/** 区域分组标题（顺序即展示顺序：训练区 → 女浴区 → 男浴区） */
const AREA_GROUPS = [
  { id: 'train', n: '训练区', hint: '入口 · 器械 · 团课 · 瑜伽' },
  { id: 'f', n: '女浴区', hint: '更衣 · 淋浴 · 卫生间' },
  { id: 'm', n: '男浴区', hint: '更衣 · 淋浴 · 卫生间' }
];

/** 列表页顶部「3D 逛场馆」的直达入口：入口厅 + 6 间卫浴，不用先约房 */
const GYM_TOUR = ['lobby', 'lockerF', 'showerF', 'wcF', 'lockerM', 'showerM', 'wcM'];

/** 公共区域的补充说明：走到别的区域时，页脚换成这个区域自己的信息，
 *  不然 3D 卡片下面就是一大片空白 */
const AREA_INFO = {
  lobby: {
    size: '14 × 10m · 净高 4.2m',
    tips: ['前台办访客登记、毛巾领用与私教预约', '右侧玻璃隔断后面就是器械区，办卡前可以先看设备', '沿左侧走廊直行 12m 到更衣 / 淋浴']
  },
  lockerF: {
    size: '10 × 7m · 17 门柜体',
    tips: ['右手整面浅橡木柜到顶，电子锁刷卡开柜，柜底一条暖光带', '左手石材洗手台 + 背光大镜，台角一束花', '尽头走廊门出去就是淋浴间，干湿分离']
  },
  lockerM: {
    size: '10 × 7m · 17 门柜体',
    tips: ['右手整面浅橡木柜到顶，电子锁刷卡开柜', '左手双盆洗手台 + 背光大镜，尽头挂黑白训练人像', '中间一条黑皮软包长凳，两端各一张边几']
  },
  showerF: {
    size: '9 × 6m · 5 间独立隔间',
    tips: ['右手一排玻璃隔间，10mm 钢化玻璃 + 黑钛细框', '顶喷 25cm 圆盘 + 可升降手持，水温恒定 38℃', '左墙两格壁龛放洗浴瓶，洗完在木条长凳上擦身穿衣']
  },
  showerM: {
    size: '9 × 6m · 5 间独立隔间',
    tips: ['右手一排玻璃隔间，门朝走道，走道一条线性排水沟', '单间带壁龛，自带洗浴用品放壁龛不占地面', '湿区地面常滑，请穿防滑拖鞋']
  },
  wcF: {
    size: '9 × 6m · 5 间 + 4 盆长台',
    tips: ['左手一整条四盆长台，四扇黑框背光大镜，早高峰不用排队', '右手五间浅橡木隔间，1 间坐便（无障碍）', '尽头白石方柱后是员工通道，柱前一盆天堂鸟']
  },
  wcM: {
    size: '9 × 6m · 5 间 + 4 个小便斗',
    tips: ['左手四个小便斗，斗上方一排黑框背光大镜', '右手五间浅橡木隔间，1 间坐便（无障碍）', '双盆洗手台在入口背后一侧，尽头是黑框展示龛']
  }
};

/** 区域面板：按「训练区 / 女浴区 / 男浴区」分三块摊开，全部按钮都露在外面，
 *  不横滑、不折叠。当前所在的那一格反白。 */
function subSceneCard(sceneId) {
  const cur = sceneId === 'wash' ? 'lobby' : sceneId;
  return `<div class="r3-areas" id="r3-areas">
    <div class="ra-head">
      <b>同层区域 · 点一下直接走进去</b>
      <span>${GYM_AREAS.length} 个区域</span>
    </div>
    ${AREA_GROUPS.map(gr => {
      const list = GYM_AREAS.filter(a => a.g === gr.id);
      return `<div class="ra-grp">
        <div class="ra-gt"><b>${gr.n}</b><span>${gr.hint}</span></div>
        <div class="ra-row">
          ${list.map(a => `<button class="${a.id === cur ? 'on' : ''}" data-act="gymScene" data-v="${a.id}"><i>${a.i}</i>${a.n}</button>`).join('')}
        </div>
      </div>`;
    }).join('')}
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

/** 场景切换后，把标题 / 区域条 / 说明文字一次性对齐，避免各说各话 */
function syncSceneChrome(sceneId) {
  const room = _r3Room;
  if (!room) return;
  const base = room.scene || 'strength';
  const isBase = sceneId === base;
  const title = document.getElementById('r3-title');
  if (title) title.textContent = isBase ? room.name : sceneLabel(sceneId);
  // 换到别的区域时，顶部导航也跟着改，否则一直写着「力量训练间」
  const nav = document.querySelector('.nav h1');
  if (nav) nav.textContent = isBase ? room.name : sceneLabel(sceneId);
  // 副标题里的 120㎡ / 容纳 6 人是力量训练间的，换到更衣室就不能再挂着
  const navSub = document.querySelector('.nav .sub');
  if (navSub) {
    navSub.textContent = isBase
      ? `${room.floor} · ${room.area} · 容纳 ${room.cap} 人`
      : `${room.floor} · 公共区域`;
  }
  // 公共区域自己的说明卡
  const info = document.getElementById('r3-area-info');
  if (info) {
    const d = isBase ? null : AREA_INFO[sceneId];
    info.innerHTML = d ? `<div class="card" style="margin-top:12px">
        <div class="between">
          <b class="f13">${sceneLabel(sceneId)}</b>
          <span class="chip">${d.size}</span>
        </div>
        <div style="margin-top:8px">
          ${d.tips.map(t => `<div class="flex" style="gap:6px;align-items:flex-start;margin-top:6px">
            <span style="color:#C9A94E;font-size:10px;line-height:1.8">●</span>
            <span class="f12" style="color:#6B6355;line-height:1.6">${t}</span>
          </div>`).join('')}
        </div>
      </div>` : '';
  }

  // 可约时段 / 房间设施 都是力量训练间自己的数据，走到更衣室还挂着就成了谎话
  ['r3-book', 'r3-gear', 'r3-slots-wrap'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = isBase ? '' : 'none';
  });
  const capEl = document.querySelector('.r3-head span');
  if (capEl) capEl.textContent = isBase ? `${room.cap} 人` : '公共区域';
  const badge = document.getElementById('r3-badge');
  if (badge && badge.textContent.indexOf('简易') < 0) {
    badge.textContent = isBase ? `3D 实体建模 · ${room.area}` : '3D 实体建模 · 公共区域';
  }
  const sub = document.getElementById('r3-sub');
  if (sub) sub.innerHTML = subSceneCard(sceneId);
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

/** 热点点一下：
 *  - 带 to 的（门、通道、指示牌）不给说明卡，直接走进去；
 *  - to 是数组的（比如入口厅那块「更衣·淋浴·洗手间」牌子，男女两边都能走），
 *    弹一个「去哪一间」的直接跳转面板，点完就换场景，不再套第二层说明卡；
 *  - 其余纯设施热点才弹介绍。 */
function openHotspot(h) {
  if (!h) return;
  if (Array.isArray(h.to)) return spotPicker(h);
  if (h.to) return jumpScene(h.to);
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

/** 男女两侧都能走的路口：给一排直接跳转的按钮，不写成说明文字 */
function spotPicker(h) {
  const list = (h.to || []).map(id => GYM_AREAS.find(a => a.id === id)).filter(Boolean);
  const f = list.filter(a => a.g === 'f'), m = list.filter(a => a.g === 'm');
  const btn = a => `<button data-act="gymScene" data-v="${a.id}"><i>${a.i}</i><b>${a.n}</b></button>`;
  UI.sheet(`
    <div class="hs-card">
      <h3>${h.name}</h3>
      <p>${h.desc || ''}</p>
      <div class="hs-pick">
        <div class="hs-pick-col">
          <span class="hs-pick-lb">女浴区</span>
          ${f.map(btn).join('')}
        </div>
        <div class="hs-pick-col">
          <span class="hs-pick-lb">男浴区</span>
          ${m.map(btn).join('')}
        </div>
      </div>
      <button class="btn block mt12 ghost" data-close="1" onclick="UI.closeSheet()">先不进去</button>
    </div>`);
}

/** 统一切场景入口：全屏里点热点就在全屏里换，页面里点就在页面里换 */
function jumpScene(sceneId) {
  if (!sceneId) return;
  const host = document.getElementById('r3-full');
  if (host && host.classList.contains('on') && _r3FullInst) {
    mountFullScene(sceneId);
  } else {
    switchScene(sceneId);
  }
}

/** 切换 3D 场景（入口厅 / 各训练房 / 男女更衣淋浴卫生间） */
function switchScene(sceneId) {
  if (!_r3Room) return;
  if (!sceneId) return;
  if (sceneId === _r3SceneId && _r3) return;
  mountInline3D(_r3Room, sceneId);
  // 把当前场景写进分享链接：页面后台重渲染时不会弹回主场景，
  // 但回到房间主场景时链接恢复干净。
  try {
    const id = _r3Room.id;
    const base = _r3Room.scene || 'strength';
    const path = '/gym/room?id=' + id + (sceneId === base ? '' : '&scene=' + sceneId);
    history.replaceState(null, '', '#' + path);
  } catch (e) { }
  const lb = (typeof Room3DScenes !== 'undefined' && Room3DScenes.LABELS[sceneId]) || sceneId;
  UI.toast('已进入「' + lb + '」· 拖动环视');
}

/* ------------------------------------------------------------ 动作 */

ACT.gymTab = function (el) {
  gymTab = el.dataset.v;
  App.refresh(true);
  // 切到「练什么」时页签下面还有 3D 逛场馆 / 最近可约两大块，
  // 不滚一下会以为这一页是空的 —— 把页签顶到视口上沿，推荐区正好露出来
  if (gymTab === '练什么') {
    setTimeout(() => {
      const seg = document.querySelector('.seg');
      const app = document.getElementById('app');
      if (!seg || !app) return;
      const top = seg.getBoundingClientRect().top - app.getBoundingClientRect().top + app.scrollTop - 8;
      try { app.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); }
      catch (e) { app.scrollTop = Math.max(0, top); }
    }, 80);
  }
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
  // 从「去哪一间」面板点进来时，先把面板收掉再换场景
  UI.closeSheet();
  jumpScene(el.dataset.v);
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
        : '第一视角 · 拖动环视，点「门 / 指示牌」直接走过去';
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
let _r3FullRoom = null;
let _r3FullScene = null;
let _r3FullView = 'fp';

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
  _r3FullRoom = r;
  _r3FullView = 'fp';
  host.innerHTML = `
    <div class="r3f-top">
      <div>
        <b id="r3f-title"></b>
        <span id="r3f-sub"></span>
      </div>
      <div class="r3f-actions">
        <button class="r3f-back" id="r3f-back" data-back="1">返回本间</button>
        <button data-close="1">✕</button>
      </div>
    </div>
    <div id="r3-full-root" class="r3root"></div>
    <div class="r3f-bottom">
      <div class="r3f-areas" id="r3f-areas"></div>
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
      <p class="r3-movenote">键盘 <b>WASD</b> 走动 · 走到门前<b>点门</b>或按 <b>F</b> 开门</p>
    </div>`;

  // 全屏里也能一脚跨到更衣 / 淋浴 / 卫生间：13 个区域全摆在这一排，
  // 不用退出去、不用横滑，也不再只给训练区那几格。
  host.querySelector('#r3f-areas').innerHTML = GYM_AREAS.map(a =>
    `<button data-area="${a.id}"><i>${a.i}</i>${a.n}</button>`).join('');

  host.querySelectorAll('[data-area]').forEach(b => b.onclick = () => mountFullScene(b.dataset.area));
  host.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setFullView(b.dataset.view));
  host.querySelectorAll('[data-move]').forEach(b => b.onclick = () => { if (_r3FullInst) _r3FullInst.move(b.dataset.move); });
  host.querySelector('[data-back]').onclick = () => { close3D(false); App.go('/gym/room?id=' + r.id); };
  host.querySelector('[data-close]').onclick = () => close3D(true);

  mountFullScene(_r3SceneId || r.scene || 'strength');
}

function setFullView(v) {
  _r3FullView = v || 'fp';
  if (_r3FullInst) _r3FullInst.setView(_r3FullView);
  document.querySelectorAll('#r3-full [data-view]').forEach(x => x.classList.toggle('on', x.dataset.view === _r3FullView));
}

/** 全屏里换场景：只重建 3D 根部与标题，顶栏 / 底栏不动 */
function mountFullScene(sceneId) {
  const r = _r3FullRoom;
  const host = document.getElementById('r3-full');
  const rootEl = host && host.querySelector('#r3-full-root');
  if (!r || !rootEl || !sceneId) return;
  _r3FullScene = sceneId;

  const base = r.scene || 'strength';
  const isBase = sceneId === base;
  const t = host.querySelector('#r3f-title'), s = host.querySelector('#r3f-sub');
  if (t) t.textContent = isBase ? r.name : sceneLabel(sceneId);
  if (s) s.textContent = isBase ? `${r.floor} · ${r.area} · ${r.cap} 人` : `${r.floor} · 公共区域 · 同层可直达`;
  const back = host.querySelector('#r3f-back');
  if (back) back.style.display = isBase ? 'none' : '';
  host.querySelectorAll('[data-area]').forEach(b => b.classList.toggle('on', b.dataset.area === sceneId));

  if (_r3FullInst) { try { _r3FullInst.destroy(); } catch (e) { } _r3FullInst = null; }
  rootEl.innerHTML = '';
  rootEl._useWebGL = false;

  if (typeof Room3DWebGL !== 'undefined' && typeof THREE !== 'undefined' && typeof TexLib !== 'undefined') {
    try {
      _r3FullInst = Room3DWebGL.create(rootEl, { scene: sceneId, onHotspot: openHotspot });
      rootEl._useWebGL = !!_r3FullInst;
    } catch (e) {
      console.warn('WebGL 引擎初始化失败，回退 CSS 3D', e);
      rootEl._useWebGL = false;
    }
  }
  if (!rootEl._useWebGL) {
    _r3FullInst = Room3D.create(rootEl, sceneId);
    if (_r3FullInst) { try { _r3FullInst.goto('entry', false); } catch (e) { } }
  }
  setFullView(_r3FullView);

  const zones = (_r3FullInst && _r3FullInst.ZONES) || [];
  const zbox = host.querySelector('#r3f-zones');
  if (zbox) {
    zbox.innerHTML = zones.map((z, i) =>
      `<button class="${i === 0 ? 'on' : ''}" data-zone="${z.id}">${z.name}</button>`).join('');
    zbox.querySelectorAll('[data-zone]').forEach(b => b.onclick = () => {
      if (_r3FullInst) _r3FullInst.goto(b.dataset.zone, true);
      zbox.querySelectorAll('[data-zone]').forEach(x => x.classList.toggle('on', x === b));
    });
  }
}

/** sync：关掉全屏后，把页面里那块 3D 同步到全屏最后看的那间，
 *  否则退出后会「明明在看女更衣，页面上还是入口厅」。 */
function close3D(sync) {
  const host = document.getElementById('r3-full');
  if (!host) return;
  host.classList.remove('on');
  if (_r3FullInst) { try { _r3FullInst.destroy(); } catch (e) { } _r3FullInst = null; }
  const target = _r3FullScene;
  _r3FullRoom = null;
  if (sync !== false && target && _r3Room && target !== _r3SceneId && document.getElementById('r3-inline')) {
    switchScene(target);
  }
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
