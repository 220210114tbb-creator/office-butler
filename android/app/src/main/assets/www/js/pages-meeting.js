/* =========================================================================
   页面：会议室（V2.0 重做）
   -------------------------------------------------------------------------
   · 会议室不再是一张卡片列表，而是「先看楼层，再进房间」：
     楼层平面图标注会议室 / 男卫 / 女卫 / 休闲区 / 吸烟区，点一下就能进 3D
   · 五间会议室各自建模，尺寸、容纳人数、桌椅排布、多媒体设备都不同
   · 女卫 / 男卫 / 休闲区同样是第一视角，蹲便器、小便池、沙发布局都能看清
   ========================================================================= */

/* ------------------------------------------------------------ 会议室数据 */
const OFFICE_ROOMS = [
  {
    id: 'mt-star', name: '星辰厅', no: 'A-512', building: 'A 座', floor: 5,
    area: 42, cap: 12, layout: '董事式', dims: '7.2 × 5.8 × 3.0m',
    table: '4.6 × 1.5m 胡桃木长条桌，两侧各 5 座 + 两端各 1 座',
    devices: ['86" 触控一体机', '视频会议条', '吸顶麦 ×2', '吸顶音箱 ×4', '无线投屏', '电动卷帘', '磁性白板'],
    media: '4K 触控屏 · 4K 摄像头 · 360° 拾音 · 分区扩声',
    busy: ['09:00', '10:30', '14:00'],
    tone: '#E8B23C', emoji: '🏛'
  },
  {
    id: 'mt-sail', name: '远航厅', no: 'A-508', building: 'A 座', floor: 5,
    area: 28, cap: 8, layout: '长条桌', dims: '6.4 × 4.6 × 2.9m',
    table: '3.6 × 1.3m 长条桌，两侧各 4 座',
    devices: ['75" 商用电视', '120" 电动幕布', '吊装投影机', '视频会议条', '吸顶麦', '白板 1.8m'],
    media: '电视 + 投影双路 · 4200 流明激光 · 单麦覆盖全桌',
    busy: ['11:00', '15:30'],
    tone: '#5B9BD5', emoji: '⛵'
  },
  {
    id: 'mt-idea', name: '灵感舱', no: 'A-1208', building: 'A 座', floor: 12,
    area: 18, cap: 6, layout: '圆桌 + 沙发角', dims: '4.6 × 3.8 × 2.9m',
    table: '⌀1.56m 圆桌 4 座 + 2 人沙发 + 懒人沙发',
    devices: ['65" 移动电视', '软木墙 3.5m', '可移动白板', '轨道灯', '木地板'],
    media: '移动屏随处投 · 整面软木随手钉',
    busy: ['13:30'],
    tone: '#7BAE7F', emoji: '💡'
  },
  {
    id: 'mt-hall', name: '报告厅', no: 'A-101', building: 'A 座', floor: 1,
    area: 180, cap: 60, layout: '剧院式', dims: '16 × 12 × 4.2m',
    table: '6 排 × 10 座剧院式，中间 2.4m 过道，排距 1.05m',
    devices: ['LED 大屏 6.4×3.4m', '侧屏 ×2', '舞台', '讲台', '灯光桁架', '直播摄像机', '返送音箱'],
    media: 'P2.5 小间距 LED · 双画面 · 4K 直播推流 · 7 只 LED 聚光',
    busy: ['16:00'],
    tone: '#C4713F', emoji: '🎤'
  },
  {
    id: 'mt-pod', name: '协作舱', no: 'B-306', building: 'B 座', floor: 3,
    area: 10, cap: 3, layout: '站立式', dims: '3.2 × 2.6 × 2.6m',
    table: '1.8 × 0.75m 站立高脚桌 + 3 张高脚凳',
    devices: ['27" 便携屏', '会议摄像头', '玻璃白板墙', '吸音墙', '独立空调'],
    media: '插电即用 · 支持横竖屏 · 隔音 32dB',
    busy: ['09:30', '15:00'],
    tone: '#9A7ED0', emoji: '🎧'
  }
];

function roomById(id) {
  for (let i = 0; i < OFFICE_ROOMS.length; i++) if (OFFICE_ROOMS[i].id === id) return OFFICE_ROOMS[i];
  return null;
}

/* ------------------------------------------------------------ 楼层平面图
   坐标单位：米。w × d 是整层外轮廓。 */
