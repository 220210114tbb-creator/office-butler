/* =========================================================================
   页面：设置（桌面软件式面板）
   -------------------------------------------------------------------------
   参考"元气桌面"的设置窗口：
     左边一列图标 + 文字标签（选中项整块高亮），右边是内容区，
     分组标题 + 右侧延伸的细分隔线，下面是复选框 / 下拉框。
   手机上（宽度不足）自动把左侧竖排栏折成顶部横向胶囊，内容仍在下方 —— 
   一套代码两个端都好用。
   ========================================================================= */

var PAGES = PAGES || {};

/* ------------------------------------------------------------ 主题应用 */

const Settings = {
  get s() {
    return (Store.s && Store.s.settings) || {};
  },

  /** 外观模式：light / dark / system（默认跟随系统） */
  appearance() {
    const a = this.s.appearance;
    if (a === 'light' || a === 'dark' || a === 'system') return a;
    // 老数据只有 dark 布尔值，做一次兼容迁移（并写回，避免 apply 后又被当成 deep）
    const v = this.s.dark ? 'dark' : 'system';
    this.s.appearance = v;
    return v;
  },

  systemDark() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (e) { return false; }
  },

  isDark() {
    const a = this.appearance();
    if (a === 'dark') return true;
    if (a === 'light') return false;
    return this.systemDark();
  },

  /** 把主题/圆角/动效写到 <html> 上，全局 CSS 变量随之切换 */
  apply() {
    const s = this.s;
    const root = document.documentElement;
    const dark = this.isDark();
    // 同步回 settings.dark，历史代码里还有按这个字段判断的地方
    s.dark = dark;
    root.dataset.theme = dark ? 'dark' : (s.theme || 'cream');
    root.dataset.appearance = this.appearance();
    root.dataset.radius = ({ 直角: 'sharp', 标准: 'std', 大圆角: 'round' })[s.radius] || 'std';
    root.dataset.motion = s.motion === false ? 'off' : 'on';
    // 手机状态栏 / 桌面标题栏跟随底色
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#23252B' : '#FAF3E4');
    this.watchSystem();
  },

  /** 系统深浅色变化时，只有「跟随系统」模式才自动切换 */
  watchSystem() {
    if (this._mq) return;
    try {
      this._mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => {
        if (this.appearance() !== 'system') return;
        this.apply();
        // 让页面里用内联浅色写死的局部（如首页 hero 文案）跟着重绘一次
        if (typeof App !== 'undefined' && App.refresh) App.refresh(true);
      };
      if (this._mq.addEventListener) this._mq.addEventListener('change', onChange);
      else if (this._mq.addListener) this._mq.addListener(onChange);
    } catch (e) { }
  },

  set(k, v) {
    Store.s.settings[k] = v;
    Store.save();
    this.apply();
  },

  /** 估算本地占用（KB）。存档是按账号存在 officebuddy.state.<手机号> 里的，
      以前写死成 officebuddy.state 取不到东西，头像和业务数据永远显示 0。 */
  usage() {
    let bytes = 0;
    try {
      for (const k in localStorage) {
        if (Object.prototype.hasOwnProperty.call(localStorage, k)) {
          bytes += (localStorage.getItem(k) || '').length * 2;
        }
      }
    } catch (e) { }
    let state = 0;
    try {
      // 注意：account.js 里是 const Accounts = {...}，顶层 const 不挂到 window 上，
      // 用 window.Accounts 判断会永远拿到 undefined（头像/业务数据就会一直是 0）
      const acc = (typeof Accounts !== 'undefined' && Accounts.current) ? Accounts.current() : null;
      const raw = acc ? (localStorage.getItem(Accounts.stateKey(acc.phone)) || '') : '';
      state = raw.length * 2;
    } catch (e) { }
    const av = ((Store.s.user && Store.s.user.avatar) || '').length * 2;
    return {
      total: bytes,
      avatar: av,
      state: Math.max(0, state - av),
      cache: Math.max(0, bytes - state)
    };
  }
};
window.Settings = Settings;

/* ------------------------------------------------------------ 小组件 */

function setGroup(title, hint) {
  return `<div class="set-group"><h4>${title}</h4>${hint ? `<span>${hint}</span>` : ''}</div>`;
}

function setChk(k, label, hint) {
  const on = !!Settings.s[k];
  return `<label class="set-row set-chk">
    <input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}>
    <i class="box"></i>
    <span class="lb">${label}${hint ? `<em>${hint}</em>` : ''}</span>
  </label>`;
}

/** 三档分段选择（浅色 / 深色 / 跟随系统） */
function setSeg(label, hint, opts, cur) {
  return `<div class="set-row set-segrow">
    <span class="lb">${label}${hint ? `<em>${hint}</em>` : ''}</span>
    <div class="set-seg">
      ${opts.map(o => `<button class="${cur === o.v ? 'on' : ''}" data-act="setAppearance" data-v="${o.v}">${o.n}</button>`).join('')}
    </div>
  </div>`;
}

function setSel(k, label, options, hint) {
  const v = Settings.s[k];
  const list = options.map(o => (typeof o === 'string' ? { v: o, t: o } : o));
  return `<div class="set-row">
    <span class="lb">${label}${hint ? `<em>${hint}</em>` : ''}</span>
    <select class="set-sel" data-k="${k}">
      ${list.map(o => `<option value="${o.v}" ${String(o.v) === String(v) ? 'selected' : ''}>${o.t}</option>`).join('')}
    </select>
  </div>`;
}

