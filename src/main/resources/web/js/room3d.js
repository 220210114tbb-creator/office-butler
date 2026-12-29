/* =========================================================================
   办公小管家 · 房间 3D 第一视角引擎（零依赖，纯 CSS 3D）
   -------------------------------------------------------------------------
   为什么不用 three.js / WebGL：
     · App 需要离线可用（APK 内置资源），不引第三方库、不联网下载模型；
     · 场景是"规则房间 + 家具"，用 CSS 3D 盒子拼装足够真实，且手机性能友好；
     · 后续若接入真实实体建模（glTF / 全景图），只要替换 build() 内部实现，
       对外 API（goto / setView / 拖动）保持不变。
   坐标：x 向右，z 向里（负值更远），y 向下（0 为地面，-160 为视线高度）
   ========================================================================= */

const Room3D = (function () {

  const W = 2400, D = 1600, H = 330;   // 房间尺寸（厘米）
  const EYE = 165;                      // 视线高度

  /* -------------------------------------------------------- 颜色与几何工具 */

  function hex2rgb(h) {
    const s = h.replace('#', '');
    const n = parseInt(s.length === 3 ? s.split('').map(c => c + c).join('') : s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function shade(c, f) {
    const [r, g, b] = hex2rgb(c);
    const m = v => Math.max(0, Math.min(255, Math.round(v * f)));
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }

  /** 一个面：宽 w 高 h，中心落在 (x,y,z)，可绕 X/Y 旋转
   *  坐标系里 y 向下为正、地面 y=0，所以"离地多高"要取负数：
   *  为了方便写家具，这里约定 y>0 时按"离地高度"处理（自动取负），
   *  地面/天花/墙体仍然直接传 0 或负值。 */
  function F(w, h, x, y, z, rx, ry, style) {
    const yy = y > 0 ? -y : y;
    return `<i class="r3f" style="width:${w}px;height:${h}px;` +
      `transform:translate3d(${(x - w / 2).toFixed(1)}px,${(yy - h / 2).toFixed(1)}px,${z.toFixed(1)}px)` +
      ` rotateY(${ry || 0}deg) rotateX(${rx || 0}deg);${style || ''}"></i>`;
  }

  /** 立方体：y 为底面高度，p 为可选贴面参数 */
  function box(w, h, d, x, yBase, z, color, opt) {
    opt = opt || {};
    const cy = yBase - h / 2;
    const top = opt.top || shade(color, 1.1);
    const front = opt.front || shade(color, 1);
    const side = opt.side || shade(color, 0.84);
    const back = opt.back || `background:${shade(color, 0.72)}`;
    const sideL = opt.sideL || `background:${side}`;
    const sideR = opt.sideR || `background:${shade(color, 0.92)}`;
    const gloss = opt.gloss ? 'box-shadow:inset 0 0 0 2px rgba(255,255,255,.35);' : '';
    return [
      F(w, d, x, yBase - h, z, 90, 0, `background:${top};${gloss}`),
      F(w, h, x, cy, z + d / 2, 0, 0, `background:${front};${gloss}`),
      F(w, h, x, cy, z - d / 2, 0, 180, back),
      F(d, h, x - w / 2, cy, z, 0, -90, sideL),
      F(d, h, x + w / 2, cy, z, 0, 90, sideR)
    ].join('');
  }

  /** 竖直隔板（墙），thickness 固定 8cm */
  function wall(w, h, d, x, yBase, z, color, opt) {
    return box(w, h, d, x, yBase, z, color, Object.assign({ side: shade(color, 0.9) }, opt || {}));
  }

  /** 地面贴片（用于分区地毯/地垫） */
  function mat(w, d, x, z, color, y) {
    // 抬到地面之上 0.6 单位，避免和地板共面产生 z-fighting
    return F(w, d, x, (y || 0) - 1.6, z, 90, 0,
      `background:${color};border-radius:4px;opacity:.95`);
  }

  /** 接触阴影：贴在物体正下方的柔和暗斑，让器械"落地"而不是浮着 */
  function shadow(w, d, x, z, alpha) {
    const a = alpha === undefined ? 0.42 : alpha;
    return F(w, d, x, -1.2, z, 90, 0,
      'background:radial-gradient(ellipse at 50% 50%,' +
      `rgba(0,0,0,${a}) 0%,rgba(0,0,0,${a * 0.55}) 42%,rgba(0,0,0,0) 72%);` +
      'border-radius:50%;pointer-events:none');
  }

  /** 灯池：吊灯在天花板打下来的一片暖光，落在地面上 */
  function pool(w, d, x, z, alpha) {
    const a = alpha === undefined ? 0.3 : alpha;
    return F(w, d, x, -2.4, z, 90, 0,
      'background:radial-gradient(ellipse at 50% 50%,' +
      `rgba(255,241,208,${a}) 0%,rgba(255,236,196,${a * 0.42}) 46%,rgba(255,240,210,0) 74%);` +
      'border-radius:50%;pointer-events:none');
  }

  /** 绿植：陶盆 + 一圈向外张开的叶片（撑起角落的分量感） */
  function plant(x, z, s) {
    s = s || 1;
    let o = shadow(80 * s, 80 * s, x, z, 0.4);
    // 陶盆
    o += F(50 * s, 54 * s, x, 27 * s, z, 0, 0,
      'background:linear-gradient(175deg,#C2AE94,#947F68 58%,#7B6851);' +
      'border-radius:9px 9px 15px 15px;box-shadow:inset -7px 0 14px rgba(0,0,0,.2)');
    o += F(56 * s, 10 * s, x, 52 * s, z, 90, 0, 'background:#D6C2A2;border-radius:40%');
    o += F(44 * s, 40 * s, x, 51 * s, z, 90, 0, 'background:#3B2E22;border-radius:50%');
    // 枝干
    o += F(7 * s, 40 * s, x, 72 * s, z, 0, 0, 'background:#4E6B38;border-radius:3px');
    // 叶片：绕中心一圈，越靠外越低
    const cols = ['#3E6B33', '#4C7C3C', '#356029', '#578B44'];
    for (let i = 0; i < 8; i++) {
      const ang = i * 45;
      const rad = ang * Math.PI / 180;
      const rr = 20 * s;
      const cx = x + Math.sin(rad) * rr;
      const cz = z + Math.cos(rad) * rr;
      const cy = (92 + (i % 3) * 9) * s;
      o += `<i class="r3f" style="width:${40 * s}px;height:${58 * s}px;` +
        `transform:translate3d(${(cx - 20 * s).toFixed(1)}px,${(-cy).toFixed(1)}px,${cz.toFixed(1)}px)` +
        ` rotateY(${ang}deg) rotateZ(${(i % 2 ? -18 : 16)}deg);` +
        `background:radial-gradient(ellipse at 50% 82%,${cols[i % 4]} 0%,${shade(cols[i % 4], .7)} 76%);` +
        `border-radius:54% 54% 44% 44% / 68% 68% 32% 32%;` +
        `box-shadow:inset 0 -8px 12px rgba(0,0,0,.28);backface-visibility:visible"></i>`;
    }
    // 中间两片立起来的
    o += F(34 * s, 52 * s, x, 128 * s, z, 0, 30,
      'background:radial-gradient(ellipse at 50% 80%,#4C7C3C,#2B4C21 78%);' +
      'border-radius:54% 54% 44% 44% / 68% 68% 32% 32%;backface-visibility:visible');
    return o;
  }

  /** 墙上的画/海报：外框 + 画面 + 一条高光，让白墙不至于空 */
  function poster(w, h, x, y, z, ry, art) {
    return F(w + 10, h + 10, x, y, z, 0, ry,
      'background:#2A2A2C;border-radius:3px;box-shadow:0 3px 10px rgba(0,0,0,.35)') +
      F(w, h, x, y, z, 0, ry, art);
  }

  /** 挂钟：表盘 + 时针分针 */
  function clock(x, y, z, ry) {
    return F(52, 52, x, y, z, 0, ry,
      'background:radial-gradient(circle at 42% 36%,#FBFAF7,#D9D6CE);border-radius:50%;' +
      'box-shadow:0 0 0 4px #2A2D31,0 4px 12px rgba(0,0,0,.3)') +
      F(3, 15, x, y + 7, z, 0, ry, 'background:#2A2D31;border-radius:2px') +
      F(2.5, 20, x + 8, y + 1, z, 0, ry, 'background:#C0483A;border-radius:2px') +
      F(6, 6, x, y, z, 0, ry, 'background:#2A2D31;border-radius:50%');
  }

  /** 木格栅饰面墙：一条条竖向木条，用明暗差做出厚度 */
  function slatWall(w, h, x, y, z, ry) {
    return F(w, h, x, y, z, 0, ry,
      'background:' +
      'repeating-linear-gradient(90deg,' +
      'rgba(0,0,0,.30) 0 2px,rgba(255,255,255,.10) 2px 4px,' +
      'rgba(150,110,70,.95) 4px 18px,rgba(120,86,54,.95) 18px 20px,' +
      'rgba(0,0,0,.30) 20px 22px),' +
      'linear-gradient(180deg,#8A6242,#6F4E34)');
  }

  /** 落地窗：玻璃 + 窗框 + 天光（含室内一侧的亮边） */
  function windowWall(w, h, x, y, z, ry, mullions) {
    const n = mullions || 4;
    const step = (100 / n).toFixed(2);
    return F(w, h, x, y, z, 0, ry,
      'background:' +
      `repeating-linear-gradient(90deg,rgba(58,62,66,.92) 0 3px,transparent 3px ${step}%),` +
      'repeating-linear-gradient(0deg,rgba(58,62,66,.92) 0 3px,transparent 3px 50%),' +
      'linear-gradient(200deg,#FBFDFF 0%,#DCEEFB 34%,#BCDAEF 66%,#DDEFFA 100%);' +
      'box-shadow:inset 0 0 0 3px rgba(58,62,66,.9),inset 0 0 90px rgba(255,255,255,.75)');
  }

  /** 立在场景里的文字牌（始终朝向相机） */
  function label(text, x, y, z, color) {
    return `<b class="r3lab" style="transform:translate3d(${x}px,${y}px,${z}px) rotateY(var(--nyaw,0deg)) translate(-50%,-50%);` +
      `color:${color || '#fff'}">${text}</b>`;
  }

  /* -------------------------------------------------------- 家具构件 */

  function treadmill(x, z, tint) {
    const belt = 'background:' +
      'repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 2px,transparent 2px 5px),' +
      'linear-gradient(180deg,#2A3036,#15191D)';
    return shadow(120, 210, x, z, .46) +
      box(90, 22, 190, x, 0, z, '#2F373E') +                    // 底座
      box(80, 6, 150, x, 22, z - 6, '#1A1F24') +                // 跑带
      F(80, 150, x, 29, z - 6, 90, 0, belt) +                   // 跑带纹理
      F(96, 128, x, 62, z - 92, 0, 0,
        'background:linear-gradient(100deg,#4E5A64,#2C343B 55%,#586570);border-radius:5px') +
      box(92, 120, 12, x, 24, z - 98, tint) +                   // 立柱
      box(96, 14, 30, x, 142, z - 100, '#242A31') +             // 控制台
      F(54, 24, x, 150, z - 114, 0, 0,
        'background:linear-gradient(160deg,#0B3A4E,#071E29);border-radius:3px;' +
        'box-shadow:0 0 16px ' + tint + ',inset 0 0 10px rgba(120,220,255,.35)') +
      F(56, 5, x, 40, z + 96, 0, 0, 'background:#59636C;border-radius:2px');
  }

  /** 深蹲架：四立柱 + 顶部横梁 + 杠铃（带杠铃片） */
  function squatRack(x, z, color) {
    const post = (px, pz) => box(16, 236, 16, px, 0, pz, color, {
      front: 'background:linear-gradient(90deg,#3A4148,#565F68 40%,#2B3137)'
    });
    const plate = (px, r) => F(r * 2, r * 2, px, 152, z, 0, 90,
      'background:radial-gradient(circle at 40% 34%,#4E5761,#22282E 68%,#12161A);' +
      `border-radius:50%;border:3px solid #101418;box-shadow:0 0 0 2px rgba(255,255,255,.06)`);
    let s = shadow(220, 190, x, z, .44);
    s += post(x - 62, z - 42) + post(x + 62, z - 42) + post(x - 62, z + 42) + post(x + 62, z + 42);
    s += box(140, 12, 12, x, 228, z - 42, '#8D97A1') + box(140, 12, 12, x, 228, z + 42, '#8D97A1');
    s += box(12, 10, 96, x - 62, 228, z, '#8D97A1') + box(12, 10, 96, x + 62, 228, z, '#8D97A1');
    // 杠铃杆 + 两端杠铃片
    s += box(300, 7, 7, x, 152, z, '#CFD8E0');
    s += plate(x - 96, 24) + plate(x + 96, 24) + plate(x - 74, 20) + plate(x + 74, 20);
    s += box(170, 8, 112, x, 0, z, '#262C31');
    s += F(170, 112, x, 8, z, 90, 0,
      'background:repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 3px,transparent 3px 9px),#22272C');
    return s;
  }

  function bench(x, z, color) {
    return shadow(80, 150, x, z, .4) +
      box(44, 34, 116, x, 0, z, '#262C31') +
      F(52, 128, x, 40, z, 90, 0,
        'background:linear-gradient(180deg,' + shade(color, 1.35) + ',' + color + ' 55%,' + shade(color, .8) + ');' +
        'border-radius:8px;box-shadow:inset 0 2px 6px rgba(255,255,255,.25),0 4px 10px rgba(0,0,0,.3)') +
      box(52, 13, 128, x, 34, z, color) +
      box(56, 8, 26, x, 0, z - 62, '#3A424A') +
      box(56, 8, 26, x, 0, z + 62, '#3A424A');
  }

  function dumbbellRack(x, z) {
    let s = shadow(240, 100, x, z, .4);
    // 双层钢架
    s += box(210, 12, 62, x, 44, z, '#3C444B', {
      front: 'background:linear-gradient(180deg,#4C565F,#333B42)'
    });
    s += box(210, 12, 62, x, 88, z, '#3C444B', {
      front: 'background:linear-gradient(180deg,#525C65,#39424A)'
    });
    s += box(12, 96, 12, x - 100, 0, z - 22, '#2E353B');
    s += box(12, 96, 12, x + 100, 0, z - 22, '#2E353B');
    s += box(12, 96, 12, x - 100, 0, z + 22, '#2E353B');
    s += box(12, 96, 12, x + 100, 0, z + 22, '#2E353B');
    // 哑铃：手柄朝外（沿 z），两端杠铃片正面朝观众，一眼能认出是哑铃
    const row = (y, n, dx0) => {
      let o = '';
      for (let i = 0; i < n; i++) {
        const dx = x + dx0 + i * 30;
        o += box(13, 13, 44, dx, y, z, '#1F2429');
        o += F(30, 30, dx, y + 7, z + 22, 0, 0,
          'background:radial-gradient(circle at 38% 34%,#59636E,#15191D 72%);border-radius:50%;' +
          'box-shadow:0 0 0 2px #0E1215');
        o += F(30, 30, dx, y + 7, z - 22, 0, 180,
          'background:radial-gradient(circle at 38% 34%,#4A545E,#111518 72%);border-radius:50%');
        o += box(17, 17, 6, dx, y + 5, z + 26, '#8A949D');
      }
      return o;
    };
    s += row(56, 6, -84);
    s += row(100, 6, -84);
    return s;
  }

  function machine(x, z, color) {
    return shadow(190, 170, x, z, .42) +
      box(120, 30, 120, x, 0, z, '#333B42') +
      box(40, 150, 40, x + 30, 30, z - 20, color, {
        front: 'background:linear-gradient(90deg,' + shade(color, .8) + ',' + shade(color, 1.15) + ')'
      }) +
      box(110, 16, 40, x - 10, 120, z + 20, '#20262B') +
      box(90, 12, 90, x - 60, 30, z, '#59636C') +
      F(90, 90, x - 60, 36, z, 90, 0,
        'background:radial-gradient(circle at 50% 40%,#6B7680,#2A3137);border-radius:8px');
  }

  function lockerBank(x, z, n, color, face) {
    const f = face || 1;
    let s = box(n * 48, 190, 50, x, 0, z, color);
    for (let i = 0; i < n; i++) {
      const dx = f > 0 ? -((n * 48) / 2) + 24 + i * 48 : ((n * 48) / 2) - 24 - i * 48;
      s += F(44, 180, x + dx, 95, z + f * 26, 0, f > 0 ? 0 : 180,
        'background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(0,0,0,.06));border:1px solid rgba(0,0,0,.18);border-radius:2px');
      s += F(6, 16, x + dx + (f > 0 ? 14 : -14), 100, z + f * 27, 0, f > 0 ? 0 : 180, 'background:#C8CED4;border-radius:2px');
    }
    return s;
  }

  /** 淋浴间：玻璃隔断 + 花洒 + 地漏 + 长凳 */
  function showerStall(x, z, color) {
    const glass = 'background:linear-gradient(160deg,rgba(190,225,240,.5),rgba(150,200,220,.28));border:1px solid rgba(255,255,255,.6)';
    return F(110, 210, x - 55, 105, z, 0, 90, glass) +
      F(110, 210, x + 55, 105, z, 0, -90, glass) +
      F(110, 210, x, 105, z + 56, 0, 180,
        'background:linear-gradient(180deg,rgba(226,240,246,.96),rgba(196,216,226,.96));border:1px solid rgba(255,255,255,.7)') +
      F(110, 6, x, 4, z, 90, 0, 'background:#8FA3AE;border-radius:2px') +
      box(14, 200, 14, x - 48, 0, z - 52, '#D7DEE4') +
      F(26, 26, x - 34, 205, z - 48, 0, 0, 'background:radial-gradient(circle,#9FE8FF,#4FA8C8);border-radius:50%;box-shadow:0 0 14px rgba(120,220,255,.8)') +
      F(10, 10, x - 34, 168, z - 48, 0, 0, 'background:#B8C2CA;border-radius:50%');
  }

  /** 卫生间隔间：门 + 马桶 + 扶手 */
  function toiletStall(x, z) {
    return F(100, 200, x - 50, 100, z, 0, 90, 'background:linear-gradient(180deg,#F2ECE2,#DCD4C6);border:1px solid rgba(0,0,0,.06)') +
      F(100, 200, x + 50, 100, z, 0, -90, 'background:linear-gradient(180deg,#F2ECE2,#DCD4C6)') +
      F(100, 190, x, 95, z + 50, 0, 0, 'background:linear-gradient(180deg,#E8E0D2,#CFC5B4);border:1px solid rgba(0,0,0,.1)') +
      box(44, 42, 60, x, 0, z - 12, '#FDFDFB') +
      box(38, 6, 54, x, 42, z - 12, '#FFFFFF') +
      box(10, 26, 10, x + 34, 0, z - 30, '#C9D0D6');
  }

  function sinkCounter(x, z, face) {
    const f = face || 1;   // 1：镜面朝 +z；-1：镜面朝 -z
    return box(220, 80, 52, x, 0, z, '#E7DFD1') +
      box(240, 8, 62, x, 80, z, '#F6F2EA') +
      F(56, 40, x - 60, 84, z + f * 4, 0, f > 0 ? 0 : 180, 'background:radial-gradient(ellipse at 50% 40%,#FFFFFF,#D8DFE4);border-radius:50%') +
      F(56, 40, x + 60, 84, z + f * 4, 0, f > 0 ? 0 : 180, 'background:radial-gradient(ellipse at 50% 40%,#FFFFFF,#D8DFE4);border-radius:50%') +
      F(16, 30, x - 60, 108, z + f * 18, 0, f > 0 ? 0 : 180, 'background:#B9C2C8;border-radius:4px') +
      F(16, 30, x + 60, 108, z + f * 18, 0, f > 0 ? 0 : 180, 'background:#B9C2C8;border-radius:4px') +
      F(200, 90, x, 150, z + f * 22, 0, f > 0 ? 0 : 180, 'background:linear-gradient(180deg,rgba(220,240,250,.9),rgba(180,210,230,.75));border:3px solid #C6CED4;border-radius:3px');
  }

  function vending(x, z) {
    let s = shadow(160, 110, x, z, .38);
    s += box(120, 200, 80, x, 0, z, '#252B31', {
      front: 'background:linear-gradient(120deg,#333B42,#1E242A)'
    });
    s += F(100, 150, x, 110, z + 41, 0, 0,
      'background:linear-gradient(180deg,#0E3A4E,#0A2634);border-radius:4px;' +
      'box-shadow:inset 0 0 24px rgba(90,210,255,.35),0 0 18px rgba(80,200,255,.25)');
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        s += F(18, 26, x - 30 + c * 30, 60 + r * 34, z + 42, 0, 0,
          `background:linear-gradient(180deg,rgba(255,255,255,.35),rgba(255,255,255,0) 40%),` +
          `${['#FF7B54', '#4FC3F7', '#FFD54F', '#81C784'][(r + c) % 4]};border-radius:3px;opacity:.95`);
      }
    }
    // 玻璃反光：只留一条窄斜光，避免糊住货架
    s += F(30, 150, x - 26, 110, z + 43, 0, 0,
      'background:linear-gradient(100deg,rgba(255,255,255,.30),rgba(255,255,255,.06) 60%,rgba(255,255,255,0));' +
      'border-radius:3px');
    s += F(70, 16, x, 22, z + 42, 0, 0, 'background:#101418;border-radius:3px');
    s += F(120, 8, x, 208, z + 6, 90, 0, 'background:#3AE0B0;box-shadow:0 0 18px #3AE0B0;opacity:.9');
    return s;
  }

  function sofa(x, z, color) {
    const fabric = 'linear-gradient(180deg,' + shade(color, 1.22) + ',' + color + ' 62%,' + shade(color, .78) + ')';
    let s = shadow(250, 120, x, z, .34);
    s += box(220, 40, 90, x, 0, z, color);
    s += F(220, 90, x, 40, z, 90, 0, 'background:' + fabric + ';border-radius:10px');
    // 靠背
    s += box(220, 70, 22, x, 40, z - 34, shade(color, 0.92), {
      front: 'background:' + fabric + ';border-radius:8px 8px 0 0'
    });
    // 扶手
    s += box(24, 58, 90, x - 110, 0, z, shade(color, 0.96));
    s += box(24, 58, 90, x + 110, 0, z, shade(color, 0.96));
    // 坐垫 + 靠垫
    for (let i = -1; i <= 1; i++) {
      s += F(66, 84, x + i * 70, 44, z + 4, 90, 0,
        'background:' + fabric + ';border-radius:12px;' +
        'box-shadow:inset 0 2px 6px rgba(255,255,255,.28),0 3px 8px rgba(0,0,0,.18)');
      s += `<i class="r3f" style="width:58px;height:52px;` +
        `transform:translate3d(${(x + i * 70 - 29).toFixed(1)}px,${-62}px,${(z - 36).toFixed(1)}px) rotateX(-12deg);` +
        `background:${fabric};border-radius:12px 12px 14px 14px;` +
        `box-shadow:inset 0 3px 8px rgba(255,255,255,.3),0 3px 8px rgba(0,0,0,.2)"></i>`;
    }
    return s;
  }

  function coffeeTable(x, z) {
    return box(120, 8, 70, x, 36, z, '#B98A5A') +
      box(10, 36, 10, x - 50, 0, z - 26, '#8A6238') +
      box(10, 36, 10, x + 50, 0, z - 26, '#8A6238') +
      box(10, 36, 10, x - 50, 0, z + 26, '#8A6238') +
      box(10, 36, 10, x + 50, 0, z + 26, '#8A6238');
  }

  function ashtray(x, z) {
    return box(30, 110, 30, x, 0, z, '#4A525A') +
      F(46, 46, x, 114, z, 90, 0, 'background:radial-gradient(circle,#9AA4AE,#5A646E);border-radius:50%');
  }

  function yogaMat(x, z, color) {
    return mat(60, 150, x, z, color, 1) + box(60, 3, 150, x, 0, z, color);
  }

  function pingpong(x, z) {
    return box(180, 8, 100, x, 70, z, '#2E7D5B') +
      box(8, 70, 8, x - 80, 0, z - 40, '#5A646E') +
      box(8, 70, 8, x + 80, 0, z - 40, '#5A646E') +
      box(8, 70, 8, x - 80, 0, z + 40, '#5A646E') +
      box(8, 70, 8, x + 80, 0, z + 40, '#5A646E') +
      F(4, 100, x, 90, z, 0, 0, 'background:rgba(255,255,255,.85)');
  }

  /* ---------------- 附楼装配 ---------------- */

  /** 门洞上方的过梁：从 y0 起、高 h 的一段墙。
   *  不能直接用 wall()——box() 的 yBase 只适合"落地家具"，抬起来的墙会被算低一截。 */
  function lintel(w, x, z, color, y0, h) {
    y0 = y0 === undefined ? 256 : y0;
    h = h || (H - y0);
    const cy = y0 + h / 2;
    return F(w, h, x, cy, z + 6, 0, 0, 'background:' + color) +
      F(w, h, x, cy, z - 6, 0, 180, 'background:' + shade(color, .9));
  }

  /** 南侧卫浴附楼：门厅居中，女区在左、男区在右，各自「更衣 → 淋浴 / 卫生间」
   *  尺寸：附楼 2800 × 800（z 800..1600），门厅宽 520，男女各 1140；
   *  每个区前半段是更衣室（1140×320，z 800..1120），后半段被 x=±1160 隔成
   *  淋浴间（240 宽，靠外侧）和卫生间（900 宽，靠门厅）。
   *
   *  房间精确边界（x 向右，z 向里，z 越大越靠南入口）：
   *    · 门厅       x -260..260    z 800..1600
   *    · 女更衣室   x -1400..-260  z 800..1120
   *    · 女淋浴间   x -1400..-1160 z 1120..1600   （240 × 480）
   *    · 女卫生间   x -1160..-260  z 1120..1600   （900 × 480）
   *    · 男更衣室   x 260..1400   z 800..1120
   *    · 男卫生间   x 260..1160   z 1120..1600   （900 × 480）
   *    · 男淋浴间   x 1160..1400  z 1120..1600   （240 × 480）
   *
   *  朝向约定（ry）：0 面朝 -z（北/大厅），90 面朝 +x（东），-90 面朝 -x（西），
   *                 180 面朝 +z（南/入口）。家具「面朝」= 使用者站立方向。 */
  function annex() {
    const toneF = '#C9577A', toneM = '#2F72A8';
    const HX = 1400;                        // 附楼半宽
    let s = '';

    /* ---------- 地面 / 天花 / 外墙 ---------- */
    s += F(HX * 2, 800, 0, 0, 1200, 90, 0, LOBBY_FLOOR);
    s += F(HX * 2, 800, 0, -H, 1200, -90, 0,
      'background:' +
      'repeating-linear-gradient(90deg,rgba(255,255,255,.06) 0 2px,transparent 2px 120px),' +
      'repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 2px,transparent 2px 120px),' +
      'radial-gradient(ellipse at 50% 58%,#7F878F 0%,#5A626A 54%,#3D444B 100%)');
    s += wall(12, H, 800, -HX, 0, 1200, '#EFE7DA');
    s += wall(12, H, 800, HX, 0, 1200, '#EFE7DA');
    // 南外墙：中间 336 宽入口
    s += wall(1232, H, 12, -784, 0, 1594, '#EFE7DA');
    s += wall(1232, H, 12, 784, 0, 1594, '#EFE7DA');
    s += lintel(336, 0, 1594, '#EFE7DA');

    /* ---------- 与大厅之间：中间 520 宽门洞 ---------- */
    s += wall(1140, H, 12, -830, 0, 800, '#EFE7DA');
    s += wall(1140, H, 12, 830, 0, 800, '#EFE7DA');
    s += lintel(520, 0, 800, '#EFE7DA');

    /* ---------- 走廊墙 x=±260：更衣门 860..980、卫生间门 1330..1450 ---------- */
    [-1, 1].forEach(d => {
      s += wall(12, H, 60, d * 260, 0, 830, '#EFE7DA');     // 800..860
      s += wall(12, H, 350, d * 260, 0, 1155, '#EFE7DA');   // 980..1330
      s += wall(12, H, 150, d * 260, 0, 1525, '#EFE7DA');   // 1450..1600
    });

    /* ---------- 更衣室 / 湿区 隔墙 z=1120：淋浴门 1240..1360 ---------- */
    // 每个区：z=1120 处有一道横墙，把前半段（更衣）和后半段（淋浴+卫生间）分开。
    // 横墙上留两个门洞：一个通淋浴间（靠外侧 1240..1360），一个通卫生间（靠门厅）。
    // 更简单：横墙只在 x=-1160 与 x=1160 之外留淋浴门，中间靠走廊墙处留卫生间门。
    [-1, 1].forEach(d => {
      // 淋浴间一侧的门洞：贴外侧墙，留 120 宽（z 1180..1300）
      s += wall(12, H, 60, d * 1380, 0, 1120, '#EFE7DA');   // z 1090..1150（外侧短墙）
      s += wall(12, H, 350, d * 1380, 0, 1295, '#EFE7DA');  // z 1120..1470（中间段）
      s += wall(12, H, 130, d * 1380, 0, 1535, '#EFE7DA');  // z 1470..1600（南段）
    });
    // 卫生间与更衣室之间：不设横墙，卫生间门就开在走廊墙 x=±260 上（1330..1450），
    // 淋浴间则通过 x=±1160 隔墙上的门（z 1180..1300）进入。

    /* ---------- 淋浴间 / 卫生间 隔墙 x=±1160 ---------- */
    // 这道竖墙把后半段分成「淋浴间（外侧 240）」和「卫生间（内侧 900）」。
    // 竖墙 z 从 1120 到 1600，中间留淋浴门（z 1180..1300）。
    s += wall(12, H, 60, -1160, 0, 1150, '#EFE7DA');        // 1120..1180
    s += wall(12, H, 240, -1160, 0, 1420, '#EFE7DA');       // 1300..1540
    s += wall(12, H, 60, -1160, 0, 1570, '#EFE7DA');        // 1540..1600
    s += wall(12, H, 60, 1160, 0, 1150, '#EFE7DA');
    s += wall(12, H, 240, 1160, 0, 1420, '#EFE7DA');
    s += wall(12, H, 60, 1160, 0, 1570, '#EFE7DA');

    /* ---------- 分区地面 ---------- */
    const wood = 'background-color:#9A7247;background-image:' +
      'repeating-linear-gradient(90deg,rgba(0,0,0,.18) 0 2px,transparent 2px 52px),' +
      'repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 1px,transparent 1px 8px),' +
      'linear-gradient(96deg,#A87C4E,#96693F 52%,#855A35);';
    s += F(1140, 320, -830, -1.2, 960, 90, 0, wood);   // 女更衣
    s += F(1140, 320, 830, -1.2, 960, 90, 0, wood);    // 男更衣
    s += F(240, 480, -1280, -1.2, 1360, 90, 0, WET_FLOOR);  // 女淋浴
    s += F(900, 480, -710, -1.2, 1360, 90, 0, WET_FLOOR);   // 女卫
    s += F(240, 480, 1280, -1.2, 1360, 90, 0, WET_FLOOR);   // 男淋浴
    s += F(900, 480, 710, -1.2, 1360, 90, 0, WET_FLOOR);    // 男卫

    /* ---------- 门厅：入口玻璃门 / 地垫 / 家具 ---------- */
    s += F(150, 236, -86, 118, 1588, 0, 0,
      'background:linear-gradient(180deg,rgba(214,240,252,.8),rgba(170,206,224,.55));border:3px solid #AAB5BD;border-radius:3px');
    s += F(150, 236, 86, 118, 1588, 0, 0,
      'background:linear-gradient(180deg,rgba(214,240,252,.8),rgba(170,206,224,.55));border:3px solid #AAB5BD;border-radius:3px');
    s += F(4, 60, -4, 110, 1588, 0, 0, 'background:#8E979E;border-radius:2px');
    s += F(4, 60, 4, 110, 1588, 0, 0, 'background:#8E979E;border-radius:2px');
    s += F(260, 120, 0, -2, 1520, 90, 0,
      'background:repeating-linear-gradient(90deg,#2E343A 0 12px,#3A4148 12px 24px);border-radius:5px');
    s += label('入口', 0, -252, 1520, '#FFD86B');
    // 门厅长椅 + 绿植 + 自助台 + 香薰
    s += benchSmall(-150, 1200, 170);
    s += plant(200, 1200, 1.05);
    s += plant(-200, 1440, .9);
    s += box(120, 96, 50, 170, 0, 960, '#B98A5A', {
      front: 'background:linear-gradient(180deg,#C99A64,#A97A48)'
    });
    s += F(120, 6, 170, 97, 960, 90, 0, 'background:#E4C79A;border-radius:3px');
    s += aromaStand(170, 100, 938, 0);
    s += box(54, 150, 40, -200, 0, 920, '#DDE3E8');
    s += F(44, 60, -200, 130, 898, 0, 0, 'background:linear-gradient(180deg,#CFE6F2,#A9C6D6);border-radius:4px');
    // 门洞上方吊一块指示牌：进门和站在厅里都看得见
    s += F(6, 70, -160, 292, 830, 0, 0, 'background:#6E767E');
    s += F(6, 70, 160, 292, 830, 0, 0, 'background:#6E767E');
    s += F(440, 84, 0, 236, 830, 0, 0,
      'background:linear-gradient(160deg,#3A4750,#1E272E);border-radius:9px;' +
      'box-shadow:0 8px 20px rgba(0,0,0,.32),inset 0 0 0 2px rgba(255,255,255,.08)');
    s += label('← 女更衣 · 女卫生间', -120, -236, 824, '#F7B6C9');
    s += label('男更衣 · 男卫生间 →', 120, -236, 824, '#9ECBF0');

    /* ============ 女更衣室（x -1400..-260，z 800..1120） ============ */
    s += lockerBank(-760, 828, 8, toneF, 1);       // 储物柜靠北墙
    s += benchSmall(-760, 1010, 440);              // 长凳在柜前
    s += F(210, 230, -900, 116, 1128, 0, 180,      // 全身镜（挂南墙 z=1128，朝北）
      'background:linear-gradient(180deg,rgba(226,244,252,.94),rgba(170,200,218,.8));' +
      'border:3px solid #C8C2B4;border-radius:3px;box-shadow:inset 0 0 24px rgba(255,255,255,.55)');
    s += box(90, 40, 34, -380, 0, 1050, '#B98A5A');   // 拖鞋架
    s += F(70, 18, -380, 40, 1050, 90, 0, 'background:#D9C7A8;border-radius:3px');
    s += F(46, 14, -1300, 2, 900, 90, 0, 'background:linear-gradient(180deg,#E9EEF2,#C3CDD4);border-radius:6px');  // 体重秤
    s += binBox(-330, 1060, .9);
    s += plant(-1330, 1040, .85);
    s += aromaStand(-1330, 78, 890, 0);

    /* ============ 女淋浴间（x -1400..-1160，z 1120..1600） ============ */
    // 4 个淋浴位沿 z 排，靠外侧墙（x=-1390 附近），面朝 +x（朝卫生间方向）
    s += showerBay(-1330, 1200, 90, toneF);
    s += showerBay(-1330, 1312, 90, toneF);
    s += showerBay(-1330, 1424, 90, toneF);
    s += showerBay(-1330, 1536, 90, toneF);
    s += benchSmall(-1260, 1150, 150);             // 淋浴间入口处换鞋长凳
    s += F(56, 150, -1190, 96, 1440, 0, -90,        // 置物柜（贴 x=-1160 隔墙，朝 -x）
      'background:linear-gradient(180deg,#D9E2E8,#AEBAC2);border-radius:4px');
    s += footWash(-1230, 1550);                    // 洗脚池（靠南墙角落）

    /* ============ 女卫生间（x -1160..-260，z 1120..1600） ============ */
    // 12 个单间：南北两排面对面，北排 z 1132、南排 z 1576，中间过道
    s += stallRows(-710, 1132, 1576, 6, toneF);
    // 洗手台：贴走廊墙（x=-260），面朝 -x（朝房间内）
    s += sinkRun(-266, 1226, 180, 2, -90);
    // 化妆台：贴南墙（z=1600），面朝 +z（朝北、朝房间内）
    s += vanityTable(-340, 1548, 0);
    // 洗脚池：贴西墙（x=-1160 附近，靠北）
    s += footWash(-1140, 1180);
    // 清洁工具间：贴西墙靠南，开口朝东（+x）
    s += mopRoom(-1140, 1520, 120, 130, 1, toneF);
    s += plant(-280, 1160, .8);
    s += binBox(-1040, 1420, .75);
    s += binBox(-1000, 1120, .7);

    /* ============ 男更衣室（x 260..1400，z 800..1120） ============ */
    s += lockerBank(760, 828, 8, toneM, 1);
    s += benchSmall(760, 1010, 440);
    s += F(210, 230, 900, 116, 1128, 0, 180,
      'background:linear-gradient(180deg,rgba(226,244,252,.94),rgba(170,200,218,.8));' +
      'border:3px solid #C8C2B4;border-radius:3px;box-shadow:inset 0 0 24px rgba(255,255,255,.55)');
    s += box(90, 40, 34, 380, 0, 1050, '#B98A5A');
    s += F(70, 18, 380, 40, 1050, 90, 0, 'background:#D9C7A8;border-radius:3px');
    s += F(46, 14, 1300, 2, 900, 90, 0, 'background:linear-gradient(180deg,#E9EEF2,#C3CDD4);border-radius:6px');
    s += binBox(330, 1060, .9);
    s += plant(1330, 1040, .85);
    s += aromaStand(1330, 78, 890, 0);

    /* ============ 男淋浴间（x 1160..1400，z 1120..1600） ============ */
    s += showerBay(1330, 1200, -90, toneM);
    s += showerBay(1330, 1312, -90, toneM);
    s += showerBay(1330, 1424, -90, toneM);
    s += showerBay(1330, 1536, -90, toneM);
    s += benchSmall(1260, 1150, 150);
    s += F(56, 150, 1190, 96, 1440, 0, 90,
      'background:linear-gradient(180deg,#D9E2E8,#AEBAC2);border-radius:4px');
    s += footWash(1230, 1550);

    /* ============ 男卫生间（x 260..1160，z 1120..1600） ============ */
    // 6 坑位（两排面对面）+ 6 站立式小便池
    s += stallRows(710, 1132, 1576, 6, toneM);
    // 小便池：贴东隔墙（x=1160），面朝 -x（朝房间内），沿 z 排 6 个
    for (let i = 0; i < 6; i++) {
      s += urinal(1156, 1180 + i * 50, -90);
    }
    // 小便池隔板（每两格一块）
    s += F(40, 190, 1128, 95, 1255, 0, 0, 'background:#DCE3E8;border-radius:2px');
    s += F(40, 190, 1128, 95, 1405, 0, 0, 'background:#DCE3E8;border-radius:2px');
    // 洗手台：贴走廊墙（x=260），面朝 +x（朝房间内）
    s += sinkRun(266, 1226, 180, 2, 90);
    // 洗脚池：贴东隔墙（x=1160 附近，靠北）
    s += footWash(1140, 1180);
    // 清洁工具间：贴东隔墙靠南，开口朝西（-x）
    s += mopRoom(1140, 1520, 120, 130, -1, toneM);
    s += plant(280, 1160, .8);
    s += aromaStand(280, 84, 1490, 0);
    s += binBox(1040, 1420, .75);

    /* ---------- 门帘 + 门牌 ---------- */
    // 更衣室门（走廊墙上）
    s += doorCurtain(-260, 920, 120, 90, '#E7C6D2', toneF);
    s += doorSign(-253, 920, 90, '女更衣室', toneF);
    s += doorCurtain(-260, 1390, 120, 90, '#E7C6D2', toneF);
    s += doorSign(-253, 1390, 90, '女卫生间', toneF);
    // 淋浴间门（x=-1160 隔墙上，朝 +x）
    s += doorCurtain(-1154, 1240, 120, -90, '#E7C6D2', toneF);
    s += doorSign(-1147, 1240, -90, '女淋浴间', toneF);

    s += doorCurtain(260, 920, 120, -90, '#BFD6EA', toneM);
    s += doorSign(253, 920, -90, '男更衣室', toneM);
    s += doorCurtain(260, 1390, 120, -90, '#BFD6EA', toneM);
    s += doorSign(253, 1390, -90, '男卫生间', toneM);
    s += doorCurtain(1154, 1240, 120, 90, '#BFD6EA', toneM);
    s += doorSign(1147, 1240, 90, '男淋浴间', toneM);

    /* ---------- 灯光 ---------- */
    const lamp = (x, z, w) => pool(w || 420, w || 420, x, z, .24) +
      F(150, 40, x, -H + 16, z, 90, 0,
        'background:linear-gradient(90deg,#FFF6D8,#FFFFFF,#FFF6D8);border-radius:6px;' +
        'box-shadow:0 0 50px 12px rgba(255,242,206,.45)');
    [[0, 980], [0, 1400], [-830, 960], [-830, 1400], [-710, 1240], [-710, 1480],
      [-1280, 1200], [-1280, 1480],
      [830, 960], [830, 1400], [710, 1240], [710, 1480],
      [1280, 1200], [1280, 1480]]
      .forEach(p => { s += lamp(p[0], p[1], 340); });

    return s;
  }


  /* -------------------------------------------------------- 场景装配 */

  /** 训练区器械：按房间类型换一批 */
  function equipment(scene) {
    let s = '';
    if (scene === 'strength') {
      s += squatRack(-960, -420, '#B8433A') + squatRack(-760, -420, '#B8433A');
      s += bench(-1060, -160, '#4A5560') + bench(-860, -160, '#4A5560') + bench(-660, -160, '#4A5560');
      s += dumbbellRack(-980, 60);
      s += machine(-560, 40, '#4C9FDC');
      s += mat(520, 420, -880, -180, 'rgba(40,44,50,.55)', 1);
    } else if (scene === 'cardio') {
      for (let i = 0; i < 6; i++) s += treadmill(-1080 + i * 118, -430, '#4C9FDC');
      for (let i = 0; i < 4; i++) s += treadmill(-1020 + i * 130, -120, '#4FBF9F');
      s += mat(560, 460, -900, -280, 'rgba(40,44,50,.5)', 1);
      s += machine(-560, 90, '#F0743A');
    } else if (scene === 'private') {
      s += bench(-1000, -200, '#9A7ED0') + bench(-780, -200, '#9A7ED0');
      s += dumbbellRack(-900, 60);
      s += machine(-620, -60, '#9A7ED0');
      s += mat(620, 420, -880, -120, 'rgba(155,128,200,.22)', 1);
    } else if (scene === 'group') {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 5; c++) {
          s += yogaMat(-1080 + c * 78, -420 + r * 110, ['#F0743A', '#4C9FDC', '#8BCE69', '#9A7ED0'][r]);
        }
      }
      s += box(240, 14, 60, -880, 240, -520, '#1B2026');
      s += F(300, 170, -880, 150, -528, 0, 0, 'background:linear-gradient(180deg,#DDEBF5,#B9D4E8);border-radius:4px;opacity:.95');
    } else if (scene === 'yoga') {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          s += yogaMat(-1040 + c * 80, -380 + r * 120, '#4FBF9F');
        }
      }
      s += box(180, 90, 50, -560, 0, -420, '#C8A97E');
      s += mat(560, 480, -880, -240, 'rgba(79,191,159,.18)', 1);
    } else if (scene === 'stretch') {
      s += bench(-1020, -220, '#8BCE69') + bench(-820, -220, '#8BCE69');
      s += box(200, 60, 70, -980, 0, 40, '#6B7A85');
      s += mat(520, 360, -880, -120, 'rgba(139,206,105,.22)', 1);
      s += box(24, 200, 24, -620, 0, -300, '#C9D2DA');
    } else if (scene === 'ball') {
      s += pingpong(-980, -380) + pingpong(-980, 0);
      s += box(220, 80, 120, -620, 0, -300, '#2E6B4F');
      s += mat(600, 520, -900, -180, 'rgba(199,125,187,.16)', 1);
    }
    return s;
  }

  /* ======================================================================
     卫浴附楼（V1.4 重做）
     ----------------------------------------------------------------------
     布局按真实健身房来：大厅南侧接一段独立附楼，中间是门厅，
     往左是女区、往右是男区，两侧各自「更衣 → 淋浴 / 卫生间」，
     男女卫生间分居门厅两端（不再并排贴在一起），中间隔着门厅与两道墙。
     卫生间与淋浴间是两间独立的房间，门口各挂布帘 + 门牌。
     ====================================================================== */

  /* ---------------- 湿区材料 ---------------- */
  const WET_FLOOR = 'background-color:#DCD6CA;background-image:' +
    'repeating-linear-gradient(0deg,rgba(120,112,96,.16) 0 1px,transparent 1px 26px),' +
    'repeating-linear-gradient(90deg,rgba(120,112,96,.16) 0 1px,transparent 1px 26px),' +
    'radial-gradient(ellipse at 42% 32%,#F4F0E7,#DCD5C8 64%,#C7BFB0 100%)';
  const LOBBY_FLOOR = 'background-color:#CFC6B6;background-image:' +
    'repeating-linear-gradient(45deg,rgba(255,255,255,.16) 0 2px,transparent 2px 26px),' +
    'repeating-linear-gradient(-45deg,rgba(120,108,92,.10) 0 2px,transparent 2px 26px),' +
    'radial-gradient(ellipse at 50% 26%,#E8E1D4,#CFC6B6 70%,#B7AEA0 100%)';

  /** 沿法线偏移，避免贴面共面闪烁 */
  function nudge(x, z, ry, d) {
    const r = ry * Math.PI / 180;
    return [x + Math.sin(r) * d, z + Math.cos(r) * d];
  }

  /* ---------------- 门帘 / 门牌 / 指示牌 ---------------- */

  /** 布帘：轨道 + 两片垂帘 + 束带。中间留 6% 缝，既挡住内部又留一点透气感 */
  function doorCurtain(x, z, w, ry, color, tone) {
    const r = ry * Math.PI / 180;
    const ux = Math.cos(r), uz = -Math.sin(r);
    const at = u => [x + u * ux, z + u * uz];
    const fold = 'background:' +
      'repeating-linear-gradient(90deg,rgba(255,255,255,.5) 0 4px,rgba(0,0,0,.055) 4px 8px,rgba(255,255,255,.16) 8px 14px),' +
      'linear-gradient(180deg,' + shade(color, 1.06) + ',' + color + ' 72%,' + shade(color, .84) + ')';
    const pw = w * 0.46;
    const a = at(-(w / 2 - pw / 2 - 2));
    const b = at(w / 2 - pw / 2 - 2);
    return F(w + 26, 6, x, 236, z, 0, ry,
      'background:#8B8175;border-radius:3px;box-shadow:0 5px 12px rgba(0,0,0,.3)') +
      F(pw, 212, a[0], 118, a[1], 0, ry,
        fold + ';border-radius:4px 4px 7px 7px;opacity:.98;box-shadow:inset 0 -22px 26px rgba(0,0,0,.10)') +
      F(pw * .95, 206, b[0], 116, b[1], 0, ry,
        fold + ';border-radius:4px 4px 7px 7px;opacity:.98') +
      F(w + 4, 9, x, 104, z, 0, ry, 'background:' + tone + ';opacity:.9;border-radius:3px');
  }

  /** 门牌：白底描边牌子 + 朝相机的文字（挂在帘子上方） */
  function doorSign(x, z, ry, title, tone) {
    const p = nudge(x, z, ry, 3);
    return F(132, 40, x, 268, z, 0, ry,
      'background:linear-gradient(180deg,#FFFFFF,#F4EEE2);border:2px solid ' + tone + ';' +
      'border-radius:7px;box-shadow:0 6px 16px rgba(0,0,0,.3)') +
      label(title, p[0], -268, p[1], tone);
  }

  /** 墙面指示牌（门厅里指向男女区） */
  function guideSign(x, z, ry, lines) {
    let s = F(320, 120, x, 190, z, 0, ry,
      'background:linear-gradient(160deg,#2E3A44,#1B242B);border-radius:8px;' +
      'box-shadow:0 8px 22px rgba(0,0,0,.35),inset 0 0 0 2px rgba(255,255,255,.08)');
    s += F(300, 2, x, 214, z, 0, ry, 'background:rgba(255,255,255,.22)');
    const p = nudge(x, z, ry, 3);
    lines.forEach((ln, i) => {
      s += label(ln.t, p[0] + (ln.dx || 0), -(206 - i * 44), p[1], ln.c || '#FFFFFF');
    });
    return s;
  }

  /* ---------------- 洁具 ---------------- */

  /** 蹲便器：白瓷盘 + 排水口 + 前端沿 */
  function squatPan(cx, cz) {
    return F(46, 64, cx, 2.2, cz, 90, 0,
      'background:radial-gradient(ellipse at 50% 44%,#FFFFFF 0 40%,#F2EFE6 64%,#DDD7C9 100%);' +
      'border-radius:11px 11px 13px 13px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.95),0 2px 7px rgba(0,0,0,.16)') +
      F(20, 11, cx, 2.7, cz + 17, 90, 0,
        'background:radial-gradient(ellipse,#3A3F44,#5A6268);border-radius:50%;opacity:.9') +
      F(40, 6, cx, 2.8, cz - 18, 90, 0,
        'background:rgba(255,255,255,.85);border-radius:50%');
  }

  /** 坐便器（无障碍隔间 / 女卫端头） */
  function seatPan(cx, cz, ry) {
    const r = ry === undefined ? 0 : ry;
    return box(40, 38, 54, cx, 0, cz, '#FBFBF7', { front: 'background:linear-gradient(180deg,#FFFFFF,#F0EDE4)' }) +
      F(42, 16, cx, 40, cz, 90, r, 'background:linear-gradient(180deg,#FFFFFF,#EDEAE2);border-radius:50%') +
      F(30, 12, cx, 40.6, cz, 90, r, 'background:radial-gradient(ellipse,#ECE8DE,#DCD6C8);border-radius:50%') +
      box(40, 52, 16, cx, 0, cz - 30, '#F6F4EE') +
      F(30, 20, cx, 56, cz - 30.5, 0, r + 180, 'background:linear-gradient(180deg,#E8E4D9,#D7D2C4);border-radius:3px');
  }

  /** 冲水板：墙上一块小面板 + 大小两个按键 */
  function flushPanel(cx, zWall, ry) {
    const a = nudge(cx, zWall, ry, 2);
    const b = nudge(cx - 6, zWall, ry, 3.6);
    const c = nudge(cx + 6, zWall, ry, 3.6);
    return F(30, 38, a[0], 100, a[1], 0, ry,
      'background:linear-gradient(180deg,#FFFFFF,#EDEAE1);border:1px solid #C7C0B0;' +
      'border-radius:4px;box-shadow:0 2px 5px rgba(0,0,0,.16)') +
      F(10, 10, b[0], 106, b[1], 0, ry, 'background:radial-gradient(circle at 40% 34%,#E2E8ED,#98A2AA);border-radius:50%') +
      F(10, 10, c[0], 106, c[1], 0, ry, 'background:radial-gradient(circle at 40% 34%,#E2E8ED,#98A2AA);border-radius:50%') +
      F(14, 3, a[0], 85, a[1], 0, ry, 'background:#C0483A;border-radius:2px;opacity:.8');
  }

  /**
   * 单个隔间
   * @param cx    隔间中心 x
   * @param zDoor 门所在 z
   * @param d     进深
   * @param f     -1 门朝 -z，+1 门朝 +z
   * @param opt   { w, seat, occupied }
   */
  function cubicle(cx, zDoor, d, f, opt) {
    opt = opt || {};
    const w = opt.w || 96;
    const zBack = zDoor - f * d;
    const zc = (zDoor + zBack) / 2;
    const ryBack = f < 0 ? 180 : 0;
    let s = '';
    // 背板
    s += F(w, 198, cx, 99, zBack, 0, ryBack,
      'background:linear-gradient(180deg,#F7F2E8,#E4DCCC)');
    // 便器
    s += opt.seat ? seatPan(cx, zc, 0) : squatPan(cx, zc + f * 4);
    // 冲水板 / 纸巾架 / 挂钩 / 小垃圾桶
    s += flushPanel(cx, zBack, ryBack);
    s += F(15, 12, cx + w / 2 - 16, 118, zBack - f * 3, 0, ryBack,
      'background:#BAC3C9;border-radius:3px');
    s += F(7, 26, cx - w / 2 + 6, 152, zc, 0, 90, 'background:#98A2AA;border-radius:3px');
    s += binBox(cx + w / 2 - 13, zc + f * 6, .5);
    // 门：铰链在左侧隔板（x 小端），向坑位内摆 84°，门洞敞开、门板斜靠在门洞内缘
    // 北排 f=1（门面朝 +z 过道，关闭 ry=180）；南排 f=-1（朝 -z 过道，关闭 ry=0）
    const doorClosed = f > 0 ? 180 : 0;
    const doorOpen = doorClosed + 84 * (f > 0 ? -1 : 1);   // 84° 打开后门板大致朝向坑位
    s += F(66, 182, cx - w / 2 + 4, 98, zDoor - f * 1, 0, doorOpen,
      'background:linear-gradient(180deg,#EFE8D9,#D8CFBA);border:1px solid rgba(0,0,0,.14);' +
      'border-radius:2px;box-shadow:inset -6px 0 10px rgba(0,0,0,.09)');
    // 门把手（门扇外沿中部）
    s += F(5, 15, cx - w / 2 + 34, 112, zDoor - f * 14, 0, doorClosed,
      'background:#AEB7BE;border-radius:2px');
    // 门锁指示：有人红 / 空闲绿（门框右上角）
    s += F(9, 9, cx + w / 2 - 8, 124, zDoor - f * 2, 0, ryBack,
      'background:radial-gradient(circle at 40% 34%,' +
      (opt.occupied ? '#FFB4A8,#C0483A' : '#B7EFC8,#3E9B63') + ');border-radius:50%');
    return s;
  }

  /** 6 组双向坑位 = 12 个小单间（女性卫生间） */
  function stallIsland(x, z, pods, tone) {
    const w = 96, d = 208;
    const totalW = pods * w;
    let s = '';
    s += shadow(totalW + 60, d + 60, x, z, .34);
    // 中央背靠背隔墙
    s += wall(totalW, 198, 6, x, 0, z, '#E7E0D0');
    // 每个 pod 两侧的隔板
    for (let i = 0; i <= pods; i++) {
      s += wall(6, 198, d, x - totalW / 2 + i * w, 0, z, '#EBE4D5');
    }
    // 顶部一圈封板，让隔间有"顶"而不是一根根柱子
    s += F(totalW + 14, d + 10, x, 198.5, z, 90, 0,
      'background:repeating-linear-gradient(90deg,#E2DAC9 0 94px,#CFC6B3 94px 100px);opacity:.98');
    for (let i = 0; i < pods; i++) {
      const cx = x - totalW / 2 + w / 2 + i * w;
      s += cubicle(cx, z - d / 2, d / 2, -1, { seat: i === pods - 1 });
      s += cubicle(cx, z + d / 2, d / 2, 1, { seat: i === 0 });
    }
    // 通道地面：防滑砖
    s += F(totalW + 30, d + 96, x, -1.1, z, 90, 0,
      'background:repeating-linear-gradient(0deg,rgba(255,255,255,.35) 0 12px,rgba(210,204,192,.5) 12px 24px);opacity:.5');
    return s;
  }

  /** 小便池（壁挂） */
  function urinal(x, z, ry) {
    const a = nudge(x, z, ry, 1);
    const b = nudge(x, z, ry, 3.4);
    const c = nudge(x, z, ry, 4);
    return F(48, 72, a[0], 112, a[1], 0, ry,
      'background:linear-gradient(180deg,#FFFFFF,#F3F0E8);' +
      'border-radius:8px 8px 30px 30px/8px 8px 46px 46px;' +
      'box-shadow:inset 0 -12px 18px rgba(0,0,0,.10),0 4px 10px rgba(0,0,0,.16)') +
      F(30, 36, b[0], 102, b[1], 0, ry,
        'background:radial-gradient(ellipse at 50% 74%,#FFFFFF,#E5E2D8 72%);border-radius:0 0 20px 20px') +
      F(17, 9, c[0], 152, c[1], 0, ry, 'background:#39424A;border-radius:2px') +
      F(5, 5, c[0], 152, c[1], 0, ry, 'background:#6FE0B0;border-radius:50%;opacity:.95');
  }

  /** 洗手台：台面 + n 个盆 + 龙头 + 镜子 + 灯带 + 纸巾/洗手液
   *  ry = 使用者面朝的方向（也就是墙的外法线），镜子在靠近墙的一侧 */
  function sinkRun(x, z, w, n, ry, opt) {
    opt = opt || {};
    const r = ry * Math.PI / 180;
    const ux = Math.cos(r), uz = -Math.sin(r);
    const nx = Math.sin(r), nz = Math.cos(r);
    const at = u => [x + u * ux, z + u * uz];
    const d = 54;
    let s = '';
    // 台面（水平面）
    s += F(w, d, x, 84, z, 90, 0,
      'background:linear-gradient(180deg,#FBF8F2,#EFE9DD);border-radius:4px;' +
      'box-shadow:0 5px 14px rgba(0,0,0,.14)');
    // 前挡板（朝房间一侧）
    s += F(w, 82, x - nx * 26, 41, z - nz * 26, 0, ry + 180,
      'background:linear-gradient(180deg,#F3EEE3,#E2DACA)');
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : -w / 2 + w / (n * 2) + i * (w / n);
      const p = at(u);
      s += F(46, 32, p[0] + nx * 2, 85, p[1] + nz * 2, 90, 0,
        'background:radial-gradient(ellipse at 50% 42%,#FFFFFF,#EDEAE1 68%,#DAD4C6 100%);' +
        'border-radius:50%;box-shadow:inset 0 0 0 2px rgba(255,255,255,.9)');
      s += F(9, 6, p[0] + nx * 12, 97, p[1] + nz * 12, 90, 0, 'background:#3C464E;border-radius:50%');
      s += F(7, 24, p[0] + nx * 14, 110, p[1] + nz * 14, 0, ry,
        'background:linear-gradient(180deg,#C9D2D8,#9FAAB2);border-radius:4px');
      s += F(9, 9, p[0] + nx * 14, 124, p[1] + nz * 14, 0, ry, 'background:#B9C2C8;border-radius:3px');
    }
    // 镜子 + 灯带（贴墙）
    s += F(w * .96, 92, x + nx * 20, 152, z + nz * 20, 0, ry + 180,
      'background:linear-gradient(180deg,rgba(226,244,252,.96),rgba(180,208,224,.86) 62%,rgba(120,148,166,.8));' +
      'border:3px solid #C8C2B4;border-radius:4px;box-shadow:inset 0 0 26px rgba(255,255,255,.6)');
    s += F(w * .96, 5, x + nx * 20, 202, z + nz * 20, 0, ry + 180,
      'background:linear-gradient(90deg,#FFF6D8,#FFFFFF,#FFF6D8);box-shadow:0 0 22px rgba(255,242,206,.8)');
    // 洗手液 + 纸巾 + 台下垃圾桶
    const sp = at(-w / 2 + 22);
    const tp = at(w / 2 - 26);
    s += F(14, 22, sp[0] + nx * 10, 106, sp[1] + nz * 10, 0, ry + 180,
      'background:linear-gradient(180deg,#FFFFFF,#E7E3D8);border-radius:5px');
    s += F(20, 26, tp[0] + nx * 10, 106, tp[1] + nz * 10, 0, ry + 180,
      'background:linear-gradient(180deg,#F7F4EC,#DED8C9);border-radius:3px');
    s += binBox(tp[0] - nx * 34, tp[1] - nz * 34, .8);
    return s;
  }

  /** 化妆台：台面 + 圆镜 + 补光灯 + 凳子 + 瓶瓶罐罐 */
  function vanityTable(x, z, ry) {
    const r = ry * Math.PI / 180;
    const nx = Math.sin(r), nz = Math.cos(r);
    let s = shadow(160, 70, x, z, .3);
    s += F(140, 12, x, 72, z, 90, 0,
      'background:linear-gradient(180deg,#FBF7EF,#EDE6D7);border-radius:5px;box-shadow:0 6px 16px rgba(0,0,0,.16)');
    s += F(140, 72, x - nx * 26, 36, z - nz * 26, 0, ry + 180,
      'background:linear-gradient(180deg,#F1EBDD,#DFD6C3)');
    // 圆镜 + 补光（贴墙）
    s += F(96, 96, x + nx * 18, 158, z + nz * 18, 0, ry + 180,
      'background:radial-gradient(circle at 42% 34%,#F6FCFF,#D7E6EF 62%,#AFC2CE);border-radius:50%;' +
      'box-shadow:0 0 0 5px #F3EDE0,0 0 0 7px #D9CFBA,0 0 30px rgba(255,244,214,.65)');
    s += F(104, 104, x + nx * 20, 158, z + nz * 20, 0, ry + 180,
      'background:radial-gradient(circle,rgba(255,244,214,0) 62%,rgba(255,244,214,.55) 74%,rgba(255,244,214,0) 86%);border-radius:50%');
    // 凳子（房间一侧）
    s += box(38, 44, 38, x - nx * 40, 0, z - nz * 40, '#C8A97E');
    s += F(44, 44, x - nx * 40, 46, z - nz * 40, 90, 0,
      'background:linear-gradient(180deg,#D9BE96,#B99567);border-radius:50%');
    // 瓶罐
    const cols = ['#F2A6B8', '#A9D3E8', '#F5D98B', '#C6B3E0'];
    for (let i = 0; i < 4; i++) {
      const px = x - 50 + i * 26, pz = z + nz * 6;
      s += F(11, 24 + (i % 2) * 8, px, 84 + (i % 2) * 4, pz, 0, ry + 180,
        'background:linear-gradient(180deg,' + cols[i] + ',' + shade(cols[i], .78) + ');border-radius:4px 4px 3px 3px;opacity:.95');
    }
    s += aromaStand(x + 46, 78, z + nz * 4, ry + 180);
    return s;
  }

  /** 台式香薰：木座 + 玻璃瓶 + 藤条 */
  function aromaStand(x, y, z, ry) {
    const r = ry === undefined ? 0 : ry;
    let s = F(22, 8, x, y + 4, z, 90, r, 'background:linear-gradient(180deg,#8A6A48,#6B4F34);border-radius:3px');
    s += F(15, 30, x, y + 22, z, 0, r,
      'background:linear-gradient(180deg,rgba(255,244,220,.92),rgba(226,196,150,.9));' +
      'border-radius:4px 4px 5px 5px;box-shadow:inset 0 -8px 10px rgba(180,140,90,.35)');
    for (let i = 0; i < 5; i++) {
      const ang = -28 + i * 14;
      s += `<i class="r3f" style="width:2px;height:34px;` +
        `transform:translate3d(${(x - 1).toFixed(1)}px,${(-(y + 46)).toFixed(1)}px,${z.toFixed(1)}px) ` +
        `rotateY(${r}deg) rotateZ(${ang}deg);background:linear-gradient(180deg,#C8A87A,#8A6C46);border-radius:2px"></i>`;
    }
    return s;
  }

  /** 垃圾桶（小号/大号） */
  function binBox(x, z, s, tone) {
    const k = s || 1;
    const c = tone || '#B9B2A4';
    return box(34 * k, 46 * k, 34 * k, x, 0, z, c, {
      front: 'background:linear-gradient(180deg,' + shade(c, 1.06) + ',' + shade(c, .9) + ')'
    }) +
      F(36 * k, 8 * k, x, 46 * k, z, 90, 0,
        'background:linear-gradient(180deg,' + shade(c, 1.14) + ',' + shade(c, .96) + ');border-radius:4px') +
      F(3 * k, 8 * k, x, 40 * k, z + 17 * k, 0, 0, 'background:rgba(0,0,0,.22);border-radius:2px');
  }

  /** 洗脚池：低台 + 盆 + 龙头 + 小凳 */
  function footWash(x, z) {
    let s = shadow(110, 90, x, z, .3);
    s += box(96, 26, 76, x, 0, z, '#E7E0D1', {
      front: 'background:repeating-linear-gradient(90deg,#EFE9DC 0 22px,#E2DACA 22px 24px)'
    });
    s += F(78, 58, x, 27, z, 90, 0,
      'background:radial-gradient(ellipse at 50% 46%,#FFFFFF 0 44%,#EFEBE1 70%,#DAD4C5 100%);' +
      'border-radius:40% 40% 44% 44%;box-shadow:inset 0 0 0 2px rgba(255,255,255,.9)');
    s += F(6, 26, x + 26, 46, z - 22, 0, 0, 'background:linear-gradient(180deg,#C9D2D8,#9FAAB2);border-radius:3px');
    s += F(7, 8, x + 26, 60, z - 22, 0, 0, 'background:#B9C2C8;border-radius:3px');
    s += F(30, 6, x - 40, 30, z + 34, 90, 0, 'background:#D9C7A8;border-radius:3px');
    return s;
  }

  /** 清洁工具间：三面围合 + 门口提示牌，里面放拖把桶 / 拖把 / 置物架
   *  openDir：开口朝向（+1 朝 +z，-1 朝 -z） */
  function mopRoom(x, z, w, d, openDir, tone) {
    const dir = openDir || 1;
    let s = '';
    // 左右 + 背板
    s += wall(8, 240, d, x - w / 2, 0, z, '#E6DED0');
    s += wall(8, 240, d, x + w / 2, 0, z, '#E6DED0');
    s += wall(w, 240, 8, x, 0, z - dir * d / 2, '#E6DED0');
    // 门框（不装门，方便看见里面）
    const fry = dir > 0 ? 0 : 180;
    s += F(12, 208, x - w / 2 + 12, 104, z + dir * d / 2, 0, fry, 'background:#CFC6B4');
    s += F(12, 208, x + w / 2 - 12, 104, z + dir * d / 2, 0, fry, 'background:#CFC6B4');
    s += F(w - 18, 10, x, 208, z + dir * d / 2, 0, fry, 'background:#CFC6B4');
    // 提示牌
    s += F(w - 22, 30, x, 234, z + dir * (d / 2 + 2), 0, fry,
      'background:linear-gradient(180deg,#FFF6D8,#FCE7A6);border:1.5px solid #D8B44A;border-radius:4px');
    s += label('清洁工具间 · 非请勿入', x, -234, z + dir * (d / 2 + 5), '#8A5A0B');
    // 内部：拖把桶 + 拖把 + 置物架
    s += box(36, 40, 36, x - w / 4, 0, z - dir * 4, '#F2C94C');
    s += F(28, 6, x - w / 4, 41, z - dir * 4, 90, 0, 'background:radial-gradient(ellipse,#B98A2E,#8A6620);border-radius:50%');
    s += F(3, 116, x - w / 4 + 6, 98, z - dir * 4, 0, 12, 'background:#8A6A48;border-radius:2px');
    s += F(18, 14, x - w / 4 + 10, 6, z - dir * 8, 90, 20, 'background:#D9D2C2;border-radius:4px');
    s += box(w - 26, 8, 24, x + 6, 118, z - dir * (d / 2 - 16), '#C9C2B2');
    for (let i = 0; i < 3; i++) {
      s += F(13, 19, x - 6 + i * 17, 127, z - dir * (d / 2 - 16), 0, 180,
        'background:linear-gradient(180deg,#F2A6B8,#D97E96);border-radius:3px;opacity:.9');
    }
    s += F(14, 14, x - w / 2 + 18, 2.4, z, 90, 0, 'background:#4A4F55;border-radius:50%');   // 地漏
    return s;
  }

  /** 两排面对面隔间：北排 6 间 + 南排 6 间 = 12 个小单间（女卫） */
  function stallRows(cx, zN, zS, pods, tone) {
    const w = 96, d = 104;
    const totalW = pods * w;
    let s = '';
    for (let i = 0; i <= pods; i++) {
      s += wall(6, 198, d, cx - totalW / 2 + i * w, 0, zN + d / 2, '#EAE3D4');
      s += wall(6, 198, d, cx - totalW / 2 + i * w, 0, zS - d / 2, '#EAE3D4');
    }
    // 两排的背板（贴南北墙）
    s += F(totalW, 198, cx, 99, zN, 0, 0, 'background:linear-gradient(180deg,#F6F1E7,#E4DCCC)');
    s += F(totalW, 198, cx, 99, zS, 0, 180, 'background:linear-gradient(180deg,#F6F1E7,#E4DCCC)');
    for (let i = 0; i < pods; i++) {
      const x = cx - totalW / 2 + w / 2 + i * w;
      s += cubicle(x, zN + d, d, 1, { seat: i === pods - 1 });
      s += cubicle(x, zS - d, d, -1, { seat: i === 0 });
    }
    return s;
  }

  /** 淋浴位：玻璃隔断 + 花洒 + 混水阀 + 置物架 + 地漏 + 防滑垫 */
  function showerBay(x, z, ry, tone) {
    const r = ry * Math.PI / 180;
    const nx = Math.sin(r), nz = Math.cos(r);
    const ux = Math.cos(r), uz = -Math.sin(r);
    const at = u => [x + u * ux, z + u * uz];
    const glass = 'background:linear-gradient(160deg,rgba(198,228,242,.42),rgba(160,204,222,.26));' +
      'border:1px solid rgba(255,255,255,.7);box-shadow:inset 0 0 24px rgba(255,255,255,.35)';
    let s = '';
    s += mat(104, 104, x, z, 'rgba(120,190,170,.18)', 1.2);
    // 两片玻璃侧板
    const a = at(-52), b = at(52);
    s += F(104, 206, a[0], 103, a[1], 0, ry + 90, glass);
    s += F(104, 206, b[0], 103, b[1], 0, ry - 90, glass);
    // 背墙瓷砖
    s += F(104, 210, x - nx * 52, 105, z - nz * 52, 0, ry + 180,
      'background:linear-gradient(180deg,#FAF7F0,#E9E2D4);');
    // 花洒立管 + 头顶花洒
    s += F(8, 190, x - nx * 44, 108, z - nz * 44, 0, ry, 'background:linear-gradient(180deg,#DCE3E8,#AAB6BE);border-radius:4px');
    s += F(46, 8, x - nx * 34, 208, z - nz * 34, 90, 0,
      'background:radial-gradient(circle,#EAF2F6,#B7C4CC);border-radius:50%;box-shadow:0 3px 8px rgba(0,0,0,.2)');
    s += F(28, 26, x - nx * 40, 150, z - nz * 40, 0, ry,
      'background:linear-gradient(180deg,#DDE4E9,#A9B5BD);border-radius:5px');
    // 置物架 + 洗发水
    s += F(34, 10, x - nx * 42, 130, z - nz * 42, 90, 0, 'background:#C6CED4;border-radius:3px');
    s += F(12, 24, x - nx * 42, 146, z - nz * 42, 0, ry, 'background:linear-gradient(180deg,#A9D3E8,#6FA3BE);border-radius:3px');
    // 地漏
    s += F(14, 14, x - nx * 34, 2.6, z - nz * 34, 90, 0, 'background:#6B737A;border-radius:50%');
    s += F(10, 10, x - nx * 34, 2.9, z - nz * 34, 90, 0, 'background:#3E464C;border-radius:50%');
    return s;
  }

  /** 沿 z 方向排布的储物柜（门朝 ±x） */
  function lockerBankZ(x, z, n, color, face) {
    const f = face || 1;
    const h = 46;
    let s = box(46, 190, n * h, x, 0, z, color);
    for (let i = 0; i < n; i++) {
      const dz = f > 0 ? -((n * h) / 2) + h / 2 + i * h : ((n * h) / 2) - h / 2 - i * h;
      s += F(42, 180, x + f * 24, 95, z + dz, 0, f > 0 ? 90 : -90,
        'background:linear-gradient(180deg,rgba(255,255,255,.24),rgba(0,0,0,.07));' +
        'border:1px solid rgba(0,0,0,.18);border-radius:2px');
      s += F(14, 5, x + f * 25, 100, z + dz + (f > 0 ? 14 : -14), 0, f > 0 ? 90 : -90,
        'background:#C8CED4;border-radius:2px');
      // 柜门上的号码牌
      s += F(16, 12, x + f * 25, 150, z + dz, 0, f > 0 ? 90 : -90,
        'background:#F6F2E8;border-radius:2px;opacity:.9');
    }
    return s;
  }

  /** 长凳（更衣室换鞋 / 淋浴间外） */
  function benchSmall(x, z, w, ry) {
    const r = ry || 0;
    return shadow(w + 20, 60, x, z, .28) +
      box(w, 12, 44, x, 42, z, '#B98A5A', { top: 'background:linear-gradient(180deg,#D3A96F,#B98A5A)' }) +
      box(12, 42, 12, x - w / 2 + 12, 0, z - 14, '#8A6238') +
      box(12, 42, 12, x + w / 2 - 12, 0, z - 14, '#8A6238') +
      box(12, 42, 12, x - w / 2 + 12, 0, z + 14, '#8A6238') +
      box(12, 42, 12, x + w / 2 - 12, 0, z + 14, '#8A6238');
  }

  /** 组装整间房 */
  function buildScene(scene) {
    /* ---------------- 材质 ---------------- */
    // 橡胶减震地垫：深灰底 + 三层细颗粒（胶粒感），越靠墙越暗
    const rubberFloor = 'background-color:#33383D;background-image:' +
      'radial-gradient(circle at 30% 40%,rgba(255,255,255,.075) 0 1px,transparent 1.6px),' +
      'radial-gradient(circle at 68% 62%,rgba(255,255,255,.05) 0 1px,transparent 1.4px),' +
      'radial-gradient(circle at 46% 84%,rgba(0,0,0,.22) 0 1.2px,transparent 1.8px),' +
      'radial-gradient(ellipse at 50% 46%,#3F464C 0%,#31373D 46%,#262B30 100%);' +
      'background-size:9px 9px,13px 13px,11px 11px,100% 100%';
    // 运动木地板：长条拼缝 + 木纹
    const woodFloor = 'background-color:#8A5F3A;background-image:' +
      'repeating-linear-gradient(90deg,rgba(0,0,0,.22) 0 2px,transparent 2px 58px),' +
      'repeating-linear-gradient(0deg,rgba(255,255,255,.055) 0 1px,transparent 1px 9px),' +
      'linear-gradient(96deg,#96693F,#8A5F3A 40%,#7A5231 72%,#8E6239)';
    // 墙面：浅微水泥 + 底部环境光遮蔽
    const wallStyle = 'background:' +
      'linear-gradient(180deg,rgba(255,255,255,0) 52%,rgba(0,0,0,.20) 100%),' +
      'radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.55) 0%,rgba(255,255,255,0) 60%),' +
      'linear-gradient(180deg,#F2EEE4 0%,#E7E2D6 62%,#DAD3C4 100%)';
    const ceilStyle = 'background:' +
      'repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 2px,transparent 2px 140px),' +
      'repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 2px,transparent 2px 140px),' +
      'radial-gradient(ellipse at 50% 62%,#6E767E 0%,#4E565E 52%,#394046 100%)';

    let s = '';

    /* ---------------- 地 / 顶 / 四壁 ---------------- */
    s += F(W, D, 0, 0, 0, 90, 0, rubberFloor);

    // 木地板区（团课 / 瑜伽 / 拉伸），让地面有分区对比
    if (scene === 'group' || scene === 'yoga' || scene === 'stretch') {
      s += F(760, 760, -780, -1.6, -260, 90, 0, woodFloor);
      s += F(760, 10, -780, -2.2, 120, 90, 0, 'background:#4A3A28;opacity:.5');
    }

    s += F(W, D, 0, -H, 0, -90, 0, ceilStyle);
    s += F(W, H, 0, -H / 2, -D / 2, 0, 0, wallStyle);
    s += F(D, H, -W / 2, -H / 2, 0, 0, 90, wallStyle);
    s += F(D, H, W / 2, -H / 2, 0, 0, -90, wallStyle);
    // 南侧不再封墙：换成"大厅 → 门厅"的门洞（由 annex() 负责，见下）

    // 踢脚线：墙脚一圈深色，视觉上把墙"压"在地面上
    s += F(W, 10, 0, -5, -D / 2 + 4, 0, 0, 'background:#2B2F33');
    s += F(D, 10, -W / 2 + 4, -5, 0, 0, 90, 'background:#2B2F33');
    s += F(D, 10, W / 2 - 4, -5, 0, 0, -90, 'background:#2B2F33');

    /* ---------------- 北墙：镜墙 + 木格栅 ---------------- */
    s += F(940, 230, -700, 132, -D / 2 + 6, 0, 0,
      'background:' +
      'linear-gradient(180deg,rgba(232,244,252,.95) 0%,rgba(198,224,240,.86) 34%,rgba(140,166,182,.6) 62%,rgba(64,78,90,.68) 86%,rgba(38,48,58,.72) 100%),' +
      'linear-gradient(118deg,rgba(255,255,255,.42) 0%,rgba(255,255,255,0) 30%,rgba(255,255,255,.26) 48%,rgba(255,255,255,0) 64%);' +
      'box-shadow:inset 0 -70px 70px rgba(20,28,36,.35),inset 0 0 30px rgba(255,255,255,.35),0 0 0 3px #AEB7BE');
    // 镜面分缝
    for (let i = 1; i < 4; i++) {
      s += F(2, 230, -700 - 470 + i * 235, 132, -D / 2 + 7, 0, 0, 'background:rgba(90,108,120,.45)');
    }
    s += slatWall(900, 300, 300, 150, -D / 2 + 6, 0);
    s += F(900, 4, 300, 300, -D / 2 + 8, 0, 0, 'background:rgba(255,255,255,.12)');

    /* ---------------- 东墙：落地窗 + 天光 ---------------- */
    s += windowWall(820, 250, W / 2 - 6, 145, -80, -90, 4);
    s += F(820, 12, W / 2 - 8, 268, -80, 0, -90, 'background:#3A3E42');
    s += F(820, 12, W / 2 - 8, 22, -80, 0, -90, 'background:#3A3E42');
    // 窗外的天光洒在地面上（偏冷，和吊灯的暖光形成冷暖对比）
    s += pool(1000, 900, 980, -60, .17);

    /* ---------------- 墙面装饰 ---------------- */
    // 挂钟（北墙右侧留白处）
    s += clock(960, 248, -D / 2 + 10, 0);
    // 海报（西墙）
    s += poster(150, 210, -W / 2 + 8, 170, -300, 90,
      'background:linear-gradient(160deg,#1F2A33,#0E1418 70%);border-radius:2px');
    s += poster(150, 210, -W / 2 + 8, 170, -90, 90,
      'background:linear-gradient(200deg,#F0743A,#B8433A 70%);border-radius:2px');
    // 海报上的装饰色块
    s += F(70, 70, -1190, 200, -300, 0, 90, 'background:rgba(255,216,107,.85);border-radius:50%');
    s += F(90, 6, -1190, 130, -90, 0, 90, 'background:rgba(255,255,255,.75)');

    /* ---------------- 训练区 ---------------- */
    s += equipment(scene);
    s += label('训练区', -880, -270, -180, '#FFD86B');

    /* ---------------- 男女更衣 / 淋浴 / 卫生间（南侧独立附楼） ---------------- */
    s += annex();

    /* ---------------- 饮料机区 ---------------- */
    s += vending(420, -220);
    s += vending(560, -220);
    s += label('饮料机', 490, -250, -220, '#7FE3FF');

    /* ---------------- 休息区 ---------------- */
    s += sofa(820, 120, '#4C5A66');
    s += coffeeTable(820, 260);
    // 休息区地毯：浅灰编织纹 + 一圈深色包边
    s += F(440, 400, 820, -1.4, 200, 90, 0,
      'background:' +
      'repeating-linear-gradient(0deg,rgba(255,255,255,.06) 0 3px,transparent 3px 8px),' +
      'repeating-linear-gradient(90deg,rgba(0,0,0,.05) 0 3px,transparent 3px 8px),' +
      'linear-gradient(160deg,#7E8A93,#68737C 70%);' +
      'border-radius:6px;box-shadow:inset 0 0 0 6px rgba(240,238,232,.16)');
    s += label('休息区', 820, -230, 120, '#BFE8FF');
    s += plant(1080, 380, 1.15);
    s += plant(-1120, -60, .95);
    // 中景：一张训练凳 + 壶铃，避免入口望进去中间一大片空地
    s += bench(-180, 40, '#5A6672');
    s += box(40, 34, 40, -60, 0, 70, '#2E353B');
    s += F(30, 30, -60, 40, 70, 0, 0,
      'background:radial-gradient(circle at 40% 34%,#4E5862,#191E23);border-radius:50%');

    /* ---------------- 抽烟区（半开放，靠窗，带排风） ---------------- */
    s += wall(520, 200, 12, 760, 0, -520, '#B9AFA0');
    s += ashtray(640, -420) + ashtray(880, -420);
    s += box(240, 40, 60, 760, 0, -330, '#8A8276');
    s += mat(460, 300, 760, -430, 'rgba(180,170,155,.22)', 1);
    s += label('抽烟区 · 靠窗', 760, -220, -520, '#E8C9A0');

    /* ---------------- 灯光：灯池 + 吊灯 ---------------- */
    // 地面暖光池（先画池，后画灯，灯在最上层）
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        s += pool(560, 460, -800 + c * 600, -430 + r * 430, .26);
      }
    }
    // 吊灯：深色灯槽 + 发光面板
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const cx = -800 + c * 600, cz = -430 + r * 430;
        s += F(430, 66, cx, -H + 14, cz, 90, 0, 'background:#1B2024;border-radius:8px');
        s += F(400, 44, cx, -H + 17, cz, 90, 0,
          'background:linear-gradient(90deg,#FFF6D8,#FFFFFF 50%,#FFF6D8);border-radius:6px;' +
          'box-shadow:0 0 70px 18px rgba(255,242,206,.5)');
      }
    }
    // 顶部横梁（增加层次，避免天花板一大片灰）
    for (let i = 0; i < 3; i++) {
      s += box(30, 26, D - 40, -1150 + i * 340, 304, 0, '#2F363C');
    }
    // 靠窗一侧的线性灯带
    s += F(30, 1200, 1150, -H + 24, 60, 90, 0,
      'background:linear-gradient(180deg,#FFF6DA,#FFE9B4);border-radius:6px;' +
      'box-shadow:0 0 50px 10px rgba(255,240,200,.35)');
    // 北墙与天花交界处的灯槽（把墙面"洗"亮，天花板不再是一整条黑边）
    s += F(W - 40, 26, 0, -H + 30, -D / 2 + 30, 0, 0,
      'background:linear-gradient(180deg,rgba(255,244,214,0),rgba(255,244,214,.9));' +
      'box-shadow:0 0 44px 12px rgba(255,238,196,.32)');

    /* ---------------- 入口指示（门厅在附楼，这里只留一个"往里走"的箭头） ---------------- */
    s += label('更衣 / 卫浴 → 门厅', 0, -286, 700, '#FFD86B');

    return s;
  }

  /* -------------------------------------------------------- 区域与视角 */

  const ZONES = [
    { id: 'entry', name: '入口', x: 0, z: 1500, yaw: 0, pitch: -3 },
    { id: 'lobby', name: '门厅', x: 0, z: 1120, yaw: 0, pitch: -4 },
    { id: 'train', name: '训练区', x: -520, z: 30, yaw: -38, pitch: -2 },
    { id: 'lockerF', name: '女更衣', x: -300, z: 940, yaw: -90, pitch: -5 },
    { id: 'showerF', name: '女淋浴间', x: -1190, z: 1450, yaw: -90, pitch: -3 },
    { id: 'wcF', name: '女卫生间', x: -710, z: 1420, yaw: -90, pitch: -2 },
    { id: 'lockerM', name: '男更衣', x: 300, z: 940, yaw: 90, pitch: -5 },
    { id: 'showerM', name: '男淋浴间', x: 1190, z: 1450, yaw: 90, pitch: -3 },
    { id: 'wcM', name: '男卫生间', x: 710, z: 1420, yaw: 90, pitch: -2 },
    { id: 'drink', name: '饮料机', x: 490, z: 110, yaw: 0, pitch: -4 },
    { id: 'rest', name: '休息区', x: 820, z: 560, yaw: 0, pitch: -6 },
    { id: 'smoke', name: '抽烟区', x: 760, z: -60, yaw: 0, pitch: -5 }
  ];

  const VIEWS = {
    first: { name: '第一视角', eye: EYE, pitchAdd: 0 },
    top: { name: '俯视', eye: 300, pitchAdd: -40 },
    wide: { name: '广角', eye: 200, pitchAdd: -3 }
  };

  /* -------------------------------------------------------- 实例 */

  function create(root, scene) {
    root.classList.add('r3root');
    root.innerHTML =
      `<div class="r3world" style="--nyaw:0deg">${buildScene(scene)}</div>` +
      `<div class="r3-hud" id="r3hud"></div>`;

    const world = root.querySelector('.r3world');
    const st = {
      x: 180, z: 470, yaw: 8, pitch: -2,
      eye: EYE, view: 'first',
      drag: null, moved: false
    };

    /* ---------- 相机背面剔除 ----------
       CSS 3D 没有近裁剪面：只要面片落在相机背后、且离相机不到 perspective 的距离，
       浏览器就会把它"镜像"投到画面上，变成一大块莫名色斑（站在门口时最明显）。
       这里在每次换机位时按相机朝向把"整体在身后"的面片 display:none 掉。
       判定用面片的中心 + 沿视线方向的半宽（考虑 ry / rx），地板天花这种大面片永远不会被误杀。 */
    const faces = [];
    Array.prototype.forEach.call(world.querySelectorAll('.r3f, .r3lab'), el => {
      // 注意：CSSOM 会把 translate3d(a,b,c) 序列化成 translate3d(a, b, c)，逗号后有空格
      const tf = el.style.transform || '';
      const m = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(tf);
      if (!m) return;
      const isLab = el.classList.contains('r3lab');
      const w = parseFloat(el.style.width) || 0;
      const h = parseFloat(el.style.height) || 0;
      const ry = /rotateY\((-?[\d.]+)deg\)/.exec(tf);
      const rx = /rotateX\((-?[\d.]+)deg\)/.exec(tf);
      faces.push({
        el,
        wx: parseFloat(m[1]) + (isLab ? 0 : w / 2),
        wz: parseFloat(m[3]),
        hw: isLab ? 0 : w / 2,
        hh: isLab ? 0 : (h / 2) * Math.sin((rx ? parseFloat(rx[1]) : 0) * Math.PI / 180),
        ry: (ry ? parseFloat(ry[1]) : 0) * Math.PI / 180,
        big: !isLab && w > 1800,
        hid: false
      });
    });

    /* 危险薄片：相机背后 0~perspective 这一段，浏览器会把面片镜像投到画面上。
       只有"横向压到视锥"的面片才会看出穿帮（比如站在门口时的门扇、身后的整面墙），
       贴着身体侧面掠过的墙（如走廊隔墙）保留，否则会在墙边挖出一个大洞。 */
    function cull() {
      const a = st.yaw * Math.PI / 180, sn = Math.sin(a), cs = Math.cos(a);
      for (let i = 0; i < faces.length; i++) {
        const f = faces[i];
        if (f.big) continue;                      // 地板/天花这种贯穿全场的大平面永不剔除
        const dx = f.wx - st.x, dz = f.wz - st.z;
        const zp = -dx * sn + dz * cs;            // 相机深度：>0 在身后
        const ang = a + f.ry;
        const mZ = Math.abs(f.hw * Math.sin(ang)) + Math.abs(f.hh * Math.cos(ang));
        const near = zp + mZ, far = zp - mZ;
        let hide = false;
        if (far > -25 && near < 340) {            // 落在危险薄片里才需要进一步判断
          const xp = dx * cs + dz * sn;           // 相机横向偏移
          const mLat = Math.abs(f.hw * Math.cos(ang)) + Math.abs(f.hh * Math.sin(ang));
          const limit = 34 + Math.max(0, near) * 0.56;   // 该深度处视锥的半宽
          hide = Math.abs(xp) - mLat < limit;
        }
        if (f.hid !== hide) { f.el.style.display = hide ? 'none' : ''; f.hid = hide; }
      }
    }

    function apply(anim) {
      world.style.transition = anim ? 'transform .5s cubic-bezier(.3,.9,.3,1)' : 'none';
      world.style.transform =
        `rotateX(${st.pitch}deg) rotateY(${st.yaw}deg) translate3d(${-st.x}px,${st.eye}px,${-st.z}px)`;
      world.style.setProperty('--nyaw', (-st.yaw) + 'deg');
      cull();
    }

    /* 相机不能贴墙：留 110~150cm，否则墙体跑到相机背后，透视会把画面撕成几块。
       南侧附楼延伸到 z=1600，所以 z 方向的上界单独放宽。 */
    // 附楼比大厅宽（2800 vs 2400），所以 x 的上界要按所处区域算
    const AW = 2800, Z_FAR = 1600;
    function clamp() {
      const half = (st.z > 760 ? AW : W) / 2 - 105;
      st.x = Math.max(-half, Math.min(half, st.x));
      st.z = Math.max(-D / 2 + 150, Math.min(Z_FAR - 150, st.z));
    }

    function goto(id, anim) {
      const z = ZONES.find(v => v.id === id);
      if (!z) return;
      st.x = z.x;
      st.z = z.z;
      st.yaw = z.yaw;
      st.eye = z.eye || VIEWS[st.view].eye;   // 更衣区用略高的"剖面视角"看内部
      st.pitch = (VIEWS[st.view].pitchAdd || 0) + z.pitch;
      clamp();
      apply(anim !== false);
    }

    function setView(v) {
      if (!VIEWS[v]) return;
      st.view = v;
      st.eye = VIEWS[v].eye;
      st.pitch = VIEWS[v].pitchAdd;
      apply(true);
    }

    /* 方向约定：yaw=0 朝 -Z（房间深处）；yaw 增大 = 视线向右转
       前向量 = (sin y, -cos y)，右向量 = (cos y, sin y) —— 与 CSS rotateY 推导一致 */
    function move(dir) {
      const step = 120;
      const rad = st.yaw * Math.PI / 180;
      const fx = Math.sin(rad), fz = -Math.cos(rad);
      const rx = Math.cos(rad), rz = Math.sin(rad);
      if (dir === 'f') { st.x += fx * step; st.z += fz * step; }
      if (dir === 'b') { st.x -= fx * step; st.z -= fz * step; }
      if (dir === 'r') { st.x += rx * step; st.z += rz * step; }
      if (dir === 'l') { st.x -= rx * step; st.z -= rz * step; }
      clamp();
      apply(true);
    }

    /* 拖动环视：手机滑动模拟人眼转头 */
    function onDown(e) {
      const p = e.touches ? e.touches[0] : e;
      st.drag = { x: p.clientX, y: p.clientY, yaw: st.yaw, pitch: st.pitch };
    }

    function onMove(e) {
      if (!st.drag) return;
      const p = e.touches ? e.touches[0] : e;
      const dx = p.clientX - st.drag.x;
      const dy = p.clientY - st.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) st.moved = true;
      // 手往右滑 = 视线向右转（和人眼转头一致），上下滑动 = 抬头/低头
      st.yaw = st.drag.yaw + dx * 0.28;
      st.pitch = Math.max(-70, Math.min(55, st.drag.pitch + dy * 0.22));
      apply(false);
      if (e.cancelable) e.preventDefault();
    }

    function onUp() {
      st.drag = null;
    }

    root.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    root.addEventListener('touchstart', onDown, { passive: true });
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onUp);

    apply(false);

    const api = {
      state: st,
      goto, setView, move,
      render: apply,
      destroy() {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
    // 挂到 DOM 上，便于自动化截图 / 后续接入真机调试
    root._r3api = api;
    return api;
  }

  return { create, ZONES, VIEWS, W, D, H };
})();

window.Room3D = Room3D;
