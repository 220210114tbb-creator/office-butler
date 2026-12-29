/* =========================================================================
   办公小管家 · 3D 构件库（健身器械 / 装修构件 / 材质）
   -------------------------------------------------------------------------
   被 room3dscenes.js 调用，统一提供：
     · 几何与材质缓存（同尺寸 / 同材质只创建一次，控制显存与 draw 峰值）
     · 装修构件：房间壳、镜墙、落地窗、灯带、门洞、指示牌、绿植、纱帘
     · 健身器械：深蹲架、卧推凳、哑铃架、杠铃片树、跑步机、椭圆机、
                 划船机、动感单车、瑜伽垫、把杆、音响、投影幕、按摩床、
                 泡沫轴架、拉伸架、乒乓台、台球桌、计分屏、体测仪、辅具柜
   坐标约定：Three.js 右手系，Y 向上，1 单位 = 1 米；地面 y=0。
   ========================================================================= */

const Room3DKit = (function () {
  let TEX = null;
  const GEO = {};
  const MAT = {};

  function init(tex) { TEX = tex; }

  /* ------------------------------------------------------------ 基础缓存 */
  function geo(key, make) {
    if (!GEO[key]) GEO[key] = make();
    return GEO[key];
  }
  function mat(key, make) {
    if (!MAT[key]) MAT[key] = make();
    return MAT[key];
  }

  /** 标准材质（带缓存） */
  function M(key, o) {
    o = o || {};
    return mat('m:' + key, () => new THREE.MeshStandardMaterial({
      color: o.color != null ? o.color : 0xffffff,
      roughness: o.r != null ? o.r : 0.6,
      metalness: o.m != null ? o.m : 0.0,
      map: o.map || null,
      transparent: !!o.t,
      opacity: o.o != null ? o.o : 1,
      side: o.ds ? THREE.DoubleSide : THREE.FrontSide,
      emissive: o.em != null ? o.em : 0x000000,
      emissiveIntensity: o.ei != null ? o.ei : 1,
      depthWrite: o.dw === undefined ? true : o.dw
    }));
  }

  /** 纹理按 repeat 复制（数量受控，避免大量克隆纹理） */
  function rep(map, rx, ry) {
    const k = 'tx:' + map.uuid + ':' + rx + 'x' + ry;
    return mat(k, () => {
      const t = map.clone();
      t.repeat.set(rx, ry);
      t.needsUpdate = true;
      return t;
    });
  }

  function geoBox(w, h, d) {
    return geo('b' + w + ',' + h + ',' + d, () => new THREE.BoxGeometry(w, h, d));
  }
  function geoCyl(r1, r2, h, seg) {
    return geo('c' + r1 + ',' + r2 + ',' + h + ',' + seg,
      () => new THREE.CylinderGeometry(r1, r2, h, seg));
  }
  function geoSph(r, seg) {
    return geo('s' + r + ',' + seg, () => new THREE.SphereGeometry(r, seg || 12, (seg || 12) * 0.7 | 0));
  }

  /* ------------------------------------------------------------ 快捷构造 */
  function box(w, h, d, material, x, y, z) {
    const me = new THREE.Mesh(geoBox(w, h, d), material);
    me.position.set(x || 0, y || 0, z || 0);
    return me;
  }
  function cyl(r1, r2, h, material, x, y, z, seg) {
    const me = new THREE.Mesh(geoCyl(r1, r2, h, seg || 16), material);
    me.position.set(x || 0, y || 0, z || 0);
    return me;
  }
  function sph(r, material, x, y, z, seg) {
    const me = new THREE.Mesh(geoSph(r, seg || 12), material);
    me.position.set(x || 0, y || 0, z || 0);
    return me;
  }
  function rod(len, r, material, x, y, z, seg) {
    const me = new THREE.Mesh(geoCyl(r, r, len, seg || 10), material);
    me.position.set(x || 0, y || 0, z || 0);
    return me;
  }
  /** 横向圆杆（沿 X 轴） */
  function rodX(len, r, material, x, y, z) {
    const me = rod(len, r, material, x, y, z);
    me.rotation.z = Math.PI / 2;
    return me;
  }
  /** 纵向圆杆（沿 Z 轴） */
  function rodZ(len, r, material, x, y, z) {
    const me = rod(len, r, material, x, y, z);
    me.rotation.x = Math.PI / 2;
    return me;
  }

  function put(grp, arr) { arr.forEach(o => o && grp.add(o)); return grp; }

  /* ------------------------------------------------------------ 常用材质 */
  const STEEL = () => M('steel', { color: 0xb8bec6, r: 0.32, m: 0.88 });
  const STEEL_DARK = () => M('steelDark', { color: 0x6c7178, r: 0.4, m: 0.8 });
  const BLACK_METAL = () => M('blackMetal', { color: 0x2a2c30, r: 0.42, m: 0.72 });
  const RUBBER = () => M('rubberBlack', { color: 0x1f2124, r: 0.86, m: 0.02 });
  const PLASTIC = () => M('plasticGrey', { color: 0x3c4046, r: 0.55, m: 0.05 });
  const WHITE_PLASTIC = () => M('plasticWhite', { color: 0xecebe6, r: 0.5, m: 0.04 });
  const LEATHER = () => M('leatherBlack', { color: 0x2b2c2f, r: 0.72, m: 0.03 });
  const WOOD = () => M('woodOak', { map: TEX.woodOak, r: 0.62 });
  const WOOD_DARK = () => M('woodDarkm', { map: TEX.woodDark, r: 0.6 });
  const SCREEN = () => M('screenGlow', { color: 0x0d1218, r: 0.24, m: 0.2, em: 0x1b3a4d, ei: 0.9 });

  /** 窗外景象：天空 + 远处树冠 + 草地（落地窗采光感） */
  function skyTex() {
    return mat('skyTex', () => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      const sky = g.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#cfe3f2');
      sky.addColorStop(0.42, '#e6f1f8');
      sky.addColorStop(0.58, '#f4f8fa');
      sky.addColorStop(0.62, '#dfeade');
      sky.addColorStop(0.72, '#a9c49a');
      sky.addColorStop(1, '#6f9463');
      g.fillStyle = sky; g.fillRect(0, 0, 512, 256);
      // 远处树冠（几团柔和的绿）
      for (let i = 0; i < 9; i++) {
        const x = i * 62 + 10, y = 148 + (i % 3) * 6, r = 26 + (i % 4) * 8;
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, 'rgba(92,128,84,.55)');
        rg.addColorStop(1, 'rgba(92,128,84,0)');
        g.fillStyle = rg;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // 建筑轮廓（远处楼）
      g.fillStyle = 'rgba(180,192,200,.5)';
      g.fillRect(300, 120, 54, 40);
      g.fillRect(366, 132, 40, 28);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    });
  }

  /** 镜面：金属反射 + 一张程序化「镜中景象」纹理（无真实反射也能看出是镜子） */
  function mirrorTex() {
    return mat('mirrorTex', () => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      // 镜中景象：上浅下深，柔和过渡（不要生硬横带）
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#c3ccd3');
      gr.addColorStop(0.28, '#dee4e8');
      gr.addColorStop(0.5, '#cdd6dc');
      gr.addColorStop(0.66, '#b6c1c9');
      gr.addColorStop(0.82, '#a3aeb7');
      gr.addColorStop(1, '#8d98a2');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      // 反射的器械剪影（竖向暗块，制造纵深）
      g.fillStyle = 'rgba(46,54,62,.10)';
      g.fillRect(24, 108, 30, 100);
      g.fillRect(94, 124, 20, 84);
      g.fillRect(166, 112, 34, 96);
      g.fillStyle = 'rgba(46,54,62,.07)';
      g.fillRect(128, 132, 22, 76);
      // 一条斜向高光
      g.save();
      g.translate(256, 0);
      g.rotate(-0.42);
      const lg2 = g.createLinearGradient(0, 0, 90, 0);
      lg2.addColorStop(0, 'rgba(255,255,255,0)');
      lg2.addColorStop(0.5, 'rgba(255,255,255,.32)');
      lg2.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg2;
      g.fillRect(-40, -100, 90, 460);
      g.restore();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    });
  }
  const MIRROR = () => M('mirror', { map: mirrorTex(), color: 0xeef4f8, r: 0.04, m: 0.82 });
  const GLASS = () => M('glassClear', { color: 0xcfe3ea, r: 0.05, m: 0.35, t: true, o: 0.28, ds: true });

  /* =======================================================================
     装修构件
     ======================================================================= */

  /** 房间壳：地面 / 天花 / 四面墙（可留门洞）+ 踢脚线 */
  function shell(opt) {
    const w = opt.w, d = opt.d, h = opt.h;
    const grp = new THREE.Group();
    const floorMat = M('floor:' + (opt.floorKey || 'rubber'),
      { map: rep(opt.floor, Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(d / 2))), r: opt.floorRough != null ? opt.floorRough : 0.82, m: 0.02, color: opt.floorColor || 0xffffff });
    const wallMat = M('wall:' + (opt.wallKey || 'grey'),
      { map: rep(opt.wall, Math.max(2, Math.round(w / 3)), Math.max(1, Math.round(h / 2.4))), r: 0.78 });

    const slab = box(w, 0.12, d, floorMat, 0, -0.06, 0);
    slab.receiveShadow = true;
    slab.userData.isFloor = true;
    grp.add(slab);

    if (opt.ceiling !== false) {
      const cMat = M('ceil:' + (opt.ceilKey || 'std'), {
        color: opt.ceilColor != null ? opt.ceilColor : 0xb6b9bd,
        r: 0.9,
        em: 0x22242a, ei: 0.55          // 天花板朝下，靠自发光补一点，避免整片死黑
      });
      const ceil = box(w, 0.1, d, cMat, 0, h, 0);
      ceil.userData.isCeiling = true;
      grp.add(ceil);
    }

    // 四面墙（厚度 0.16）；noBack/noLeft/noRight 用于换成落地窗
    const mkWall = (ww, hh, x, y, z, ry) => {
      const m = box(ww, hh, 0.16, wallMat, x, y, z);
      m.rotation.y = ry || 0;
      m.receiveShadow = true;
      m.userData.isWall = true;
      return m;
    };
    // 后墙 z=-d/2（整面）
    if (!opt.noBack) grp.add(mkWall(w, h, 0, h / 2, -d / 2, 0));
    // 左右墙
    if (!opt.noLeft) grp.add(mkWall(d, h, -w / 2, h / 2, 0, Math.PI / 2));
    if (!opt.noRight) grp.add(mkWall(d, h, w / 2, h / 2, 0, Math.PI / 2));
    // 前墙（留门洞）
    const doorW = opt.doorW || 2.2;
    if (opt.frontWall !== false) {
      const side = (w - doorW) / 2;
      if (side > 0.2) {
        grp.add(mkWall(side, h, -(doorW / 2 + side / 2), h / 2, d / 2, 0));
        grp.add(mkWall(side, h, (doorW / 2 + side / 2), h / 2, d / 2, 0));
        grp.add(mkWall(doorW, h - 2.4, 0, h - (h - 2.4) / 2, d / 2, 0));
      } else {
        grp.add(mkWall(w, h, 0, h / 2, d / 2, 0));
      }
    }

    // 踢脚线（沿三面，细条，增强真实感）
    const skirt = M('skirt', { color: 0x6c6a66, r: 0.7 });
    grp.add(box(w - 0.1, 0.09, 0.03, skirt, 0, 0.045, -d / 2 + 0.1));
    grp.add(box(0.03, 0.09, d - 0.1, skirt, -w / 2 + 0.1, 0.045, 0));
    grp.add(box(0.03, 0.09, d - 0.1, skirt, w / 2 - 0.1, 0.045, 0));

    return { group: grp, wallMat };
  }

  /** 整面镜墙：镜面 + 竖向分缝 + 顶部洗墙灯带 */
  function mirrorWall(w, h, x, y, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(w, h, 0.04, MIRROR(), 0, h / 2, 0));
    // 竖缝（3~6 块拼装）
    const n = Math.max(2, Math.round(w / 1.4));
    const seamMat = M('seamDark', { color: 0x4a5058, r: 0.4, m: 0.5 });
    for (let i = 1; i < n; i++) {
      grp.add(box(0.012, h, 0.05, seamMat, -w / 2 + (w / n) * i, h / 2, 0.002));
    }
    // 顶部灯带（洗墙效果）
    grp.add(box(w, 0.05, 0.07, M('stripWarm', { color: 0xfff3e0, r: 0.5, em: 0xffd8a0, ei: 1.0 }), 0, h + 0.03, 0.02));
    // 底边框
    grp.add(box(w, 0.06, 0.07, M('frameDark', { color: 0x35383d, r: 0.4, m: 0.6 }), 0, 0.03, 0.02));
    grp.position.set(x, y, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 落地窗：玻璃 + 竖框 + 窗外天光面（自发光，制造采光感） */
  function windowWall(w, h, x, y, z, ry) {
    const grp = new THREE.Group();
    // 天光面（窗外）：上半天空、下半园区绿地
    const sky = box(w, h, 0.04, M('skyGlowV3', { map: skyTex(), r: 0.95, em: 0x6d8a62, ei: 0.16 }), 0, h / 2, -0.16);
    grp.add(sky);
    grp.add(box(w, h, 0.03, M('winGlass', { color: 0xe8f4fa, r: 0.03, m: 0.15, t: true, o: 0.16, ds: true }), 0, h / 2, 0));
    const frame = M('winFrame', { color: 0x4a4e54, r: 0.42, m: 0.7 });
    const n = Math.max(2, Math.round(w / 1.6));
    for (let i = 0; i <= n; i++) {
      grp.add(box(0.05, h, 0.08, frame, -w / 2 + (w / n) * i, h / 2, 0.02));
    }
    grp.add(box(w, 0.06, 0.08, frame, 0, 0.03, 0.02));
    grp.add(box(w, 0.06, 0.08, frame, 0, h - 0.03, 0.02));
    grp.position.set(x, y, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 天花板灯带（长条自发光） */
  function lightStrip(w, x, y, z, ry, color) {
    const m = box(w, 0.06, 0.14, M('strip:' + (color || 'n'), { color: 0xfffaf0, r: 0.5, em: color || 0xffeedd, ei: 1.15 }), x, y, z);
    m.rotation.y = ry || 0;
    return m;
  }

  /** 墙面导视牌（深色底 + 白色文字用 Canvas 纹理，可读） */
  function sign(text, sub, w, h, x, y, z, ry, bg) {
    const key = 'sign:' + text + '|' + (sub || '') + '|' + (bg || '#2a2f36');
    const map = mat(key, () => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = Math.round(512 * h / w);
      const g = c.getContext('2d');
      g.fillStyle = bg || '#2a2f36';
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.lineWidth = 6;
      g.strokeRect(10, 10, c.width - 20, c.height - 20);
      g.fillStyle = '#f6f4ee';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const fs = Math.min(c.height * (sub ? 0.42 : 0.5), c.width / Math.max(2, text.length) * 1.4);
      g.font = '700 ' + fs + 'px "Microsoft YaHei",sans-serif';
      g.fillText(text, c.width / 2, sub ? c.height * 0.4 : c.height / 2);
      if (sub) {
        g.fillStyle = 'rgba(246,244,238,.68)';
        g.font = '400 ' + fs * 0.42 + 'px "Microsoft YaHei",sans-serif';
        g.fillText(sub, c.width / 2, c.height * 0.72);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
    const m = box(w, h, 0.03, M('signM:' + key, { map, r: 0.62 }), x, y, z);
    m.rotation.y = ry || 0;
    return m;
  }

  /** 植物（叶片化，不再是球堆） */
  function plant(x, z, s, tall) {
    const grp = new THREE.Group();
    const sc = s || 1;
    const potH = tall ? 0.5 : 0.3;
    grp.add(cyl(0.19, 0.15, potH, M('potCera', { color: 0x9a9188, r: 0.7 }), 0, potH / 2, 0, 20));
    grp.add(cyl(0.2, 0.2, 0.03, M('potSoil', { color: 0x2e2620, r: 0.95 }), 0, potH - 0.01, 0, 20));
    // 主干
    grp.add(rod(tall ? 1.1 : 0.7, 0.022, M('stemGreen', { color: 0x4b6b3a, r: 0.8 }), 0, potH + (tall ? 0.55 : 0.35), 0, 6));
    // 叶片：扁长椭圆，随机朝向，形成层叠
    const leafMat = M('leaf', { color: 0x3e7a45, r: 0.62, ds: true });
    const N = tall ? 14 : 10;
    for (let i = 0; i < N; i++) {
      const a = i * 2.399;
      const lf = new THREE.Mesh(geo('leafP', () => {
        const g = new THREE.SphereGeometry(0.17, 10, 8);
        g.scale(1, 0.22, 0.55);
        return g;
      }), leafMat);
      lf.position.set(Math.cos(a) * (0.14 + (i % 3) * 0.05), potH + 0.28 + i * (tall ? 0.085 : 0.06), Math.sin(a) * (0.14 + (i % 3) * 0.05));
      lf.rotation.set(Math.cos(a) * 0.5, a, Math.sin(a) * 0.4);
      grp.add(lf);
    }
    grp.position.set(x, 0, z);
    grp.scale.set(sc, sc, sc);
    grp.userData.hotspot = tall ? '高绿植' : '绿植';
    return grp;
  }

  /** 纱帘（半透明布，带垂褶） */
  function sheer(w, h, x, y, z, ry, map) {
    const grp = new THREE.Group();
    const cloth = M('sheerCloth', { map: rep(map || TEX.fabricBeige, Math.max(2, Math.round(w / 0.6)), 1), r: 0.92, t: true, o: 0.62, ds: true });
    const n = Math.max(3, Math.round(w / 0.32));
    for (let i = 0; i < n; i++) {
      const px = -w / 2 + (w / n) * (i + 0.5);
      const seg = box(w / n * 0.96, h, 0.05, cloth, px, h / 2, Math.sin(i * 1.7) * 0.035);
      seg.rotation.z = Math.sin(i * 2.1) * 0.012;
      grp.add(seg);
    }
    grp.add(rodX(w + 0.1, 0.018, STEEL_DARK(), 0, h + 0.03, 0));
    grp.position.set(x, y, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 饮水机 */
  function waterCooler(x, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(0.38, 0.95, 0.36, WHITE_PLASTIC(), 0, 0.48, 0));
    grp.add(box(0.42, 0.05, 0.4, M('coolerTop', { color: 0xdad7cf, r: 0.5 }), 0, 0.97, 0));
    // 水桶（蓝色半透明）
    grp.add(cyl(0.16, 0.2, 0.42, M('waterJug', { color: 0x8fc6e8, r: 0.18, m: 0.1, t: true, o: 0.62 }), 0, 1.22, 0, 20));
    // 接水口
    grp.add(box(0.1, 0.06, 0.06, STEEL_DARK(), 0, 0.72, 0.19));
    // 水杯架
    grp.add(cyl(0.05, 0.05, 0.12, M('cupStack', { color: 0xf2f0ea, r: 0.4 }), 0.14, 0.78, 0.18, 12));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '直饮水机';
    return grp;
  }

  /** 壁挂风扇（工业风） */
  function wallFan(x, y, z, ry) {
    const grp = new THREE.Group();
    const disk = cyl(0.34, 0.34, 0.06, BLACK_METAL(), 0, 0, 0, 24);
    disk.rotation.x = Math.PI / 2;
    grp.add(disk);
    // 扇叶
    for (let i = 0; i < 3; i++) {
      const bl = box(0.28, 0.02, 0.11, M('fanBlade', { color: 0x505459, r: 0.5, m: 0.5 }), 0.15, 0, 0);
      bl.rotation.z = i * Math.PI * 2 / 3;
      bl.position.set(Math.cos(i * 2.094) * 0.15, Math.sin(i * 2.094) * 0.15, 0.04);
      grp.add(bl);
    }
    // 网罩
    const ring = new THREE.Mesh(geo('fanRing', () => new THREE.TorusGeometry(0.33, 0.012, 8, 28)), STEEL_DARK());
    grp.add(ring);
    grp.position.set(x, y, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 长凳（软垫 + 金属腿） */
  function benchSeat(x, z, ry, len, color) {
    const grp = new THREE.Group();
    const L = len || 2.0;
    grp.add(box(L, 0.1, 0.42, M('benchPad:' + (color || 'b'), { color: color || 0x2f3237, r: 0.7 }), 0, 0.45, 0));
    grp.add(box(L - 0.2, 0.05, 0.34, BLACK_METAL(), 0, 0.38, 0));
    for (const sx of [-L / 2 + 0.2, L / 2 - 0.2]) {
      grp.add(box(0.06, 0.4, 0.4, STEEL_DARK(), sx, 0.2, 0));
    }
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 人形尺度参照（1.72m 灰色剪影，帮助判断空间与器械大小） */
  function figure(x, z, ry) {
    const grp = new THREE.Group();
    const mm = M('figBody', { color: 0x818a94, r: 0.9, t: true, o: 0.8 });
    const head = sph(0.105, mm, 0, 1.6, 0, 14);
    const neck = cyl(0.038, 0.038, 0.08, mm, 0, 1.48, 0, 8);
    const torso = new THREE.Mesh(geo('figTorso', () => {
      const g = new THREE.CapsuleGeometry(0.15, 0.42, 6, 12);
      return g;
    }), mm);
    torso.position.set(0, 1.16, 0);
    // 腿
    for (const sx of [-0.075, 0.075]) {
      const leg = new THREE.Mesh(geo('figLeg', () => new THREE.CapsuleGeometry(0.055, 0.6, 5, 10)), mm);
      leg.position.set(sx, 0.4, 0);
      grp.add(leg);
    }
    // 手臂
    for (const sx of [-0.19, 0.19]) {
      const arm = new THREE.Mesh(geo('figArm', () => new THREE.CapsuleGeometry(0.045, 0.5, 5, 10)), mm);
      arm.position.set(sx, 1.2, 0);
      arm.rotation.z = sx > 0 ? -0.08 : 0.08;
      grp.add(arm);
    }
    grp.add(head, neck, torso);
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.isFigure = true;   // 尺度参照，不参与碰撞
    return grp;
  }

  /** 地面安全标线（黄色细条） */
  function floorLine(w, d, x, z, ry) {
    const m = box(w, 0.006, d, M('floorLineYellow', { color: 0xd8b23c, r: 0.7 }), x, 0.007, z);
    m.rotation.y = ry || 0;
    m.receiveShadow = true;
    return m;
  }

  /* =======================================================================
     健身器械
     ======================================================================= */

  /** 深蹲架：4 立柱 + 顶部/底部横梁 + J 钩 + 杠铃 + 杠铃片 */
  function squatRack(x, z, ry) {
    const grp = new THREE.Group();
    const H = 2.3, W = 1.25, D = 1.25;
    const steel = BLACK_METAL();
    // 立柱
    for (const sx of [-W / 2, W / 2]) {
      for (const sz of [-D / 2, D / 2]) {
        grp.add(box(0.08, H, 0.08, steel, sx, H / 2, sz));
      }
    }
    // 顶部横梁（前后）
    for (const sz of [-D / 2, D / 2]) {
      grp.add(box(W + 0.1, 0.09, 0.09, steel, 0, H - 0.05, sz));
    }
    // 侧向横梁
    for (const sx of [-W / 2, W / 2]) {
      grp.add(box(0.09, 0.09, D, steel, sx, H - 0.05, 0));
    }
    // 底部连接
    grp.add(box(W + 0.1, 0.08, 0.08, STEEL_DARK(), 0, 0.06, -D / 2));
    // J 钩（左右各一，托杠铃）
    for (const sx of [-W / 2, W / 2]) {
      grp.add(box(0.1, 0.12, 0.18, STEEL(), sx + (sx < 0 ? 0.09 : -0.09), 1.32, D / 2 - 0.05));
    }
    // 杠铃杆（2.2m，穿过架子）
    const bar = rodX(2.2, 0.016, STEEL(), 0, 1.4, D / 2 - 0.05);
    bar.castShadow = true;
    grp.add(bar);
    // 杠铃片（左右各 2 片）
    const plateCols = [0xb0392e, 0x2f5f9e, 0xb0392e, 0x2f5f9e];
    [-0.92, -1.02, 0.92, 1.02].forEach((sx, i) => {
      const plate = cyl(0.225, 0.225, 0.045,
        M('plateC' + i, { color: plateCols[i], r: 0.55, m: 0.42 }), sx, 1.4, D / 2 - 0.05, 24);
      plate.rotation.z = Math.PI / 2;
      grp.add(plate);
    });
    // 卡箍
    for (const sx of [-0.86, 0.86]) {
      grp.add(box(0.04, 0.07, 0.07, M('collar', { color: 0xc0632c, r: 0.5, m: 0.4 }), sx, 1.4, D / 2 - 0.05));
    }
    // 安全销（横杆）
    grp.add(rodX(W, 0.018, STEEL_DARK(), 0, 0.85, -D / 2 + 0.1));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '深蹲架';
    return grp;
  }

  /** 卧推凳（可调靠背）+ 卧推架 */
  function benchPress(x, z, ry, incline) {
    const grp = new THREE.Group();
    // 主凳
    grp.add(box(0.34, 0.1, 1.15, LEATHER(), 0, 0.46, 0.1));
    grp.add(box(0.3, 0.06, 1.05, BLACK_METAL(), 0, 0.39, 0.1));
    // 靠背（可调角）
    const back = box(0.34, 0.1, 0.6, LEATHER(), 0, 0.5, -0.62);
    back.rotation.x = incline || 0;
    back.position.y = 0.46 + Math.sin(incline || 0) * 0.3;
    back.position.z = -0.55 - Math.cos(incline || 0) * 0.1;
    grp.add(back);
    // 头枕
    grp.add(box(0.24, 0.08, 0.2, LEATHER(), 0, 0.53, -0.72));
    // 支架腿
    for (const sz of [-0.5, 0.55]) {
      grp.add(box(0.42, 0.06, 0.07, STEEL_DARK(), 0, 0.2, sz));
      grp.add(box(0.06, 0.42, 0.07, STEEL_DARK(), 0, 0.2, sz));
      grp.add(box(0.07, 0.06, 0.5, STEEL_DARK(), 0, 0.03, sz));
    }
    // 卧推立柱 + 杠铃
    for (const sx of [-0.62, 0.62]) {
      grp.add(box(0.07, 1.28, 0.07, BLACK_METAL(), sx, 0.64, -0.55));
      grp.add(box(0.08, 0.1, 0.2, STEEL(), sx, 1.02, -0.55));
    }
    grp.add(rodX(1.7, 0.014, STEEL(), 0, 1.08, -0.55));
    for (const sx of [-0.7, 0.7]) {
      const p = cyl(0.2, 0.2, 0.04, M('plateIron', { color: 0x232528, r: 0.72, m: 0.5 }), sx, 1.08, -0.55, 22);
      p.rotation.z = Math.PI / 2;
      grp.add(p);
    }
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '卧推凳';
    return grp;
  }

  /** 哑铃架（两层斜架 + 12 只哑铃） */
  function dumbbellRack(x, z, ry, n) {
    const grp = new THREE.Group();
    const L = 2.0;
    const steel = BLACK_METAL();
    // 侧框
    for (const sx of [-L / 2, L / 2]) {
      grp.add(box(0.07, 0.9, 0.55, steel, sx, 0.45, 0));
      grp.add(box(0.07, 0.06, 0.62, STEEL_DARK(), sx, 0.03, 0));
    }
    // 两层斜托
    for (const [py, pz, ang] of [[0.82, -0.12, -0.32], [0.48, 0.12, -0.32]]) {
      const tray = box(L, 0.06, 0.3, steel, 0, py, pz);
      tray.rotation.x = ang;
      grp.add(tray);
    }
    // 哑铃（每层 6 只，从小到大）
    const count = n || 6;
    for (let i = 0; i < count; i++) {
      const r = 0.055 + i * 0.006;
      const dx = -L / 2 + 0.2 + i * ((L - 0.4) / Math.max(1, count - 1));
      for (const [py, pz] of [[0.9, -0.16], [0.56, 0.08]]) {
        // 两端配重
        grp.add(cyl(r, r, 0.05, M('dbWeight', { color: 0x2a2c2f, r: 0.62, m: 0.55 }), dx, py, pz - 0.11, 14));
        grp.add(cyl(r, r, 0.05, M('dbWeight', { color: 0x2a2c2f, r: 0.62, m: 0.55 }), dx, py, pz + 0.11, 14));
        // 握把
        grp.add(rodZ(0.16, 0.019, STEEL(), dx, py, pz, 8));
      }
    }
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '哑铃架 2-40kg';
    return grp;
  }

  /** 杠铃片树 */
  function plateTree(x, z, ry) {
    const grp = new THREE.Group();
    grp.add(rod(1.7, 0.04, BLACK_METAL(), 0, 0.85, 0, 10));
    grp.add(box(0.6, 0.06, 0.6, STEEL_DARK(), 0, 0.03, 0));
    for (const [hy, ang] of [[1.55, Math.PI / 2], [1.2, 0.5], [0.9, 2.4], [0.62, -0.7]]) {
      const arm = rod(0.32, 0.022, STEEL(), 0, hy, 0, 8);
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = ang;
      grp.add(arm);
      const p = cyl(0.2, 0.2, 0.05,
        M('plateTree' + (hy | 0), { color: [0xb0392e, 0x2f5f9e, 0xc8a33a, 0x3d7a4a][(hy * 10 | 0) % 4], r: 0.55, m: 0.4 }),
        Math.cos(ang) * 0.2, hy, -Math.sin(ang) * 0.2, 22);
      p.rotation.z = Math.PI / 2;
      p.rotation.y = ang;
      grp.add(p);
    }
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 跑步机（面向窗，含跑带 / 扶手 / 控制台屏幕） */
  function treadmill(x, z, ry) {
    const grp = new THREE.Group();
    const body = M('treadBody', { color: 0x35393f, r: 0.55, m: 0.25 });
    // 底座
    grp.add(box(0.86, 0.18, 1.9, body, 0, 0.12, 0));
    // 跑带（深色橡胶，略前高后低）
    const belt = box(0.56, 0.05, 1.52, RUBBER(), 0, 0.22, 0.1);
    belt.rotation.x = -0.035;
    grp.add(belt);
    // 边条
    for (const sx of [-0.36, 0.36]) {
      grp.add(box(0.13, 0.06, 1.55, STEEL_DARK(), sx, 0.235, 0.1));
    }
    // 后滚筒
    const roller = cyl(0.06, 0.06, 0.68, STEEL_DARK(), 0, 0.2, 0.86, 14);
    roller.rotation.z = Math.PI / 2;
    grp.add(roller);
    // 前立柱 ×2
    for (const sx of [-0.4, 0.4]) {
      const p = box(0.08, 1.28, 0.09, body, sx, 0.82, -0.78);
      p.rotation.x = -0.12;
      grp.add(p);
    }
    // 扶手（横向 + 侧向）
    grp.add(rodX(0.82, 0.024, BLACK_METAL(), 0, 1.34, -0.72));
    for (const sx of [-0.36, 0.36]) {
      grp.add(rodZ(0.44, 0.022, BLACK_METAL(), sx, 1.18, -0.5));
    }
    // 控制台
    const console_ = box(0.66, 0.3, 0.1, PLASTIC(), 0, 1.44, -0.82);
    console_.rotation.x = -0.28;
    grp.add(console_);
    // 屏幕（发光）
    const scr = box(0.5, 0.2, 0.02, SCREEN(), 0, 1.46, -0.75);
    scr.rotation.x = -0.28;
    grp.add(scr);
    // 水杯槽
    grp.add(cyl(0.05, 0.05, 0.08, M('cupHolder', { color: 0x23262a, r: 0.6 }), 0.42, 1.36, -0.8, 10));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '跑步机';
    return grp;
  }

  /** 椭圆机 */
  function elliptical(x, z, ry) {
    const grp = new THREE.Group();
    const body = M('ellBody', { color: 0x3a3f45, r: 0.5, m: 0.3 });
    // 底座前后脚
    grp.add(box(0.62, 0.12, 1.5, body, 0, 0.1, 0));
    grp.add(box(0.8, 0.06, 0.16, STEEL_DARK(), 0, 0.04, -0.7));
    grp.add(box(0.8, 0.06, 0.16, STEEL_DARK(), 0, 0.04, 0.7));
    // 飞轮（后置圆盘）
    const fly = cyl(0.3, 0.3, 0.12, M('flywheel', { color: 0x9aa0a6, r: 0.32, m: 0.8 }), 0, 0.68, 0.52, 24);
    fly.rotation.z = Math.PI / 2;
    grp.add(fly);
    // 踏板臂 ×2（斜杆 + 踏板）
    for (const sx of [-0.2, 0.2]) {
      const arm = box(0.07, 0.07, 1.25, body, sx, 0.42, 0);
      arm.rotation.x = 0.16;
      grp.add(arm);
      grp.add(box(0.16, 0.04, 0.34, RUBBER(), sx, 0.3, 0.1));
    }
    // 摆臂（扶手）
    for (const sx of [-0.28, 0.28]) {
      const a = box(0.06, 1.25, 0.06, STEEL_DARK(), sx, 1.0, -0.38);
      a.rotation.x = -0.14;
      grp.add(a);
      grp.add(rod(0.22, 0.024, BLACK_METAL(), sx, 1.6, -0.32, 8));
    }
    // 中柱 + 屏幕
    grp.add(box(0.1, 0.85, 0.1, body, 0, 1.0, -0.55));
    const scr = box(0.42, 0.26, 0.06, SCREEN(), 0, 1.44, -0.5);
    scr.rotation.x = -0.3;
    grp.add(scr);
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '椭圆机';
    return grp;
  }

  /** 划船机 */
  function rower(x, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(0.14, 0.08, 2.1, STEEL_DARK(), 0, 0.16, 0.1));
    // 滑轨两条
    for (const sx of [-0.07, 0.07]) {
      grp.add(box(0.05, 0.05, 2.0, STEEL(), sx, 0.22, 0.15));
    }
    // 座椅
    grp.add(box(0.32, 0.07, 0.28, LEATHER(), 0, 0.3, 0.3));
    // 前端飞轮盒
    grp.add(box(0.5, 0.44, 0.5, M('rowBody', { color: 0x2d3034, r: 0.55 }), 0, 0.3, -0.72));
    const cage = cyl(0.19, 0.19, 0.06, STEEL_DARK(), 0, 0.34, -0.98, 18);
    cage.rotation.x = Math.PI / 2;
    grp.add(cage);
    // 脚踏
    for (const sx of [-0.13, 0.13]) {
      grp.add(box(0.14, 0.2, 0.24, PLASTIC(), sx, 0.4, -0.5));
    }
    // 拉手 + 链条
    grp.add(rodZ(0.7, 0.008, STEEL(), 0, 0.36, -0.25, 6));
    grp.add(box(0.16, 0.05, 0.05, PLASTIC(), 0, 0.36, -0.6));
    // 屏幕支架
    grp.add(box(0.08, 0.5, 0.08, STEEL_DARK(), 0, 0.6, -0.95));
    const scr = box(0.36, 0.22, 0.05, SCREEN(), 0, 0.88, -0.95);
    scr.rotation.x = -0.25;
    grp.add(scr);
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '划船机';
    return grp;
  }

  /** 动感单车 */
  function spinBike(x, z, ry) {
    const grp = new THREE.Group();
    const body = M('bikeBody', { color: 0x2b2e33, r: 0.46, m: 0.4 });
    // 前后脚
    grp.add(box(0.5, 0.07, 0.1, STEEL_DARK(), 0, 0.04, -0.5));
    grp.add(box(0.5, 0.07, 0.1, STEEL_DARK(), 0, 0.04, 0.5));
    grp.add(box(0.08, 0.06, 1.0, STEEL_DARK(), 0, 0.05, 0));
    // 主斜管
    const tube = box(0.09, 0.95, 0.09, body, 0, 0.55, 0.05);
    tube.rotation.x = 0.2;
    grp.add(tube);
    // 飞轮
    const fly = cyl(0.29, 0.29, 0.07, M('flywheel', { color: 0x9aa0a6, r: 0.32, m: 0.8 }), 0, 0.36, 0.36, 24);
    fly.rotation.z = Math.PI / 2;
    grp.add(fly);
    // 曲柄 + 脚踏
    for (const s of [-1, 1]) {
      grp.add(box(0.28, 0.04, 0.05, STEEL(), s * 0.1, 0.42, 0.36));
      grp.add(box(0.12, 0.03, 0.18, PLASTIC(), s * 0.24, 0.42, 0.36));
    }
    // 座管 + 座椅
    grp.add(box(0.06, 0.55, 0.06, STEEL_DARK(), 0, 0.85, 0.12));
    grp.add(box(0.16, 0.08, 0.34, LEATHER(), 0, 1.12, 0.1));
    // 车把立柱 + 把手
    grp.add(box(0.07, 0.5, 0.07, STEEL_DARK(), 0, 1.05, -0.3));
    grp.add(rodX(0.5, 0.022, BLACK_METAL(), 0, 1.28, -0.3));
    for (const sx of [-0.2, 0.2]) {
      grp.add(rodZ(0.24, 0.02, BLACK_METAL(), sx, 1.28, -0.2));
    }
    // 小屏幕
    grp.add(box(0.24, 0.14, 0.04, SCREEN(), 0, 1.3, -0.36));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '动感单车';
    return grp;
  }

  /** 瑜伽垫（薄垫 + 卷边） */
  function yogaMat(x, z, ry, color) {
    const grp = new THREE.Group();
    const c = color || 0x8fb8a0;
    const pad = box(0.62, 0.014, 1.82, M('mat:' + c, { color: c, r: 0.88 }), 0, 0.008, 0);
    pad.receiveShadow = true;
    grp.add(pad);
    // 垫子边缘圆角感（细条）
    grp.add(box(0.64, 0.02, 0.03, M('matEdge:' + c, { color: c, r: 0.9 }), 0, 0.01, 0.9));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 瑜伽砖 / 抱枕 */
  function yogaBlock(x, y, z, ry, color) {
    const m = box(0.22, 0.1, 0.14, M('block:' + (color || 0xd6c8a8), { color: color || 0xd6c8a8, r: 0.86 }), x, y, z);
    m.rotation.y = ry || 0;
    return m;
  }

  /** 墙边把杆（双层） */
  function barre(w, x, y, z, ry) {
    const grp = new THREE.Group();
    grp.add(rodX(w, 0.021, STEEL(), 0, 1.05, 0));
    grp.add(rodX(w, 0.018, STEEL(), 0, 0.72, 0));
    const n = Math.max(2, Math.round(w / 2.4));
    for (let i = 0; i <= n; i++) {
      const px = -w / 2 + (w / n) * i;
      grp.add(box(0.05, 1.05, 0.05, STEEL_DARK(), px, 0.52, 0));
      grp.add(box(0.05, 0.05, 0.14, STEEL_DARK(), px, 0.02, 0.05));
    }
    grp.position.set(x, y || 0, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 壁挂音响 */
  function speaker(x, y, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(0.36, 0.5, 0.22, M('spkBox', { color: 0x24262a, r: 0.6 }), 0, 0, 0));
    grp.add(cyl(0.11, 0.11, 0.03, M('spkCone', { color: 0x14161a, r: 0.5 }), 0, 0.1, 0.12, 18));
    grp.add(cyl(0.06, 0.06, 0.03, M('spkCone2', { color: 0x14161a, r: 0.5 }), 0, -0.12, 0.12, 14));
    grp.add(box(0.38, 0.02, 0.24, STEEL_DARK(), 0, 0.26, 0));
    grp.position.set(x, y, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 投影幕（下拉式） */
  function projectorScreen(w, h, x, y, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(w, h, 0.02, M('projScreen', { color: 0xf2f2ee, r: 0.62, em: 0xf8f8f4, ei: 0.25 }), 0, -h / 2, 0));
    grp.add(box(w + 0.1, 0.1, 0.12, M('projCase', { color: 0xdcdad4, r: 0.5, m: 0.3 }), 0, 0.02, 0));
    grp.add(box(w + 0.12, 0.04, 0.05, M('projCase2', { color: 0xbfbdb7, r: 0.5, m: 0.4 }), 0, -h - 0.02, 0));
    grp.position.set(x, y, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 按摩床 */
  function massageBed(x, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(0.72, 0.12, 1.95, M('bedPad', { color: 0xe8e4da, r: 0.72 }), 0, 0.72, 0));
    grp.add(box(0.66, 0.06, 1.86, M('bedBase', { color: 0x4a4e54, r: 0.5, m: 0.4 }), 0, 0.63, 0));
    // 面部孔（深色圆盘）
    grp.add(cyl(0.1, 0.1, 0.02, M('bedHole', { color: 0x3a3a3c, r: 0.9 }), 0, 0.79, -0.78, 20));
    // 4 腿
    for (const sx of [-0.3, 0.3]) {
      for (const sz of [-0.85, 0.85]) {
        grp.add(box(0.06, 0.62, 0.06, STEEL(), sx, 0.31, sz));
      }
    }
    // 横撑
    grp.add(box(0.62, 0.05, 0.05, STEEL(), 0, 0.2, -0.8));
    grp.add(box(0.62, 0.05, 0.05, STEEL(), 0, 0.2, 0.8));
    // 卷枕
    const pil = cyl(0.1, 0.1, 0.5, M('bedPillow', { color: 0xf4f1e8, r: 0.8 }), 0, 0.85, 0.72, 16);
    pil.rotation.z = Math.PI / 2;
    grp.add(pil);
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '按摩床';
    return grp;
  }

  /** 泡沫轴架 */
  function foamRollerRack(x, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(1.1, 0.05, 0.4, STEEL_DARK(), 0, 0.03, 0));
    for (const sx of [-0.5, 0.5]) {
      grp.add(box(0.06, 1.1, 0.06, STEEL_DARK(), sx, 0.55, 0));
    }
    for (let r = 0; r < 3; r++) {
      const y = 0.32 + r * 0.34;
      grp.add(rodX(1.0, 0.015, STEEL(), 0, y, 0));
      for (let i = 0; i < 3; i++) {
        const roll = cyl(0.075, 0.075, 0.6, M('foam:' + (i % 3), { color: [0x3d5b6b, 0x6b4a5b, 0x4a6b52][i % 3], r: 0.9 }), -0.3 + i * 0.3, y + 0.1, 0, 12);
        roll.rotation.z = Math.PI / 2;
        grp.add(roll);
      }
    }
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '泡沫轴 / 筋膜枪';
    return grp;
  }

  /** 拉伸架（钢管框架） */
  function stretchRack(x, z, ry) {
    const grp = new THREE.Group();
    const steel = STEEL();
    for (const sx of [-0.7, 0.7]) {
      grp.add(box(0.08, 2.2, 0.08, steel, sx, 1.1, 0));
      grp.add(box(0.09, 0.09, 0.9, steel, sx, 0.05, 0));
    }
    for (const y of [0.8, 1.4, 2.0]) {
      grp.add(rodX(1.4, 0.022, steel, 0, y, 0));
    }
    // 弹力带（几条细长条）
    for (let i = 0; i < 4; i++) {
      const b = box(0.03, 0.55, 0.012, M('band:' + i, { color: [0xc0632c, 0x3d7a9b, 0x6b9b4a, 0x8b5a9b][i], r: 0.85 }), -0.5 + i * 0.33, 1.7, 0.02);
      grp.add(b);
    }
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '拉伸架';
    return grp;
  }

  /** 隔断帘（布艺，可拉合） */
  function dividerCurtain(w, h, x, z, ry, color) {
    const grp = new THREE.Group();
    const cloth = M('divCloth:' + (color || 0x9fb5a8), { color: color || 0x9fb5a8, r: 0.9, ds: true });
    const n = Math.max(4, Math.round(w / 0.3));
    for (let i = 0; i < n; i++) {
      const seg = box(w / n * 0.9, h, 0.04, cloth, -w / 2 + (w / n) * (i + 0.5), h / 2, 0);
      seg.rotation.z = Math.sin(i * 1.9) * 0.02;
      grp.add(seg);
    }
    grp.add(rodX(w + 0.08, 0.016, STEEL_DARK(), 0, h + 0.02, 0));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 乒乓台 */
  function pingpongTable(x, z, ry) {
    const grp = new THREE.Group();
    // 台面（深蓝绿）
    const top = box(2.74, 0.06, 1.525, M('ppTop', { color: 0x1c5c66, r: 0.42 }), 0, 0.76, 0);
    top.receiveShadow = true;
    grp.add(top);
    // 白边线
    const line = M('ppLine', { color: 0xf4f4f0, r: 0.5 });
    grp.add(box(2.74, 0.008, 0.03, line, 0, 0.795, 0.75));
    grp.add(box(2.74, 0.008, 0.03, line, 0, 0.795, -0.75));
    grp.add(box(0.03, 0.008, 1.525, line, -1.36, 0.795, 0));
    grp.add(box(0.03, 0.008, 1.525, line, 1.36, 0.795, 0));
    grp.add(box(0.02, 0.008, 1.525, line, 0, 0.795, 0));
    // 球网
    grp.add(box(0.02, 0.16, 1.68, M('ppNet', { color: 0x1a1c20, r: 0.9, t: true, o: 0.72, ds: true }), 0, 0.87, 0));
    grp.add(box(0.03, 0.02, 1.68, M('ppNetTop', { color: 0xe8e6e0, r: 0.6 }), 0, 0.95, 0));
    // 腿
    for (const sx of [-1.1, 1.1]) {
      for (const sz of [-0.5, 0.5]) {
        grp.add(box(0.05, 0.73, 0.05, STEEL_DARK(), sx, 0.37, sz));
      }
      grp.add(box(0.05, 0.05, 1.1, STEEL_DARK(), sx, 0.2, 0));
    }
    // 球拍 ×2 + 球
    grp.add(box(0.16, 0.015, 0.16, M('paddleR', { color: 0xb8433a, r: 0.6 }), -0.9, 0.8, 0.4));
    grp.add(box(0.16, 0.015, 0.16, M('paddleB', { color: 0x2a2c30, r: 0.6 }), 0.9, 0.8, -0.4));
    grp.add(sph(0.02, M('ppBall', { color: 0xf6f2e4, r: 0.5 }), 0.4, 0.82, 0.2, 10));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '乒乓台';
    return grp;
  }

  /** 台球桌 */
  function poolTable(x, z, ry) {
    const grp = new THREE.Group();
    // 桌体（深木）
    grp.add(box(2.54, 0.3, 1.35, WOOD_DARK(), 0, 0.68, 0));
    // 台呢（绿）
    const felt = box(2.42, 0.05, 1.22, M('feltGreen', { color: 0x1e6b4a, r: 0.94 }), 0, 0.845, 0);
    felt.receiveShadow = true;
    grp.add(felt);
    // 库边（木）
    const rail = WOOD_DARK();
    grp.add(box(2.54, 0.06, 0.09, rail, 0, 0.88, 0.63));
    grp.add(box(2.54, 0.06, 0.09, rail, 0, 0.88, -0.63));
    grp.add(box(0.09, 0.06, 1.26, rail, 1.24, 0.88, 0));
    grp.add(box(0.09, 0.06, 1.26, rail, -1.24, 0.88, 0));
    // 6 个袋口
    for (const [px, pz] of [[-1.26, -0.63], [0, -0.63], [1.26, -0.63], [-1.26, 0.63], [0, 0.63], [1.26, 0.63]]) {
      grp.add(cyl(0.07, 0.07, 0.04, M('pocket', { color: 0x0e0e10, r: 0.9 }), px, 0.87, pz, 12));
    }
    // 4 腿
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-0.52, 0.52]) {
        grp.add(box(0.12, 0.53, 0.12, WOOD_DARK(), sx, 0.28, sz));
      }
    }
    // 球（三角形摆球 + 白球）
    const ballCols = [0xd8c22e, 0x2e5fa8, 0xc0392b, 0x6b4a9b, 0xe07b2a, 0x2e8b57, 0x8b2e2e, 0x1f1f22, 0xe8d84a, 0x3a7ab8, 0xd85a3a];
    let idx = 0;
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        const bx = 0.55 + row * 0.052;
        const bz = (i - row / 2) * 0.055;
        grp.add(sph(0.026, M('ball:' + idx, { color: ballCols[idx % ballCols.length], r: 0.3, m: 0.2 }), bx, 0.875, bz, 10));
        idx++;
      }
    }
    grp.add(sph(0.026, M('ballW', { color: 0xf6f4ee, r: 0.3 }), -0.6, 0.875, 0.1, 10));
    // 三角架
    grp.add(box(0.26, 0.02, 0.26, WOOD(), 0.58, 0.865, 0));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '台球桌';
    return grp;
  }

  /** 计分屏（壁挂，发光数字块） */
  function scoreBoard(w, h, x, y, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(w, h, 0.08, M('scoreBox', { color: 0x1a1c20, r: 0.5, m: 0.4 }), 0, 0, 0));
    const glow = M('scoreGlow', { color: 0x35d07a, r: 0.4, em: 0x2ec06a, ei: 1.9 });
    // 两行比分数字（用短竖条拼"88"的意象）
    for (let side = 0; side < 2; side++) {
      for (let d = 0; d < 2; d++) {
        for (let seg = 0; seg < 4; seg++) {
          grp.add(box(0.035, 0.09, 0.02, glow,
            -w * 0.22 + side * w * 0.42 + d * 0.06, -0.02 + (seg % 2) * 0.1, 0.05));
        }
      }
    }
    grp.add(box(w * 0.9, 0.01, 0.02, M('scoreLine', { color: 0x3a3e44, r: 0.6 }), 0, -h * 0.32, 0.05));
    grp.position.set(x, y, z); grp.rotation.y = ry || 0;
    return grp;
  }

  /** 体测仪（立式人体成分分析） */
  function bodyComposition(x, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(0.62, 0.08, 0.55, WHITE_PLASTIC(), 0, 0.04, 0));
    // 立杆
    grp.add(box(0.14, 1.9, 0.14, WHITE_PLASTIC(), 0, 1.0, -0.16));
    // 大屏
    const scr = box(0.42, 0.32, 0.05, SCREEN(), 0, 1.55, -0.05);
    scr.rotation.x = -0.12;
    grp.add(scr);
    // 扶手（两侧电极）
    for (const sx of [-0.28, 0.28]) {
      grp.add(box(0.07, 0.1, 0.2, STEEL_DARK(), sx, 1.05, 0.1));
    }
    // 脚踏电极板
    grp.add(box(0.24, 0.02, 0.3, M('electrode', { color: 0xb8bec6, r: 0.3, m: 0.7 }), -0.13, 0.09, 0.1));
    grp.add(box(0.24, 0.02, 0.3, M('electrode', { color: 0xb8bec6, r: 0.3, m: 0.7 }), 0.13, 0.09, 0.1));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '体测仪';
    return grp;
  }

  /** 辅具柜（瑜伽砖 / 毯 / 抱枕） */
  function propCabinet(w, h, d, x, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(w, h, d, WOOD(), 0, h / 2, 0));
    // 门缝
    grp.add(box(w - 0.04, 0.012, 0.02, M('cabSeam', { color: 0x3a2e22, r: 0.8 }), 0, h * 0.5, d / 2));
    grp.add(box(0.012, h - 0.04, 0.02, M('cabSeam', { color: 0x3a2e22, r: 0.8 }), 0, h / 2, d / 2));
    // 把手
    for (const sx of [-0.12, 0.12]) {
      grp.add(box(0.02, 0.16, 0.03, STEEL(), sx, h * 0.5, d / 2 + 0.02));
    }
    // 柜内堆叠（露出一角）
    grp.add(box(w * 0.42, 0.12, 0.2, M('foldBlanket', { color: 0xd8cdb8, r: 0.9 }), -w * 0.2, h - 0.06, 0));
    grp.add(box(w * 0.3, 0.1, 0.18, M('foldBlanket2', { color: 0xc8b8a0, r: 0.9 }), w * 0.2, h - 0.05, 0));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '瑜伽辅具柜';
    return grp;
  }

  /* =======================================================================
     V1.7 力量区器械（重做）
     ---------------------------------------------------------------------
     旧版的问题是「几根细黑方管 + 几片薄铁饼」：远看像货架，不像健身房。
     这一版按真实商用器械补细节：立柱孔位、J 钩、保护臂、杠铃卡箍、
     六角哑铃、彩色杠铃片、配重片、滚花握把、脚垫、品牌铭牌……
     ======================================================================= */

  const CHROME = () => M('chromeHi', { color: 0xdfe5ea, r: 0.14, m: 0.95 });
  const GUNMETAL = () => M('gunmetal', { color: 0x555a61, r: 0.34, m: 0.86 });
  const RACK_STEEL = () => M('rackSteel', { color: 0x232529, r: 0.46, m: 0.68 });
  const UHMW = () => M('uhmw', { color: 0xb9b6ae, r: 0.88, m: 0.02 });
  const RUBBER_DB = () => M('rubberDb', { color: 0x202226, r: 0.8, m: 0.02 });

  /** 皮革坐垫纹理：细颗粒 + 双道缝线，远看能读出「软包」而不是黑盒子 */
  function leatherTex() {
    return mat('leatherTexV7', () => {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#202226'; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 1400; i++) {
        const x = Math.random() * 128, y = Math.random() * 128;
        g.fillStyle = 'rgba(255,255,255,' + (0.012 + Math.random() * 0.025) + ')';
        g.fillRect(x, y, 1, 1);
        g.fillStyle = 'rgba(0,0,0,' + (0.05 + Math.random() * 0.08) + ')';
        g.fillRect(x + 1, y + 1, 1, 1);
      }
      g.setLineDash([4, 3]);
      g.strokeStyle = 'rgba(206,196,176,.34)';
      g.lineWidth = 1.2;
      g.strokeRect(9, 9, 110, 110);
      g.strokeRect(15, 15, 98, 98);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
  }
  const LEATHER_PAD = () => M('leatherPadV7', { map: leatherTex(), color: 0xffffff, r: 0.68, m: 0.02 });

  /** 彩色杠铃片：橡胶盘体 + 深色包边 + 钢芯 + 压印环（local 法线 = Y） */
  function plateDisc(r, thick, color, axis) {
    const grp = new THREE.Group();
    const bodyMat = M('plate:' + color, { color: color, r: 0.52, m: 0.04 });
    const rimMat = M('plateRim:' + color, {
      color: new THREE.Color(color).multiplyScalar(0.55).getHex(), r: 0.5, m: 0.06
    });
    grp.add(cyl(r, r, thick, bodyMat, 0, 0, 0, 30));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.88, thick * 0.55, 8, 30), rimMat);
    rim.rotation.x = Math.PI / 2;
    grp.add(rim);
    grp.add(cyl(r * 0.22, r * 0.22, thick * 1.16, CHROME(), 0, 0, 0, 18));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, 0.006, 6, 26), GUNMETAL());
    ring.rotation.x = Math.PI / 2;
    grp.add(ring);
    if (axis === 'x') grp.rotation.z = Math.PI / 2;
    else if (axis === 'z') grp.rotation.x = Math.PI / 2;
    return grp;
  }

  /** 奥林匹克杠铃：2.2m 杆 + 套筒 + 卡箍 + 两侧片（默认 25/20/15 三片） */
  function barbell(len, x, y, z, ry, defs) {
    const grp = new THREE.Group();
    const L = len || 2.2;
    grp.add(rodX(L, 0.0145, CHROME(), 0, 0, 0, 12));
    // 中间滚花
    for (let i = -3; i <= 3; i++) grp.add(rodX(0.012, 0.0158, GUNMETAL(), i * 0.08, 0, 0, 8));
    for (const s of [-1, 1]) {
      grp.add(rodX(0.4, 0.027, CHROME(), s * (L / 2 - 0.22), 0, 0, 14));
      grp.add(rodX(0.035, 0.036, GUNMETAL(), s * (L / 2 - 0.44), 0, 0, 14));
    }
    const plates = defs || [[0.225, 0xb0392e], [0.225, 0x2f5f9e], [0.2, 0xc8a33a]];
    for (const s of [-1, 1]) {
      let off = 0.46;
      plates.forEach(d => {
        const p = plateDisc(d[0], 0.045, d[1], 'x');
        p.position.set(s * off, 0, 0);
        grp.add(p);
        off += 0.052;
      });
      grp.add(rodX(0.045, 0.04, GUNMETAL(), s * (off + 0.012), 0, 0, 14));
    }
    grp.position.set(x, y, z);
    if (ry) grp.rotation.y = ry;
    return grp;
  }

  /** 六角包胶哑铃（size 0.4~2.4 递增） */
  function hexDumbbell(size, x, y, z, ry, color) {
    const grp = new THREE.Group();
    const s0 = size || 1;
    const r = 0.078 + s0 * 0.014;
    const th = 0.1 + s0 * 0.012;
    const col = color || 0x24262a;
    const headMat = M('hexHead:' + col, { color: col, r: 0.78, m: 0.03 });
    const bandMat = M('dbBand:' + col, { color: 0xc9a34a, r: 0.38, m: 0.35 });
    for (const s of [-1, 1]) {
      const zc = s * (0.15 + th / 2);
      const head = cyl(r, r, th, headMat, 0, 0, zc, 6);
      head.rotation.x = Math.PI / 2;
      grp.add(head);
      const cap = cyl(r * 0.34, r * 0.34, 0.008, CHROME(), 0, 0, s * (0.15 + th), 12);
      cap.rotation.x = Math.PI / 2;
      grp.add(cap);
      const band = cyl(r * 1.01, r * 1.01, 0.018, bandMat, 0, 0, s * (0.152 + th / 2), 6);
      band.rotation.x = Math.PI / 2;
      grp.add(band);
    }
    grp.add(rodZ(0.3, 0.017, CHROME(), 0, 0, 0, 10));
    for (let i = -2; i <= 2; i++) grp.add(rodZ(0.01, 0.019, GUNMETAL(), 0, 0, i * 0.04, 8));
    grp.position.set(x, y, z);
    if (ry) grp.rotation.y = ry;
    return grp;
  }

  /** 配重片堆（龙门架 / 高位下拉 / 腿举共用） */
  function weightStack(n, x, y, z) {
    const grp = new THREE.Group();
    const count = n || 12;
    const plateMat = M('stackPlate', { color: 0x33363b, r: 0.4, m: 0.62 });
    for (let i = 0; i < count; i++) {
      grp.add(box(0.3, 0.038, 0.18, plateMat, 0, i * 0.048, 0));
      grp.add(box(0.024, 0.014, 0.02, M('stackNum', { color: 0xd8b45a, r: 0.4, m: 0.3 }), 0.162, i * 0.048, 0.06));
    }
    grp.add(box(0.34, 0.05, 0.22, GUNMETAL(), 0, count * 0.048, 0));
    for (const sx of [-0.09, 0.09]) grp.add(rod(1.06, 0.011, CHROME(), sx, 0.52, 0, 8));
    grp.add(rodZ(0.22, 0.014, CHROME(), 0, 0.34, 0, 8));
    grp.position.set(x, y, z);
    return grp;
  }

  /** 力量举台：木芯 + 红色橡胶边框 + 钢包角 */
  function liftingPlatform(x, z, w, d) {
    const grp = new THREE.Group();
    const W = w || 2.3, D = d || 2.0;
    grp.add(box(W, 0.06, D, RUBBER(), 0, 0.03, 0));
    // 红色边框
    const red = M('platRed', { color: 0x6d2b28, r: 0.82, m: 0.02 });
    grp.add(box(W, 0.065, 0.2, red, 0, 0.035, D / 2 - 0.1));
    grp.add(box(W, 0.065, 0.2, red, 0, 0.035, -D / 2 + 0.1));
    grp.add(box(0.2, 0.065, D - 0.4, red, W / 2 - 0.1, 0.035, 0));
    grp.add(box(0.2, 0.065, D - 0.4, red, -W / 2 + 0.1, 0.035, 0));
    // 木芯（举重台中间）
    const wood = M('platWood', { map: TEX.woodDark, color: 0xd8b88a, r: 0.62, m: 0.02 });
    grp.add(box(W - 0.62, 0.075, D - 0.42, wood, 0, 0.04, 0));
    // 钢包角
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      grp.add(box(0.12, 0.03, 0.12, STEEL_DARK(), sx * (W / 2 - 0.06), 0.075, sz * (D / 2 - 0.06)));
    }
    grp.position.set(x, 0, z);
    return grp;
  }

  /** 深蹲架（商用 power rack：孔位立柱 / J 钩 / 保护臂 / 片柱 / 引体杆） */
  function squatRackPro(x, z, ry) {
    const grp = new THREE.Group();
    const W = 1.34, D = 1.56, H = 2.46;
    const steel = RACK_STEEL();
    const chrome = CHROME();
    // 底座导轨 + 橡胶脚垫
    for (const sx of [-W / 2, W / 2]) {
      grp.add(box(0.09, 0.07, D, steel, sx, 0.035, 0));
      for (const sz of [-D / 2, D / 2]) {
        grp.add(box(0.17, 0.022, 0.17, RUBBER_DB(), sx, 0.011, sz));
      }
    }
    // 四根立柱
    for (const sx of [-W / 2, W / 2]) for (const sz of [-D / 2, D / 2]) {
      grp.add(box(0.078, H, 0.078, steel, sx, H / 2, sz));
    }
    // 立柱孔位（前后四根立柱外侧各一列，2cm 孔）
    const holeMat = M('rackHole', { color: 0x0c0d0f, r: 0.85, m: 0.1 });
    for (const sx of [-W / 2, W / 2]) for (const sz of [-D / 2, D / 2]) {
      for (let i = 0; i < 13; i++) {
        grp.add(box(0.016, 0.032, 0.016, holeMat, sx, 0.42 + i * 0.145, sz + (sz > 0 ? 0.041 : -0.041)));
      }
    }
    // 顶部横梁
    for (const sz of [-D / 2, D / 2]) grp.add(box(W + 0.08, 0.08, 0.08, steel, 0, H - 0.04, sz));
    for (const sx of [-W / 2, W / 2]) grp.add(box(0.08, 0.08, D, steel, sx, H - 0.04, 0));
    // 引体向上杆（后排顶部，直杆 + 两个弯把）
    grp.add(rodX(W + 0.18, 0.016, chrome, 0, H - 0.12, -D / 2 + 0.03, 12));
    for (const sx of [-0.36, 0.36]) {
      grp.add(rodX(0.12, 0.014, chrome, sx + 0.18, H - 0.18, -D / 2 + 0.1, 8));
      grp.add(rodX(0.12, 0.014, chrome, sx - 0.18, H - 0.18, -D / 2 + 0.1, 8));
    }
    // J 钩（左右各一，带白色 UHMW 垫）
    for (const sx of [-W / 2, W / 2]) {
      const sgn = sx > 0 ? -1 : 1;
      grp.add(box(0.03, 0.2, 0.13, steel, sx + sgn * 0.055, 1.36, D / 2 - 0.06));
      grp.add(box(0.16, 0.03, 0.13, steel, sx + sgn * 0.12, 1.25, D / 2 - 0.06));
      grp.add(box(0.12, 0.008, 0.1, UHMW(), sx + sgn * 0.12, 1.277, D / 2 - 0.06));
    }
    // 保护臂（从立柱向前伸出）
    for (const sx of [-W / 2, W / 2]) {
      grp.add(box(0.07, 0.06, 0.56, steel, sx, 0.9, D / 2 - 0.22));
      grp.add(box(0.07, 0.24, 0.06, steel, sx, 1.0, D / 2 - 0.5));
      grp.add(box(0.1, 0.016, 0.5, UHMW(), sx, 0.935, D / 2 - 0.22));
    }
    // 侧向杠铃片收纳柱（每侧两根，各挂 2 片 + 卡箍）
    for (const s of [-1, 1]) {
      for (const [py, col] of [[0.55, 0x2f5f9e], [0.92, 0xb0392e]]) {
        grp.add(rodX(0.38, 0.034, chrome, s * (W / 2 + 0.19), py, -D / 2 + 0.36, 10));
        for (let k = 0; k < 2; k++) {
          const pd = plateDisc(0.21, 0.045, col, 'x');
          pd.position.set(s * (W / 2 + 0.28 + k * 0.052), py, -D / 2 + 0.36);
          grp.add(pd);
        }
        grp.add(rodX(0.03, 0.045, GUNMETAL(), s * (W / 2 + 0.39), py, -D / 2 + 0.36, 10));
      }
    }
    // 杠铃（放在 J 钩上）
    grp.add(barbell(2.2, 0, 1.4, D / 2 - 0.1, 0, [[0.225, 0xb0392e], [0.225, 0x2f5f9e], [0.2, 0xc8a33a]]));
    // 顶部铭牌
    grp.add(sign('YANGO', 'STRENGTH', 0.62, 0.13, 0, H - 0.04, D / 2 + 0.045, 0, '#15171b'));
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '深蹲架';
    return grp;
  }

  /** 卧推凳（可调靠背 + 卧推立柱 + 安全钩 + 铃片收纳） */
  function benchPressPro(x, z, ry, incline) {
    const grp = new THREE.Group();
    const steel = RACK_STEEL();
    const chrome = CHROME();
    const pad = LEATHER_PAD();
    const inc = incline || 0;
    // 主梁 + 前后底脚 + 移动轮
    grp.add(box(0.09, 0.09, 1.5, steel, 0, 0.4, 0));
    grp.add(box(0.66, 0.06, 0.08, steel, 0, 0.07, 0.68));
    grp.add(box(0.66, 0.06, 0.08, steel, 0, 0.07, -0.68));
    for (const sx of [-0.28, 0.28]) grp.add(box(0.06, 0.3, 0.06, steel, sx, 0.2, 0.68));
    for (const sx of [-0.28, 0.28]) {
      const wheel = cyl(0.06, 0.06, 0.035, RUBBER_DB(), sx, 0.08, 0.78, 14);
      wheel.rotation.z = Math.PI / 2;
      grp.add(wheel);
    }
    // 座垫 + 靠背 + 头垫
    grp.add(box(0.34, 0.1, 0.42, pad, 0, 0.48, 0.34));
    const back = box(0.34, 0.1, 0.72, pad, 0, 0.52, -0.28);
    back.rotation.x = -inc;
    back.position.y = 0.52 + Math.sin(inc) * 0.2;
    back.position.z = -0.28 + Math.sin(inc) * 0.16;
    grp.add(back);
    grp.add(box(0.24, 0.08, 0.2, pad, 0, 0.56 + Math.sin(inc) * 0.34, -0.66 + Math.sin(inc) * 0.26));
    // 调节梯档
    for (let i = 0; i < 3; i++) grp.add(box(0.24, 0.025, 0.025, GUNMETAL(), 0, 0.32 + i * 0.05, -0.34 - i * 0.02));
    // 腿垫（两个泡沫轴）
    for (const sx of [-0.16, 0.16]) {
      const roller = cyl(0.055, 0.055, 0.2, M('foamBlack', { color: 0x1b1d20, r: 0.9 }), sx, 0.5, 0.62, 12);
      roller.rotation.z = Math.PI / 2;
      grp.add(roller);
    }
    // 卧推立柱 + 孔位 + J 钩
    for (const sx of [-0.61, 0.61]) {
      grp.add(box(0.075, 1.34, 0.075, steel, sx, 0.67, -0.56));
      for (let i = 0; i < 8; i++) grp.add(box(0.016, 0.03, 0.016, M('rackHole', { color: 0x0c0d0f, r: 0.85 }), sx, 0.5 + i * 0.11, -0.518));
      grp.add(box(0.16, 0.025, 0.1, steel, sx + (sx > 0 ? -0.08 : 0.08), 1.02, -0.56));
      grp.add(box(0.12, 0.01, 0.08, UHMW(), sx + (sx > 0 ? -0.08 : 0.08), 1.035, -0.56));
      // 安全托钩
      grp.add(box(0.14, 0.025, 0.08, steel, sx + (sx > 0 ? -0.07 : 0.07), 0.66, -0.56));
    }
    // 杠铃（卧推杆 1.7m，两侧各 2 片，避免三张凳子连成一条白线）
    grp.add(barbell(1.7, 0, 1.06, -0.56, 0, [[0.2, 0x2f5f9e], [0.2, 0xc8a33a]]));
    // 卧推立柱下方不再挂片：三张凳子排在一起时，红色片柱远看像凳子的轮子
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '卧推凳';
    return grp;
  }

  /** 哑铃架（双层斜托 + 六角哑铃，朝训练区） */
  function dumbbellRackPro(x, z, ry) {
    const grp = new THREE.Group();
    const steel = RACK_STEEL();
    const L = 2.3, H = 1.02;
    // 侧 A 型架
    for (const sx of [-L / 2, L / 2]) {
      grp.add(box(0.075, H, 0.08, steel, sx, H / 2, 0));
      grp.add(box(0.075, H, 0.08, steel, sx, H / 2, -0.34));
      grp.add(box(0.075, 0.06, 0.62, steel, sx, 0.03, -0.16));
      grp.add(box(0.075, 0.05, 0.3, steel, sx, 0.5, 0.04));
      grp.add(box(0.075, 0.05, 0.3, steel, sx, 0.84, -0.16));
    }
    // 顶部/底部横撑
    for (const [py, pz] of [[0.45, 0.04], [0.79, -0.16], [1.0, -0.32]]) {
      grp.add(box(L, 0.06, 0.06, steel, 0, py, pz));
    }
    // 双层斜托 + 前挡边
    for (const [py, pz, ang] of [[0.46, 0.06, -0.24], [0.8, -0.14, -0.24]]) {
      const tray = box(L, 0.04, 0.3, M('trayRubber', { color: 0x2a2c30, r: 0.88 }), 0, py, pz);
      tray.rotation.x = ang;
      grp.add(tray);
      grp.add(box(L, 0.07, 0.035, steel, 0, py + 0.06, pz + 0.14));
    }
    // 两层各 8 只六角哑铃（由小到大）
    for (let tier = 0; tier < 2; tier++) {
      for (let i = 0; i < 8; i++) {
        const size = 0.5 + i * 0.27 + tier * 0.08;
        const dx = -L / 2 + 0.22 + i * ((L - 0.44) / 7);
        const py = (tier === 0 ? 0.46 : 0.8) + 0.09;
        const pz = (tier === 0 ? 0.06 : -0.14) + 0.01;
        grp.add(hexDumbbell(size, dx, py, pz, 0, 0x24262a));
      }
    }
    // 侧边铭牌
    grp.add(sign('2–40 KG', 'DUMBBELLS', 0.46, 0.12, -L / 2 - 0.045, 0.58, 0, -Math.PI / 2, '#15171b'));
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '哑铃 2-40kg';
    return grp;
  }

  /** 两点之间的细钢缆（龙门架 / 下拉机） */
  function cableBetween(x1, y1, z1, x2, y2, z2, r, material) {
    const a = new THREE.Vector3(x1, y1, z1);
    const b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(geoCyl(r, r, len, 8), material);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  }

  /** 壶铃：球体 + 平底 + 倒 U 形提手 + 重量色环 */
  function kettlebell(size, x, y, z, ry, color) {
    const grp = new THREE.Group();
    const r = 0.11 + (size || 1) * 0.022;
    const col = color || 0x222428;
    const body = M('kbBody:' + col, { color: col, r: 0.7, m: 0.06 });
    grp.add(sph(r, body, 0, r, 0, 18));
    grp.add(cyl(r * 0.82, r * 0.78, r * 0.16, body, 0, r * 0.08, 0, 16));
    // 彩色重量环
    grp.add(cyl(r * 1.01, r * 1.01, 0.02, M('kbBand:' + col, { color: 0xc9a34a, r: 0.4, m: 0.25 }), 0, r * 0.55, 0, 16));
    // 提手（上半圆 + 两根立柱）
    const handle = new THREE.Mesh(new THREE.TorusGeometry(r * 0.52, r * 0.11, 8, 22, Math.PI), M('kbHandle', { color: 0x1d1f22, r: 0.55, m: 0.45 }));
    handle.position.set(0, r * 1.32, 0);
    grp.add(handle);
    grp.add(rod(0.1, r * 0.11, M('kbHandle', { color: 0x1d1f22, r: 0.55, m: 0.45 }), -r * 0.52, r * 1.27, 0, 8));
    grp.add(rod(0.1, r * 0.11, M('kbHandle', { color: 0x1d1f22, r: 0.55, m: 0.45 }), r * 0.52, r * 1.27, 0, 8));
    grp.position.set(x, y, z);
    if (ry) grp.rotation.y = ry;
    return grp;
  }

  /** 龙门架 / 多功能训练器（双塔 + 配重片 + 高低滑轮 + D 把） */
  function cableCrossover(x, z, ry) {
    const grp = new THREE.Group();
    const H = 2.46, W = 1.96;
    const steel = RACK_STEEL(), chrome = CHROME();
    // 底座横梁
    grp.add(box(W + 0.46, 0.09, 0.7, steel, 0, 0.045, 0));
    // 两座塔
    for (const sx of [-W / 2, W / 2]) {
      const t = new THREE.Group();
      // 两根立柱 + 背板
      t.add(box(0.06, H, 0.22, steel, -0.18, H / 2, 0));
      t.add(box(0.06, H, 0.22, steel, 0.18, H / 2, 0));
      t.add(box(0.3, 0.16, 0.24, steel, 0, H - 0.08, 0));
      t.add(box(0.3, 0.06, 0.24, steel, 0, 0.03, 0));
      t.add(box(0.3, H - 0.55, 0.035, M('ftBack', { color: 0x1b1d21, r: 0.6, m: 0.3 }), 0, H / 2, -0.12));
      // 配重片
      t.add(weightStack(10, 0, 0.18, 0.02));
      // 顶部滑轮 + 钢缆 + D 把
      t.add(box(0.26, 0.12, 0.24, GUNMETAL(), 0, H - 0.1, 0.13));
      const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 20), GUNMETAL());
      pulley.position.set(0, H - 0.1, 0.29);
      t.add(pulley);
      t.add(cableBetween(0, H - 0.16, 0.33, 0, 1.22, 0.44, 0.007, GUNMETAL()));
      const handle = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 20), GUNMETAL());
      handle.add(ring);
      handle.add(cyl(0.018, 0.018, 0.06, chrome, 0, 0.1, 0, 8));
      handle.position.set(0, 1.16, 0.44);
      t.add(handle);
      // 下方低滑轮 + 脚踝带位置
      t.add(box(0.26, 0.12, 0.18, GUNMETAL(), 0, 0.62, 0.18));
      const low = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 18), GUNMETAL());
      low.position.set(0, 0.62, 0.3);
      t.add(low);
      t.add(cableBetween(0, 0.62, 0.3, 0, 0.42, 0.54, 0.006, GUNMETAL()));
      const lowHandle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.013, 8, 18), GUNMETAL());
      lowHandle.position.set(0, 0.36, 0.54);
      t.add(lowHandle);
      t.position.x = sx;
      grp.add(t);
    }
    // 顶部横梁 + 铭牌
    grp.add(box(W + 0.28, 0.13, 0.15, steel, 0, H - 0.01, 0));
    grp.add(sign('FUNCTIONAL', 'TRAINER', 1.15, 0.15, 0, H - 0.14, 0.1, 0, '#15171b'));
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '龙门架';
    return grp;
  }

  /** 高位下拉 / 坐姿划船一体机 */
  function latPulldown(x, z, ry) {
    const grp = new THREE.Group();
    const steel = RACK_STEEL(), chrome = CHROME();
    grp.add(box(1.12, 0.08, 1.72, steel, 0, 0.04, 0));
    for (const sx of [-0.3, 0.3]) grp.add(box(0.06, 2.28, 0.06, steel, sx, 1.14, -0.62));
    grp.add(box(0.7, 0.12, 0.12, steel, 0, 2.26, -0.62));
    grp.add(box(0.5, 1.7, 0.035, M('latBack', { color: 0x1b1d21, r: 0.6, m: 0.3 }), 0, 1.15, -0.78));
    grp.add(weightStack(11, 0, 0.16, -0.48));
    // 座垫 + 靠背 + 压腿垫
    grp.add(box(0.44, 0.1, 0.42, LEATHER_PAD(), 0, 0.48, 0.2));
    const back = box(0.42, 0.1, 0.62, LEATHER_PAD(), 0, 0.72, -0.12);
    back.rotation.x = -0.12;
    grp.add(back);
    grp.add(rodX(0.62, 0.024, chrome, 0, 0.64, 0.06, 10));
    for (const sx of [-0.17, 0.17]) {
      const roller = cyl(0.06, 0.06, 0.16, M('foamBlack', { color: 0x1b1d20, r: 0.9 }), sx, 0.64, 0.06, 12);
      roller.rotation.z = Math.PI / 2;
      grp.add(roller);
    }
    // 顶部滑轮 + 钢缆 + 宽握把
    const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.017, 8, 20), GUNMETAL());
    pulley.position.set(0, 2.16, -0.55);
    grp.add(pulley);
    grp.add(cableBetween(0, 2.16, -0.52, 0, 1.68, -0.18, 0.007, GUNMETAL()));
    grp.add(rodX(1.05, 0.016, chrome, 0, 1.66, -0.18, 10));
    for (const sx of [-0.52, 0.52]) grp.add(rodZ(0.14, 0.014, chrome, sx, 1.61, -0.11, 8));
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '高位下拉';
    return grp;
  }

  /** 45° 腿举机（大脚踏板 + 配重柱 + 靠背） */
  function legPress(x, z, ry) {
    const grp = new THREE.Group();
    const steel = RACK_STEEL(), chrome = CHROME();
    // 地轨
    for (const sx of [-0.52, 0.52]) grp.add(box(0.1, 0.12, 2.1, steel, sx, 0.06, 0.1));
    grp.add(box(1.14, 0.1, 0.18, steel, 0, 0.08, -0.9));
    grp.add(box(1.14, 0.1, 0.18, steel, 0, 0.08, 1.0));
    // 座椅
    grp.add(box(0.62, 0.12, 0.6, LEATHER_PAD(), 0, 0.5, -0.55));
    const back = box(0.62, 0.12, 0.92, LEATHER_PAD(), 0, 0.92, -1.0);
    back.rotation.x = -0.5;
    grp.add(back);
    // 45° 滑轨
    for (const sx of [-0.32, 0.32]) {
      const rail = box(0.06, 0.06, 1.7, GUNMETAL(), sx, 0.62, 0.22);
      rail.rotation.x = -0.65;
      grp.add(rail);
    }
    // 滑座 + 大脚踏板
    const sled = new THREE.Group();
    sled.add(box(0.92, 0.08, 0.85, steel, 0, 0, 0));
    sled.add(box(0.92, 0.12, 0.14, steel, 0, 0.06, 0.4));
    const foot = box(0.86, 0.06, 0.72, M('footPlate', { color: 0x2a2c30, r: 0.66, m: 0.35 }), 0, 0.09, 0.02);
    sled.add(foot);
    for (let i = 0; i < 5; i++) sled.add(box(0.8, 0.008, 0.012, M('footGrip', { color: 0x50545a, r: 0.6, m: 0.4 }), 0, 0.125, -0.24 + i * 0.12));
    // 配重柱 + 片
    for (const sx of [-0.62, 0.62]) {
      const horn = rod(0.5, 0.028, chrome, 0, 0, 0, 10);
      horn.rotation.x = Math.PI / 2;
      horn.position.set(sx, 0.12, 0.2);
      sled.add(horn);
      for (let i = 0; i < 2; i++) {
        const p = plateDisc(0.22, 0.045, i ? 0x2f5f9e : 0xb0392e, 'z');
        p.position.set(sx, 0.12, 0.04 + i * 0.055);
        sled.add(p);
      }
    }
    sled.position.set(0, 0.86, 0.42);
    sled.rotation.x = -0.62;
    grp.add(sled);
    // 把手
    for (const sx of [-0.5, 0.5]) grp.add(rodZ(0.3, 0.02, chrome, sx, 0.82, -0.3, 8));
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '腿举机';
    return grp;
  }

  /** 壁挂多把位引体向上杆 */
  function wallPullupBar(x, y, z, len) {
    const grp = new THREE.Group();
    const L = len || 1.8;
    const steel = RACK_STEEL(), chrome = CHROME();
    grp.add(rodZ(L, 0.021, chrome, 0, 0, 0, 12));
    for (const sz of [-L / 2 + 0.08, L / 2 - 0.08]) {
      grp.add(box(0.16, 0.06, 0.06, steel, 0.08, 0, sz));
      grp.add(box(0.06, 0.3, 0.06, steel, 0.16, -0.15, sz));
    }
    // 四个中性握把
    for (const sz of [-0.5, -0.18, 0.18, 0.5]) {
      grp.add(box(0.1, 0.05, 0.05, steel, 0.02, -0.16, sz));
      grp.add(rodX(0.18, 0.017, chrome, 0.09, -0.16, sz, 10));
    }
    grp.add(sign('PULL UP', 'MULTI-GRIP', 0.6, 0.13, 0.11, 0.3, 0, Math.PI / 2, '#15171b'));
    grp.position.set(x, y, z);
    grp.userData.hotspot = '引体向上杆';
    return grp;
  }

  /** 壶铃架（两层，6 只壶铃） */
  function kettlebellRack(x, z, ry) {
    const grp = new THREE.Group();
    const steel = RACK_STEEL();
    const L = 1.36;
    for (const sx of [-L / 2, L / 2]) {
      grp.add(box(0.06, 0.92, 0.06, steel, sx, 0.46, -0.18));
      grp.add(box(0.06, 0.52, 0.06, steel, sx, 0.26, 0.2));
      grp.add(box(0.06, 0.05, 0.52, steel, sx, 0.02, 0));
    }
    for (const [py, pz] of [[0.5, 0.2], [0.9, -0.18]]) {
      grp.add(box(L, 0.045, 0.3, M('kbTray', { color: 0x2a2c30, r: 0.85 }), 0, py, pz));
      grp.add(box(L, 0.05, 0.03, steel, 0, py + 0.03, pz + 0.14));
    }
    for (let i = 0; i < 6; i++) {
      const size = 0.6 + i * 0.35;
      const px = -L / 2 + 0.16 + i * ((L - 0.32) / 5);
      const py = i < 3 ? 0.55 : 0.95;
      const pz = i < 3 ? 0.2 : -0.18;
      grp.add(kettlebell(size, px, py, pz, 0, i % 2 ? 0x2a2c30 : 0x353a40));
    }
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '壶铃架';
    return grp;
  }

  /** 药球架（3 只实心球） */
  function medicineBallRack(x, z, ry) {
    const grp = new THREE.Group();
    const steel = RACK_STEEL();
    grp.add(box(1.1, 0.06, 0.42, steel, 0, 0.04, 0));
    grp.add(box(0.06, 0.9, 0.06, steel, -0.5, 0.45, -0.14));
    grp.add(box(0.06, 0.9, 0.06, steel, 0.5, 0.45, -0.14));
    for (let i = 0; i < 3; i++) {
      const r = 0.14 + i * 0.015;
      const b = sph(r, M('medBall:' + i, { color: [0x8a3a32, 0x2e4f6a, 0x3a3d42][i], r: 0.62, m: 0.02 }), -0.34 + i * 0.34, 0.24, 0.02, 18);
      grp.add(b);
      grp.add(box(0.34, 0.04, 0.3, M('mbShelf', { color: 0x2a2c30, r: 0.85 }), -0.34 + i * 0.34, 0.09, 0.02));
    }
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '药球';
    return grp;
  }

  /** 泡沫轴 / 拉伸辅具筐 */
  function foamRollerBin(x, z, ry) {
    const grp = new THREE.Group();
    grp.add(box(0.98, 0.42, 0.52, M('binBody', { color: 0x2a2d31, r: 0.7, m: 0.2 }), 0, 0.21, 0));
    grp.add(box(0.9, 0.03, 0.44, M('binInner', { color: 0x141619, r: 0.9 }), 0, 0.42, 0));
    for (let i = 0; i < 5; i++) {
      const roll = cyl(0.07, 0.07, 0.58, M('foamRoll:' + (i % 2), { color: i % 2 ? 0x3a4f63 : 0x2f3238, r: 0.9 }), -0.3 + i * 0.15, 0.5, 0, 14);
      roll.rotation.x = Math.PI / 2;
      grp.add(roll);
    }
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '泡沫轴';
    return grp;
  }

  /** 毛巾架 + 卷毛巾 */
  function towelRack(x, z, ry) {
    const grp = new THREE.Group();
    grp.add(rodX(1.3, 0.02, CHROME(), 0, 0.95, 0, 10));
    for (const sx of [-0.55, 0.55]) grp.add(box(0.05, 0.95, 0.05, STEEL_DARK(), sx, 0.47, 0));
    for (let i = 0; i < 4; i++) {
      const t = cyl(0.055, 0.055, 0.36, M('towelWhite', { color: 0xe8e4da, r: 0.95 }), -0.42 + i * 0.28, 0.8, 0.02, 12);
      t.rotation.x = Math.PI / 2;
      grp.add(t);
    }
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    return grp;
  }

  /** 免洗消毒站 */
  function sanitizerStation(x, z) {
    const grp = new THREE.Group();
    grp.add(cyl(0.16, 0.18, 0.03, M('sanBase', { color: 0x3a3e44, r: 0.5, m: 0.5 }), 0, 0.015, 0, 16));
    grp.add(rod(1.1, 0.025, STEEL(), 0, 0.56, 0, 10));
    grp.add(cyl(0.09, 0.1, 0.2, M('sanBottle', { color: 0xd8e4e0, r: 0.25, t: true, o: 0.8 }), 0, 1.18, 0, 16));
    grp.add(box(0.12, 0.05, 0.12, M('sanPump', { color: 0xcfd4d8, r: 0.4, m: 0.5 }), 0, 1.31, 0));
    grp.position.set(x, 0, z);
    grp.userData.hotspot = '消毒站';
    return grp;
  }

  /** 墙面挂钟 */
  function wallClock(x, y, z, ry) {
    const grp = new THREE.Group();
    grp.add(cyl(0.28, 0.28, 0.05, M('clockRim', { color: 0x1f2124, r: 0.5, m: 0.3 }), 0, 0, 0, 28));
    grp.add(cyl(0.25, 0.25, 0.02, M('clockFace', { color: 0xf2efe8, r: 0.85 }), 0, 0, 0.035, 28));
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      grp.add(box(0.012, i % 3 === 0 ? 0.05 : 0.03, 0.01, M('clockTick', { color: 0x2a2c30, r: 0.7 }), Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.048));
    }
    grp.add(box(0.012, 0.13, 0.01, M('clockHand', { color: 0x1f2124, r: 0.6 }), 0, 0.05, 0.05));
    grp.add(box(0.09, 0.012, 0.01, M('clockHand', { color: 0x1f2124, r: 0.6 }), 0.035, 0, 0.052));
    grp.position.set(x, y, z);
    grp.rotation.y = ry || 0;
    return grp;
  }

  /** 力量区吊顶：黑色格栅 + 桥架 + 线性灯 + 轨道射灯 */
  function ceilingGym(w, d, h) {
    const grp = new THREE.Group();
    const steel = M('ceilBeam', { color: 0x1c1e22, r: 0.6, m: 0.4 });
    // 横向主梁
    for (const zz of [-d / 3, 0, d / 3]) grp.add(box(w, 0.16, 0.16, steel, 0, h - 0.08, zz));
    // 纵向次梁
    for (const xx of [-w / 3, 0, w / 3]) grp.add(box(0.12, 0.12, d, steel, xx, h - 0.16, 0));
    // 桥架（镀锌）+ 吊杆
    grp.add(box(w * 0.82, 0.18, 0.42, M('duct', { color: 0x7a8087, r: 0.5, m: 0.6 }), 0, h - 0.3, d * 0.28));
    for (let i = -2; i <= 2; i++) grp.add(box(0.02, 0.26, 0.02, STEEL_DARK(), i * w * 0.18, h - 0.16, d * 0.28));
    // 线性灯（两排）
    for (const zz of [-d * 0.22, d * 0.2]) {
      for (let i = -1; i <= 1; i++) {
        grp.add(box(w * 0.23, 0.05, 0.1, M('lineLight', { color: 0xfffaf0, r: 0.5, em: 0xfff2d8, ei: 1.5 }), i * w * 0.29, h - 0.22, zz));
        grp.add(box(w * 0.24, 0.03, 0.12, steel, i * w * 0.29, h - 0.2, zz));
      }
    }
    // 轨道射灯
    for (const [xx, zz] of [[-w * 0.28, -d * 0.3], [w * 0.06, -d * 0.3], [w * 0.3, -d * 0.2], [-w * 0.32, d * 0.25]]) {
      grp.add(box(0.08, 0.1, 2.2, steel, xx, h - 0.26, zz));
      for (let i = -1; i <= 1; i++) {
        const head = cyl(0.055, 0.07, 0.14, M('trackHead', { color: 0x26282c, r: 0.45, m: 0.5 }), xx, h - 0.36, zz + i * 0.7, 12);
        head.rotation.x = 0.5;
        grp.add(head);
        grp.add(cyl(0.045, 0.045, 0.01, M('trackLens', { color: 0xfff4dc, r: 0.4, em: 0xffe6b8, ei: 1.6 }), xx, h - 0.43, zz + i * 0.7, 12));
      }
    }
    return grp;
  }

  /** 健身房镜墙：深色镜面 + 黑色分缝 + 顶部洗墙灯 */
  function mirrorWallPro(w, h, x, y, z, ry) {
    const grp = new THREE.Group();
    const tex = mat('mirrorGymTexV7', () => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#93a7b6');
      gr.addColorStop(0.3, '#b8c6d1');
      gr.addColorStop(0.58, '#9aacb9');
      gr.addColorStop(1, '#6c7b87');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      // 镜中器械剪影：压低对比，近看才不会像"墙上的污渍"
      g.fillStyle = 'rgba(28,34,40,.14)';
      for (const bx of [58, 150, 332, 430]) g.fillRect(bx, 92, 12, 164);
      g.fillRect(40, 88, 120, 10);
      g.fillRect(320, 86, 140, 10);
      // 镜中杠铃杆（不再画彩色片，近看会像墙上的红斑）
      g.strokeStyle = 'rgba(44,50,58,.18)';
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(18, 150); g.lineTo(168, 150); g.moveTo(300, 148); g.lineTo(478, 148); g.stroke();
      // 镜中卧推凳 / 哑铃架低位剪影
      g.fillStyle = 'rgba(24,28,33,.12)';
      g.fillRect(190, 206, 84, 12);
      g.fillRect(286, 202, 18, 30);
      g.fillRect(390, 196, 96, 14);
      g.fillRect(404, 210, 64, 20);
      g.fillStyle = 'rgba(30,36,42,.18)';
      g.fillRect(80, 116, 250, 8);
      // 顶部灯点
      g.fillStyle = 'rgba(255,248,230,.7)';
      for (let i = 0; i < 5; i++) g.fillRect(58 + i * 94, 22, 30, 5);
      // 斜向高光
      g.save();
      g.translate(512, 0); g.rotate(-0.34);
      const lg = g.createLinearGradient(0, 0, 130, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.5, 'rgba(255,255,255,.26)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(-60, -100, 130, 520);
      g.restore();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    });
    grp.add(box(w, h, 0.04, M('mirrorGym', { map: tex, color: 0xdfe8ef, r: 0.05, m: 0.9 }), 0, h / 2, 0));
    const frame = M('mirrorFrame', { color: 0x17191c, r: 0.5, m: 0.5 });
    grp.add(box(w + 0.06, 0.08, 0.08, frame, 0, h, 0.02));
    grp.add(box(w + 0.06, 0.08, 0.08, frame, 0, 0, 0.02));
    const n = Math.max(3, Math.round(w / 2.4));
    for (let i = 1; i < n; i++) grp.add(box(0.02, h, 0.045, frame, -w / 2 + (w / n) * i, h / 2, 0.01));
    grp.add(box(w, 0.05, 0.08, M('mirrorLight', { color: 0xfff2dc, r: 0.4, em: 0xffe2b0, ei: 1.5 }), 0, h + 0.07, 0.03));
    grp.position.set(x, y, z);
    grp.rotation.y = ry || 0;
    return grp;
  }

  /** 力量区墙裙（深灰护墙板 + 金属压条） */
  function wainscot(w, h, x, y, z, ry) {
    const grp = new THREE.Group();
    const panel = M('wainscot', { color: 0x3a3e44, r: 0.78, m: 0.12 });
    grp.add(box(w, h, 0.035, panel, 0, h / 2, 0));
    grp.add(box(w, 0.03, 0.06, GUNMETAL(), 0, h + 0.02, 0.01));
    const n = Math.max(2, Math.round(w / 1.8));
    for (let i = 1; i < n; i++) grp.add(box(0.012, h - 0.04, 0.045, M('wainSeam', { color: 0x2a2d31, r: 0.8 }), -w / 2 + (w / n) * i, h / 2, 0.01));
    grp.position.set(x, y, z);
    grp.rotation.y = ry || 0;
    return grp;
  }

  /** 真人比例运动员（深色训练服，作为尺度参照；比旧版灰胶囊更像人） */
  function figureAthlete(x, z, ry) {
    const grp = new THREE.Group();
    const skin = M('figSkin', { color: 0xc8a284, r: 0.7 });
    const top = M('figTop', { color: 0x2f343b, r: 0.8 });
    const shorts = M('figShorts', { color: 0x4a4f57, r: 0.8 });
    const shoe = M('figShoe', { color: 0x1b1d20, r: 0.6 });
    // 头 + 头发
    grp.add(sph(0.105, skin, 0, 1.62, 0, 16));
    grp.add(sph(0.108, M('figHair', { color: 0x1c1a18, r: 0.9 }), 0, 1.66, -0.012, 16));
    grp.add(cyl(0.04, 0.045, 0.08, skin, 0, 1.51, 0, 10));
    // 躯干（肩宽腰细：上下两段）
    grp.add(sph(0.19, top, 0, 1.38, 0, 16));
    const torso = new THREE.Mesh(geo('athTorso', () => new THREE.CapsuleGeometry(0.15, 0.34, 6, 14)), top);
    torso.position.set(0, 1.16, 0);
    torso.scale.set(1.02, 1, 0.72);
    grp.add(torso);
    // 肩
    for (const sx of [-0.2, 0.2]) grp.add(sph(0.075, top, sx, 1.4, 0, 12));
    // 手臂（上臂 + 前臂 + 手）
    for (const sx of [-1, 1]) {
      const upper = new THREE.Mesh(geo('athUpper', () => new THREE.CapsuleGeometry(0.05, 0.28, 5, 10)), skin);
      upper.position.set(sx * 0.24, 1.22, 0.02);
      upper.rotation.z = sx * 0.08;
      grp.add(upper);
      const fore = new THREE.Mesh(geo('athFore', () => new THREE.CapsuleGeometry(0.043, 0.24, 5, 10)), skin);
      fore.position.set(sx * 0.26, 0.96, 0.06);
      fore.rotation.x = -0.12;
      grp.add(fore);
      grp.add(sph(0.045, skin, sx * 0.26, 0.8, 0.08, 10));
    }
    // 短裤
    grp.add(sph(0.17, shorts, 0, 0.92, 0, 16));
    const legGeo = new THREE.CapsuleGeometry(0.075, 0.36, 5, 12);
    const calfGeo = new THREE.CapsuleGeometry(0.055, 0.32, 5, 10);
    for (const sx of [-0.1, 0.1]) {
      const thigh = new THREE.Mesh(legGeo, skin);
      thigh.position.set(sx, 0.65, 0);
      grp.add(thigh);
      const calf = new THREE.Mesh(calfGeo, skin);
      calf.position.set(sx, 0.25, 0.01);
      grp.add(calf);
      grp.add(box(0.09, 0.06, 0.22, shoe, sx, 0.04, 0.05));
    }
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.isFigure = true;
    return grp;
  }

  /** 腿伸 / 腿弯一体机（坐姿，杠杆 + 踝垫 + 片柱，比 45° 腿举更好认） */
  function legExtension(x, z, ry) {
    const grp = new THREE.Group();
    const steel = RACK_STEEL(), chrome = CHROME(), pad = LEATHER_PAD();
    // 底座
    grp.add(box(1.0, 0.1, 1.4, steel, 0, 0.05, 0));
    grp.add(box(0.92, 0.05, 0.3, GUNMETAL(), 0, 0.12, 0.55));
    // 座垫 + 靠背
    grp.add(box(0.48, 0.12, 0.5, pad, 0, 0.48, 0.16));
    const back = box(0.48, 0.12, 0.64, pad, 0, 0.73, -0.2);
    back.rotation.x = -0.1;
    grp.add(back);
    // 侧框
    for (const sx of [-0.42, 0.42]) {
      grp.add(box(0.06, 0.06, 1.0, steel, sx, 0.34, 0.18));
      grp.add(box(0.06, 0.62, 0.06, steel, sx, 0.31, 0.66));
      grp.add(box(0.06, 0.06, 0.18, steel, sx, 0.62, 0.58));
      // 扶手
      grp.add(rodZ(0.34, 0.022, chrome, sx, 0.72, 0.02, 8));
    }
    // 杠杆（右侧） + 踝垫 + 片柱
    const lever = new THREE.Group();
    lever.position.set(0.42, 0.4, 0.62);
    lever.add(rodX(0.1, 0.03, chrome, 0, 0, 0, 10));
    const arm = box(0.07, 0.07, 0.52, steel, 0, 0.13, 0.24);
    arm.rotation.x = -0.45;
    lever.add(arm);
    // 踝垫
    for (const sx of [-0.24, 0.24]) {
      const roller = cyl(0.075, 0.075, 0.26, M('foamBlack', { color: 0x1b1d20, r: 0.9 }), sx, 0.34, 0.5, 12);
      roller.rotation.z = Math.PI / 2;
      lever.add(roller);
    }
    // 片柱（挂 2 片）
    lever.add(rodX(0.26, 0.026, chrome, 0.12, 0.34, 0.5, 10));
    for (let k = 0; k < 2; k++) {
      const p = plateDisc(0.15, 0.035, k ? 0x2f5f9e : 0xb0392e, 'x');
      p.position.set(0.16 + k * 0.042, 0.34, 0.5);
      lever.add(p);
    }
    grp.add(lever);
    // 配重片柱底座
    grp.add(rodX(0.8, 0.028, chrome, 0, 0.1, -0.45, 10));
    for (let k = 0; k < 3; k++) {
      const p = plateDisc(0.18, 0.04, [0xb0392e, 0x2f5f9e, 0xc8a33a][k], 'x');
      p.position.set(-0.18 + k * 0.05, 0.1, -0.45);
      grp.add(p);
    }
    grp.position.set(x, 0, z);
    grp.rotation.y = ry || 0;
    grp.userData.hotspot = '腿伸机';
    return grp;
  }

  /* =======================================================================
     香薰扩散器（小件，放台面）
     ======================================================================= */
  function aromaDiffuser(x, y, z) {
    const grp = new THREE.Group();
    grp.add(cyl(0.055, 0.065, 0.13, M('aromaGlass', { color: 0xd8e4dc, r: 0.18, t: true, o: 0.7 }), 0, 0.065, 0, 16));
    grp.add(cyl(0.03, 0.03, 0.02, M('aromaCap', { color: 0xc8a878, r: 0.4, m: 0.5 }), 0, 0.14, 0, 12));
    for (let i = 0; i < 4; i++) {
      const st = rod(0.22, 0.004, M('reed', { color: 0x8a6a42, r: 0.8 }), Math.cos(i * 1.57) * 0.02, 0.24, Math.sin(i * 1.57) * 0.02, 5);
      st.rotation.z = Math.cos(i) * 0.28;
      st.rotation.x = Math.sin(i) * 0.28;
      grp.add(st);
    }
    // 雾气（半透明小球）
    for (let i = 0; i < 3; i++) {
      grp.add(sph(0.03 + i * 0.012, M('mist', { color: 0xffffff, r: 1, t: true, o: 0.14 }), Math.sin(i * 2) * 0.03, 0.3 + i * 0.06, Math.cos(i * 2) * 0.03, 8));
    }
    grp.position.set(x, y, z);
    return grp;
  }

  /** 储物柜（带门缝 / 编号牌 / 把手 / 百叶） */
  function lockerBank(n, x, z, ry) {
    const grp = new THREE.Group();
    const W = 0.44, H = 1.9, D = 0.46;
    for (let i = 0; i < n; i++) {
      const px = i * (W + 0.02);
      grp.add(box(W, H, D, M('lockerBody', { color: 0xd8d2c6, r: 0.62, m: 0.2 }), px, H / 2, 0));
      // 门缝
      grp.add(box(W - 0.03, 0.01, 0.01, M('lockerSeam', { color: 0x9a9488, r: 0.7 }), px, H - 0.06, D / 2));
      // 百叶（3 条）
      for (let j = 0; j < 3; j++) {
        grp.add(box(W * 0.6, 0.012, 0.012, M('louver', { color: 0xb8b2a6, r: 0.7 }), px, H - 0.22 - j * 0.05, D / 2));
      }
      // 编号牌
      grp.add(box(0.1, 0.06, 0.012, M('numPlate', { color: 0x4a4e54, r: 0.5, m: 0.4 }), px, H - 0.42, D / 2 + 0.005));
      // 把手
      grp.add(box(0.02, 0.12, 0.035, STEEL(), px + W / 2 - 0.06, H * 0.55, D / 2 + 0.02));
      // 锁孔
      grp.add(cyl(0.012, 0.012, 0.012, STEEL(), px + W / 2 - 0.06, H * 0.47, D / 2 + 0.02, 8));
    }
    // 顶部封板
    grp.add(box(n * (W + 0.02) - 0.02, 0.04, D + 0.02, M('lockerTop', { color: 0xc8c2b6, r: 0.6 }), (n - 1) * (W + 0.02) / 2, H + 0.02, 0));
    grp.position.set(x, 0, z); grp.rotation.y = ry || 0;
    grp.userData.hotspot = '储物柜';
    return grp;
  }

  return {
    init, M, rep,
    box, cyl, sph, rod, rodX, rodZ, put,
    shell, mirrorWall, windowWall, lightStrip, sign, plant, sheer,
    waterCooler, wallFan, benchSeat, figure, floorLine,
    squatRack, benchPress, dumbbellRack, plateTree,
    treadmill, elliptical, rower, spinBike,
    yogaMat, yogaBlock, barre, speaker, projectorScreen,
    massageBed, foamRollerRack, stretchRack, dividerCurtain,
    pingpongTable, poolTable, scoreBoard, bodyComposition,
    propCabinet, aromaDiffuser, lockerBank,
    /* V1.7 力量区重做 */
    plateDisc, barbell, hexDumbbell, weightStack, liftingPlatform,
    squatRackPro, benchPressPro, dumbbellRackPro,
    cableCrossover, latPulldown, legPress, legExtension, wallPullupBar,
    kettlebellRack, medicineBallRack, foamRollerBin, towelRack,
    sanitizerStation, wallClock, ceilingGym, mirrorWallPro, wainscot,
    figureAthlete, cableBetween, kettlebell,
    STEEL, STEEL_DARK, BLACK_METAL, RUBBER, PLASTIC, WHITE_PLASTIC, LEATHER,
    WOOD, WOOD_DARK, SCREEN, MIRROR, GLASS,
    CHROME, GUNMETAL, RACK_STEEL, UHMW, RUBBER_DB, LEATHER_PAD
  };
})();
