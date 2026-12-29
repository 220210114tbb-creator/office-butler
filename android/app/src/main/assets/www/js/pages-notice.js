/* =========================================================================
   页面：公司公告（V1.3 改造）
   -------------------------------------------------------------------------
   核心不是"发出去"，而是"被看到、被确认、可回溯"：
     · 分级定向：公司级 / 部门级 / 项目组
     · 分类展示 + 置顶 + 标题高亮
     · 定时发布、草稿管理
     · 已读统计、未读二次提醒、重要公告"确认已读"留痕
     · 附件与富媒体
     · 一键转待办 / 进入个人日程
   ========================================================================= */

var PAGES = PAGES || {};

let noticeCat = '全部';
let BZ_NOTICE = { list: null, detail: {}, admin: false };

function loadNotices(force) {
  if (BZ_NOTICE.list && !force) return Promise.resolve(BZ_NOTICE.list);
  const scope = isManager() ? 'admin' : 'all';
  return Biz.noticeList(scope).then(o => {
    BZ_NOTICE.list = o;
    return o;
  });
}

/** 角色判断：员工 / 审批人 / 行政管理员 / 高管 */
function myRole() {
  const r = (Store.s.settings && Store.s.settings.role) || 'employee';
  return r;
}

function isManager() {
  const r = myRole();
  return r === 'admin' || r === 'exec';
}

function canApprove() {
  const r = myRole();
  return r !== 'employee';
}

PAGES.notice = {
  tab: 'home',
  view(sub) {
    if (sub === 'publish') return noticePublishView();
    if (sub) return noticeDetailView(sub);
    if (!BZ_NOTICE.list) {
      loadNotices().then(() => App.refresh(true)).catch(() => { });
      return bizSkeleton('公司公告', '正在读取公告与已读情况');
    }
    return noticeHomeView();
  }
};

function noticeHomeView() {
  const o = BZ_NOTICE.list || { items: [], unread: 0 };
  const cats = ['全部', '制度', '人事', '活动', '紧急'];
  const list = (o.items || []).filter(n => noticeCat === '全部' || n.cat === noticeCat);
  const unread = o.unread || 0;

  return {
    html: `
    <div class="page no-tab">
      ${navBar('公司公告', {
      sub: `${(o.items || []).length} 条 · 未读 ${unread}`,
      right: isManager()
        ? `<button class="btn sm" data-act="go" data-to="/notice/publish">发布</button>`
        : `<button class="btn sm ghost" data-act="go" data-to="/todo">待办</button>`
    })}
      <div class="wrap">
        <div class="notice-tip">
          <div class="nt-ic">📢</div>
          <div style="flex:1">
            <div class="f12 b8">全部公告都会记录谁看了</div>
            <div class="f11 sub" style="margin-top:2px">制度类公告需要「确认已读」，形成可追溯记录</div>
          </div>
        </div>

        <div class="chips" style="margin-top:10px">
          ${cats.map(c => `<button class="${noticeCat === c ? 'on' : ''}" data-act="noticeCat" data-v="${c}">${c}</button>`).join('')}
        </div>

        <div style="margin-top:10px">
          ${list.length ? list.map(n => `
            <div class="card notice-card tap ${n.top ? 'top' : ''}" data-act="openNotice" data-id="${n.id}">
              <div class="flex" style="align-items:center;gap:6px;flex-wrap:wrap">
                ${n.top ? '<span class="chip red" style="font-size:9px">置顶</span>' : ''}
                <span class="chip ${n.cat === '紧急' ? 'red' : n.cat === '制度' ? 'blue' : n.cat === '人事' ? 'green' : 'orange'}" style="font-size:9px">${n.cat}</span>
                <span class="chip" style="font-size:9px">${n.scope}${n.dept ? ' · ' + n.dept : ''}</span>
                ${!n.read ? '<i class="udot"></i>' : ''}
                <span class="f11 sub" style="margin-left:auto">${n.publishAt.slice(5)}</span>
              </div>
              <div class="nt-title ${n.highlight ? 'hl' : ''}">${U.escape(n.title)}</div>
              <div class="f11 sub nt-sum">${U.escape(n.summary || '')}</div>
              <div class="nt-foot">
                <span>${n.author}</span>
                <span class="nt-stat">
                  ${n.attachments && n.attachments.length ? `<i class="atch">📎 ${n.attachments.length}</i>` : ''}
                  已读 ${n.readCount}/${n.total}
                  ${n.needConfirm ? (n.confirmed ? '<b class="ok">已确认</b>' : '<b class="warn">待确认</b>') : ''}
                </span>
              </div>
              ${n.status === 'draft' ? '<span class="chip" style="position:absolute;right:12px;top:12px">草稿</span>' : ''}
              ${n.status === 'scheduled' ? '<span class="chip blue" style="position:absolute;right:12px;top:12px">定时</span>' : ''}
            </div>`).join('') : `<div class="empty">${Mascot.empty()}<div>这个分类下没有公告</div></div>`}
        </div>

        <div class="center f11 sub" style="padding:14px 0 4px">
          公告支持定时发布与草稿 · 重要公告可一键转为待办
        </div>
      </div>
    </div>`
  };
}

