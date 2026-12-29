/* =========================================================================
   办公小管家 · 登录 / 注册页
   —— 首次启动强制进入登录页，注册后进入自己的账号
   ========================================================================= */

var PAGES = PAGES || {};

function authShell(title, sub, body) {
  return `
    <div class="page no-tab auth-page">
      <div class="auth-sky"></div>
      <div class="auth-card">
        <div class="auth-logo">${Mascot.art('me')}</div>
        <div class="auth-brand">办公小管家</div>
        <div class="auth-title">${title}</div>
        ${sub ? `<div class="auth-sub">${sub}</div>` : ''}
        ${body}
      </div>
      <div class="auth-foot">${CFG.company} · 账号与数据仅保存在本机</div>
    </div>`;
}

/* 登录成功后：重新加载当前账号数据，再进首页 */
function authEnter(msg) {
  UI.toast(msg || '登录成功');
  Store.init().then(() => App.go('/home'));
}

PAGES.login = {
  tab: false,
  view() {
    return {
      html: authShell('欢迎回来', '用手机号登录你的专属工作台', `
        <div class="auth-form">
          <div class="afield"><span class="af-prefix">📱</span><input id="lg-phone" type="tel" inputmode="numeric" maxlength="11" placeholder="手机号" autocomplete="tel"></div>
          <div class="afield"><span class="af-prefix">🔒</span><input id="lg-pass" type="password" placeholder="密码" autocomplete="current-password"></div>
          <button class="btn block blue" data-auth="login">登 录</button>
          <div class="auth-alt">还没有账号？<a data-auth="go-register">立即注册</a></div>
        </div>
      `),
      mount() {
        const phone = document.getElementById('lg-phone');
        const pass = document.getElementById('lg-pass');
        const submit = () => {
          const r = Accounts.login(phone.value, pass.value);
          if (r.error) { UI.toast(r.error); return; }
          authEnter('登录成功');
        };
        document.querySelector('[data-auth="login"]').addEventListener('click', submit);
        pass.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
        document.querySelector('[data-auth="go-register"]').addEventListener('click', () => App.go('/register'));
      }
    };
  }
};

PAGES.register = {
  tab: false,
  view() {
    return {
      html: authShell('创建新账号', '注册后你将拥有一个全新的独立账号', `
        <div class="auth-form">
          <div class="afield"><span class="af-prefix">📱</span><input id="rg-phone" type="tel" inputmode="numeric" maxlength="11" placeholder="手机号" autocomplete="tel"></div>
          <div class="afield"><span class="af-prefix">👤</span><input id="rg-name" type="text" maxlength="12" placeholder="姓名 / 昵称（选填）" autocomplete="name"></div>
          <div class="afield"><span class="af-prefix">🔒</span><input id="rg-pass" type="password" placeholder="设置密码（至少 6 位）" autocomplete="new-password"></div>
          <div class="afield"><span class="af-prefix">🔒</span><input id="rg-pass2" type="password" placeholder="确认密码" autocomplete="new-password"></div>
          <button class="btn block blue" data-auth="register">注 册</button>
          <div class="auth-alt">已有账号？<a data-auth="go-login">去登录</a></div>
        </div>
      `),
      mount() {
        const phone = document.getElementById('rg-phone');
        const name = document.getElementById('rg-name');
        const pass = document.getElementById('rg-pass');
        const pass2 = document.getElementById('rg-pass2');
        const submit = () => {
          if (pass.value !== pass2.value) { UI.toast('两次输入的密码不一致'); return; }
          const r = Accounts.register(phone.value, pass.value, name.value);
          if (r.error) { UI.toast(r.error); return; }
          authEnter('注册成功，欢迎使用');
        };
        document.querySelector('[data-auth="register"]').addEventListener('click', submit);
        pass2.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
        document.querySelector('[data-auth="go-login"]').addEventListener('click', () => App.go('/login'));
      }
    };
  }
};