const FLOOR_PLANS = {
  'A-1': {
    building: 'A 座', floor: 1, label: 'A 座 1F', w: 46, d: 26,
    rooms: [
      { t: 'lobby', label: '大堂', emoji: '🏢', x: 2, z: 2, w: 16, d: 12 },
      { t: 'meeting', label: '报告厅 A-101', emoji: '🎤', x: 20, z: 2, w: 16, d: 12, go: 'mt-hall' },
      { t: 'lift', label: '电梯', emoji: '⇕', x: 37.5, z: 3, w: 4.5, d: 6 },
      { t: 'office', label: '前台 / 访客', emoji: '🙋', x: 2, z: 15.5, w: 7, d: 7 },
      { t: 'office', label: '快递驿站', emoji: '📦', x: 10, z: 15.5, w: 7, d: 7 },
      { t: 'wc-m', label: '男卫', emoji: '♂', x: 19, z: 16, w: 5, d: 6 },
      { t: 'wc-f', label: '女卫', emoji: '♀', x: 25, z: 16, w: 5, d: 6 },
      { t: 'lounge', label: '休闲区', emoji: '☕', x: 31.5, z: 15.5, w: 7.5, d: 7, go: 'lounge' },
      { t: 'smoking', label: '吸烟区', emoji: '烟', x: 40, z: 16.5, w: 5, d: 7 }
    ]
  },
  'A-5': {
    building: 'A 座', floor: 5, label: 'A 座 5F', w: 46, d: 26,
    rooms: [
      { t: 'meeting', label: '星辰厅 A-512', emoji: '🏛', x: 5, z: 2, w: 7.2, d: 5.8, go: 'mt-star' },
      { t: 'meeting', label: '远航厅 A-508', emoji: '⛵', x: 13.5, z: 2, w: 6.4, d: 4.6, go: 'mt-sail' },
      { t: 'office', label: '开放办公区', emoji: '💻', x: 21, z: 2, w: 19, d: 8 },
      { t: 'lift', label: '电梯', emoji: '⇕', x: 1.5, z: 14, w: 3.5, d: 4 },
      { t: 'stairs', label: '楼梯', emoji: '≣', x: 1.5, z: 19, w: 3.5, d: 4 },
      { t: 'wc-f', label: '女卫', emoji: '♀', x: 8, z: 14.6, w: 8, d: 6, go: 'wc-female' },
      { t: 'wc-m', label: '男卫', emoji: '♂', x: 17, z: 14.6, w: 8, d: 5.5, go: 'wc-male' },
      { t: 'lounge', label: '休闲区', emoji: '☕', x: 26, z: 14.6, w: 9, d: 7, go: 'lounge' },
      { t: 'smoking', label: '吸烟区', emoji: '烟', x: 36, z: 15, w: 8, d: 6 }
    ]
  },
  'A-12': {
    building: 'A 座', floor: 12, label: 'A 座 12F', w: 46, d: 26,
    rooms: [
      { t: 'meeting', label: '灵感舱 A-1208', emoji: '💡', x: 6, z: 2, w: 4.6, d: 3.8, go: 'mt-idea' },
      { t: 'office', label: '研发办公区 A', emoji: '💻', x: 12, z: 2, w: 18, d: 9 },
      { t: 'office', label: '研发办公区 B', emoji: '💻', x: 31, z: 2, w: 11, d: 9 },
      { t: 'lift', label: '电梯', emoji: '⇕', x: 4, z: 15, w: 4, d: 4 },
      { t: 'wc-m', label: '男卫', emoji: '♂', x: 14, z: 15, w: 5, d: 5.5 },
      { t: 'wc-f', label: '女卫', emoji: '♀', x: 20, z: 15, w: 5, d: 5.5 },
      { t: 'lounge', label: '休闲区', emoji: '☕', x: 27, z: 15, w: 9, d: 7, go: 'lounge' },
      { t: 'smoking', label: '吸烟区', emoji: '烟', x: 37, z: 15, w: 7, d: 6 }
    ]
  },
  'B-3': {
    building: 'B 座', floor: 3, label: 'B 座 3F', w: 46, d: 26,
    rooms: [
      { t: 'meeting', label: '协作舱 B-306', emoji: '🎧', x: 5, z: 2, w: 3.2, d: 2.6, go: 'mt-pod' },
      { t: 'office', label: '产品与设计', emoji: '💻', x: 10, z: 2, w: 28, d: 8 },
      { t: 'lift', label: '电梯', emoji: '⇕', x: 2, z: 14, w: 4, d: 4 },
      { t: 'wc-f', label: '女卫', emoji: '♀', x: 10, z: 14, w: 5, d: 5.5 },
      { t: 'wc-m', label: '男卫', emoji: '♂', x: 16, z: 14, w: 5, d: 5.5 },
      { t: 'lounge', label: '休闲区', emoji: '☕', x: 23, z: 14, w: 9, d: 7, go: 'lounge' },
      { t: 'smoking', label: '吸烟区', emoji: '烟', x: 33, z: 14, w: 7, d: 6 }
    ]
  }
};

