/* =========================================================================
   办公小管家 · 园区动态（全员可见的公共反馈墙）
   —— 健身房的占用、食堂的建议、失物招领……发出来所有员工都能看到
   —— 数据来自 /api/feed，真实环境由公司后端持久化
   ========================================================================= */

let feedTag = '健身';
let feedDraft = '';
let feedAnon = false;

PAGES.feed = {
  view() {
    const items = Store.feedCache || [];
    return {
      html: `
      <div class="page no-tab">
        ${navBar('园区动态', { sub: `全公司 ${Net.roster} 位同事可见 · ${feedAnon ? '匿名发布中' : '公开内容'}` })}
        <div class="wrap">
          <div class="feed-pub">
            <div class="fp-head">
              <span class="fp-avatar">${feedAnon ? '<span class="fp-mask">🙈</span>' : Avatar.me()}</span>
              <div class="grow">
                <b class="f13">${feedAnon ? '匿名发布' : Store.s.user.name + ' · ' + Store.s.user.dept}</b>
                <div class="f11 sub">${feedAnon
          ? '同事看不到你的名字，管理员仍可追溯（合规需要）'
          : '发布后所有在职员工都能看到'}</div>
              </div>
              <button class="fp-anon ${feedAnon ? 'on' : ''}" data-act="feedAnonToggle">
                ${feedAnon ? '匿名 ✓' : '匿名'}
              </button>
            </div>
            <textarea id="feed-text" maxlength="200" placeholder="说点什么… 比如：3F 力量间的深蹲架刚保养过">${U.escape(feedDraft)}</textarea>
            <div class="fp-tags">
              ${FEED_TAGS.map(t => `<button class="${t === feedTag ? 'on' : ''}" data-act="feedTag" data-v="${t}">${t}</button>`).join('')}
            </div>
            <div class="between" style="margin-top:8px">
              <span class="f11 sub" id="feed-count">0/200</span>
              <button class="btn sm" data-act="feedPost">发布</button>
            </div>
          </div>

          <div class="section-title" style="padding-left:4px">大家在说
            <span class="more" data-act="feedRefresh">刷新</span>
          </div>

          <div id="feed-list">
            ${items.length ? items.map(feedItemHtml).join('') : `<div class="empty">${Mascot.empty()}
              <div>正在读取园区动态…</div></div>`}
          </div>

          <div class="f11 sub" style="text-align:center;padding:14px 0 20px;line-height:1.7">
            公开内容请遵守公司规范 · 违规可联系行政人事部<br>
            这里是全公司可见的，不适合公开的内容请走「意见反馈」或改用匿名发布
          </div>
        </div>
      </div>`,
      mount() {
        const t = document.getElementById('feed-text');
        const c = document.getElementById('feed-count');
        if (t) {
          const upd = () => {
            feedDraft = t.value;
            if (c) c.textContent = t.value.length + '/200';
          };
          t.addEventListener('input', upd);
          upd();
        }
        if (!Store.feedCache) feedLoad();
      }
    };
  }
};

function feedItemHtml(f) {
  const ago = f.ts ? U.ago(Math.max(0, Math.round((Date.now() - Number(f.ts)) / 60000))) : '';
  const anon = f.anon || String(f.emp || '').startsWith('ANON');
  return `
  <div class="feed-item ${anon ? 'anon' : ''}">
    <div class="fi-top">
      ${anon
        ? '<span class="fi-ava anon">🙈</span>'
        : `<span class="fi-ava">${Avatar.html({ emp: f.emp || f.name || '同事' })}</span>`}
      <div class="grow">
        <b>${anon ? '匿名同事' : U.escape(f.name || '同事')}</b>
        <span class="f11 sub">${anon ? '已隐藏身份' : U.escape(f.dept || '')} · ${ago}</span>
      </div>
      <span class="fi-tag">${U.escape(f.tag || '闲聊')}</span>
    </div>
    <div class="fi-text">${U.escape(f.text || '')}</div>
    <div class="fi-foot">
      <button data-act="feedLike" data-id="${f.id}">👍 ${f.likes || 0}</button>
      <span class="f11 sub">${anon ? '匿名可见' : '全员可见'}</span>
    </div>
  </div>`;
}

async function feedLoad() {
  const o = await Net.get('/feed', { limit: 30 });
  if (o && o.ok && Array.isArray(o.items)) {
    Store.feedCache = o.items;
    const box = document.getElementById('feed-list');
    if (box) box.innerHTML = o.items.length ? o.items.map(feedItemHtml).join('')
      : `<div class="empty">${Mascot.empty()}<div>还没有人发言，来第一条</div></div>`;
  } else if (!Store.feedCache) {
    // 离线兜底：本地几条示例 + 自己发的
    Store.feedCache = (Store.s.feedLocal || []).concat([]);
    const box = document.getElementById('feed-list');
    if (box) box.innerHTML = Store.feedCache.length ? Store.feedCache.map(feedItemHtml).join('')
      : `<div class="empty">${Mascot.empty()}<div>离线模式 · 发布内容只在本机可见</div></div>`;
  }
}

ACT.feedTag = function (el) {
  feedTag = el.dataset.v;
  document.querySelectorAll('.fp-tags button').forEach(b => b.classList.toggle('on', b.dataset.v === feedTag));
};

ACT.feedAnonToggle = function () {
  feedAnon = !feedAnon;
  App.refresh(true);
  UI.toast(feedAnon ? '已切换匿名发布 · 同事只看到「匿名同事」' : '已切回实名发布');
};

ACT.feedPost = async function () {
  const box = document.getElementById('feed-text');
  const text = (box ? box.value : feedDraft).trim();
  if (!text) return UI.toast('先写点什么吧');
  if (text.length < 4) return UI.toast('再多写几个字');

  const o = await Net.post('/feed', { tag: feedTag, text: text, anon: feedAnon ? 1 : '' });
  if (o && o.ok) {
    UI.toast(o.msg || (feedAnon ? '已匿名发布' : '已发布，全公司可见'));
  } else {
    // 离线：存本地
    Store.s.feedLocal = Store.s.feedLocal || [];
    Store.s.feedLocal.unshift({
      id: 'L' + Date.now(), emp: feedAnon ? 'ANON:' + Net.emp : 'me',
      name: feedAnon ? '匿名同事' : Store.s.user.name,
      dept: feedAnon ? '园区动态' : Store.s.user.dept,
      anon: feedAnon, tag: feedTag, text: text, ts: Date.now(), likes: 0
    });
    Store.save();
    UI.toast(feedAnon ? '已匿名发布（离线演示，仅本机可见）' : '已发布（离线演示，仅本机可见）');
  }
  feedDraft = '';
  if (box) box.value = '';
  Store.feedCache = null;
  await feedLoad();
  App.refresh(true);
};

ACT.feedLike = async function (el) {
  const id = el.dataset.id;
  const o = await Net.post('/feed/like', { id });
  if (o && o.ok) {
    el.innerHTML = '👍 ' + o.likes;
    el.classList.add('on');
    const f = (Store.feedCache || []).find(x => x.id === id);
    if (f) f.likes = o.likes;
  } else {
    const f = (Store.feedCache || []).find(x => x.id === id);
    if (f) { f.likes = (f.likes || 0) + 1; el.innerHTML = '👍 ' + f.likes; el.classList.add('on'); }
  }
};

ACT.feedRefresh = async function () {
  UI.toast('正在刷新…');
  Store.feedCache = null;
  await feedLoad();
  App.refresh(true);
};
