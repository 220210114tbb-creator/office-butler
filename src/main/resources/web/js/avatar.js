/* =========================================================================
   办公小管家 · 头像系统
   -------------------------------------------------------------------------
   两种来源：
     1. 15 张系统自带头像（纯 SVG 现画，零图片资源，APK 体积不增加）
     2. 用户自己上传 —— 电脑端弹文件选择器，手机端弹相册
        （Android WebView 壳已实现 onShowFileChooser，<input type=file> 直接可用）
   上传后会居中裁成 256×256 的 JPEG 再存，一张约 15~35KB，
   既不会把本地存储撑爆，也不会让服务端数据库变大。
   ========================================================================= */

const Avatar = (function () {

  /* ---------------------------------------------------------- 头像框
     王者荣耀那种「框」的思路：不换脸，只在头像外圈加一层装饰。
     女同事默认兔耳（疯狂动物城 2 的朱迪那种长耳 + 粉色内耳），
     男同事默认狐耳（尼克那种橘色尖耳 + 深色耳尖），都做得俏皮一点。
     ---------------------------------------------------------- */

  const FRAMES = [
    { id: 'none',   name: '不戴',   desc: '干净利落' },
    { id: 'bunny',  name: '兔耳',   desc: '长耳 · 俏皮' },
    { id: 'fox',    name: '狐耳',   desc: '尖耳 · 机灵' },
    { id: 'cat',    name: '猫耳',   desc: '软耳 · 傲娇' },
    { id: 'bear',   name: '熊耳',   desc: '圆耳 · 憨憨' },
    { id: 'panda',  name: '熊猫耳', desc: '黑白 · 团子' },
    { id: 'deer',   name: '小鹿角', desc: '枝角 · 温柔' },
    { id: 'tiger',  name: '虎耳',   desc: '条纹 · 元气' },
    { id: 'crown',  name: '金冠',   desc: '金色 · 小小主角' },
    { id: 'star',   name: '星环',   desc: '星星 · 会发光' },
    { id: 'flower', name: '花环',   desc: '春日 · 花香' }
  ];

  /** 当前该戴哪个框：none/自定义优先，未设置时按性别给个默认（随时可换） */
  function frameOf(u) {
    u = u || (Store.s && Store.s.user) || {};
    const f = u.frame;
    if (FRAMES.some(x => x.id === f)) return f;
    return u.gender === 'male' ? 'fox' : 'bunny';
  }

  /* 每个框的几何：耳朵/配饰画在头像上方，外圈统一 3,33,94x94 */
  const FRAME_ART = {
    bunny: {
      ring: '#B9B5C9',
      defs: `<linearGradient id="bunOuter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#CFCCDD"/><stop offset="1" stop-color="#A7A3B8"/></linearGradient>`,
      art: `
        <path d="M30 36 C22 26 20 8 27 2 C34 -3 40 8 42 24 L43 38 Z"
              fill="url(#bunOuter)" stroke="#6E6A80" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M31 33 C27 23 27 11 30 7 C33 4 36 12 37 22 L37 33 Z" fill="#F8B7C9"/>
        <path d="M70 36 C78 24 82 6 74 3 C67 0 62 12 60 26 L59 38 Z"
              fill="url(#bunOuter)" stroke="#6E6A80" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M69 33 C74 22 76 11 73 8 C70 5 66 14 65 23 L65 33 Z" fill="#F8B7C9"/>
        <path d="M74 4 q7 -3 9 3" stroke="#6E6A80" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
      pendant: '🥕'
    },
    fox: {
      ring: '#E59A54',
      defs: `<linearGradient id="foxOuter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#F7A85C"/><stop offset="1" stop-color="#E07A33"/></linearGradient>`,
      art: `
        <path d="M28 40 L22 6 L48 26 Z" fill="url(#foxOuter)" stroke="#6B4327" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M29 33 L26 13 L40 26 Z" fill="#FFE7D2"/>
        <path d="M22 6 L30 14 L25 20 Z" fill="#4B3123"/>
        <path d="M72 40 L80 8 L53 26 Z" fill="url(#foxOuter)" stroke="#6B4327" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M70 33 L76 15 L61 26 Z" fill="#FFE7D2"/>
        <path d="M80 8 L72 15 L77 21 Z" fill="#4B3123"/>`,
      pendant: '🐾'
    },
    cat: {
      ring: '#E8A87C',
      art: `
        <path d="M32 40 L26 8 L52 26 Z" fill="#F7DCC6" stroke="#B98A62" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M33 34 L30 16 L44 27 Z" fill="#F7B3BE"/>
        <path d="M68 40 L74 8 L48 26 Z" fill="#F7DCC6" stroke="#B98A62" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M67 34 L70 16 L56 27 Z" fill="#F7B3BE"/>`,
      pendant: '🐟'
    },
    bear: {
      ring: '#C89A6A',
      art: `
        <circle cx="25" cy="24" r="15" fill="#C89A6A" stroke="#8E6743" stroke-width="2.2"/>
        <circle cx="25" cy="24" r="7.5" fill="#EBCBAE"/>
        <circle cx="75" cy="24" r="15" fill="#C89A6A" stroke="#8E6743" stroke-width="2.2"/>
        <circle cx="75" cy="24" r="7.5" fill="#EBCBAE"/>`,
      pendant: '🍯'
    },
    panda: {
      ring: '#9AA0A6',
      art: `
        <circle cx="23" cy="22" r="15" fill="#2F3238"/>
        <circle cx="23" cy="22" r="8" fill="#4B4F57"/>
        <circle cx="77" cy="22" r="15" fill="#2F3238"/>
        <circle cx="77" cy="22" r="8" fill="#4B4F57"/>`,
      pendant: '🎋'
    },
    deer: {
      ring: '#C9A227',
      art: `
        <path d="M38 34 C34 24 26 20 22 10 M32 26 C28 22 26 16 28 10 M26 18 C22 16 18 16 14 18"
              stroke="#B4854F" stroke-width="3.4" fill="none" stroke-linecap="round"/>
        <path d="M62 34 C66 24 74 20 78 10 M68 26 C72 22 74 16 72 10 M74 18 C78 16 82 16 86 18"
              stroke="#B4854F" stroke-width="3.4" fill="none" stroke-linecap="round"/>
        <circle cx="22" cy="9" r="3.4" fill="#E8C98A"/>
        <circle cx="78" cy="9" r="3.4" fill="#E8C98A"/>`,
      pendant: '🌿'
    },
    tiger: {
      ring: '#F0A03C',
      art: `
        <circle cx="25" cy="26" r="15" fill="#F7C07A" stroke="#B87433" stroke-width="2.2"/>
        <circle cx="25" cy="26" r="7.5" fill="#FFDFC0"/>
        <path d="M25 13 L25 22 M18 16 L21 24 M32 16 L29 24" stroke="#5B3A1E" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="75" cy="26" r="15" fill="#F7C07A" stroke="#B87433" stroke-width="2.2"/>
        <circle cx="75" cy="26" r="7.5" fill="#FFDFC0"/>
        <path d="M75 13 L75 22 M68 16 L71 24 M82 16 L79 24" stroke="#5B3A1E" stroke-width="2.6" stroke-linecap="round"/>`,
      pendant: '⚡'
    },
    crown: {
      ring: '#E8C158',
      art: `
        <path d="M30 30 L26 8 L42 19 L50 6 L58 19 L74 8 L70 30 Z"
              fill="#FFD453" stroke="#C08F1E" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="50" cy="12" r="3.2" fill="#FFF3C4"/>
        <circle cx="34" cy="26" r="2.4" fill="#F0755C"/>
        <circle cx="66" cy="26" r="2.4" fill="#7BB8E8"/>`,
      pendant: '👑'
    },
    star: {
      ring: '#8B9BF0',
      art: `
        <path d="M50 6 L55.6 20.4 L71 21 L58.8 30.6 L63 45.6 L50 37 L37 45.6 L41.2 30.6 L29 21 L44.4 20.4 Z"
              fill="#FFE07A" stroke="#E0A83C" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="22" cy="26" r="3" fill="#B7C4FF"/>
        <circle cx="79" cy="24" r="2.4" fill="#B7C4FF"/>
        <circle cx="16" cy="48" r="2" fill="#D8C7FF"/>`,
      pendant: '⭐'
    },
    flower: {
      ring: '#F2A0BC',
      art: `
        <g fill="#FFC7DA" stroke="#E8879F" stroke-width="1.4">
          <circle cx="24" cy="20" r="6"/><circle cx="34" cy="13" r="5"/><circle cx="44" cy="9" r="4.4"/>
          <circle cx="76" cy="20" r="6"/><circle cx="66" cy="13" r="5"/><circle cx="56" cy="9" r="4.4"/>
        </g>
        <g fill="#FFF0B8">
          <circle cx="24" cy="20" r="2.4"/><circle cx="34" cy="13" r="2"/><circle cx="44" cy="9" r="1.8"/>
          <circle cx="76" cy="20" r="2.4"/><circle cx="66" cy="13" r="2"/><circle cx="56" cy="9" r="1.8"/>
        </g>`,
      pendant: '🌸'
    }
  };

  /** 耳朵 + 外圈，单独一层 SVG，叠在头像上方 */
  function frameSvg(id) {
    const a = FRAME_ART[id];
    if (!a) return '';
    const pend = a.pendant
      ? `<circle cx="85" cy="111" r="14" fill="#fff" stroke="${a.ring}" stroke-width="2"/>
         <text x="85" y="118" text-anchor="middle" font-size="17">${a.pendant}</text>`
      : '';
    return `<svg class="avx-fr" viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true">
      ${a.defs ? `<defs>${a.defs}</defs>` : ''}
      ${a.art}
      <rect x="3" y="33" width="94" height="94" rx="34" fill="none"
            stroke="${a.ring}" stroke-width="3" opacity=".95"/>
      ${pend}
    </svg>`;
  }

  /** 给头像套一层框 */
  function withFrame(svg, id) {
    if (!FRAME_ART[id]) return svg;
    return `<span class="avx avx-${id}">${svg}${frameSvg(id)}</span>`;
  }


  const PRESETS = [
    { id: 'p01', name: '奶黄', c1: '#FFE79B', c2: '#FFC53D', ink: '#3A3229', blush: '#FFAE7A', acc: 'crown', eyes: 'oval' },
    { id: 'p02', name: '薄荷', c1: '#D6F5E4', c2: '#8FD9B6', ink: '#2E3A33', blush: '#FFA8B8', acc: 'bow', eyes: 'oval' },
    { id: 'p03', name: '蜜桃', c1: '#FFDDD6', c2: '#FFA98F', ink: '#3A2A26', blush: '#FF8FA3', acc: 'flower', eyes: 'happy' },
    { id: 'p04', name: '晴空', c1: '#D8ECFB', c2: '#8FC3E8', ink: '#26343D', blush: '#FFA8B8', acc: 'cap', eyes: 'oval' },
    { id: 'p05', name: '薰衣草', c1: '#E7DEFA', c2: '#B49CE0', ink: '#332B3D', blush: '#F5A3C7', acc: 'star', eyes: 'dot' },
    { id: 'p06', name: '抹茶', c1: '#E6F3D2', c2: '#B7D98B', ink: '#2F3A26', blush: '#FFAD8F', acc: 'ahoge', eyes: 'happy' },
    { id: 'p07', name: '焦糖', c1: '#F8DFC4', c2: '#DFA971', ink: '#3B2C1C', blush: '#F58F7A', acc: 'glasses', eyes: 'dot' },
    { id: 'p08', name: '樱花', c1: '#FFE3EC', c2: '#F7A8C4', ink: '#3D2830', blush: '#FF7E9D', acc: 'bow', eyes: 'wink' },
    { id: 'p09', name: '柠檬', c1: '#FBF6C9', c2: '#E8DC6A', ink: '#3A3620', blush: '#FFA8A8', acc: 'crown', eyes: 'happy' },
    { id: 'p10', name: '海盐', c1: '#DCEBF2', c2: '#A3C4D6', ink: '#243038', blush: '#FF9FB2', acc: 'headphone', eyes: 'oval' },
    { id: 'p11', name: '葡萄', c1: '#E3DCF7', c2: '#A896DE', ink: '#2C2740', blush: '#EE9BC0', acc: 'headphone', eyes: 'dot' },
    { id: 'p12', name: '珊瑚', c1: '#FFE0D2', c2: '#FFA77E', ink: '#3A2A22', blush: '#FF8A8A', acc: 'flower', eyes: 'oval' },
    { id: 'p13', name: '云朵', c1: '#F4F6F8', c2: '#CDD6DE', ink: '#2E343A', blush: '#FFA8B8', acc: 'ahoge', eyes: 'oval' },
    { id: 'p14', name: '麦芽', c1: '#F1E2C9', c2: '#CBAE7C', ink: '#3A3122', blush: '#F09A86', acc: 'cap', eyes: 'happy' },
    { id: 'p15', name: '青柠', c1: '#E4F6CE', c2: '#A6D96B', ink: '#2C3624', blush: '#FFA98F', acc: 'star', eyes: 'wink' }
  ];

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
    const b = Math.min(255, Math.round((n & 255) * f));
    return `rgb(${r},${g},${b})`;
  }

  /** 画一张头像（100×100 坐标系），id 用于渐变唯一化 */
  function svgOf(p, uid) {
    const gid = 'avg' + uid;
    const dark = shade(p.c2, 0.86);

    let eyes = '';
    if (p.eyes === 'happy') {
      eyes = `<path d="M32 52 q6 -8 12 0" stroke="${p.ink}" stroke-width="4" fill="none" stroke-linecap="round"/>
              <path d="M56 52 q6 -8 12 0" stroke="${p.ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    } else if (p.eyes === 'dot') {
      eyes = `<circle cx="38" cy="52" r="5.2" fill="${p.ink}"/>
              <circle cx="62" cy="52" r="5.2" fill="${p.ink}"/>
              <circle cx="39.6" cy="50" r="1.7" fill="#fff" opacity=".95"/>
              <circle cx="63.6" cy="50" r="1.7" fill="#fff" opacity=".95"/>`;
    } else if (p.eyes === 'wink') {
      eyes = `<ellipse cx="38" cy="52" rx="5.2" ry="7.4" fill="${p.ink}"/>
              <path d="M55 52 q6 6 13 0" stroke="${p.ink}" stroke-width="4" fill="none" stroke-linecap="round"/>
              <circle cx="39.8" cy="49" r="1.8" fill="#fff" opacity=".95"/>`;
    } else {
      eyes = `<ellipse cx="38" cy="52" rx="5.4" ry="7.8" fill="${p.ink}"/>
              <ellipse cx="62" cy="52" rx="5.4" ry="7.8" fill="${p.ink}"/>
              <circle cx="39.8" cy="49" r="1.9" fill="#fff" opacity=".95"/>
              <circle cx="63.8" cy="49" r="1.9" fill="#fff" opacity=".95"/>`;
    }

    let acc = '';
    switch (p.acc) {
      case 'crown':
        acc = `<path d="M32 16 l7 -12 6 7 5 -7 7 12 z" fill="#FFD84D" stroke="#DCA423" stroke-width="2.2" stroke-linejoin="round"/>
               <circle cx="38" cy="7" r="2.2" fill="#FFF2B8"/>`;
        break;
      case 'bow':
        acc = `<path d="M74 20 l-12 -5 v10 z" fill="#FF7E9D"/>
               <path d="M74 20 l12 -5 v10 z" fill="#FF7E9D"/>
               <circle cx="74" cy="20" r="3.6" fill="#FFB3C6"/>`;
        break;
      case 'flower':
        acc = `<g transform="translate(76 18)">
                 <circle cx="0" cy="-6" r="4.2" fill="#FF9EC4"/><circle cx="6" cy="0" r="4.2" fill="#FF9EC4"/>
                 <circle cx="0" cy="6" r="4.2" fill="#FF9EC4"/><circle cx="-6" cy="0" r="4.2" fill="#FF9EC4"/>
                 <circle cx="0" cy="0" r="3.4" fill="#FFE28A"/></g>`;
        break;
      case 'cap':
        acc = `<path d="M14 26 q36 -22 72 0 q0 -6 -36 -8 q-36 2 -36 8z" fill="${shade(p.c2, 0.7)}"/>
               <path d="M12 26 q6 6 18 4 v-4 z" fill="${shade(p.c2, 0.55)}"/>
               <rect x="24" y="14" width="52" height="8" rx="4" fill="${shade(p.c2, 0.78)}"/>`;
        break;
      case 'headphone':
        acc = `<path d="M16 44 q0 -34 34 -34 q34 0 34 34" stroke="#4A4A55" stroke-width="6" fill="none" stroke-linecap="round"/>
               <rect x="8" y="40" width="13" height="22" rx="6" fill="#5A5A66"/>
               <rect x="79" y="40" width="13" height="22" rx="6" fill="#5A5A66"/>`;
        break;
      case 'star':
        acc = `<path d="M74 8 l3.4 7 7.6 1.1 -5.5 5.4 1.3 7.6 -6.8 -3.6 -6.8 3.6 1.3 -7.6 -5.5 -5.4 7.6 -1.1z"
                 fill="#FFD84D" stroke="#E0A82E" stroke-width="1.6" stroke-linejoin="round" transform="translate(0 6)"/>`;
        break;
      case 'glasses':
        acc = `<rect x="28" y="44" width="20" height="16" rx="7" fill="none" stroke="#4A4038" stroke-width="2.6"/>
               <rect x="52" y="44" width="20" height="16" rx="7" fill="none" stroke="#4A4038" stroke-width="2.6"/>
               <path d="M48 52 h4" stroke="#4A4038" stroke-width="2.6"/>`;
        break;
      case 'ahoge':
        acc = `<path d="M50 15 q-2 -12 8 -13 q-4 5 1 9" stroke="${p.ink}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
        break;
      default:
        break;
    }

    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="av-svg">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stop-color="${p.c1}"/>
          <stop offset="1" stop-color="${p.c2}"/>
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="93" rx="25" ry="5" fill="rgba(120,90,30,.15)"/>
      <ellipse cx="17" cy="36" rx="8.5" ry="11" fill="${p.c2}"/>
      <ellipse cx="83" cy="36" rx="8.5" ry="11" fill="${p.c2}"/>
      <rect x="12" y="15" width="76" height="73" rx="33" fill="url(#${gid})"/>
      <ellipse cx="34" cy="30" rx="13" ry="8" fill="rgba(255,255,255,.45)"/>
      <ellipse cx="26" cy="65" rx="6" ry="4" fill="${p.blush}" opacity=".7"/>
      <ellipse cx="74" cy="65" rx="6" ry="4" fill="${p.blush}" opacity=".7"/>
      ${eyes}
      <path d="M45 67 q5 6 10 0" stroke="${p.ink}" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${acc}
      <rect x="12" y="15" width="76" height="73" rx="33" fill="none" stroke="${dark}" stroke-width="1.2" opacity=".35"/>
    </svg>`;
  }

  /** 分布式占用：同一个工号永远拿到同一张预置头像 */
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < String(s).length; i++) {
      h ^= String(s).charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function presetById(id) {
    return PRESETS.find(p => p.id === id) || null;
  }

  /** 当前用户的头像值：dataURL 或 p01~p15 或空（空=按工号分配） */
  function current() {
    const u = (Store.s && Store.s.user) || {};
    return u.avatar || '';
  }

  /**
   * 渲染头像 HTML
   * @param opt  { emp, avatar, size, cls }
   *   avatar 优先（服务端下发的 dataURL / 预置 id），其次 emp 对应的预置
   */
  function html(opt) {
    opt = opt || {};
    const uid = Math.random().toString(36).slice(2, 8);
    const v = opt.avatar !== undefined ? opt.avatar : '';
    let out;
    if (v && v.indexOf('data:') === 0) {
      out = `<img class="av-img ${opt.cls || ''}" src="${v}" alt="">`;
    } else {
      let p = presetById(v);
      if (!p) {
        const key = opt.emp || (Net && Net.emp) || 'E0128';
        p = PRESETS[hash(key + '|av') % PRESETS.length];
      }
      out = svgOf(p, uid);
    }
    // 只有显式传 frame 才套框（同事列表保持干净）
    return opt.frame ? withFrame(out, opt.frame) : out;
  }

  /** 我的头像（自动取本地设定 + 头像框） */
  function me(cls) {
    return html({ avatar: current(), emp: Net.emp, cls: cls, frame: frameOf() });
  }

  /* ---------------------------------------------------------- 上传与保存 */

  function pickFile(cb) {
    let inp = document.getElementById('avatar-file');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.id = 'avatar-file';
      inp.style.position = 'fixed';
      inp.style.left = '-9999px';
      document.body.appendChild(inp);
    }
    inp.value = '';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (f) cb(f);
    };
    // 必须由用户点击手势触发，否则手机端会被安全策略拦下
    inp.click();
  }

  /** 居中裁剪 + 缩放到 256×256，压成 JPEG */
  function compress(file, cb) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const S = 256;
        const cv = document.createElement('canvas');
        cv.width = S;
        cv.height = S;
        const ctx = cv.getContext('2d');
        const k = Math.max(S / img.width, S / img.height);
        const w = img.width * k;
        const h = img.height * k;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, S, S);
        ctx.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
        cb(cv.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => UI.toast('这张图片读不出来，换一张试试');
      img.src = reader.result;
    };
    reader.onerror = () => UI.toast('读取文件失败');
    reader.readAsDataURL(file);
  }

  /** 本地每月额度 key：自定义照片每月最多 5 次（按手机号隔离，双端一致） */
  function quotaKey() {
    const phone = (Store.s && Store.s.user && Store.s.user.phone) || 'local';
    return 'officebuddy.avatarquota.' + phone;
  }
  function localQuota() {
    const month = new Date().toISOString().slice(0, 7);
    let q = null;
    try { q = JSON.parse(localStorage.getItem(quotaKey()) || 'null'); } catch (e) { }
    if (!q || q.month !== month) q = { month: month, used: 0 };
    return q;
  }
  function bumpLocalQuota() {
    const q = localQuota();
    q.used += 1;
    try { localStorage.setItem(quotaKey(), JSON.stringify(q)); } catch (e) { }
  }

  function save(value, cb) {
    // 统一本地立即生效：预置头像、恢复默认、自定义照片都即时写入，不再等待审核
    const isPhoto = value && value.indexOf('data:') === 0;
    if (isPhoto) {
      const q = localQuota();
      if (q.used >= 5) {
        if (cb) cb({ ok: false, msg: '本月更换照片次数已用完（每月最多 5 次），下月 1 号重置' });
        return;
      }
      bumpLocalQuota();
    }
    Store.s.user.avatar = value;
    Store.save();
    if (cb) cb({ ok: true, status: 'active' });
    App.refresh(true);
  }

  /* ---------------------------------------------------------- 选择器面板 */

  function openPicker() {
    const cur = current();

    const renderQuota = () => {
      const q = document.getElementById('av-quota');
      if (!q) return;
      const quota = localQuota();
      const left = 5 - quota.used;
      q.innerHTML = left > 0
        ? `本月还可上传 <b>${left}</b> 次自定义照片（每月限 5 次，选择后立即生效）`
        : '本月上传次数已用完，下月 1 号重置';
      q.style.color = left > 0 ? '' : '#D85A30';
    };

    UI.sheet(`
      <h3>换个头像</h3>
      <p class="desc">可以选一张系统头像，也可以用自己的照片（选完立即生效）</p>

      <div class="av-cur">
        <div class="av-cur-box" id="av-preview">${html({ avatar: cur })}</div>
        <div class="av-cur-tip">
          <div class="f13 b8">当前头像</div>
          <div class="f11 sub" style="margin-top:3px">支持 JPG / PNG，会自动裁成正方形</div>
        </div>
      </div>

      <div id="av-quota" class="f11 sub" style="text-align:center;margin-top:8px"></div>

      <div class="av-grid">
        ${PRESETS.map(p => `
          <button class="av-cell ${cur === p.id ? 'on' : ''}" data-av="${p.id}" title="${p.name}">
            ${svgOf(p, 'g' + p.id)}
            <span>${p.name}</span>
          </button>`).join('')}
      </div>

      <div class="btn-row" style="margin-top:14px">
        <button class="btn ghost" style="flex:1" id="av-upload">从${/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? '相册' : '电脑'}选择</button>
        <button class="btn" style="flex:1" id="av-reset">恢复默认</button>
      </div>
      <div class="center f11 sub" style="margin-top:10px">自定义照片选择后立即生效，无需审核</div>
    `, (sheet) => {
      const preview = sheet.querySelector('#av-preview');
      renderQuota();

      sheet.querySelectorAll('[data-av]').forEach(b => {
        b.addEventListener('click', () => {
          const p = presetById(b.dataset.av);
          if (!p) return;
          preview.innerHTML = svgOf(p, 'pv' + Date.now());
          sheet.querySelectorAll('[data-av]').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
          save(p.id, () => UI.toast('头像已更新'));
        });
      });
      sheet.querySelector('#av-upload').addEventListener('click', () => {
        pickFile(f => {
          if (f.size > 12 * 1024 * 1024) return UI.toast('图片太大了，请选择 12MB 以内的');
          compress(f, data => {
            save(data, o => {
              if (o && o.ok) {
                preview.innerHTML = `<img class="av-img" src="${data}" alt="">`;
                sheet.querySelectorAll('[data-av]').forEach(x => x.classList.remove('on'));
                UI.toast('头像已更新');
                renderQuota();
              } else {
                UI.toast((o && o.msg) || '操作失败');
              }
            });
          });
        });
      });
      sheet.querySelector('#av-reset').addEventListener('click', () => {
        save('', () => UI.toast('已恢复默认头像'));
      });
    });
  }

  /* ---------------------------------------------------------- 头像框选择 */

  function openFramePicker() {
    const u = (Store.s && Store.s.user) || {};
    const cur = frameOf(u);
    const curAvatar = current();

    UI.sheet(`
      <h3>挑个喜欢的头像框</h3>
      <p class="desc">${FRAMES.length - 1} 款随便选，戴哪个只看你喜欢</p>

      <div class="fx-grid">
        ${FRAMES.map(f => `
          <button class="fx-cell ${cur === f.id ? 'on' : ''}" data-frame="${f.id}">
            <span class="fx-pv">${html({ avatar: curAvatar, emp: Net.emp, frame: f.id })}</span>
            <b>${f.name}</b>
            <em>${f.desc}</em>
          </button>`).join('')}
      </div>

      <div class="f11 sub center" style="margin-top:12px;line-height:1.7">
        头像框只影响你自己看到的头像，不影响工牌与人脸识别
      </div>
      <button class="btn block mt12" data-close="1" onclick="UI.closeSheet()">完成</button>
    `, (sheet) => {
      sheet.querySelectorAll('[data-frame]').forEach(b => {
        b.addEventListener('click', () => {
          const id = b.dataset.frame;
          Store.s.user.frame = id === 'none' ? 'none' : id;
          Store.save();
          sheet.querySelectorAll('[data-frame]').forEach(x => x.classList.toggle('on', x === b));
          sheet.querySelectorAll('[data-frame] .fx-pv').forEach((x, i) => {
            const f = FRAMES[i];
            x.innerHTML = html({ avatar: curAvatar, emp: Net.emp, frame: f.id });
          });
          const nm = (FRAMES.find(f => f.id === id) || {}).name || '';
          UI.toast(id === 'none' ? '已取下头像框' : '已换上「' + nm + '」');
          App.refresh(true);
        });
      });
    });
  }


  return {
    PRESETS, FRAMES, html, me, current, frameOf, openPicker, openFramePicker,
    save, svgOf, presetById, pickFile, compress
  };

})();

window.Avatar = Avatar;