const FLOOR_KEYS = { 'A': ['A-1', 'A-5', 'A-12'], 'B': ['B-3'] };

let _mtBuilding = 'A';
let _mtFloor = 'A-5';
let _mt3d = null;          // 当前 3D 实例
let _mtCur = null;         // 当前场景 spec
let _mtPress = null;       // 方向键长按计时器

/* ------------------------------------------------------------ 平面图 SVG */
const FILL = {
  meeting: '#F6D488', office: '#DCE7EE', lounge: '#A9D6B0', smoking: '#D9B9A6',
  'wc-m': '#9CC4E0', 'wc-f': '#F0AFBF', lift: '#D6D2C8', stairs: '#E6DFD0',
  lobby: '#F3EBD8'
};
const STROKE = {
  meeting: '#C99A2E', office: '#A9BECB', lounge: '#6FA87A', smoking: '#B08A72',
  'wc-m': '#6E9CC0', 'wc-f': '#CE7F93', lift: '#B3AEA3', stairs: '#C9C0AC',
  lobby: '#D9C9A6'
};
const TYPE_NAME = {
  meeting: '会议室', office: '办公区', lounge: '休闲区', smoking: '吸烟区',
  'wc-m': '男卫', 'wc-f': '女卫', lift: '电梯', stairs: '楼梯', lobby: '大堂'
};

function planSVG(plan) {
  const w = plan.w, d = plan.d;
  let s = '<svg class="plan-svg" viewBox="-1 -1 ' + (w + 2) + ' ' + (d + 2) + '" preserveAspectRatio="xMidYMid meet">';
  /* 外轮廓 */
  s += '<rect x="0" y="0" width="' + w + '" height="' + d + '" rx="0.6" fill="#FBF7EC" stroke="#D8CDB8" stroke-width="0.22"/>';
  /* 走廊（按楼层大致位置画一条） */
  const corr = plan.floor === 1 ? null : [4, 11.2, 42, 13.6];
  if (corr) {
    s += '<rect x="' + corr[0] + '" y="' + corr[1] + '" width="' + (corr[2] - corr[0]) +
      '" height="' + (corr[3] - corr[1]) + '" rx="0.25" fill="#F4EEE0" stroke="#E0D6C2" stroke-width="0.14"/>';
    s += '<text x="' + (corr[0] + 1.2) + '" y="' + (corr[1] + 1.62) + '" font-size="0.85" fill="#B6A98F">走廊</text>';
  }

  plan.rooms.forEach(function (r) {
    const clickable = !!r.go;
    s += '<g class="plan-room' + (clickable ? ' can' : '') + '"' +
      (clickable ? ' data-act="mt3d" data-go="' + r.go + '"' : '') + '>';
    s += '<rect x="' + r.x + '" y="' + r.z + '" width="' + r.w + '" height="' + r.d +
      '" rx="0.28" fill="' + FILL[r.t] + '" stroke="' + STROKE[r.t] + '" stroke-width="' +
      (r.t === 'meeting' ? 0.24 : 0.14) + '"/>';

    const cx = r.x + r.w / 2, cy = r.z + r.d / 2;
    /* 名称与房号拆两行；字号按格子宽度收缩，保证不出框 */
    const parts = r.label.split(' ');
    const line1 = parts[0];
    const line2 = parts[1] || '';
    const fit = function (txt, maxW, want) {
      if (!txt) return 0;
      return Math.min(want, maxW / (txt.length * 0.98));
    };
    const maxW = r.w - 0.9;

    if (r.d >= 4.2) {
      const fs1 = fit(line1, maxW, 1.12);
      const fs2 = fit(line2, maxW, 0.92);
      const has2 = !!line2;
      const showGo = clickable && r.d >= 5.2;
      let y = cy - (showGo ? 1.25 : 0.75);
      s += '<text x="' + cx + '" y="' + (y - (fs1 + 0.55)) + '" text-anchor="middle" font-size="1.25">' + r.emoji + '</text>';
      y += fs1;
      s += '<text x="' + cx + '" y="' + y + '" text-anchor="middle" font-size="' + fs1.toFixed(2) +
        '" font-weight="700" fill="#4A443A">' + line1 + '</text>';
      if (has2) {
        y += fs2 + 0.22;
        s += '<text x="' + cx + '" y="' + y + '" text-anchor="middle" font-size="' + fs2.toFixed(2) +
          '" font-weight="700" fill="#6E6455">' + line2 + '</text>';
      }
      if (showGo) {
        s += '<text x="' + cx + '" y="' + (y + 1.12) + '" text-anchor="middle" font-size="0.78" fill="#8A7A56">点我进 3D ›</text>';
      }
    } else {
      /* 小房间：只放图标 */
      s += '<text x="' + cx + '" y="' + (cy + 0.45) + '" text-anchor="middle" font-size="1.35">' + r.emoji + '</text>';
      if (r.w >= 3.6) {
        const fs = fit(line1, r.w - 0.5, 0.78);
        s += '<text x="' + cx + '" y="' + (cy + 1.75) + '" text-anchor="middle" font-size="' + fs.toFixed(2) +
          '" font-weight="700" fill="#4A443A">' + line1 + '</text>';
      }
    }
    s += '</g>';
  });
  s += '</svg>';
  return s;
}

