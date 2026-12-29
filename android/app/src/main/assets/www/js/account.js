/* =========================================================================
   办公小管家 · 本地账号体系
   —— 多账号：手机号 + 密码 注册 / 登录
   —— 账号库存 localStorage，每个账号的数据用独立 key 隔离，互不相通
   —— 换设备 / 重装后需重新注册（本地账号，不做云端同步）
   ========================================================================= */

const Accounts = {
  KEY: 'officebuddy.accounts',      // 账号库
  SESSION_KEY: 'officebuddy.session', // 当前登录会话

  /* 轻量密码哈希（加盐 + 多轮混淆），本地单机够用，避免明文存密码 */
  hash(pass, salt) {
    const s = String(salt || '') + '::' + String(pass || '');
    let a = 5381, b = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = (((a << 5) + a) ^ c) >>> 0;
      b = (((b << 13) + b) ^ c) >>> 0;
    }
    let out = '';
    for (let k = 0; k < 16; k++) {
      a = (((a << 5) + a) ^ b) >>> 0;
      b = (((b << 13) + b) ^ a) >>> 0;
      out += ('00000000' + a.toString(16)).slice(-8);
      out += ('00000000' + b.toString(16)).slice(-8);
    }
    return out.slice(0, 64);
  },

  salt() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-6);
  },

  /* 读取全部账号 */
  all() {
    try {
      const t = localStorage.getItem(this.KEY);
      const a = t ? JSON.parse(t) : [];
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  },

  _save(list) {
    try { localStorage.setItem(this.KEY, JSON.stringify(list)); } catch (e) { }
  },

  find(phone) {
    const p = String(phone || '').trim();
    return this.all().find(a => a.phone === p) || null;
  },

  /* 注册：手机号 + 密码 + 昵称（选填）。成功即自动登录 */
  register(phone, pass, name) {
    const p = String(phone || '').trim();
    if (!/^1\d{10}$/.test(p)) return { error: '请输入正确的 11 位手机号' };
    if (!pass || String(pass).length < 6) return { error: '密码至少 6 位' };
    if (this.find(p)) return { error: '该手机号已注册，请直接登录' };

    const salt = this.salt();
    const nm = String(name || '').trim();
    const acc = {
      phone: p,
      salt,
      hash: this.hash(pass, salt),
      name: nm || '新同事' + p.slice(-4),
      displayName: nm || '新同事',      // 首页问候用：填了昵称用昵称，没填用「新同事」
      empId: 'U' + p.slice(-4),       // 本地工号：U + 手机后 4 位
      gender: 'female',
      avatar: '',
      frame: 'auto',
      createdAt: Date.now()
    };
    const list = this.all();
    list.push(acc);
    this._save(list);
    this.setCurrent(p);
    return { ok: true, account: acc };
  },

  /* 登录：手机号 + 密码 */
  login(phone, pass) {
    const acc = this.find(phone);
    if (!acc) return { error: '账号不存在，请先注册' };
    if (this.hash(pass, acc.salt) !== acc.hash) return { error: '密码错误，请重试' };
    this.setCurrent(acc.phone);
    return { ok: true, account: acc };
  },

  /* 当前登录账号 */
  current() {
    try {
      const t = localStorage.getItem(this.SESSION_KEY);
      if (!t) return null;
      const phone = JSON.parse(t).phone;
      return this.find(phone) || null;
    } catch (e) { return null; }
  },

  setCurrent(phone) {
    try { localStorage.setItem(this.SESSION_KEY, JSON.stringify({ phone, ts: Date.now() })); } catch (e) { }
  },

  logout() {
    try { localStorage.removeItem(this.SESSION_KEY); } catch (e) { }
  },

  /* 当前账号的个人数据存储 key */
  stateKey(phone) {
    const p = String(phone || (this.current() || {}).phone || '');
    return 'officebuddy.state.' + p;
  },

  /* 更新账号资料（性别 / 头像 / 昵称），供资料编辑复用 */
  update(phone, patch) {
    const list = this.all();
    const a = list.find(x => x.phone === phone);
    if (!a) return;
    Object.assign(a, patch || {});
    this._save(list);
  }
};
