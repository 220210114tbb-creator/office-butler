/* =========================================================================
   办公小管家 · 7 个健身房场景（按 room.scene 加载）
   -------------------------------------------------------------------------
   每个场景返回：
     group     几何体
     zones     机位（第一人称 pos / 广角 wide）
     top       俯瞰机位
     bounds    可行走边界
     hotspots  可点击热点（名称 + 说明）
     title     场景名（用于 UI 角标）
   这样「力量训练间」进去就是深蹲架、卧推凳、哑铃架，
   只有进入卫浴子场景才会看到马桶。
   ========================================================================= */

const Room3DScenes = (function () {
  let K = null;    // Room3DKit
  let TEX = null;  // 纹理集合（只生成一次）

  function init(kit, tex) {
    K = kit;
    TEX = tex;
    K.init(tex);
  }

  /** 由「看向目标」推算 yaw（相机默认朝 -Z） */
  function look(x, z, tx, tz) {
    return Math.atan2(-(tx - x), -(tz - z));
  }

  function zone(id, name, x, z, tx, tz, pitch) {
    const yaw = look(x, z, tx, tz);
    return {
      id, name,
      pos: [x, 1.65, z], yaw, pitch: pitch == null ? -0.055 : pitch,
      // 广角观测点：同位置略微后撤，保证主体在画面中央
      wide: [x, 1.65, z], wideYaw: yaw
    };
  }

  /* =======================================================================
     1. 力量训练间（14 × 9）—— 自由力量区重做
     深蹲架 / 卧推凳 / 哑铃架全部按商用器械补细节，并增加龙门架、
     高位下拉、45° 腿举、壶铃、药球、引体杆、毛巾与消毒站。
     ======================================================================= */
  function strengthLights() {
    const g = new THREE.Group();
    g.add(new THREE.AmbientLight(0xf4efe6, 0.16));
    g.add(new THREE.HemisphereLight(0xdfe9f4, 0x2a2622, 0.2));
    const spots = [
      { p: [-3.8, 4.05, -3.0], i: 18, a: 0.6, shadow: true },
      { p: [2.6, 4.05, -2.9], i: 16, a: 0.58 },
      { p: [-6.0, 4.05, 0.2], i: 12, a: 0.55 },
      { p: [5.9, 4.05, 0.6], i: 12, a: 0.55 }
    ];
    spots.forEach(o => {
      const s = new THREE.SpotLight(0xfff1dc, o.i, 10.5, o.a, 0.68, 1.6);
      s.position.set(o.p[0], o.p[1], o.p[2]);
      s.target.position.set(o.p[0], 0, o.p[2]);
      if (o.shadow) {
        s.castShadow = true;
        s.shadow.mapSize.set(1024, 1024);
        s.shadow.bias = -0.0008;
        s.shadow.camera.near = 0.5;
        s.shadow.camera.far = 12;
      }
      g.add(s, s.target);
    });
    // 暗部补光（不投影，避免噪点）
    [[-2.2, 3.4], [2.4, 3.4], [0, 0.4]].forEach(([x, z]) => {
      const p = new THREE.PointLight(0xfff6ea, 0.32, 7.5, 1.8);
      p.position.set(x, 3.2, z);
      g.add(p);
    });
    return g;
  }

  function strength() {
    const W = 14, D = 9, H = 4.2;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.rubberGym, floorKey: 'gymFloorV7', floorColor: 0x8b8e93,
      wall: TEX.bigTileGrey, wallKey: 'gymGreyV7',
      ceilColor: 0x1e2024, doorW: 2.4
    });
    g.add(sh.group);

    // 深灰墙裙（左右两面 + 前墙门洞两侧），把大白墙压成健身房该有的对比
    g.add(K.wainscot(8.7, 0.95, -W / 2 + 0.085, 0, 0, Math.PI / 2));
    g.add(K.wainscot(8.7, 0.95, W / 2 - 0.085, 0, 0, -Math.PI / 2));
    g.add(K.wainscot(5.75, 0.95, -4.1, 0, D / 2 - 0.085, Math.PI));
    g.add(K.wainscot(5.75, 0.95, 4.1, 0, D / 2 - 0.085, Math.PI));

    // 后墙整面镜墙（深色镜面 + 黑框 + 洗墙灯）
    g.add(K.mirrorWallPro(12.6, 2.86, 0, 0.1, -D / 2 + 0.09, 0));
    // 镜墙上方黑色封板 + 品牌字
    g.add(K.box(13.7, H - 2.98, 0.07, K.M('mirrorTop', { color: 0x17191c, r: 0.72, m: 0.2 }), 0, (H + 2.98) / 2, -D / 2 + 0.1));
    g.add(K.sign('YANGO FITNESS', 'STRENGTH · FREE WEIGHTS', 3.7, 0.52, 0, 3.55, -D / 2 + 0.15, 0, '#15171b'));

    // 地面：中央黄线 + 自由力量区地垫
    g.add(K.floorLine(12.4, 0.05, 0, -1.15, 0));
    g.add(K.box(6.8, 0.025, 2.6, K.M('benchZone', { color: 0x212327, r: 0.9 }), 2.65, 0.012, -2.95));

    // 举重台 + 深蹲架 ×2（后墙左半）
    [-5.0, -2.65].forEach(px => {
      g.add(K.liftingPlatform(px, -3.25, 2.35, 2.03));
      g.add(K.squatRackPro(px, -3.25, 0));
    });

    // 卧推区 ×3（面向镜墙）
    g.add(K.benchPressPro(0.9, -2.95, 0, 0));
    g.add(K.benchPressPro(2.7, -2.95, 0, 0.17));
    g.add(K.benchPressPro(4.5, -2.95, 0, 0));

    // 中央自由力量台：不挡路的一块平台 + 地上硬拉杠铃（补足前景，别让入口看一片空地）
    g.add(K.liftingPlatform(0.2, 0.55, 2.55, 1.95));
    g.add(K.barbell(2.2, 0.2, 0.3, 0.55, 0, [[0.225, 0x2f5f9e], [0.225, 0xb0392e], [0.2, 0xc8a33a]]));

    // 右墙哑铃架 ×2 + 可调凳
    g.add(K.dumbbellRackPro(5.95, -1.55, -Math.PI / 2));
    g.add(K.dumbbellRackPro(5.95, 0.98, -Math.PI / 2));
    g.add(K.benchPressPro(4.6, 1.55, Math.PI / 2, 0.24));

    // 左墙：龙门架、高位下拉；角落做拉伸 / 辅具区（瑜伽垫 + 泡沫轴 + 拉伸带）
    g.add(K.cableCrossover(-6.02, -0.35, Math.PI / 2));
    g.add(K.latPulldown(-5.98, 1.35, Math.PI / 2));
    g.add(K.foamRollerRack(-6.3, 3.15, Math.PI / 2));
    g.add(K.yogaMat(-5.45, 2.7, 0, 0x4a6b52));
    g.add(K.yogaMat(-4.55, 2.95, 0.14, 0x3d5b6b));
    g.add(K.foamRollerBin(-3.55, 2.85, 0));

    // 前区辅具：壶铃 / 药球
    g.add(K.kettlebellRack(-2.25, 3.35, 0));
    g.add(K.medicineBallRack(-0.25, 3.46, 0));

    // 入口侧：毛巾、消毒、饮水、长凳、绿植
    g.add(K.towelRack(3.3, 3.55, Math.PI));
    g.add(K.sanitizerStation(4.45, 3.6));
    g.add(K.benchSeat(5.55, 3.28, Math.PI, 1.55, 0x3a3d42));
    g.add(K.waterCooler(6.35, 3.6, -Math.PI / 2));
    g.add(K.plant(6.55, 2.6, 1.0, true));
    g.add(K.plant(-6.55, 3.72, 0.9));

    // 右墙：多把位引体向上杆 + 挂钟 + 提示牌
    g.add(K.wallPullupBar(6.85, 2.45, 2.5, 1.8));
    g.add(K.wallClock(6.86, 3.2, 2.95, -Math.PI / 2));
    g.add(K.sign('杠铃归位', '用后放回片树 / 深蹲架', 1.5, 0.36, 6.86, 2.15, 2.95, -Math.PI / 2, '#1f2226'));

    // 左墙海报
    g.add(K.sign('训练前 10 分钟热身', '动态拉伸 · 空杆热身 · 循序渐进', 2.4, 0.6, -6.86, 2.55, 1.0, Math.PI / 2, '#1f2226'));

    // 卫浴入口（前墙右侧）：深色门洞 + 灯牌 + 门框
    g.add(K.box(2.0, 2.38, 0.1, K.M('bathPortal', { color: 0x141619, r: 0.6, m: 0.1 }), 5.4, 1.19, 4.42));
    g.add(K.box(2.12, 0.08, 0.14, K.GUNMETAL(), 5.4, 2.42, 4.4));
    g.add(K.box(0.08, 2.42, 0.14, K.GUNMETAL(), 4.36, 1.21, 4.4));
    g.add(K.box(0.08, 2.42, 0.14, K.GUNMETAL(), 6.44, 1.21, 4.4));
    g.add(K.sign('更衣 · 淋浴 · 卫生间', '沿通道前行 12m', 1.86, 0.34, 5.4, 2.66, 4.38, Math.PI, '#15171b'));

    // 天花板：黑色格栅 + 桥架 + 线性灯 + 轨道射灯
    g.add(K.ceilingGym(W - 0.6, D - 0.6, H - 0.06));

    // 人形尺度参照（放在哑铃区旁边，不高频挡镜头）
    g.add(K.figureAthlete(3.72, 2.15, Math.PI * 0.94));

    return {
      group: g, title: '力量训练间',
      bounds: { x: [-6.6, 6.6], z: [-4.2, 4.2] },
      zones: [
        zone('entry', '入口', 0, 3.8, 0, -2.2),
        zone('rack', '深蹲架', -3.0, -0.5, -4.8, -3.1, -0.08),
        zone('bench', '卧推区', 0.6, -0.2, 2.8, -2.9, -0.12),
        zone('dumbbell', '哑铃区', 3.55, 0.7, 6.0, -0.4),
        zone('cable', '龙门架', -3.85, 0.7, -6.1, 0.1),
        zone('legpress', '拉伸 / 辅具', -2.5, 1.35, -5.0, 2.9, -0.12)
      ],
      top: { x: 0, y: 9.6, z: 3.2, yaw: 0, pitch: -Math.PI / 2.52 },
      hotspots: [
        { id: 'squat', name: '深蹲架 ×2', desc: '商用 power rack：孔位立柱 + J 钩 + 保护臂 + 片柱，配 2.2m 奥杆与 25/20/15kg 彩片，前方是整面镜墙可自查动作。', pos: [-3.9, 1.55, -3.1] },
        { id: 'bench', name: '卧推凳 ×3', desc: '可调靠背（0°/15°/30°）+ 腿垫 + 铃片收纳；独立卧推立柱带安全钩。', pos: [2.7, 1.2, -3.0] },
        { id: 'db', name: '哑铃 2–40kg', desc: '两层 16 只六角包胶哑铃，2.5kg 递增；旁边是可调训练凳。', pos: [6.0, 1.35, -0.4] },
        { id: 'cable', name: '龙门架', desc: '双塔配重片 + 高低滑轮，可做夹胸、面拉、绳索下压；配 D 把与脚踝带。', pos: [-6.05, 1.9, 0.0] },
        { id: 'lat', name: '高位下拉', desc: '宽握把 + 压腿垫 + 11 片配重，练背日的主力机位。', pos: [-6.0, 1.9, 2.1] },
        { id: 'leg', name: '拉伸 / 放松区', desc: '瑜伽垫 + 泡沫轴 + 拉伸带，练完花 10 分钟放松，第二天不那么酸。', pos: [-5.2, 1.0, 2.8] },
        { id: 'pullup', name: '多把位引体杆', desc: '壁挂式，直杆 + 4 个中性握把，新手可用弹力带辅助。', pos: [6.8, 2.5, 2.5] },
        { id: 'bath', name: '更衣 / 淋浴 / 卫生间', desc: '独立卫浴附楼：男女更衣、淋浴、卫生间干湿分离；点下方「进入 3D」可单独查看。', pos: [5.4, 2.1, 4.2] }
      ],
      lights: strengthLights()
    };
  }

  /* =======================================================================
     2. 有氧运动间（16 × 10）—— 落地窗采光，器械面向窗
     ======================================================================= */
  function cardio() {
    const W = 16, D = 10, H = 4.2;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.rubberGrey, floorKey: 'cardioFloor',
      wall: TEX.bigTileGrey, wallKey: 'cardioWall',
      ceilColor: 0xb4b8bd, doorW: 2.4, noBack: true
    });
    g.add(sh.group);

    // 后墙整面落地窗（面向园区绿地）—— 后墙本身由窗替代，玻璃外才有天光
    g.add(K.windowWall(16, 4.2, 0, 0, -D / 2 + 0.1, 0));

    // 跑步机 ×6：一字排开面向落地窗
    const runners = [-5.6, -3.4, -1.2, 1.0, 3.2, 5.4];
    runners.forEach(x => g.add(K.treadmill(x, -3.35, 0)));

    // 椭圆机 ×4（第二排，错位）
    [-4.6, -2.2, 0.6, 3.0].forEach(x => g.add(K.elliptical(x, -0.9, 0)));

    // 划船机 ×2（右侧，靠墙）
    g.add(K.rower(5.6, 1.5, Math.PI / 2));
    g.add(K.rower(5.6, 3.1, Math.PI / 2));

    // 动感单车 ×3（左侧）
    [-6.2, -6.2, -6.2].forEach((x, i) => g.add(K.spinBike(x, 0.4 + i * 0.9, Math.PI / 2)));

    // 饮水机 / 风扇 / 毛巾架 / 绿植
    g.add(K.waterCooler(7.2, 3.6, -Math.PI / 2));
    g.add(K.wallFan(7.85, 2.7, 2.0, -Math.PI / 2));
    g.add(K.wallFan(-7.85, 2.7, 2.0, Math.PI / 2));
    g.add(K.benchSeat(4.0, 3.6, 0, 2.0, 0x3a3d42));
    g.add(K.plant(-7.2, 4.0, 1.0, true));
    g.add(K.plant(7.2, 0.4, 0.9));

    // 心率联动屏（侧墙）
    g.add(K.scoreBoard(2.2, 0.7, 7.85, 2.2, -1.6, -Math.PI / 2));

    g.add(K.figure(6.6, 2.2, Math.PI));
    g.add(K.floorLine(13, 0.06, 0, 0.4, 0));

    for (const lx of [-5.4, 0, 5.4]) {
      g.add(K.lightStrip(4.2, lx, H - 0.08, 1.4, 0, 0xeaf4ff));
    }

    return {
      group: g, title: '有氧运动间',
      bounds: { x: [-7.6, 7.6], z: [-4.7, 4.7] },
      zones: [
        zone('entry', '入口', 0, 4.4, 0, -2.0),
        zone('run', '跑步机排', -1.2, 0.2, -2.4, -3.4),
        zone('elliptical', '椭圆机区', 2.2, 1.6, -1.0, -1.0),
        zone('rower', '划船 & 单车', 2.6, 4.1, 5.8, 2.2)
      ],
      top: { x: 0, y: 10.5, z: 3.6, yaw: 0, pitch: -Math.PI / 2.55 },
      hotspots: [
        { id: 'run', name: '跑步机 ×6', desc: '全部面向落地窗，配 15.6 寸触屏 + 心率扶手，可同步手环配速。', pos: [-1.2, 1.3, -3.35] },
        { id: 'ell', name: '椭圆机 ×4', desc: '低冲击有氧，步幅 51cm，带坡度调节；面向绿植侧采光。', pos: [0.6, 1.2, -0.9] },
        { id: 'row', name: '划船机 ×2', desc: '风阻划船机，可练全身 86% 肌群；靠右墙留出 1.2m 安全距离。', pos: [5.6, 1.0, 2.3] },
        { id: 'win', name: '整面落地窗', desc: '3.2m 高 Low-E 中空玻璃，遮阳系数 0.38，跑步时正对园区绿地。', pos: [0, 2.4, -4.9] }
      ]
    };
  }

  /* =======================================================================
     3. 私教 1 号间（6.4 × 5）—— 近景、私密
     ======================================================================= */
  function private_() {
    const W = 6.4, D = 5, H = 3.4;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.woodOak, floorKey: 'privateFloor', floorRough: 0.55,
      wall: TEX.bigTileGrey, wallKey: 'privateWall',
      ceilColor: 0xe8e4dc, doorW: 1.6
    });
    g.add(sh.group);

    // 侧墙半身镜
    g.add(K.mirrorWall(3.2, 2.0, -W / 2 + 0.12, 0.35, -0.6, Math.PI / 2));

    // 私教区地垫
    const matt = K.box(3.4, 0.03, 2.6, K.M('ptMatt', { color: 0x3f4348, r: 0.9 }), 0.4, 0.02, 0.2);
    matt.receiveShadow = true;
    g.add(matt);

    // 训练凳 + 可调哑铃 + 体测仪 + 按摩床
    g.add(K.benchPress(0.2, 0.6, Math.PI / 2, 0.35));
    g.add(K.dumbbellRack(1.6, -2.0, 0, 5));
    g.add(K.bodyComposition(2.4, -1.6, -0.4));
    g.add(K.massageBed(-2.0, 1.4, Math.PI / 2));

    // 隔断帘（可拉合，保证一对一私密）
    g.add(K.dividerCurtain(1.7, 2.5, 2.0, 0.9, 0, 0xb8a894));

    // 辅具 + 香薰 + 绿植
    g.add(K.propCabinet(1.1, 1.2, 0.42, -2.4, -2.1, 0));
    g.add(K.yogaMat(-1.4, -0.4, 0, 0x8fa89b));
    g.add(K.aromaDiffuser(-2.2, 1.2, -0.1));
    g.add(K.plant(2.6, 0.8, 0.75));

    g.add(K.figure(-2.5, 0.6, Math.PI));
    g.add(K.lightStrip(2.4, 0, H - 0.06, 0.2, 0, 0xfff0d8));
    g.add(K.lightStrip(1.6, 0, H - 0.06, -1.8, 0, 0xfff0d8));

    return {
      group: g, title: '私教 1 号间',
      bounds: { x: [-2.8, 2.8], z: [-2.1, 2.1] },
      zones: [
        zone('entry', '入口', 0, 2.25, 0, -1.2),
        zone('train', '训练区', -1.4, 1.5, 0.6, -0.4),
        zone('test', '体测区', 1.0, 1.6, 2.0, -1.6)
      ],
      top: { x: 0, y: 5.6, z: 2.0, yaw: 0, pitch: -Math.PI / 2.5 },
      hotspots: [
        { id: 'bench', name: '可调训练凳', desc: '0-85° 无级调节，私教课做哑铃推举 / 上斜飞鸟的主力器械。', pos: [0.2, 0.9, 0.6] },
        { id: 'body', name: '体测仪', desc: 'InBody 同规格八电极，2 分钟出体脂率、骨骼肌、内脏脂肪等级，课前课后各测一次。', pos: [2.4, 1.2, -1.6] },
        { id: 'bed', name: '按摩床', desc: '私教课后的筋膜放松位，配一次性床单与热毛巾。', pos: [-2.0, 0.9, 1.4] },
        { id: 'curtain', name: '隔断帘', desc: '拉合后形成独立 6㎡ 训练舱，一对一授课不被打扰。', pos: [1.2, 1.6, 1.9] }
      ]
    };
  }

  /* =======================================================================
     4. 团操房（16 × 11）—— 镜墙 + 把杆 + 投影 + 垫阵列 + 单车
     ======================================================================= */
  function group_() {
    const W = 16, D = 11, H = 4.6;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.woodOak, floorKey: 'groupFloor', floorRough: 0.5,
      wall: TEX.bigTileGrey, wallKey: 'groupWall',
      ceilColor: 0x8e939a, doorW: 2.6
    });
    g.add(sh.group);

    // 左墙整面镜（团操标准配置）+ 把杆
    g.add(K.mirrorWall(9.6, 2.9, -W / 2 + 0.12, 0.3, -1.0, Math.PI / 2));
    g.add(K.barre(9.0, -W / 2 + 0.42, 0, -1.0, Math.PI / 2));

    // 前墙投影幕
    g.add(K.projectorScreen(5.2, 2.9, 0, H - 0.35, -D / 2 + 0.2, 0));

    // 四角音响
    g.add(K.speaker(-W / 2 + 0.5, 3.0, -D / 2 + 0.5, 0.6));
    g.add(K.speaker(W / 2 - 0.5, 3.0, -D / 2 + 0.5, -0.6));
    g.add(K.speaker(-W / 2 + 0.5, 3.0, D / 2 - 0.6, 2.5));
    g.add(K.speaker(W / 2 - 0.5, 3.0, D / 2 - 0.6, -2.5));

    // 瑜伽垫阵列 4 × 5（彩色交替）
    const matCols = [0x8fb8a0, 0x9fb0c8, 0xc8b48f, 0xb89fb0, 0x8fb8b8];
    let mi = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const px = -4.6 + c * 1.05;
        const pz = -2.2 + r * 1.85;
        g.add(K.yogaMat(px, pz, 0, matCols[mi % matCols.length]));
        mi++;
      }
    }

    // 动感单车 ×6（右侧一排）
    for (let i = 0; i < 6; i++) {
      g.add(K.spinBike(6.2, -2.2 + i * 1.05, -Math.PI / 2));
    }

    // 踏板 / 辅具柜 / 饮水机
    for (let i = 0; i < 4; i++) {
      g.add(K.box(0.72, 0.2, 0.36, K.M('step:' + i, { color: 0x4a4e54, r: 0.7 }), -5.2 + i * 0.8, 0.1, 3.9));
    }
    g.add(K.propCabinet(1.6, 1.3, 0.5, 3.4, 4.5, Math.PI));
    g.add(K.waterCooler(-7.2, 4.3, Math.PI));
    g.add(K.plant(3.0, -4.4, 0.9));

    g.add(K.figure(-4.6, 2.6, Math.PI));
    for (const lx of [-5.4, 0, 5.4]) {
      g.add(K.lightStrip(5.0, lx, H - 0.08, -1.6, 0, 0xfff3dc));
      g.add(K.lightStrip(5.0, lx, H - 0.08, 2.2, 0, 0xffe8c8));
    }

    return {
      group: g, title: '团操房',
      bounds: { x: [-7.6, 7.6], z: [-5.2, 5.2] },
      zones: [
        zone('entry', '入口', 0, 4.9, 0, -1.5),
        zone('stage', '讲台', -3.6, -3.6, 0.4, 0.6),
        zone('mirror', '镜墙把杆', 1.6, 0.6, -7.6, -0.6),
        zone('bike', '单车区', 3.4, 3.0, 6.2, 0.2)
      ],
      top: { x: 0, y: 11.5, z: 4.0, yaw: 0, pitch: -Math.PI / 2.6 },
      hotspots: [
        { id: 'mirror', name: '9.6m 镜墙 + 把杆', desc: '整面防爆镜 + 双层芭蕾把杆，团操 / 形体课的标准配置。', pos: [-7.3, 1.6, -1.0] },
        { id: 'screen', name: '5.2m 投影幕', desc: '4000 流明激光投影，可投跟练课程与心率排行榜。', pos: [0, 3.2, -5.2] },
        { id: 'mat', name: '瑜伽垫阵列 20 位', desc: '4×5 阵列，垫间距 1.05m，保证动作不互相干扰。', pos: [-1.5, 0.1, -1.2] },
        { id: 'bike', name: '动感单车 ×6', desc: '磁控阻力，每车配独立功率显示，可做小队对抗。', pos: [6.2, 1.2, 0.2] }
      ]
    };
  }

  /* =======================================================================
     5. 瑜伽冥想室（12 × 7.5）—— 浅木地板、纱帘、柔光
     ======================================================================= */
  function yoga() {
    const W = 12, D = 7.5, H = 3.6;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.woodOak, floorKey: 'yogaFloor', floorRough: 0.45,
      wall: TEX.bigTileGrey, wallKey: 'yogaWall',
      ceilColor: 0xece8e0, doorW: 1.8, noRight: true
    });
    g.add(sh.group);

    // 右侧整面窗 + 纱帘（柔光）—— 右墙由窗替代
    g.add(K.windowWall(7.5, 3.6, W / 2 - 0.1, 0, 0, -Math.PI / 2));
    g.add(K.sheer(7.2, 3.2, W / 2 - 0.3, 0.05, 0, -Math.PI / 2, TEX.fabricBeige));

    // 地暖（踢脚线暖光，低色温）
    g.add(K.lightStrip(10.4, 0, 0.14, -D / 2 + 0.2, 0, 0xffb877));
    g.add(K.lightStrip(D - 0.6, -W / 2 + 0.2, 0.14, 0, Math.PI / 2, 0xffb877));

    // 垫阵列 3 × 4（更疏，留冥想空间）
    const cols = [0xc8b8a0, 0x9fb0a8, 0xb8a8c0, 0xa8b8a0];
    let i = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        g.add(K.yogaMat(-3.4 + c * 1.1, -2.0 + r * 1.9, 0, cols[i % cols.length]));
        i++;
      }
    }

    // 辅具柜 + 砖 / 抱枕
    g.add(K.propCabinet(1.8, 1.2, 0.5, -4.6, -D / 2 + 0.4, 0));
    for (let b = 0; b < 3; b++) {
      g.add(K.yogaBlock(-3.2 + b * 0.3, 0.12, -D / 2 + 0.6, b * 0.3, 0xd6c8a8));
    }
    // 抱枕（圆柱）
    for (const [px, pz] of [[2.6, 2.0], [3.2, 1.4]]) {
      const bol = K.cyl(0.16, 0.16, 0.5, K.M('bolster', { color: 0xb8a894, r: 0.88 }), px, 0.16, pz, 14);
      bol.rotation.z = Math.PI / 2;
      g.add(bol);
    }

    // 香薰 ×2 + 绿植
    g.add(K.aromaDiffuser(4.6, 0, -2.6));
    g.add(K.aromaDiffuser(-5.2, 0, 2.4));
    g.add(K.plant(-5.2, 1.6, 0.85, true));
    g.add(K.plant(5.0, -3.0, 0.7));

    g.add(K.sign('呼吸 · 觉察 · 松弛', 'YOGA & MEDITATION', 2.6, 0.8, -1.0, 2.15, -D / 2 + 0.12, 0, '#5c6b58'));
    g.add(K.figure(-4.2, 0.8, Math.PI));
    // 低角度柔光：只做灯带，不做刺眼射灯
    for (const lz of [-2.2, 0.6, 3.0]) {
      g.add(K.lightStrip(9.0, 0, H - 0.07, lz, 0, 0xffe4c0));
    }

    return {
      group: g, title: '瑜伽冥想室',
      bounds: { x: [-5.7, 5.7], z: [-3.3, 3.3] },
      zones: [
        zone('entry', '入口', -1.2, 2.7, 3.2, -0.4),
        zone('mat', '垫区', 0.8, 2.2, 0.0, -1.4),
        zone('props', '辅具角', 2.4, -0.6, -4.6, -2.4)
      ],
      top: { x: 0, y: 8.2, z: 2.8, yaw: 0, pitch: -Math.PI / 2.55 },
      hotspots: [
        { id: 'mat', name: '瑜伽垫 12 位', desc: '3×4 阵列，间距 1.9m，留出冥想与呼吸练习空间；配 6mm 天然橡胶垫。', pos: [-1.2, 0.1, -0.4] },
        { id: 'props', name: '瑜伽辅具柜', desc: '瑜伽砖 / 伸展带 / 毛毯 / 抱枕，课后请放回原位。', pos: [-4.6, 1.2, -3.2] },
        { id: 'sheer', name: '落地纱帘', desc: '双层纱帘过滤午后西晒，室内维持柔和漫射光。', pos: [5.6, 1.8, 1.2] },
        { id: 'heat', name: '地暖', desc: '地面恒温 26℃，冬季赤足练习不冰脚，也帮助肌肉放松。', pos: [0, 0.2, -3.2] }
      ]
    };
  }

  /* =======================================================================
     6. 拉伸恢复区（10 × 6）
     ======================================================================= */
  function stretch() {
    const W = 10, D = 6, H = 3.6;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.rubberGrey, floorKey: 'stretchFloor',
      wall: TEX.bigTileGrey, wallKey: 'stretchWall',
      ceilColor: 0xeaece6, doorW: 2.0
    });
    g.add(sh.group);

    // 按摩床 ×2（靠窗侧）
    g.add(K.massageBed(-2.6, -1.4, 0));
    g.add(K.massageBed(0.2, -1.4, 0));

    // 泡沫轴架 + 拉伸架
    g.add(K.foamRollerRack(-4.0, 1.6, Math.PI / 2));
    g.add(K.stretchRack(3.4, -1.8, 0));

    // 隔帘 ×2（分成两个恢复舱）
    g.add(K.dividerCurtain(2.2, 2.4, -3.3, 0.35, 0, 0xb8c4bc));
    g.add(K.dividerCurtain(2.2, 2.4, 3.3, 0.35, 0, 0xb8c4bc));

    // 瑜伽垫（地面拉伸位）+ 筋膜枪台
    g.add(K.yogaMat(3.6, 1.6, Math.PI / 2, 0x9fb8a8));
    g.add(K.yogaMat(2.0, 1.6, Math.PI / 2, 0x9fb8a8));
    g.add(K.box(0.8, 0.75, 0.5, K.WOOD(), -4.2, 0.38, -2.0));
    g.add(K.box(0.06, 0.1, 0.1, K.STEEL_DARK(), -4.2, 0.85, -2.0));

    // 饮水机 + 香薰 + 绿植
    g.add(K.waterCooler(4.2, 2.2, Math.PI));
    g.add(K.aromaDiffuser(-4.2, 0.76, -2.0));
    g.add(K.plant(-4.5, 0.2, 0.8, true));

    g.add(K.figure(3.8, 1.8, Math.PI));
    for (const lx of [-3.0, 1.6]) {
      g.add(K.lightStrip(3.2, lx, H - 0.07, -1.0, 0, 0xe8f4e8));
      g.add(K.lightStrip(3.2, lx, H - 0.07, 2.0, 0, 0xe8f4e8));
    }

    return {
      group: g, title: '拉伸恢复区',
      bounds: { x: [-4.7, 4.7], z: [-2.7, 2.7] },
      zones: [
        zone('entry', '入口', 0, 2.6, 0, -1.6),
        zone('bed', '按摩床', -1.0, 1.2, 0.2, -1.4),
        zone('rack', '拉伸架', 1.2, 1.2, 3.4, -1.8)
      ],
      top: { x: 0, y: 6.8, z: 2.4, yaw: 0, pitch: -Math.PI / 2.55 },
      hotspots: [
        { id: 'bed', name: '按摩床 ×2', desc: '可调床头，配一次性床单；团课后的被动拉伸位。', pos: [-2.6, 0.9, -1.4] },
        { id: 'rack', name: '拉伸架', desc: '三层横杆 + 弹力带，做胸椎伸展与髋屈肌拉伸。', pos: [3.4, 1.4, -1.8] },
        { id: 'foam', name: '泡沫轴 / 筋膜枪', desc: '三种硬度泡沫轴 + 4 把筋膜枪，训练后放松用，用完请消毒。', pos: [-4.0, 1.2, 1.6] },
        { id: 'curtain', name: '隔断帘', desc: '拉合后形成独立恢复舱，适合需要安静的深层放松。', pos: [-3.3, 1.6, 0.35] }
      ]
    };
  }

  /* =======================================================================
     7. 乒乓 & 台球间（13 × 8.5）
     ======================================================================= */
  function ball() {
    const W = 13, D = 8.5, H = 4.0;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.woodDark, floorKey: 'ballFloor', floorRough: 0.5,
      wall: TEX.hplDark, wallKey: 'ballWall',
      ceilColor: 0x9a9084, doorW: 2.2
    });
    g.add(sh.group);

    // 乒乓台 ×2（左侧，长边沿 X）
    g.add(K.pingpongTable(-3.6, -1.9, 0));
    g.add(K.pingpongTable(-3.6, 1.9, 0));

    // 台球桌（右侧）
    g.add(K.poolTable(3.1, -0.6, Math.PI / 2));

    // 计分屏（后墙）
    g.add(K.scoreBoard(2.6, 0.8, 0, 2.6, -D / 2 + 0.18, 0));

    // 球拍架 + 球桶
    g.add(K.box(1.2, 0.9, 0.35, K.WOOD_DARK(), -5.6, 0.45, 3.4));
    for (let i = 0; i < 3; i++) {
      g.add(K.box(0.17, 0.02, 0.17, K.M('paddleR', { color: 0xb8433a, r: 0.6 }), -5.9 + i * 0.3, 0.92, 3.4));
    }
    g.add(K.cyl(0.12, 0.12, 0.22, K.M('ballBucket', { color: 0x2a2c30, r: 0.6 }), -4.4, 0.11, 3.4, 12));

    // 观赛长凳 + 饮水机 + 绿植
    g.add(K.benchSeat(0, 3.3, 0, 2.6, 0x4a3a2c));
    g.add(K.waterCooler(5.4, 3.4, Math.PI));
    g.add(K.plant(-6.0, -3.2, 0.9, true));
    g.add(K.plant(5.9, -3.2, 0.8));

    g.add(K.figure(5.2, 2.6, Math.PI));
    for (const lx of [-4.2, 0.6, 4.8]) {
      g.add(K.lightStrip(3.4, lx, H - 0.08, 0, 0, 0xfff2d8));
    }

    return {
      group: g, title: '乒乓 & 台球间',
      bounds: { x: [-6.1, 6.1], z: [-3.9, 3.9] },
      zones: [
        zone('entry', '入口', 0, 3.6, 0, -1.6),
        zone('pingpong', '乒乓区', 0.4, 3.0, -3.6, 0.0),
        zone('pool', '台球区', 0.0, 1.4, 3.1, -0.6)
      ],
      top: { x: 0, y: 9.2, z: 3.2, yaw: 0, pitch: -Math.PI / 2.6 },
      hotspots: [
        { id: 'pp', name: '乒乓台 ×2', desc: '红双喜标准台 2.74×1.525m，配 6 支球拍与 60 只训练球。', pos: [-3.6, 0.9, -1.9] },
        { id: 'pool', name: '台球桌', desc: '8 尺美式台，22 点台呢，配全套球与三角架；部门赛主场地。', pos: [3.1, 0.95, -0.6] },
        { id: 'score', name: '计分屏', desc: '扫码录入比分，自动生成部门联赛排名。', pos: [0, 2.6, -4.1] },
        { id: 'rack', name: '球拍架', desc: '球拍 / 球桶自取，用完请归位；胶皮每季度更换一次。', pos: [-5.6, 0.9, 3.4] }
      ]
    };
  }

  /* ------------------------------------------------------------ 注册表 */
  const BUILDERS = {
    strength, cardio, private: private_, group: group_, yoga, stretch, ball
  };

  const LABELS = {
    strength: '力量训练间', cardio: '有氧运动间', private: '私教 1 号间',
    group: '团操房', yoga: '瑜伽冥想室', stretch: '拉伸恢复区', ball: '乒乓 & 台球间'
  };

  function build(sceneId) {
    const fn = BUILDERS[sceneId] || BUILDERS.strength;
    const spec = fn();
    spec.id = sceneId;
    return spec;
  }

  function exists(sceneId) { return !!BUILDERS[sceneId]; }

  return { init, build, exists, LABELS };
})();