function setText(k, label, value, hint) {
  return `<div class="set-row">
    <span class="lb">${label}${hint ? `<em>${hint}</em>` : ''}</span>
    <b class="f13" style="color:#5A544B">${value}</b>
  </div>`;
}

function setLink(label, act, hint) {
  return `<div class="set-row tap" data-act="${act}" style="cursor:pointer">
    <span class="lb">${label}${hint ? `<em>${hint}</em>` : ''}</span>
    <span style="color:#B9AE9B;font-size:16px">›</span>
  </div>`;
}

/* ------------------------------------------------------------ 页面 */

let setTab = 'basic';

/* 手机端走「分类列表 → 二级页」的结构：一屏一页，不套电脑端的左侧竖栏，
   设置项也只留手机上说得通的（没有开机自启、托盘、全局快捷键这些）。
   Device 由 device.js 在页面最前面写入，这里只在真正要渲染时读一次。 */
let _setMob = null;
function setMobile() {
  if (_setMob === null) {
    _setMob = !!(window.Device && Device.isPhone && Device.isPhone());
  }
  return _setMob;
}
let setMob = '';   // 手机端当前打开的二级页；'' 表示停在分类列表

const SET_TABS_DESK = [
  { id: 'basic', name: '基本设置', icon: 'sliders' },
  { id: 'theme', name: '外观主题', icon: 'palette' },
  { id: 'notify', name: '通知提醒', icon: 'bell' },
  { id: 'privacy', name: '安全隐私', icon: 'lock' },
  { id: 'space', name: '存储空间', icon: 'disk' },
  { id: 'keys', name: '快捷键', icon: 'keyboard' },
  { id: 'about', name: '关于反馈', icon: 'info' }
];

const SET_TABS_MOBILE = [
  { id: 'basic', name: '通用', icon: 'sliders' },
  { id: 'theme', name: '外观与主题', icon: 'palette' },
  { id: 'notify', name: '通知与提醒', icon: 'bell' },
  { id: 'privacy', name: '隐私与安全', icon: 'lock' },
  { id: 'space', name: '存储空间', icon: 'disk' },
  { id: 'gesture', name: '手势与操作', icon: 'keyboard' },
  { id: 'about', name: '关于与反馈', icon: 'info' }
];

/* 外观名字，给分类列表写一句话摘要用 */
const SET_THEME_CN = { cream: '奶油', sky: '晴空', mint: '薄荷', blossom: '樱花' };
const SET_APPEAR_CN = { light: '浅色', dark: '深色', system: '跟随系统' };

/** 本机叫什么：登录设备列表和「关于」里都要写对，别在手机上显示 Windows */
function setDeviceName() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) {
    const m = ua.match(/Android\s([\d.]+)/);
    const brand = (ua.match(/;\s*([^;)]+?)\s*Build/) || [])[1];
    return (brand ? brand + ' · ' : '') + 'Android ' + (m ? m[1] : '');
  }
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone';
  return 'Windows 电脑';
}

/** 账号卡：手机端列表顶部也要一张，右侧多一个箭头表示能进去改 */
function setProfileCard(chev) {
  const u = Store.s.user;
  return `<div class="set-profile">
    <div class="set-av tap" data-act="editAvatar">${Avatar.me()}<span class="av-badge">📷</span></div>
    <div style="flex:1;min-width:0">
      <div class="between" style="gap:8px">
        <div class="f15 b9" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${u.name}</div>
        <button class="btn sm ghost" data-act="editAvatar" style="flex:0 0 auto;padding:0 9px;height:26px;font-size:11px">换头像</button>
      </div>
      <div class="f11 sub" style="margin-top:1px">${u.dept} · ${u.title}</div>
      <div class="f11 sub">工号 ${Settings.s.hideEmpNo ? 'YG*******' : u.empNo} · ${u.seat}</div>
    </div>
    ${chev ? '<span class="ia">›</span>' : ''}
  </div>`;
}