ACT.noticeCat = function (el) {
  noticeCat = el.dataset.v;
  App.refresh();
};

ACT.openNotice = function (el) {
  App.go('/notice/' + el.dataset.id);
};

/* ---------------------------------------------------------- 详情 */

function noticeDetailView(id) {
  const cached = BZ_NOTICE.detail[id];
  if (!cached) {
    Biz.noticeGet(id).then(o => {
      if (o && o.ok) BZ_NOTICE.detail[id] = o.item;
      BZ_NOTICE.list = null;
      App.refresh(true);
    }).catch(() => { });
    return bizSkeleton('公告详情', '正在读取…');
  }
  const n = cached;
  const pct = n.total ? Math.round(n.readCount * 100 / n.total) : 0;

  return {
    html: `
    <div class="page no-tab">
      ${navBar('公告详情', { sub: n.cat + ' · ' + n.scope })}
      <div class="wrap">
        <div class="card notice-detail ${n.highlight ? 'hl' : ''}">
          <div class="flex" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">
            ${n.top ? '<span class="chip red" style="font-size:9px">置顶</span>' : ''}
            <span class="chip orange" style="font-size:9px">${n.cat}</span>
            <span class="chip" style="font-size:9px">${n.scope}${n.dept ? ' · ' + n.dept : ''}</span>
          </div>
          <h2 class="nt-h">${U.escape(n.title)}</h2>
          <div class="f11 sub" style="margin-top:6px">${n.author} · ${n.publishAt}${n.due ? ' · 截止 ' + n.due : ''}</div>
          <div class="hr"></div>
          <div class="nt-body">${U.escape(n.body).replace(/\n/g, '<br>')}</div>

          ${(n.attachments || []).length ? `
            <div class="hr"></div>
            <div class="f11 sub" style="margin-bottom:6px">附件（${n.attachments.length}）</div>
            ${n.attachments.map(f => `
              <div class="atch-row" data-act="openFile" data-name="${U.escape(f.name)}">
                <span class="ai">${f.type === 'pdf' ? '📄' : f.type === 'image' ? '🖼️' : f.type === 'excel' ? '📊' : '📝'}</span>
                <div class="grow"><div class="f12">${U.escape(f.name)}</div><div class="f11 sub">${f.size}</div></div>
                <span class="f11" style="color:#B9AE9B">下载</span>
              </div>`).join('')}
          ` : ''}
        </div>

        <div class="card">
          <div class="card-h"><h3>触达情况</h3><span class="more">${n.readCount}/${n.total} 已读</span></div>
          <div class="bar" style="height:8px"><i style="width:${pct}%"></i></div>
          <div class="between f11 sub" style="margin-top:8px">
            <span>已读率 ${pct}%</span>
            <span>${n.needConfirm ? '已确认 ' + n.confirmCount + ' 人' : '无需确认'}</span>
          </div>
          ${(n.unreadNames || []).length ? `
            <div class="hr"></div>
            <div class="f11 sub" style="margin-bottom:6px">未读同事（部分）</div>
            <div class="name-chips">
              ${n.unreadNames.map(x => `<span>${x}</span>`).join('')}
            </div>
            <button class="btn sm ghost block mt8" data-act="remindNotice" data-id="${n.id}">二次提醒未读同事</button>
          ` : '<div class="f11 sub" style="margin-top:8px">全部已读 🎉</div>'}
        </div>

        <div class="btn-row">
          <button class="btn ghost" style="flex:1" data-act="noticeToTodo" data-id="${n.id}">转成待办</button>
          ${n.needConfirm
        ? `<button class="btn ${n.confirmed ? 'ghost' : 'green'}" style="flex:1.4" data-act="noticeConfirm" data-id="${n.id}">
                 ${n.confirmed ? '✓ 已确认已读' : '确认已读'}</button>`
        : `<button class="btn" style="flex:1.4" data-act="back">返回列表</button>`}
        </div>

        <div class="center f11 sub" style="padding:12px 0 2px">
          确认记录会带上时间与工号，可导出作为传达凭证
        </div>
      </div>
    </div>`
  };
}

ACT.noticeConfirm = function (el) {
  Biz.noticeConfirm(el.dataset.id).then(o => {
    UI.toast((o && o.msg) || '已确认');
    delete BZ_NOTICE.detail[el.dataset.id];
    BZ_NOTICE.list = null;
    App.refresh(true);
  });
};

ACT.noticeToTodo = function (el) {
  Biz.noticeToTodo(el.dataset.id).then(o => {
    UI.toast((o && o.msg) || '已转为待办');
    BZ.todo = null;
  });
};

