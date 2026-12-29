/* =========================================================================
   办公小管家 · 办公空间建模库（全新，独立于健身房那套）
   -------------------------------------------------------------------------
   本文件只做「物件」，不含相机、不含交互：
     · 程序化纹理（地毯 / 木纹 / 织物 / 瓷砖 / 石材 / 吸音板 / 屏幕 / 天空）
     · 房间壳：地面、吊顶、可开洞的墙段、玻璃幕墙、矿棉板格栅
     · 会议家具：人体工学椅、高脚凳、长条桌 / 圆桌 / U 型桌 / 椭圆桌、
                 讲台、边柜、绿植、地毯、垃圾桶
     · 多媒体：商用电视 / 触控一体机、电动投影幕、吊装投影机、白板、
               视频会议条、吸顶麦阵、吸顶音箱、LED 面板灯、空调风口、卷帘
     · 卫浴：蹲便器（含踏台 / 冲水阀 / 感应面板）、隔间、小便池、
             洗手台、镜面、烘手器、无障碍扶手
     · 休闲区：沙发、单人椅、茶几、懒人沙发、书架、电视墙、吧台、
               售货机、饮水机、落地灯、窗边卡座
   坐标：右手系，Y 向上，1 单位 = 1 米，地面 y = 0。
         所有物件「正面朝本地 +Z」，用 ry 转向。
   ========================================================================= */