PAGES.settings = {
  view(sub) {
    const mob = setMobile();
    const tabs = mob ? SET_TABS_MOBILE : SET_TABS_DESK;
    if (sub && tabs.some(t => t.id === sub)) {
      if (mob) setMob = sub; else setTab = sub;
    }
    const cur = mob ? setMob : setTab;
    const u = Store.s.user;
    const roleName = ({ employee: '普通员工', approver: '部门审批人', admin: '行政管理员', exec: '高管' })[Settings.s.role] || '普通员工';

    /* ====================== 手机端：分类列表 ====================== */
    if (mob && !cur) {
      const us = Settings.usage();
      const used = (us.total / 1024).toFixed(1);
      const rows = [
        { id: 'basic', n: '通用', s: `默认进入${Settings.s.startPage || '首页'} · 天气与打卡`, i: 'sliders', bg: '#FFF3CC', fg: '#8A6A1B' },
        { id: 'theme', n: '外观与主题', s: `${SET_THEME_CN[Settings.s.theme] || '奶油'} · ${SET_APPEAR_CN[Settings.appearance()]}`, i: 'palette', bg: '#FBEFF3', fg: '#B4597E' },
        { id: 'notify', n: '通知与提醒', s: `${Settings.s.notify ? '通知已开' : '通知已关'} · 免打扰 ${Settings.s.dndFrom || '22:00'}–${Settings.s.dndTo || '07:00'}`, i: 'bell', bg: '#EAF3FA', fg: '#3E7EA6' },
        { id: 'privacy', n: '隐私与安全', s: `安全锁定${Settings.s.lockEnable ? '已开启' : '未开启'} · 隐藏金额`, i: 'lock', bg: '#EDF6EC', fg: '#4E8B3C' },
        { id: 'space', n: '存储空间', s: `已占用 ${used} KB`, i: 'disk', bg: '#F3EEE2', fg: '#8A7645' },
        { id: 'gesture', n: '手势与操作', s: '返回 · 回顶 · 横滑看更多', i: 'gesture', bg: '#EEF0FA', fg: '#5A5FA0' },
        { id: 'about', n: '关于与反馈', s: `v${CFG.version} · 检查更新`, i: 'info', bg: '#EFF6E8', fg: '#5C7F3E' }
      ];
      return {
        html: `
        <div class="page no-tab set-page set-mob">
          ${navBar('设置', { sub: '按你的习惯调好' })}
          <div class="set-root">
            <div class="set-body" id="set-body">
              ${setProfileCard(false)}
              <div class="set-idx">
                ${rows.map(r => `
                  <button class="set-idx-row" data-act="setEnter" data-v="${r.id}">
                    <span class="ii" style="--ib:${r.bg};--if:${r.fg}">${setIcon(r.i)}</span>
                    <span class="it"><b>${r.n}</b><em>${r.s}</em></span>
                    <span class="ia">›</span>
                  </button>`).join('')}
              </div>
              <div class="set-foot">办公小管家 v${CFG.version} · ${CFG.company}数字化中心</div>
            </div>
          </div>
        </div>`
      };
    }

    let body = '';

    /* ---------------- 通用 / 基本设置 ---------------- */
    if (cur === 'basic') {
      body = mob ? `
        ${setProfileCard(false)}

        ${setGroup('打开与启动')}
        <div class="set-card">
          ${setSel('startPage', '打开时默认进入', ['首页', '服务大厅', '我的待办', '园区动态'])}
          ${setChk('resumeLast', '接着上次的页面继续', '下次打开直接回到没办完的那件事')}
          ${setChk('wifiImg', '仅 Wi-Fi 下加载高清图', '走流量时自动省流，头像与名单照常显示')}
        </div>

        ${setGroup('首页')}
        <div class="set-card">
          ${setChk('homeWeather', '显示天气', '按手机定位展示园区实时天气')}
          ${setChk('homeLocation', '显示到岗打卡', '进入园区自动识别，不用手动点')}
          ${setChk('voiceFab', '显示语音助手悬浮键', '按住说话，少打几个字')}
        </div>

        ${setGroup('身份与权限', '演示用，正式环境由后台下发')}
        <div class="set-card">
          ${setSel('role', '当前角色', [
        { v: 'employee', t: '普通员工' },
        { v: 'approver', t: '部门审批人' },
        { v: 'admin', t: '行政管理员' },
        { v: 'exec', t: '高管' }
      ], '决定审批与看板的可见范围')}
          <div class="set-note">当前身份：<b>${roleName}</b>。普通员工只能看自己的单据；部门审批人会多出「待我审批」；行政管理员与高管可见数据看板与公告发布。</div>
        </div>

        ${setGroup('数据')}
        <div class="set-card">
          ${setLink('导出我的数据', 'exportData', '生成 JSON 文件，可发给 HR 或自己留存')}
          ${setLink('清除本地缓存', 'clearCache', '不影响已提交的业务数据')}
        </div>

        <div class="set-foot">办公小管家 v${CFG.version} · ${CFG.company}数字化中心</div>
      ` : `
        ${setProfileCard(false)}

        ${setGroup('启动与运行')}
        <div class="set-card">
          ${setChk('autoStart', '开机自动启动', '登录 Windows 后自动在后台常驻')}
          ${setChk('minimizeToTray', '关闭窗口时最小化到托盘', '程序继续运行，右键托盘图标可退出')}
          ${setSel('startPage', '打开时默认进入', ['首页', '服务大厅', '我的待办', '园区动态'])}
        </div>

        ${setGroup('主界面')}
        <div class="set-card">
          ${setChk('homeWeather', '首页显示天气', '按园区定位展示实时天气')}
          ${setChk('homeLocation', '首页显示定位打卡', '连接公司 WiFi 时自动识别')}
          ${setChk('voiceFab', '显示语音助手悬浮键', '按时段推测你可能要做的事')}
        </div>

        ${setGroup('身份与权限', '演示用，正式环境由后台下发')}
        <div class="set-card">
          ${setSel('role', '当前角色', [
        { v: 'employee', t: '普通员工' },
        { v: 'approver', t: '部门审批人' },
        { v: 'admin', t: '行政管理员' },
        { v: 'exec', t: '高管' }
      ], '决定审批与看板的可见范围')}
          <div class="set-note">当前身份：<b>${roleName}</b>。普通员工只能看自己的单据；部门审批人会多出「待我审批」；行政管理员与高管可见数据看板与公告发布。</div>
        </div>

        ${setGroup('数据')}
        <div class="set-card">
          ${setLink('导出我的数据', 'exportData', '预约 / 审批 / 订单打包成 JSON')}
          ${setLink('清除本地缓存', 'clearCache', '不影响已提交的业务数据')}
        </div>

        <div class="set-foot">办公小管家 v${CFG.version} · ${CFG.company}数字化中心</div>
      `;
    }

    /* ---------------- 外观主题 ---------------- */
    if (cur === 'theme') {
      const themes = [
        { id: 'cream', name: '奶油', a: '#FAF3E4', b: '#FFD84D' },
        { id: 'sky', name: '晴空', a: '#EAF3FA', b: '#74BAE2' },
        { id: 'mint', name: '薄荷', a: '#EDF6EC', b: '#8BCE69' },
        { id: 'blossom', name: '樱花', a: '#FBEFF3', b: '#F7A8C4' }
      ];
      body = `
        ${setGroup('主题色')}
        <div class="set-card">
          <div class="set-themes">
            ${themes.map(t => `
              <button class="set-theme ${Settings.s.theme === t.id ? 'on' : ''}" data-act="setTheme" data-v="${t.id}">
                <span class="sw" style="background:linear-gradient(150deg,${t.a} 55%,${t.b} 55%)"></span>
                <span class="nm">${t.name}</span>
              </button>`).join('')}
          </div>
        </div>

        ${setGroup('显示', '深浅色可以跟着系统走')}
        <div class="set-card">
          ${setSeg('外观模式', mob ? '手机切到深色时会自动跟着变' : '手机或电脑换深色时自动跟着变', [
        { v: 'light', n: '浅色' },
        { v: 'dark', n: '深色' },
        { v: 'system', n: '跟随系统' }
      ], Settings.appearance())}
          ${setSel('radius', '卡片圆角', ['直角', '标准', '大圆角'])}
          ${setChk('motion', '界面动效', '关闭后页面切换更快、更省电')}
        </div>

        <div class="set-preview">
          <div class="pv-t">效果预览</div>
          <div class="pv-body">
            <div class="pv-card">
              <div class="pv-av">${Avatar.me()}</div>
              <div style="flex:1">
                <div class="f12 b8">${Store.s.user.name}</div>
                <div class="f11 sub">${Store.s.user.dept} · ${Store.s.user.title}</div>
              </div>
              <span class="chip orange">示例</span>
            </div>
            <div class="pv-row"><span class="f12">这是一行普通文字</span><b class="f12">右侧值</b></div>
            <div class="pv-row"><span class="f12 sub">次要说明文字</span><b class="f12" style="color:#E8873A">高亮</b></div>
          </div>
        </div>
      `;
    }

    /* ---------------- 通知提醒 ---------------- */
    if (cur === 'notify') {
      body = `
        ${setGroup('总开关')}
        <div class="set-card">
          ${setChk('notify', '允许应用给我发通知')}
          ${setChk('sound', '通知时播放提示音')}
        </div>

        ${setGroup('分类提醒', '关掉后对应类型不再打扰')}
        <div class="set-card">
          ${setChk('notifyApproval', '审批与待办', '有新单据待你处理')}
          ${setChk('notifyRes', '预约提醒', '预约成功 / 即将开始 / 超时未用')}
          ${setChk('notifyNotice', '公告推送', '公司级、部门级公告')}
          ${setChk('notifyFood', '食堂取餐', '备餐完成、取餐码')}
          ${setChk('notifyRobot', '机器人任务', '取件、送餐进度')}
        </div>

        ${setGroup('免打扰')}
        <div class="set-card">
          ${setSel('dndFrom', '开始时间', ['21:00', '22:00', '23:00', '00:00'])}
          ${setSel('dndTo', '结束时间', ['06:00', '07:00', '08:00', '09:00'])}
          <div class="set-note">免打扰时段内只保留「紧急公告」与「审批超时」两类提醒。</div>
        </div>

        ${setGroup('提醒方式')}
        <div class="set-card">
          ${setSel('notifyWay', '推送渠道', mob ? ['仅应用内', '应用内 + 手机通知'] : ['仅应用内', '应用内 + 系统通知', '仅系统通知'])}
          ${mob ? '<div class="set-note">第一次开启手机通知时系统会弹一次授权。如果不小心点了拒绝，需要到「手机设置 → 应用 → 办公小管家 → 通知」里重新打开。</div>' : ''}
        </div>
      `;
    }

    /* ---------------- 安全隐私 ---------------- */
    if (cur === 'privacy') {
      body = `
        ${setGroup('安全锁定', '锁屏后需输入 PIN 才能进入')}
        <div class="set-card">
          ${setChk('lockEnable', '启用安全锁定')}
          ${setSel('lockAfter', '离开后自动锁定', mob
        ? ['立即', '1 分钟后', '5 分钟后', '不自动']
        : ['立即', '1 分钟后', '5 分钟后', '15 分钟后', '不自动'])}
          <div class="set-row">
            <span class="lb">解锁 PIN<em>${mob ? '4 位数字，默认 0000' : '4 位数字，默认 0000，锁屏后用它解开'}</em></span>
            <button class="btn sm ghost" data-act="setPin">修改</button>
          </div>
          <div class="set-row">
            <span class="lb">立即锁定<em>${mob ? '锁定后需输 PIN 才能回到应用' : '桌面端也可右键托盘图标 →「安全锁定」'}</em></span>
            <button class="btn sm" data-act="lockNow">锁定</button>
          </div>
        </div>

        ${setGroup('隐私显示')}
        <div class="set-card">
          ${setChk('hideSalary', '隐藏薪资与补贴金额', '截图分享时更安全')}
          ${setChk('hideEmpNo', '隐藏工号后四位')}
        </div>

        ${setGroup('登录设备')}
        <div class="set-card">
          <div class="set-row"><span class="lb">本机<em>${setDeviceName()} · 当前设备</em></span><span class="chip green">在线</span></div>
          ${mob ? `
          <div class="set-row"><span class="lb">办公电脑<em>上次活跃 1 天前</em></span><span class="chip">已登录</span></div>
          <div class="set-row"><span class="lb">HUAWEI MatePad<em>上次活跃 11 天前</em></span><span class="chip">已登录</span></div>` : `
          <div class="set-row"><span class="lb">iPhone 16 Pro<em>上次活跃 2 天前</em></span><span class="chip">已登录</span></div>
          <div class="set-row"><span class="lb">HUAWEI MatePad<em>上次活跃 11 天前</em></span><span class="chip">已登录</span></div>`}
          <div class="set-note">正式环境可在此踢掉其它设备；当前为演示数据。</div>
        </div>
      `;
    }

    /* ---------------- 存储空间 ---------------- */
    if (cur === 'space') {
      const us = Settings.usage();
      const kb = n => (n / 1024).toFixed(n > 1024 * 1024 ? 0 : 1);
      const total = Math.max(1, us.total);
      const pct = n => Math.max(3, Math.round(n * 100 / total));
      body = `
        ${setGroup('占用情况', '共 ' + kb(us.total) + ' KB')}
        <div class="set-card">
          <div class="set-usage">
            <div class="u-row"><span>头像</span><i><b style="width:${pct(us.avatar)}%;background:#F2B93C"></b></i><em>${us.avatar ? kb(us.avatar) + ' KB' : '默认'}</em></div>
            <div class="u-row"><span>业务数据</span><i><b style="width:${pct(us.state)}%;background:#74BAE2"></b></i><em>${kb(us.state)} KB</em></div>
            <div class="u-row"><span>界面缓存</span><i><b style="width:${pct(us.cache)}%;background:#8BCE69"></b></i><em>${kb(us.cache)} KB</em></div>
          </div>
          <div class="set-note">${mob
          ? '数据存在手机本地（应用私有目录），不占企业服务器空间；卸载应用会一并清除。'
          : '数据保存在本机 <code>~/.officebuddy</code>，不占用企业服务器空间。'}</div>
        </div>

        ${setGroup('清理')}
        <div class="set-card">
          ${setLink('清除界面缓存', 'clearCache', '保留订单、审批、预约')}
          ${setLink('清除已读消息', 'clearMsgs', '未读消息会保留')}
          ${setLink('重置全部本地数据', 'resetAll', '恢复成刚安装的样子')}
        </div>

        ${setGroup('自动清理')}
        <div class="set-card">
          ${setChk('autoClean', '超过 30 天的已读消息自动清理')}
        </div>
      `;
    }

    /* ---------------- 快捷键（桌面端） ---------------- */
    if (cur === 'keys') {
      const keys = [
        { k: 'Ctrl + Shift + O', d: '显示 / 隐藏主界面' },
        { k: 'Ctrl + Shift + L', d: '立即安全锁定' },
        { k: 'Ctrl + Shift + Q', d: '退出程序' },
        { k: 'Alt + ←', d: '返回上一页' },
        { k: 'Esc', d: '关闭弹窗 / 菜单' }
      ];
      body = `
        ${setGroup('全局快捷键', '桌面端有效')}
        <div class="set-card">
          ${keys.map(x => `<div class="set-row"><span class="lb">${x.d}</span><kbd class="set-kbd">${x.k}</kbd></div>`).join('')}
        </div>
        ${setGroup('提示')}
        <div class="set-card">
          <div class="set-note">快捷键由桌面端外壳注册，手机端不适用。若与其它软件冲突，可在系统设置里改键。</div>
        </div>
        ${setGroup('托盘')}
        <div class="set-card">
          ${setChk('minimizeToTray', '关闭窗口后保留托盘图标')}
          <div class="set-note">右键托盘图标可：显示主界面 / 安全锁定 / 帮助与反馈 / 检查更新 / 退出。</div>
        </div>
      `;
    }

    /* ---------------- 手势与操作（手机端） ---------------- */
    if (cur === 'gesture') {
      const gs = [
        { k: '←', d: '返回上一页', h: '手机返回键，或页面左上角的箭头' },
        { k: '再点一次', d: '回到列表顶部', h: '点底部当前所在的页签，不用一路往上滑' },
        { k: '横滑', d: '看更多内容', h: '横向卡片条可以左右滑，不用点小箭头' },
        { k: '点空白', d: '收起键盘', h: '点输入框以外的空白处，键盘会自己退下去' }
      ];
      body = `
        ${setGroup('常用手势', '手机上没有快捷键，全靠这几下')}
        <div class="set-card">
          ${gs.map(x => `<div class="set-row"><span class="lb">${x.d}<em>${x.h}</em></span><kbd class="set-kbd">${x.k}</kbd></div>`).join('')}
        </div>

        ${setGroup('说明')}
        <div class="set-card">
          <div class="set-note">手机端不注册全局快捷键，也不需要后台常驻：来电或切到别的应用时系统会把应用挂起，回来时仍停在你离开的那一页。</div>
        </div>
      `;
    }

    /* ---------------- 关于反馈 ---------------- */
    if (cur === 'about') {
      body = `
        <div class="set-about">
          <div class="set-logo">${Mascot.art('me')}</div>
          <div class="f16 b9" style="margin-top:8px">办公小管家</div>
          <div class="f11 sub">v${CFG.version} · ${CFG.company}数字化中心</div>
          <button class="btn sm mt12" data-act="checkUpdate">检查更新</button>
        </div>

        ${setGroup('反馈')}
        <div class="set-card">
          ${setLink('我要提建议', 'feedback', '产品经理会看到每一条')}
          ${setLink('报告一个问题', 'reportBug', '自动带上版本与设备信息')}
          ${setLink('使用帮助', 'help')}
        </div>

        ${setGroup('协议')}
        <div class="set-card">
          ${setLink('用户协议', 'terms')}
          ${setLink('隐私政策', 'privacyDoc')}
          ${setLink('开源组件', 'oss')}
        </div>

        ${setGroup('技术信息')}
        <div class="set-card">
          ${mob ? setText('', '本机', setDeviceName()) : setText('', '桌面端', 'Java 21 + 内置 HttpServer')}
          ${setText('', mob ? '应用版本' : '移动端', mob ? 'Android 版 v' + CFG.version : 'Java + Android WebView')}
          ${setText('', '具身智能', 'Unitree Go2 / G1 / T1')}
          ${setText('', '数据存储', '本地 JSON + TSV，可换 MySQL')}
        </div>
        <div class="set-foot">${Store.s.user.joinDays} 天的陪伴，感谢每一个加班的夜晚 ☕</div>
      `;
    }

    /* ====================== 外壳：桌面左侧竖栏 / 手机二级页 ====================== */
    if (mob) {
      const t = SET_TABS_MOBILE.find(x => x.id === cur) || SET_TABS_MOBILE[0];
      return {
        html: `
        <div class="page no-tab set-page set-mob">
          ${navBar(t.name, { backAct: 'setBack' })}
          <div class="set-root">
            <div class="set-body" id="set-body">${body}</div>
          </div>
        </div>`
      };
    }

    return {
      html: `
      <div class="page no-tab set-page">
        ${navBar('设置', { sub: '按你的习惯调好，全公司通用' })}
        <div class="set-root">
          <div class="set-rail">
            ${tabs.map(t => `
              <button class="set-tab ${t.id === cur ? 'on' : ''}" data-act="setTab" data-v="${t.id}">
                <span class="ic">${setIcon(t.icon)}</span>
                <span class="nm">${t.name}</span>
              </button>`).join('')}
          </div>
          <div class="set-body" id="set-body">${body}</div>
        </div>
      </div>`
    };
  }
};

