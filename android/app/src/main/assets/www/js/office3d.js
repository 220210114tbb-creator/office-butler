/* =========================================================================
   办公小管家 · 空间第一视角引擎（全新实现）
   -------------------------------------------------------------------------
   与健身房那套（room3dwebgl）不同：这套是给「办公空间」写的，
   相机手感、标注投影、小地图、俯视布局都是重新设计的：

     · 视觉：视平线 1.62m，广角 58°，耳房式暖白光，ACES 色调映射
     · 手感：拖动带惯性（松手后继续缓慢滑行并衰减），俯仰限位 -54°~+49°
     · 移动：WASD / 方向键 / 屏幕方向盘，撞墙与家具自动「贴着走」
     · 机位：zone 之间 0.78s 三次缓动过渡，转向同步插值
     · 标注：热点标签投影到屏幕，超出视野自动隐藏，远处淡出
     · 小地图：左下角俯视脚印 + 视锥，实时跟着相机转
     · 俯视：一键切「平面布局」，看桌椅排列与房间尺寸
     · 自清理：容器被移出 DOM 后自动 destroy，避免切页后 RAF 空转
   ========================================================================= */

const Office3D = (function () {
  'use strict';

  let R = null, scene = null, cam = null, host = null;
  let raf = 0, alive = false, spec = null;
  let pos = { x: 0, z: 0 }, yaw = 0, pitch = -0.04, eye = 1.62;
  let mode = 'fp', zoneId = '', tw = null;
  let obst = [], hotEls = [], listeners = [];
  let drag = null, vel = { x: 0, y: 0 };
  let miniEl = null, mctx = null, frame = 0;
  let keys = {}, lastT = 0;

  const PITCH_MIN = -0.94, PITCH_MAX = 0.86;
  let fpFov = 58;   // 第一视角垂直视场（按容器比例反算）
  let instSeq = 0;  // 实例序号：回归脚本靠它判断新房间是否已挂载

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeIO(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ------------------------------------------------------------ 环境光照 */
  function envCube() {
    const faces = [];
    for (let i = 0; i < 6; i++) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const grd = g.createLinearGradient(0, 0, 0, 64);
      if (i === 2) { grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(1, '#F4F7FA'); }
      else if (i === 3) { grd.addColorStop(0, '#9E9384'); grd.addColorStop(1, '#6E6558'); }
      else { grd.addColorStop(0, '#F4F8FB'); grd.addColorStop(1, '#CFC7B8'); }
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      faces.push(c);
    }
    const t = new THREE.CubeTexture(faces);
    t.needsUpdate = true;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildLights(s) {
    const g = new THREE.Group();
    const b = s.bounds;
    const cx = (b.x[0] + b.x[1]) / 2, cz = (b.z[0] + b.z[1]) / 2;
    const span = Math.max(b.x[1] - b.x[0], b.z[1] - b.z[0]);

    g.add(new THREE.HemisphereLight(0xF2F7FB, 0x8C8074, 0.52));
    g.add(new THREE.AmbientLight(0xFFFFFF, 0.08));

    /* 主光：从窗侧斜上方打进来，只这一盏投影，够用又不卡 */
    const dir = new THREE.DirectionalLight(0xFFF6E8, s.keyLight == null ? 0.82 : s.keyLight);
    dir.position.set(cx + span * 0.34, (s.h || 3) + 3.2, cz - span * 0.28);
    dir.target.position.set(cx, 0, cz);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 1024;
    dir.shadow.mapSize.height = 1024;
    const sc = dir.shadow.camera;
    sc.left = -(span * 0.62); sc.right = span * 0.62;
    sc.top = span * 0.62; sc.bottom = -(span * 0.62);
    sc.near = 0.5; sc.far = span * 2.4 + 12;
    sc.updateProjectionMatrix();
    dir.shadow.bias = -0.0016;
    g.add(dir);
    g.add(dir.target);

    /* 补光：吊顶灯位置放若干点光（不投影） */
    /* 点光压低一档：贴着吊顶放会把天花板烧出一个白洞 */
    (s.lampPoints || []).forEach(function (p) {
      const base = p.i == null ? 6.5 : p.i;
      const pl = new THREE.PointLight(0xFFF3DC, base * 0.55, p.r == null ? 6.5 : p.r, 2);
      pl.position.set(p.x, p.y == null ? (s.h || 3) - 0.62 : p.y, p.z);
      g.add(pl);
    });
    return g;
  }

  /* ------------------------------------------------------------ 投影 */
  const _v = { x: 0, y: 0, z: 0, ok: false };

  function project(x, y, z) {
    const v = new THREE.Vector3(x, y, z);
    v.project(cam);
    _v.x = (v.x * 0.5 + 0.5) * host.clientWidth;
    _v.y = (-v.y * 0.5 + 0.5) * host.clientHeight;
    _v.z = v.z;
    _v.ok = v.z < 1 && v.z > -1;
    return _v;
  }

  /* ------------------------------------------------------------ 碰撞 */
  function blocked(x, z) {
    const r = 0.24;
    for (let i = 0; i < obst.length; i++) {
      const o = obst[i];
      if (x > o[0] - r && x < o[2] + r && z > o[1] - r && z < o[3] + r) return true;
    }
    return false;
  }

  function step(dx, dz) {
    const b = spec.bounds;
    const stuck = blocked(pos.x, pos.z);   // 已经卡在家具里就放行，避免原地锁死
    const nx = clamp(pos.x + dx, b.x[0], b.x[1]);
    if (stuck || !blocked(nx, pos.z)) pos.x = nx;
    const nz = clamp(pos.z + dz, b.z[0], b.z[1]);
    if (stuck || !blocked(pos.x, nz)) pos.z = nz;
  }

  /* ------------------------------------------------------------ 相机 */
  /* 竖屏手机上 fixed vfov 会变成「长焦」，房间挤成一条；
     这里按 50° 水平视场反算垂直视场，接近人眼观感 */
  function fitFov() {
    const w = (host && host.clientWidth) || 360;
    const h = (host && host.clientHeight) || 520;
    const asp = w / h;
    const hf = 42 * Math.PI / 180;
    const vf = 2 * Math.atan(Math.tan(hf / 2) / asp) * 180 / Math.PI;
    fpFov = clamp(vf, 56, 82);
    if (mode !== 'plan') { cam.fov = fpFov; cam.updateProjectionMatrix(); }
  }

  function applyCam() {
    if (mode === 'plan') {
      const b = spec.bounds;
      const w = b.x[1] - b.x[0], d = b.z[1] - b.z[0];
      const cx = (b.x[0] + b.x[1]) / 2, cz = (b.z[0] + b.z[1]) / 2;
      cam.fov = 46;
      cam.updateProjectionMatrix();
      /* 竖屏手机的水平视场比垂直窄得多，只按长边算高度会把房间裁掉；
         这里两个方向都算，并把房间长边转到屏幕的竖直方向 */
      const vf = cam.fov * Math.PI / 180;
      const hf = 2 * Math.atan(Math.tan(vf / 2) * (cam.aspect || 1));
      const vert = Math.max(w, d), horiz = Math.min(w, d);
      const wVertical = w >= d;
      const h = Math.max(vert / 2 / Math.tan(vf / 2), horiz / 2 / Math.tan(hf / 2)) * 1.20 + 0.5;
      cam.up.set(wVertical ? 1 : 0, 0, wVertical ? 0 : -1);
      cam.position.set(cx, h, cz);
      cam.lookAt(cx, 0, cz);
      return;
    }
    cam.up.set(0, 1, 0);
    cam.position.set(pos.x, eye, pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(pitch, yaw, 0);
    /* 从俯视切回第一视角时把视场还原 */
    if (cam.fov !== fpFov) { cam.fov = fpFov; cam.updateProjectionMatrix(); }
  }

  /* 俯视时吊顶要整体收掉：顶板是朝下的单面平面，从上方看会被背面剔除，
     只剩龙骨和灯盘浮在半空，像一层线框；窗横梁也会横穿房间。
     这里先拍一份可见性快照，之后按快照幂等开关，避免反复切换时残留 */
  let planSnap = null;
  function planCeil(on) {
    if (!scene) return;
    if (!planSnap) {
      planSnap = [];
      const hh = (spec.h || 3) - 0.32;
      const bb = new THREE.Box3();
      scene.traverse(function (o) {
        if (!o.isMesh) return;
        let hide = !!o.userData.planHide;
        if (!hide) { bb.setFromObject(o); hide = !bb.isEmpty() && bb.min.y > hh; }
        planSnap.push({ o: o, vis: o.visible, hide: hide });
      });
    }
    for (let i = 0; i < planSnap.length; i++) {
      const s = planSnap[i];
      s.o.visible = on ? (s.vis && !s.hide) : s.vis;
    }
  }

  /* ------------------------------------------------------------ 标注 */
  function buildLabels() {
    (spec.hotspots || []).forEach(function (h) {
      const d = document.createElement('div');
      d.className = 'o3-hot' + (h.kind ? ' k-' + h.kind : '');
      d.innerHTML = '<i></i><b>' + h.name + '</b>';
      d.style.left = '0px';
      d.style.top = '0px';
      d.style.opacity = '0';
      if (h.desc) d.title = h.desc;
      d.addEventListener('click', function (e) {
        e.stopPropagation();
        if (opts.onHotspot) opts.onHotspot(h);
      });
      host.appendChild(d);
      hotEls.push({ el: d, h: h });
    });
  }

  function syncLabels() {
    if (mode !== 'fp') {
      for (let i = 0; i < hotEls.length; i++) hotEls[i].el.style.opacity = '0';
      return;
    }
    const w = host.clientWidth, hh = host.clientHeight;
    for (let i = 0; i < hotEls.length; i++) {
      const it = hotEls[i], h = it.h;
      const p = project(h.pos[0], h.pos[1], h.pos[2]);
      if (!p.ok || p.x < -40 || p.x > w + 40 || p.y < -20 || p.y > hh + 20) {
        it.el.style.opacity = '0';
        continue;
      }
      const dx = h.pos[0] - pos.x, dz = h.pos[2] - pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const o = clamp(1.15 - dist / 17, 0.22, 1);
      it.el.style.opacity = o.toFixed(2);
      it.el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-50%)';
      it.el.style.zIndex = String(20 + Math.round(9 - Math.min(9, dist / 2)));
    }
  }

  /* ------------------------------------------------------------ 小地图 */
  function drawMini() {
    if (!mctx) return;
    const W = miniEl.width, H = miniEl.height;
    const b = spec.bounds;
    const spanX = b.x[1] - b.x[0], spanZ = b.z[1] - b.z[0];
    const pad = 9;
    const k = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanZ);
    const ox = pad + ((W - pad * 2) - spanX * k) / 2;
    const oz = pad + ((H - pad * 2) - spanZ * k) / 2;
    const tx = function (x) { return ox + (x - b.x[0]) * k; };
    const tz = function (z) { return oz + (z - b.z[0]) * k; };

    mctx.clearRect(0, 0, W, H);
    /* 底 */
    mctx.fillStyle = 'rgba(20,26,32,.62)';
    mctx.fillRect(0, 0, W, H);
    /* 房间轮廓 */
    mctx.strokeStyle = 'rgba(255,255,255,.28)';
    mctx.lineWidth = 1;
    mctx.strokeRect(tx(b.x[0]), tz(b.z[0]), spanX * k, spanZ * k);
    /* 家具块 */
    mctx.fillStyle = 'rgba(255,255,255,.16)';
    for (let i = 0; i < obst.length; i++) {
      const o = obst[i];
      mctx.fillRect(tx(o[0]), tz(o[1]), Math.max(1, (o[2] - o[0]) * k), Math.max(1, (o[3] - o[1]) * k));
    }
    /* 视锥 */
    if (mode === 'fp') {
      const px = tx(pos.x), pz = tz(pos.z);
      const dirY = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
      const a0 = dirY - 0.52, a1 = dirY + 0.52;
      const len = 4.2 * k;
      mctx.beginPath();
      mctx.moveTo(px, pz);
      mctx.arc(px, pz, len, a0, a1);
      mctx.closePath();
      const grd = mctx.createRadialGradient(px, pz, 0, px, pz, len);
      grd.addColorStop(0, 'rgba(255,216,77,.55)');
      grd.addColorStop(1, 'rgba(255,216,77,0)');
      mctx.fillStyle = grd;
      mctx.fill();
      mctx.beginPath();
      mctx.arc(px, pz, 3, 0, 6.283);
      mctx.fillStyle = '#FFD84D';
      mctx.fill();
    }
  }

  /* 拆场：容器已经不在 DOM 里或切页时调用，主循环与对外 destroy 共用 */
  function teardown() {
    if (!alive) return;
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    listeners.forEach(function (f) { try { f(); } catch (e) { } });
    listeners = [];
    hotEls.forEach(function (h) { if (h.el.parentNode) h.el.parentNode.removeChild(h.el); });
    hotEls = [];
    if (scene) {
      scene.traverse(function (o) {
        if (o.isMesh) {
          if (o.geometry && !o.geometry.userData._shared) o.geometry.dispose();
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (m) {
            if (!m) return;
            if (m.map && m.map.dispose) m.map.dispose();
            m.dispose();
          });
        }
      });
      if (scene.environment && scene.environment.dispose) scene.environment.dispose();
      scene = null;
    }
    if (R) {
      R.dispose();
      if (R.forceContextLoss) R.forceContextLoss();
      if (R.domElement && R.domElement.parentNode) R.domElement.parentNode.removeChild(R.domElement);
    }
    R = null; cam = null; spec = null; mctx = null; miniEl = null;
  }

  /* ------------------------------------------------------------ 主循环 */
  function loop(t) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (!document.body.contains(host)) { teardown(); return; }

    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;

    /* 机位过渡 */
    if (tw) {
      tw.t += dt * 1000;
      const p = clamp(tw.t / tw.dur, 0, 1);
      const e = easeIO(p);
      pos.x = lerp(tw.a.x, tw.b.x, e);
      pos.z = lerp(tw.a.z, tw.b.z, e);
      yaw = tw.a.yaw + (tw.b.yaw - tw.a.yaw) * e;
      pitch = lerp(tw.a.pitch, tw.b.pitch, e);
      eye = lerp(tw.a.eye == null ? eye : tw.a.eye, tw.b.eye == null ? eye : tw.b.eye, e);
      if (p >= 1) { tw = null; applyCam(); }
    }

    /* 拖动惯性 */
    if (!drag && (Math.abs(vel.x) > 0.0002 || Math.abs(vel.y) > 0.0002)) {
      yaw -= vel.x;
      pitch = clamp(pitch - vel.y, PITCH_MIN, PITCH_MAX);
      vel.x *= 0.90;
      vel.y *= 0.90;
    }

    /* 键盘移动 */
    if (mode === 'fp') {
      let fx = 0, fz = 0;
      if (keys.f) { fx += -Math.sin(yaw); fz += -Math.cos(yaw); }
      if (keys.b) { fx += Math.sin(yaw); fz += Math.cos(yaw); }
      if (keys.l) { fx += -Math.cos(yaw); fz += Math.sin(yaw); }
      if (keys.r) { fx += Math.cos(yaw); fz += -Math.sin(yaw); }
      if (fx || fz) {
        const m = Math.sqrt(fx * fx + fz * fz);
        const sp = 2.45 * dt;
        step(fx / m * sp, fz / m * sp);
      }
    }

    applyCam();
    syncLabels();
    if (++frame % 3 === 0) drawMini();
    R.render(scene, cam);
  }

  /* ------------------------------------------------------------ 创建 */
  var opts = {};

  function create(container, o) {
    opts = o || {};
    host = container;
    spec = opts.spec;
    alive = true;
    frame = 0;
    instSeq++;
    planSnap = null;          // 新场景要重拍快照，否则沿用上一个房间的网格
    mode = 'fp';              // 上一间停在俯视，新房间必须回到第一视角
    tw = null; zoneId = ''; vel.x = 0; vel.y = 0; drag = null;

    OKit.init();

    R = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    R.setSize(host.clientWidth || 360, host.clientHeight || 520);
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 0.92;
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    host.appendChild(R.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(spec.bg == null ? 0xEDE8DD : spec.bg);
    scene.environment = envCube();
    scene.environmentIntensity = 0.30;

    cam = new THREE.PerspectiveCamera(58, (host.clientWidth || 360) / (host.clientHeight || 520), 0.05, 80);
    eye = spec.eye || 1.62;
    fitFov();

    obst = (spec.obstacles || []).slice();
    scene.add(buildLights(spec));
    if (spec.group) scene.add(spec.group);
    scene.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material && o.material.transparent) o.castShadow = false;
      }
    });

    /* 初始机位 */
    const z0 = (spec.zones || [])[0];
    if (z0) {
      pos.x = z0.pos[0]; pos.z = z0.pos[2];
      yaw = z0.yaw; pitch = z0.pitch == null ? -0.04 : z0.pitch;
      if (z0.eye) eye = z0.eye;              // 机位可单独指定视高（如俯看蹲位）
      zoneId = z0.id;
    } else {
      const b = spec.bounds;
      pos.x = (b.x[0] + b.x[1]) / 2;
      pos.z = (b.z[0] + b.z[1]) / 2;
    }
    applyCam();

    miniEl = opts.minimap || null;
    if (miniEl) {
      miniEl.width = miniEl.clientWidth * 2 || 220;
      miniEl.height = miniEl.clientHeight * 2 || 220;
      mctx = miniEl.getContext('2d');
    }

    buildLabels();

    /* -------------------------------------------------- 交互 */
    const cv = R.domElement;
    function onDown(e) {
      drag = { x: e.clientX, y: e.clientY };
      vel.x = vel.y = 0;
      tw = null;
      cv.setPointerCapture && e.pointerId != null && cv.setPointerCapture(e.pointerId);
    }
    function onMove(e) {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      if (mode !== 'fp') return;
      const ky = dx * 0.0052, kp = dy * 0.0046;
      yaw -= ky;
      pitch = clamp(pitch - kp, PITCH_MIN, PITCH_MAX);
      vel.x = ky * 0.55;
      vel.y = kp * 0.55;
    }
    function onUp() { drag = null; }

    cv.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    listeners.push(function () {
      cv.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    });

    function onKey(e, down) {
      const k = e.key;
      let hit = true;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.f = down;
      else if (k === 'ArrowDown' || k === 's' || k === 'S') keys.b = down;
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.l = down;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.r = down;
      else hit = false;
      if (hit) e.preventDefault();
    }
    const kd = function (e) { onKey(e, true); };
    const ku = function (e) { onKey(e, false); };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    listeners.push(function () {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    });

    function onResize() {
      if (!alive || !host) return;
      const w = host.clientWidth || 360, h = host.clientHeight || 520;
      R.setSize(w, h);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      fitFov();
    }
    window.addEventListener('resize', onResize);
    listeners.push(function () { window.removeEventListener('resize', onResize); });

    let ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(onResize);
      ro.observe(host);
      listeners.push(function () { ro.disconnect(); });
    }

    lastT = performance.now();
    raf = requestAnimationFrame(loop);

    return api;
  }

  /* ------------------------------------------------------------ 对外 */
  const api = {
    get spec() { return spec; },
    get sceneId() { return spec ? spec.id : ''; },
    ZONES: function () { return (spec && spec.zones) || []; },

    goto(id, animate) {
      const zs = (spec && spec.zones) || [];
      let z = null;
      for (let i = 0; i < zs.length; i++) if (zs[i].id === id) { z = zs[i]; break; }
      if (!z) return;
      zoneId = id;
      const target = {
        x: z.pos[0], z: z.pos[2],
        yaw: z.yaw, pitch: z.pitch == null ? -0.04 : z.pitch,
        eye: z.eye || (spec && spec.eye) || 1.62
      };
      if (animate === false) {
        pos.x = target.x; pos.z = target.z; yaw = target.yaw; pitch = target.pitch;
        eye = target.eye;
        tw = null; applyCam();
      } else {
        tw = {
          t: 0, dur: 760,
          a: { x: pos.x, z: pos.z, yaw: yaw, pitch: pitch, eye: eye },
          b: target
        };
      }
    },

    move(dir) {
      if (mode !== 'fp') return;
      tw = null;
      const s = 0.46;
      const f = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
      const r = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      if (dir === 'f') step(f.x * s, f.z * s);
      else if (dir === 'b') step(-f.x * s, -f.z * s);
      else if (dir === 'l') step(-r.x * s, -r.z * s);
      else if (dir === 'r') step(r.x * s, r.z * s);
    },

    turn(d) { yaw += d; },

    setMode(m) {
      mode = m === 'plan' ? 'plan' : 'fp';
      planCeil(mode === 'plan');
      applyCam();
    },
    getMode() { return mode; },

    getZone() { return zoneId; },
    getPose() { return { x: pos.x, z: pos.z, yaw: yaw, pitch: pitch }; },

    /* 调试出口：回归脚本用它做射线检测，业务代码不调用 */
    _dbg() { return { scene: scene, cam: cam, renderer: R, pos: pos, mode: mode, inst: instSeq }; },

    destroy() { teardown(); }
  };

  let _avail = null;

  return {
    create: create,
    /** 探测一次就缓存，避免每次创建临时 canvas 把 WebGL 上下文额度耗光 */
    available: function () {
      if (_avail !== null) return _avail;
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
        _avail = !!gl;
        if (gl && gl.getExtension) {
          const lose = gl.getExtension('WEBGL_lose_context');
          if (lose) lose.loseContext();
        }
      } catch (e) { _avail = false; }
      return _avail;
    }
  };
})();
