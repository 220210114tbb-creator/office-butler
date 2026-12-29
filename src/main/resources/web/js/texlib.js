/* =========================================================================
   办公小管家 · 程序化写实纹理库（零联网，Canvas 生成）
   -------------------------------------------------------------------------
   所有纹理用 <canvas> 逐像素/逐形状绘制，落到 THREE.CanvasTexture，
   供 room3dwebgl.js 使用。目标质感：德基级豪华卫生间。
   含：大理石(白/米黄/深灰)、水磨石地砖、木纹、磨砂玻璃、金属拉丝、
       织物布帘、珠帘、马赛克、壁纸、地砖拼缝。
   ========================================================================= */

const TexLib = (function () {
  const cache = {};

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function ctx(c) { return c.getContext('2d'); }

  // 可复现随机（种子），保证每次刷新纹理一致
  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function tex(key, c, opts) {
    if (cache[key]) return cache[key];
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (opts) {
      if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
      t.anisotropy = 8;
      t.colorSpace = THREE.SRGBColorSpace;
    }
    cache[key] = t;
    return t;
  }

  /* ---------------- 大理石（暖白 · 带灰色脉络） ---------------- */
  function marble(key, w, h, base, vein, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 7);
    // 底色渐变（对比更强，模拟天然大理石明暗变化）
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, base[0]);
    grad.addColorStop(0.5, base[1]);
    grad.addColorStop(1, base[2]);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 云雾状晕染
    for (let i = 0; i < 110; i++) {
      const x = rnd() * w, y = rnd() * h, r = 25 + rnd() * 150;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.03 + rnd() * 0.09;
      rg.addColorStop(0, `rgba(${vein},${a})`);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 脉络线（更粗、更清晰）
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.strokeStyle = `rgba(${vein},${0.08 + rnd() * 0.2})`;
      g.lineWidth = 0.7 + rnd() * 2.2;
      g.beginPath(); g.moveTo(x, y);
      let px = x, py = y;
      for (let j = 0; j < 7; j++) {
        px += (rnd() - 0.5) * 90; py += (rnd() - 0.5) * 90;
        g.lineTo(px, py);
      }
      g.stroke();
    }
    return tex(key, c);
  }

  /* ---------------- 水磨石地砖（米色底 + 彩色碎石颗粒） ---------------- */
  function terrazzo(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 11);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // 微噪点
    for (let i = 0; i < w * h / 30; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.05})`;
      g.fillRect(x, y, 1, 1);
    }
    // 碎石颗粒（更多、更明显）
    const cols = ['#6d5f52', '#8a7f72', '#a89b8a', '#b8a98f', '#9c8c74', '#c9b9a0', '#7a6a5a', '#5c5148'];
    for (let i = 0; i < 380; i++) {
      const x = rnd() * w, y = rnd() * h, r = 1.2 + rnd() * 4.2;
      g.fillStyle = cols[(rnd() * cols.length) | 0];
      g.globalAlpha = 0.65 + rnd() * 0.35;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    return tex(key, c);
  }

  /* ---------------- 木纹（暖橡木 · 竖纹） ---------------- */
  function wood(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 23);
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, base[0]); grad.addColorStop(0.5, base[1]); grad.addColorStop(1, base[0]);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 木纹线（更粗更明显）
    for (let i = 0; i < 60; i++) {
      const y = rnd() * h;
      g.strokeStyle = `rgba(40,25,12,${0.08 + rnd() * 0.16})`;
      g.lineWidth = 0.8 + rnd() * 2.2;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 28 + rnd() * 9) * 2.5);
      g.stroke();
    }
    // 深浅条纹（年轮感）
    for (let i = 0; i < 14; i++) {
      const x = rnd() * w;
      const rg = g.createLinearGradient(x - 3, 0, x + 3, 0);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(0.5, `rgba(30,18,8,${0.1 + rnd() * 0.12})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - 3, 0, 6, h);
    }
    return tex(key, c);
  }

  /* ---------------- 磨砂玻璃（半透明 + 磨砂颗粒） ---------------- */
  function frosted(key, w, h, tint, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 37);
    g.fillStyle = tint; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.fillStyle = `rgba(255,255,255,${rnd() * 0.14})`;
      g.fillRect(x, y, 1, 1);
    }
    return tex(key, c);
  }

  /* ---------------- 金属拉丝（不锈钢 · 横向细纹） ---------------- */
  function metal(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 41);
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, base[0]); grad.addColorStop(0.5, base[1]); grad.addColorStop(1, base[2]);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      const y = rnd() * h;
      g.strokeStyle = `rgba(255,255,255,${rnd() * 0.2})`;
      g.lineWidth = 0.4;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    return tex(key, c);
  }

  /* ---------------- 织物布帘（垂褶纹理） ---------------- */
  function fabric(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 53);
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, base[0]); grad.addColorStop(0.5, base[1]); grad.addColorStop(1, base[2]);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 竖向褶皱阴影
    for (let i = 0; i < 18; i++) {
      const x = rnd() * w;
      const rg = g.createLinearGradient(x - 6, 0, x + 6, 0);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(0.5, 'rgba(0,0,0,0.18)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - 6, 0, 12, h);
    }
    return tex(key, c);
  }

  /* ---------------- 珠帘（竖条珠串） ---------------- */
  function beads(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 59);
    g.clearRect(0, 0, w, h);
    for (let x = 3; x < w; x += 7) {
      for (let y = 3; y < h; y += 9) {
        g.fillStyle = `rgba(${base},${0.5 + rnd() * 0.5})`;
        g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.beginPath(); g.arc(x - 0.5, y - 0.5, 0.9, 0, 7); g.fill();
      }
    }
    return tex(key, c);
  }

  /* ---------------- 马赛克小砖（浴室墙面） ---------------- */
  function mosaic(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 67);
    g.fillStyle = '#8f8a80'; g.fillRect(0, 0, w, h); // 灰缝
    const s = 12;
    for (let y = 0; y < h; y += s) {
      for (let x = 0; x < w; x += s) {
        const f = 0.85 + rnd() * 0.3;
        g.fillStyle = `rgb(${(base[0] * f) | 0},${(base[1] * f) | 0},${(base[2] * f) | 0})`;
        g.fillRect(x + 1, y + 1, s - 2, s - 2);
      }
    }
    return tex(key, c);
  }

  /* ---------------- 地砖拼缝（大块暖灰砖 + 反光釉面） ---------------- */
  function tile(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 71);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // 釉面高光
    const rg = g.createRadialGradient(w * 0.4, h * 0.3, 0, w * 0.5, h * 0.4, w);
    rg.addColorStop(0, 'rgba(255,255,255,0.22)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.03})`;
      g.fillRect(rnd() * w, rnd() * h, 1, 1);
    }
    return tex(key, c);
  }

  /* ---------------- 防滑地胶（深灰 · 细颗粒磨砂 + 微起伏） ---------------- */
  function rubber(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 79);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // 细密磨砂颗粒
    for (let i = 0; i < w * h / 6; i++) {
      const x = rnd() * w, y = rnd() * h;
      const lum = 0.7 + rnd() * 0.6;
      g.fillStyle = `rgba(255,255,255,${rnd() * 0.05})`;
      g.fillRect(x, y, 1.2, 1.2);
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.06})`;
      g.fillRect(x + rnd(), y + rnd(), 1, 1);
    }
    // 细微凹凸（模拟防滑纹理）
    for (let i = 0; i < 60; i++) {
      const x = rnd() * w, y = rnd() * h;
      const rg = g.createRadialGradient(x, y, 0, x, y, 6 + rnd() * 14);
      rg.addColorStop(0, `rgba(0,0,0,${0.04 + rnd() * 0.05})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - 20, y - 20, 40, 40);
    }
    return tex(key, c);
  }

  /* ---------------- 小方砖（纯白哑光 · 明显灰缝，棋盘错缝） ---------------- */
  function subway(key, w, h, base, grout, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 83);
    g.fillStyle = grout; g.fillRect(0, 0, w, h);      // 灰缝底色
    const s = 48;                                     // 砖块尺寸
    for (let row = 0; row < Math.ceil(h / s) + 1; row++) {
      for (let col = 0; col < Math.ceil(w / s) + 1; col++) {
        const off = (row % 2) * (s / 2);              // 错缝
        const bx = col * s + off - s, by = row * s;
        // 砖块（留 3px 缝）
        const f = 0.92 + rnd() * 0.16;
        g.fillStyle = `rgb(${(base[0] * f) | 0},${(base[1] * f) | 0},${(base[2] * f) | 0})`;
        g.fillRect(bx + 2, by + 2, s - 4, s - 4);
        // 釉面微高光（左上）
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.fillRect(bx + 2, by + 2, s - 4, 6);
      }
    }
    return tex(key, c);
  }

  /* ---------------- 大瓷砖（浅灰 · 明显拼缝） ---------------- */
  function bigTile(key, w, h, base, grout, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 89);
    g.fillStyle = grout; g.fillRect(0, 0, w, h);
    const s = 96;                                     // 大砖尺寸
    for (let row = 0; row < Math.ceil(h / s) + 1; row++) {
      for (let col = 0; col < Math.ceil(w / s) + 1; col++) {
        const bx = col * s, by = row * s;
        const f = 0.9 + rnd() * 0.2;
        g.fillStyle = `rgb(${(base[0] * f) | 0},${(base[1] * f) | 0},${(base[2] * f) | 0})`;
        g.fillRect(bx + 3, by + 3, s - 6, s - 6);
        // 轻微色斑
        const rx = bx + rnd() * s, ry = by + rnd() * s;
        const rg = g.createRadialGradient(rx, ry, 0, rx, ry, 20 + rnd() * 30);
        rg.addColorStop(0, `rgba(0,0,0,${0.03 + rnd() * 0.05})`);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.fillRect(rx - 30, ry - 30, 60, 60);
      }
    }
    return tex(key, c);
  }

  /* ---------------- 复古棋盘格地砖（粉白 / 蓝白 20cm 方砖） ---------------- */
  function checker(key, w, h, c1, c2, n, grout, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 131);
    g.fillStyle = grout; g.fillRect(0, 0, w, h);   // 灰缝
    const s = w / n;
    for (let r = 0; r < n; r++) {
      for (let q = 0; q < n; q++) {
        g.fillStyle = (r + q) % 2 ? c2 : c1;
        g.fillRect(q * s + 1.4, r * s + 1.4, s - 2.8, s - 2.8);
        // 釉面明暗（每块略不同，避免塑料感）
        g.fillStyle = `rgba(255,255,255,${(0.03 + rnd() * 0.05).toFixed(3)})`;
        g.fillRect(q * s + 1.4, r * s + 1.4, s - 2.8, (s - 2.8) * 0.34);
        g.fillStyle = `rgba(0,0,0,${(rnd() * 0.035).toFixed(3)})`;
        g.fillRect(q * s + 1.4, r * s + s * 0.66, s - 2.8, s * 0.32);
      }
    }
    return tex(key, c);
  }

  /* ---------------- 复古竖条墙纸（细条纹 + 小菱形暗花） ---------------- */
  function wallpaper(key, w, h, base, stripe, dot, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 137);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // 细竖条
    for (let x = 0; x < w; x += 26) {
      g.fillStyle = stripe;
      g.fillRect(x, 0, 8, h);
    }
    // 小菱形暗花（两行交错）
    g.fillStyle = dot;
    for (let y = 24; y < h; y += 52) {
      for (let x = 13; x < w; x += 52) {
        const ox = ((y / 52) | 0) % 2 ? 26 : 0;
        g.save();
        g.translate(x + ox, y);
        g.rotate(Math.PI / 4);
        g.fillRect(-3, -3, 6, 6);
        g.restore();
      }
    }
    // 纸面细微噪点
    for (let i = 0; i < w * h / 220; i++) {
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.03})`;
      g.fillRect(rnd() * w, rnd() * h, 1, 1);
    }
    return tex(key, c);
  }

  /* ---------------- 小便斗内胆（白瓷 + 内凹阴影 + 底部下水） ---------------- */
  function urinalBowl(key, w, h) {
    const c = canvas(w, h), g = ctx(c);
    g.fillStyle = '#f9f7f3'; g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.50, rx = w * 0.485, ry = h * 0.478;
    g.save();
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.clip();
    // 凹陷：中心亮、靠边暗
    const rg = g.createRadialGradient(cx, cy - ry * 0.18, 2, cx, cy, rx * 1.02);
    rg.addColorStop(0, '#fdfcfa');
    rg.addColorStop(0.45, '#efe9e0');
    rg.addColorStop(1, '#bdb4a5');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    // 口沿内投影（一圈圈的描边渐隐）
    for (let i = 0; i < 20; i++) {
      g.strokeStyle = 'rgba(92,84,72,' + (0.16 * (1 - i / 20)).toFixed(3) + ')';
      g.lineWidth = 5;
      g.beginPath(); g.ellipse(cx, cy, Math.max(2, rx - i * 1.5), Math.max(2, ry - i * 1.5), 0, 0, 7); g.stroke();
    }
    // 底部下水口（暗孔 + 一圈釉面高光）
    const dy = cy + ry * 0.48;
    const dr = g.createRadialGradient(cx, dy, 1, cx, dy, w * 0.09);
    dr.addColorStop(0, '#3f3a33'); dr.addColorStop(0.55, '#6b655c'); dr.addColorStop(1, 'rgba(120,114,104,0)');
    g.fillStyle = dr; g.beginPath(); g.ellipse(cx, dy, w * 0.09, h * 0.04, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(cx, dy, w * 0.09, h * 0.04, 0, 0, 7); g.stroke();
    // 冲刷水痕（两道极淡的竖条）
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 6;
    for (const dx of [-rx * 0.22, rx * 0.2]) {
      g.beginPath(); g.moveTo(cx + dx, cy + ry * 0.1); g.lineTo(cx + dx * 0.4, cy - ry * 0.55); g.stroke();
    }
    g.restore();
    return tex(key, c);
  }

  /* ---------------- 深灰大理石（地面 · 高光） ---------------- */
  function marbleGloss(key, w, h, base, vein, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 97);
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, base[0]); grad.addColorStop(0.5, base[1]); grad.addColorStop(1, base[2]);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 130;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, `rgba(${vein},${0.03 + rnd() * 0.08})`);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 脉络
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.strokeStyle = `rgba(${vein},${0.08 + rnd() * 0.18})`;
      g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath(); g.moveTo(x, y);
      let px = x, py = y;
      for (let j = 0; j < 6; j++) { px += (rnd() - 0.5) * 80; py += (rnd() - 0.5) * 80; g.lineTo(px, py); }
      g.stroke();
    }
    return tex(key, c);
  }

  /* ---------------- 抗倍特板（防水木纹 · 深色 HPL 板，隔断门用） ---------------- */
  function hpl(key, w, h, base, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 103);
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, base[0]); grad.addColorStop(0.5, base[1]); grad.addColorStop(1, base[2]);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // 细密竖纹（HPL 板特有）
    for (let i = 0; i < 90; i++) {
      const y = rnd() * h;
      g.strokeStyle = `rgba(20,14,8,${0.05 + rnd() * 0.1})`;
      g.lineWidth = 0.5 + rnd() * 1.2;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x / 20 + rnd() * 9) * 1.6);
      g.stroke();
    }
    // 板边压边线（模拟 HPL 封边）
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2);
    return tex(key, c);
  }

  /* ---------------- 健身房橡胶地胶（2×2 拼块 + 彩色颗粒 + 明显接缝） ---------------- */
  function rubberTile(key, w, h, base, seam, seed) {
    const c = canvas(w, h), g = ctx(c);
    const rnd = mulberry(seed || 109);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    // 彩色橡胶颗粒（蓝 / 红 / 灰白，颗粒感比纯噪点更像力量区地胶）
    const flecks = ['rgba(90,120,160,.28)', 'rgba(150,70,60,.22)', 'rgba(210,205,195,.16)', 'rgba(30,32,36,.4)'];
    for (let i = 0; i < w * h / 5; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.fillStyle = flecks[(rnd() * flecks.length) | 0];
      g.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // 2×2 拼块接缝
    g.strokeStyle = seam; g.lineWidth = 2.2;
    g.strokeRect(0, 0, w, h);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    // 接缝旁轻微压痕高光
    g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(w / 2 + 2.5, 0); g.lineTo(w / 2 + 2.5, h); g.moveTo(0, h / 2 + 2.5); g.lineTo(w, h / 2 + 2.5); g.stroke();
    return tex(key, c);
  }

  /* ---------------- 预生成常用纹理 ---------------- */
  function all() {
    const T = {};
    // 大理石：白(卡拉拉) / 米黄 / 深灰
    T.marbleWhite = marble('mw', 512, 512, ['#f7f4ef', '#efe9df', '#e6ded2'], '150,150,150');
    T.marbleCream = marble('mc', 512, 512, ['#f0e6d2', '#e6d8bd', '#d8c8a8'], '140,110,80');
    T.marbleDark  = marble('md', 512, 512, ['#4a4a4e', '#3a3a3e', '#2e2e32'], '200,200,210');
    // 水磨石地面
    T.terrazzo = terrazzo('tz', 512, 512, '#d8cec0');
    // 木纹
    T.woodOak  = wood('wo', 512, 512, ['#c9a06a', '#b98f5a', '#c9a06a']);
    T.woodDark = wood('wd', 512, 512, ['#6d4c33', '#5c3e28', '#6d4c33']);
    // 磨砂玻璃
    T.frost = frosted('fr', 256, 256, 'rgba(220,232,240,0.5)');
    // 金属拉丝
    T.steel  = metal('st', 256, 256, ['#e8e8ea', '#c9cbd0', '#a8abb2']);
    T.brass  = metal('br', 256, 256, ['#e8c882', '#d4b068', '#b8924a']);
    // 布帘（粉/蓝/米）
    T.fabricPink  = fabric('fp', 256, 256, ['#e8b8c8', '#d79aae', '#c9839a']);
    T.fabricBlue  = fabric('fb', 256, 256, ['#a8c4e0', '#8fb0d0', '#7a9cc0']);
    T.fabricBeige = fabric('fbe', 256, 256, ['#e8e0d2', '#d8cfbe', '#c8bea8']);
    // 珠帘
    T.beadsPink = beads('bp', 128, 256, '220,150,170');
    T.beadsBlue = beads('bb', 128, 256, '140,170,210');
    // 马赛克
    T.mosaicTeal  = mosaic('mt', 256, 256, [90, 150, 160]);
    T.mosaicWarm  = mosaic('mw2', 256, 256, [170, 150, 120]);
    // 地砖
    T.tileGrey = tile('tg', 512, 512, '#c8c4bc');
    T.tileWarm = tile('tw', 512, 512, '#d0b89a');
    // 深灰防滑地胶
    T.rubberGrey = rubber('rg', 512, 512, '#3a3d42');
    T.rubberDark = rubber('rd', 512, 512, '#2e3136');
    // 健身房力量区地胶（带拼块接缝）
    T.rubberGym = rubberTile('rgym', 512, 512, '#1b1e22', '#0d0f12');
    // 纯白哑光小方砖（明显灰缝）
    T.subwayWhite = subway('sw', 512, 512, [236, 234, 230], '#8f8a80');
    // 浅灰大瓷砖（更浅、更中性灰）
    T.bigTileGrey = bigTile('btg', 512, 512, [208, 205, 200], '#9a958c');
    // 深灰大理石（地面高光）
    T.marbleFloorGrey = marbleGloss('mfg', 512, 512, ['#3c3e44', '#33353b', '#2b2d33'], '200,200,210');
    // 抗倍特板（隔断门，深木色 HPL，更沉稳避免桑拿房感）
    T.hplDark = hpl('hpd', 512, 512, ['#4a3a2c', '#3d2f23', '#4a3a2c']);
    T.hplTeak = hpl('hpt', 512, 512, ['#5a4632', '#4c3a28', '#5a4632']);

    /* ---- V2.7 场馆公共区（对标实景照片） ---- */
    // 米黄大理石（更衣 / 淋浴 / 卫浴墙面，暖调、高光）
    T.marbleBeige = marbleGloss('mbe', 512, 512, ['#f1e8da', '#e9dcc7', '#ddcfb4'], '148,118,86');
    // 浅灰白大理石（入口厅 / 更衣室地面，冷调、高反射）
    T.marblePale = marbleGloss('mpl', 512, 512, ['#f7f5f0', '#efeae1', '#e3dbcf'], '162,155,142');
    // 浅橡木（储物柜 / 隔间门，比 woodOak 更浅更灰）
    T.woodLight = wood('wlt', 512, 512, ['#d3b892', '#c6a97f', '#dbc4a2']);
    // 浅灰小方砖（淋浴地面，哑光防滑）
    T.tileSmallGrey = bigTile('tsg', 512, 512, [203, 200, 194], '#a8a49a');
    // 隔间内壁：米白 30×30 瓷砖（实景厕所里那种暖白小方砖）
    T.tileCreamWall = bigTile('tcw', 512, 512, [235, 230, 219], '#c9c1b0');
    // 隔间地面：米白 60×60 大砖（哑光，缝更浅）
    T.tileCreamFloor = bigTile('tcf', 512, 512, [230, 225, 213], '#c4bbaa');
    // 蹲便器坑面（斜视角下靠烘焙阴影表现凹坑：坑口暗边 + 坑底渐变 + 排水口一圈深色）
    T.squatBowl = squatBowl('sbw', 512, 512);

    /* ---- V2.8 回忆款主题（女=粉色 / 男=浅蓝） ---- */
    // 10cm 釉面小方砖（半墙裙 / 隔间内壁）
    T.tileRose = bigTile('trs', 512, 512, [242, 198, 210], '#dcc3c8');
    T.tilePowder = bigTile('tpw', 512, 512, [166, 205, 235], '#b7cad8');
    // 20cm 棋盘格地砖（复古）
    T.checkRose = checker('chr', 512, 512, '#eeb2c4', '#fffdfa', 4, '#dcb6c0', 211);
    T.checkPowder = checker('chp', 512, 512, '#b3d4ec', '#fbfdff', 4, '#b4cadb', 223);
    // 竖条墙纸（上半墙）
    T.wallRose = wallpaper('wlr', 512, 512, '#f9d9e1', 'rgba(255,255,255,.46)', 'rgba(224,164,180,.38)', 227);
    T.wallPowder = wallpaper('wlp', 512, 512, '#c9e0f2', 'rgba(255,255,255,.5)', 'rgba(122,164,203,.36)', 229);
    // 小便斗内胆（白瓷 + 内凹阴影 + 下水口）
    T.urinalBowl = urinalBowl('urb', 256, 384);
    return T;
  }

  /* ---------------- 蹲便器坑面（烘焙阴影） ---------------- */
  function squatBowl(key, w, h) {
    const c = canvas(w, h), g = ctx(c);
    // 陶瓷底
    g.fillStyle = '#f8f5ee'; g.fillRect(0, 0, w, h);
    // 坑口内缩一圈
    const px = w * 0.085, py = h * 0.055;
    const x0 = px, y0 = py, ww = w - px * 2, hh = h - py * 2;
    const rr = Math.min(ww, hh) * 0.16;
    const round = (gg, x, y, w2, h2, r) => {
      gg.beginPath();
      gg.moveTo(x + r, y);
      gg.arcTo(x + w2, y, x + w2, y + h2, r);
      gg.arcTo(x + w2, y + h2, x, y + h2, r);
      gg.arcTo(x, y + h2, x, y, r);
      gg.arcTo(x, y, x + w2, y, r);
      gg.closePath();
    };
    // 坑底：前端略亮、靠排水口一端略深
    const grd = g.createLinearGradient(0, y0, 0, y0 + hh);
    grd.addColorStop(0, '#cfc9b8');
    grd.addColorStop(0.55, '#c2bbaa');
    grd.addColorStop(1, '#b0a897');
    round(g, x0, y0, ww, hh, rr);
    g.fillStyle = grd; g.fill();
    // 坑口阴影：内描边 + 外扩模糊
    g.save();
    round(g, x0, y0, ww, hh, rr);
    g.clip();
    for (let i = 0; i < 26; i++) {
      const a = 0.115 * (1 - i / 26);
      g.strokeStyle = 'rgba(96,88,72,' + a.toFixed(3) + ')';
      g.lineWidth = 4.0;
      round(g, x0 + i, y0 + i, ww - i * 2, hh - i * 2, Math.max(6, rr - i * 0.5));
      g.stroke();
    }
    // 排水口周围的一圈暗（孔本身是 3D 圆柱，这里只做投影）
    const cx = w / 2, cy = y0 + hh * 0.5;
    const rg = g.createRadialGradient(cx, cy, 2, cx, cy, Math.min(ww, hh) * 0.2);
    rg.addColorStop(0, 'rgba(70,64,52,.42)');
    rg.addColorStop(0.55, 'rgba(70,64,52,.16)');
    rg.addColorStop(1, 'rgba(70,64,52,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, Math.min(ww, hh) * 0.2, 0, 7); g.fill();
    // 冲刷水流痕迹（极浅的两道）
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 5;
    for (const dx of [-ww * 0.16, ww * 0.16]) {
      g.beginPath(); g.moveTo(cx + dx, cy + hh * 0.12); g.lineTo(cx + dx * 0.5, y0 + 8); g.stroke();
    }
    g.restore();
    return tex(key, c);
  }

  return { all, marble, terrazzo, wood, frosted, metal, fabric, beads, mosaic, tile, rubber, subway, bigTile, marbleGloss, hpl, checker, wallpaper, urinalBowl };
})();