/* 线性小图标（与托盘菜单同一套风格） */
function setIcon(k) {
  const s = 'stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  switch (k) {
    case 'sliders':
      return `<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" ${s}/><circle cx="9" cy="7" r="2.2" ${s}/><circle cx="15" cy="12" r="2.2" ${s}/><circle cx="11" cy="17" r="2.2" ${s}/></svg>`;
    case 'palette':
      return `<svg viewBox="0 0 24 24"><path d="M12 3.6a8.4 8.4 0 1 0 0 16.8c1.2 0 1.8-.8 1.8-1.8 0-1.1.9-1.8 1.8-1.8h1.6a3 3 0 0 0 3-3A8.4 8.4 0 0 0 12 3.6Z" ${s}/><circle cx="8.4" cy="9.6" r="1.2" fill="currentColor"/><circle cx="12" cy="7.4" r="1.2" fill="currentColor"/><circle cx="15.6" cy="9.6" r="1.2" fill="currentColor"/></svg>`;
    case 'bell':
      return `<svg viewBox="0 0 24 24"><path d="M18 15.5V10a6 6 0 1 0-12 0v5.5L4.2 18h15.6Z" ${s}/><path d="M9.5 18a2.5 2.5 0 0 0 5 0" ${s}/></svg>`;
    case 'lock':
      return `<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="3" ${s}/><path d="M8.4 10V7.6a3.6 3.6 0 0 1 7.2 0V10" ${s}/><circle cx="12" cy="15" r="1.3" fill="currentColor"/></svg>`;
    case 'disk':
      return `<svg viewBox="0 0 24 24"><rect x="3.4" y="4.6" width="17.2" height="14.8" rx="3" ${s}/><path d="M3.4 13h17.2" ${s}/><circle cx="7.4" cy="16.4" r="1.1" fill="currentColor"/></svg>`;
    case 'keyboard':
      return `<svg viewBox="0 0 24 24"><rect x="2.8" y="6.6" width="18.4" height="10.8" rx="2.6" ${s}/><path d="M6.4 10h.01M9.6 10h.01M12.8 10h.01M16 10h.01M6.4 13.2h.01M9.6 13.2h.01M12.8 13.2h.01M16 13.2h.01M8.6 15.8h6.8" ${s}/></svg>`;
    case 'gesture':
      return `<svg viewBox="0 0 24 24"><path d="M9.4 11.4V5.8a1.6 1.6 0 0 1 3.2 0v5.1" ${s}/><path d="M12.6 11V4.9a1.6 1.6 0 0 1 3.2 0v6.3" ${s}/><path d="M15.8 11.6V7.7a1.6 1.6 0 0 1 3.2 0v6.6a5.6 5.6 0 0 1-5.6 5.6h-1.6a5.4 5.4 0 0 1-5.4-5.4v-3.2a1.6 1.6 0 0 1 3.2 0" ${s}/><path d="M6.2 9.6 4.4 7.8M4.4 7.8h2.3M4.4 7.8v2.3" ${s}/></svg>`;
    default:
      return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4" ${s}/><path d="M12 10.6v5.2" ${s}/><circle cx="12" cy="7.9" r="1.15" fill="currentColor"/></svg>`;
  }
}

