/* =========================================================================
   办公小管家 · 具身智能 CG 图标库
   —— 全部为"活的" SVG：关节摆动、雷达旋转、扫描光束、全息底座、粒子飘浮
   —— 不依赖任何图片 / 视频，离线可用，颜色跟随企业视觉
   ========================================================================= */

const RobotCG = (function () {
  let uid = 0;
  const nid = () => 'cg' + (++uid);

  /* 全息底座：椭圆光晕 + 两圈扩散波 */
  function base(color, y, rx) {
    const id = nid();
    return `
      <defs>
        <radialGradient id="${id}" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="${color}" stop-opacity=".55"/>
          <stop offset="1" stop-color="${color}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="${y}" rx="${rx + 8}" ry="10" fill="url(#${id})"/>
      <ellipse cx="60" cy="${y}" rx="${rx}" ry="6.5" fill="none" stroke="${color}" stroke-width="1.2" opacity=".55"/>
      <ellipse class="cg-ring" cx="60" cy="${y}" rx="${rx}" ry="6.5" fill="none" stroke="${color}" stroke-width="1.4"/>
      <ellipse class="cg-ring d2" cx="60" cy="${y}" rx="${rx}" ry="6.5" fill="none" stroke="${color}" stroke-width="1.2"/>`;
  }

  /* ------------------------------------------------------------ 四足巡检犬 */
  function dog(opt) {
    opt = opt || {};
    const g = nid();
    const glow = opt.color || '#63E0FF';
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="cg ${opt.cls || ''}" aria-hidden="true">
      <defs>
        <linearGradient id="${g}a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FBFDFF"/><stop offset=".55" stop-color="#DCE6EE"/><stop offset="1" stop-color="#B4C3CF"/>
        </linearGradient>
        <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3B444F"/><stop offset="1" stop-color="#1B2128"/>
        </linearGradient>
        <linearGradient id="${g}s" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="${glow}" stop-opacity="0"/>
          <stop offset=".5" stop-color="${glow}" stop-opacity=".55"/>
          <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
        </linearGradient>
      </defs>

      ${base(glow, 104, 34)}

      <!-- 扫描光锥 -->
      <path class="cg-beam" d="M92 62 L116 50 L116 84 L92 74 Z" fill="url(#${g}s)" opacity=".55"/>

      <!-- 后腿 -->
      <g class="cg-leg" style="transform-origin:82px 76px;animation-delay:-.15s">
        <path d="M82 74 L79 90 L84 98" stroke="#A9B8C5" stroke-width="5.2" stroke-linecap="round" fill="none"/>
        <ellipse cx="85" cy="99" rx="5" ry="2.6" fill="#5E6C79"/>
      </g>
      <g class="cg-leg" style="transform-origin:88px 76px;animation-delay:-.45s">
        <path d="M88 74 L91 90 L87 98" stroke="#C3D0DA" stroke-width="5.2" stroke-linecap="round" fill="none"/>
        <ellipse cx="88" cy="99" rx="5" ry="2.6" fill="#71808D"/>
      </g>

      <!-- 前腿 -->
      <g class="cg-leg" style="transform-origin:40px 76px;animation-delay:-.6s">
        <path d="M40 74 L37 90 L42 98" stroke="#C3D0DA" stroke-width="5.2" stroke-linecap="round" fill="none"/>
        <ellipse cx="43" cy="99" rx="5" ry="2.6" fill="#71808D"/>
      </g>
      <g class="cg-leg" style="transform-origin:48px 76px;animation-delay:-.3s">
        <path d="M48 74 L51 90 L46 98" stroke="#A9B8C5" stroke-width="5.2" stroke-linecap="round" fill="none"/>
        <ellipse cx="47" cy="99" rx="5" ry="2.6" fill="#5E6C79"/>
      </g>

      <!-- 机身 -->
      <rect x="32" y="56" width="58" height="24" rx="12" fill="url(#${g}a)"/>
      <path d="M36 62c8-4 40-4 50 0" stroke="#fff" stroke-width="2" opacity=".7" fill="none"/>
      <rect x="38" y="72" width="44" height="3.4" rx="1.7" fill="${glow}" opacity=".35"/>
      <rect class="cg-chase" x="38" y="72" width="16" height="3.4" rx="1.7" fill="${glow}" opacity=".95"/>

      <!-- 背部雷达 -->
      <ellipse cx="60" cy="56" rx="9" ry="3.6" fill="#9FB0BF"/>
      <rect x="55" y="48" width="10" height="8" rx="3" fill="url(#${g}b)"/>
      <g class="cg-spin" style="transform-origin:60px 51px">
        <rect x="59" y="48.6" width="8" height="1.8" rx=".9" fill="${glow}"/>
      </g>
      <circle cx="60" cy="51" r="1.4" fill="#fff"/>

      <!-- 头部 -->
      <g>
        <path d="M86 60c0-5 4-8 9-8h9c4 0 7 3 7 7v8c0 4-3 7-7 7h-9c-5 0-9-3-9-8Z" fill="url(#${g}b)"/>
        <rect x="92" y="60" width="16" height="6" rx="3" fill="#10151A"/>
        <rect class="cg-eye" x="93.4" y="61.4" width="13" height="3.2" rx="1.6" fill="${glow}"/>
        <circle cx="110" cy="63.4" r="1.6" fill="${glow}" opacity=".9"/>
        <path d="M88 66.6h-4" stroke="#7E8D9A" stroke-width="2" stroke-linecap="round"/>
      </g>
      <path d="M36 58c-4-2-6-6-5-10" stroke="#A9B8C5" stroke-width="2.4" fill="none" stroke-linecap="round"/>

      <!-- 背部呼吸灯 -->
      <circle class="cg-blink" cx="50" cy="56" r="2" fill="#8CFFB0"/>

      <!-- 粒子 -->
      <circle class="cg-dot" cx="30" cy="70" r="1.6" fill="${glow}" opacity=".8" style="animation-delay:-.2s"/>
      <circle class="cg-dot" cx="96" cy="88" r="1.3" fill="${glow}" opacity=".7" style="animation-delay:-1.1s"/>
      <circle class="cg-dot" cx="66" cy="42" r="1.2" fill="${glow}" opacity=".6" style="animation-delay:-1.8s"/>
    </svg>`;
  }

  /* ------------------------------------------------------------ 人形 G1 */
  function human(opt) {
    opt = opt || {};
    const g = nid();
    const glow = opt.color || '#6FE3FF';
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="cg ${opt.cls || ''}" aria-hidden="true">
      <defs>
        <linearGradient id="${g}a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#E2EAF0"/><stop offset="1" stop-color="#B9C7D3"/>
        </linearGradient>
        <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3A434E"/><stop offset="1" stop-color="#191E24"/>
        </linearGradient>
      </defs>

      ${base(glow, 108, 30)}

      <!-- 腿 -->
      <path d="M50 84 L47 100 L52 106" stroke="#C3D0DA" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="M70 84 L73 100 L68 106" stroke="#AFBECB" stroke-width="7" stroke-linecap="round" fill="none"/>
      <ellipse cx="50" cy="107" rx="8" ry="3" fill="#5E6C79"/>
      <ellipse cx="71" cy="107" rx="8" ry="3" fill="#5E6C79"/>

      <!-- 躯干 -->
      <g class="cg-float">
        <path d="M46 52h28c4 0 7 3 7 7v18c0 5-4 9-9 9H48c-5 0-9-4-9-9V59c0-4 3-7 7-7Z" fill="url(#${g}a)"/>
        <rect x="52" y="60" width="16" height="16" rx="5" fill="url(#${g}b)"/>
        <circle class="cg-core" cx="60" cy="68" r="5" fill="${glow}" opacity=".9"/>
        <circle cx="60" cy="68" r="2.2" fill="#fff"/>
        <path d="M40 60c-5 3-7 8-7 14" stroke="#C3D0DA" stroke-width="6" stroke-linecap="round" fill="none"/>
        <path d="M80 60c5 3 7 8 7 14" stroke="#AFBECB" stroke-width="6" stroke-linecap="round" fill="none"/>
        <circle cx="33" cy="78" r="3.6" fill="${glow}" opacity=".55"/>
        <circle cx="87" cy="78" r="3.6" fill="${glow}" opacity=".55"/>

        <!-- 头 -->
        <rect x="47" y="30" width="26" height="20" rx="9" fill="url(#${g}b)"/>
        <rect x="50" y="35" width="20" height="9" rx="4.5" fill="#0B0F13"/>
        <rect class="cg-scanline" x="51.5" y="37.4" width="17" height="4.2" rx="2.1" fill="${glow}"/>
        <circle cx="60" cy="26" r="2" fill="${glow}"/>
        <path d="M60 26v-4" stroke="#8A98A4" stroke-width="2" stroke-linecap="round"/>
        <path d="M73 40c3 0 4 2 4 4" stroke="#7E8D9A" stroke-width="2" fill="none" stroke-linecap="round"/>
      </g>

      <circle class="cg-dot" cx="28" cy="52" r="1.5" fill="${glow}" opacity=".7" style="animation-delay:-.6s"/>
      <circle class="cg-dot" cx="94" cy="60" r="1.3" fill="${glow}" opacity=".6" style="animation-delay:-1.5s"/>
    </svg>`;
  }

  /* ------------------------------------------------------------ 配送车 T1 */
  function cart(opt) {
    opt = opt || {};
    const g = nid();
    const glow = opt.color || '#7CF0B4';
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="cg ${opt.cls || ''}" aria-hidden="true">
      <defs>
        <linearGradient id="${g}a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#E6EEF4"/><stop offset="1" stop-color="#BCCBD7"/>
        </linearGradient>
        <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3D4752"/><stop offset="1" stop-color="#1A2027"/>
        </linearGradient>
      </defs>

      ${base(glow, 102, 32)}

      <g class="cg-float">
        <!-- 货箱 -->
        <path d="M36 40h44c5 0 9 4 9 9v26c0 5-4 9-9 9H36c-5 0-9-4-9-9V49c0-5 4-9 9-9Z" fill="url(#${g}a)"/>
        <path d="M36 46h44" stroke="#fff" stroke-width="2" opacity=".8"/>
        <rect x="38" y="52" width="40" height="20" rx="6" fill="url(#${g}b)"/>
        <rect class="cg-scanline" x="41" y="58" width="22" height="4" rx="2" fill="${glow}"/>
        <circle cx="70" cy="60" r="2.6" fill="${glow}" opacity=".9"/>

        <!-- 顶灯条 -->
        <rect x="42" y="34" width="30" height="4.4" rx="2.2" fill="${glow}" opacity=".35"/>
        <rect class="cg-chase" x="42" y="34" width="12" height="4.4" rx="2.2" fill="${glow}"/>

        <!-- 轮子 -->
        <g class="cg-spin" style="transform-origin:38px 88px">
          <circle cx="38" cy="88" r="9" fill="#2A3138"/>
          <circle cx="38" cy="88" r="4" fill="#8B9AA7"/>
          <path d="M38 80v16M30 88h16" stroke="#6D7C89" stroke-width="2"/>
        </g>
        <g class="cg-spin" style="transform-origin:82px 88px;animation-duration:1.1s">
          <circle cx="82" cy="88" r="9" fill="#2A3138"/>
          <circle cx="82" cy="88" r="4" fill="#8B9AA7"/>
          <path d="M82 80v16M74 88h16" stroke="#6D7C89" stroke-width="2"/>
        </g>

        <!-- 天线 -->
        <path d="M92 40v-8" stroke="#8A98A4" stroke-width="2" stroke-linecap="round"/>
        <circle class="cg-blink" cx="92" cy="30" r="2.4" fill="${glow}"/>
      </g>

      <circle class="cg-dot" cx="24" cy="60" r="1.5" fill="${glow}" opacity=".7" style="animation-delay:-.4s"/>
      <circle class="cg-dot" cx="100" cy="72" r="1.2" fill="${glow}" opacity=".6" style="animation-delay:-1.3s"/>
    </svg>`;
  }

  /* ------------------------------------------------------------ 六轴机械臂 */
  function arm(opt) {
    opt = opt || {};
    const g = nid();
    const glow = opt.color || '#FFC24D';
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="cg ${opt.cls || ''}" aria-hidden="true">
      <defs>
        <linearGradient id="${g}a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#DDE7EF"/><stop offset="1" stop-color="#AFBECB"/>
        </linearGradient>
      </defs>
      ${base(glow, 104, 28)}
      <ellipse cx="60" cy="98" rx="20" ry="7" fill="url(#${g}a)"/>
      <rect x="48" y="88" width="24" height="10" rx="4" fill="#C3D0DA"/>
      <g class="cg-joint" style="transform-origin:60px 88px">
        <rect x="55" y="60" width="10" height="30" rx="5" fill="url(#${g}a)"/>
        <circle cx="60" cy="86" r="5.4" fill="#7E8D9A"/>
        <g class="cg-joint2" style="transform-origin:60px 60px">
          <rect x="56" y="36" width="8" height="26" rx="4" fill="#D3DEE7"/>
          <circle cx="60" cy="58" r="4.6" fill="${glow}" opacity=".7"/>
          <g class="cg-joint3" style="transform-origin:60px 38px">
            <rect x="56" y="24" width="8" height="16" rx="4" fill="#C3D0DA"/>
            <path d="M52 24h16" stroke="#7E8D9A" stroke-width="3" stroke-linecap="round"/>
            <path d="M52 24v-6M68 24v-6" stroke="#7E8D9A" stroke-width="2.6" stroke-linecap="round"/>
            <circle class="cg-blink" cx="60" cy="20" r="2" fill="${glow}"/>
          </g>
        </g>
      </g>
      <circle class="cg-dot" cx="34" cy="70" r="1.4" fill="${glow}" opacity=".7" style="animation-delay:-.9s"/>
    </svg>`;
  }

  /* ------------------------------------------------------ 奖品数码产品插画 */
  function device(kind, opt) {
    opt = opt || {};
    const g = nid();
    const hue = opt.hue || '#4C9FDC';
    // 机身材质：默认深空灰，可按机型传入三段渐变色（深空黑 / 曜金 / 雪山粉 …）
    const bd = (opt.body && opt.body.length === 3) ? opt.body : ['#5B6875', '#2A3138', '#4A5764'];
    const shine = `<path class="cg-shine" d="M-30 -40 L-6 -40 L-20 40 L-44 40 Z" fill="#fff" opacity=".18"/>`;
    const frame = `<defs>
        <linearGradient id="${g}f" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${bd[0]}"/><stop offset=".5" stop-color="${bd[1]}"/><stop offset="1" stop-color="${bd[2]}"/>
        </linearGradient>
        <linearGradient id="${g}s" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${hue}" stop-opacity=".95"/><stop offset="1" stop-color="${hue}" stop-opacity=".35"/>
        </linearGradient>
      </defs>`;

    let body = '';
    if (kind === 'phone') {
      body = `<g transform="rotate(-8)">
        <rect x="-30" y="-46" width="60" height="92" rx="13" fill="url(#${g}f)"/>
        <rect x="-26" y="-42" width="52" height="84" rx="10" fill="url(#${g}s)"/>
        <circle cx="-10" cy="-2" r="20" fill="#fff" opacity=".16"/>
        <circle cx="18" cy="26" r="15" fill="#fff" opacity=".12"/>
        <g fill="#fff" opacity=".55">
          <rect x="-19" y="-22" width="8" height="8" rx="2.4"/>
          <rect x="-9" y="-22" width="8" height="8" rx="2.4"/>
          <rect x="1" y="-22" width="8" height="8" rx="2.4"/>
          <rect x="11" y="-22" width="8" height="8" rx="2.4"/>
          <rect x="-19" y="-11" width="8" height="8" rx="2.4"/>
          <rect x="-9" y="-11" width="8" height="8" rx="2.4"/>
        </g>
        <rect x="-12" y="-40" width="24" height="7" rx="3.5" fill="#20262C"/>
        <circle cx="20" cy="-33" r="3" fill="#20262C"/>
        <circle cx="20" cy="-33" r="1.4" fill="${hue}" opacity=".9"/>
        <rect x="-18" y="14" width="36" height="3" rx="1.5" fill="#fff" opacity=".35"/>
        <rect x="-18" y="22" width="24" height="3" rx="1.5" fill="#fff" opacity=".22"/>
        ${shine}
      </g>`;
    } else if (kind === 'tablet') {
      body = `<g transform="rotate(-6)">
        <rect x="-40" y="-32" width="80" height="64" rx="9" fill="url(#${g}f)"/>
        <rect x="-35" y="-28" width="70" height="56" rx="6" fill="url(#${g}s)"/>
        <path d="M-30 16l16-18 12 11 14-18 12 14v11h-54Z" fill="#fff" opacity=".28"/>
        ${shine}
      </g>`;
    } else if (kind === 'watch') {
      body = `<g>
        <rect x="-13" y="-46" width="26" height="24" rx="9" fill="#4A5764"/>
        <rect x="-13" y="22" width="26" height="24" rx="9" fill="#4A5764"/>
        <rect x="-21" y="-26" width="42" height="52" rx="14" fill="url(#${g}f)"/>
        <rect x="-17" y="-22" width="34" height="44" rx="11" fill="url(#${g}s)"/>
        <circle cx="0" cy="-2" r="10" fill="none" stroke="#fff" stroke-width="2.4" opacity=".7"/>
        <circle cx="0" cy="-2" r="3" fill="#fff" opacity=".9"/>
        <path d="M0 -12v10l7 5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".8"/>
        <rect x="19" y="-8" width="3.4" height="12" rx="1.7" fill="#8B9AA7"/>
        ${shine}
      </g>`;
    } else if (kind === 'buds') {
      body = `<g>
        <rect x="-27" y="-4" width="54" height="44" rx="17" fill="url(#${g}f)"/>
        <rect x="-23" y="0" width="46" height="35" rx="13" fill="url(#${g}s)"/>
        <path d="M-23 12h46" stroke="#fff" stroke-width="1.6" opacity=".35"/>
        <circle cx="-12" cy="24" r="9.4" fill="#F4F8FB"/><circle cx="-12" cy="24" r="4" fill="${hue}" opacity=".8"/>
        <circle cx="12" cy="24" r="9.4" fill="#F4F8FB"/><circle cx="12" cy="24" r="4" fill="${hue}" opacity=".8"/>
        <ellipse cx="-11" cy="-13" rx="6.8" ry="9.6" fill="#F4F8FB" transform="rotate(-16 -11 -13)"/>
        <ellipse cx="11" cy="-13" rx="6.8" ry="9.6" fill="#F4F8FB" transform="rotate(16 11 -13)"/>
        <path d="M-13 3v10M13 3v10" stroke="#DCE6EE" stroke-width="4" stroke-linecap="round"/>
        <circle cx="0" cy="36" r="2.2" fill="#8CFFB0"/>
        ${shine}
      </g>`;
    } else if (kind === 'console') {
      body = `<g>
        <rect x="-20" y="-34" width="12" height="68" rx="6" fill="url(#${g}f)"/>
        <rect x="8" y="-34" width="12" height="68" rx="6" fill="url(#${g}f)"/>
        <rect x="-36" y="-28" width="16" height="56" rx="8" fill="${hue}"/>
        <rect x="20" y="-28" width="16" height="56" rx="8" fill="${hue}"/>
        <circle cx="-28" cy="6" r="7" fill="#2A3138"/>
        <circle cx="28" cy="6" r="7" fill="#2A3138"/>
        <rect x="-8" y="-34" width="16" height="68" rx="6" fill="#20262C"/>
        <rect x="-6" y="-10" width="12" height="18" rx="4" fill="${hue}" opacity=".8"/>
        ${shine}
      </g>`;
    } else if (kind === 'camera') {
      body = `<g>
        <rect x="-34" y="-22" width="52" height="44" rx="11" fill="url(#${g}f)"/>
        <circle cx="18" cy="0" r="17" fill="#2A3138"/>
        <circle cx="18" cy="0" r="12" fill="url(#${g}s)"/>
        <circle cx="18" cy="0" r="6" fill="#10151A"/><circle cx="15" cy="-3" r="2" fill="#fff" opacity=".8"/>
        <rect x="-30" y="-16" width="10" height="24" rx="4" fill="#5B6875"/>
        <rect x="-14" y="-30" width="20" height="8" rx="4" fill="#4A5764"/>
        <circle cx="-20" cy="10" r="2.4" fill="#8CFFB0"/>
        ${shine}
      </g>`;
    } else {
      body = `<g><rect x="-28" y="-28" width="56" height="56" rx="16" fill="url(#${g}f)"/><circle cx="0" cy="0" r="14" fill="url(#${g}s)"/>${shine}</g>`;
    }

    return `<svg viewBox="-60 -60 120 120" xmlns="http://www.w3.org/2000/svg" class="cg-device" aria-hidden="true">
      ${frame}
      <ellipse cx="0" cy="44" rx="30" ry="5" fill="#000" opacity=".12"/>
      ${body}
    </svg>`;
  }

  /* --------------------------------------------------------- 小尺寸状态徽标 */
  function chip(kind) {
    const map = { dog: dog, human: human, cart: cart, arm: arm };
    return (map[kind] || dog)({ cls: 'cg-sm' });
  }

  return { dog, human, cart, arm, device, chip };
})();