const OKit = (function () {
  'use strict';

  let TEX = null;              // 纹理集合（全局只生成一次）
  const GC = {};               // 几何缓存
  const MC = {};               // 材质缓存

  /* ------------------------------------------------------------ 随机数 */
  function rnd(seed) {
    let s = seed || 7;
    return function () {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
  }

  /* ------------------------------------------------------------ 纹理 */
  function cvs(size, draw, rx, ry) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    draw(g, size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx == null ? 1 : rx, ry == null ? 1 : ry);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function buildTex() {
    if (TEX) return TEX;
    const R = rnd(20261115);

    /* 地毯：细密绒感 + 极淡的方格，办公区标配 */
    const carpet = cvs(256, (g, s) => {
      g.fillStyle = '#7B858E'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 26000; i++) {
        const v = R() * 26 - 13;
        g.fillStyle = 'rgba(' + (123 + v) + ',' + (133 + v) + ',' + (142 + v) + ',.55)';
        g.fillRect(R() * s, R() * s, 1.6, 1.6);
      }
      g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const p = i * s / 4;
        g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s); g.stroke();
        g.beginPath(); g.moveTo(0, p); g.lineTo(s, p); g.stroke();
      }
    }, 8, 8);

    /* 木纹：胡桃木，会议桌与墙面 */
    const wood = cvs(256, (g, s) => {
      g.fillStyle = '#9C6C42'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 150; i++) {
        const y = R() * s, h = 0.7 + R() * 2.2, a = 0.05 + R() * 0.14;
        g.strokeStyle = 'rgba(' + (58 + R() * 40) + ',' + (38 + R() * 26) + ',' + (20 + R() * 18) + ',' + a + ')';
        g.lineWidth = h;
        g.beginPath();
        for (let x = 0; x <= s; x += 8) g.lineTo(x, y + Math.sin((x + i * 11) / 34) * (1.2 + R() * 2));
        g.stroke();
      }
      g.globalAlpha = 0.10;
      for (let i = 0; i < 5; i++) {
        g.fillStyle = '#F2D9B8'; g.fillRect(0, R() * s, s, 1.2);
      }
      g.globalAlpha = 1;
    }, 2, 2);

    /* 织物：椅子与沙发*/
    const fabric = cvs(128, (g, s) => {
      /* 中性浅色织纹：实际颜色由材质 color 决定，纹理本身不能再压暗 */
      g.fillStyle = '#D6D3CD'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 3) {
        for (let x = 0; x < s; x += 3) {
          const v = R() * 26 - 13;
          g.fillStyle = 'rgba(' + (208 + v) + ',' + (203 + v) + ',' + (195 + v) + ',.9)';
          g.fillRect(x, y, 2, 2);
        }
      }
    }, 3, 3);

    /* 瓷砖：卫生间墙地，600 方砖 + 浅灰缝 */
    const tile = cvs(256, (g, s) => {
      g.fillStyle = '#E9E7E2'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(150,150,145,.42)'; g.lineWidth = 2;
      for (let i = 0; i <= 2; i++) {
        const p = i * s / 2;
        g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s); g.stroke();
        g.beginPath(); g.moveTo(0, p); g.lineTo(s, p); g.stroke();
      }
      for (let i = 0; i < 3200; i++) {
        g.fillStyle = 'rgba(255,255,255,' + (R() * 0.16) + ')';
        g.fillRect(R() * s, R() * s, 2, 2);
      }
    }, 4, 4);

    /* 石材：洗手台台面 / 形象墙 */
    const stone = cvs(256, (g, s) => {
      g.fillStyle = '#DCD8D1'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = 'rgba(150,146,138,' + (0.06 + R() * 0.18) + ')';
        g.lineWidth = 0.6 + R() * 1.8;
        g.beginPath();
        let x = R() * s, y = 0;
        g.moveTo(x, y);
        while (y < s) { y += 10; x += (R() - 0.5) * 22; g.lineTo(x, y); }
        g.stroke();
      }
      for (let i = 0; i < 500; i++) {
        g.fillStyle = 'rgba(255,255,255,' + (R() * 0.3) + ')';
        g.fillRect(R() * s, R() * s, 1.5, 1.5);
      }
    }, 2, 2);

    /* 吸音板：报告厅 / 协作舱墙面，圆孔阵列 */
    const felt = cvs(256, (g, s) => {
      /* 孔要小、要淡：太密太深会变成波点布 */
      g.fillStyle = '#C6BFB2'; g.fillRect(0, 0, s, s);
      for (let y = 7; y < s; y += 14) {
        for (let x = 7; x < s; x += 14) {
          g.fillStyle = 'rgba(92,82,70,.13)';
          g.beginPath(); g.arc(x, y, 3.2, 0, 6.283); g.fill();
          g.fillStyle = 'rgba(255,255,255,.09)';
          g.beginPath(); g.arc(x - 0.9, y - 0.9, 1.5, 0, 6.283); g.fill();
        }
      }
    }, 6, 5);

    /* 屏幕内容：一张"正在开会的 PPT" */
    const slide = cvs(512, (g, s) => {
      g.fillStyle = '#F7F9FC'; g.fillRect(0, 0, s, s);
      g.fillStyle = '#F2B93C'; g.fillRect(0, 0, s, 12);
      g.fillStyle = '#2E3440'; g.font = 'bold 46px "PingFang SC",sans-serif';
      g.fillText('Q4 经营复盘', 46, 104);
      g.fillStyle = '#8A93A0'; g.font = '20px "PingFang SC",sans-serif';
      g.fillText('阳光科技 · 研发中心', 48, 138);
      /* 柱状图 */
      const bars = [0.42, 0.66, 0.55, 0.86, 0.72, 0.94];
      bars.forEach((v, i) => {
        const x = 52 + i * 68, h = v * 220;
        const grd = g.createLinearGradient(0, 400 - h, 0, 400);
        grd.addColorStop(0, '#F2B93C'); grd.addColorStop(1, '#FFE08A');
        g.fillStyle = grd;
        g.fillRect(x, 400 - h, 42, h);
        g.fillStyle = '#B9BFC8';
        g.fillRect(x, 400 - h - 10, 42, 4);
      });
      g.strokeStyle = '#DDE3EA'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(40, 402); g.lineTo(470, 402); g.stroke();
      g.fillStyle = '#C7CDD6'; g.fillRect(360, 90, 110, 8);
      g.fillRect(360, 108, 150, 8);
      g.fillRect(360, 126, 90, 8);
    }, 1, 1);

    /* 白板：留白 + 几笔板书 */
    const board = cvs(512, (g, s) => {
      g.fillStyle = '#FCFCFA'; g.fillRect(0, 0, s, s);
      g.strokeStyle = '#4A6FA5'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(60, 110); g.lineTo(210, 110); g.stroke();
      g.strokeStyle = '#C0392B';
      g.beginPath(); g.arc(300, 130, 46, 0, 6.283); g.stroke();
      g.strokeStyle = '#2E7D4F';
      g.beginPath(); g.moveTo(380, 90); g.lineTo(470, 170); g.stroke();
      g.beginPath(); g.moveTo(470, 90); g.lineTo(380, 170); g.stroke();
      g.strokeStyle = '#8A93A0'; g.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        g.beginPath(); g.moveTo(60, 230 + i * 42); g.lineTo(60 + 300 - i * 40, 230 + i * 42); g.stroke();
      }
    }, 1, 1);

    /* 窗外：城市天际线 + 天空 */
    const sky = cvs(512, (g, s) => {
      const grd = g.createLinearGradient(0, 0, 0, s);
      grd.addColorStop(0, '#BFDCEE'); grd.addColorStop(.55, '#DCEAF3'); grd.addColorStop(1, '#EFE6D6');
      g.fillStyle = grd; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 26; i++) {
        const w = 18 + R() * 46, h = 60 + R() * 250, x = R() * s;
        g.fillStyle = 'rgba(' + (150 + R() * 40) + ',' + (162 + R() * 40) + ',' + (172 + R() * 40) + ',' + (0.25 + R() * 0.35) + ')';
        g.fillRect(x, s - h, w, h);
        g.fillStyle = 'rgba(255,255,255,.25)';
        for (let y = s - h + 10; y < s - 10; y += 16) {
          for (let xx = x + 4; xx < x + w - 4; xx += 12) g.fillRect(xx, y, 5, 7);
        }
      }
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.arc(400, 90, 34, 0, 6.283); g.fill();
    }, 1, 1);

    /* 软木墙：灵感舱 */
    const cork = cvs(256, (g, s) => {
      g.fillStyle = '#C8A377'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 5200; i++) {
        const v = R() * 46 - 23;
        g.fillStyle = 'rgba(' + (200 + v) + ',' + (163 + v) + ',' + (119 + v) + ',.7)';
        g.fillRect(R() * s, R() * s, 2.4, 2.4);
      }
    }, 3, 3);

    TEX = { carpet, wood, fabric, tile, stone, felt, slide, board, sky, cork };
    return TEX;
  }

  /* ------------------------------------------------------------ 材质 */
  function M(key, o) {
    o = o || {};
    if (MC[key]) return MC[key];
    let m;
    if (o.basic) {
      /* 自发光面（屏幕 / 窗外景）：不参与光照，贴图原样输出，
         否则 em 一开就把贴图洗成一片白 */
      const bp = { color: o.color == null ? 0xffffff : o.color };
      if (o.map) bp.map = o.map;
      if (o.t) { bp.transparent = true; bp.opacity = o.o == null ? 0.5 : o.o; }
      if (o.ds) bp.side = THREE.DoubleSide;
      if (o.dw === false) bp.depthWrite = false;
      if (o.tone === false) bp.toneMapped = false;
      m = new THREE.MeshBasicMaterial(bp);
      MC[key] = m;
      return m;
    }
    const p = {
      color: o.color == null ? 0xffffff : o.color,
      roughness: o.r == null ? 0.72 : o.r,
      metalness: o.m == null ? 0 : o.m
    };
    if (o.map) p.map = o.map;
    if (o.t) { p.transparent = true; p.opacity = o.o == null ? 0.5 : o.o; }
    if (o.ds) p.side = THREE.DoubleSide;
    if (o.em != null) { p.emissive = new THREE.Color(o.em); p.emissiveIntensity = o.ei == null ? 1 : o.ei; }
    if (o.emap) p.emissiveMap = o.emap === true ? p.map : o.emap;
    if (o.dw === false) p.depthWrite = false;
    if (o.map && o.rep) {
      const t = o.map.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(o.rep[0], o.rep[1]);
      t.needsUpdate = true;
      p.map = t;
    }
    m = new THREE.MeshStandardMaterial(p);
    MC[key] = m;
    return m;
  }

  /* ------------------------------------------------------------ 基础件 */
  function boxG(w, h, d) {
    const k = 'b|' + w.toFixed(3) + '|' + h.toFixed(3) + '|' + d.toFixed(3);
    if (!GC[k]) GC[k] = new THREE.BoxGeometry(w, h, d);
    return GC[k];
  }

  function B(w, h, d, mat, x, y, z, ry) {
    const m = new THREE.Mesh(boxG(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (ry) m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function Cy(rt, rb, h, mat, x, y, z, seg, open) {
    const k = 'c|' + rt.toFixed(3) + '|' + rb.toFixed(3) + '|' + h.toFixed(3) + '|' + (seg || 20) + '|' + (open ? 1 : 0);
    if (!GC[k]) GC[k] = new THREE.CylinderGeometry(rt, rb, h, seg || 20, 1, !!open);
    const m = new THREE.Mesh(GC[k], mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function Sph(r, mat, x, y, z, seg) {
    const k = 's|' + r.toFixed(3) + '|' + (seg || 14);
    if (!GC[k]) GC[k] = new THREE.SphereGeometry(r, seg || 14, Math.max(8, (seg || 14) - 4));
    const m = new THREE.Mesh(GC[k], mat);
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }

  function Pl(w, h, mat, x, y, z, rx, ry, rz) {
    const k = 'p|' + w.toFixed(3) + '|' + h.toFixed(3);
    if (!GC[k]) GC[k] = new THREE.PlaneGeometry(w, h);
    const m = new THREE.Mesh(GC[k], mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.receiveShadow = true;
    return m;
  }

  /** 圆角盒：坐垫 / 台面 / 沙发 */
  function rbox(w, h, d, r, mat, x, y, z, ry) {
    r = Math.min(r, Math.min(w, d) / 2 - 0.001);
    const k = 'r|' + w.toFixed(3) + '|' + h.toFixed(3) + '|' + d.toFixed(3) + '|' + r.toFixed(3);
    if (!GC[k]) {
      const s = new THREE.Shape();
      const hw = w / 2 - r, hd = d / 2 - r;
      s.moveTo(-hw, -d / 2);
      s.lineTo(hw, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd);
      s.lineTo(w / 2, hd); s.quadraticCurveTo(w / 2, d / 2, hw, d / 2);
      s.lineTo(-hw, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd);
      s.lineTo(-w / 2, -hd); s.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: h, bevelEnabled: true, bevelSize: Math.min(0.012, h / 3),
        bevelThickness: 0.008, bevelSegments: 2, curveSegments: 5
      });
      g.rotateX(-Math.PI / 2);
      /* 旋转后体块在 y∈[0,h]，下移半个高度让 y 参数表示「中心」，
         与 B()/Cy() 的约定一致（否则所有圆角件都会浮起来一个自身高度） */
      g.translate(0, -h / 2, 0);
      GC[k] = g;
    }
    const m = new THREE.Mesh(GC[k], mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (ry) m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function Grp() {
    const g = new THREE.Group();
    for (let i = 0; i < arguments.length; i++) if (arguments[i]) g.add(arguments[i]);
    return g;
  }

  /* =====================================================================
     房间壳
     ===================================================================== */

  /** 地面（带踢脚线可选） */
  function floorSlab(w, d, mat, y) {
    const m = Pl(w, d, mat, 0, y == null ? 0 : y, 0, -Math.PI / 2);
    m.receiveShadow = true;
    return m;
  }

  /** 吊顶 */
  function ceilSlab(w, d, h, mat) {
    const m = Pl(w, d, mat, 0, h, 0, Math.PI / 2);
    return m;
  }

  /** 矿棉板格栅吊顶：主副龙骨 + 板缝（比纯色顶更像办公室） */
  function ceilGrid(w, d, h, step) {
    const s = step || 1.2;
    const g = new THREE.Group();
    const mPanel = M('ceilPanel', { color: 0xF2F0EB, r: 0.95 });
    const mBar = M('ceilBar', { color: 0xD9D5CC, r: 0.5, m: 0.35 });
    g.add(ceilSlab(w, d, h - 0.02, mPanel));
    for (let x = -w / 2; x <= w / 2 + 0.01; x += s) {
      g.add(B(0.035, 0.05, d, mBar, x, h - 0.045, 0));
    }
    for (let z = -d / 2; z <= d / 2 + 0.01; z += s) {
      g.add(B(w, 0.05, 0.035, mBar, 0, h - 0.045, z));
    }
    return g;
  }

  /**
   * 墙段（可开洞）
   * @param x1,z1,x2,z2 端点；h 净高
   * @param o.openings [{at:0~1, w:米, bottom:0, top:2.1}]
   */
  function wallRun(x1, z1, x2, z2, h, o) {
    o = o || {};
    const mat = o.mat || M('wallPaint', { color: 0xF3F0E9, r: 0.92 });
    const th = o.th == null ? 0.12 : o.th;
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.001) return new THREE.Group();
    const ry = Math.atan2(x2 - x1, z2 - z1);
    const ux = (x2 - x1) / len, uz = (z2 - z1) / len;

    const cuts = (o.openings || []).map(op => ({
      s0: Math.max(0, op.at * len - op.w / 2),
      s1: Math.min(len, op.at * len + op.w / 2),
      op: op
    })).sort((a, b) => a.s0 - b.s0);

    const parts = [];
    let cur = 0;
    cuts.forEach(c => {
      if (c.s0 > cur + 0.01) parts.push([cur, c.s0, 0, h]);
      const bottom = c.op.bottom || 0;
      const top = c.op.top == null ? 2.1 : c.op.top;
      if (bottom > 0.01) parts.push([c.s0, c.s1, 0, bottom]);      // 窗台
      if (top < h - 0.01) parts.push([c.s0, c.s1, top, h]);        // 过梁
      cur = Math.max(cur, c.s1);
    });
    if (cur < len - 0.01) parts.push([cur, len, 0, h]);

    const g = new THREE.Group();
    parts.forEach(p => {
      const segLen = p[1] - p[0];
      if (segLen <= 0.005) return;
      const y0 = p[2], y1 = p[3];
      const cx = x1 + ux * (p[0] + segLen / 2);
      const cz = z1 + uz * (p[0] + segLen / 2);
      const m = B(th, y1 - y0, segLen, mat, cx, (y0 + y1) / 2, cz, ry);
      g.add(m);
      /* 踢脚线：仅落地段 */
      if (y0 < 0.01 && o.skirt !== false) {
        g.add(B(th + 0.014, 0.09, segLen, M('skirt', { color: 0xE3DDD2, r: 0.8 }),
          cx, 0.045, cz, ry));
      }
    });
    return g;
  }

  /** 玻璃幕墙：竖挺 + 横梁 + 玻璃 + 室外景 */
  function glassRun(x1, z1, x2, z2, h, o) {
    o = o || {};
    const g = new THREE.Group();
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.02) return g;
    const ry = Math.atan2(x2 - x1, z2 - z1);        // 盒体：深度沿墙
    const ryPl = Math.atan2(-(z2 - z1) / len, (x2 - x1) / len);  // 平面：宽度沿墙
    const ux = (x2 - x1) / len, uz = (z2 - z1) / len;
    const ox = uz, oz = -ux;                         // 朝室外（背离房间）
    const y0 = o.bottom || 0.1, y1 = o.top || (h - 0.28);
    const mull = M('mullion', { color: 0x3A4149, r: 0.42, m: 0.55 });

    /* 玻璃 */
    const glass = M('glassPane', {
      color: 0xCFE4EE, r: 0.06, m: 0.1, t: true, o: 0.22, ds: true
    });
    const pane = Pl(len - 0.06, y1 - y0, glass, (x1 + x2) / 2, (y0 + y1) / 2, (z1 + z2) / 2, 0, ryPl);
    pane.renderOrder = 2;
    g.add(pane);

    /* 竖挺 */
    const n = Math.max(2, Math.round(len / 1.35));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const px = x1 + ux * len * t, pz = z1 + uz * len * t;
      g.add(B(0.075, y1 - y0 + 0.1, 0.16, mull, px, (y0 + y1) / 2, pz, ry));
    }
    /* 横梁：窗台 + 顶部（顶部与中横梁在俯视平面图里会横穿房间，标记由俯视隐藏） */
    g.add(B(len, 0.07, 0.16, mull, (x1 + x2) / 2, y0, (z1 + z2) / 2, ry));
    const bHead = B(len, 0.07, 0.16, mull, (x1 + x2) / 2, y1, (z1 + z2) / 2, ry);
    bHead.userData.planHide = true;
    g.add(bHead);
    if (o.mid !== false) {
      const midY = (y0 + y1) / 2;
      const bMid = B(len, 0.05, 0.14, mull, (x1 + x2) / 2, midY, (z1 + z2) / 2, ry);
      bMid.userData.planHide = true;
      g.add(bMid);
    }
    /* 窗外：远景板贴在玻璃外侧，正面朝房间 */
    if (o.view !== false) {
      const off = 0.75;
      const sky = M('skyView', { map: TEX.sky, basic: true, tone: false });
      const back = Pl(Math.max(len * 1.6, 3.2), Math.max((y1 - y0) * 1.55, 2.6), sky,
        (x1 + x2) / 2 + ox * off, (y0 + y1) / 2 + 0.42,
        (z1 + z2) / 2 + oz * off, 0, ryPl);
      g.add(back);
    }
    return g;
  }

  /** 门：门套 + 门扇（可开角度）+ 把手 + 门牌 */
  function doorway(x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const W = o.w || 0.95, H = o.h || 2.1;
    const frame = M('doorFrame', { color: 0x8A7F72, r: 0.55, m: 0.2 });
    const leaf = M('doorLeaf', { color: o.color || 0x6E6255, r: 0.62 });
    g.add(B(0.05, H, 0.14, frame, -W / 2, H / 2, 0));
    g.add(B(0.05, H, 0.14, frame, W / 2, H / 2, 0));
    g.add(B(W + 0.1, 0.05, 0.14, frame, 0, H, 0));
    const d = new THREE.Group();
    d.add(B(W - 0.08, H - 0.06, 0.045, leaf, 0, 0, 0));
    /* 把手（水平横杆 + 两个支脚） */
    const hd = Cy(0.014, 0.014, 0.13, M('steel2', { color: 0xB8BCC2, r: 0.25, m: 0.9 }), W / 2 - 0.18, 0, 0.075, 12);
    hd.rotation.z = Math.PI / 2;
    d.add(hd);
    d.add(Cy(0.01, 0.01, 0.05, M('steel2', { color: 0xB8BCC2, r: 0.25, m: 0.9 }), W / 2 - 0.24, 0, 0.05, 8));
    d.add(Cy(0.01, 0.01, 0.05, M('steel2', { color: 0xB8BCC2, r: 0.25, m: 0.9 }), W / 2 - 0.12, 0, 0.05, 8));
    d.position.set(-W / 2 + 0.04, H / 2, 0);
    d.rotation.y = o.open == null ? -0.62 : o.open;
    const pivot = new THREE.Group();
    pivot.position.set(-W / 2 + 0.04, H / 2, 0);
    d.position.set(0, 0, 0);
    pivot.add(d);
    g.add(pivot);
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 门牌（房间号 / 男女卫） */
  function signPlate(text, x, y, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const bg = o.tint || 0xF7F5F0;
    g.add(B(0.34, 0.14, 0.012, M('signBg' + bg, { color: bg, r: 0.6, m: 0.1 }), 0, 0, 0));
    g.add(B(0.30, 0.10, 0.002, M('signInk' + (o.ink || '#3A352E'), {
      color: 0xffffff, map: textTex(text, o.ink || '#3A352E', bg), basic: true
    }), 0, 0, 0.008));
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    return g;
  }

  const _textTexCache = {};
  function textTex(text, ink, bg) {
    const k = text + '|' + ink + '|' + bg;
    if (_textTexCache[k]) return _textTexCache[k];
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = bg || '#F7F5F0'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = ink || '#3A352E';
    g.font = 'bold 44px "PingFang SC","Microsoft YaHei",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 50);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    _textTexCache[k] = t;
    return t;
  }

  /* =====================================================================
     会议家具
     ===================================================================== */

  /** 人体工学办公椅（网背 + 五爪 + 滚轮 + 扶手） */
  function chair(x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const pad = M('chairPad', { color: o.color || 0x3B444E, r: 0.82, map: TEX.fabric, rep: [1.4, 1.4] });
    const mesh = M('chairMesh', { color: o.mesh || 0x2F373F, r: 0.9 });
    const metal = M('chairMetal', { color: 0x9AA0A6, r: 0.32, m: 0.82 });
    const dark = M('chairDark', { color: 0x22272C, r: 0.5, m: 0.2 });

    g.add(rbox(0.50, 0.075, 0.48, 0.055, pad, 0, 0.46, 0));
    /* 靠背 */
    const back = rbox(0.46, 0.56, 0.07, 0.05, mesh, 0, 0.78, -0.22);
    back.rotation.x = -0.12;
    g.add(back);
    /* 腰托 */
    g.add(rbox(0.30, 0.10, 0.05, 0.03, pad, 0, 0.62, -0.20));
    /* 扶手 */
    g.add(B(0.045, 0.045, 0.26, metal, -0.26, 0.60, -0.02));
    g.add(B(0.045, 0.045, 0.26, metal, 0.26, 0.60, -0.02));
    g.add(rbox(0.075, 0.03, 0.24, 0.014, dark, -0.26, 0.645, -0.02));
    g.add(rbox(0.075, 0.03, 0.24, 0.014, dark, 0.26, 0.645, -0.02));
    /* 气压杆 */
    g.add(Cy(0.032, 0.038, 0.30, metal, 0, 0.28, 0, 12));
    g.add(Cy(0.05, 0.05, 0.04, dark, 0, 0.14, 0, 14));
    /* 五爪 + 轮 */
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      const leg = B(0.055, 0.03, 0.28, dark, Math.sin(a) * 0.14, 0.09, Math.cos(a) * 0.14);
      leg.rotation.y = a;
      g.add(leg);
      g.add(Sph(0.028, dark, Math.sin(a) * 0.27, 0.032, Math.cos(a) * 0.27, 10));
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '办公椅';
    return g;
  }

  /** 高脚凳 */
  function stool(x, z, o) {
    o = o || {};
    const g = new THREE.Group();
    const seat = M('stoolSeat', { color: o.color || 0xE8B84B, r: 0.7 });
    const metal = M('stoolMetal', { color: 0x3A4149, r: 0.34, m: 0.75 });
    g.add(Cy(0.20, 0.20, 0.06, seat, 0, 0.72, 0, 20));
    g.add(Cy(0.028, 0.028, 0.70, metal, 0, 0.36, 0, 12));
    g.add(Cy(0.20, 0.20, 0.03, metal, 0, 0.03, 0, 18));
    const ring = M('stoolRing', { color: 0x8A9099, r: 0.35, m: 0.8 });
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 20), ring);
    t.rotation.x = Math.PI / 2;
    t.position.y = 0.26;
    g.add(t);
    g.position.set(x, 0, z);
    return g;
  }

  /** 长条会议桌：台面 + 双板腿 + 线盒 */
  function tableLong(w, d, x, z, o) {
    o = o || {};
    const g = new THREE.Group();
    const topM = M('tableTop', { color: 0x9C6C42, r: 0.38, m: 0.05, map: TEX.wood, rep: [w / 2, d / 2] });
    const legM = M('tableLeg', { color: 0x55595E, r: 0.42, m: 0.55 });
    const H = o.h || 0.75;
    g.add(rbox(w, 0.055, d, 0.028, topM, 0, H, 0));
    /* 台面下沿收边 */
    g.add(B(w - 0.06, 0.03, d - 0.06, M('tableEdge', { color: 0x7A5232, r: 0.5 }), 0, H - 0.02, 0));
    /* 板腿 */
    g.add(B(0.06, H - 0.06, d * 0.72, legM, -w / 2 + 0.42, (H - 0.06) / 2, 0));
    g.add(B(0.06, H - 0.06, d * 0.72, legM, w / 2 - 0.42, (H - 0.06) / 2, 0));
    /* 横撑 */
    g.add(B(w - 0.9, 0.05, 0.06, legM, 0, 0.22, 0));
    /* 走线盒 */
    if (w > 2) {
      g.add(B(0.30, 0.012, 0.14, M('grommet', { color: 0x2E3238, r: 0.4 }), 0, H + 0.032, 0));
    }
    g.position.set(x, 0, z);
    if (o.ry) g.rotation.y = o.ry;
    return g;
  }

  /** 圆桌 */
  function tableRound(r, x, z, o) {
    o = o || {};
    const g = new THREE.Group();
    const topM = M('roundTop', { color: 0x9C6C42, r: 0.38, map: TEX.wood, rep: [r, r] });
    const H = o.h || 0.75;
    g.add(Cy(r, r, 0.055, topM, 0, H, 0, 36));
    g.add(Cy(0.09, 0.13, H - 0.06, M('tableLeg', { color: 0x55595E, r: 0.42, m: 0.55 }), 0, (H - 0.06) / 2, 0, 16));
    g.add(Cy(0.36, 0.40, 0.035, M('tableLeg', { color: 0x55595E, r: 0.42, m: 0.55 }), 0, 0.02, 0, 24));
    g.position.set(x, 0, z);
    return g;
  }

  /** U 型会议桌：三条边拼出来，中间留空 */
  function tableU(w, d, x, z, o) {
    o = o || {};
    const g = new THREE.Group();
    const legM = M('tableLeg', { color: 0x55595E, r: 0.42, m: 0.55 });
    const topM = M('tableTop', { color: 0x9C6C42, r: 0.38, m: 0.05, map: TEX.wood, rep: [w / 2, d / 2] });
    const H = 0.75, th = 0.9;
    /* 后横（主位） */
    g.add(rbox(w, 0.055, th, 0.028, topM, 0, H, -d / 2 + th / 2));
    /* 两侧 */
    g.add(rbox(th, 0.055, d - th, 0.028, topM, -w / 2 + th / 2, H, th / 2 - 0.02));
    g.add(rbox(th, 0.055, d - th, 0.028, topM, w / 2 - th / 2, H, th / 2 - 0.02));
    /* 腿 */
    [[-w / 2 + 0.3, -d / 2 + 0.25], [w / 2 - 0.3, -d / 2 + 0.25],
    [-w / 2 + 0.3, d / 2 - 0.6], [w / 2 - 0.3, d / 2 - 0.6],
    [-w / 2 + th / 2, 0.2], [w / 2 - th / 2, 0.2]].forEach(p => {
      g.add(B(0.07, H - 0.05, 0.07, legM, p[0], (H - 0.05) / 2, p[1]));
    });
    g.position.set(x, 0, z);
    return g;
  }

  /** 讲台 */
  function podium(x, z, ry) {
    const g = new THREE.Group();
    const body = M('podiumBody', { color: 0x6B5747, r: 0.62, map: TEX.wood, rep: [1, 1] });
    g.add(B(0.72, 1.10, 0.46, body, 0, 0.55, 0));
    const top = B(0.78, 0.05, 0.50, M('podiumTop', { color: 0x8A6B4E, r: 0.4 }), 0, 1.12, 0);
    top.rotation.x = -0.14;
    g.add(top);
    /* 台面小屏 */
    g.add(B(0.26, 0.16, 0.012, M('podiumScreen', { color: 0x1A1D21, r: 0.22, m: 0.4, em: 0x2B3A4A, ei: 0.9 }), 0, 1.24, -0.10));
    /* 鹅颈麦 */
    const micM = M('micArm', { color: 0x2A2E33, r: 0.4, m: 0.6 });
    const arm = Cy(0.012, 0.012, 0.36, micM, 0.22, 1.32, 0.02, 8);
    arm.rotation.z = 0.22;
    g.add(arm);
    g.add(Sph(0.026, M('micHead', { color: 0x15181B, r: 0.6 }), 0.30, 1.49, 0.02, 10));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 边柜 / 茶水柜 */
  function cabinet(w, x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const body = M('cabinetBody', { color: o.color || 0xEDE9E0, r: 0.6 });
    const line = M('cabinetLine', { color: 0xC9C2B4, r: 0.6 });
    const H = 0.78, D = 0.42;
    g.add(B(w, H, D, body, 0, H / 2, 0));
    g.add(B(w + 0.03, 0.04, D + 0.03, M('cabinetTop', { color: 0x8A8073, r: 0.42 }), 0, H + 0.02, 0));
    const n = Math.max(1, Math.round(w / 0.6));
    for (let i = 1; i < n; i++) g.add(B(0.008, H - 0.08, 0.008, line, -w / 2 + w * i / n, H / 2, D / 2));
    /* 把手 */
    for (let i = 0; i < n; i++) {
      g.add(B(0.02, 0.10, 0.02, M('handle', { color: 0x9AA0A6, r: 0.3, m: 0.85 }),
        -w / 2 + w * (i + 0.5) / n, H * 0.62, D / 2 + 0.012));
    }
    /* 台面物件 */
    for (let i = 0; i < 4; i++) {
      g.add(Cy(0.035, 0.028, 0.09, M('cup', { color: 0xFFFFFF, r: 0.35 }), -w / 2 + 0.22 + i * 0.10, H + 0.085, 0.02, 12));
    }
    g.add(Cy(0.05, 0.05, 0.20, M('kettle', { color: 0x4A5158, r: 0.35, m: 0.5 }), w / 2 - 0.24, H + 0.14, -0.02, 14));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /* ------------------------------------------------------------ 多媒体 */

  /** 商用电视 / 触控一体机（含壁挂与待机灯） */
  function screenTV(w, x, y, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const h = w * 9 / 16;
    g.add(B(w + 0.05, h + 0.05, 0.06, M('tvBezel', { color: 0x22262B, r: 0.42, m: 0.35 }), 0, 0, 0));
    const panel = B(w - 0.03, h - 0.03, 0.01, M('tvPanel', {
      color: 0xffffff, map: o.blank ? null : TEX.slide, basic: true, tone: false
    }), 0, 0, 0.036);
    g.add(panel);
    /* 待机灯 */
    g.add(B(0.03, 0.008, 0.008, M('tvLed', { color: 0x2ECC71, em: 0x2ECC71, ei: 1.6, r: 0.4 }), w / 2 - 0.06, -h / 2 - 0.012, 0.034));
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '显示设备';
    return g;
  }

  /** 电动投影幕（含卷筒与外罩）；o.up = 收起状态，只留一小段幕布 */
  function screenDrop(w, x, y, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const h = o.up ? 0.20 : w * 0.5625;
    g.add(B(w + 0.12, 0.13, 0.13, M('screenCase', { color: 0xE6E2D9, r: 0.5 }), 0, h / 2 + 0.07, 0));
    const cloth = Pl(w, h, M('screenCloth', { color: 0xF7F7F4, r: 0.96, ds: true }), 0, 0, 0.01);
    g.add(cloth);
    g.add(B(w, 0.02, 0.02, M('screenBar', { color: 0xCFC9BE, r: 0.5 }), 0, -h / 2, 0.01));
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = o.up ? '投影幕（收起）' : '投影幕';
    return g;
  }

  /** 吊装投影机 */
  function projectorUnit(x, y, z) {
    const g = new THREE.Group();
    g.add(Cy(0.02, 0.02, 0.34, M('projPole', { color: 0x6A6F75, r: 0.4, m: 0.6 }), 0, 0.17, 0, 8));
    g.add(B(0.36, 0.12, 0.30, M('projBody', { color: 0xF2F0EC, r: 0.55 }), 0, 0, 0));
    g.add(Cy(0.055, 0.06, 0.06, M('projLens', { color: 0x1A1D21, r: 0.2, m: 0.5 }), 0.12, 0, 0.16, 16));
    g.add(B(0.03, 0.02, 0.01, M('tvLed', { color: 0x2ECC71, em: 0x2ECC71, ei: 1.4, r: 0.4 }), -0.16, 0.03, 0.155));
    g.position.set(x, y, z);
    return g;
  }

  /** 白板（含笔槽与马克笔） */
  function whiteboard(w, x, y, z, ry) {
    const g = new THREE.Group();
    const h = w * 0.68;
    g.add(B(w, h, 0.045, M('wbFrame', { color: 0xD8D4CB, r: 0.45, m: 0.2 }), 0, 0, 0));
    g.add(B(w - 0.05, h - 0.05, 0.006, M('wbFace', { color: 0xffffff, map: TEX.board, r: 0.26, em: 0x1A1712, ei: 0.05 }), 0, 0, 0.026));
    g.add(B(w + 0.06, 0.035, 0.10, M('wbTray', { color: 0xC9C4BA, r: 0.5 }), 0, -h / 2 - 0.02, 0.04));
    for (let i = 0; i < 3; i++) {
      const pen = Cy(0.008, 0.008, 0.12, M('pen' + i, { color: [0x2E5C8A, 0xC0392B, 0x2E7D4F][i], r: 0.5 }), -w / 2 + 0.25 + i * 0.16, -h / 2, 0.09, 8);
      pen.rotation.z = Math.PI / 2;
      g.add(pen);
    }
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '白板';
    return g;
  }

  /** 视频会议条（条形音箱 + 摄像头 + 状态灯） */
  function videoBar(w, x, y, z, ry) {
    const g = new THREE.Group();
    g.add(rbox(w, 0.11, 0.09, 0.04, M('vbBody', { color: 0x2C3238, r: 0.55, m: 0.3 }), 0, 0, 0));
    /* 摄像头凸起 */
    g.add(B(w * 0.22, 0.05, 0.05, M('vbCam', { color: 0x1B2026, r: 0.4 }), 0, 0.075, 0));
    g.add(Cy(0.022, 0.022, 0.03, M('projLens', { color: 0x0E1114, r: 0.12, m: 0.4 }), 0, 0.075, 0.035, 14));
    g.add(Cy(0.008, 0.008, 0.006, M('tvLed', { color: 0x2ECC71, em: 0x2ECC71, ei: 1.8, r: 0.4 }), w * 0.22, 0.005, 0.05, 8));
    /* 网罩 */
    for (let i = -3; i <= 3; i++) {
      if (Math.abs(i) < 1) continue;
      g.add(B(w * 0.09, 0.045, 0.006, M('vbGrill', { color: 0x3A4249, r: 0.9 }), i * w * 0.11, -0.01, 0.05));
    }
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '视频会议';
    return g;
  }

  /** 吸顶麦阵 */
  function ceilingMic(x, z, y) {
    const g = new THREE.Group();
    g.add(Cy(0.16, 0.16, 0.045, M('micDisc', { color: 0xF0EEE9, r: 0.62 }), 0, 0, 0, 24));
    g.add(Cy(0.13, 0.13, 0.008, M('micGrill', { color: 0xD6D2C8, r: 0.9 }), 0, -0.026, 0, 24));
    for (let i = 0; i < 3; i++) {
      g.add(Cy(0.008, 0.008, 0.006, M('tvLed', { color: 0x3AA0FF, em: 0x3AA0FF, ei: 1.4 }), Math.cos(i * 2.1) * 0.07, -0.03, Math.sin(i * 2.1) * 0.07, 8));
    }
    g.position.set(x, y, z);
    return g;
  }

  /** 吸顶音箱 */
  function speakerCeil(x, z, y) {
    const g = new THREE.Group();
    g.add(Cy(0.11, 0.11, 0.06, M('spkBody', { color: 0xF4F2ED, r: 0.7 }), 0, 0, 0, 18));
    g.add(Cy(0.085, 0.085, 0.008, M('spkGrill', { color: 0xCFCBC1, r: 0.95 }), 0, -0.034, 0, 18));
    g.position.set(x, y, z);
    return g;
  }

  /** 600×600 LED 面板灯 */
  function lightPanel(x, z, y, o) {
    o = o || {};
    const w = o.w || 0.6, d = o.d || 0.6;
    const g = new THREE.Group();
    g.add(B(w + 0.05, 0.035, d + 0.05, M('ledFrame', { color: 0xE7E4DD, r: 0.6 }), 0, 0.02, 0));
    const lit = M('ledLit', { color: 0xffffff, em: 0xFFF6E2, ei: o.ei == null ? 2.4 : o.ei, r: 0.4 });
    g.add(B(w, 0.012, d, lit, 0, 0, 0));
    g.position.set(x, y, z);
    return g;
  }

  /** 空调风口 */
  function acVent(x, z, y, w) {
    const g = new THREE.Group();
    const ww = w || 0.9;
    /* 风口朝下，靠模拟的环境反弹光提亮，否则吊顶下永远是黑块 */
    g.add(B(ww, 0.05, 0.20, M('acFrame', { color: 0xEDEAE3, r: 0.6, em: 0xB8B2A6, ei: 0.34 }), 0, 0, 0));
    for (let i = 0; i < 5; i++) {
      g.add(B(ww - 0.06, 0.012, 0.022, M('acBlade', { color: 0xC9C5BC, r: 0.6 }), 0, -0.02, -0.07 + i * 0.035));
    }
    g.position.set(x, y, z);
    return g;
  }

  /** 卷帘（半透光） */
  function curtain(w, x, y, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const h = o.h || 1.7;
    g.add(B(w + 0.08, 0.07, 0.07, M('curtainCase', { color: 0xEDEAE3, r: 0.5 }), 0, h / 2, 0));
    g.add(Pl(w, h, M('curtainCloth', {
      color: o.color || 0xF2EEE4, r: 0.92, ds: true, t: true, o: o.op == null ? 0.92 : o.op
    }), 0, 0, 0));
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /* ------------------------------------------------------------ 软装 */
  function plantBig(x, z, o) {
    o = o || {};
    const g = new THREE.Group();
    const h = o.h || 1.5;
    g.add(Cy(0.20, 0.16, 0.32, M('potA', { color: 0xE4DED2, r: 0.7 }), 0, 0.16, 0, 18));
    g.add(Cy(0.21, 0.21, 0.03, M('potRim', { color: 0xD2CBBC, r: 0.7 }), 0, 0.32, 0, 18));
    const soil = M('soil', { color: 0x3A2E22, r: 1 });
    g.add(Cy(0.185, 0.185, 0.02, soil, 0, 0.325, 0, 16));
    const leaf = M('leafA', { color: 0x3F7A46, r: 0.85, ds: true });
    const leaf2 = M('leafB', { color: 0x4E8F52, r: 0.85, ds: true });
    const trunk = M('trunk', { color: 0x6B5236, r: 0.9 });
    const R = rnd(x * 31 + z * 17 + 5);
    for (let i = 0; i < 5; i++) {
      const a = R() * 6.28;
      const st = Cy(0.016, 0.024, h * (0.5 + R() * 0.4), trunk,
        Math.sin(a) * 0.05, 0.3 + h * (0.25 + R() * 0.2), Math.cos(a) * 0.05, 6);
      st.rotation.z = (R() - 0.5) * 0.22;
      g.add(st);
    }
    /* 叶片：小尖叶按俯角分层撒在冠层上，比几张大片更容易读成绿植 */
    const lg = leafGeo();
    const tiers = [[0.42, 0.30], [0.58, 0.34], [0.78, 0.30], [0.94, 0.22]];
    tiers.forEach(function (t, ti) {
      const n = 7 + ti * 2;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283 + R() * 0.7;
        const el = (0.34 + R() * 0.62) * (1 - ti * 0.13);   // 仰角
        const sc = (0.8 + R() * 0.5) * (1 - ti * 0.12);
        const lf = new THREE.Mesh(lg, (i + ti) % 2 ? leaf : leaf2);
        lf.position.set(Math.sin(a) * t[1] * 0.5, 0.30 + h * t[0], Math.cos(a) * t[1] * 0.5);
        lf.rotation.order = 'YXZ';
        lf.rotation.set(Math.PI / 2 - el, a, (R() - 0.5) * 0.5);
        lf.scale.set(sc, sc, sc);
        lf.castShadow = true;
        g.add(lf);
      }
    });
    g.position.set(x, 0, z);
    g.userData.hotspot = '绿植';
    return g;
  }

  /** 叶片几何：尖椭圆，+Y 为叶尖，缓存复用 */
  function leafGeo() {
    if (!GC['leaf']) {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.bezierCurveTo(0.062, 0.055, 0.052, 0.17, 0, 0.25);
      s.bezierCurveTo(-0.052, 0.17, -0.062, 0.055, 0, 0);
      const g = new THREE.ShapeGeometry(s, 8);
      g.translate(0, 0.02, 0);
      g.userData._shared = true;
      GC['leaf'] = g;
    }
    return GC['leaf'];
  }

  function plantSmall(x, y, z) {
    const g = new THREE.Group();
    g.add(Cy(0.075, 0.06, 0.11, M('potB', { color: 0xE8E2D6, r: 0.7 }), 0, 0.055, 0, 14));
    const lf = M('leafC', { color: 0x4E8F52, r: 0.86, ds: true });
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      g.add(Pl(0.07, 0.16, lf, Math.sin(a) * 0.03, 0.16 + (i % 3) * 0.03, Math.cos(a) * 0.03, -0.7 + (i % 3) * 0.3, a, 0));
    }
    g.position.set(x, y || 0, z);
    return g;
  }

  function rug(w, d, x, z, color, o) {
    o = o || {};
    const m = M('rug' + color, { color: color, r: 0.98, map: TEX.fabric, rep: [w / 1.5, d / 1.5] });
    const r = Pl(w, d, m, x, 0.006, z, -Math.PI / 2);
    r.receiveShadow = true;
    return r;
  }

  function trashBin(x, z) {
    const g = new THREE.Group();
    g.add(Cy(0.14, 0.12, 0.34, M('binBody', { color: 0xD8D3C9, r: 0.6, m: 0.3 }), 0, 0.17, 0, 18));
    g.add(Cy(0.145, 0.145, 0.025, M('binRim', { color: 0x8A8377, r: 0.4, m: 0.6 }), 0, 0.34, 0, 18));
    g.position.set(x, 0, z);
    return g;
  }

  /* =====================================================================
     卫浴
     ===================================================================== */

  /** 蹲便器陶瓷基座：圆角矩形外形，中间一个椭圆通孔 */
  function panBaseGeo(w, d, h, rx, rz) {
    const k = 'pan|' + w.toFixed(2) + '|' + d.toFixed(2) + '|' + h.toFixed(3) + '|' + rx.toFixed(3) + '|' + rz.toFixed(3);
    if (GC[k]) return GC[k];
    const s = new THREE.Shape();
    const hw = w / 2, hd = d / 2, r = 0.06;
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r); s.quadraticCurveTo(hw, hd, hw - r, hd);
    s.lineTo(-hw + r, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - r);
    s.lineTo(-hw, -hd + r); s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, rx, rz, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: h, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004,
      bevelSegments: 1, curveSegments: 12
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -h / 2, 0);          // y 参数表示中心
    g.userData._shared = true;
    GC[k] = g;
    return g;
  }

  /**
   * 蹲便器（女卫常见做法：陶瓷蹲盆下沉安装 + 两侧防滑踏台 + 后置冲水）
   * 本地 +Z 为使用者正面（脚站的方向），出水口在 -Z 侧。
   */
  function squatPan(x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const H = 0.15;                       // 陶瓷基座高度：盆体必须整体在楼面以上，否则会被地面挡住
    const cer = M('ceramic', { color: 0xFBFBF8, r: 0.16, m: 0.04 });
    const cerIn = M('ceramicIn', { color: 0xC6C6BE, r: 0.44, ds: true });
    const water = M('bowlWater', { color: 0xBFD2D0, r: 0.08, m: 0.1 });
    const grid = M('floorGrate', { color: 0xA9AEB2, r: 0.4, m: 0.7 });

    /* 陶瓷基座：圆角台，中间开椭圆孔 */
    const base = new THREE.Mesh(panBaseGeo(0.66, 0.98, H, 0.295, 0.185), cer);
    base.position.set(0, H / 2, 0.02);
    base.castShadow = true; base.receiveShadow = true;
    g.add(base);

    /* 蹲盆内腔：上大下小的椭圆筒（开口朝上，顶端略高于台面） */
    const bowl = Cy(0.20, 0.115, 0.15, cerIn, 0, H - 0.07, -0.02, 26, true);
    bowl.scale.x = 1.55;
    g.add(bowl);
    /* 盆底存水 */
    const bot = Cy(0.113, 0.113, 0.014, water, 0, 0.014, -0.02, 24);
    bot.scale.x = 1.55;
    g.add(bot);

    /* 盆口：椭圆环 */
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.021, 8, 30), cer);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, H + 0.008, -0.02);
    rim.scale.set(1.55, 1, 1.15);
    g.add(rim);
    /* 盆口外沿：加宽唇边，和台面过渡 */
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.026, 8, 30), cer);
    lip.rotation.x = Math.PI / 2;
    lip.position.set(0, H - 0.008, -0.02);
    lip.scale.set(1.5, 1, 1.18);
    g.add(lip);

    /* 前挡（防溅） */
    g.add(rbox(0.44, 0.075, 0.07, 0.03, cer, 0, H + 0.006, 0.40));
    /* 后部出水口罩 */
    g.add(rbox(0.30, 0.11, 0.10, 0.03, cer, 0, H + 0.006, -0.44));
    g.add(B(0.16, 0.018, 0.02, grid, 0, H + 0.006, -0.386));

    /* 两侧防滑踏台（带防滑纹） */
    [-1, 1].forEach(function (s) {
      g.add(rbox(0.17, 0.028, 0.56, 0.02,
        M('treadPad', { color: 0xE7E6E1, r: 0.85, map: TEX.tile, rep: [1, 2] }), s * 0.235, H + 0.014, 0.06));
      for (let i = 0; i < 5; i++) {
        g.add(B(0.11, 0.008, 0.014, M('treadLine', { color: 0xD3D2CC, r: 0.8 }), s * 0.235, H + 0.030, -0.16 + i * 0.11));
      }
    });

    /* 明装冲水阀：立管 + 卧式阀体 + 感应窗 */
    const chrome = M('chrome2', { color: 0xC9CDD2, r: 0.2, m: 0.92 });
    g.add(Cy(0.021, 0.021, 0.72, chrome, 0, 0.36, -0.58, 12));
    const body = Cy(0.048, 0.048, 0.20, chrome, 0, 0.70, -0.56, 16);
    body.rotation.z = Math.PI / 2;
    g.add(body);
    g.add(B(0.10, 0.030, 0.006, M('sensorFace', { color: 0x24292E, r: 0.3 }), 0, 0.70, -0.505));
    g.add(B(0.012, 0.012, 0.004, M('sensorLed', {
      color: 0x2ECC71, em: 0x2ECC71, ei: 1.2, r: 0.4
    }), 0.062, 0.70, -0.505));
    /* 阀体到盆的出水弯管 */
    const bend = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 6, 16, Math.PI * 0.55), chrome);
    bend.rotation.y = Math.PI / 2;
    bend.position.set(0, 0.66, -0.50);
    g.add(bend);

    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '蹲便器';
    return g;
  }

  /**
   * 卫生间隔间：两侧板 + 后板 + 门（带门锁与有人/无人指示）
   * 本地 +Z 朝过道（门在这一侧）。
   */
  function wcCubicle(w, d, x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const h = o.h || 2.05;
    const panel = M('cubiclePanel', { color: o.color || 0xC9C1B3, r: 0.5, m: 0.12 });
    const edge = M('cubicleEdge', { color: 0x9AA09D, r: 0.4, m: 0.5 });
    const th = 0.035;

    /* 后板 */
    g.add(B(w, h, th, panel, 0, h / 2, -d / 2));
    /* 两侧板 */
    g.add(B(th, h, d, panel, -w / 2, h / 2, 0));
    g.add(B(th, h, d, panel, w / 2, h / 2, 0));
    /* 门框上沿 + 立柱 */
    g.add(B(w, 0.05, 0.09, edge, 0, h - 0.02, d / 2 - 0.03));
    g.add(B(0.06, h - 0.05, 0.07, edge, -w / 2 + 0.03, (h - 0.05) / 2, d / 2 - 0.02));
    /* 门扇：四周留缝、底下留 12cm 通风缝，不然整排像一堵墙 */
    const doorMat = M('cubicleDoor', { color: o.color2 || 0xD9D2C5, r: 0.52, m: 0.1 });
    const leafW = w - 0.14, leafH = h - 0.34;
    const hinge = new THREE.Group();
    hinge.position.set(-leafW / 2, 0, d / 2 - 0.02);
    const leaf = B(leafW, leafH, th, doorMat, leafW / 2, 0.12 + leafH / 2, 0);
    hinge.add(leaf);
    /* 门锁：锁体 + 旋钮 + 有人/无人指示 */
    hinge.add(B(0.05, 0.09, 0.022, M('lockBody', { color: 0x8E948F, r: 0.35, m: 0.6 }), leafW - 0.075, 1.05, 0.028));
    const knob = Cy(0.017, 0.017, 0.02, M('chrome2', { color: 0xC9CDD2, r: 0.2, m: 0.92 }), leafW - 0.075, 1.05, 0.046, 12);
    knob.rotation.x = Math.PI / 2;
    hinge.add(knob);
    hinge.add(B(0.02, 0.026, 0.008, M('lockDot', {
      color: o.busy ? 0xE4583F : 0x2ECC71, em: o.busy ? 0xE4583F : 0x2ECC71, ei: 1.5
    }), leafW - 0.075, 1.12, 0.036));
    /* 门轴：朝过道外开（负角度，否则门扇会扫进隔间挡住视线） */
    hinge.rotation.y = -(o.open == null ? 0.45 : o.open);
    g.add(hinge);

    /* 内部：置物架 + 挂钩 + 卷纸架 */
    g.add(B(0.42, 0.025, 0.14, edge, 0, 1.06, -d / 2 + 0.10));
    g.add(Cy(0.008, 0.008, 0.08, M('chrome2', { color: 0xC9CDD2, r: 0.2, m: 0.92 }), -w / 2 + 0.14, 1.36, -d / 2 + 0.06, 8));
    g.add(B(0.10, 0.10, 0.012, edge, w / 2 - 0.16, 0.92, -d / 2 + 0.02));

    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '隔间';
    return g;
  }

  /** 小便池（壁挂 + 感应冲水 + 隔板） */
  function urinal(x, z, ry) {
    const g = new THREE.Group();
    const cer = M('ceramic', { color: 0xFBFBF8, r: 0.16 });
    const cerIn = M('urinalIn', { color: 0xC8C8C0, r: 0.42, ds: true });
    const chrome = M('chrome2', { color: 0xC9CDD2, r: 0.2, m: 0.92 });

    /* 碗体：开口朝上的椭圆筒（封口的话会变成一根白柱子） */
    const body = Cy(0.205, 0.15, 0.54, cer, 0, 0.82, 0, 20, true);
    body.scale.z = 0.62;
    g.add(body);
    g.add(B(0.42, 0.54, 0.05, cer, 0, 0.82, -0.10));      // 贴墙背板
    /* 前缘翻边 */
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.196, 0.020, 6, 22), cer);
    lip.rotation.x = Math.PI / 2;
    lip.position.set(0, 1.085, 0);
    lip.scale.set(1, 0.62, 1);
    g.add(lip);
    /* 内腔 + 排污口 */
    const inner = Cy(0.166, 0.105, 0.42, cerIn, 0, 0.86, 0, 18, true);
    inner.scale.z = 0.55;
    g.add(inner);
    g.add(Cy(0.048, 0.048, 0.03, M('floorGrate', { color: 0xA9AEB2, r: 0.4, m: 0.7 }), 0, 0.665, 0, 10));
    /* 顶部冲水：立管 + 横喷管 + 感应窗 */
    g.add(Cy(0.018, 0.018, 0.30, chrome, 0, 1.20, -0.13, 10));
    const spout = Cy(0.016, 0.016, 0.18, chrome, 0, 1.33, -0.05, 10);
    spout.rotation.x = Math.PI / 2;
    g.add(spout);
    g.add(B(0.10, 0.05, 0.01, M('sensorFace', { color: 0x24292E, r: 0.3 }), 0, 1.14, 0.115));
    /* 除臭块 */
    g.add(B(0.055, 0.022, 0.045, M('mint', { color: 0x4CAF7D, r: 0.6 }), 0, 0.70, 0.02));
    /* 排污管罩 */
    g.add(Cy(0.055, 0.055, 0.28, cer, 0, 0.42, -0.09, 12));

    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '小便池';
    return g;
  }

  /** 洗手台：台面 + 台下盆 + 龙头 + 皂液 + 纸巾 + 镜子 */
  function washCounter(w, x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const D = 0.52, H = 0.84;
    const stoneM = M('counterTop', { color: 0xDCD8D1, r: 0.32, map: TEX.stone, rep: [w / 1.2, 1] });
    const bodyM = M('counterBody', { color: 0xEDEAE3, r: 0.58 });

    g.add(B(w, H - 0.06, D - 0.04, bodyM, 0, (H - 0.06) / 2, -0.02));
    g.add(B(w, 0.06, D, stoneM, 0, H, 0));
    /* 前挡水 */
    g.add(B(w, 0.05, 0.03, stoneM, 0, H + 0.045, D / 2 - 0.015));

    const n = o.basins || 2;
    const chrome = M('chrome2', { color: 0xC9CDD2, r: 0.18, m: 0.94 });
    for (let i = 0; i < n; i++) {
      const bx = -w / 2 + w * (i + 0.5) / n;
      /* 台下盆：倒置的浅圆柱 */
      g.add(Cy(0.19, 0.15, 0.14, M('basin', { color: 0xFFFFFF, r: 0.14 }), bx, H - 0.06, 0.02, 20, true));
      g.add(Cy(0.15, 0.15, 0.01, M('basinBottom', { color: 0xF4F4F0, r: 0.16 }), bx, H - 0.125, 0.02, 18));
      /* 龙头 */
      g.add(Cy(0.022, 0.026, 0.16, chrome, bx, H + 0.09, -0.16, 12));
      const spout = Cy(0.014, 0.014, 0.14, chrome, bx, H + 0.17, -0.10, 10);
      spout.rotation.x = Math.PI / 2;
      g.add(spout);
      /* 感应窗 */
      g.add(B(0.035, 0.02, 0.008, M('sensorFace', { color: 0x1E2429, r: 0.35, em: 0x2ECC71, ei: 0.35 }), bx, H + 0.12, -0.145));
    }
    /* 皂液器 + 纸巾盒 + 垃圾桶 */
    g.add(Cy(0.032, 0.032, 0.13, chrome, w / 2 - 0.30, H + 0.10, -0.14, 10));
    g.add(B(0.26, 0.10, 0.11, M('towelBox', { color: 0xF2F0EB, r: 0.5 }), w / 2 - 0.62, H + 0.07, -0.14));
    /* 镜子（大面） */
    if (o.mirror !== false) {
      const mw = w - 0.1, mh = 1.05;
      g.add(B(mw, mh, 0.03, M('mirrorFrame', { color: 0xD9D5CC, r: 0.4, m: 0.3 }), 0, H + 0.62, -D / 2 - 0.02));
      g.add(Pl(mw - 0.04, mh - 0.04, M('mirrorGlass', {
        color: 0xBFD3D8, r: 0.03, m: 0.95, map: null, em: 0xEDF4F6, ei: 0.22
      }), 0, H + 0.62, -D / 2 + 0.0, 0, 0, 0));
      /* 镜前灯带 */
      g.add(B(mw, 0.035, 0.05, M('ledLit', { color: 0xffffff, em: 0xFFF6E2, ei: 1.8, r: 0.4 }), 0, H + 1.16, -D / 2 + 0.02));
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '洗手台';
    return g;
  }

  function handDryer(x, y, z, ry) {
    const g = new THREE.Group();
    g.add(rbox(0.24, 0.32, 0.16, 0.03, M('hdBody', { color: 0xE9E7E0, r: 0.35, m: 0.2 }), 0, 0, 0));
    g.add(B(0.16, 0.05, 0.03, M('hdNozzle', { color: 0xB8BCBF, r: 0.3, m: 0.7 }), 0, -0.16, 0.07));
    g.add(B(0.05, 0.02, 0.008, M('tvLed', { color: 0x2ECC71, em: 0x2ECC71, ei: 1.3, r: 0.4 }), 0.07, 0.11, 0.075));
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 无障碍扶手 */
  function grabBar(len, x, y, z, ry, vert) {
    const g = new THREE.Group();
    const m = M('grabBar', { color: 0xE9B949, r: 0.32, m: 0.5 });
    const bar = Cy(0.018, 0.018, len, m, 0, 0, 0, 10);
    if (!vert) bar.rotation.z = Math.PI / 2;
    g.add(bar);
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 坐便器（无障碍位用） */
  function toiletSeat(x, z, ry) {
    const g = new THREE.Group();
    const cer = M('ceramic', { color: 0xFBFBF8, r: 0.16 });
    /* 底座 */
    g.add(rbox(0.36, 0.34, 0.52, 0.08, cer, 0, 0.17, -0.02));
    g.add(Cy(0.19, 0.17, 0.10, cer, 0, 0.38, 0.02, 22));
    /* 座圈 */
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.026, 8, 26), M('seatRing', { color: 0xF4F4F0, r: 0.2 }));
    ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.435, 0.02);
    g.add(ring);
    /* 水箱 */
    g.add(rbox(0.40, 0.36, 0.16, 0.03, cer, 0, 0.60, -0.26));
    g.add(B(0.10, 0.02, 0.06, M('chrome2', { color: 0xC9CDD2, r: 0.2, m: 0.9 }), -0.12, 0.79, -0.26));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /* =====================================================================
     休闲区
     ===================================================================== */

  /** 沙发（seats 决定宽度） */
  function sofa(seats, x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const sw = 0.72;
    const w = seats * sw + 0.24;
    const d = 0.86;
    const fab = M('sofaFab', { color: o.color || 0x5C6B72, r: 0.95, map: TEX.fabric, rep: [2, 2] });
    const cush = M('sofaCush', { color: o.cush || 0x6B7A81, r: 0.95, map: TEX.fabric, rep: [1.4, 1.4] });
    const legM = M('sofaLeg', { color: 0x8A6B4E, r: 0.6 });

    g.add(rbox(w, 0.30, d, 0.06, fab, 0, 0.28, 0));
    /* 靠背 */
    g.add(rbox(w, 0.52, 0.20, 0.06, fab, 0, 0.58, -d / 2 + 0.10));
    /* 扶手 */
    g.add(rbox(0.18, 0.30, d - 0.06, 0.07, fab, -w / 2 + 0.09, 0.52, 0));
    g.add(rbox(0.18, 0.30, d - 0.06, 0.07, fab, w / 2 - 0.09, 0.52, 0));
    /* 坐垫 */
    for (let i = 0; i < seats; i++) {
      g.add(rbox(sw - 0.06, 0.12, d - 0.30, 0.05, cush, -w / 2 + 0.21 + sw * (i + 0.5) - 0.06, 0.47, 0.04));
    }
    /* 靠垫 */
    for (let i = 0; i < seats; i++) {
      const p = rbox(0.34, 0.30, 0.13, 0.06, M('pillow' + (i % 2), { color: i % 2 ? 0xE8B84B : 0xE9E4D8, r: 0.98 }), 0, 0, 0);
      p.position.set(-w / 2 + 0.21 + sw * (i + 0.5) - 0.06, 0.60, -d / 2 + 0.24);
      p.rotation.x = -0.18;
      g.add(p);
    }
    /* 木脚 */
    [-1, 1].forEach(function (sx) {
      [-1, 1].forEach(function (sz) {
        g.add(Cy(0.03, 0.025, 0.14, legM, sx * (w / 2 - 0.16), 0.07, sz * (d / 2 - 0.16), 8));
      });
    });
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '沙发';
    return g;
  }

  /** 单人扶手椅 */
  function armchair(x, z, ry, o) {
    return sofa(1, x, z, ry, o);
  }

  /** 茶几 */
  function coffeeTable(w, d, x, z, ry) {
    const g = new THREE.Group();
    const top = M('ctTop', { color: 0x8F6A48, r: 0.4, map: TEX.wood, rep: [w, d] });
    g.add(rbox(w, 0.05, d, 0.02, top, 0, 0.40, 0));
    const legM = M('ctLeg', { color: 0x3E444A, r: 0.4, m: 0.5 });
    [-1, 1].forEach(function (sx) {
      [-1, 1].forEach(function (sz) {
        g.add(B(0.04, 0.40, 0.04, legM, sx * (w / 2 - 0.10), 0.20, sz * (d / 2 - 0.10)));
      });
    });
    /* 下层置物 */
    g.add(B(w - 0.20, 0.02, d - 0.20, M('ctShelf', { color: 0x7A5A3E, r: 0.6 }), 0, 0.14, 0));
    /* 桌上：杂志 + 杯子 */
    g.add(B(0.24, 0.008, 0.30, M('mag', { color: 0xE8E2D4, r: 0.9 }), -0.12, 0.432, 0.02, 0.3));
    g.add(Cy(0.04, 0.034, 0.09, M('cup', { color: 0xFFFFFF, r: 0.35 }), 0.22, 0.47, -0.06, 12));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 懒人沙发 */
  function beanBag(x, z, color) {
    const g = new THREE.Group();
    const m = M('bean' + color, { color: color, r: 1, map: TEX.fabric, rep: [1, 1] });
    const s = Sph(0.44, m, 0, 0.30, 0, 18);
    s.scale.set(1, 0.68, 1);
    g.add(s);
    const s2 = Sph(0.30, m, 0, 0.46, -0.16, 16);
    s2.scale.set(1, 0.5, 0.8);
    g.add(s2);
    g.position.set(x, 0, z);
    return g;
  }

  /** 书架 */
  function bookshelf(w, h, x, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const frame = M('shelfFrame', { color: 0x8A6B4E, r: 0.6, map: TEX.wood, rep: [1, 2] });
    const D = 0.32;
    g.add(B(w, h, 0.04, frame, 0, h / 2, -D / 2));
    g.add(B(0.05, h, D, frame, -w / 2, h / 2, 0));
    g.add(B(0.05, h, D, frame, w / 2, h / 2, 0));
    const rows = o.rows || 4;
    const R = rnd(x * 13 + z * 7 + 3);
    for (let i = 0; i <= rows; i++) {
      const y = 0.10 + (h - 0.2) * i / rows;
      g.add(B(w - 0.04, 0.03, D, frame, 0, y, 0));
      if (i === rows) break;
      /* 书：低饱和书脊，太艳会像色卡 */
      const BOOKC = [0x9A4B42, 0x3D5A7A, 0x4A6B52, 0xC0A055, 0x8A7258, 0x5E5470];
      let bx = -w / 2 + 0.07;
      while (bx < w / 2 - 0.10) {
        const bw = 0.025 + R() * 0.035, bh = 0.16 + R() * 0.12;
        if (R() > 0.24) {
          const ci = Math.floor(R() * BOOKC.length);
          g.add(B(bw, bh, 0.20, M('book' + ci, { color: BOOKC[ci], r: 0.88 }), 
            bx + bw / 2, y + 0.015 + bh / 2, 0.01));
        }
        bx += bw + 0.006;
      }
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '书架';
    return g;
  }

  /** 电视墙（电视 + 回音壁 + 挂架） */
  function tvWall(w, x, y, z, ry) {
    const g = new THREE.Group();
    g.add(B(w, w * 0.62 + 0.14, 0.05, M('tvwPanel', { color: 0x5A5148, r: 0.8, map: TEX.wood, rep: [2, 2] }), 0, 0, 0));
    g.add(screenTV(w * 0.86, 0, 0, 0.05, 0, { blank: false }));
    g.add(B(w * 0.7, 0.07, 0.09, M('soundbar', { color: 0x2B3036, r: 0.7 }), 0, -w * 0.34, 0.08));
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 吧台 + 高脚凳 */
  function barCounter(w, x, z, ry) {
    const g = new THREE.Group();
    const H = 1.02, D = 0.50;
    g.add(B(w, H - 0.05, D, M('barBody', { color: 0xEDE9E0, r: 0.6 }), 0, (H - 0.05) / 2, 0));
    g.add(B(w + 0.06, 0.06, D + 0.10, M('barTop', { color: 0xD9D3C6, r: 0.35, map: TEX.stone, rep: [w, 1] }), 0, H, 0));
    /* 前面板凹槽 */
    g.add(B(w - 0.1, 0.02, 0.01, M('barLine', { color: 0xD3CCBE, r: 0.6 }), 0, H * 0.42, D / 2));
    /* 台面：咖啡机 + 杯架 + 小食 */
    const cm = M('coffeeMachine', { color: 0x3A4149, r: 0.42, m: 0.4 });
    g.add(B(0.34, 0.42, 0.34, cm, -w / 2 + 0.52, H + 0.24, -0.02));
    g.add(B(0.30, 0.06, 0.10, M('cmFace', { color: 0x1E2429, r: 0.3, em: 0x3AA0FF, ei: 0.35 }), -w / 2 + 0.52, H + 0.34, 0.16));
    g.add(Cy(0.045, 0.045, 0.09, M('cup', { color: 0xFFFFFF, r: 0.35 }), -w / 2 + 0.52, H + 0.06, 0.16, 12));
    for (let i = 0; i < 4; i++) {
      g.add(Cy(0.036, 0.030, 0.085, M('cup', { color: 0xFFFFFF, r: 0.35 }), -w / 2 + 0.95 + i * 0.09, H + 0.045, -0.10, 12));
    }
    g.add(Cy(0.09, 0.09, 0.28, M('jar', { color: 0xDCE6E2, r: 0.3, t: true, o: 0.55 }), w / 2 - 0.6, H + 0.14, -0.06, 14));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    g.userData.hotspot = '吧台';
    return g;
  }

  /** 自动售货机 */
  function vending(x, z, ry) {
    const g = new THREE.Group();
    const body = M('vBody', { color: 0x2F3742, r: 0.5, m: 0.25 });
    g.add(B(0.92, 1.85, 0.72, body, 0, 0.925, 0));
    /* 发光橱窗 */
    g.add(B(0.72, 1.10, 0.03, M('vGlass', {
      color: 0xffffff, map: TEX.tile, em: 0xBFD8E8, ei: 0.55, r: 0.3
    }), -0.02, 1.20, 0.365));
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        g.add(B(0.09, 0.13, 0.09, M('vItem' + ((r + c) % 4), {
          color: [0xE4583F, 0x4C9FDC, 0xE8B84B, 0x4FBF9F][(r + c) % 4], r: 0.5
        }), -0.24 + c * 0.12, 0.78 + r * 0.27, 0.34));
      }
    }
    /* 出货口 + 键盘 */
    g.add(B(0.42, 0.16, 0.05, M('vSlot', { color: 0x15181B, r: 0.6 }), -0.02, 0.30, 0.37));
    g.add(B(0.20, 0.26, 0.03, M('vPad', { color: 0x4A5158, r: 0.4 }), 0.30, 1.50, 0.37));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 饮水机（桶装） */
  function waterDispenser(x, z, ry) {
    const g = new THREE.Group();
    g.add(B(0.34, 0.92, 0.36, M('wdBody', { color: 0xF2F0EB, r: 0.55 }), 0, 0.46, 0));
    g.add(B(0.28, 0.10, 0.02, M('wdPanel', { color: 0x3A4149, r: 0.4 }), 0, 0.70, 0.185));
    g.add(Cy(0.10, 0.10, 0.06, M('wdTap', { color: 0x4C9FDC, r: 0.4 }), -0.06, 0.50, 0.19, 12));
    g.add(Cy(0.10, 0.10, 0.06, M('wdTapR', { color: 0xE4583F, r: 0.4 }), 0.06, 0.50, 0.19, 12));
    /* 水桶 */
    const bottle = Cy(0.155, 0.185, 0.44, M('bottle', { color: 0xCFE2EC, r: 0.12, t: true, o: 0.72 }), 0, 1.16, 0, 18);
    g.add(bottle);
    g.add(Cy(0.06, 0.06, 0.10, M('bottle', { color: 0xCFE2EC, r: 0.12, t: true, o: 0.72 }), 0, 0.92, 0, 12));
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 落地灯 */
  function floorLamp(x, z) {
    const g = new THREE.Group();
    const metal = M('lampMetal', { color: 0x3A4149, r: 0.4, m: 0.6 });
    g.add(Cy(0.18, 0.20, 0.03, metal, 0, 0.02, 0, 18));
    g.add(Cy(0.018, 0.018, 1.42, metal, 0, 0.72, 0, 8));
    const shade = Cy(0.20, 0.24, 0.26, M('lampShade', { color: 0xF6F1E4, r: 0.9, em: 0xFFF1CE, ei: 0.55 }), 0, 1.50, 0, 20, true);
    g.add(shade);
    g.add(Cy(0.10, 0.10, 0.01, M('ledLit', { color: 0xffffff, em: 0xFFF6E2, ei: 1.4, r: 0.4 }), 0, 1.38, 0, 14));
    /* 点光 */
    const pl = new THREE.PointLight(0xFFE9C0, 6, 3.2, 2);
    pl.position.set(x, 1.42, z);
    g.add(pl);
    g.position.set(x, 0, z);
    return g;
  }

  /** 窗边卡座（长条软凳 + 靠背） */
  function windowSeat(w, x, z, ry) {
    const g = new THREE.Group();
    const fab = M('seatFab', { color: 0x7C8A90, r: 0.95, map: TEX.fabric, rep: [2, 1] });
    g.add(rbox(w, 0.16, 0.52, 0.05, fab, 0, 0.42, 0));
    g.add(B(w, 0.30, 0.10, M('seatBase', { color: 0xEDE9E0, r: 0.6 }), 0, 0.22, -0.02));
    g.add(rbox(w, 0.42, 0.14, 0.05, fab, 0, 0.66, -0.22));
    for (let i = 0; i < 3; i++) {
      g.add(rbox(0.30, 0.28, 0.12, 0.05, M('seatPillow' + i, { color: [0xE8B84B, 0xE9E4D8, 0x9CB3A6][i], r: 0.98 }), -w / 2 + 0.55 + i * (w - 1.1) / 2, 0.60, -0.12));
    }
    g.position.set(x, 0, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /* ------------------------------------------------------------ 标识 */
  /** 悬挂式指示牌（双面） */
  function hangSign(text, x, y, z, ry, o) {
    o = o || {};
    const g = new THREE.Group();
    const w = o.w || 1.05;
    g.add(Cy(0.006, 0.006, 0.30, M('wire', { color: 0x9AA0A6, r: 0.4, m: 0.7 }), -w / 3, 0.30, 0, 6));
    g.add(Cy(0.006, 0.006, 0.30, M('wire', { color: 0x9AA0A6, r: 0.4, m: 0.7 }), w / 3, 0.30, 0, 6));
    const plate = B(w, 0.26, 0.035, M('hangBg', { color: o.bg || 0x2F6FB5, r: 0.5, m: 0.1 }), 0, 0.10, 0);
    g.add(plate);
    const t = textTex(text, o.ink || '#FFFFFF', o.bgHex || '#2F6FB5');
    g.add(Pl(w - 0.06, 0.20, M('hangInk', { color: 0xffffff, map: t, basic: true }), 0, 0.10, 0.019));
    g.add(Pl(w - 0.06, 0.20, M('hangInk', { color: 0xffffff, map: t, basic: true }), 0, 0.10, -0.019, 0, Math.PI));
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 墙面标识（男女卫图形） */
  function wcSign(kind, x, y, z, ry) {
    const g = new THREE.Group();
    const female = kind === 'f';
    g.add(B(0.40, 0.40, 0.02, M('wcSignBg', { color: female ? 0xE8798E : 0x4C9FDC, r: 0.5, m: 0.1 }), 0, 0, 0));
    const ink = M('wcSignInk', { color: 0xFFFFFF, r: 0.4, em: 0xFFFFFF, ei: 0.30 });
    /* 简笔人形：圆头 + 梯形身体 + 裙/腿 */
    const head = Cy(0.042, 0.042, 0.014, ink, 0, 0.105, 0.014, 14);
    head.rotation.x = Math.PI / 2;
    g.add(head);
    if (female) {
      /* 裙摆：上窄下宽 */
      const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.075, 0.13, 3, 1, false), ink);
      tri.position.set(0, 0.0, 0.012);
      tri.rotation.x = Math.PI / 2;
      g.add(tri);
    } else {
      g.add(B(0.05, 0.09, 0.012, ink, 0, 0.015, 0.012));
      g.add(B(0.016, 0.075, 0.012, ink, -0.018, -0.072, 0.012));
      g.add(B(0.016, 0.075, 0.012, ink, 0.018, -0.072, 0.012));
    }
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /** 墙挂时钟（盘面朝 +Z） */
  function wallClock(x, y, z, ry) {
    const g = new THREE.Group();
    const rim = Cy(0.18, 0.18, 0.035, M('clockRim', { color: 0x3A4149, r: 0.4, m: 0.4 }), 0, 0, 0, 24);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    const face = Cy(0.16, 0.16, 0.006, M('clockFace', { color: 0xFAFAF7, r: 0.8 }), 0, 0, 0.021, 24);
    face.rotation.x = Math.PI / 2;
    g.add(face);
    const hand = M('clockHand', { color: 0x2A2E33, r: 0.5 });
    g.add(B(0.008, 0.09, 0.004, hand, 0, 0.04, 0.026));
    const h2 = B(0.006, 0.125, 0.004, hand, 0.045, 0.02, 0.026);
    h2.rotation.z = -1.1;
    g.add(h2);
    g.position.set(x, y, z);
    g.rotation.y = ry || 0;
    return g;
  }

  /* ------------------------------------------------------------ 输出 */
  return {
    init: function () { TEX = buildTex(); return TEX; },
    get TEX() { return TEX; },
    M: M, B: B, Cy: Cy, Sph: Sph, Pl: Pl, rbox: rbox, Grp: Grp,
    floorSlab: floorSlab, ceilSlab: ceilSlab, ceilGrid: ceilGrid,
    wallRun: wallRun, glassRun: glassRun, doorway: doorway,
    signPlate: signPlate, textTex: textTex,
    chair: chair, stool: stool, tableLong: tableLong, tableRound: tableRound,
    tableU: tableU, podium: podium, cabinet: cabinet,
    screenTV: screenTV, screenDrop: screenDrop, projectorUnit: projectorUnit,
    whiteboard: whiteboard, videoBar: videoBar, ceilingMic: ceilingMic,
    speakerCeil: speakerCeil, lightPanel: lightPanel, acVent: acVent, curtain: curtain,
    plantBig: plantBig, plantSmall: plantSmall, rug: rug, trashBin: trashBin,
    squatPan: squatPan, wcCubicle: wcCubicle, urinal: urinal, washCounter: washCounter,
    handDryer: handDryer, grabBar: grabBar, toiletSeat: toiletSeat,
    sofa: sofa, armchair: armchair, coffeeTable: coffeeTable, beanBag: beanBag,
    bookshelf: bookshelf, tvWall: tvWall, barCounter: barCounter, vending: vending,
    waterDispenser: waterDispenser, floorLamp: floorLamp, windowSeat: windowSeat,
    hangSign: hangSign, wcSign: wcSign, wallClock: wallClock
  };
})();