/* ------------------------------------------------------------ 布局缩略图 */
function layoutIcon(layout, tone) {
  const c = tone || '#E8B23C';
  let inner = '';
  if (layout === '董事式' || layout === '长条桌') {
    inner = '<rect x="18" y="26" width="44" height="16" rx="4" fill="' + c + '" opacity=".9"/>' +
      [22, 30, 38, 46, 54].map(function (x) {
        return '<rect x="' + (x - 3) + '" y="15" width="6" height="8" rx="2" fill="#B9C2C9"/>' +
          '<rect x="' + (x - 3) + '" y="45" width="6" height="8" rx="2" fill="#B9C2C9"/>';
      }).join('') +
      '<rect x="8" y="27" width="8" height="6" rx="2" fill="#B9C2C9"/>' +
      '<rect x="64" y="27" width="8" height="6" rx="2" fill="#B9C2C9"/>';
  } else if (layout === '圆桌 + 沙发角') {
    inner = '<circle cx="30" cy="34" r="14" fill="' + c + '" opacity=".9"/>' +
      '<circle cx="30" cy="13" r="4" fill="#B9C2C9"/><circle cx="30" cy="55" r="4" fill="#B9C2C9"/>' +
      '<circle cx="9" cy="34" r="4" fill="#B9C2C9"/><circle cx="51" cy="34" r="4" fill="#B9C2C9"/>' +
      '<rect x="56" y="42" width="18" height="9" rx="3" fill="#9FB6A6"/>';
  } else if (layout === '剧院式') {
    inner = '<rect x="20" y="8" width="40" height="7" rx="2" fill="' + c + '"/>';
    for (let r = 0; r < 4; r++) {
      for (let i = 0; i < 6; i++) {
        inner += '<rect x="' + (18 + i * 8) + '" y="' + (21 + r * 9) + '" width="6" height="6" rx="1.6" fill="#B9C2C9"/>';
      }
    }
  } else {
    inner = '<rect x="22" y="28" width="36" height="12" rx="3" fill="' + c + '"/>' +
      '<circle cx="30" cy="52" r="4" fill="#B9C2C9"/><circle cx="40" cy="52" r="4" fill="#B9C2C9"/>' +
      '<circle cx="50" cy="52" r="4" fill="#B9C2C9"/>';
  }
  return '<svg viewBox="0 0 80 70" class="mtl-icon">' + inner + '</svg>';
}

/* ============================================================ 页面 */
PAGES.meeting = {
  view(sub, q) {
    if (sub === 'room') return roomView(q);
    return listView();
  }
};

