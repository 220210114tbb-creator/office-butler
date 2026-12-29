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
    // 左墙高窗进来的日光：斜射落地，在自由力量区拉出一道亮边
    const sun = new THREE.DirectionalLight(0xfff0d6, 1.25);
    sun.position.set(-11, 6.2, 4.2);
    sun.target.position.set(2.2, 0, -1.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0012;
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 30;
    g.add(sun, sun.target);
    return g;
  }

  function strength() {
    /* 严格照实景：黑色裸露天花 + 长条线性灯 / 深炭灰橡胶地 + 黄线分区 /
       背墙左段整面镜墙、右段深灰墙 + 一道黑色门洞 /
       右手墙是炭灰色软包墙，白色 NO PAIN NO GAIN 大字，字下一整排哑铃架 /
       一排黑色 power rack 带彩片，中间散着两张可调凳。 */
    const W = 14, D = 9, H = 4.2;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.rubberGym, floorKey: 'gymFloorV12', floorColor: 0x5a5651,
      wall: TEX.bigTileGrey, wallKey: 'gymGreyV12', wallColor: 0x8e8b86,
      ceilColor: 0x17181b, doorW: 2.4
    });
    g.add(sh.group);

    /* ---------------- 地面：深灰橡胶 + 浅灰训练垫 + 黄线 ---------------- */
    // 中间一块浅一点的灰垫（实景里踩出来的那块大垫子）
    g.add(K.box(7.6, 0.02, 3.9, K.M('gymMatBig', { color: 0x6a6660, r: 0.96 }), 1.4, 0.01, 0.5));
    g.add(K.box(6.2, 0.02, 2.5, K.M('gymMatRack', { color: 0x4a4744, r: 0.97 }), -2.6, 0.01, -1.9));
    // 黄色分区线：圈出自由力量区（实景那条橙黄细线）
    const zA = -1.2, zB = 2.7, xA = -6.1, xB = 6.1;
    g.add(K.floorLine(xB - xA, 0.06, 0.0, zA, 0));
    g.add(K.floorLine(xB - xA, 0.06, 0.0, zB, 0));
    g.add(K.floorLine(0.06, zB - zA, xA, (zA + zB) / 2, 0));
    g.add(K.floorLine(0.06, zB - zA, xB, (zA + zB) / 2, 0));

    /* ---------------- 背墙：左段镜墙 / 右段深灰墙 + 黑门洞 ---------------- */
    g.add(K.mirrorWallPro(7.6, 2.86, -2.55, 1.5, -D / 2 + 0.09, 0));
    // 镜墙上方黑色封板
    g.add(K.box(7.7, H - 2.94, 0.07, K.M('mirrorTop', { color: 0x17191c, r: 0.72, m: 0.2 }), -2.55, (H + 2.94) / 2, -D / 2 + 0.1));
    // 右段：炭灰墙板
    g.add(K.box(5.6, H - 0.02, 0.06, K.M('gymBackDark', { color: 0x3d3b39, r: 0.94, m: 0.02 }), 4.2, (H - 0.02) / 2, -D / 2 + 0.11));
    // 那道黑色门洞（实景镜墙与 NO PAIN 墙之间）
    g.add(K.box(1.12, 2.34, 0.1, K.M('gymDarkDoor', { color: 0x141518, r: 0.62, m: 0.06 }), 2.1, 1.17, -D / 2 + 0.16));
    g.add(K.box(1.24, 0.07, 0.14, K.M('gymDoorFrame', { color: 0x24262a, r: 0.5, m: 0.4 }), 2.1, 2.37, -D / 2 + 0.16));
    for (const sx of [1.5, 2.7]) g.add(K.box(0.07, 2.4, 0.14, K.M('gymDoorFrame2', { color: 0x24262a, r: 0.5, m: 0.4 }), sx, 1.2, -D / 2 + 0.16));
    g.add(K.sign('更衣 · 淋浴 · 卫生间', '穿过这道门 →', 1.5, 0.3, 2.1, 2.62, -D / 2 + 0.2, 0, '#15171b'));

    /* ---------------- 右手墙：NO PAIN NO GAIN + 一整排哑铃架 ---------------- */
    // 炭灰色软包墙板（实景右手那一整面）
    g.add(K.box(0.07, H - 0.02, 8.5, K.M('gymRightWall', { color: 0x494642, r: 0.95, m: 0.02 }), 6.95, (H - 0.02) / 2, -0.15));
    for (const zz of [-4.2, -2.8, -1.4, 0, 1.4, 2.8]) {
      g.add(K.box(0.09, H - 0.1, 0.02, K.M('gymWallSeam', { color: 0x3b3835, r: 0.95 }), 6.93, (H - 0.1) / 2, zz));
    }
    // 顶部洗墙灯带（照片里墙顶那条亮线）
    g.add(K.lightStrip(8.3, 6.9, 3.86, -0.15, Math.PI / 2, 0xffd9a0));
    g.add(K.box(0.12, 0.06, 8.3, K.M('gymCoveBox', { color: 0x2a2724, r: 0.7 }), 6.92, 3.9, -0.15));
    // 白色大字标语（两行，靠上）
    g.add(K.wallSlogan(['NO PAIN', 'NO GAIN'], 3.3, 1.6, 6.88, 2.86, -3.0, -Math.PI / 2, { color: '#f4f2ec' }));

    // 字下一整排哑铃架（2 台并排到墙）+ 前面一张训练凳
    g.add(K.dumbbellRackPro(6.34, -2.55, -Math.PI / 2));
    g.add(K.dumbbellRackPro(6.34, -0.2, -Math.PI / 2));
    g.add(K.adjustableBench(5.15, -1.95, -Math.PI / 2 + 0.06, { incline: 0.22 }));
    // 墙角绿植（实景 NO PAIN 墙左边那盆天堂鸟）
    g.add(K.plant(5.3, -3.85, 1.28, true));

    /* ---------------- 一排 power rack（黑架 + 彩片，面朝走道） ---------------- */
    const rackX = [-4.5, -2.0, 0.5];
    rackX.forEach((px, i) => {
      g.add(K.squatRackPro(px, -2.5, 0));
      // 架前踏步黑垫
      g.add(K.box(1.9, 0.015, 1.5, K.M('rackPad' + i, { color: 0x2b2926, r: 0.98 }), px, 0.008, -1.5));
    });
    // 片树（补在第三台架子右边）
    g.add(K.plateTree(2.05, -3.6, 0));

    /* ---------------- 中间：两张可调凳（实景前景那两张） ---------------- */
    g.add(K.adjustableBench(0.55, 1.35, 0.42, { incline: 0.34 }));
    g.add(K.adjustableBench(1.95, 2.05, -0.26, {}));

    /* ---------------- 左手墙：横向高窗 + 龙门架 / 高位下拉 ---------------- */
    g.add(K.windowWall(4.6, 1.62, -W / 2 + 0.1, 2.24, -0.9, Math.PI / 2));
    g.add(K.windowWall(2.4, 1.62, -W / 2 + 0.1, 2.24, 2.4, Math.PI / 2));
    g.add(K.cableCrossover(-6.02, -2.2, Math.PI / 2));
    g.add(K.latPulldown(-5.98, 0.4, Math.PI / 2));
    g.add(K.legPress(-5.9, 2.5, Math.PI / 2));

    // 左墙深灰墙裙（照片里墙脚那道暗色）
    g.add(K.wainscot(8.4, 0.95, -W / 2 + 0.09, 0, 0, Math.PI / 2));

    /* ---------------- 前区（入口侧）：毛巾 / 消毒 / 饮水 / 休息凳 ---------------- */
    g.add(K.towelRack(3.3, 3.7, Math.PI));
    g.add(K.sanitizerStation(4.45, 3.72));
    g.add(K.benchSeat(5.62, 3.42, Math.PI, 1.5, 0x3a3d42));
    g.add(K.waterCooler(6.42, 3.72, -Math.PI / 2));
    g.add(K.plant(-6.5, 3.8, 0.95));

    // 右墙：多把位引体杆 + 挂钟 + 提示牌
    g.add(K.wallPullupBar(6.86, 2.45, 2.4, 1.7));
    g.add(K.wallClock(6.86, 3.15, 2.9, -Math.PI / 2));
    g.add(K.sign('杠铃归位', '用后放回片树 / 深蹲架', 1.4, 0.34, 6.86, 2.05, 2.9, -Math.PI / 2, '#1f2226'));

    // 左墙海报
    g.add(K.sign('训练前 10 分钟热身', '动态拉伸 · 空杆热身 · 循序渐进', 2.0, 0.52, -6.86, 2.6, 1.7, Math.PI / 2, '#1f2226'));

    /* ---------------- 天花：黑色格栅 + 桥架 + 长条线性灯 ---------------- */
    g.add(K.ceilingGym(W - 0.6, D - 0.6, H - 0.06));

    // 人形尺度参照（哑铃区旁边，不挡主视觉）
    g.add(K.figureAthlete(4.0, -0.15, Math.PI * 0.9));

    return {
      group: g, title: '力量训练间',
      bounds: { x: [-6.6, 6.6], z: [-4.2, 4.2] },
      zones: [
        zone('entry', '入口', -2.6, 3.7, 2.4, -3.0),
        zone('rack', '深蹲架', -1.8, -0.6, -3.6, -2.5, -0.06),
        zone('bench', '训练凳', 2.0, 2.2, 1.4, 0.6, -0.1),
        zone('dumbbell', '哑铃区', 3.8, 1.4, 6.2, -0.6),
        zone('cable', '龙门架', -4.2, 2.9, -6.1, -2.0),
        zone('slogan', '自由力量', 2.6, -0.6, 6.4, -3.0, -0.04)
      ],
      top: { x: 0, y: 9.6, z: 3.2, yaw: 0, pitch: -Math.PI / 2.52 },
      hotspots: [
        { id: 'slogan', name: 'NO PAIN NO GAIN', desc: '右手整面炭灰软包墙，白色无衬线大字 + 墙顶一道洗墙灯带，字下一整排哑铃。', pos: [6.6, 2.85, -3.0] },
        { id: 'squat', name: '深蹲架 ×3', desc: '商用 power rack 一排：孔位立柱 + J 钩 + 保护臂 + 片柱，配 2.2m 奥杆与 25/20/15kg 彩片，正对整面镜墙可自查动作。', pos: [-2.0, 1.6, -2.5] },
        { id: 'bench', name: '可调训练凳', desc: '无立柱单凳，靠背 0°/15°/30° 可调，练肩、练胸、划船都推它出来。', pos: [3.4, 1.0, 1.0] },
        { id: 'db', name: '哑铃 2–40kg', desc: '沿墙两层斜托哑铃架，2.5kg 递增，整排到 40kg；取完对着镜子做。', pos: [6.3, 1.3, -0.8] },
        { id: 'cable', name: '龙门架', desc: '双塔配重片 + 高低滑轮，可做夹胸、面拉、绳索下压；配 D 把与脚踝带。', pos: [-6.05, 1.9, -2.2] },
        { id: 'lat', name: '高位下拉', desc: '宽握把 + 压腿垫 + 11 片配重，练背日的主力机位。', pos: [-6.0, 1.9, 0.4] },
        { id: 'leg', name: '倒蹬机', desc: '45° 倒蹬，练腿日压轴；旁边墙上贴着热身提示。', pos: [-5.9, 1.3, 2.5] },
        { id: 'bath', name: '更衣 / 淋浴 / 卫生间', desc: '背墙那道黑门进去就是卫浴附楼：男女更衣、淋浴、卫生间干湿分离。点这里直接走进去。', pos: [2.1, 2.1, -4.2], to: ['lockerF', 'showerF', 'wcF', 'lockerM', 'showerM', 'wcM'] }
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

  /* =======================================================================
     V2.7 场馆公共区（对标实景照片）
     -----------------------------------------------------------------------
     入口厅 / 女更衣 / 男更衣 / 女淋浴 / 男淋浴 / 女卫 / 男卫，七个场景共用
     一套「浅橡木 + 米黄大理石 + 黑框玻璃 + 密集筒灯」的装修语言，
     只在功能件上分开（柜子 / 淋浴单元 / 洗手台 / 小便斗 / 隔间）。
     ======================================================================= */

  /** 公共区灯光：暖白面光 + 一盏带阴影的主光（接触阴影由主光产生） */
  function publicLights(w, d, h, opt) {
    opt = opt || {};
    const g = new THREE.Group();
    g.add(new THREE.AmbientLight(opt.ac || 0xfff4e6, opt.amb == null ? 0.26 : opt.amb));
    g.add(new THREE.HemisphereLight(0xfff8ee, 0x2a2520, opt.hemi == null ? 0.2 : opt.hemi));
    const nx = opt.nx || 3, nz = opt.nz || 2;
    for (let r = 0; r < nz; r++) {
      for (let c = 0; c < nx; c++) {
        const p = new THREE.PointLight(opt.pc || 0xfff0da, opt.pi == null ? 1.55 : opt.pi, Math.max(w, d) * 0.82, 1.45);
        p.position.set(-w / 2 + (w / (nx + 1)) * (c + 1), h - 0.35, -d / 2 + (d / (nz + 1)) * (r + 1));
        g.add(p);
      }
    }
    const main = new THREE.SpotLight(0xfff3e0, opt.sp == null ? 16 : opt.sp, Math.max(w, d) * 1.2, 1.05, 0.9, 1.4);
    main.position.set(0, h - 0.12, 0.2);
    main.target.position.set(0, 0, -1.2);
    main.castShadow = true;
    main.shadow.mapSize.set(1024, 1024);
    main.shadow.bias = -0.0009;
    main.shadow.camera.near = 0.5;
    main.shadow.camera.far = Math.max(w, d) * 1.4;
    g.add(main, main.target);
    return g;
  }

  /* ---------------------------------------------------------------------
     1. 入口厅（14 × 10）—— 木格栅背墙 + 发光 Logo + 大理石前台 + 自动门
     --------------------------------------------------------------------- */
  function lobby() {
    const W = 14, D = 10, H = 4.2;
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.marbleFloorGrey, floorKey: 'lobbyFloorV9', floorRough: 0.13,
      wall: TEX.marbleBeige, wallKey: 'lobbyWallV9',
      ceilColor: 0x1c1e21, doorW: 3.6
    });
    g.add(sh.group);

    // 背墙：整面米黄大理石 + 金色 YANGO FITNESS（实景里 Logo 直接贴在大理石上）
    g.add(K.box(12.6, 3.92, 0.08, K.M('logoWallPanel', { map: K.rep(TEX.marblePale, 5, 2), color: 0xc9bda9, r: 0.3, m: 0.06 }), 0, 1.96, -D / 2 + 0.09));
    // 两侧深色收边 + 顶上一道洗墙灯带
    g.add(K.box(0.18, 3.92, 0.16, K.M('logoWallTrim', { color: 0x241f1a, r: 0.62, m: 0.3 }), -6.3, 1.96, -D / 2 + 0.12));
    g.add(K.box(0.18, 3.92, 0.16, K.M('logoWallTrim2', { color: 0x241f1a, r: 0.62, m: 0.3 }), 6.3, 1.96, -D / 2 + 0.12));
    g.add(K.lightStrip(11.4, 0, 3.74, -D / 2 + 0.22, 0, 0xffd39a));
    g.add(K.lobbyLogo(4.3, 1.45, 0, 2.52, -D / 2 + 0.17, 0));

    // 大理石前台（背板让给 Logo 墙）
    g.add(K.receptionDesk(3.8, -0.2, -3.35, 0, { back: false }));

    // 前墙自动玻璃门
    g.add(K.autoDoor(3.5, 2.82, 0, D / 2 - 0.08, 0));

    // 地面：一道门内落尘带（不放圆毯——1.4m 的深色圆饼在竖屏里像个洞）
    g.add(K.box(3.6, 0.012, 0.9, K.M('lobbyMat', { color: 0x2a2d31, r: 0.96 }), 0, 0.006, 4.2));

    // 左侧等候区：两张布艺椅 + 圆几 + 落地灯
    g.add(K.loungeChair(-4.7, -0.9, 0.95));
    g.add(K.loungeChair(-3.3, -0.9, -0.95));
    g.add(K.roundTable(-4.0, 0.15, 0.28));
    g.add(K.cyl(0.018, 0.018, 1.5, K.GUNMETAL(), -5.9, 0.75, 0.9, 8));
    g.add(K.cyl(0.2, 0.24, 0.22, K.M('floorLampShade', { color: 0xf2e6cf, r: 0.6, em: 0xffcf94, ei: 0.9 }), -5.9, 1.6, 0.9, 20));

    // 右侧：一面玻璃隔断，里面能看到器械区（放两台跑步机做剪影）
    g.add(K.box(0.04, 3.4, 7.6, K.M('lobbyGlass', { color: 0x8fa2a8, r: 0.05, m: 0.25, t: true, o: 0.3, ds: true }), W / 2 - 0.1, 1.72, -0.6));
    for (const zz of [-4.4, -2.9, -1.4, 0.1, 1.6, 3.1]) {
      g.add(K.box(0.06, 3.5, 0.06, K.BLACK_METAL(), W / 2 - 0.09, 1.75, zz));
    }
    g.add(K.box(0.08, 0.07, 7.6, K.BLACK_METAL(), W / 2 - 0.09, 3.5, -0.6));
    g.add(K.treadmill(5.35, -1.55, -Math.PI / 2));
    g.add(K.treadmill(5.35, 0.15, -Math.PI / 2));

    // 入口闸机：实景右手边那排（3 台并排，进器械区刷卡过闸）
    for (let i = 0; i < 3; i++) g.add(K.turnstile(5.9, -1.75 + i * 1.35, Math.PI / 2));

    // 绿植：前台两侧大盆 + 门口一盆（实景里前台左手那盆天堂鸟最显眼）
    g.add(K.plant(-3.05, -3.45, 1.35, true));
    g.add(K.plant(6.3, -3.5, 1.25, true));
    g.add(K.plant(-6.4, 3.5, 0.95));

    // 左墙品牌字（照片里那种细体英文标语）
    g.add(K.wallSlogan(['MOVE WELL', 'LIVE BETTER'], 2.15, 1.12, -W / 2 + 0.11, 2.42, 0.75, Math.PI / 2, { color: '#4a443c' }));

    // 导视：更衣室 / 洗手间（沿左墙往里的通道）
    g.add(K.sign('更衣 · 淋浴 · 洗手间', '沿左侧走廊直行 12m →', 2.0, 0.44, -W / 2 + 0.12, 2.55, 1.9, Math.PI / 2, '#1a1c1f'));
    g.add(K.sign('营业时间 07:00 - 22:00', 'YANGO FITNESS · A 座 3F', 2.2, 0.38, W / 2 - 0.12, 2.35, 3.0, -Math.PI / 2, '#1a1c1f'));

    // 天花：横向木格栅吊顶 + 内嵌线性灯（代替普通平顶）
    g.add(K.ceilingSlat(W - 0.8, D - 0.8, H - 0.02, { slat: 0.042, gap: 0.105 }));

    // 门口一台立式消毒机 + 伞架（生活感）
    g.add(K.sanitizerStation(2.6, 4.0));
    g.add(K.cyl(0.16, 0.13, 0.5, K.M('umbrellaStand', { color: 0x3a3d42, r: 0.5, m: 0.4 }), 3.5, 0.25, 4.05, 14));

    g.add(K.figureAthlete(3.25, 0.35, Math.PI * 0.02));

    return {
      group: g, title: '入口厅', bg: 0x14161a,
      bounds: { x: [-6.4, 6.4], z: [-4.6, 4.4] },
      zones: [
        zone('entry', '门口', -1.6, 3.0, 0.3, -3.8, -0.02),
        zone('desk', '前台', 0.2, -0.1, -0.2, -3.4),
        zone('lounge', '等候区', -2.4, 0.9, -4.8, -0.6),
        zone('hall', '通往更衣', -4.4, 2.6, -6.6, 1.2),
        zone('gate', '入口闸机', 3.4, 1.5, 6.2, -0.4)
      ],
      top: { x: 0, y: 11.2, z: 4.2, yaw: 0, pitch: -Math.PI / 2.55 },
      hotspots: [
        { id: 'logo', name: 'YANGO FITNESS 门头', desc: '整面米黄大理石 + 金色双翼 Y 标，顶上一条洗墙灯带，只亮字不亮墙。', pos: [0, 2.65, -4.6] },
        { id: 'desk', name: '大理石前台', desc: '整块浅灰白大理石台面，前挑 8cm，下沿一条暖光灯带；访客登记 / 毛巾领用 / 私教预约都在这办。', pos: [-0.2, 1.1, -3.3] },
        { id: 'gate', name: '入口闸机', desc: '三台并排，刷卡后玻璃挡板打开；过了闸就是器械区。', pos: [5.9, 1.1, -0.4] },
        { id: 'lounge', name: '等候洽谈区', desc: '布艺单椅 + 圆几，等人、等课、面试都在这里坐。', pos: [-4.0, 0.9, -0.6] },
        { id: 'glass', name: '器械区玻璃隔断', desc: '通透玻璃隔断，前台就能看到力量区与跑步机，办卡前先看设备。', pos: [6.8, 1.8, -0.6] },
        { id: 'way', name: '前往更衣 / 淋浴', desc: '沿左侧走廊直行 12m，男女分列两侧，干湿完全分离。点这里直接走进去。', pos: [-6.4, 2.2, 1.9], to: ['lockerF', 'showerF', 'wcF', 'lockerM', 'showerM', 'wcM'] }
      ],
      lights: publicLights(W, D, H, { nx: 3, nz: 2, amb: 0.38 })
    };
  }

  /* ---------------------------------------------------------------------
     2/3. 更衣室（10 × 7）—— 浅橡木柜到顶 + 中央软包长凳 + 梳妆台
     sex: 'f' | 'm'
     --------------------------------------------------------------------- */
  function lockerRoom(sex) {
    // 实景是「窄长」的房间：柜子沿长边一长排，洗手台在对面，中间一条长凳。
    // 所以宽 5.2m、进深 10m，而不是原来那种 10 × 7 的方盒子。
    const W = 5.2, D = 10, H = 3.15;
    const female = sex === 'f';
    /* V2.8 回忆款：女更衣=粉色回忆（奶粉柜门 + 玫瑰长凳 + 灯泡梳妆镜）
       男更衣=浅蓝回忆（浅蓝柜门 + 雾蓝长凳） */
    const TH = female ? {
      key: 'rose',
      wall: TEX.wallRose, wallColor: 0xfdf4f2,
      tile: TEX.tileRose, kick: 0xf3cbd4,
      floor: TEX.checkRose, floorColor: 0xfdf6f4,
      locker: 0xefc4d2, lockerEdge: 0xfbeef3, lockerSeam: 0xcfa5b3, lockerTrim: 0x3a2c2e,
      bench: 0xe0a6ba, benchFrame: 0xf7eee8,
      skirt: 0xecc4ce, stone: 0xfff7f6, light: 0xffd9e4, spark: 0xffc6d8,
      ceil: 0xfdf6f4
    } : {
      key: 'powder',
      wall: TEX.wallPowder, wallColor: 0xf5fafd,
      tile: TEX.tilePowder, kick: 0xc9dcea,
      floor: TEX.checkPowder, floorColor: 0xf6fbff,
      locker: 0xb2cfe6, lockerEdge: 0xeef7fd, lockerSeam: 0x86a3bd, lockerTrim: 0x2a2f34,
      bench: 0x7fa8cc, benchFrame: 0xeef5fb,
      skirt: 0xc6dcec, stone: 0xf9fcff, light: 0xe2f0ff, spark: 0xbfe0f6,
      ceil: 0xf8fbfe
    };
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TH.floor, floorKey: 'lockerFloor:' + TH.key, floorTileM: 1.2, floorRough: 0.34, floorColor: TH.floorColor,
      wall: TH.wall, wallKey: 'lockerWall:' + TH.key, wallColor: TH.wallColor, skirtColor: TH.kick,
      ceilColor: TH.ceil, ceilEm: 0xffffff, ceilEi: 0.62, ceilFlat: true, doorW: 1.4
    });
    g.add(sh.group);
    // 半墙砖裙 1.15m（和卫生间同一套砖，走到哪都是这一个系列）
    g.add(K.tileSkirt(W, D, 1.15, TH.tile, { key: TH.key, cap: 0xd7b878, kick: TH.kick }));

    // 右手：整面柜子到顶（23 门，柜底一条暖光带 —— 实景里最显眼的那条横线）
    g.add(K.lockerWall(23, W / 2 - 0.25, -0.2, -Math.PI / 2, {
      h: 2.5, w: 0.42, color: TH.locker, map: null,
      edge: TH.lockerEdge, seam: TH.lockerSeam, trim: TH.lockerTrim, gold: true
    }));
    // 柜顶洗墙灯带 + 柜前地面一条暗影
    g.add(K.lightStrip(9.2, W / 2 - 0.08, 2.62, -0.2, Math.PI / 2, TH.light));

    // 左手：石材洗手台 + 背光大镜（2 盆，台角一束花）
    const vz = female ? 1.6 : 1.9;
    g.add(K.washStand(4.6, -W / 2 + 0.30, vz, Math.PI / 2, 2, {
      skirt: TH.skirt, skirtMap: TEX.woodLight, stoneMap: TEX.marblePale, stone: TH.stone, gold: female
    }));

    // 中间一条软包长凳（女=玫瑰布面 / 男=雾蓝皮面），沿房间长轴摆
    g.add(K.benchPad(3.0, 0.05, -1.1, Math.PI / 2, { pad: TH.bench, frame: TH.benchFrame }));
    for (const zz of [-2.9, 0.7]) {
      g.add(K.box(0.36, 0.4, 0.36, K.M('lkSideTable:' + TH.key, { color: 0xf6efe8, r: 0.72 }), 0.05, 0.2, zz));
      g.add(K.cyl(0.07, 0.06, 0.13, K.M('lkSideVase:' + TH.key, { color: 0xefe8da, r: 0.5 }), 0.05, 0.47, zz, 12));
      g.add(K.vaseFlower(0.05, 0.52, zz, 1.05));
    }

    if (female) {
      // 女更衣的「回忆」：靠左墙一张灯泡镜梳妆台（粉色台身 + 一圈暖光灯泡 + 圆凳 + 香水）
      const dx0 = -W / 2 + 0.34, dz0 = -2.9;
      g.add(K.box(1.3, 0.05, 0.5, K.M('lkVanityTop', { map: K.rep(TEX.marblePale, 1.4, 1), color: 0xfff8f7, r: 0.2, m: 0.05 }), dx0, 0.78, dz0));
      for (const oz of [-0.56, 0.56]) {
        g.add(K.box(0.07, 0.78, 0.44, K.M('lkVanityLeg', { color: 0xf0c9d3, r: 0.4, m: 0.08 }), dx0, 0.39, dz0 + oz));
      }
      g.add(K.box(1.24, 0.12, 0.44, K.M('lkVanityRail', { color: 0xf6dde3, r: 0.42 }), dx0, 0.12, dz0));
      g.add(K.hollywoodMirror(0.96, 1.0, -W / 2 + 0.10, 1.74, dz0, Math.PI / 2, { frame: 0xfdf2f4 }));
      // 圆凳 + 香水瓶 + 小花瓶
      g.add(K.cyl(0.17, 0.17, 0.07, K.M('lkStoolPad', { map: TEX.fabricPink, color: 0xefc0cc, r: 0.9 }), dx0 + 0.62, 0.45, dz0, 18));
      g.add(K.cyl(0.03, 0.035, 0.42, K.M('lkStoolStem', { color: 0xc8a565, r: 0.32, m: 0.75 }), dx0 + 0.62, 0.22, dz0, 10));
      g.add(K.cyl(0.15, 0.16, 0.02, K.M('lkStoolBase', { color: 0xc8a565, r: 0.4, m: 0.7 }), dx0 + 0.62, 0.012, dz0, 18));
      for (let i = 0; i < 3; i++) {
        g.add(K.cyl(0.026, 0.03, 0.1 + i * 0.03, K.M('lkPerfume:' + i, { color: [0xf3d7dd, 0xd9b8c4, 0xf7e6ea][i], r: 0.3, m: 0.2 }), dx0 - 0.36 + i * 0.1, 0.855, dz0 - 0.12, 10));
      }
      g.add(K.vaseFlower(dx0 + 0.34, 0.82, dz0 - 0.1, 0.85));
    }

    // 尽头：通往走廊的门洞（深色门套 + 走廊暖光），两侧绿植
    const dx = female ? -0.5 : 0.55;
    g.add(K.box(1.52, 2.42, 0.14, K.M('corrFrame', { color: 0x241d17, r: 0.7 }), dx, 1.21, -D / 2 + 0.07));
    g.add(K.box(1.16, 2.18, 0.03, K.M('corrGlow', { color: 0xfff0d8, r: 0.5, em: 0xffd9a4, ei: 0.8 }), dx, 1.09, -D / 2 + 0.15));
    g.add(K.box(0.05, 2.2, 0.06, K.GUNMETAL(), dx - 0.74, 1.1, -D / 2 + 0.15));
    g.add(K.box(0.05, 2.2, 0.06, K.GUNMETAL(), dx + 0.74, 1.1, -D / 2 + 0.15));
    g.add(K.plant(dx - 1.5, -D / 2 + 0.85, 1.05, true));
    g.add(K.plant(dx + 1.6, -D / 2 + 0.8, 0.95));

    if (female) {
      // 入口右侧：暗色木饰面 + 发光人形牌（实景右边缘那块）
      g.add(K.box(1.2, 2.9, 0.06, K.M('plaqueWallF', { color: 0x241d17, r: 0.7 }), W / 2 - 0.1, 1.45, 4.35));
      g.add(K.iconPlaque('female', W / 2 - 0.16, 1.95, 4.35, -Math.PI / 2, 0.42, 0.9));
    } else {
      // 男更衣：尽头那面墙挂黑白训练人像
      g.add(K.posterAthlete(1.3, 1.9, dx + 1.28, 1.95, -D / 2 + 0.1, 0));
      g.add(K.plant(-1.95, 1.9, 0.95));
    }

    // 天花：白色平顶 + 密集筒灯（窄长房间按 3 × 5 排）
    g.add(K.ceilingDownlights(W - 1.1, D - 1.6, H - 0.012, 3, 5, TH.light));
    const lg = publicLights(W, D, H, { nx: 2, nz: 4, amb: 0.34, sp: 5.6, pi: 1.15, pc: female ? 0xfff0da : 0xeaf4ff, ac: female ? 0xfff4e6 : 0xe6f2fd });
    if (!female) lg.add(new THREE.AmbientLight(0xd2e7fb, 0.22));
    for (const zz of [-3.0, 1.8]) {
      const p = new THREE.PointLight(TH.spark, female ? 0.6 : 0.95, 7.6, 1.6);
      p.position.set(0, H - 0.6, zz);
      lg.add(p);
    }

    return {
      group: g, title: female ? '女更衣室' : '男更衣室', bg: 0x16181b,
      bounds: { x: [-W / 2 + 0.45, W / 2 - 0.45], z: [-D / 2 + 0.4, D / 2 - 0.4] },
      zones: [
        zone('entry', '入口', 0, D / 2 - 1.1, 0, -D / 2 + 1.4, -0.02),
        zone('cab', '柜区', -1.4, 1.2, W / 2 - 0.4, 0.2),
        zone('bench', '长凳', 1.1, 0.4, 0.05, -1.6),
        zone('vanity', '洗手台', 1.1, vz + 0.5, -W / 2 + 0.5, vz, -0.05),
        female ? zone('dress', '梳妆角', 1.0, -2.9, -W / 2 + 0.6, -2.9) : null
      ].filter(Boolean),
      top: { x: 0, y: 12.2, z: D / 2 - 1.4, yaw: 0, pitch: -Math.PI / 2.6 },
      hotspots: [
        { id: 'locker', name: '储物柜 23 门', desc: female ? '奶粉色柜门到顶，金色拉手，柜底一条暖光带；上格放包与鞋、下格挂衣。' : '浅蓝柜门到顶，金色拉手，柜底一条暖光带；上格放包与鞋、下格挂衣。', pos: [W / 2 - 0.35, 1.35, 0.4] },
        { id: 'bench', name: '软包更衣长凳', desc: female ? '玫瑰色布面软包 + 奶油木框，坐高 46cm，两端各一张小边几。' : '雾蓝皮面软包 + 奶油木框，坐高 46cm，两端各一张小边几。', pos: [0.05, 0.55, -1.1] },
        female
          ? { id: 'vanity', name: '石材洗手台', desc: '奶粉色台身 + 石材台面 + 台上盆 + 黄铜龙头，背光大镜，台角一束花。', pos: [-W / 2 + 0.55, 1.25, vz] }
          : { id: 'wash', name: '双盆洗手台', desc: '石材台面 + 台上盆 + 感应龙头，镜子上下各一条灯带。', pos: [-W / 2 + 0.55, 1.25, vz] },
        female ? { id: 'dress', name: '灯泡镜梳妆台', desc: '粉色台身 + 好莱坞灯泡镜 + 粉布圆凳，补个妆再出门。', pos: [-W / 2 + 0.5, 1.2, -2.9] } : null,
        { id: 'shower', name: '走廊尽头：淋浴间', desc: '出这道门左转就是淋浴间，干湿分离，独立隔间。', pos: [dx, 1.95, -D / 2 + 0.3], to: female ? 'showerF' : 'showerM' },
        { id: 'exit', name: '回入口厅', desc: '出门直走就是前台。', pos: [0, 2.0, D / 2 - 0.3], to: 'lobby' }
      ].filter(Boolean),
      lights: lg
    };
  }

  function lockerF() { return lockerRoom('f'); }
  function lockerM() { return lockerRoom('m'); }

  /* ---------------------------------------------------------------------
     4/5. 淋浴间（9 × 6）—— 黑框玻璃隔断成排 + 顶喷 + 米黄大理石
     --------------------------------------------------------------------- */
  function showerRoom(sex) {
    // 实景同样是窄长房间：一排玻璃隔间贴右手长边，走道另一头放木条长凳
    const W = 4.8, D = 9.6, H = 3.0;
    const female = sex === 'f';
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TEX.marblePale, floorKey: 'showerFloorV11', floorRough: 0.24, floorColor: 0xa89d8c,
      wall: TEX.marbleBeige, wallKey: 'showerWallV11', wallColor: 0xb6b1a8,
      ceilColor: 0xe9e3d6, ceilEm: 0xffffff, ceilEi: 0.62, ceilFlat: true, doorW: 1.4
    });
    g.add(sh.group);

    // 右手一排 6 间独立淋浴（黑钛细框 + 10mm 玻璃），门朝走道
    const zs = [-3.0, -2.0, -1.0, 0, 1.0, 2.0];
    zs.forEach(zz => {
      g.add(K.showerUnit(0.98, 1.35, 2.4, W / 2 - 0.68, zz, -Math.PI / 2, { side: 'both' }));
    });
    // 玻璃门底部一条通长线性排水沟（实景里沿玻璃脚那条）
    g.add(K.box(0.14, 0.012, 6.4, K.M('shwTrench2', { color: 0x6b675f, r: 0.4, m: 0.5 }), W / 2 - 1.46, 0.007, -0.6));
    for (let i = 0; i < 16; i++) {
      g.add(K.box(0.02, 0.006, 0.14, K.M('trenchBar2', { color: 0x3d3a35, r: 0.5, m: 0.6 }), W / 2 - 1.46, 0.015, -3.6 + i * 0.4));
    }
    // 淋浴列顶部灯带（照玻璃与门把）
    g.add(K.lightStrip(6.4, W / 2 - 0.18, H - 0.12, -0.6, Math.PI / 2, 0xffd9a0));

    // 左手：木条长凳（放衣物 / 洗完擦身），沿长轴摆
    g.add(K.benchPad(3.0, -W / 2 + 0.46, -1.4, Math.PI / 2, { pad: 0xb08a5a, frame: 0x8a6a45 }));

    // 左墙：格子壁龛 + 洗墙灯（实景左侧那两格放瓶子的）
    const nx = -W / 2 + 0.02;
    const stone = K.M('shwNicheStone2', { map: K.rep(TEX.marbleBeige, 1, 1), color: 0xf0e8da, r: 0.3 });
    g.add(K.box(0.06, 1.0, 1.1, K.M('shwNicheDark2', { color: 0x8d8272, r: 0.55 }), nx + 0.03, 1.62, 1.1));
    [1.12, 1.62, 2.12].forEach((yy, i) => {
      g.add(K.box(0.16, 0.035, 1.1, stone, nx + 0.08, yy, 1.1));
      for (let k = 0; k < 3; k++) {
        g.add(K.cyl(0.032, 0.036, 0.15 + (i === 1 ? 0.04 : 0), K.M('nicheBottle:' + i + k, {
          color: [0xe6dfd2, 0x8f9c8a, 0xc9b48c][(i + k) % 3], r: 0.45
        }), nx + 0.1, yy + 0.09, 0.72 + k * 0.3, 10));
      }
    });
    g.add(K.box(0.18, 0.03, 1.1, stone, nx + 0.09, 2.18, 1.1));
    g.add(K.box(0.03, 0.02, 0.95, K.M('nicheGlow', { color: 0xfff4e2, r: 0.4, em: 0xffd9a4, ei: 1.4 }), nx + 0.12, 2.15, 1.1));

    // 绿植（白盆）+ 垃圾桶
    g.add(K.plant(-1.55, -4.1, 1.05, true));
    g.add(K.cyl(0.16, 0.14, 0.5, K.M('showerBin2', { color: 0x4a4e54, r: 0.5, m: 0.4 }), -1.7, 0.25, 3.9, 14));

    // 天花：筒灯 + 一条通长线性灯
    g.add(K.ceilingDownlights(W - 1.0, D - 1.6, H - 0.012, 3, 5, 0xffe8c4));
    g.add(K.lightStrip(7.4, -0.9, H - 0.06, -0.4, Math.PI / 2, 0xfff0d8));

    return {
      group: g, title: female ? '女淋浴间' : '男淋浴间', bg: 0x15171a,
      bounds: { x: [-W / 2 + 0.4, W / 2 - 0.4], z: [-D / 2 + 0.35, D / 2 - 0.35] },
      zones: [
        zone('entry', '入口', 0.5, D / 2 - 1.0, -0.4, -D / 2 + 1.2, -0.02),
        zone('row', '淋浴列', -0.2, 0.9, W / 2 - 0.6, -0.8),
        zone('bench', '长凳', 0.9, 0.6, -W / 2 + 0.5, -1.4),
        zone('niche', '壁龛', 0.9, -0.2, -W / 2 + 0.2, 1.1)
      ],
      top: { x: 0, y: 11.8, z: D / 2 - 1.4, yaw: 0, pitch: -Math.PI / 2.6 },
      hotspots: [
        { id: 'unit', name: '独立淋浴间 ×6', desc: '1.0 × 1.35m 单间，10mm 钢化玻璃 + 黑钛细框，门内侧有挂钩。', pos: [W / 2 - 0.8, 1.4, 1.4] },
        { id: 'rain', name: '顶喷 + 手持花洒', desc: '25cm 圆盘顶喷 + 可升降手持，双旋钮混水阀，水温恒定 38℃。', pos: [W / 2 - 0.95, 2.2, 1.4] },
        { id: 'niche', name: '壁龛置物', desc: '左墙三格石材壁龛，放自带的洗发水与沐浴露，洗完顺手拿。', pos: [-W / 2 + 0.16, 1.66, 1.1] },
        { id: 'bench', name: '木条长凳', desc: '洗完坐在这里擦身穿衣，木条面不积水。', pos: [-W / 2 + 0.5, 0.55, -1.4] },
        { id: 'trench', name: '线性排水沟', desc: '玻璃门底部一条通长不锈钢排水沟，洗完不积水。', pos: [W / 2 - 1.46, 0.1, 1.6] },
        { id: 'back', name: '出淋浴间', desc: '推门就是更衣室，换完衣服再回入口厅。', pos: [0, 2.0, D / 2 - 0.35], to: female ? 'lockerF' : 'lockerM' }
      ],
      lights: publicLights(W, D, H, { nx: 2, nz: 4, amb: 0.4, sp: 9 })
    };
  }

  function showerF() { return showerRoom('f'); }
  function showerM() { return showerRoom('m'); }

  /* ---------------------------------------------------------------------
     6/7. 卫生间（9 × 6）—— 台上盆洗手台 + 大镜 + 木隔间 / 小便斗
     --------------------------------------------------------------------- */
  function wcRoom(sex) {
    // 实景是窄长的一条：左手洗手台 / 小便斗贴着长边，右手一长排隔间
    const W = 5.0, D = 9.6, H = 2.9;
    const female = sex === 'f';
    /* V2.8 回忆款：女=粉色回忆（玫瑰粉），男=浅蓝回忆（粉蓝）
       同一个壳子 + 半墙方砖裙 + 棋盘格地砖，结构完全一致，只换色系 */
    const TH = female ? {
      key: 'rose', v: 1,
      wall: TEX.wallRose, wallColor: 0xfdf4f2,
      tile: TEX.tileRose, kick: 0xf3cbd4,
      floor: TEX.checkRose, floorRep: [4, 8],
      board: 0xf4d2db, boardEdge: 0xd3a3af, panel: 0xedb9c8, panelEdge: 0xc48f9d,
      innerTile: 0xfef6f7, innerFloor: 0xf9edef,
      ceil: 0xfdf5f3, ceilEm: 0xffeaf1, light: 0xffd8e2, spark: 0xffc6d8
    } : {
      key: 'powder', v: 2,
      wall: TEX.wallPowder, wallColor: 0xf5fafd,
      tile: TEX.tilePowder, kick: 0xc9dcea,
      floor: TEX.checkPowder, floorRep: [4, 8],
      board: 0xc8dbec, boardEdge: 0x8aa8c1, panel: 0xa9cae5, panelEdge: 0x7c9cb8,
      innerTile: 0xf5fafd, innerFloor: 0xeaf3f9,
      ceil: 0xf8fbfe, ceilEm: 0xebf4fb, light: 0xe2f0ff, spark: 0xbfe0f6
    };
    const g = new THREE.Group();
    const sh = K.shell({
      w: W, d: D, h: H,
      floor: TH.floor, floorKey: 'wcFloor:' + TH.key, floorRep: TH.floorRep, floorTileM: 1.2, floorRough: 0.36,
      wall: TH.wall, wallKey: 'wcWall:' + TH.key, wallColor: TH.wallColor, skirtColor: TH.kick,
      ceilColor: TH.ceil, ceilEm: 0xffffff, ceilEi: 0.66, ceilFlat: true, doorW: 1.35,
      // 6 个蹲位下面都要挖穿楼板（坑底在楼板下 9cm），按隔间位置开 6 个口
      floorNotches: [-3.0, -2.0, -1.0, 0, 1.0, 2.0].map(zz => ({
        x0: W / 2 - 1.30, x1: W / 2 - 0.50, z0: zz - 0.22, z1: zz + 0.22
      }))
    });
    g.add(sh.group);
    // 半墙砖裙 1.45m（10cm 方砖 + 黄铜腰线），上半墙是竖条墙纸
    g.add(K.tileSkirt(W, D, 1.45, TH.tile, { key: TH.key, cap: 0xd7b878, kick: TH.kick }));

    // 右手：一长排木质隔间（门板到顶 + 底缝 + 黑锁），6 间里最后 1 间坐便
    // 尽头最里侧那格取消（立柱 + 通道门已经占住了转角），留出转身空间
    const kinds = ['squat', 'squat', 'squat', 'squat', 'squat', 'seat'];
    [-3.0, -2.0, -1.0, 0, 1.0, 2.0].forEach((zz, i) => {
      g.add(K.wcStall(0.98, 1.5, 2.4, W / 2 - 0.88, zz, -Math.PI / 2, kinds[i], {
        v: TH.v,
        board: TH.board, boardMap: null, edge: TH.boardEdge,
        tile: TH.tile, tileColor: TH.innerTile,
        tileFloor: TH.floor, floorColor: TH.innerFloor,
        door: TH.panel, doorEdge: TH.panelEdge
      }));
    });
    // 隔间顶部洗墙灯带（跟着 6 间的长度缩短）
    g.add(K.lightStrip(5.9, W / 2 - 0.12, 2.62, -0.5, Math.PI / 2, TH.light));

    if (female) {
      // 左手：4 盆石材长台 + 四扇背光大镜（台身做成奶粉色，龙头黄铜）
      g.add(K.washStand(6.6, -W / 2 + 0.30, -0.2, Math.PI / 2, 4, {
        skirt: 0xecc4ce, skirtMap: TEX.woodLight, stoneMap: TEX.marblePale, stone: 0xfff6f5, gold: true
      }));
      for (const zz of [-3.4, -2.05, -0.7, 0.65, 2.0]) {
        g.add(K.box(0.05, 1.1, 0.05, K.M('wcMirrorFrame:' + TH.key, { color: 0xc8a565, r: 0.32, m: 0.7 }), -W / 2 + 0.06, 1.86, zz));
      }
      // 绿植挪到入口左手墙角（尽头那格清空，不再挡路）
      g.add(K.plant(-2.05, 4.02, 1.0, true));
    } else {
      // 左手：4 个小便斗（照特写照片同款：粉色珐琅壳 + 白内胆 + 顶部感应窗）
      g.add(K.urinalBank(4, -W / 2 + 0.046, -2.5, Math.PI / 2, { shell: 0xd39aa4 }));
      [-3.3, -2.5, -1.7].forEach(zz => {
        g.add(K.mirrorBacklit(1.05, 1.35, -W / 2 + 0.05, 1.95, zz, Math.PI / 2));
      });
      // 入口背后的双盆洗手台（拍摄机位背后那一侧，洗手总得有）
      g.add(K.washStand(2.0, -1.7, D / 2 - 0.30, Math.PI, 2, {
        skirt: 0xc6dcec, skirtMap: TEX.woodLight, stoneMap: TEX.marblePale, stone: 0xf9fcff
      }));
      // 绿植放在尽头左角（让开通道门）
      g.add(K.plant(-2.18, -4.28, 0.95));
    }

    // 尽头墙：木门 + 白柱 / 展示龛
    g.add(K.box(1.15, 2.3, 0.1, K.M('wcEndDoor:' + TH.key, { color: 0x2a241d, r: 0.66 }), -1.35, 1.15, -D / 2 + 0.07));
    g.add(K.box(0.06, 2.34, 0.14, K.GUNMETAL(), -1.95, 1.17, -D / 2 + 0.09));
    g.add(K.box(0.06, 2.34, 0.14, K.GUNMETAL(), -0.75, 1.17, -D / 2 + 0.09));
    if (female) {
      // 白色石材方柱（转角的结构柱，保留；柱前不再摆绿植，留出净空）
      g.add(K.box(0.52, H, 0.52, K.M('wcColumn:' + TH.key, { map: K.rep(TEX.marblePale, 1, 2), color: 0xf6e9ec, r: 0.35 }), 0.5, H / 2, -D / 2 + 0.42));
    } else {
      // 深色展示龛：黑框 + 玻璃 + 内部洗墙灯
      g.add(K.box(1.15, 1.6, 0.12, K.M('wcCaseFrame', { color: 0x1c1f22, r: 0.5, m: 0.3 }), 0.55, 1.55, -D / 2 + 0.08));
      g.add(K.box(0.98, 1.42, 0.03, K.M('wcCaseGlow', { color: 0xf3e6cf, r: 0.5, em: 0xffd9a4, ei: 0.55 }), 0.55, 1.55, -D / 2 + 0.15));
      g.add(K.box(1.02, 1.46, 0.01, K.M('wcCaseGlass', { color: 0xbfd0d6, r: 0.05, m: 0.2, t: true, o: 0.22, ds: true }), 0.55, 1.55, -D / 2 + 0.17));
    }

    // 天花：筒灯阵列 + 沿长边一条灯带（灯色按主题偏粉 / 偏蓝）
    g.add(K.ceilingDownlights(W - 1.0, D - 1.6, H - 0.012, 3, 5, TH.light));
    g.add(K.lightStrip(7.4, -W / 2 + 0.16, H - 0.06, -0.6, Math.PI / 2, TH.light));

    const lg = publicLights(W, D, H, { nx: 2, nz: 4, amb: 0.34, sp: 5.6, pi: 1.15, pc: female ? 0xfff0da : 0xeaf4ff, ac: female ? 0xfff4e6 : 0xe6f2fd });
    // 两盏低强度彩色补光：把整间的氛围染成粉 / 蓝
    if (!female) lg.add(new THREE.AmbientLight(0xd2e7fb, 0.24));
    for (const zz of [-2.6, 1.6]) {
      const p = new THREE.PointLight(TH.spark, female ? 0.62 : 0.95, 7.2, 1.6);
      p.position.set(0, H - 0.55, zz);
      lg.add(p);
    }

    return {
      group: g, title: female ? '女卫生间' : '男卫生间', bg: 0x16181b,
      bounds: { x: [-W / 2 + 0.45, W / 2 - 0.45], z: [-D / 2 + 0.35, D / 2 - 0.35] },
      zones: female ? [
        zone('entry', '入口', 0, D / 2 - 1.0, -0.3, -D / 2 + 1.6, -0.02),
        zone('wash', '洗手台', 0.9, 1.0, -W / 2 + 0.5, 1.0),
        zone('stall', '隔间', 0.1, 0.8, W / 2 - 0.6, -1.6),
        zone('end', '尽头', 0.1, -2.0, 0.2, -D / 2 + 0.2)
      ] : [
        zone('entry', '入口', 0, D / 2 - 1.0, -0.3, -D / 2 + 1.6, -0.02),
        zone('urinal', '小便斗', -0.4, -1.0, -W / 2 + 0.4, -2.5),
        zone('stall', '隔间', 0.1, 0.8, W / 2 - 0.6, -1.6),
        zone('wash', '洗手台', -0.9, 3.4, -1.7, D / 2 - 0.4)
      ],
      top: { x: 0, y: 11.8, z: D / 2 - 1.4, yaw: 0, pitch: -Math.PI / 2.6 },
      hotspots: (female ? [
        { id: 'wash', name: '四盆石材长台', desc: '奶粉色台身 + 玫瑰白石材台面，四个台上盆、黄铜龙头，四扇背光大镜；墙面是粉色小方砖裙 + 竖条墙纸。', pos: [-W / 2 + 0.6, 1.35, 0.9] },
        { id: 'stall', name: '木质隔间 ×6', desc: '奶粉色门板到顶，门下有缝、门锁外侧红绿指示；6 间里 1 间坐便（无障碍）。', pos: [W / 2 - 1.1, 1.2, 0.2] },
        { id: 'end', name: '尽头立柱', desc: '白色石材方柱后面是员工通道门；这一格不再设隔间，留出转身和清洁的空间。', pos: [0.5, 1.3, -D / 2 + 0.8] },
        { id: 'exit', name: '回入口厅', desc: '出门往右直走 12m 就是前台大厅。', pos: [0, 2.0, D / 2 - 0.3], to: 'lobby' }
      ] : [
        { id: 'urinal', name: '小便斗 ×4', desc: '壁挂式独立斗，粉色珐琅外壳 + 白色内胆 + 顶部感应窗，斗前无隔板。', pos: [-W / 2 + 0.45, 1.2, -2.5] },
        { id: 'stall', name: '木质隔间 ×6', desc: '浅蓝门板到顶，门缝可见是否有人；6 间里 1 间坐便（无障碍）。', pos: [W / 2 - 1.1, 1.2, 0.2] },
        { id: 'case', name: '展示龛', desc: '尽头黑框玻璃龛，内部一条洗墙灯，摆当期海报。', pos: [0.55, 1.75, -D / 2 + 0.3] },
        { id: 'wash', name: '双盆洗手台', desc: '入口背后那一侧，石材台面 + 台上盆 + 感应龙头，镜子带灯。', pos: [-1.7, 1.35, D / 2 - 0.5] },
        { id: 'exit', name: '回入口厅', desc: '出门往右直走 12m 就是前台大厅。', pos: [0, 2.0, D / 2 - 0.3], to: 'lobby' }
      ]),
      lights: lg
    };
  }

  function wcF() { return wcRoom('f'); }
  function wcM() { return wcRoom('m'); }

  /* ------------------------------------------------------------ 注册表 */
  const BUILDERS = {
    strength, cardio, private: private_, group: group_, yoga, stretch, ball,
    lobby, lockerF, lockerM, showerF, showerM, wcF, wcM
  };

  const LABELS = {
    strength: '力量训练间', cardio: '有氧运动间', private: '私教 1 号间',
    group: '团操房', yoga: '瑜伽冥想室', stretch: '拉伸恢复区', ball: '乒乓 & 台球间',
    lobby: '入口厅', lockerF: '女更衣室', lockerM: '男更衣室',
    showerF: '女淋浴间', showerM: '男淋浴间', wcF: '女卫生间', wcM: '男卫生间'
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
