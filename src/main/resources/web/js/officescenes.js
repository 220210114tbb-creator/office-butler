/* =========================================================================
   办公小管家 · 办公空间场景集（全新）
   -------------------------------------------------------------------------
   8 个可直接进第一视角的场景：
     mt-star  星辰厅 A-512   7.2×5.8m  12 人  董事长桌 · 86"触控一体机
     mt-sail  远航厅 A-508   6.4×4.6m   8 人  长条桌 · 75"电视 + 投影幕
     mt-idea  灵感舱 A-1208  4.6×3.8m   6 人  圆桌 + 沙发角 · 软木墙
     mt-hall  报告厅 A-101  16×12m     60 人  剧院式 · LED 大屏 + 舞台
     mt-pod   协作舱 B-306   3.2×2.6m   3 人  站立高脚桌 · 吸音墙
     wc-female 女卫 A-5F     8×6m            6 蹲位 + 无障碍 + 化妆台
     wc-male   男卫 A-5F     8×5.5m          6 小便池 + 4 隔间
     lounge    休闲区 A-5F   9×7m            沙发区 / 吧台 / 书架 / 窗边卡座
   每个场景产出：
     group 几何  bounds 可行走边界  obstacles 碰撞盒  zones 机位
     hotspots 标注点  lampPoints 补光位  h 层高  eye 视高
   ========================================================================= */