ACT.remindNotice = function () {
  UI.toast('已向未读同事发送提醒（应用内 + 系统通知）');
};

ACT.openFile = function (el) {
  UI.sheet(`
    <h3>${el.dataset.name}</h3>
    <p class="desc">附件已缓存在本机，可直接打开</p>
    <div class="card" style="background:#fff;text-align:center;padding:22px">
      <div style="font-size:34px">📎</div>
      <div class="f12 sub" style="margin-top:6px">演示环境不提供真实文件下载</div>
    </div>
    <button class="btn block" onclick="UI.closeSheet()">知道了</button>
  `);
};

/* ---------------------------------------------------------- 发布 */

function noticePublishView() {
  if (!isManager()) {
    return {
      html: `<div class="page no-tab">${navBar('发布公告')}
        <div class="empty">${Mascot.empty()}<div>只有行政管理员可以发布</div>
        <div class="f11" style="margin-top:6px">可在「设置 - 基本设置」切换角色后再试</div>
        <button class="btn sm mt12" data-act="go" data-to="/settings">去设置</button></div></div>`
    };
  }
  return {
    html: `
    <div class="page no-tab">
      ${navBar('发布公告', { sub: '分级定向 · 定时上线' })}
      <div class="wrap">
        <div class="card">
          <div class="field"><label>标题</label><input id="np-title" placeholder="例如：关于 XX 的通知"></div>
          <div class="field"><label>类型</label>
            <select id="np-cat"><option>制度</option><option>人事</option><option>活动</option><option>紧急</option><option>通知</option></select>
          </div>
          <div class="field"><label>发布范围</label>
            <select id="np-scope"><option>公司级</option><option>部门级</option><option>项目组</option></select>
          </div>
          <div class="field" id="np-dept-wrap" style="display:none"><label>指定部门</label>
            <select id="np-dept">
              ${['研发中心', '产品设计部', '销售中心', '市场部', '行政人事部', '财务部', '法务部', '客户成功部', '供应链中心', '质量部', '机器人实验室'].map(d => `<option>${d}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>正文</label><textarea id="np-body" placeholder="支持换行，重要条款建议分条写"></textarea></div>
        </div>

        <div class="card">
          <label class="set-row set-chk" style="border:0">
            <input type="checkbox" id="np-top"><i class="box"></i>
            <span class="lb">置顶并高亮标题<em>重要公告放在首页最显眼的位置</em></span>
          </label>
          <label class="set-row set-chk" style="border:0">
            <input type="checkbox" id="np-confirm" checked><i class="box"></i>
            <span class="lb">要求「确认已读」<em>制度类 / 合规类建议开启，形成可追溯记录</em></span>
          </label>
        </div>

        <div class="card">
          <div class="field" style="margin-bottom:0"><label>定时发布（留空表示立即）</label>
            <input id="np-at" placeholder="例如：2026-11-18 09:00"></div>
        </div>

        <div class="btn-row">
          <button class="btn ghost" style="flex:1" data-act="npDraft">存草稿</button>
          <button class="btn" style="flex:1.6" data-act="npPublish">发布</button>
        </div>
        <div class="center f11 sub" style="padding:10px 0">发布后会立刻出现在全公司（或指定范围）员工的公告列表里</div>
      </div>
    </div>`,
    mount() {
      const scope = document.getElementById('np-scope');
      const wrap = document.getElementById('np-dept-wrap');
      if (scope && wrap) {
        scope.addEventListener('change', () => {
          wrap.style.display = scope.value === '公司级' ? 'none' : '';
        });
      }
    }
  };
}

function collectNotice(draft) {
  const title = (document.getElementById('np-title').value || '').trim();
  if (!title) {
    UI.toast('标题不能为空');
    return null;
  }
  const scope = document.getElementById('np-scope').value;
  return {
    title: title,
    cat: document.getElementById('np-cat').value,
    scope: scope,
    dept: scope === '公司级' ? '' : document.getElementById('np-dept').value,
    body: document.getElementById('np-body').value,
    top: document.getElementById('np-top').checked ? '1' : '',
    needConfirm: document.getElementById('np-confirm').checked ? '1' : '',
    draft: draft ? '1' : '',
    publishAt: (document.getElementById('np-at').value || '').trim()
  };
}

ACT.npDraft = function () {
  const p = collectNotice(true);
  if (!p) return;
  Biz.noticePublish(p).then(o => {
    UI.toast((o && o.msg) || '已存草稿');
    BZ_NOTICE.list = null;
  });
};

ACT.npPublish = function () {
  const p = collectNotice(false);
  if (!p) return;
  Biz.noticePublish(p).then(o => {
    UI.toast((o && o.msg) || '已发布');
    BZ_NOTICE.list = null;
    setTimeout(() => App.go('/notice'), 600);
  });
};
