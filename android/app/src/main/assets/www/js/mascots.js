/* =========================================================================
   办公小管家 · 吉祥物与图标库（纯手写 SVG，无任何图片资源）
   —— 一只叫「小管」的黄色软糖小人，通过换配件变成不同功能模块
   ========================================================================= */

const Mascot = (function () {
  let uid = 0;

  /* ---- 身体：黄色软糖团子 ---- */
  function body(tint) {
    const id = 'g' + (++uid);
    const c1 = tint === 'blue' ? '#BFE6F8' : tint === 'pink' ? '#FFD3DC' : '#FFE374';
    const c2 = tint === 'blue' ? '#7CC4E8' : tint === 'pink' ? '#FFA7B8' : '#F2C33C';
    return `
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${c1}"/>
          <stop offset="1" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="106" rx="28" ry="5.5" fill="#000" opacity=".09"/>
      <ellipse cx="31" cy="30" rx="7" ry="8.5" fill="${c2}" transform="rotate(-18 31 30)"/>
      <ellipse cx="89" cy="30" rx="7" ry="8.5" fill="${c2}" transform="rotate(18 89 30)"/>
      <ellipse cx="24" cy="61" rx="7.5" ry="6" fill="${c2}" transform="rotate(-24 24 61)"/>
      <ellipse cx="96" cy="61" rx="7.5" ry="6" fill="${c2}" transform="rotate(24 96 61)"/>
      <path d="M60 19c14.4 0 25.2 6.2 29.2 17.4 2.4 6.8 1.8 12.6 1.8 22.1 0 16.6-12.6 27.5-31 27.5S29 75.1 29 58.5c0-9.5-.6-15.3 1.8-22.1C34.8 25.2 45.6 19 60 19Z"
            fill="url(#${id})"/>
      <path d="M60 19c14.4 0 25.2 6.2 29.2 17.4 1.4 4 1.8 8 1.8 12.6-7-8.6-18-13-31-13s-24 4.4-31 13c0-4.6.4-8.6 1.8-12.6C34.8 25.2 45.6 19 60 19Z"
            fill="#fff" opacity=".28"/>
      <ellipse cx="49" cy="52" rx="5" ry="4" fill="#fff" opacity=".55"/>
    `;
  }

  /* ---- 五官 ---- */
  function face(mode) {
    if (mode === 'happy') {
      return `
        <path d="M47 58q4-6 8 0" stroke="#3A3229" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M65 58q4-6 8 0" stroke="#3A3229" stroke-width="3" fill="none" stroke-linecap="round"/>
        <ellipse cx="43" cy="70" rx="6.2" ry="4.2" fill="#FFAEB4" opacity=".8"/>
        <ellipse cx="77" cy="70" rx="6.2" ry="4.2" fill="#FFAEB4" opacity=".8"/>
        <path d="M55 70q5 6 10 0" stroke="#3A3229" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      `;
    }
    if (mode === 'wow') {
      return `
        <ellipse cx="50" cy="59" rx="4.6" ry="4.6" fill="#3A3229"/>
        <ellipse cx="70" cy="59" rx="4.6" ry="4.6" fill="#3A3229"/>
        <circle cx="48.4" cy="57.4" r="1.5" fill="#fff"/>
        <circle cx="68.4" cy="57.4" r="1.5" fill="#fff"/>
        <ellipse cx="43" cy="70" rx="6" ry="4" fill="#FFAEB4" opacity=".8"/>
        <ellipse cx="77" cy="70" rx="6" ry="4" fill="#FFAEB4" opacity=".8"/>
        <ellipse cx="60" cy="72" rx="4.2" ry="4.8" fill="#3A3229"/>
      `;
    }
    return `
      <rect x="46.5" y="51" width="7.4" height="14" rx="3.7" fill="#3A3229"/>
      <rect x="66.1" y="51" width="7.4" height="14" rx="3.7" fill="#3A3229"/>
      <circle cx="49" cy="54.6" r="1.5" fill="#fff"/>
      <circle cx="68.6" cy="54.6" r="1.5" fill="#fff"/>
      <ellipse cx="42" cy="70" rx="6.4" ry="4.3" fill="#FFAEB4" opacity=".85"/>
      <ellipse cx="78" cy="70" rx="6.4" ry="4.3" fill="#FFAEB4" opacity=".85"/>
      <path d="M55.4 69.6q4.6 5.4 9.2 0" stroke="#3A3229" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    `;
  }

  /* ---- 配件库 ---- */
  const ACC = {
    /* 食堂：厨师帽 + 冒热气的碗 */
    food: `
      <g transform="translate(60 20)">
        <path d="M-17-1c-4-11 8-17 15-11 5-8 19-4 17 7Z" fill="#fff" stroke="#EDE4D2" stroke-width="1.6"/>
        <rect x="-18" y="-1" width="36" height="8" rx="4" fill="#FAF6EC" stroke="#EDE4D2" stroke-width="1.4"/>
      </g>
      <g transform="translate(60 100)">
        <path d="M-21 0h42a21 13 0 0 1-42 0Z" fill="#fff" stroke="#E9DECD" stroke-width="1.6"/>
        <path d="M-14-5q2-8 6-10M0-5q2-9 6-11M14-5q2-8 6-10" stroke="#EBD9C4" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9"/>
        <ellipse cx="0" cy="2" rx="13" ry="4" fill="#FFD84D" opacity=".8"/>
      </g>`,

    /* 打卡：闹钟 */
    punch: `
      <g transform="translate(93 68) rotate(9)">
        <circle r="11.5" fill="#fff" stroke="#EFB93C" stroke-width="3.4"/>
        <path d="M0-6.5V0l4.4 3" stroke="#E4583F" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <path d="M-8.6-10l-3.6-4.4M8.6-10l3.6-4.4" stroke="#EFB93C" stroke-width="3" stroke-linecap="round"/>
      </g>`,

    /* 快递：包裹 */
    express: `
      <g transform="translate(60 98)">
        <rect x="-19" y="-12" width="38" height="25" rx="5" fill="#DCA463" stroke="#BC8548" stroke-width="2"/>
        <path d="M-19-1.5h38" stroke="#F7E7CE" stroke-width="5"/>
        <rect x="-3.2" y="-12" width="6.4" height="25" fill="#F7E7CE" opacity=".95"/>
      </g>`,

    /* 机器人：面罩 + 天线 */
    robot: `
      <rect x="37" y="47" width="46" height="23" rx="11.5" fill="#313B46"/>
      <circle cx="49" cy="58.5" r="3.4" fill="#7FE3FF"/>
      <circle cx="71" cy="58.5" r="3.4" fill="#7FE3FF"/>
      <rect x="37" y="47" width="46" height="8" rx="4" fill="#fff" opacity=".1"/>
      <path d="M60 30v-8" stroke="#313B46" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="60" cy="19" r="4.2" fill="#FF8A70"/>
      <path d="M41 78h38" stroke="#313B46" stroke-width="2.2" stroke-linecap="round" opacity=".45"/>`,

    /* 健身：哑铃 */
    gym: `
      <g transform="rotate(-13 60 78)" transform-origin="60 78">
        <rect x="30" y="74" width="60" height="7" rx="3.5" fill="#B7C5D0"/>
        <rect x="20" y="65" width="12" height="25" rx="5" fill="#596B79"/>
        <rect x="88" y="65" width="12" height="25" rx="5" fill="#596B79"/>
        <rect x="34" y="67" width="9" height="21" rx="4" fill="#7E8F9C"/>
        <rect x="77" y="67" width="9" height="21" rx="4" fill="#7E8F9C"/>
      </g>`,

    /* 理疗：毛巾 + 蒸汽 */
    massage: `
      <g>
        <path d="M31 33q29-15 58 0-6 11-29 11T31 33Z" fill="#fff" stroke="#EDE3CE" stroke-width="1.6"/>
        <path d="M40 34q20-7 40 0" stroke="#E7DCC4" stroke-width="2" fill="none"/>
        <path d="M22 44q-4 5 0 10M98 44q4 5 0 10" stroke="#C8E4F2" stroke-width="3" fill="none" stroke-linecap="round"/>
      </g>`,

    /* 假期：草帽 + 行李箱 */
    leave: `
      <g transform="translate(60 26)">
        <ellipse rx="31" ry="6.4" fill="#F3CE86"/>
        <path d="M-14 1q14-17 28 0Z" fill="#F8E2B2" stroke="#E4C88C" stroke-width="1.4"/>
        <path d="M-14 1h28" stroke="#E4C88C" stroke-width="2.4"/>
      </g>
      <g transform="translate(91 96)">
        <rect x="-13" y="-12" width="26" height="22" rx="4" fill="#F0743A"/>
        <path d="M-5-12v-4h10v4" stroke="#C85526" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M-13-3h26" stroke="#FFB08B" stroke-width="2"/>
      </g>`,

    /* 抽奖：红包 + 铜钱 */
    lottery: `
      <g transform="translate(94 72) rotate(11)">
        <rect x="-12" y="-16" width="24" height="32" rx="4" fill="#E4583F"/>
        <rect x="-12" y="-16" width="24" height="10" rx="4" fill="#F0705A"/>
        <circle cy="-1" r="7" fill="#FFD84D" stroke="#E8B23A" stroke-width="1.6"/>
        <text y="3.4" font-size="9" text-anchor="middle" fill="#B33A24" font-weight="900" font-family="serif">财</text>
      </g>
      <circle cx="22" cy="84" r="6" fill="#FFD84D" stroke="#E8B23A" stroke-width="1.6"/>
      <rect x="20" y="82" width="4" height="4" fill="#FBF3E4"/>`,

    /* 工牌照：相机 */
    photo: `
      <g transform="translate(60 86)">
        <rect x="-25" y="-15" width="50" height="31" rx="9" fill="#4B5763"/>
        <rect x="-8" y="-20" width="16" height="6" rx="3" fill="#4B5763"/>
        <circle r="10.5" fill="#9BD8F5"/>
        <circle r="5.4" fill="#33414D"/>
        <circle cx="17" cy="-9" r="2.6" fill="#FFD84D"/>
      </g>`,

    /* 会议室：投影幕 + 桌 */
    meeting: `
      <g transform="translate(60 92)">
        <rect x="-22" y="-30" width="44" height="28" rx="4" fill="#5C6E7C"/>
        <rect x="-18" y="-26" width="36" height="20" rx="2" fill="#CFEAF8"/>
        <path d="M-14-10l8-8 6 6 8-9" stroke="#4C9FDC" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <path d="M-22-2h44l6 8h-56Z" fill="#C6D3DD"/>
      </g>`,

    /* 报销：小票 */
    expense: `
      <g transform="translate(92 76) rotate(9)">
        <path d="M-11-19h22v36l-5.5-4-5.5 4-5.5-4-5.5 4Z" fill="#fff" stroke="#E4D9C2" stroke-width="1.6"/>
        <path d="M-6-11h12M-6-5h12M-6 1h8M-6 7h10" stroke="#DACDB4" stroke-width="2" stroke-linecap="round"/>
      </g>`,

    /* 全部服务：四色方块 */
    more: `
      <g transform="translate(60 82)">
        <rect x="-19" y="-19" width="16" height="16" rx="5" fill="#F0743A"/>
        <rect x="3" y="-19" width="16" height="16" rx="5" fill="#4C9FDC"/>
        <rect x="-19" y="3" width="16" height="16" rx="5" fill="#8BCE69"/>
        <rect x="3" y="3" width="16" height="16" rx="5" fill="#9A7ED0"/>
      </g>`,

    /* 消息：信封 */
    message: `
      <g transform="translate(60 90)">
        <rect x="-19" y="-14" width="38" height="26" rx="5" fill="#fff" stroke="#E9DDC6" stroke-width="1.6"/>
        <path d="M-19-12l19 13 19-13" stroke="#F0A63A" stroke-width="2.6" fill="none" stroke-linejoin="round"/>
      </g>`,

    /* 我的：小皇冠 */
    me: `
      <g transform="translate(60 22)">
        <path d="M-15 2l-3-13 9 5 9-9 9 9 9-5-3 13Z" fill="#FFD24D" stroke="#E8A72A" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="-9" cy="-4" r="1.8" fill="#F0743A"/>
        <circle cx="9" cy="-4" r="1.8" fill="#4C9FDC"/>
      </g>`,

    /* 首页：小房顶 */
    home: `
      <g transform="translate(60 24)">
        <path d="M-20 4L0-14 20 4Z" fill="#F0743A"/>
        <path d="M-14 3v10h28V3" fill="#FFE08A" stroke="#E8B23A" stroke-width="1.8"/>
        <rect x="-4" y="6" width="8" height="7" rx="1.6" fill="#F0743A"/>
      </g>`,

    /* 班车 */
    bus: `
      <g transform="translate(60 92)">
        <rect x="-21" y="-14" width="42" height="24" rx="6" fill="#FFD84D" stroke="#E8B23A" stroke-width="2"/>
        <rect x="-16" y="-9" width="12" height="8" rx="2" fill="#BFE6F8"/>
        <rect x="0" y="-9" width="12" height="8" rx="2" fill="#BFE6F8"/>
        <circle cx="-11" cy="12" r="4" fill="#4B5763"/>
        <circle cx="11" cy="12" r="4" fill="#4B5763"/>
      </g>`,

    /* IT 报修：扳手 */
    it: `
      <g transform="translate(92 70) rotate(24)">
        <path d="M-3-16a8 8 0 0 0 10 10l-3 18a5 5 0 0 1-10 0l-2-18a8 8 0 0 0 5-10Z" fill="#B7C5D0" stroke="#8A98A4" stroke-width="1.6"/>
      </g>`,

    /* 访客：门禁卡 */
    visitor: `
      <g transform="translate(60 90) rotate(-8)">
        <rect x="-20" y="-14" width="40" height="27" rx="5" fill="#fff" stroke="#E4D9C2" stroke-width="1.6"/>
        <rect x="-16" y="-10" width="12" height="9" rx="2" fill="#FFD84D"/>
        <path d="M2-8h14M2-3h10M-16 4h32" stroke="#DACDB4" stroke-width="2.2" stroke-linecap="round"/>
      </g>`,

    /* 健身房私教/课程 */
    coach: `
      <g transform="translate(93 66)">
        <circle r="10" fill="#FFD84D" stroke="#E8B23A" stroke-width="2"/>
        <path d="M-4-2l4 5 4-5" stroke="#B33A24" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M-9-11l-3-4M9-11l3-4" stroke="#E8B23A" stroke-width="2.8" stroke-linecap="round"/>
      </g>`
  };

  /**
   * 生成吉祥物 SVG
   * @param {string} kind 配件类型
   * @param {object} opt  { mood: 'happy'|'wow'|null, tint:'blue'|'pink', cls }
   */
  function art(kind, opt) {
    opt = opt || {};
    const acc = ACC[kind] || '';
    const mood = kind === 'massage' ? 'happy' : (opt.mood || '');
    const noEyes = kind === 'robot';
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="${opt.cls || ''}" aria-hidden="true">
      ${body(opt.tint)}
      ${noEyes ? '' : face(mood)}
      ${acc}
    </svg>`;
  }

  /* 空状态插画：坐在地上发呆的小管 */
  function empty() {
    return `<svg viewBox="0 0 140 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="70" cy="104" rx="40" ry="7" fill="#000" opacity=".06"/>
      ${body('')}
      <g transform="translate(10 8)">
        <rect x="46.5" y="51" width="7.4" height="14" rx="3.7" fill="#3A3229" opacity=".55"/>
        <rect x="66.1" y="51" width="7.4" height="14" rx="3.7" fill="#3A3229" opacity=".55"/>
        <path d="M55.4 70q4.6-4 9.2 0" stroke="#3A3229" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>
      </g>
      <text x="112" y="34" font-size="20" font-weight="900" fill="#E0D3B8">?</text>
      <text x="16" y="48" font-size="14" font-weight="900" fill="#E6DAC1">z</text>
    </svg>`;
  }

  /* 拍照取景的剪影人 */
  function silhouette() {
    return `<svg class="shadow-man" viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="60" cy="150" rx="30" ry="5" fill="#000" opacity=".18"/>
      <circle cx="60" cy="52" r="26" fill="#6E7A85"/>
      <path d="M60 84c-22 0-34 14-34 34v20h68v-20c0-20-12-34-34-34Z" fill="#6E7A85"/>
    </svg>`;
  }

  return { art, empty, silhouette, ACC };
})();

/* =========================================================================
   线性小图标（底部导航 / 返回 / 播放等）
   ========================================================================= */
const Icon = {
  home: `<svg viewBox="0 0 24 24"><path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.8 20v-5.5h4.4V20"/></svg>`,
  robot: `<svg viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="11" rx="4"/><path d="M12 8V4.5"/><circle cx="12" cy="3.2" r="1.2"/><circle cx="9" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="13" r="1" fill="currentColor" stroke="none"/><path d="M9.5 16.2h5"/></svg>`,
  bell: `<svg viewBox="0 0 24 24"><path d="M18 15.5V10a6 6 0 1 0-12 0v5.5L4.2 18h15.6Z"/><path d="M9.5 18a2.5 2.5 0 0 0 5 0"/></svg>`,
  user: `<svg viewBox="0 0 24 24"><circle cx="12" cy="8.4" r="3.9"/><path d="M4.6 20.2c.6-4 3.7-6.2 7.4-6.2s6.8 2.2 7.4 6.2"/></svg>`,
  back: `<svg viewBox="0 0 24 24"><path d="M14.5 5 8 12l6.5 7"/></svg>`,
  chev: `<svg viewBox="0 0 24 24"><path d="M9.5 5 16 12l-6.5 7"/></svg>`,
  up: `<svg viewBox="0 0 24 24"><path d="M12 19V6"/><path d="M6.5 11.5 12 6l5.5 5.5"/></svg>`,
  plus: `<svg viewBox="0 0 24 24"><path d="M12 5.5v13M5.5 12h13"/></svg>`,
  check: `<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10"/></svg>`,
  scan: `<svg viewBox="0 0 24 24"><path d="M4 8.5V5.5A1.5 1.5 0 0 1 5.5 4h3M15.5 4h3A1.5 1.5 0 0 1 20 5.5v3M20 15.5v3a1.5 1.5 0 0 1-1.5 1.5h-3M8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-3"/><path d="M8 12h8" opacity=".5"/></svg>`,
  clock: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`,
  phone: `<svg viewBox="0 0 24 24"><path d="M7 3.8h10v16.4H7z" opacity="0"/><path d="M6.5 4.5c4.5 6 6.5 9 11 15" opacity="0"/><path d="M8 20.2c4-1.5 8-1.5 8-1.5s4 0 0 0"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24"><path d="M5 12h13"/><path d="M13 6.5 18.5 12 13 17.5"/></svg>`
};
