/* =========================================================================
   办公小管家 · 写实卫浴区 3D 引擎（Three.js WebGL）
   -------------------------------------------------------------------------
   对标：南京德基广场造价 7000 万豪华公共卫生间。
   特点：真实纹理贴图（大理石/水磨石/木纹/磨砂玻璃/金属）+ 物理光照
         （暖色射灯 + 点光源 + 环境光）+ 第一人称 POV（视平线 1.6m）
         + 鼠标/触摸环视 + WASD 移动。
   坐标：Three.js 右手系，Y 向上，1 单位 = 1 米。
   布局（干湿分离，严格物理数量）：
     · 门厅居中 → 左女右男，各「更衣室｜淋浴间｜卫生间」三间独立房间
     · 男卫：6 小便池 + 6 带门坑位单间
     · 女卫：6 双向过道 = 12 坑位单间（蹲便/马桶 + 冲水面板 + 置物架）
     · 保洁间：2㎡ 独立小单间，门口「保洁工具间」牌，内放拖把池
   ========================================================================= */

const Room3DWebGL = (function () {
  let TEX;                       // 纹理集合
  let renderer, scene, camera;
  let rootEl;
  let rafId = null;
  let fov = 72;                  // 广角（模拟单反广角镜头）
  let disposed = false;
  let listeners = [];            // 全部事件监听/观察器，destroy 时统一解绑

  /* ------------------------------------------------------------ 材质 */
  function std(map, opt) {
    opt = opt || {};
    const m = new THREE.MeshStandardMaterial({
      map: map || undefined,
      roughness: opt.roughness != null ? opt.roughness : 0.6,
      metalness: opt.metalness != null ? opt.metalness : 0.0,
      color: opt.color || 0xffffff,
    });
    if (opt.emissive) { m.emissive = new THREE.Color(opt.emissive); m.emissiveIntensity = opt.emissiveIntensity || 1; }
    if (opt.transparent) { m.transparent = true; m.opacity = opt.opacity || 0.5; }
    if (opt.doubleSide) m.side = THREE.DoubleSide;
    return m;
  }
  function stdRepeat(map, rx, ry, opt) {
    const t = map.clone();
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return std(t, opt);
  }

  /* ------------------------------------------------------------ 构件 */
  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  }
  function wall(w, h, mat, x, y, z, ry) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry || 0;
    return m;
  }
  function slab(w, d, mat, y) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), mat);
    m.position.y = y;
    return m;
  }
  function cyl(r1, r2, h, mat, seg) {
    return new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 24), mat);
  }

  function tapAssembly(x, y, z) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xd4b068, roughness: 0.18, metalness: 0.92 });
    const pipe = cyl(0.022, 0.028, 0.34, mat, 16); pipe.position.y = 0.17;
    const spout = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 12, 28, Math.PI), mat);
    spout.rotation.z = Math.PI / 2; spout.position.set(0, 0.32, 0.08);
    const handle = cyl(0.01, 0.01, 0.1, mat, 8); handle.rotation.z = Math.PI / 2; handle.position.set(0, 0.3, -0.06);
    grp.add(pipe, spout, handle);
    grp.position.set(x, y, z);
    return grp;
  }

  function vanity(x, z, ry) {
    const grp = new THREE.Group();
    const top = box(2.0, 0.07, 0.62, stdRepeat(TEX.marbleWhite, 2.4, 1), 0, 0.86, 0);
    const cab = box(1.8, 0.66, 0.5, stdRepeat(TEX.woodOak, 2, 1), 0, 0.5, 0);
    const basinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 });
    for (const sx of [-0.55, 0.55]) {
      const b = cyl(0.19, 0.14, 0.16, basinMat, 36); b.position.set(sx, 0.78, 0.06);
      grp.add(b); grp.add(tapAssembly(sx, 0.78, 0.12));
    }
    grp.add(top, cab);
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  function mirror(x, y, z, ry) {
    const grp = new THREE.Group();
    const mm = box(1.5, 1.05, 0.06,
      new THREE.MeshStandardMaterial({ color: 0xcfdfe8, roughness: 0.04, metalness: 0.88 }), 0, 0, 0);
    const lt = box(1.58, 0.07, 0.07, std(null, { emissive: 0xffd9a0, emissiveIntensity: 2.0, color: 0xfff2e0 }), 0, 0.58, 0.03);
    grp.add(mm, lt);
    grp.position.set(x, y, z); grp.rotation.y = ry;
    return grp;
  }

  function aroma(x, y, z) {
    const grp = new THREE.Group();
    const glass = cyl(0.05, 0.06, 0.16, new THREE.MeshStandardMaterial({ color: 0xcfe8e0, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.72 }), 24);
    const cap = cyl(0.034, 0.034, 0.04, new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.4, metalness: 0.6 }), 16); cap.position.y = 0.1;
    grp.add(glass, cap);
    for (let i = 0; i < 5; i++) {
      const st = cyl(0.004, 0.004, 0.3, new THREE.MeshStandardMaterial({ color: 0x6b4a2a }), 6);
      st.position.set(Math.cos(i * 1.26) * 0.02, 0.24, Math.sin(i * 1.26) * 0.02);
      st.rotation.z = Math.cos(i) * 0.3; st.rotation.x = Math.sin(i) * 0.3;
      grp.add(st);
    }
    grp.position.set(x, y, z);
    return grp;
  }

  function plant(x, z, s) {
    const grp = new THREE.Group();
    const pot = cyl(0.16, 0.12, 0.32, new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.8 }), 24); pot.position.y = 0.16;
    grp.add(pot);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7f3f, roughness: 0.7 });
    for (let i = 0; i < 16; i++) {
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.09 + (i % 3) * 0.04, 10, 8), leafMat);
      const a = (i / 16) * Math.PI * 2;
      lf.position.set(Math.cos(a) * 0.11, 0.46 + (i % 4) * 0.09, Math.sin(a) * 0.11);
      grp.add(lf);
    }
    grp.position.set(x, 0, z); const sc = s || 1; grp.scale.set(sc, sc, sc);
    return grp;
  }

  /* 高光陶瓷材质（Roughness 低，边缘真实反光） */
  function ceramic() {
    return new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.06 });
  }
  function ceramicWhite() {
    return new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.1, metalness: 0.04 });
  }

  /* 嵌入式陶瓷蹲便器：带真实下水孔洞 + 脚踩踏面 */
  function squatPan(x, z, ry) {
    const grp = new THREE.Group();
    const cm = ceramic();
    // 底板（嵌入式底座）
    const base = box(0.58, 0.06, 0.72, new THREE.MeshStandardMaterial({ color: 0xdedbd4, roughness: 0.35 }), 0, 0.03, 0);
    // 蹲便器主体（前方窄、后方宽，用斜切近似：主体 + 前端收窄踏板）
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.6), cm);
    body.position.set(0, 0.075, -0.02);
    // 脚踩踏板（两侧，带防滑纹）
    const footL = box(0.16, 0.04, 0.34, cm, -0.29, 0.075, -0.02);
    const footR = box(0.16, 0.04, 0.34, cm, 0.29, 0.075, -0.02);
    // 真实下水孔洞（深色内腔，圆柱通孔向下）
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1e1e22, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }));
    hole.position.set(0, 0.1, 0.02);
    // 冲水前缘凹槽（前部一条导水槽）
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.15 }));
    rim.position.set(0, 0.11, 0.3);
    // 下水孔内壁的反光圈（金属下水口）
    const drainRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.2, metalness: 0.9 }));
    drainRing.rotation.x = Math.PI / 2; drainRing.position.set(0, 0.105, 0.02);
    grp.add(base, body, footL, footR, hole, rim, drainRing);
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  /* 冲水脚踏板（金属质感 · 蹲便器旁） */
  function footPedal(x, z, ry) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.22, metalness: 0.85 });
    const plate = box(0.14, 0.025, 0.1, mat, 0, 0.02, 0);
    const stem = cyl(0.014, 0.014, 0.05, mat, 10); stem.position.set(0, 0.045, -0.02);
    grp.add(plate, stem);
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  /* 现代陶瓷连体马桶：水箱一体 + 座圈 + 盖 + 金属冲水按钮 */
  function seatPan(x, z, ry) {
    const grp = new THREE.Group();
    const cm = ceramic();
    // 连体水箱（后部，圆润）
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.22), cm);
    tank.position.set(0, 0.34, -0.28);
    // 水箱盖
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.24), cm);
    lid.position.set(0, 0.66, -0.28);
    // 便盆主体（前部，用圆柱体模拟）
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.42, 32), cm);
    bowl.position.set(0, 0.21, 0.06);
    // 盆口（顶部内凹）
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.035, 14, 32), cm);
    rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.4, 0.06);
    // 座圈（白色，略高于盆口）
    const seat = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.045, 12, 32),
      new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.28 }));
    seat.rotation.x = Math.PI / 2; seat.position.set(0, 0.42, 0.06);
    // 便盆与水箱连接颈
    const neck = box(0.26, 0.12, 0.18, cm, 0, 0.3, -0.12);
    // 金属冲水按钮（水箱盖顶，拉丝金属）
    const btn = cyl(0.03, 0.03, 0.04, new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.18, metalness: 0.9 }), 16);
    btn.position.set(0, 0.7, -0.28);
    grp.add(tank, lid, bowl, rim, seat, neck, btn);
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  /* 冲水面板（金属拉丝质感 · 双按键，无红色错点） */
  function flushPanel(x, y, z, ry) {
    const grp = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: 0.2, metalness: 0.85 });
    const plate = box(0.22, 0.34, 0.025, steelMat, 0, 0, 0);
    // 大冲/小冲双按键（拉丝金属，微凸）
    const b1 = box(0.08, 0.1, 0.02, new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.25, metalness: 0.8 }), 0, 0.1, 0.018);
    const b2 = box(0.08, 0.07, 0.02, new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.25, metalness: 0.8 }), 0, -0.02, 0.018);
    // 面板拉丝纹理线（用细条模拟）
    for (let i = 0; i < 3; i++) {
      const ln = box(0.18, 0.005, 0.004, new THREE.MeshStandardMaterial({ color: 0xa8acb2, roughness: 0.3, metalness: 0.7 }), 0, 0.14 - i * 0.045, 0.03);
      grp.add(ln);
    }
    grp.add(plate, b1, b2);
    grp.position.set(x, y, z); grp.rotation.y = ry;
    return grp;
  }

  /* 不锈钢纸巾盒（壁挂） */
  function tissueBox(x, y, z, ry) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.15, metalness: 0.92 });
    const body = box(0.28, 0.16, 0.1, mat, 0, 0, 0);
    // 出纸口（正面细缝）
    const slot = box(0.22, 0.02, 0.02, new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.5 }), 0, 0, 0.06);
    grp.add(body, slot);
    grp.position.set(x, y, z); grp.rotation.y = ry;
    return grp;
  }

  /* 置物架（不锈钢 · 双层） */
  function shelfUnit(x, y, z, ry) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.2, metalness: 0.85 });
    const p1 = box(0.3, 0.02, 0.18, mat, 0, 0, 0);
    const p2 = box(0.3, 0.02, 0.18, mat, 0, -0.2, 0);
    const b1 = cyl(0.008, 0.008, 0.22, mat, 8); b1.position.set(-0.13, -0.1, 0);
    const b2 = cyl(0.008, 0.008, 0.22, mat, 8); b2.position.set(0.13, -0.1, 0);
    grp.add(p1, p2, b1, b2);
    grp.position.set(x, y, z); grp.rotation.y = ry;
    return grp;
  }

  /* 挂衣钩（不锈钢） */
  function coatHook(x, y, z, ry) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.18, metalness: 0.9 });
    const back = box(0.05, 0.08, 0.015, mat, 0, 0, 0);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 8, 16, Math.PI * 1.4), mat);
    hook.rotation.z = Math.PI / 2; hook.position.set(0, -0.03, 0.035);
    grp.add(back, hook);
    grp.position.set(x, y, z); grp.rotation.y = ry;
    return grp;
  }

  /* 垃圾桶（带内部面巾纸） */
  function trashBin(x, z, ry) {
    const grp = new THREE.Group();
    // 桶身（不锈钢色，上大下小）
    const body = cyl(0.16, 0.13, 0.3, new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.2, metalness: 0.85 }), 24);
    body.position.y = 0.15;
    // 桶口圈
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 10, 24), new THREE.MeshStandardMaterial({ color: 0xa8acb2, roughness: 0.18, metalness: 0.9 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.3;
    // 内部面巾纸（几团白色纸团）
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.7 });
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.04 + (i % 2) * 0.02, 10, 8), paperMat);
      p.position.set(Math.cos(i * 1.7) * 0.06, 0.24 + (i % 3) * 0.02, Math.sin(i * 1.7) * 0.06);
      grp.add(p);
    }
    // 桶底
    const base = cyl(0.13, 0.13, 0.02, new THREE.MeshStandardMaterial({ color: 0x8a8e94, roughness: 0.3, metalness: 0.7 }), 24);
    base.position.y = 0.01;
    grp.add(body, rim, base);
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  function urinal(x, z, ry) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      new THREE.MeshStandardMaterial({ color: 0xf5f2ec, roughness: 0.18 }));
    body.rotation.x = Math.PI; body.position.y = 0.5;
    const btn = cyl(0.02, 0.02, 0.04, new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.2, metalness: 0.7 }), 12);
    btn.rotation.x = Math.PI / 2; btn.position.set(0, 0.64, 0.19);
    grp.add(body, btn);
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  // 坑位单间：三面隔板 + 可开门（合页 + 门锁）+ 纸巾盒 + 置物架 + 挂衣钩 + 冲水板/踏板 + 便器
  function stall(x, z, w, d, ry, doorOpen, withSeat) {
    const grp = new THREE.Group();
    // 隔板用抗倍特板（防水木纹 HPL），墙体统一浅灰大瓷砖
    const partMat = stdRepeat(TEX.hplTeak, Math.max(1, Math.round(w * 0.9)), 1);
    const h = 2.2;
    const left = wall(d, h, partMat, -w / 2, h / 2, 0, Math.PI / 2);
    const right = wall(d, h, partMat, w / 2, h / 2, 0, Math.PI / 2);
    const back = wall(w, h, partMat, 0, h / 2, -d / 2, 0);
    grp.add(left, right, back);

    // ===== 真正的隔断门：铰链(合页) + 门板 + 门锁 + 把手 =====
    const doorW = w - 0.06, doorH = h - 0.14;
    const hinge = new THREE.Group();
    hinge.position.set(-w / 2, 0, d / 2);          // 铰链轴在门洞左侧
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(doorW, doorH, 0.05),
      stdRepeat(TEX.hplDark, 1, 1.2));
    doorMesh.position.set(doorW / 2, doorH / 2 + 0.07, 0);
    hinge.add(doorMesh);

    // 合页（门左侧上下两个金属铰链）
    const hingeMat = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.15, metalness: 0.9 });
    for (const hy of [0.22, doorH - 0.28]) {
      const hg = box(0.06, 0.09, 0.07, hingeMat, 0.02, hy, 0);
      hinge.add(hg);
    }
    // 门把手（竖向拉手，右沿）
    const handle = cyl(0.014, 0.014, 0.22, new THREE.MeshStandardMaterial({ color: 0xc0c4c8, roughness: 0.18, metalness: 0.88 }), 10);
    handle.position.set(doorW - 0.06, doorH / 2 + 0.07, 0.045);
    hinge.add(handle);
    // 门锁（右沿中部，带锁舌）
    const lock = box(0.04, 0.1, 0.03, hingeMat, doorW - 0.05, doorH / 2 + 0.07, 0.02);
    hinge.add(lock);
    const bolt = box(0.02, 0.03, 0.04, new THREE.MeshStandardMaterial({ color: 0xa8acb2, roughness: 0.2, metalness: 0.85 }), doorW - 0.04, doorH / 2 + 0.07, 0.035);
    hinge.add(bolt);

    // 开门角：doorOpen 弧度。0 = 关闭（门面朝过道），朝坑位内摆（正角）
    if (doorOpen != null) hinge.rotation.y = doorOpen;
    hinge.userData.isDoor = true;      // 标记为可点击的隔断门
    hinge.userData.doorMesh = doorMesh;
    grp.add(hinge);

    // 置物架（背板上方，双层不锈钢）
    grp.add(shelfUnit(0, 1.35, -d / 2 + 0.1, 0));
    // 挂衣钩（隔板内侧）
    grp.add(coatHook(0.32, 1.6, -d / 2 + 0.04, Math.PI));
    // 纸巾盒（隔板内壁）
    grp.add(tissueBox(0, 0.9, -d / 2 + 0.07, Math.PI));

    // 冲水装置 + 便器 + 垃圾桶
    if (withSeat) {
      grp.add(seatPan(0, -d / 4, Math.PI));
      grp.add(flushPanel(0.28, 1.0, -d / 2 + 0.1, Math.PI / 2));  // 坐便器旁冲水面板
    } else {
      grp.add(squatPan(0, -d / 4, Math.PI));
      grp.add(flushPanel(0, 0.9, -d / 2 + 0.1, 0));               // 蹲便器后墙冲水面板
      grp.add(footPedal(-0.18, -d / 4 + 0.15, 0));                 // 冲水脚踏板
    }
    grp.add(trashBin(-0.3, -d / 4 + 0.25, 0));                     // 垃圾桶（含面巾纸）

    grp.position.set(x, 0, z); grp.rotation.y = ry;
    grp._doorHinge = hinge;  // 暴露铰链，供点击交互开合
    return grp;
  }

  function shower(x, z, ry) {
    const grp = new THREE.Group();
    const glassMat = stdRepeat(TEX.frost, 1, 2, { transparent: true, opacity: 0.45, roughness: 0.12, metalness: 0.25, doubleSide: true });
    const glass = wall(0.95, 2.05, glassMat, 0, 1.02, 0.5, 0);
    const head = cyl(0.11, 0.11, 0.03, new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.18, metalness: 0.88 }), 20);
    head.rotation.x = Math.PI / 2; head.position.set(0, 2.15, -0.1);
    const arm = cyl(0.012, 0.012, 0.2, new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.2, metalness: 0.85 }), 8); arm.position.set(0, 2.2, 0);
    const valve = box(0.06, 0.16, 0.04, new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.2, metalness: 0.85 }), 0, 1.25, -0.28);
    grp.add(glass, head, arm, valve);
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  function curtain(w, h, map, x, y, z) {
    const grp = new THREE.Group();
    const mat = std(map, { doubleSide: true, roughness: 0.85 });
    const half = w / 2 - 0.04;
    const l = new THREE.Mesh(new THREE.BoxGeometry(half, h, 0.06), mat); l.position.x = -half / 2 - 0.02;
    const r = new THREE.Mesh(new THREE.BoxGeometry(half, h, 0.06), mat); r.position.x = half / 2 + 0.02;
    grp.add(l, r);
    grp.position.set(x, y, z);
    return grp;
  }

  function signBoard(w, h, x, y, z, ry, color) {
    const m = box(w, h, 0.03, new THREE.MeshStandardMaterial({ color: color || 0x2a2f36, roughness: 0.5 }), x, y, z);
    m.rotation.y = ry;
    return m;
  }

  function mopSink(x, z, ry) {
    const grp = new THREE.Group();
    const tank = box(0.55, 0.42, 0.42, new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.5 }), 0, 0.21, 0);
    const inner = box(0.44, 0.32, 0.32, new THREE.MeshStandardMaterial({ color: 0xa8a4a0, roughness: 0.6 }), 0, 0.24, 0);
    const tap = cyl(0.015, 0.015, 0.3, new THREE.MeshStandardMaterial({ color: 0xc0c4c8, roughness: 0.2, metalness: 0.85 }), 8); tap.position.set(0, 0.52, -0.14);
    grp.add(tank, inner, tap);
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  function lockerBank(x, z, ry, n) {
    const grp = new THREE.Group();
    const mat = stdRepeat(TEX.woodOak, 2, 2);
    for (let i = 0; i < (n || 6); i++) {
      const lk = box(0.5, 1.9, 0.45, mat, i * 0.56, 0.95, 0);
      grp.add(lk);
    }
    grp.position.set(x, 0, z); grp.rotation.y = ry;
    return grp;
  }

  /* ------------------------------------------------------------ 场景构建
     坐标：x 左右（-8..8），z 前后（-5 深处 .. +5 入口），y 上下。
     进门从 z=+5 进入，往里走到 z=-5。
     门厅在中央 z+2..+5，女区 x-8..-2，男区 x+2..+8，
     各自「更衣(z+2..+4)｜淋浴(z-1..+2)｜卫生间(z-4..-1)」三间独立房间。 */
  function buildRoom() {
    const grp = new THREE.Group();
    // 墙面：浅灰大瓷砖（明显拼缝）；门厅公共区可用纯白小方砖
    const wallTile = stdRepeat(TEX.bigTileGrey, 6, 1.5);
    // 地面：深灰防滑地胶
    const floor = stdRepeat(TEX.rubberGrey, 8, 5);
    const ceiling = new THREE.MeshStandardMaterial({ color: 0xe8e5de, roughness: 0.85 });

    const RW = 16, RD = 10, RH = 3.2;

    // 地面 + 天花
    grp.add(slab(RW, RD, floor, 0));
    const ceil = slab(RW, RD, ceiling, RH);
    ceil.userData.isCeiling = true;   // 标记天花板，俯瞰时隐藏
    grp.add(ceil);

    // 外墙：后墙 z=-5，左右墙 x=±8，前墙 z=+5（中间留门洞）
    grp.add(wall(RW, RH, wallTile, 0, RH / 2, -RD / 2, 0));
    grp.add(wall(RD, RH, wallTile, -RW / 2, RH / 2, 0, Math.PI / 2));
    grp.add(wall(RD, RH, wallTile, RW / 2, RH / 2, 0, Math.PI / 2));
    const doorW = 2.0;
    grp.add(wall((RW - doorW) / 2, RH, wallTile, -(doorW / 2 + (RW - doorW) / 4), RH / 2, RD / 2, 0));
    grp.add(wall((RW - doorW) / 2, RH, wallTile, (doorW / 2 + (RW - doorW) / 4), RH / 2, RD / 2, 0));
    grp.add(wall(doorW, 0.7, wallTile, 0, RH - 0.35, RD / 2, 0));

    // ===== 中央门厅（x -2..2，z +2..+5）=====
    // 公共洗手台（双台盆）靠后墙 z=-1.5，面朝入口（朝 +z）
    grp.add(vanity(0, -1.5, 0));
    grp.add(mirror(0, 1.75, -1.92, 0));
    grp.add(aroma(-0.5, 0.95, -1.35));
    grp.add(aroma(0.5, 0.95, -1.35));
    grp.add(plant(-2.6, -1.2, 1.15));
    grp.add(plant(2.6, -1.2, 1.15));

    // 标志帘：女（左/粉）男（右/蓝），挂在门厅两侧通往更衣区的入口
    grp.add(curtain(1.4, 2.5, TEX.fabricPink, -2.4, 1.25, 2.6));
    grp.add(curtain(1.4, 2.5, TEX.fabricBlue, 2.4, 1.25, 2.6));

    // 保洁工具间指示牌（挂在女卫入口旁，x=-2.2, z=-0.8）
    grp.add(signBoard(0.7, 0.4, -2.3, 1.7, -0.7, Math.PI / 2, 0x3a4750));

    // ===== 左女区（x -8..-2）=====
    const divX = -2;
    // 分区隔墙（x=-2），从 z=-5 到 +5，分三段留门洞
    // 女更衣室 z+2..+4（门洞 z 2.4..3.4 留帘）
    grp.add(wall(1.0, RH, wallTile, divX, RH / 2, 3.5, Math.PI / 2));
    grp.add(wall(1.2, RH, wallTile, divX, RH / 2, 1.9, Math.PI / 2));
    grp.add(wall(1.4, RH, wallTile, divX, RH / 2, 0.0, Math.PI / 2));
    grp.add(wall(1.8, RH, wallTile, divX, RH / 2, -2.4, Math.PI / 2));
    grp.add(wall(2.6, RH, wallTile, divX, RH / 2, -4.6, Math.PI / 2));

    // 女更衣室储物柜（靠左墙 x=-7.5）
    grp.add(lockerBank(-7.0, 3.4, Math.PI / 2, 5));

    // 女淋浴间（z -1..+2）：3 个淋浴位沿左墙
    for (let i = 0; i < 3; i++) grp.add(shower(-7.4, -0.2 + i * 1.0, Math.PI / 2));

    // 女卫生间（z -4..-1）：6 组双向 = 12 坑位
    // 北排（靠后墙 z=-3.9）6 间 + 南排（靠前 z=-1.2）6 间，门朝中间过道
    for (let i = 0; i < 6; i++) {
      const sx = -7.4 + i * 1.05;
      grp.add(stall(sx, -3.6, 1.0, 1.15, 0, 1.5, i % 2 === 0));           // 北排，门朝 +z（过道）
      grp.add(stall(sx, -1.5, 1.0, 1.15, Math.PI, 1.5, i % 2 === 1));     // 南排，门朝 -z（过道）
    }
    // 女卫洗手台（靠隔墙 x=-2.3）
    grp.add(vanity(-2.6, -3.0, Math.PI / 2));
    grp.add(mirror(-2.6, 1.75, -2.55, Math.PI / 2));

    // ===== 右男区（x +2..+8）=====
    const divXR = 2;
    grp.add(wall(1.0, RH, wallTile, divXR, RH / 2, 3.5, Math.PI / 2));
    grp.add(wall(1.2, RH, wallTile, divXR, RH / 2, 1.9, Math.PI / 2));
    grp.add(wall(1.4, RH, wallTile, divXR, RH / 2, 0.0, Math.PI / 2));
    grp.add(wall(1.8, RH, wallTile, divXR, RH / 2, -2.4, Math.PI / 2));
    grp.add(wall(2.6, RH, wallTile, divXR, RH / 2, -4.6, Math.PI / 2));

    grp.add(lockerBank(7.0, 3.4, -Math.PI / 2, 5));
    for (let i = 0; i < 3; i++) grp.add(shower(7.4, -0.2 + i * 1.0, -Math.PI / 2));

    // 男卫：6 小便池（贴右墙 x=7.5）+ 6 带门坑位（单排，靠后墙 z=-3.6）
    for (let i = 0; i < 6; i++) grp.add(urinal(7.5, -3.9 + i * 0.55, -Math.PI / 2));
    for (let i = 0; i < 6; i++) {
      const sx = 7.4 - i * 1.05;
      grp.add(stall(sx, -3.6, 1.0, 1.15, 0, 1.5, i % 2 === 0));   // 6 间，门朝过道
    }
    grp.add(vanity(2.6, -3.0, -Math.PI / 2));

    // ===== 保洁间（2㎡ 独立小单间，女卫角落）=====
    grp.add(wall(1.7, RH, wallTile, -6.3, RH / 2, -4.35, 0));
    grp.add(wall(1.4, RH, wallTile, -7.1, RH / 2, -3.65, Math.PI / 2));
    grp.add(signBoard(0.6, 0.35, -6.3, 1.7, -3.6, 0, 0x2a2f36));
    grp.add(mopSink(-6.9, -4.1, 0));
    grp.add(plant(-5.9, -4.1, 0.8));

    return grp;
  }

  /* ------------------------------------------------------------ 灯光
     -------------------------------------------------------------------------
     设计：取消刺眼直射硬光，改为「天花板隐藏式面光源（柔和泛光）」。
     · 色温 4000K 中性光（偏白，非暖黄），做柔和全局光照
     · 多个 RectAreaLight 均匀分布在吊顶，模拟隐藏灯带/灯膜
     · 低强度环境光 + 半球光补底，软阴影（PCFSoft）
     · 洗手台区域保留少量暖色射灯点缀，但强度大幅下调，避免过曝
     ========================================================================= */
  function buildLights() {
    const lg = new THREE.Group();
    // 基础环境光（低强度中性白，避免死黑）—— 4000K 中性光
    lg.add(new THREE.AmbientLight(0xf4f2ee, 0.7));
    // 半球光：天光中性白 + 地面浅灰，制造柔和 GI 感
    const hemi = new THREE.HemisphereLight(0xf6f5f2, 0x908c84, 0.6);
    lg.add(hemi);

    // 天花板隐藏式面光源（用柔和点光阵列模拟，4000K 中性白光，朝下均匀泛光）
    function area(x, z, w, d, intensity) {
      // 主灯（低强度，避免过曝），色温 4000K 中性白（微微冷，非暖黄）
      const light = new THREE.PointLight(0xfffdfa, intensity, 7, 1.5);
      light.position.set(x, 2.75, z);
      lg.add(light);
      // 四周补光点，形成面光源泛光效果
      for (const [dx, dz] of [[w * 0.5, 0], [-w * 0.5, 0], [0, d * 0.5], [0, -d * 0.5]]) {
        const sub = new THREE.PointLight(0xfffdfa, intensity * 0.3, 5, 1.5);
        sub.position.set(x + dx, 2.7, z + dz);
        lg.add(sub);
      }
      return light;
    }
    // 门厅公共区
    area(0, 1.5, 4.5, 1.6, 1.6);
    area(-2.2, 2.5, 1.6, 1.2, 0.9);
    area(2.2, 2.5, 1.6, 1.2, 0.9);
    // 女卫过道
    area(-5.2, -2.5, 3.2, 1.4, 1.2);
    area(-5.2, -4.2, 3.2, 1.0, 0.9);
    // 男卫过道
    area(5.2, -2.5, 3.2, 1.4, 1.2);
    area(5.2, -4.2, 3.2, 1.0, 0.9);
    // 淋浴间
    area(-7.3, 0.5, 0.8, 2.0, 0.7);
    area(7.3, 0.5, 0.8, 2.0, 0.7);
    // 更衣区
    area(-6.5, 3.4, 1.4, 1.0, 0.7);
    area(6.5, 3.4, 1.4, 1.0, 0.7);

    // 洗手台镜前补光（柔和点光，中性白）
    const point = new THREE.PointLight(0xfffdfa, 1.2, 4, 1.5);
    point.position.set(0, 2.2, -1.9);
    lg.add(point);

    // 洗手台上方暖色射灯仅作点缀（保留极少量，强度极低，制造氛围层次）
    function softSpot(x, z, intensity) {
      const s = new THREE.SpotLight(0xfff0e0, intensity, 8, 0.6, 0.8, 1.8);
      s.position.set(x, 3.0, z);
      s.target.position.set(x, 0, z);
      s.castShadow = true;
      s.shadow.mapSize.set(512, 512);
      s.shadow.bias = -0.0006;
      lg.add(s, s.target);
      return s;
    }
    softSpot(0, -1.4, 12);
    softSpot(-0.6, -1.4, 8);
    softSpot(0.6, -1.4, 8);

    return lg;
  }

  /* ------------------------------------------------------------ 视角系统
     -------------------------------------------------------------------------
     三视角自由切换（每个房型有自己的机位表）：
     · 'fp'   第一人称漫游：视平线 1.65m，环视 + 方向键，可走进每个区域
     · 'wide' 广角全景：同一视高，FOV 100°，每空间入口正中的观测位
     · 'top'  第三人称全局：上帝视角俯瞰，隐藏天花板看全布局
     ========================================================================= */
  let keys = {}, yaw = 0, pitch = 0, pos;
  let viewMode = 'fp';            // fp | wide | top
  let topCam = { x: 0, y: 12, z: 4.5, yaw: 0, pitch: -Math.PI / 2.6 };
  let savedFp = null;             // 从广角/俯瞰切回第一人称时，回到上次漫游位置
  let currentZone = 'entry';
  let ceilingMesh = null;         // 天花板引用（俯瞰时隐藏，兼容旧代码）
  let ceilMeshes = [];            // 全量天花板网格（含吊顶格栅 / 筒灯 / 平顶面）
  let spec = null;                // 当前场景规格（group/zones/bounds/hotspots）
  let obstacles = [];             // 碰撞盒（AABB）
  let tween = null;               // 机位缓动
  let hotspotEls = [];            // 热点 DOM

  const EYE = 1.65;               // 视平线 1.65m（贴合中国男性平均身高）

  function initControls() {
    pos = new THREE.Vector3(0, EYE, 3.0);
    // 鼠标环视
    let dragging = false, lastX = 0, lastY = 0;
    const el = renderer.domElement;
    const onDown = e => { if (e.button === 0) { dragging = true; lastX = e.clientX; lastY = e.clientY; } };
    const onUp = () => { dragging = false; };
    const onMove = e => {
      if (!dragging || viewMode === 'top') return;
      yaw -= (e.clientX - lastX) * 0.0035;
      pitch += (e.clientY - lastY) * 0.0035;
      pitch = Math.max(-1.15, Math.min(1.15, pitch));
      lastX = e.clientX; lastY = e.clientY;
    };
    el.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);

    // 触摸环视
    let t0 = null;
    const onTS = e => { if (e.touches.length === 1) { t0 = e.touches[0]; dragging = true; } };
    const onTM = e => {
      if (!dragging || !t0 || viewMode === 'top') return;
      const t = e.touches[0];
      yaw -= (t.clientX - t0.clientX) * 0.004;
      pitch += (t.clientY - t0.clientY) * 0.004;
      pitch = Math.max(-1.15, Math.min(1.15, pitch));
      t0 = t;
      if (e.cancelable) e.preventDefault();
    };
    const onTE = () => { dragging = false; t0 = null; };
    el.addEventListener('touchstart', onTS, { passive: true });
    el.addEventListener('touchmove', onTM, { passive: false });
    el.addEventListener('touchend', onTE);

    // 键盘（WASD / 方向键 / QE 转向）
    const onKD = e => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      // F：开合面前那扇门（隔间门 / 淋浴间玻璃门）
      if (k === 'f' && viewMode === 'fp') {
        if (openNearest()) { e.preventDefault(); }
      }
    };
    const onKU = e => { keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    listeners.push(
      () => el.removeEventListener('mousedown', onDown),
      () => window.removeEventListener('mouseup', onUp),
      () => window.removeEventListener('mousemove', onMove),
      () => el.removeEventListener('touchstart', onTS),
      () => el.removeEventListener('touchmove', onTM),
      () => el.removeEventListener('touchend', onTE),
      () => window.removeEventListener('keydown', onKD),
      () => window.removeEventListener('keyup', onKU)
    );
  }

  /** 碰撞检测：圆形人位 + 障碍 AABB（分轴测试，可沿墙滑动） */
  function blocked(x, z) {
    const R = 0.26;
    for (let i = 0; i < obstacles.length; i++) {
      const b = obstacles[i];
      if (x > b.min.x - R && x < b.max.x + R && z > b.min.z - R && z < b.max.z + R) return true;
    }
    return false;
  }

  function updateMove(dt) {
    if (viewMode !== 'fp' || tween) return;
    const speed = 2.6 * dt;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const mv = new THREE.Vector3();
    if (keys['w'] || keys['arrowup']) mv.add(fwd);
    if (keys['s'] || keys['arrowdown']) mv.sub(fwd);
    if (keys['a'] || keys['arrowleft']) mv.sub(right);
    if (keys['d'] || keys['arrowright']) mv.add(right);
    if (keys['q']) yaw += 1.6 * dt;
    if (keys['e']) yaw -= 1.6 * dt;
    if (mv.lengthSq() > 0) {
      const b = spec ? spec.bounds : { x: [-7.8, 7.8], z: [-4.8, 4.8] };
      // 大步长拆成 <=0.1m 的子步再推进：既保证低帧率下的实际步速，
      // 也不会一步跨过薄墙 / 隔断
      const total = speed;
      const steps = Math.max(1, Math.min(6, Math.ceil(total / 0.1)));
      const one = total / steps;
      mv.normalize().multiplyScalar(one);
      for (let i = 0; i < steps; i++) {
        // 分轴推进，撞墙不卡死
        const nx = Math.max(b.x[0], Math.min(b.x[1], pos.x + mv.x));
        if (!blocked(nx, pos.z)) pos.x = nx;
        const nz = Math.max(b.z[0], Math.min(b.z[1], pos.z + mv.z));
        if (!blocked(pos.x, nz)) pos.z = nz;
      }
    }
  }

  function applyCamera() {
    if (viewMode === 'top') {
      camera.position.set(topCam.x, topCam.y, topCam.z);
      camera.rotation.set(0, 0, 0);
      camera.rotateY(topCam.yaw);
      camera.rotateX(topCam.pitch);
      return;
    }
    camera.position.copy(pos);
    camera.rotation.set(0, 0, 0);
    camera.rotateY(yaw);
    camera.rotateX(pitch);
  }

  /* ------------------------------------------------------------ 静态合批
     为什么要有这一步：前向渲染下每个 mesh 就是一次 draw call，每盏灯都要
     进一遍片元循环。力量训练间有 1,344 个 mesh、9 盏灯，中低端手机必掉帧。

     这里只做一件事：把「材质完全相同 + 投影/接收标志相同 + 显隐层相同」的
     静态网格合并成少量大网格。顶点坐标、法线、UV 由原几何乘以原矩阵得到，
     材质对象、贴图对象、灯光、阴影参数一个都不碰，所以画面与合批前逐像素
     一致 —— 变的只有 draw call 数量。

     刻意不参与合批的：
       · 隔间门（isDoor 子树，运行时绕铰链旋转，必须保留独立变换）
       · 透明材质（需要按深度排序，合并会打乱叠色顺序）
       · 数组材质 / InstancedMesh / 蒙皮 / 顶点色 / 额外顶点属性
     天花板单独成组（合并后仍带 isCeiling 标记），俯瞰时照旧整体隐藏。 */

  /** 把若干已烘焙世界变换的几何拼成一个（position / normal / uv） */
  function mergeGeoms(list) {
    const hasN = !!list[0].attributes.normal;
    const hasUv = !!list[0].attributes.uv;
    let vc = 0, ic = 0;
    for (const g of list) {
      vc += g.attributes.position.count;
      ic += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(vc * 3);
    const nor = hasN ? new Float32Array(vc * 3) : null;
    const uvs = hasUv ? new Float32Array(vc * 2) : null;
    // 顶点数超 65535 必须用 32 位索引，否则大房间会被画成乱线
    const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
    let vo = 0, io = 0;
    for (const g of list) {
      const pa = g.attributes.position;
      const na = g.attributes.normal;
      const ua = g.attributes.uv;
      const c = pa.count;
      // 标准几何（非交错、连续 Float32）走整段拷贝；其余逐点读取保证正确
      if (!pa.isInterleavedBufferAttribute && pa.itemSize === 3 && pa.array.length >= c * 3) {
        pos.set(pa.array.subarray(0, c * 3), vo * 3);
      } else {
        for (let i = 0; i < c; i++) {
          const o = (vo + i) * 3;
          pos[o] = pa.getX(i); pos[o + 1] = pa.getY(i); pos[o + 2] = pa.getZ(i);
        }
      }
      if (nor && na) {
        if (!na.isInterleavedBufferAttribute && na.itemSize === 3 && na.array.length >= c * 3) {
          nor.set(na.array.subarray(0, c * 3), vo * 3);
        } else {
          for (let i = 0; i < c; i++) {
            const o = (vo + i) * 3;
            nor[o] = na.getX(i); nor[o + 1] = na.getY(i); nor[o + 2] = na.getZ(i);
          }
        }
      }
      if (uvs && ua) {
        if (!ua.isInterleavedBufferAttribute && ua.itemSize === 2 && ua.array.length >= c * 2) {
          uvs.set(ua.array.subarray(0, c * 2), vo * 2);
        } else {
          for (let i = 0; i < c; i++) {
            const o = (vo + i) * 2;
            uvs[o] = ua.getX(i); uvs[o + 1] = ua.getY(i);
          }
        }
      }
      if (g.index) {
        const a = g.index.array;
        for (let i = 0; i < a.length; i++) idx[io + i] = a[i] + vo;
        io += a.length;
      } else {
        for (let i = 0; i < c; i++) idx[io + i] = vo + i;
        io += c;
      }
      vo += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (nor) out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
  }

  /** 静态合并：返回 { before, merged, meshes } 供调试面板/验收脚本读取 */
  function bakeStatic(root) {
    root.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const BATCH = ['position', 'normal', 'uv'];

    // 1) 按「材质 + 阴影标志 + 显隐层 + 顶点结构」归组
    const groups = new Map();
    let before = 0;
    root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh) return;
      before++;
      if (Array.isArray(o.material)) return;
      const m = o.material;
      if (!m || m.transparent) return;
      const g = o.geometry;
      if (!g || !g.attributes || !g.attributes.position) return;
      if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
      if (m.vertexColors) return;
      for (const k in g.attributes) if (BATCH.indexOf(k) < 0) return;
      // 门（含门板/把手/合页）运行时会转，必须留在场景图里独立更新
      let p = o, isDoor = false, isCeil = false;
      while (p) {
        const u = p.userData;
        if (u) { if (u.isDoor) isDoor = true; if (u.isCeiling) isCeil = true; }
        p = p.parent;
      }
      if (isDoor) return;
      const key = m.uuid + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0)
        + '|' + (o.renderOrder || 0) + '|' + (isCeil ? 1 : 0)
        + '|' + (g.attributes.normal ? 1 : 0) + (g.attributes.uv ? 1 : 0);
      let grp = groups.get(key);
      if (!grp) {
        grp = {
          mat: m, cast: o.castShadow, recv: o.receiveShadow,
          order: o.renderOrder || 0, ceil: isCeil, list: []
        };
        groups.set(key, grp);
      }
      grp.list.push(o);
    });

    // 2) 同组 >= 2 个才合并（单个合并只是白拷贝一份顶点）
    const rel = new THREE.Matrix4();
    let merged = 0;
    groups.forEach(grp => {
      if (grp.list.length < 2) return;
      const geos = [];
      for (const o of grp.list) {
        const g = o.geometry.clone();
        rel.multiplyMatrices(invRoot, o.matrixWorld);
        g.applyMatrix4(rel);      // 位置与法线（法线按逆转置处理）一次烘到位
        geos.push(g);
      }
      const mesh = new THREE.Mesh(mergeGeoms(geos), grp.mat);
      mesh.castShadow = grp.cast;
      mesh.receiveShadow = grp.recv;
      mesh.renderOrder = grp.order;
      if (grp.ceil) mesh.userData.isCeiling = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      root.add(mesh);
      for (const o of grp.list) { if (o.parent) o.parent.remove(o); }
      merged += grp.list.length - 1;
    });

    // 3) 静态化：剩下的网格（含门板）局部矩阵不再逐帧重算，世界矩阵仍随父级更新
    root.traverse(o => {
      if (o.isMesh && o.matrixAutoUpdate) { o.matrixAutoUpdate = false; o.updateMatrix(); }
    });

    return { before, merged, meshes: before - merged };
  }

  /* ------------------------------------------------------------ 渲染循环 */
  let _last = 0;
  /* 只在画面真的会变时提交一帧：相机没动、门没转、显隐没切，就跳过 render。
     像素结果与「每帧都渲染」完全相同，省的是静止时的 GPU 占用与手机发热。 */
  let _dirty = true;
  let _camInit = false;
  const _camLast = new Float32Array(16);
  function camMoved() {
    const e = camera.matrixWorld.elements;
    if (!_camInit) { _camLast.set(e); _camInit = true; return true; }
    for (let i = 0; i < 16; i++) {
      if (Math.abs(e[i] - _camLast[i]) > 1e-7) { _camLast.set(e); return true; }
    }
    return false;
  }

  function loop(ts) {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    const now = ts || 0;
    const dt = _last ? Math.min(0.1, (now - _last) / 1000) : 0.016;
    _last = now;

    // 机位缓动（300ms，避免瞬移眩晕）
    if (tween) {
      tween.t += dt;
      const k = Math.min(1, tween.t / tween.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;  // easeInOutQuad
      pos.x = tween.from.x + (tween.to.x - tween.from.x) * e;
      pos.z = tween.from.z + (tween.to.z - tween.from.z) * e;
      // 角度走最短弧，避免整圈打转
      let dy = tween.to.yaw - tween.from.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      yaw = tween.from.yaw + dy * e;
      pitch = tween.from.pitch + (tween.to.pitch - tween.from.pitch) * e;
      if (k >= 1) { pos.y = EYE; tween = null; }
    }

    updateMove(dt);
    updateDoors(dt);
    applyCamera();
    camera.updateMatrixWorld();
    if (_dirty || camMoved()) {
      _dirty = false;
      renderer.render(scene, camera);
    }
    updateHotspots();
  }

  /* ------------------------------------------------------------ 机位表 */
  /* ------------------------------------------------------------ 卫浴机位表
     朝向约定：相机默认朝 -Z；yaw=0 朝 -Z，yaw=PI 朝 +Z，
     yaw=+PI/2 朝 -X，yaw=-PI/2 朝 +X。 */
  const ZONES_WASH = [
    { id: 'entry',   name: '入口门厅', pos: [0, 1.65, 3.0],      yaw: 0,           pitch: 0,     wide: [0, 1.65, 3.4],       wideYaw: 0 },
    { id: 'lockerF', name: '女更衣',   pos: [-5.0, 1.65, 3.6],   yaw: Math.PI / 2, pitch: 0,     wide: [-4.6, 1.65, 3.5],    wideYaw: Math.PI / 2 },
    { id: 'showerF', name: '女淋浴间', pos: [-5.6, 1.65, 0.6],   yaw: Math.PI / 2, pitch: 0,     wide: [-5.2, 1.65, 0.6],    wideYaw: Math.PI / 2 },
    { id: 'wcF',     name: '女卫生间', pos: [-3.2, 1.65, -2.55], yaw: Math.PI / 2, pitch: -0.04, wide: [-2.9, 1.65, -2.55],  wideYaw: Math.PI / 2 },
    { id: 'lockerM', name: '男更衣',   pos: [5.0, 1.65, 3.6],    yaw: -Math.PI / 2, pitch: 0,    wide: [4.6, 1.65, 3.5],     wideYaw: -Math.PI / 2 },
    { id: 'showerM', name: '男淋浴间', pos: [5.6, 1.65, 0.6],   yaw: -Math.PI / 2, pitch: 0,    wide: [5.2, 1.65, 0.6],     wideYaw: -Math.PI / 2 },
    { id: 'wcM',     name: '男卫生间', pos: [3.2, 1.65, -2.55], yaw: -Math.PI / 2, pitch: -0.04, wide: [2.9, 1.65, -2.55],  wideYaw: -Math.PI / 2 }
  ];

  function zonesOf() { return (spec && spec.zones) || ZONES_WASH; }

  function goto(id, anim) {
    const z = zonesOf().find(v => v.id === id);
    if (!z) return;
    currentZone = id;
    const wide = viewMode === 'wide';
    const p = wide ? (z.wide || z.pos) : z.pos;
    const ty = wide ? (z.wideYaw != null ? z.wideYaw : z.yaw) : z.yaw;
    savedFp = new THREE.Vector3(z.pos[0], EYE, z.pos[2]);
    if (viewMode === 'top') return;
    if (anim) {
      tween = {
        t: 0, dur: 0.32,
        from: { x: pos.x, z: pos.z, yaw: yaw, pitch: pitch },
        to: { x: p[0], z: p[2], yaw: ty, pitch: z.pitch || 0 }
      };
    } else {
      pos.set(p[0], EYE, p[2]);
      yaw = ty;
      pitch = z.pitch || 0;
    }
  }

  // 天花板整体显隐（俯瞰时全部隐藏，否则从上方看就是一片黑）
  function setCeilVisible(v) {
    for (const m of ceilMeshes) m.visible = v;
    if (ceilingMesh) ceilingMesh.visible = v;
    _dirty = true;
  }

  // 视角切换
  function setView(mode) {
    if (mode === viewMode) return;
    const prev = viewMode;
    if (mode === 'fp') {
      if (savedFp) { pos.copy(savedFp); pos.y = EYE; }
      camera.fov = 66;
      setCeilVisible(true);
    } else if (mode === 'wide') {
      if (prev === 'fp') savedFp = pos.clone();
      const z = zonesOf().find(v => v.id === currentZone) || zonesOf()[0];
      pos.set(z.wide[0], EYE, z.wide[2]);
      yaw = z.wideYaw != null ? z.wideYaw : z.yaw;
      pitch = z.pitch || 0;
      camera.fov = 100;   // 广角 100°（模拟全画幅 16mm）
      setCeilVisible(true);
    } else if (mode === 'top') {
      if (prev === 'fp') savedFp = pos.clone();
      camera.fov = 68;
      setCeilVisible(false);
    }
    viewMode = mode;
    tween = null;
    camera.updateProjectionMatrix();
  }

  function getView() { return viewMode; }

  /* ------------------------------------------------------------ 点击交互 */
  let raycaster, mouse = new THREE.Vector2();
  let clickables = [];   // 可点击的隔断门

  /* ------------------------------------------------------------ 门：点了 / 按 F 开合 */
  const _doorV = new THREE.Vector3();
  let doorHintEl = null;

  function ensureDoorHint() {
    if (!rootEl) return;
    // 注意：3D 实例可能因为页面重绘被挂载两次，模块级的 doorHintEl 会指向
    // 已经被移除的旧节点 —— 必须检查它还在不在当前容器里
    if (doorHintEl && doorHintEl.parentNode === rootEl) return;
    if (doorHintEl) { try { doorHintEl.remove(); } catch (e) { } doorHintEl = null; }
    doorHintEl = document.createElement('button');
    doorHintEl.type = 'button';
    doorHintEl.className = 'r3-fhint';
    // 有物理键盘才显示 F 键徽标；手机上写的字要能直接看懂「点这里」
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    doorHintEl.innerHTML = coarse ? '<b>开</b><span>点这里开门</span>' : '<b>F</b><span>开门</span>';
    // 手机没有键盘：点这个气泡一样能开
    doorHintEl.addEventListener('click', ev => { ev.stopPropagation(); openNearest(); });
    rootEl.appendChild(doorHintEl);
  }

  /** 站在 2.1m 内、最近的那扇门 */
  function nearestDoor() {
    if (!clickables.length || !pos) return null;
    let best = null, bd = 1.9;
    for (const c of clickables) {
      if (!c.mesh) continue;
      c.mesh.getWorldPosition(_doorV);
      const d = Math.hypot(_doorV.x - pos.x, _doorV.z - pos.z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function toggleDoor(c) {
    if (!c) return;
    c.open = !c.open;
    c.target = c.open ? (c.hinge.userData.openAngle || 1.35) : 0;
    // 开门顺手把视线下压一点：站着平视只能看到门板，蹲便器在脚下
    if (c.open && pitch > -0.26) pitchTarget = -0.30;
  }

  let pitchTarget = null;

  function openNearest() {
    const c = nearestDoor();
    if (c) { toggleDoor(c); return true; }
    return false;
  }

  /** 门扇缓动 + 「按 F 开门」气泡 */
  function updateDoors(dt) {
    if (pitchTarget != null) {
      pitch += (pitchTarget - pitch) * Math.min(1, dt * 3.6);
      if (Math.abs(pitchTarget - pitch) < 0.004) { pitch = pitchTarget; pitchTarget = null; }
      else if (keys['arrowup'] || keys['arrowdown'] || keys['w'] || keys['s']) pitchTarget = null;
    }
    let doorMoving = false;
    for (const c of clickables) {
      if (c.target == null) continue;
      const cur = c.hinge.rotation.y;
      if (Math.abs(cur - c.target) < 0.004) { c.hinge.rotation.y = c.target; continue; }
      c.hinge.rotation.y = cur + (c.target - cur) * Math.min(1, dt * 8.5);
      doorMoving = true;
    }
    // 门在动：这一帧必须重绘，门扇的投影也要跟着重算
    if (doorMoving) { _dirty = true; renderer.shadowMap.needsUpdate = true; }
    ensureDoorHint();
    if (!doorHintEl) return;
    const near = viewMode === 'fp' ? nearestDoor() : null;
    if (near) {
      const sp = doorHintEl.querySelector('span');
      if (sp) sp.textContent = near.open ? '关门' : '开门';
      doorHintEl.classList.add('on');
    } else {
      doorHintEl.classList.remove('on');
    }
  }

  function initClick() {
    raycaster = new THREE.Raycaster();
    const el = renderer.domElement;
    let downXY = null;
    const onDown = e => { downXY = { x: e.clientX, y: e.clientY }; };
    const onClick = e => {
      if (viewMode !== 'fp') return;
      if (downXY && Math.hypot(e.clientX - downXY.x, e.clientY - downXY.y) > 6) return;
      const rect = el.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const targets = clickables.map(c => c.hinge || c.mesh).filter(Boolean);
      if (!targets.length) return;
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        // 点到的可能是门板、门把或合页 —— 顺着父级往上找是哪一扇门
        let o = hits[0].object, c = null;
        while (o && !c) {
          c = clickables.find(x => x.hinge === o || x.mesh === o) || null;
          o = o.parent;
        }
        if (c) toggleDoor(c);
      }
    };
    el.addEventListener('mousedown', onDown);
    el.addEventListener('click', onClick);
    listeners.push(
      () => el.removeEventListener('mousedown', onDown),
      () => el.removeEventListener('click', onClick)
    );
  }

  /* ------------------------------------------------------------ 热点投影 */
  function buildHotspots() {
    hotspotEls.forEach(h => h.el.remove());
    hotspotEls = [];
    if (!spec || !spec.hotspots || !rootEl) return;
    spec.hotspots.forEach(h => {
      const el = document.createElement('button');
      // 门 / 通道 / 指示牌类热点点了是真会走进去的，给个绿色箭头和「进入」提示，
      // 免得跟「双台盆洗手台」这种纯介绍热点混在一起，点了才发现不跳转
      el.className = 'r3-hot' + (h.to ? ' r3-hot-go' : '');
      el.type = 'button';
      el.innerHTML = `<i></i><span>${h.name}</span>${h.to ? '<em>进入 ›</em>' : ''}`;
      el.addEventListener('click', ev => {
        ev.stopPropagation();
        if (typeof api.onHotspot === 'function') api.onHotspot(h);
      });
      rootEl.appendChild(el);
      hotspotEls.push({
        el, pos: new THREE.Vector3(h.pos[0], h.pos[1], h.pos[2]),
        w: el.offsetWidth || 84, h: el.offsetHeight || 24
      });
    });
  }

  const _v = new THREE.Vector3();
  function updateHotspots() {
    if (!hotspotEls.length) return;
    const w = rootEl.clientWidth, h = rootEl.clientHeight;
    if (viewMode === 'top') { hotspotEls.forEach(it => { it.el.style.display = 'none'; }); return; }
    // 先算出每个标签的落点，再按「离镜头近的优先」排一遍：
    // 柜子 / 洗手台 / 隔间挨得近时标签会叠成一片，宁可少显示几个也不能糊成一团。
    const cand = [];
    hotspotEls.forEach(item => {
      _v.copy(item.pos).project(camera);
      if (!(_v.z < 1 && _v.x > -1.1 && _v.x < 1.1 && _v.y > -1.1 && _v.y < 1.1)) {
        item.el.style.display = 'none';
        return;
      }
      const pw = item.w || 84, ph = item.h || 24;
      let lx = (_v.x * 0.5 + 0.5) * w;
      lx = Math.min(Math.max(lx, pw / 2 + 5), w - pw / 2 - 5);
      const ly = (-_v.y * 0.5 + 0.5) * h;
      cand.push({ item, lx, ly, pw, ph, d: camera.position.distanceTo(item.pos) });
    });
    cand.sort((a, b) => a.d - b.d);
    const placed = [];
    cand.forEach(c => {
      const rect = { x: c.lx - c.pw / 2, y: c.ly - c.ph, w: c.pw, h: c.ph };
      const hit = placed.some(p => rect.x < p.x + p.w + 3 && rect.x + rect.w + 3 > p.x
        && rect.y < p.y + p.h + 2 && rect.y + rect.h + 2 > p.y);
      if (hit) { c.item.el.style.display = 'none'; return; }
      placed.push(rect);
      c.item.el.style.display = '';
      c.item.el.style.left = c.lx + 'px';
      c.item.el.style.top = c.ly + 'px';
      c.item.el.style.opacity = c.d > 12 ? '0.35' : '1';
    });
  }

  /* ------------------------------------------------------------ 环境贴图
     程序化 equirect 渐变（天光/侧墙/地面），让金属与镜面有反射，不发黑。 */
  function makeEnv() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#f2f4f6');
    grad.addColorStop(0.42, '#d8dade');
    grad.addColorStop(0.55, '#b9bcc0');
    grad.addColorStop(0.75, '#6c6f73');
    grad.addColorStop(1, '#3a3c40');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    // 顶部灯带高光（几条横向亮带，反射到金属上形成条状高光）
    for (let i = 0; i < 3; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.5 - i * 0.12) + ')';
      g.fillRect(0, 18 + i * 14, 512, 5);
    }
    // 侧向亮窗
    g.fillStyle = 'rgba(255,255,255,.28)';
    g.fillRect(60, 70, 90, 90);
    g.fillRect(360, 70, 90, 90);
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* ------------------------------------------------------------ 场景装配 */
  /** 卫浴附楼场景规格（原有的德基级卫浴建模） */
  function washSpec() {
    return {
      id: 'wash', title: '卫浴 / 更衣区',
      group: buildRoom(),
      zones: ZONES_WASH,
      top: { x: 0, y: 13.5, z: 4.6, yaw: 0, pitch: -Math.PI / 2.6 },
      bounds: { x: [-7.8, 7.8], z: [-4.8, 4.8] },
      hotspots: [
        { id: 'vanity', name: '双台盆洗手台', desc: '门厅公共区，双台盆 + 黄铜龙头 + 补光化妆镜 + 香薰，高峰也不排队。', pos: [0, 1.2, -1.5] },
        { id: 'stallF', name: '女卫 12 坑位', desc: '双向过道 6 组，每间配蹲便/坐便 + 冲水面板 + 置物架 + 纸巾盒 + 垃圾桶。', pos: [-5.0, 1.1, -2.55] },
        { id: 'urinal', name: '男卫 6 小便池 + 6 坑位', desc: '小便池沿墙一字排开，坑位单排带门；冲水面板为拉丝金属双按键。', pos: [7.5, 1.1, -2.2] },
        { id: 'shower', name: '淋浴间', desc: '干湿完全分离，磨砂玻璃隔断 + 花洒 + 地漏 + 防滑垫。', pos: [-7.3, 1.5, 0.5] },
        { id: 'mop', name: '保洁工具间', desc: '2㎡ 独立小间，挂「保洁工具间」牌，内置拖把池与置物架。', pos: [-6.3, 1.6, -4.0] }
      ],
      lights: buildLights()
    };
  }

  /** 通用健身房灯光：顶部面光阵列 + 一盏带阴影的主光（接触阴影） */
  function gymLights(s) {
    const lg = new THREE.Group();
    // 物理光照单位下，室内基础照度靠环境光 + 低强度点光，避免一片惨白
    lg.add(new THREE.AmbientLight(0xf2f1ee, 0.34));
    lg.add(new THREE.HemisphereLight(0xeef3f8, 0x5c5a55, 0.28));

    const b = s.bounds;
    const cx = (b.x[0] + b.x[1]) / 2, cz = (b.z[0] + b.z[1]) / 2;
    const sx = (b.x[1] - b.x[0]) * 0.3, sz = (b.z[1] - b.z[0]) * 0.28;
    const y = 3.75;   // 吊顶下方 0.25m
    const plan = [[-sx, -sz], [0, -sz], [sx, -sz], [-sx, sz], [0, sz], [sx, sz]];
    plan.forEach(([dx, dz]) => {
      const l = new THREE.PointLight(0xfff8ee, 0.62, 9, 1.7);
      l.position.set(cx + dx, y, cz + dz);
      lg.add(l);
    });
    // 中心主光（带阴影，制造接触阴影）
    const main = new THREE.SpotLight(0xfff4e2, 11, 17, 1.12, 0.92, 1.6);
    main.position.set(cx, y + 0.1, cz);
    main.target.position.set(cx, 0, cz);
    main.castShadow = true;
    main.shadow.mapSize.set(1024, 1024);
    main.shadow.bias = -0.0009;
    main.shadow.camera.near = 0.5;
    main.shadow.camera.far = 22;
    lg.add(main, main.target);
    return lg;
  }

  /* ------------------------------------------------------------ 入口
     opts.scene：strength / cardio / private / group / yoga / stretch / ball / wash
     opts.onHotspot(h)：点击热点回调（由页面弹卡片） */
  let api = null;

  function create(el, opts) {
    opts = opts || {};
    rootEl = el;
    disposed = false;
    _last = 0;
    TEX = TexLib.all();
    Room3DScenes.init(Room3DKit, TEX);

    const sceneId = Room3DScenes.exists(opts.scene) ? opts.scene : (opts.scene === 'wash' ? 'wash' : 'strength');
    spec = Room3DScenes.exists(sceneId) ? Room3DScenes.build(sceneId) : washSpec();
    spec.id = sceneId;
    if (!spec.lights) spec.lights = gymLights(spec);

    // 渲染器
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    const iw = el.clientWidth || 780, ih = el.clientHeight || 420;
    renderer.setSize(iw, ih);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // 房间与灯都是静止的：阴影贴图只在首帧烘一次，之后只有门开合时才重算。
    // 少了每帧 2 次全场景阴影 pass，阴影结果与逐帧重算完全一致。
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    // 场景 + 相机
    scene = new THREE.Scene();
    scene.background = new THREE.Color(spec.bg || 0x1a1c1f);
    scene.environment = makeEnv();          // 金属/镜面反射（解决 metalness 发黑）
    scene.environmentIntensity = 0.55;
    camera = new THREE.PerspectiveCamera(66, iw / ih, 0.08, 90);

    scene.add(spec.group);
    scene.add(spec.lights);

    // 阴影：大件投射、地面墙面接收（小件不开，避免噪点与开销）
    const box3 = new THREE.Box3();
    const size = new THREE.Vector3();
    // 天花板判定：自身或任一祖先带 isCeiling（格栅吊顶 / 筒灯组 / 平顶面都算）
    const isCeilObj = o => {
      let p = o;
      while (p) { if (p.userData && p.userData.isCeiling) return true; p = p.parent; }
      return false;
    };
    ceilMeshes = [];
    ceilingMesh = null;
    spec.group.traverse(o => {
      if (!o.isMesh) return;
      if (isCeilObj(o)) { ceilMeshes.push(o); if (!ceilingMesh) ceilingMesh = o; }
      o.receiveShadow = true;
      // 估算体积：大于 0.5m³ 才投影
      const g = o.geometry;
      if (g && g.boundingBox === null && g.computeBoundingBox) g.computeBoundingBox();
      if (g && g.boundingBox) {
        g.boundingBox.getSize(size);
        if (size.y > 0.5 && size.x * size.z > 0.1) o.castShadow = true;
      }
    });

    // 碰撞盒：带 hotspot 标记的整组包围盒（高 > 0.55m 才算挡路）
    obstacles = [];
    spec.group.traverse(o => {
      if (!o.userData || !o.userData.hotspot) return;
      if (o.userData._boxed) return;
      o.userData._boxed = true;
      box3.setFromObject(o);
      if (box3.max.y > 0.55 && box3.min.y < 1.2) obstacles.push(box3.clone());
    });

    // 可点击隔断门
    clickables = [];
    spec.group.traverse(o => {
      if (o.userData && o.userData.isDoor) {
        clickables.push({ hinge: o, mesh: o.userData.doorMesh || o, open: false, target: 0 });
      }
    });

    // 静态合批：必须在「碰撞盒 + 门列表」算完之后做（合批会把原网格移出场景图），
    // 且必须在首帧渲染之前做（此时几何还没上传 GPU，不产生额外显存开销）。
    const baked = bakeStatic(spec.group);
    // 合批后原来的天花板网格已被替换成合并体，重建显隐列表
    ceilMeshes = [];
    ceilingMesh = null;
    spec.group.traverse(o => {
      if (o.isMesh && isCeilObj(o)) { ceilMeshes.push(o); if (!ceilingMesh) ceilingMesh = o; }
    });

    topCam = spec.top || { x: 0, y: 12, z: 4.5, yaw: 0, pitch: -Math.PI / 2.6 };
    pos = new THREE.Vector3(0, EYE, 3.0);

    initControls();
    initClick();
    buildHotspots();

    // 机位：默认站到入口，并朝房间中心
    const z0 = (spec.zones || []).find(z => z.id === 'entry') || (spec.zones || [])[0];
    if (z0) {
      pos.set(z0.pos[0], EYE, z0.pos[2]);
      yaw = z0.yaw;
      pitch = z0.pitch || 0;
      currentZone = z0.id;
    }

    loop();

    // 尺寸变化
    const onResize = () => {
      if (disposed || !renderer) return;
      const w = el.clientWidth || 780, h = el.clientHeight || 420;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      _dirty = true;
    };
    window.addEventListener('resize', onResize);
    listeners.push(() => window.removeEventListener('resize', onResize));

    // 切到后台 / 锁屏就停掉渲染循环，回到前台再续上（画面不差一帧，只是不空转）
    let paused = false;
    const onVis = () => {
      if (document.hidden) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        paused = true;
      } else if (paused && !disposed) {
        paused = false;
        _last = 0;
        _dirty = true;
        loop();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    listeners.push(() => document.removeEventListener('visibilitychange', onVis));

    // 容器尺寸变化（详情页布局完成 / 横竖屏切换）
    let ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(onResize);
      ro.observe(el);
      listeners.push(() => ro.disconnect());
    }

    api = {
      spec, sceneId,
      ZONES: spec.zones,
      hotspots: spec.hotspots || [],
      _scene: scene, _camera: camera, _renderer: renderer,
      /** 渲染开销快照（调试 / 验收用，不影响画面） */
      _stats() {
        const r = renderer.info.render, mem = renderer.info.memory;
        let meshes = 0, lights = 0;
        scene.traverse(o => { if (o.isMesh) meshes++; else if (o.isLight) lights++; });
        return {
          calls: r.calls, triangles: r.triangles, meshes, lights,
          geometries: mem.geometries, textures: mem.textures,
          programs: renderer.info.programs ? renderer.info.programs.length : 0,
          merged: baked.merged, beforeBake: baked.before
        };
      },
      onHotspot: opts.onHotspot || null,
      goto, setView, getView,
      setFov(f) { camera.fov = f; camera.updateProjectionMatrix(); _dirty = true; },
      getZone() { return currentZone; },
      /** 直接落位（调试 / 「凑近看」用）：x,z 为地面坐标，yaw 为朝向弧度 */
      setPose(x, z, y, p) {
        tween = null;
        pos.set(x, EYE, z);
        if (y != null) yaw = y;
        if (p != null) pitch = p;
      },
      /** 方向按钮：l/f/b/r，按住可持续（page 侧负责重复触发） */
      move(dir) {
        if (viewMode !== 'fp') return;
        tween = null;
        const step = 0.42;
        const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
        const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
        let mx = 0, mz = 0;
        if (dir === 'f') { mx = fwd.x * step; mz = fwd.z * step; }
        if (dir === 'b') { mx = -fwd.x * step; mz = -fwd.z * step; }
        if (dir === 'l') { mx = -right.x * step; mz = -right.z * step; }
        if (dir === 'r') { mx = right.x * step; mz = right.z * step; }
        const b = spec.bounds;
        const nx = Math.max(b.x[0], Math.min(b.x[1], pos.x + mx));
        if (!blocked(nx, pos.z)) pos.x = nx;
        const nz = Math.max(b.z[0], Math.min(b.z[1], pos.z + mz));
        if (!blocked(pos.x, nz)) pos.z = nz;
      },
      /** 屏幕坐标（供小地图绘制朝向） */
      getPose() { return { x: pos.x, z: pos.z, yaw, view: viewMode }; },
      destroy() {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        // 移除全部监听（窗口/画布/ResizeObserver）
        listeners.forEach(fn => { try { fn(); } catch (e) { } });
        listeners = [];
        hotspotEls.forEach(h => h.el.remove());
        if (doorHintEl) { try { doorHintEl.remove(); } catch (e) { } doorHintEl = null; }
        hotspotEls = [];
        // 释放 GPU 资源
        if (scene) {
          scene.traverse(o => {
            if (o.isMesh) {
              if (o.geometry && !o.geometry.userData._shared) o.geometry.dispose();
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach(m => { if (m && m.map) m.map.dispose && m.map.dispose(); if (m) m.dispose(); });
            }
          });
          scene.environment && scene.environment.dispose && scene.environment.dispose();
          scene = null;
        }
        if (renderer) {
          renderer.dispose();
          if (renderer.forceContextLoss) renderer.forceContextLoss();
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
        }
        renderer = null; camera = null; spec = null;
        clickables = []; obstacles = [];
      }
    };
    return api;
  }

  return { create, ZONES: ZONES_WASH, EYE };
})();