function listView() {
  const s = Store.s;
  const plan = FLOOR_PLANS[_mtFloor] || FLOOR_PLANS['A-5'];
  const rooms = OFFICE_ROOMS.filter(function (r) {
    return r.building === plan.building && r.floor === plan.floor;
  });
  const floors = FLOOR_KEYS[plan.building.charAt(0)] || [];
  const titles = { meeting: '会议室', 'wc-m': '男卫', 'wc-f': '女卫', lounge: '休闲区', smoking: '吸烟区' };

  return {
    html: `
      <div class="page">
        ${navBar('会议室', { sub: plan.label })}
        <div class="chips">
          ${['今天', '明天', '后天'].map(d => `<button class="${d === _meetDate ? 'on' : ''}" data-act="meetDate" data-v="${d}">${d}</button>`).join('')}
        </div>
        <div class="wrap">

          <div class="mtb-row">
            ${['A', 'B'].map(b => `<button class="mtb ${b === plan.building[0] ? 'on' : ''}" data-act="mtBuilding" data-v="${b}">${b} 座</button>`).join('')}
            <div class="grow"></div>
            <span class="f11 sub">共 ${OFFICE_ROOMS.length} 间会议室</span>
          </div>
          <div class="chips mt-floor">
            ${floors.map(k => `<button class="${k === _mtFloor ? 'on' : ''}" data-act="mtFloor" data-v="${k}">${k.split('-')[1]}F</button>`).join('')}
          </div>

          <div class="card plan-card">
            <div class="between" style="margin-bottom:8px">
              <div class="b8 f13">${plan.label} 平面图</div>
              <span class="f11 sub">点彩色区域进 3D</span>
            </div>
            ${planSVG(plan)}
            <div class="plan-legend">
              ${['meeting', 'lounge', 'wc-f', 'wc-m', 'smoking', 'office'].map(t =>
                `<span class="pl-item"><i style="background:${FILL[t]};border-color:${STROKE[t]}"></i>${TYPE_NAME[t]}</span>`).join('')}
            </div>
          </div>

          ${rooms.length ? `
          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">本层会议室</div>
          ${rooms.map(roomCard).join('')}` : `
          <div class="card" style="margin-top:14px">
            <div class="f12 b8">这一层没有会议室</div>
            <div class="f11 sub" style="margin-top:6px">切到 A 座 1F / 5F / 12F 或 B 座 3F 看看；平面图上的女卫、休闲区也能直接点进 3D。</div>
          </div>`}

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">公共区域（A 座 5F）</div>
          <div class="pub-grid">
            ${pubCard('wc-female', '女卫生间', '♀', '#F0AFBF', '6 蹲位 + 无障碍 + 化妆台')}
            ${pubCard('wc-male', '男卫生间', '♂', '#9CC4E0', '6 小便池 + 4 隔间')}
            ${pubCard('lounge', '休闲区', '☕', '#A9D6B0', '沙发区 / 吧台 / 书架 / 窗边卡座')}
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">我的预订</div>
          <div class="card" style="padding:4px 14px">
            ${s.meetings.length ? s.meetings.map(m => `
              <div class="row">
                <div class="thumb" style="background:#EFEDFB">🏛️</div>
                <div class="grow"><div class="t f13">${m.room}</div><div class="s">${m.date} ${m.slot} · ${m.purpose || '未填写用途'}</div></div>
                <span class="chip green">已预订</span>
              </div>`).join('') : `<div class="empty" style="padding:22px 0">${Mascot.empty()}<div>还没有预订会议室</div></div>`}
          </div>

          <div class="card mnote">
            <div class="f11 b8" style="color:#8A7A56">怎么用</div>
            <div class="f11 sub" style="margin-top:6px;line-height:1.75">
              · 平面图上的彩色区域都能点，直接进第一视角看房间<br>
              · 会议室卡里可以看到面积、容纳人数、桌椅排布与全部多媒体设备<br>
              · 3D 里拖屏幕环视、按方向键走动；顶部胶囊可切机位，右上角能切俯视布局
            </div>
          </div>
        </div>
      </div>`,
    mount() {
      if (_mt3d) { try { _mt3d.destroy(); } catch (e) { } _mt3d = null; }
    }
  };
}

