/* =========================================================================
   办公小管家 · 设备自适应层

   职责：
     1. 判断当前是「手机 / 折叠屏 / 平板 / 桌面」，写到 <html data-dev>；
     2. 记录宽度档位 data-wtier（xs <340 / sm <390 / md <520 / lg <768 / tab <1024 / xl）；
     3. 记录横竖屏 data-orient，供样式做横屏紧凑布局；
     4. 用真实 innerHeight 维护 --app-h，替代部分老 WebView 不支持的 100dvh；
     5. 尺寸变化（旋转、分屏、折叠屏展开）时重算，并广播 devicechange。

   样式层见 css/adaptive.css，两边靠同一组 data-* 属性对齐。
   ========================================================================= */
(function () {
  const root = document.documentElement;
  const UA = navigator.userAgent || '';
  const touchPoints = navigator.maxTouchPoints || 0;
  const hasTouch = touchPoints > 1;

  /* ------------------------------------------------------------ 设备类型 */

  // iPadOS 13+ 的 UA 伪装成 Macintosh，靠“触点数”认出来
  const isIPad = /iPad/i.test(UA) || (/Macintosh/i.test(UA) && hasTouch);
  const isAndroid = /Android/i.test(UA);
  // 安卓平板 UA 不带 "Mobile"；手机才带
  const isAndroidTablet = isAndroid && !/Mobile/i.test(UA);
  const isHandheld = /iPhone|iPod|Android|Mobile|Windows Phone|HarmonyOS/i.test(UA);

  function detectKind() {
    if (isIPad || isAndroidTablet) return 'tablet';
    if (isHandheld) {
      // 少数安卓平板 UA 里也带 Mobile，用屏幕最短边兜一层（手机 360~480，平板 700+）
      const shortSide = Math.min(screen.width || 0, screen.height || 0);
      if (isAndroid && shortSide >= 700) return 'tablet';
      return 'phone';
    }
    // 桌面系统的触屏设备（Surface 平板模式等）：屏幕最短边够大就按平板走，
    // 排除 Windows，避免带触屏的笔记本把桌面预览也变成全宽
    if (hasTouch && !/Windows NT/i.test(UA) && Math.min(screen.width, screen.height) >= 600) {
      return 'tablet';
    }
    return 'desktop';
  }

  const kind = detectKind();

  /* ------------------------------------------------------------ 宽度档位 */

  function tierOf(w) {
    if (w < 340) return 'xs';   // iPhone SE 一代 / 折叠屏外屏 / 老 320 机
    if (w < 390) return 'sm';   // 360 / 375
    if (w < 520) return 'md';   // 390 / 412 / 430
    if (w < 768) return 'lg';   // 折叠屏展开 / 小平板竖屏
    if (w < 1024) return 'tab'; // iPad 竖屏 / 安卓平板竖屏
    return 'xl';                // 平板横屏 / 桌面
  }

  /* ------------------------------------------------------------ 状态与提交 */

  const state = { kind, tier: '', orient: '', w: 0, h: 0 };
  let frame = 0;
  let lastNotify = 0;

  function commit(w, h) {
    const changed = state.w !== w || state.h !== h ||
      state.tier !== tierOf(w) || state.orient !== (w > h ? 'land' : 'port');

    state.w = w;
    state.h = h;
    state.tier = tierOf(w);
    state.orient = w > h ? 'land' : 'port';

    root.setAttribute('data-dev', state.kind);
    root.setAttribute('data-wtier', state.tier);
    root.setAttribute('data-orient', state.orient);
    root.style.setProperty('--app-h', h + 'px');
    root.style.setProperty('--app-w', w + 'px');

    // 供样式做「横屏矮屏」判断
    root.classList.toggle('is-short', h <= 560);
    root.classList.toggle('is-tablet', state.kind === 'tablet');

    if (changed) {
      const now = Date.now();
      // 旋转过程中 WebView 会连续触发多次 resize，节流一下
      if (now - lastNotify > 120) {
        lastNotify = now;
        try {
          window.dispatchEvent(new CustomEvent('devicechange', { detail: { ...state } }));
        } catch (e) { /* 老内核不支持 CustomEvent 构造 */ }
      }
    }
  }

  function measure(force) {
    const w = Math.round(window.innerWidth || root.clientWidth || 0);
    const h = Math.round(window.innerHeight || root.clientHeight || 0);
    if (!w || !h) return;
    // 地址栏收起 / 键盘弹起只会让高度变化几十到一百多 px，
    // 这类变化不重排整页（否则底部栏会跳），只有旋转或明显变尺寸才更新
    if (!force && w === state.w && Math.abs(h - state.h) < 150) return;
    commit(w, h);
  }

  function schedule(force) {
    if (frame) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(function () {
      frame = 0;
      measure(force);
    });
  }

  /* ------------------------------------------------------------ 首次执行 */

  commit(
    Math.round(window.innerWidth || root.clientWidth || 0),
    Math.round(window.innerHeight || root.clientHeight || 0)
  );

  /* ------------------------------------------------------------ 变化监听 */

  window.addEventListener('resize', function () { schedule(false); }, { passive: true });

  window.addEventListener('orientationchange', function () {
    // 部分机型旋转瞬间拿到的还是旧尺寸，隔两拍再量一次
    setTimeout(function () { schedule(true); }, 180);
    setTimeout(function () { schedule(true); }, 520);
  }, { passive: true });

  // 从后台切回来（分屏、折叠屏展开）时补一次
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) schedule(true);
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) schedule(true);
  });

  // 支持虚拟键盘/视口变化的浏览器：用 visualViewport 兜一层，但仍不让键盘改布局
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      if (Math.abs(window.visualViewport.width - state.w) > 2) schedule(true);
    }, { passive: true });
  }

  /* ------------------------------------------------------------ 对外接口 */

  window.Device = {
    get kind() { return state.kind; },
    get tier() { return state.tier; },
    get orient() { return state.orient; },
    get w() { return state.w; },
    get h() { return state.h; },
    isTablet: function () { return state.kind === 'tablet'; },
    isPhone: function () { return state.kind === 'phone'; },
    isDesktop: function () { return state.kind === 'desktop'; },
    isLandscape: function () { return state.orient === 'land'; },
    /** 横屏矮屏：底栏、页头都要收紧 */
    isShort: function () { return state.h <= 560; },
    /** 手动触发一次重算（例如切完主题、打开全屏 3D 之后） */
    refresh: function () { schedule(true); }
  };
})();