/* ------------------------------------------------------------ 动作 */

ACT.setTab = function (el) {
  setTab = el.dataset.v;
  App.refresh();
  const body = document.getElementById('set-body');
  if (body) body.scrollTop = 0;
};

/* 手机端：从分类列表进二级页 / 二级页退回列表。
   二级页是从列表里"揭开"的一层，不进路由栈，返回不该把整页顶掉。 */
ACT.setEnter = function (el) {
  setMob = el.dataset.v;
  App.refresh();
  const body = document.getElementById('set-body');
  if (body) body.scrollTop = 0;
};

ACT.setBack = function () {
  const id = setMob;
  setMob = '';
  App.refresh();
  // 回到列表时把刚才看过的那一项露出来，别让人再找一次
  const body = document.getElementById('set-body');
  const row = body && id ? body.querySelector(`.set-idx-row[data-v="${id}"]`) : null;
  if (row && row.scrollIntoView) {
    try { row.scrollIntoView({ block: 'center' }); } catch (e) { }
  }
};

ACT.editAvatar = function () {
  Avatar.openPicker();
};

ACT.editFrame = function () {
  Avatar.openFramePicker();
};

ACT.setTheme = function (el) {
  Settings.set('theme', el.dataset.v);
  App.refresh(true);
};

/** 浅色 / 深色 / 跟随系统 */
ACT.setAppearance = function (el) {
  const v = el.dataset.v;
  Settings.set('appearance', v);
  if (v === 'system') UI.toast('已跟随系统：当前是' + (Settings.systemDark() ? '深色' : '浅色'));
  else UI.toast(v === 'dark' ? '已切换为深色' : '已切换为浅色');
  App.refresh(true);
};