function roomCard(r) {
  return `
    <div class="mcard">
      <div class="mcard-top">
        <div class="mcard-thumb" data-act="mt3d" data-go="${r.id}" style="background:${r.tone}1A;border-color:${r.tone}44">
          ${layoutIcon(r.layout, r.tone)}
        </div>
        <div class="grow">
          <div class="mcard-title">
            <b>${r.name}</b>
            <span class="mtag" style="background:${r.tone}22;color:${r.tone}">${r.no}</span>
          </div>
          <div class="mcard-sub">${r.building} ${r.floor}F · ${r.area}㎡ · <b>${r.cap} 人</b> · ${r.layout}</div>
          <div class="mcard-sub2">${r.dims} · ${r.table}</div>
        </div>
      </div>
      <div class="mcard-dev">
        ${r.devices.slice(0, 4).map(d => `<span class="dev-chip">${d}</span>`).join('')}
        ${r.devices.length > 4 ? `<span class="dev-chip more">+${r.devices.length - 4}</span>` : ''}
      </div>
      <div class="mcard-foot">
        <button class="btn sm ghost" data-act="mt3d" data-go="${r.id}">👁 3D 预览</button>
        <button class="btn sm" data-act="mtSlots" data-v="${r.id}">选时段预订</button>
      </div>
      <div class="mcard-slots" id="ms-${r.id}" style="display:none">
        ${SLOTS.map(t => {
    const busy = r.busy && r.busy.indexOf(t) >= 0;
    return `<button ${busy ? 'disabled' : ''} data-act="bookRoom" data-room="${r.name}" data-slot="${t}"
            class="mslot ${busy ? 'busy' : ''}">${t.slice(0, 5)}</button>`;
  }).join('')}
      </div>
    </div>`;
}

function pubCard(id, name, ico, tone, desc) {
  return `
    <button class="pub-card" data-act="mt3d" data-go="${id}">
      <span class="pub-ico" style="background:${tone}33;color:${tone}">${ico}</span>
      <b>${name}</b>
      <small>${desc}</small>
      <span class="pub-go">进 3D ›</span>
    </button>`;
}

/* ------------------------------------------------------------ 3D 详情 */
function roomView(q) {
  const id = (q && q.id) || 'mt-star';
  const meta = roomById(id);
  const isRoom = !!meta;
  const label = isRoom ? (meta.name + ' ' + meta.no) : (OfficeScenes.LABELS[id] || '空间预览');
  const sub = isRoom ? (meta.building + ' ' + meta.floor + 'F') : 'A 座 5F';

  const facts = isRoom
    ? [
      { k: '面积', v: meta.area + '㎡' },
      { k: '容纳', v: meta.cap + ' 人' },
      { k: '布局', v: meta.layout },
      { k: '层高', v: meta.dims.split('×')[2].trim() }
    ]
    : [
      { k: '位置', v: id === 'lounge' ? 'A 座 5F 东侧' : 'A 座 5F 中部' },
      { k: '类型', v: id === 'lounge' ? '公共休闲' : '公共卫生间' },
      { k: '视高', v: '1.62m' }
    ];

  const chips = isRoom ? meta.devices : ['第一视角', '可环视', '可走动', '热点标注'];

  return {
    tab: false,
    html: `
      <div class="page no-tab o3-page">
        <div class="o3-stage" id="o3-stage"></div>

        <div class="o3-top">
          <button class="o3-back" data-act="back" aria-label="返回">${Icon.back}</button>
          <div class="o3-title"><b>${label}</b><span>${sub}${isRoom ? ' · ' + meta.dims : ''}</span></div>
          <button class="o3-mode" data-act="o3Mode">俯视</button>
        </div>

        <div class="o3-zones" id="o3-zones"></div>

        <div class="o3-mini"><canvas id="o3-mini"></canvas></div>

        <div class="o3-dpad">
          <button data-move="f" class="d-up">▲</button>
          <button data-move="l" class="d-left">◀</button>
          <button data-move="b" class="d-down">▼</button>
          <button data-move="r" class="d-right">▶</button>
        </div>

        <div class="o3-sheet">
          <div class="o3-facts">
            ${facts.map(f => `<div class="of"><b>${f.v}</b><span>${f.k}</span></div>`).join('')}
          </div>
          ${isRoom ? `<div class="o3-media">${meta.media}</div>` : ''}
          <div class="o3-chips">${chips.map(c => `<span>${c}</span>`).join('')}</div>
          ${isRoom ? `<div class="o3-table">桌椅排布：${meta.table}</div>` : ''}
        </div>
      </div>`,
    mount() {
      mountOffice(id);
    }
  };
}