const OfficeScenes = (function () {
  'use strict';

  let K = null;
  const LABELS = {
    'mt-star': '星辰厅 A-512',
    'mt-sail': '远航厅 A-508',
    'mt-idea': '灵感舱 A-1208',
    'mt-hall': '报告厅 A-101',
    'mt-pod': '协作舱 B-306',
    'wc-female': '女卫生间 A-5F',
    'wc-male': '男卫生间 A-5F',
    'lounge': '休闲区 A-5F'
  };

  function init(kit) { K = kit; K.init(); }

  /* ------------------------------------------------------------ 工具 */
  function zone(id, name, x, z, tx, tz, pitch, eye) {
    return {
      id: id, name: name,
      pos: [x, eye || 1.62, z],
      yaw: Math.atan2(-(tx - x), -(tz - z)),
      pitch: pitch == null ? -0.05 : pitch,
      eye: eye || 0            // 0 = 用场景默认视高
    };
  }

  function lookYaw(x, z, tx, tz) {
    return Math.atan2(-(tx - x), -(tz - z));
  }

  /** 矩形房间：地 / 顶 / 四墙（可开窗开门） */
  function room4(w, d, h, o) {
    o = o || {};
    const g = new THREE.Group();
    const hw = w / 2, hd = d / 2;
    const wallMat = o.wallMat || K.M('wallPaint', { color: 0xF3F0E9, r: 0.93 });
    const floorMat = o.floorMat;
    const edges = {
      n: [-hw, -hd, hw, -hd],
      s: [hw, hd, -hw, hd],
      w: [-hw, hd, -hw, -hd],
      e: [hw, -hd, hw, hd]
    };

    g.add(K.floorSlab(w, d, floorMat));
    if (o.ceil === 'plain') g.add(K.ceilSlab(w, d, h, K.M('ceilPlain', { color: 0xF7F5F0, r: 0.96 })));
    else g.add(K.ceilGrid(w, d, h, 1.2));

    ['n', 's', 'w', 'e'].forEach(function (side) {
      const e = edges[side];
      const len = Math.hypot(e[2] - e[0], e[3] - e[1]);
      const ux = (e[2] - e[0]) / len, uz = (e[3] - e[1]) / len;
      const ryWall = Math.atan2(ux, uz);
      const ryDoor = Math.atan2(-uz, ux);
      const ops = [];

      if (o.door && o.door.side === side) {
        ops.push({ at: o.door.at, w: o.door.w || 0.95, bottom: 0, top: 2.1 });
      }
      if (o.win && o.win.side === side) {
        const ww = o.win.w || len * 0.7;
        ops.push({ at: o.win.at == null ? 0.5 : o.win.at, w: ww, bottom: 0.12, top: o.win.top || (h - 0.34) });
      }
      g.add(K.wallRun(e[0], e[1], e[2], e[3], h, { mat: wallMat, openings: ops }));

      if (o.door && o.door.side === side) {
        const t = o.door.at;
        g.add(K.doorway(e[0] + ux * len * t, e[1] + uz * len * t, ryDoor, {
          w: o.door.w || 0.95, open: o.door.open == null ? -0.55 : o.door.open
        }));
      }
      if (o.win && o.win.side === side) {
        const t = o.win.at == null ? 0.5 : o.win.at;
        const ww = o.win.w || len * 0.7;
        const s0 = Math.max(0, t * len - ww / 2), s1 = Math.min(len, t * len + ww / 2);
        g.add(K.glassRun(e[0] + ux * s0, e[1] + uz * s0, e[0] + ux * s1, e[1] + uz * s1, h,
          { bottom: 0.12, top: o.win.top || (h - 0.34) }));
      }
    });
    return g;
  }

  /** 报告厅用的简易座椅（比办公椅省 3/4 的面数） */
  function audSeat(x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const fab = K.M('audFab', { color: o.color || 0x5A6672, r: 0.94, map: K.TEX.fabric, rep: [1.2, 1.2] });
    const metal = K.M('audMetal', { color: 0x3A4149, r: 0.42, m: 0.55 });
    g.add(K.rbox(0.50, 0.09, 0.46, 0.04, fab, 0, 0.44, 0));
    const bk = K.rbox(0.48, 0.42, 0.10, 0.04, fab, 0, 0.70, -0.20);
    bk.rotation.x = -0.10;
    g.add(bk);
    g.add(K.B(0.06, 0.44, 0.06, metal, 0, 0.22, -0.16));
    g.add(K.B(0.48, 0.05, 0.40, metal, 0, 0.20, 0.02));
    /* 扶手 */
    g.add(K.B(0.05, 0.05, 0.36, metal, -0.26, 0.56, 0.02));
    g.add(K.B(0.05, 0.05, 0.36, metal, 0.26, 0.56, 0.02));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /* =====================================================================
     1. 星辰厅 A-512 —— 董事会议室
     ===================================================================== */
  function mtStar() {
    const W = 7.2, D = 5.8, H = 3.0;
    const g = new THREE.Group();
    const obst = [];

    g.add(room4(W, D, H, {
      floorMat: K.M('carpet5', { color: 0xB8C0C6, map: K.TEX.carpet, rep: [W / 2, D / 2], r: 0.96 }),
      win: { side: 's', at: 0.5, w: 4.4, top: 2.62 },
      door: { side: 'e', at: 0.80, w: 1.0 }
    }));

    /* 地毯 */
    g.add(K.rug(4.2, 2.6, 0, 0.15, 0x6E7A82));

    /* 长条会议桌 + 12 椅 */
    g.add(K.tableLong(4.6, 1.5, 0, 0.10));
    obst.push([-2.35, -0.68, 2.35, 0.88]);

    [-1.8, -0.9, 0, 0.9, 1.8].forEach(function (x) {
      g.add(K.chair(x, -0.92, 0));                 // 北侧，面朝 +Z
      g.add(K.chair(x, 1.12, Math.PI));            // 南侧，面朝 -Z
    });
    g.add(K.chair(-2.72, 0.10, Math.PI / 2));      // 西端，面朝 +X
    g.add(K.chair(2.72, 0.10, -Math.PI / 2));      // 东端，面朝 -X
    obst.push([-2.20, -1.26, 2.20, -0.58]);        // 北侧一排座椅
    obst.push([-2.20, 0.78, 2.20, 1.46]);          // 南侧一排座椅
    obst.push([-3.02, -0.28, -2.42, 0.48]);        // 西端椅
    obst.push([2.42, -0.28, 3.02, 0.48]);          // 东端椅

    /* 主墙（西端，长桌主位正对）：86" 触控一体机 + 视频会议条 + 设备柜 */
    const tvY = 1.62, tvX = -W / 2 + 0.10, tvZ = 0.10;
    g.add(K.screenTV(1.92, tvX, tvY, tvZ, Math.PI / 2));
    g.add(K.videoBar(1.10, tvX + 0.01, tvY + 0.70, tvZ, Math.PI / 2));
    g.add(K.cabinet(1.7, -W / 2 + 0.32, tvZ, Math.PI / 2, { color: 0xE6E1D6 }));
    obst.push([-W / 2, tvZ - 0.85, -W / 2 + 0.60, tvZ + 0.85]);

    /* 北墙：白板 + 茶水边柜 */
    g.add(K.whiteboard(1.7, 1.55, 1.52, -D / 2 + 0.08, 0));
    g.add(K.cabinet(1.6, -1.55, -D / 2 + 0.30, 0));
    obst.push([-2.35, -D / 2, -0.75, -D / 2 + 0.58]);

    /* 东墙：门牌 + 状态屏 + 时钟 */
    g.add(K.signPlate('A-512', W / 2 - 0.02, 1.72, 1.62, -Math.PI / 2));
    g.add(K.screenTV(0.34, W / 2 - 0.06, 1.48, 2.30, -Math.PI / 2, { blank: true }));
    g.add(K.wallClock(0, 2.30, D / 2 - 0.10, Math.PI));

    /* 吊顶：6 盏灯盘 + 2 个风口 + 吸顶麦 2 + 音箱 4 */
    const lights = [[-2.0, -1.5], [0, -1.5], [2.0, -1.5], [-2.0, 1.5], [0, 1.5], [2.0, 1.5]];
    lights.forEach(function (p) { g.add(K.lightPanel(p[0], p[1], H - 0.03)); });
    g.add(K.acVent(-2.6, 0, H - 0.05, 1.1));
    g.add(K.acVent(2.6, 0, H - 0.05, 1.1));
    g.add(K.ceilingMic(-1.05, -0.30, H - 0.07));
    g.add(K.ceilingMic(1.05, 0.60, H - 0.07));
    [[-2.7, -1.9], [2.7, -1.9], [-2.7, 2.1], [2.7, 2.1]].forEach(function (p) {
      g.add(K.speakerCeil(p[0], p[1], H - 0.07));
    });

    /* 电窗帘 / 绿植 / 花瓶 / 垃圾桶 */
    g.add(K.curtain(4.3, 0, 2.32, D / 2 - 0.10, Math.PI, { h: 2.1 }));
    g.add(K.plantBig(-W / 2 + 0.55, D / 2 - 0.55, { h: 1.55 }));
    g.add(K.plantBig(W / 2 - 0.55, -D / 2 + 0.70, { h: 1.35 }));
    g.add(K.trashBin(W / 2 - 0.42, 1.05));
    g.add(K.plantSmall(0, 0.78, 0.55));

    return {
      id: 'mt-star', title: '星辰厅 A-512', h: H,
      group: g,
      bounds: { x: [-W / 2 + 0.22, W / 2 - 0.22], z: [-D / 2 + 0.22, D / 2 - 0.22] },
      obstacles: obst,
      lampPoints: [{ x: -1.6, z: -1.2, i: 5.0 }, { x: 1.6, z: 0.2, i: 5.0 }, { x: -1.0, z: 1.8, i: 4.2 }],
      zones: [
        zone('entry', '门口', 2.96, -1.72, -1.20, 0.40, -0.04),
        zone('head', '主位', 2.54, 0.10, -3.30, 0.10, -0.03),
        zone('side', '侧席', -1.30, 1.86, -3.20, -0.30, -0.05),
        zone('screen', '看大屏', -2.18, 1.56, -3.60, 0.10, 0.02)
      ],
      hotspots: [
        { name: '86" 触控一体机', desc: '4K 触控，支持无线投屏与批注；会议开始自动亮屏。', pos: [tvX + 0.06, tvY, tvZ] },
        { name: '视频会议条', desc: '4K 摄像头 + 6 麦阵列 + 双扬声器，一键入会。', pos: [tvX + 0.06, tvY + 0.70, tvZ] },
        { name: '吸顶麦阵', desc: '360° 拾音半径 5m，自动降噪与回声消除。', pos: [-1.05, H - 0.12, -0.30] },
        { name: '吸顶音箱 ×4', desc: '分区扩声，音量随人数自动校准。', pos: [2.7, H - 0.12, -1.9] },
        { name: '会议桌 4.6×1.5m', desc: '胡桃木饰面，中央走线盒 + 6 个电源/HDMI 接口。', pos: [0, 0.80, 0.10] },
        { name: '白板 1.7m', desc: '磁性白板，配 3 色马克笔与板擦。', pos: [1.55, 1.52, -D / 2 + 0.16] },
        { name: '边柜 / 茶水台', desc: '矿泉水、茶杯、纸巾；会议茶歇从这里取。', pos: [-1.55, 0.88, -D / 2 + 0.34] },
        { name: '电动卷帘', desc: '遮光率 85%，投屏时一键降下。', pos: [0, 2.30, D / 2 - 0.14] },
        { name: '门牌 A-512', desc: '门口屏实时显示空闲/占用与下一场会议。', pos: [W / 2 - 0.06, 1.72, 1.62] }
      ]
    };
  }

  /* =====================================================================
     2. 远航厅 A-508 —— 标准会议室（长条桌 + 投影）
     ===================================================================== */
  function mtSail() {
    const W = 6.4, D = 4.6, H = 2.9;
    const g = new THREE.Group();
    const obst = [];

    g.add(room4(W, D, H, {
      floorMat: K.M('carpet5', { color: 0xB8C0C6, map: K.TEX.carpet, rep: [W / 2, D / 2], r: 0.96 }),
      win: { side: 's', at: 0.5, w: 3.0, top: 2.52 },
      door: { side: 'e', at: 0.74, w: 0.95 }
    }));

    g.add(K.rug(3.6, 2.2, 0, -0.15, 0x7A848C));
    g.add(K.tableLong(3.6, 1.3, 0, -0.15));
    obst.push([-1.85, -0.90, 1.85, 0.60]);

    [-1.35, -0.45, 0.45, 1.35].forEach(function (x) {
      g.add(K.chair(x, -0.98, 0));                 // 北侧，面朝 +Z
      g.add(K.chair(x, 0.68, Math.PI));            // 南侧，面朝 -Z
    });
    obst.push([-1.85, -1.48, 1.85, -0.60]);
    obst.push([-1.85, 0.58, 1.85, 1.18]);

    /* 主墙（西端，正对长桌）：75" 电视 + 120" 电动幕 + 视频条 */
    const tvY = 1.50, tvX = -W / 2 + 0.10, tvZ = -0.15;
    g.add(K.screenTV(1.66, tvX, tvY, tvZ, Math.PI / 2));
    /* 幕布常态收起，只有外罩与一小段幕布，用时才降下 */
    g.add(K.screenDrop(1.9, tvX + 0.04, 2.36, tvZ, Math.PI / 2, { up: true }));
    g.add(K.videoBar(0.9, tvX + 0.01, tvY + 0.58, tvZ, Math.PI / 2));
    /* 吊装投影：从东侧吊顶打向西墙 */
    g.add(K.projectorUnit(W / 2 - 1.05, H - 0.52, tvZ));

    /* 北墙：白板 + 边柜 */
    g.add(K.whiteboard(1.8, 1.15, 1.45, -D / 2 + 0.08, 0));
    g.add(K.cabinet(1.5, -1.40, -D / 2 + 0.28, 0));
    obst.push([-2.20, -D / 2, -0.60, -D / 2 + 0.56]);

    /* 东墙：门牌（靠北段，避开门口） */
    g.add(K.signPlate('A-508', W / 2 - 0.02, 1.68, -1.95, -Math.PI / 2));

    /* 吊顶 */
    [[-1.7, -1.0], [0.3, -1.0], [-1.7, 1.2], [0.3, 1.2]].forEach(function (p) {
      g.add(K.lightPanel(p[0], p[1], H - 0.03));
    });
    g.add(K.acVent(-2.2, 1.5, H - 0.05, 0.9));
    g.add(K.ceilingMic(0, -0.10, H - 0.07));
    [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.7], [2.4, 1.7]].forEach(function (p) {
      g.add(K.speakerCeil(p[0], p[1], H - 0.07));
    });

    g.add(K.curtain(3.0, 0, 2.24, D / 2 - 0.10, Math.PI, { h: 2.0 }));
    g.add(K.plantBig(W / 2 - 0.5, D / 2 - 0.5, { h: 1.35 }));
    g.add(K.trashBin(1.55, -1.35));

    return {
      id: 'mt-sail', title: '远航厅 A-508', h: H,
      group: g,
      bounds: { x: [-W / 2 + 0.22, W / 2 - 0.22], z: [-D / 2 + 0.22, D / 2 - 0.22] },
      obstacles: obst,
      lampPoints: [{ x: -1.2, z: -0.9, i: 4.6 }, { x: 1.2, z: 0.5, i: 4.6 }],
      zones: [
        zone('entry', '门口', 2.85, 1.15, -2.60, -0.15, -0.04),
        zone('head', '主位', 2.10, -0.15, -3.30, -0.15, -0.03),
        zone('side', '侧席', -0.45, 1.58, -3.30, -0.10, -0.05),
        zone('screen', '看投影', -1.55, -1.25, -3.25, -0.15, 0.04)
      ],
      hotspots: [
        { name: '75" 商用电视', desc: '4K 商用屏，支持 HDMI / 无线投屏双路输入。', pos: [tvX + 0.07, tvY, tvZ] },
        { name: '120" 电动幕布', desc: '常态收起；按下「投影」自动降幕并点亮投影机。', pos: [tvX + 0.10, 2.30, tvZ] },
        { name: '吊装投影机', desc: '4200 流明激光光源，1080P，吊顶隐藏走线。', pos: [W / 2 - 1.05, H - 0.52, tvZ] },
        { name: '视频会议条', desc: '桌面级一体机，插电即用，支持腾讯会议/Zoom。', pos: [tvX + 0.07, tvY + 0.58, tvZ] },
        { name: '吸顶麦', desc: '单麦覆盖整张桌子，免手持。', pos: [0, H - 0.12, -0.10] },
        { name: '磁性白板 1.8m', desc: '可贴图钉、可磁吸便签。', pos: [1.15, 1.45, -D / 2 + 0.14] },
        { name: '会议桌 3.6×1.3m', desc: '8 人长条桌，两侧各 4 座。', pos: [0, 0.78, -0.15] },
        { name: '电动卷帘', desc: '南向落地窗，上午可只降一半防眩光。', pos: [0, 2.20, D / 2 - 0.14] }
      ]
    };
  }

  /* =====================================================================
     3. 灵感舱 A-1208 —— 头脑风暴
     ===================================================================== */
  function mtIdea() {
    const W = 4.6, D = 3.8, H = 2.9;
    const g = new THREE.Group();
    const obst = [];

    const felt = K.M('wallFelt', { color: 0xEFEBE2, r: 0.94 });
    g.add(room4(W, D, H, {
      wallMat: felt,
      floorMat: K.M('floorWood2', { color: 0xC9AE8C, map: K.TEX.wood, rep: [W / 1.6, D / 1.6], r: 0.55 }),
      win: { side: 'w', at: 0.5, w: 2.2, top: 2.45 },
      door: { side: 'n', at: 0.86, w: 0.9 },
      ceil: 'plain'
    }));

    /* 软木墙（东） */
    g.add(K.Pl(D - 0.3, 2.0, K.M('corkWall', { color: 0xC8A377, map: K.TEX.cork, rep: [2, 2], r: 0.95 }),
      W / 2 - 0.07, 1.45, 0, 0, -Math.PI / 2));

    /* 圆桌 + 4 椅 + 沙发角 */
    g.add(K.tableRound(0.78, -0.55, -0.25));
    obst.push([-1.4, -1.1, 0.3, 0.6]);
    g.add(K.chair(-0.55, -1.28, 0));
    g.add(K.chair(-0.55, 0.78, Math.PI));
    g.add(K.chair(-1.68, -0.25, Math.PI / 2));
    g.add(K.chair(0.58, -0.25, -Math.PI / 2));

    g.add(K.sofa(2, 1.15, 1.05, -0.55, { color: 0x6E7F79, cush: 0x7E8F88 }));
    obst.push([0.55, 0.35, 1.95, 1.55]);
    g.add(K.coffeeTable(0.9, 0.55, 1.15, 0.10));
    obst.push([0.7, -0.2, 1.6, 0.4]);
    g.add(K.beanBag(1.55, -0.65, 0xE8B84B));

    /* 移动电视（65"）+ 可移动白板 */
    g.add(K.screenTV(1.44, -1.05, 1.52, -D / 2 + 0.12, 0));
    g.add(K.cabinet(0.9, -1.05, -D / 2 + 0.30, 0, { color: 0x6E7F79 }));
    g.add(K.whiteboard(1.2, W / 2 - 0.16, 1.50, -1.35, -Math.PI / 2));

    /* 吊顶：轨道灯 + 吸音板 */
    [[-1.4, -0.9], [0.2, -0.9], [1.4, 0.9]].forEach(function (p) {
      g.add(K.lightPanel(p[0], p[1], H - 0.03, { w: 0.5, d: 0.5 }));
    });
    g.add(K.speakerCeil(-1.9, 1.5, H - 0.07));

    g.add(K.plantBig(W / 2 - 0.45, D / 2 - 0.45, { h: 1.25 }));
    g.add(K.plantBig(-W / 2 + 0.45, D / 2 - 0.42, { h: 1.15 }));
    g.add(K.rug(2.4, 1.8, -0.5, -0.2, 0xD9CDBA));

    return {
      id: 'mt-idea', title: '灵感舱 A-1208', h: H,
      group: g,
      bounds: { x: [-W / 2 + 0.22, W / 2 - 0.22], z: [-D / 2 + 0.22, D / 2 - 0.22] },
      obstacles: obst,
      lampPoints: [{ x: -0.8, z: -0.3, i: 4.2 }, { x: 1.2, z: 0.8, i: 3.6 }],
      zones: [
        zone('entry', '门口', 1.35, -1.30, -0.60, -0.30, -0.14),
        zone('table', '圆桌', -1.72, 0.92, 0.15, -0.55, -0.03),
        zone('sofa', '沙发角', 0.30, -0.35, 1.65, 1.15, -0.08),
        zone('cork', '软木墙', -0.35, 1.10, 2.20, -0.20, 0.02)
      ],
      hotspots: [
        { name: '65" 移动电视', desc: '带轮支架，可以推到任意一面墙，插电即用。', pos: [-1.05, 1.52, -D / 2 + 0.20] },
        { name: '软木墙 3.5m', desc: '整面软木，便签与草图随手钉；拍照存档一键同步。', pos: [W / 2 - 0.12, 1.45, 0] },
        { name: '可移动白板', desc: '双面磁性，带滚轮，可当隔断用。', pos: [W / 2 - 0.22, 1.50, -1.35] },
        { name: '圆桌 ⌀1.56m', desc: '4 人围坐，中间留空放笔记本电脑与草图。', pos: [-0.55, 0.78, -0.25] },
        { name: '沙发角', desc: '2 人位 + 懒人沙发，适合非正式讨论。', pos: [1.15, 0.62, 1.05] },
        { name: '木地板', desc: '踩上去有回弹，久站讨论不累。', pos: [0.2, 0.02, 1.2] }
      ]
    };
  }

  /* =====================================================================
     4. 报告厅 A-101 —— 剧院式 60 座
     ===================================================================== */
  function mtHall() {
    const W = 16, D = 12, H = 4.2;
    const g = new THREE.Group();
    const obst = [];

    g.add(room4(W, D, H, {
      wallMat: K.M('hallWall', { color: 0xEDE7DC, r: 0.9 }),
      floorMat: K.M('hallFloor', { color: 0x8E8578, map: K.TEX.carpet, rep: [W / 2.4, D / 2.4], r: 0.95 }),
      door: { side: 's', at: 0.5, w: 1.8 },
      ceil: 'plain'
    }));

    /* 侧墙吸音板 */
    [-1, 1].forEach(function (s) {
      g.add(K.Pl(D - 0.6, 2.6, K.M('wallFelt', { color: 0xEFEBE2, r: 0.94, map: K.TEX.felt, rep: [5, 2] }),
        s * (W / 2 - 0.07), 2.55, 0, 0, s * Math.PI / 2));
    });

    /* 舞台 */
    const stageZ = -D / 2 + 1.6;
    g.add(K.B(W - 2.2, 0.42, 3.0, K.M('stageTop', { color: 0x6B5B4A, r: 0.62, map: K.TEX.wood, rep: [6, 2] }), 0, 0.21, stageZ));
    g.add(K.B(W - 2.2, 0.06, 0.12, K.M('stageEdge', { color: 0x3B342C, r: 0.5 }), 0, 0.44, stageZ + 1.5));
    obst.push([-(W - 2.2) / 2, stageZ - 1.5, (W - 2.2) / 2, stageZ + 1.5]);

    /* LED 大屏 */
    const ledW = 6.4, ledH = 3.4;
    g.add(K.B(ledW + 0.16, ledH + 0.16, 0.10, K.M('ledFrameBig', { color: 0x1A1D21, r: 0.5, m: 0.3 }), 0, 2.30, -D / 2 + 0.10));
    g.add(K.Pl(ledW, ledH, K.M('ledBig', { color: 0xffffff, map: K.TEX.slide, basic: true, tone: false }),
      0, 2.30, -D / 2 + 0.16));
    /* 侧屏 */
    [-1, 1].forEach(function (s) {
      g.add(K.Pl(2.2, 1.24, K.M('ledSide', { color: 0xffffff, map: K.TEX.slide, basic: true, tone: false }),
        s * 5.4, 2.80, -D / 2 + 0.14));
    });

    /* 讲台 */
    g.add(K.podium(-4.6, stageZ + 0.55, 0.35));
    /* 返送音箱 */
    [-1, 1].forEach(function (s) {
      g.add(K.B(0.44, 0.62, 0.36, K.M('monitorSpk', { color: 0x24282D, r: 0.7 }), s * 3.4, 0.73, stageZ + 0.85));
    });

    /* 剧院式座椅：6 排 × 10 座，中间留 2.4m 过道 */
    const colX = [-4.8, -3.9, -3.0, -2.1, -1.2, 1.2, 2.1, 3.0, 3.9, 4.8];
    let rowZ = stageZ + 2.35;
    const firstZ = rowZ;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 10; c++) g.add(audSeat(colX[c], rowZ, 0));
      rowZ += 1.05;
    }
    const lastZ = firstZ + 5 * 1.05;
    obst.push([-5.3, firstZ - 0.30, -0.75, lastZ + 0.30]);
    obst.push([0.75, firstZ - 0.30, 5.3, lastZ + 0.30]);

    /* 后墙：直播摄像机 + 调音台 */
    g.add(K.B(0.42, 0.42, 0.58, K.M('camBody', { color: 0x22262B, r: 0.5 }), 0, 2.60, D / 2 - 0.55));
    const camLens = K.Cy(0.09, 0.10, 0.16, K.M('camLens', { color: 0x0E1114, r: 0.2, m: 0.4 }), 0, 2.60, D / 2 - 0.30, 14);
    camLens.rotation.x = Math.PI / 2;
    g.add(camLens);
    g.add(K.cabinet(2.4, 0, D / 2 - 0.40, Math.PI, { color: 0x3A4149 }));
    obst.push([-1.2, D / 2 - 0.75, 1.2, D / 2]);

    /* 灯光桁架 + 灯盘 */
    g.add(K.B(W - 3.0, 0.12, 0.12, K.M('truss', { color: 0x6E6A63, r: 0.4, m: 0.7 }), 0, H - 0.42, stageZ));
    for (let i = 0; i < 7; i++) {
      g.add(K.Cy(0.09, 0.11, 0.22, K.M('spotBody', { color: 0x2A2E33, r: 0.4, m: 0.6 }), -6 + i * 2, H - 0.58, stageZ, 12));
    }
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        g.add(K.lightPanel(-6.4 + c * 3.2, stageZ + 3.4 + r * 2.6, H - 0.03, { w: 0.7, d: 0.7, ei: 1.9 }));
      }
    }
    g.add(K.acVent(-5.0, 3.2, H - 0.05, 1.6));
    g.add(K.acVent(5.0, 3.2, H - 0.05, 1.6));

    return {
      id: 'mt-hall', title: '报告厅 A-101', h: H,
      group: g,
      bounds: { x: [-W / 2 + 0.3, W / 2 - 0.3], z: [-D / 2 + 0.3, D / 2 - 0.3] },
      obstacles: obst,
      lampPoints: [
        { x: 0, z: stageZ, i: 9, y: H - 1.2 },
        { x: -4, z: 1.5, i: 7 }, { x: 4, z: 1.5, i: 7 }, { x: 0, z: 4.6, i: 7 }
      ],
      zones: [
        zone('entry', '后场入口', 0, D / 2 - 0.9, 0, -2.0, 0.02),
        zone('aisle', '过道', 0, 3.2, 0, -3.0, -0.02),
        zone('front', '前排', 0, stageZ + 1.55, 0, -D / 2, 0.08),
        zone('stage', '台上', -2.2, stageZ + 0.3, 1.2, 4.5, -0.02),
        zone('screen', '看大屏', 0, -2.0, 0, -D / 2, 0.12)
      ],
      hotspots: [
        { name: 'LED 大屏 6.4×3.4m', desc: 'P2.5 小间距，亮度 800nit，支持双画面。', pos: [0, 4.0, -D / 2 + 0.20] },
        { name: '舞台', desc: '抬高 0.42m，宽 13.8m；可摆 6 人沙发式座谈。', pos: [0, 0.48, stageZ] },
        { name: '讲台', desc: '内置电脑、无线麦、翻页器与提词屏。', pos: [-4.6, 1.30, stageZ + 0.55] },
        { name: '侧屏 ×2', desc: '左右各一块，给后排看 PPT 与演讲者特写。', pos: [-5.4, 2.80, -D / 2 + 0.18] },
        { name: '返送音箱', desc: '给台上的人听自己的声音，避免说话发飘。', pos: [3.4, 1.05, stageZ + 0.85] },
        { name: '灯光桁架', desc: '7 只 LED 聚光，支持面光 / 逆光 / 追光三种预设。', pos: [0, H - 0.55, stageZ] },
        { name: '直播摄像机', desc: '4K 云台，可自动跟踪演讲者并推流到直播间。', pos: [0, 2.60, D / 2 - 0.45] },
        { name: '剧院式 60 座', desc: '6 排 × 10 座，排距 1.05m，靠背可翻折。', pos: [0, 0.75, stageZ + 4.6] },
        { name: '墙面吸音板', desc: '聚酯纤维吸音，混响控制在 0.8s 以内。', pos: [W / 2 - 0.12, 2.55, 1.5] }
      ]
    };
  }

  /* =====================================================================
     5. 协作舱 B-306 —— 站立式小空间
     ===================================================================== */
  function mtPod() {
    const W = 3.2, D = 2.6, H = 2.6;
    const g = new THREE.Group();
    const obst = [];

    g.add(room4(W, D, H, {
      wallMat: K.M('podWall', { color: 0xECE6DA, r: 0.92, map: K.TEX.felt, rep: [3, 2] }),
      floorMat: K.M('podFloor', { color: 0x9A8C7A, map: K.TEX.carpet, rep: [W / 1.6, D / 1.6], r: 0.95 }),
      door: { side: 's', at: 0.5, w: 0.85, open: -0.9 },
      ceil: 'plain'
    }));

    /* 站立高脚桌 1.8×0.75 */
    const tableM = K.M('podTop', { color: 0x8F6A48, r: 0.4, map: K.TEX.wood, rep: [2, 1] });
    g.add(K.rbox(1.8, 0.05, 0.75, 0.02, tableM, 0, 1.04, -0.35));
    g.add(K.B(0.10, 1.02, 0.55, K.M('podLeg', { color: 0x3A4149, r: 0.42, m: 0.5 }), -0.55, 0.51, -0.35));
    g.add(K.B(0.10, 1.02, 0.55, K.M('podLeg', { color: 0x3A4149, r: 0.42, m: 0.5 }), 0.55, 0.51, -0.35));
    obst.push([-0.95, -0.75, 0.95, 0.06]);

    g.add(K.stool(-0.55, 0.25, { color: 0xE8B84B }));
    g.add(K.stool(0, 0.30, { color: 0xE8B84B }));
    g.add(K.stool(0.55, 0.25, { color: 0xE8B84B }));

    /* 27" 便携屏 + 摄像头 */
    const tvZ = -D / 2 + 0.12;
    g.add(K.screenTV(0.60, 0, 1.52, tvZ, 0));
    g.add(K.videoBar(0.42, 0, 1.92, tvZ, 0));
    /* 玻璃白板墙 */
    g.add(K.Pl(D - 0.5, 1.5, K.M('glassBoard', { color: 0xE8F2F0, r: 0.1, m: 0.2, t: true, o: 0.30 }),
      W / 2 - 0.07, 1.55, 0, 0, -Math.PI / 2));

    g.add(K.lightPanel(0, 0, H - 0.03, { w: 0.7, d: 0.7, ei: 1.35 }));
    g.add(K.acVent(0, -1.0, H - 0.05, 0.7));
    g.add(K.plantSmall(W / 2 - 0.3, 0.85, D / 2 - 0.35));
    g.add(K.trashBin(-W / 2 + 0.28, 0.95));

    return {
      id: 'mt-pod', title: '协作舱 B-306', h: H,
      group: g,
      bounds: { x: [-W / 2 + 0.18, W / 2 - 0.18], z: [-D / 2 + 0.18, D / 2 - 0.18] },
      obstacles: obst,
      lampPoints: [{ x: 0, z: -0.2, i: 3.2 }],
      zones: [
        zone('entry', '门口', 0.62, 1.12, -0.55, -1.05, 0.0),
        zone('stand', '站位', -0.72, 0.42, 0.55, -1.15, 0.02),
        zone('board', '玻璃白板', -0.75, -0.15, 1.55, -0.10, 0.0)
      ],
      hotspots: [
        { name: '27" 便携屏', desc: '接笔记本就能用，支持横竖屏。', pos: [0, 1.52, tvZ + 0.05] },
        { name: '会议摄像头', desc: '带隐私挡片，远程评审常用。', pos: [0, 1.92, tvZ + 0.05] },
        { name: '站立高脚桌', desc: '高 1.04m，3 人并排站会，10 分钟就散。', pos: [0, 1.06, -0.35] },
        { name: '玻璃白板墙', desc: '整面可写，擦完就是隔断。', pos: [W / 2 - 0.12, 1.55, 0] },
        { name: '吸音墙', desc: '聚酯纤维板，打电话外面基本听不见。', pos: [-W / 2 + 0.12, 1.60, -0.4] }
      ]
    };
  }

  /* =====================================================================
     6. 女卫生间 A-5F —— 6 蹲位 + 无障碍 + 化妆台
     ===================================================================== */
  function wcFemale() {
    const W = 8, D = 6, H = 2.9;
    const g = new THREE.Group();
    const obst = [];

    const tileMat = K.M('wcTile', { color: 0xffffff, map: K.TEX.tile, rep: [5, 4], r: 0.32 });
    g.add(room4(W, D, H, {
      wallMat: K.M('wcWall', { color: 0xF2F1EC, map: K.TEX.tile, rep: [6, 4], r: 0.42 }),
      floorMat: K.M('wcFloor', { color: 0xEDEBE4, map: K.TEX.tile, rep: [6, 5], r: 0.28 }),
      door: { side: 'n', at: 0.14, w: 0.95, open: -1.0 },
      ceil: 'plain'
    }));

    /* 干区地砖分色 */
    g.add(K.Pl(3.0, 3.4, K.M('wcDry', { color: 0xE4E1D8, map: K.TEX.tile, rep: [3, 3], r: 0.3 }),
      -2.9, 0.008, -1.1, -Math.PI / 2));

    /* ---------------- 隔间区（+Z 墙，6 个蹲位） ---------------- */
    const stallW = 1.15, stallD = 1.55, stallH = 2.05;
    const startX = -(6 * stallW) / 2 + stallW / 2;
    const stallZ = D / 2 - stallD / 2 - 0.02;
    for (let i = 0; i < 6; i++) {
      const cx = startX + i * stallW;
      g.add(K.wcCubicle(stallW, stallD, cx, stallZ, Math.PI, { busy: i === 2, open: 0.46 + (i % 3) * 0.11 }));
      /* 蹲便器：门朝 -Z，因此 +Z 转向 -Z */
      g.add(K.squatPan(cx, stallZ + 0.16, Math.PI));
      obst.push([cx - stallW / 2, stallZ - stallD / 2, cx + stallW / 2, D / 2]);
      /* 隔间顶灯 */
      g.add(K.lightPanel(cx, stallZ + 0.2, H - 0.06, { w: 0.32, d: 0.32, ei: 2.0 }));
    }

    /* ---------------- 洗手台（-X 墙，3 盆） ---------------- */
    g.add(K.washCounter(3.4, -W / 2 + 0.28, -0.55, Math.PI / 2, { basins: 3 }));
    obst.push([-W / 2, -2.25, -W / 2 + 0.62, 1.15]);
    /* 烘手器 */
    g.add(K.handDryer(-W / 2 + 0.20, 1.15, 1.62, Math.PI / 2));
    /* 垃圾桶 ×2 */
    g.add(K.trashBin(-2.55, 0.35));
    g.add(K.trashBin(-2.55, 1.05));

    /* ---------------- 无障碍卫生间（+X 侧） ---------------- */
    const accX = W / 2 - 1.15;
    g.add(K.wcCubicle(2.2, 2.3, accX, 0.55, -Math.PI / 2, { h: 2.2, open: 0.65, color: 0xC6CAC7 }));
    g.add(K.toiletSeat(accX + 0.15, 1.25, Math.PI));
    g.add(K.grabBar(0.8, accX - 0.55, 0.78, 1.25, Math.PI / 2));
    g.add(K.grabBar(0.9, accX + 0.55, 0.78, 1.25, Math.PI / 2));
    g.add(K.grabBar(0.7, accX + 0.55, 1.20, 1.25, Math.PI / 2, true));
    obst.push([accX - 1.1, -0.6, W / 2, 1.7]);

    /* 化妆 / 整理台（-Z 墙东段） */
    g.add(K.washCounter(1.5, W / 2 - 1.35, -D / 2 + 0.30, 0, { basins: 1 }));
    obst.push([W / 2 - 2.1, -D / 2, W / 2 - 0.6, -D / 2 + 0.62]);

    /* 标识 */
    g.add(K.wcSign('f', -W / 2 + 1.35, 1.85, -D / 2 + 0.08, 0));
    g.add(K.hangSign('女卫生间', -1.2, 2.32, -1.2, 0.0, { w: 1.16 }));
    g.add(K.hangSign('无障碍', W / 2 - 1.5, 2.28, -0.4, Math.PI / 2, { w: 1.0, bg: 0x2E8B57, bgHex: '#2E8B57' }));

    /* 绿植 + 香薰 */
    g.add(K.plantBig(W / 2 - 0.45, D / 2 - 0.5, { h: 1.1 }));
    g.add(K.plantSmall(-2.3, 0.86, -0.05));

    return {
      id: 'wc-female', title: '女卫生间 A-5F', h: H,
      group: g,
      bounds: { x: [-W / 2 + 0.25, W / 2 - 0.25], z: [-D / 2 + 0.25, D / 2 - 0.25] },
      obstacles: obst,
      lampPoints: [
        { x: -2.4, z: -1.2, i: 4.6 }, { x: 0.6, z: -1.2, i: 4.6 },
        { x: 0, z: 2.0, i: 3.6 }, { x: 2.6, z: 0.6, i: 3.6 }
      ],
      zones: [
        zone('entry', '入口', -2.20, -1.85, 0.35, 1.95, -0.02),
        zone('basin', '洗手台', -1.55, -0.55, -3.6, -0.55, -0.02),
        zone('stalls', '隔间排', 0, 0.55, 0, 3.0, 0.0),
        zone('inside', '蹲位内', -1.72, 1.52, -1.72, 2.30, -0.70, 1.16)
      ],
      hotspots: [
        { name: '蹲便器（6 蹲位）', desc: '陶瓷蹲盆下沉安装，两侧防滑踏台；感应冲水 + 明装冲水阀双重保障。', pos: [-1.72, 0.72, 2.10] },
        { name: '隔间门 / 门锁', desc: '门锁转到红色即有人；每 2 小时保洁巡检一次。', pos: [-0.58, 1.30, 1.62] },
        { name: '洗手台 3 盆', desc: '台下盆 + 感应龙头，水温恒定 38℃。', pos: [-3.35, 1.05, -0.55] },
        { name: '化妆镜 + 灯带', desc: '整面防雾镜，两侧 4000K 显色灯带。', pos: [-3.62, 1.85, -0.55] },
        { name: '烘手器', desc: '高速 12 秒干手，比纸巾省 70% 耗材。', pos: [-3.70, 1.15, 1.62] },
        { name: '无障碍卫生间', desc: '坐便 + 三面扶手 + 紧急呼叫按钮，轮椅可原地回转。', pos: [2.85, 1.30, 0.55] },
        { name: '整理台', desc: '补妆、整理衣物用，配纸巾与置物挂钩。', pos: [2.65, 0.95, -2.70] }
      ]
    };
  }

  /* =====================================================================
     7. 男卫生间 A-5F —— 6 小便池 + 4 隔间
     ===================================================================== */
  function wcMale() {
    const W = 8, D = 5.5, H = 2.9;
    const g = new THREE.Group();
    const obst = [];

    g.add(room4(W, D, H, {
      wallMat: K.M('wcWall', { color: 0xF2F1EC, map: K.TEX.tile, rep: [6, 4], r: 0.42 }),
      floorMat: K.M('wcFloor', { color: 0xE7E5DE, map: K.TEX.tile, rep: [6, 5], r: 0.28 }),
      door: { side: 'n', at: 0.14, w: 0.95, open: -1.0 },
      ceil: 'plain'
    }));

    /* ---------------- 小便池区（+Z 墙，6 个） ---------------- */
    const urX = [-2.95, -1.85, -0.75, 0.75, 1.85, 2.95];
    urX.forEach(function (x) {
      g.add(K.urinal(x, D / 2 - 0.30, Math.PI));
      /* 隔板 */
      g.add(K.B(0.03, 0.90, 0.44, K.M('divider', { color: 0xBDC2C0, r: 0.45, m: 0.28 }), x + 0.55, 1.12, D / 2 - 0.44));
      obst.push([x - 0.28, D / 2 - 0.62, x + 0.28, D / 2]);
    });
    /* 中央过道地砖 */
    g.add(K.Pl(1.0, 2.2, K.M('wcDry', { color: 0xE4E1D8, map: K.TEX.tile, rep: [1, 2], r: 0.3 }),
      0, 0.008, 1.4, -Math.PI / 2));

    /* ---------------- 隔间（-X 侧，4 个） ---------------- */
    const stallW = 1.2, stallD = 1.5;
    for (let i = 0; i < 4; i++) {
      const cz = -D / 2 + 0.95 + i * 1.25;
      g.add(K.wcCubicle(stallW, stallD, -W / 2 + 0.78, cz, Math.PI / 2, { busy: i === 1, open: 0.42 + i * 0.10 }));
      g.add(K.squatPan(-W / 2 + 0.98, cz, Math.PI / 2));
      obst.push([-W / 2, cz - stallW / 2, -W / 2 + stallD, cz + stallW / 2]);
    }

    /* ---------------- 洗手台（-Z 墙） ---------------- */
    g.add(K.washCounter(3.2, 1.1, -D / 2 + 0.30, 0, { basins: 3 }));
    obst.push([-0.5, -D / 2, 2.7, -D / 2 + 0.62]);
    g.add(K.handDryer(3.0, 1.15, -D / 2 + 0.14, 0));
    g.add(K.trashBin(-0.75, -D / 2 + 0.42));

    /* 标识 */
    g.add(K.wcSign('m', -W / 2 + 1.6, 1.85, -D / 2 + 0.08, 0));
    g.add(K.hangSign('男卫生间', 1.0, 2.32, -1.1, 0, { w: 1.16, bg: 0x2F6FB5, bgHex: '#2F6FB5' }));

    g.add(K.plantBig(W / 2 - 0.45, -D / 2 + 0.55, { h: 1.1 }));

    return {
      id: 'wc-male', title: '男卫生间 A-5F', h: H,
      group: g,
      bounds: { x: [-W / 2 + 0.25, W / 2 - 0.25], z: [-D / 2 + 0.25, D / 2 - 0.25] },
      obstacles: obst,
      lampPoints: [
        { x: -2.6, z: -1.0, i: 4.4 }, { x: 1.4, z: -1.0, i: 4.4 }, { x: 0.4, z: 1.8, i: 3.8 }
      ],
      zones: [
        zone('entry', '入口', -2.15, -1.95, 1.05, 2.10, -0.02),
        zone('urinal', '小便池', -0.75, 1.02, -1.20, 2.45, -0.10),
        zone('basin', '洗手台', 1.1, -1.35, 1.1, -2.6, 0.02),
        zone('stalls', '隔间', -2.4, 0.6, -3.6, 0.6, 0.0)
      ],
      hotspots: [
        { name: '小便池 ×6', desc: '壁挂式，感应冲水；中间隔板到 1.5m 保证隐私。', pos: [-1.75, 1.20, D / 2 - 0.34] },
        { name: '隔间 ×4', desc: '蹲便 3 间 + 坐便 1 间（最内侧）。', pos: [-W / 2 + 0.95, 1.35, 0.2] },
        { name: '蹲便器', desc: '陶瓷蹲盆 + 防滑踏台，同女卫做法。', pos: [-3.0, 0.70, 0.95] },
        { name: '洗手台 3 盆', desc: '感应龙头 + 皂液 + 擦手纸。', pos: [1.1, 1.05, -D / 2 + 0.36] },
        { name: '烘手器', desc: '高速干手，噪音 < 72dB。', pos: [3.0, 1.15, -D / 2 + 0.20] }
      ]
    };
  }

  /* =====================================================================
     8. 休闲区 A-5F —— 沙发 / 吧台 / 书架 / 窗边卡座
     ===================================================================== */
  function lounge() {
    const W = 9, D = 7, H = 3.1;
    const g = new THREE.Group();
    const obst = [];

    g.add(room4(W, D, H, {
      wallMat: K.M('loungeWall', { color: 0xF5F1E6, r: 0.93 }),
      floorMat: K.M('loungeFloor', { color: 0xCDB894, map: K.TEX.wood, rep: [W / 1.8, D / 1.8], r: 0.6 }),
      win: { side: 's', at: 0.5, w: 5.6, top: 2.72 },
      door: { side: 'e', at: 0.16, w: 1.3, open: -1.1 }
    }));

    /* 大地毯 */
    g.add(K.rug(4.4, 3.4, -0.35, -0.20, 0x8E9AA0));

    /* ---- 沙发围合（正对电视墙） ---- */
    g.add(K.sofa(3, -0.55, 0.42, Math.PI, { color: 0x6E7F79, cush: 0x7E8F88 }));
    obst.push([-2.05, -0.08, 0.95, 0.98]);
    g.add(K.armchair(-2.30, -1.55, Math.PI / 2, { color: 0x7C8A90, cush: 0x8C9AA0 }));
    g.add(K.armchair(1.20, -1.55, -Math.PI / 2, { color: 0x7C8A90, cush: 0x8C9AA0 }));
    g.add(K.coffeeTable(1.5, 0.85, -0.55, -1.02));
    obst.push([-1.30, -1.45, 0.20, -0.60]);
    g.add(K.beanBag(-3.05, 1.85, 0xE8B84B));
    g.add(K.beanBag(2.35, 1.85, 0xD98E7A));

    /* ---- 电视墙（-Z） ---- */
    g.add(K.tvWall(2.0, -0.55, 1.68, -D / 2 + 0.10, 0));
    g.add(K.cabinet(2.2, -0.55, -D / 2 + 0.30, 0, { color: 0xEDE9E0 }));
    obst.push([-1.70, -D / 2, 0.60, -D / 2 + 0.60]);

    /* ---- 吧台（+X 侧） ---- */
    g.add(K.barCounter(3.0, W / 2 - 0.32, 1.45, -Math.PI / 2));
    obst.push([W / 2 - 0.70, -0.15, W / 2, 3.05]);
    g.add(K.stool(W / 2 - 0.85, 0.55, { color: 0xE8B84B }));
    g.add(K.stool(W / 2 - 0.85, 1.35, { color: 0xE8B84B }));
    g.add(K.stool(W / 2 - 0.85, 2.15, { color: 0xE8B84B }));

    /* ---- 书架（-X 侧） ---- */
    g.add(K.bookshelf(2.6, 2.0, -W / 2 + 0.24, 1.35, Math.PI / 2, { rows: 4 }));
    obst.push([-W / 2, 0.05, -W / 2 + 0.5, 2.65]);

    /* ---- 窗边卡座 ---- */
    g.add(K.windowSeat(4.2, 0, D / 2 - 0.55, Math.PI));
    obst.push([-2.1, D / 2 - 0.95, 2.1, D / 2]);
    [-1.4, 0, 1.4].forEach(function (x) {
      g.add(K.coffeeTable(0.5, 0.4, x, D / 2 - 1.25));
    });

    /* ---- 饮水 / 售货 ---- */
    g.add(K.waterDispenser(W / 2 - 2.55, -D / 2 + 0.42, 0));
    g.add(K.vending(-W / 2 + 0.52, -D / 2 + 0.62, Math.PI / 2));
    obst.push([-W / 2, -D / 2, -W / 2 + 1.05, -D / 2 + 1.05]);
    g.add(K.trashBin(W / 2 - 3.15, -D / 2 + 0.45));

    /* ---- 灯与绿植 ---- */
    [[-2.6, -2.0], [0, -2.0], [2.6, -2.0], [-2.6, 1.6], [2.6, 1.6]].forEach(function (p) {
      g.add(K.lightPanel(p[0], p[1], H - 0.03, { w: 0.7, d: 0.7 }));
    });
    g.add(K.acVent(-3.4, 0.2, H - 0.05, 1.2));
    g.add(K.acVent(3.0, 0.2, H - 0.05, 1.2));
    g.add(K.floorLamp(-3.35, -1.45));
    g.add(K.plantBig(-3.95, 3.05, { h: 1.6 }));
    g.add(K.plantBig(3.90, -3.05, { h: 1.45 }));
    g.add(K.plantBig(3.95, 0.10, { h: 1.2 }));
    g.add(K.wallClock(0, 2.45, -D / 2 + 0.12, Math.PI));

    return {
      id: 'lounge', title: '休闲区 A-5F', h: H,
      group: g,
      bounds: { x: [-W / 2 + 0.25, W / 2 - 0.25], z: [-D / 2 + 0.25, D / 2 - 0.25] },
      obstacles: obst,
      lampPoints: [
        { x: -1.4, z: -0.6, i: 5.2 }, { x: 2.4, z: 0.8, i: 5.0 }, { x: 0, z: 2.6, i: 4.4 }
      ],
      zones: [
        zone('entry', '入口', 4.02, -2.35, -0.80, 1.50, -0.02),
        zone('sofa', '沙发区', 0.55, 1.85, -0.75, -1.35, -0.05),
        zone('bar', '吧台', 2.30, 1.35, 4.35, 1.35, -0.02),
        zone('window', '窗边卡座', 0.20, 1.70, 0, 3.45, -0.04),
        zone('shelf', '书架', -2.10, 1.35, -4.20, 1.35, -0.03),
        zone('tv', '电视墙', -0.55, -1.35, -0.55, -3.55, 0.08)
      ],
      hotspots: [
        { name: '3 人沙发 + 2 单人椅', desc: '围合式布局，六个人聊天不用提高音量。', pos: [-0.55, 0.92, 0.42] },
        { name: '茶几 1.5×0.85m', desc: '台面放杂志与杯子，下层收纳棋盘。', pos: [-0.55, 0.48, -1.02] },
        { name: '吧台 / 咖啡角', desc: '全自动咖啡机 + 茶包 + 气泡水，刷工牌免费。', pos: [W / 2 - 0.95, 1.30, 1.45] },
        { name: '窗边卡座', desc: '整面落地窗，单人位带插座，适合安静干活。', pos: [0, 0.90, D / 2 - 0.90] },
        { name: '书架', desc: '技术与人文各半，扫码可借，两周归还。', pos: [-W / 2 + 0.55, 1.35, 1.35] },
        { name: '电视墙', desc: '65" 电视 + 回音壁，午休放比赛，下班可投屏。', pos: [-0.55, 2.20, -D / 2 + 0.20] },
        { name: '自动售货机', desc: '支持工牌小额免密，夜间不断货。', pos: [-W / 2 + 1.0, 1.35, -D / 2 + 0.90] },
        { name: '懒人沙发', desc: '两个，谁先躺谁赢。', pos: [-3.05, 0.55, 1.85] }
      ]
    };
  }

  /* ------------------------------------------------------------ 注册表 */
  const BUILDERS = {
    'mt-star': mtStar,
    'mt-sail': mtSail,
    'mt-idea': mtIdea,
    'mt-hall': mtHall,
    'mt-pod': mtPod,
    'wc-female': wcFemale,
    'wc-male': wcMale,
    'lounge': lounge
  };

  function build(id) {
    if (!K) init(OKit);          // 允许直接调用，不依赖外部先 init
    const fn = BUILDERS[id];
    if (!fn) return null;
    const s = fn();
    s.sceneId = id;
    return s;
  }

  function has(id) { return !!BUILDERS[id]; }

  return { init: init, build: build, has: has, LABELS: LABELS, ids: Object.keys(BUILDERS) };
})();