ACT.setPin = function () {
  UI.sheet(`
    <h3>修改解锁 PIN</h3>
    <p class="desc">4 位数字，离开工位时可快速锁定</p>
    <div class="field"><label>当前 PIN</label><input id="pin-old" type="password" inputmode="numeric" maxlength="4" placeholder="默认 0000"></div>
    <div class="field"><label>新 PIN</label><input id="pin-new" type="password" inputmode="numeric" maxlength="4" placeholder="4 位数字"></div>
    <div class="field"><label>确认新 PIN</label><input id="pin-new2" type="password" inputmode="numeric" maxlength="4" placeholder="再输一次"></div>
    <button class="btn block" id="pin-ok">保存</button>
  `, (sheet) => {
    sheet.querySelector('#pin-ok').addEventListener('click', () => {
      const old = sheet.querySelector('#pin-old').value.trim();
      const n1 = sheet.querySelector('#pin-new').value.trim();
      const n2 = sheet.querySelector('#pin-new2').value.trim();
      if (old !== (Settings.s.lockPin || '0000')) return UI.toast('当前 PIN 不对');
      if (!/^\d{4}$/.test(n1)) return UI.toast('新 PIN 需要 4 位数字');
      if (n1 !== n2) return UI.toast('两次输入不一致');
      Settings.set('lockPin', n1);
      UI.closeSheet();
      setTimeout(() => UI.toast('PIN 已更新'), 160);
    });
  });
};