function mountOffice(id) {
  const stage = document.getElementById('o3-stage');
  const zoneBox = document.getElementById('o3-zones');
  if (!stage) return;

  if (_mt3d) { try { _mt3d.destroy(); } catch (e) { } _mt3d = null; }
  _mtCur = null;

  if (typeof THREE === 'undefined' || typeof Office3D === 'undefined' || !Office3D.available()) {
    stage.innerHTML = `<div class="o3-fail">
      <div style="font-size:34px">🧊</div>
      <b>这台设备暂时开不了 3D</b>
      <span>需要支持 WebGL 的浏览器；下面的房间信息仍然可以看。</span>
    </div>`;
    return;
  }

  let spec = null;
  try {
    spec = OfficeScenes.build(id);
  } catch (err) {
    console.error(err);
  }
  if (!spec) {
    stage.innerHTML = '<div class="o3-fail"><b>场景还没建好</b><span>换一间看看</span></div>';
    return;
  }
  _mtCur = spec;

  try {
    _mt3d = Office3D.create(stage, {
      spec: spec,
      minimap: document.getElementById('o3-mini'),
      onHotspot: showHotspot
    });
  } catch (err) {
    console.error(err);
    stage.innerHTML = '<div class="o3-fail"><b>3D 初始化失败</b><span>' + (err && err.message ? err.message : '') + '</span></div>';
    return;
  }

  /* 机位胶囊 */
  if (zoneBox) {
    zoneBox.innerHTML = spec.zones.map(function (z, i) {
      return '<button class="o3z' + (i === 0 ? ' on' : '') + '" data-act="o3Zone" data-v="' + z.id + '">' + z.name + '</button>';
    }).join('');
  }

  /* 方向键长按 */
  const dpad = stage.parentNode.querySelector('.o3-dpad');
  if (dpad && !dpad._bound) {
    dpad._bound = true;
    dpad.querySelectorAll('[data-move]').forEach(function (b) {
      const dir = b.dataset.move;
      let t = null;
      const start = function (e) {
        e.preventDefault();
        if (_mt3d) _mt3d.move(dir);
        if (t) clearInterval(t);
        t = setInterval(function () { if (_mt3d) _mt3d.move(dir); }, 110);
        _mtPress = t;
      };
      const stop = function () { if (t) clearInterval(t); t = null; _mtPress = null; };
      b.addEventListener('pointerdown', start);
      b.addEventListener('pointerup', stop);
      b.addEventListener('pointerleave', stop);
      b.addEventListener('pointercancel', stop);
    });
  }
}

function showHotspot(h) {
  UI.sheet(`
    <h3>${h.name}</h3>
    <p class="desc">${h.desc || ''}</p>
    <button class="btn block" data-close="1" onclick="UI.closeSheet()">知道了</button>`);
}

/* ------------------------------------------------------------ 动作 */
ACT.mtBuilding = function (el) {
  _mtBuilding = el.dataset.v;
  const keys = FLOOR_KEYS[_mtBuilding] || [];
  if (keys.indexOf(_mtFloor) < 0) _mtFloor = keys[0];
  App.refresh(true);
};

ACT.mtFloor = function (el) {
  _mtFloor = el.dataset.v;
  App.refresh(true);
};

ACT.mtSlots = function (el) {
  const box = document.getElementById('ms-' + el.dataset.v);
  if (!box) return;
  const open = box.style.display !== 'none';
  box.style.display = open ? 'none' : 'grid';
  el.textContent = open ? '选时段预订' : '收起时段';
};

ACT.mt3d = function (el) {
  App.go('/meeting/room?id=' + el.dataset.go);
};

ACT.o3Zone = function (el) {
  if (!_mt3d) return;
  _mt3d.goto(el.dataset.v);
  document.querySelectorAll('.o3z').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};

ACT.o3Mode = function (el) {
  if (!_mt3d) return;
  const plan = _mt3d.getMode() !== 'plan';
  _mt3d.setMode(plan ? 'plan' : 'fp');
  el.textContent = plan ? '第一视角' : '俯视';
  el.classList.toggle('on', plan);
  const zs = document.getElementById('o3-zones');
  if (zs) zs.classList.toggle('hide', plan);
};