ACT.lockNow = function () {
  App.go('/lock');
};

ACT.exportData = function () {
  const data = {
    exportedAt: new Date().toISOString(),
    user: Store.s.user,
    settings: Store.s.settings,
    orders: Store.s.orders,
    tickets: Store.s.itTickets || []
  };
  const txt = JSON.stringify(data, null, 2);
  try {
    const blob = new Blob([txt], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '办公小管家-我的数据.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { }
  UI.sheet(`
    <h3>我的数据</h3>
    <p class="desc">已生成 JSON 快照，共 ${(txt.length / 1024).toFixed(1)} KB</p>
    <div class="card" style="background:#fff;max-height:200px;overflow:auto"><pre class="f11" style="margin:0;white-space:pre-wrap">${U.escape(txt.slice(0, 800))}…</pre></div>
    <button class="btn block mt12" onclick="UI.closeSheet()">关闭</button>
  `);
};

ACT.clearMsgs = function () {
  UI.confirm('清除已读消息？', '未读消息会保留，已读的会从列表移除。', '清除', () => {
    const n = Store.s.messages.filter(m => m.unread).length;
    Store.s.messages = Store.s.messages.filter(m => m.unread);
    Store.save();
    UI.toast(`已清理，保留 ${n} 条未读`);
    App.refresh(true);
  });
};

ACT.resetAll = function () {
  UI.confirm('重置全部本地数据？', '会恢复成刚安装的样子，包括积分、订单、头像设置。此操作不可撤销。', '确认重置', () => {
    Store.reset();
    Settings.apply();
    UI.toast('已重置');
    setTimeout(() => App.go('/home'), 200);
  });
};

ACT.checkUpdate = function () {
  const cur = CFG.version;
  UI.sheet(`
    <h3>检查更新</h3>
    <p class="desc">当前版本 v${cur}</p>
    <div class="card" style="background:#fff">
      <div class="between f12"><span class="sub">最新版本</span><b>v${cur}</b></div>
      <div class="between f12 mt8"><span class="sub">发布日期</span><b>2026-11-13</b></div>
      <div class="between f12 mt8"><span class="sub">安装包</span><b>164 MB · 已是最新</b></div>
    </div>
    <div class="card" style="background:#F7FBF2;margin-top:10px">
      <div class="f12 b8" style="margin-bottom:6px">本版更新</div>
      <div class="f11 sub" style="line-height:1.7">
        · 资源预约：会议室 / 车辆 / 工位 / 车位 / 设备<br>
        · 审批与工单：请假、报销、用印、采购、领用、报修<br>
        · 公告触达：已读统计、确认已读、定时与草稿<br>
        · 3D 健身房写实化：材质、灯光、阴影、绿植<br>
        · 头像自定义：15 张系统头像 + 本地上传
      </div>
    </div>
    <button class="btn block mt12" onclick="UI.closeSheet()">好的</button>
  `);
};

ACT.feedback = function () {
  UI.sheet(`
    <h3>我要提建议</h3>
    <p class="desc">产品经理会看到每一条，好的建议会进下一版</p>
    <div class="field"><label>建议内容</label><textarea id="fb-text" placeholder="例如：希望食堂能提前一天看菜单"></textarea></div>
    <button class="btn block" id="fb-ok">提交</button>
  `, (sheet) => {
    sheet.querySelector('#fb-ok').addEventListener('click', () => {
      const t = sheet.querySelector('#fb-text').value.trim();
      if (!t) return UI.toast('写点什么吧');
      UI.closeSheet();
      setTimeout(() => UI.toast('已提交，感谢你的建议'), 160);
    });
  });
};

ACT.reportBug = function () {
  UI.sheet(`
    <h3>报告一个问题</h3>
    <p class="desc">会自动带上 v${CFG.version} 与设备信息，方便排查</p>
    <div class="field"><label>问题描述</label><textarea id="bg-text" placeholder="复现步骤、期望结果、实际结果"></textarea></div>
    <div class="field"><label>问题类型</label>
      <select id="bg-type"><option>界面显示</option><option>功能不可用</option><option>数据不对</option><option>性能卡顿</option><option>其他</option></select>
    </div>
    <button class="btn block" id="bg-ok">提交工单</button>
  `, (sheet) => {
    sheet.querySelector('#bg-ok').addEventListener('click', () => {
      const t = sheet.querySelector('#bg-text').value.trim();
      if (!t) return UI.toast('简单描述一下问题');
      UI.closeSheet();
      setTimeout(() => UI.toast('已生成工单，IT 会在 24 小时内联系你'), 160);
    });
  });
};

ACT.terms = ACT.privacyDoc = ACT.oss = function (el) {
  const map = {
    terms: ['用户协议', '本应用仅限阳光科技在职员工使用。账号由 HR 统一开通，禁止转借。应用内产生的预约、审批、公告数据归公司所有，用于内部协作。'],
    privacyDoc: ['隐私政策', '我们仅采集工号、姓名、部门、工位等企业身份信息，以及你在应用内的预约与审批记录，用于内部协作与统计。定位仅用于打卡范围校验，不做轨迹留存。'],
    oss: ['开源组件', '本项目零第三方依赖：HTTP 服务、JSON 解析、3D 渲染、图标与动效均为自行实现，仅使用 JDK 标准库与浏览器原生 API。']
  };
  const k = el.dataset.act;
  const [t, b] = map[k] || map.terms;
  UI.sheet(`<h3>${t}</h3>
    <div class="card" style="background:#fff;line-height:1.8;font-size:13px">${b}</div>
    <button class="btn block mt12" onclick="UI.closeSheet()">知道了</button>`);
};

/* 设置项统一走事件委托：勾选/下拉后立即生效并落盘 */
document.addEventListener('change', function (e) {
  const el = e.target.closest('[data-k]');
  if (!el) return;
  const k = el.dataset.k;
  let v;
  if (el.type === 'checkbox') v = el.checked;
  else v = el.value;
  Settings.set(k, v);
  // 通知总开关：同步老字段，保持兼容
  if (k === 'notify') {
    Store.s.settings.notify = v;
    Store.save();
  }
  if (k === 'role' || k === 'dark' || k === 'radius' || k === 'motion') {
    App.refresh(true);
  }
});
