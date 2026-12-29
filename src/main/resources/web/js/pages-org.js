/* =========================================================================
   页面：通讯录 / 数据看板 / 安全锁屏 / 帮助中心
   -------------------------------------------------------------------------
   这一组是"企业级"的底座：
     · 通讯录    —— 按部门找人，是预约、审批、公告的底层身份基础
     · 数据看板  —— 行政与管理者的轻量报表（预约利用率/审批时效/工单/公告触达）
     · 锁屏      —— 桌面端托盘「安全锁定」与设置里的 PIN 共用一套
   ========================================================================= */

var PAGES = PAGES || {};

/* ============================================================ 通讯录 */

let ctQuery = '';
let ctOpen = {};

PAGES.contacts = {
  tab: 'services',
  view() {
    if (!BZ.org) {
      Biz.org().then(o => { BZ.org = o; App.refresh(true); }).catch(() => { });
      return bizSkeleton('企业通讯录', '按部门找人');
    }
    const o = BZ.org;
    const q = ctQuery.trim().toLowerCase();
    const depts = (o.depts || []).map(d => {
      const members = d.members.filter(m =>
        !q || m.name.toLowerCase().includes(q) || m.title.toLowerCase().includes(q) || m.seat.toLowerCase().includes(q));
      return Object.assign({}, d, { members: members });
    }).filter(d => d.members.length || !q);

    return {
      html: `
      <div class="page no-tab">
        ${navBar('企业通讯录', { sub: `共 ${o.total} 人 · 在线 ${o.online}` })}
        <div class="wrap">
          <div class="field" style="margin-bottom:12px">
            <input id="ct-search" placeholder="🔍 搜索姓名 / 岗位 / 工位" value="${ctQuery}">
          </div>

          ${depts.map((d, i) => {
        const open = q ? true : (ctOpen[d.name] !== undefined ? ctOpen[d.name] : i === 0);
        return `
            <div class="dept ${open ? 'open' : ''}" data-dept="${d.name}">
              <div class="h" data-act="toggleDept">
                <span style="font-size:15px">🏢</span>
                <span style="flex:1">${d.name}</span>
                <span class="cnt">${d.count} 人</span>
              </div>
              <div class="body">
                ${d.members.map(m => `
                  <div class="row">
                    <div class="thumb av-thumb">${Avatar.html({ emp: m.id, avatar: m.avatar })}</div>
                    <div class="grow">
                      <div class="t f13">${m.name}
                        ${m.me ? '<span class="chip orange" style="font-size:9px">我</span>' : ''}
                        ${m.lead ? '<span class="chip blue" style="font-size:9px">负责人</span>' : ''}
                      </div>
                      <div class="s">${m.title} · ${m.seat} · 分机 ${8000 + (parseInt(m.id.replace(/\D/g, ''), 10) % 900)}</div>
                    </div>
                    <button class="btn sm ghost" data-act="callOne" data-name="${m.name}" data-phone="分机 ${8000 + (parseInt(m.id.replace(/\D/g, ''), 10) % 900)}">联系</button>
                  </div>`).join('')}
              </div>
            </div>`;
      }).join('')}

          <div class="center f11 sub" style="padding:14px 0 4px">
            组织架构由 HR 系统同步 · 每季度校准一次
          </div>
        </div>
      </div>`,
      mount() {
        const input = document.getElementById('ct-search');
        if (!input) return;
        let t = null;
        input.addEventListener('input', () => {
          clearTimeout(t);
          t = setTimeout(() => {
            ctQuery = input.value;
            App.refresh(true);
            const again = document.getElementById('ct-search');
            if (again) {
              again.focus();
              again.setSelectionRange(again.value.length, again.value.length);
            }
          }, 260);
        });
      }
    };
  }
};

ACT.toggleDept = function (el) {
  const box = el.parentElement;
  const name = box.dataset.dept;
  box.classList.toggle('open');
  ctOpen[name] = box.classList.contains('open');
};

/* ============================================================ 数据看板 */

PAGES.dashboard = {
  tab: 'services',
  view() {
    if (!isManager()) {
      return {
        html: `
        <div class="page no-tab">
          ${navBar('数据看板', { sub: '管理侧视图' })}
          <div class="wrap">
            <div class="empty">
              ${Mascot.empty()}
              <div>这个页面只对行政管理员与高管开放</div>
              <div class="f11" style="margin-top:6px">当前身份：${{ employee: '普通员工', approver: '部门审批人', admin: '行政管理员', exec: '高管' }[myRole()]}</div>
              <button class="btn sm mt12" data-act="go" data-to="/settings">切换角色体验</button>
            </div>
            <div class="card" style="margin-top:12px">
              <div class="f12 b8">看板能回答什么问题</div>
              <div class="f11 sub" style="line-height:1.9;margin-top:6px">
                · 会议室 / 车辆 / 工位到底紧不紧张，哪些资源长期闲置<br>
                · 审批卡在谁那里，平均多久能走完<br>
                · 工单响应是否达到 SLA，哪个类型最容易超时<br>
                · 公告发出去有多少人真的看了、确认了
              </div>
            </div>
          </div>
        </div>`
      };
    }
    if (!BZ.dash) {
      Biz.dashboard().then(o => { BZ.dash = o; App.refresh(true); }).catch(() => { });
      return bizSkeleton('数据看板', '正在汇总今日数据');
    }
    const d = BZ.dash;
    const toneColor = { blue: '#74BAE2', orange: '#F2B93C', green: '#8BCE69', purple: '#B49CE0' };

    return {
      html: `
      <div class="page no-tab">
        ${navBar('数据看板', { sub: '数据截至 ' + d.generatedAt, right: `<button class="btn sm ghost" data-act="reloadDash">刷新</button>` })}
        <div class="wrap">
          <div class="kpi-grid">
            ${d.cards.map(c => `
              <div class="kpi" style="--tone:${toneColor[c.tone] || '#F2B93C'}">
                <div class="k-top"><span>${c.icon}</span><em>${c.k}</em></div>
                <div class="k-v">${c.v}</div>
                <div class="k-d">${c.d}</div>
              </div>`).join('')}
          </div>

          <div class="card">
            <div class="card-h"><h3>资源利用率</h3><span class="more">今日</span></div>
            ${d.res.map(r => `
              <div class="stat-row">
                <span class="nm">${r.name}</span>
                <i class="track"><b style="width:${r.rate}%;background:${r.rate > 60 ? '#F0743A' : r.rate > 35 ? '#F2B93C' : '#8BCE69'}"></b></i>
                <em>${r.rate}%</em>
              </div>`).join('')}
            <div class="f11 sub" style="padding:6px 0 2px">超过 60% 说明该类型资源偏紧，可考虑扩容</div>
          </div>

          <div class="card">
            <div class="card-h"><h3>审批类型分布</h3><span class="more">近 30 天</span></div>
            ${d.approvals.length ? d.approvals.map(a => `
              <div class="stat-row">
                <span class="nm">${a.name}</span>
                <i class="track"><b style="width:${Math.round(a.count / Math.max(1, d.approvals[0].count) * 100)}%;background:#74BAE2"></b></i>
                <em>${a.count}</em>
              </div>`).join('') : '<div class="f11 sub">暂无数据</div>'}
          </div>

          <div class="card">
            <div class="card-h"><h3>公告触达</h3><span class="more">已读率</span></div>
            ${d.notices.map(n => `
              <div class="stat-row">
                <span class="nm " style="font-size:11px">${n.name}</span>
                <i class="track"><b style="width:${n.rate}%;background:${n.rate > 70 ? '#8BCE69' : n.rate > 40 ? '#F2B93C' : '#F0743A'}"></b></i>
                <em>${n.rate}%</em>
              </div>`).join('')}
          </div>

          <div class="card">
            <div class="card-h"><h3>工单响应</h3><span class="more">${d.tickets.done}/${d.tickets.all} 已完成</span></div>
            <div class="bar" style="height:10px"><i style="width:${d.tickets.all ? Math.round(d.tickets.done * 100 / d.tickets.all) : 0}%"></i></div>
            <div class="f11 sub" style="margin-top:8px">按 SLA 自动派单，紧急工单 2 小时内响应</div>
          </div>

          <div class="center f11 sub" style="padding:12px 0 4px">
            数据来自本机业务库 · 正式环境接数据仓库后可出月度报表
          </div>
        </div>
      </div>`
    };
  }
};

ACT.reloadDash = function () {
  BZ.dash = null;
  App.refresh();
};

/* ============================================================ 安全锁屏 */

let lockInput = '';

PAGES.lock = {
  view() {
    const pin = (Settings.s && Settings.s.lockPin) || '0000';
    return {
      html: `
      <div class="page no-tab lock-page">
        <div class="lock-bg">
          <svg class="cloud c1" style="top:40px;left:-20px;width:120px" viewBox="0 0 120 60">
            <ellipse cx="42" cy="38" rx="30" ry="16" fill="#fff" opacity=".55"/>
            <ellipse cx="72" cy="30" rx="24" ry="18" fill="#fff" opacity=".55"/>
          </svg>
        </div>
        <div class="lock-in">
          <div class="lock-av">${Avatar.me()}</div>
          <div class="f16 b9" style="margin-top:10px">${Store.s.user.name}</div>
          <div class="f11" style="color:#5C8496;margin-top:2px">${Store.s.user.dept} · 已锁定</div>

          <div class="lock-pin" id="lock-pin">
            ${[0, 1, 2, 3].map(i => `<i class="${i < lockInput.length ? 'on' : ''}"></i>`).join('')}
          </div>

          <div class="lock-keys">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="lockKey" data-v="${n}">${n}</button>`).join('')}
            <button class="ghost" data-act="lockKey" data-v="del">⌫</button>
            <button data-act="lockKey" data-v="0">0</button>
            <button class="ghost" data-act="lockUnlock" style="font-size:12px">解锁</button>
          </div>

          <div class="f11" style="color:#5C8496;margin-top:14px">
            输入 4 位 PIN 解锁 · 默认 0000，可在「设置 - 安全隐私」修改
          </div>
          <button class="btn sm ghost mt12" data-act="go" data-to="/home">先回首页</button>
        </div>
      </div>`
    };
  }
};

ACT.lockKey = function (el) {
  const v = el.dataset.v;
  if (v === 'del') {
    lockInput = lockInput.slice(0, -1);
  } else if (lockInput.length < 4) {
    lockInput += v;
  }
  const box = document.getElementById('lock-pin');
  if (box) {
    box.querySelectorAll('i').forEach((n, i) => n.classList.toggle('on', i < lockInput.length));
  }
  if (lockInput.length === 4) {
    setTimeout(() => ACT.lockUnlock(), 220);
  }
};

ACT.lockUnlock = function () {
  const pin = (Settings.s && Settings.s.lockPin) || '0000';
  if (lockInput === pin) {
    lockInput = '';
    UI.toast('已解锁');
    setTimeout(() => App.go('/home'), 200);
  } else {
    lockInput = '';
    const box = document.getElementById('lock-pin');
    if (box) {
      box.classList.add('shake');
      box.querySelectorAll('i').forEach(n => n.classList.remove('on'));
      setTimeout(() => box.classList.remove('shake'), 420);
    }
    UI.toast('PIN 不对，再试一次');
  }
};

/* ============================================================ 帮助中心 */

PAGES.help = {
  view() {
    const faqs = [
      ['怎么让同事看到我发的动态？', '「首页 - 园区动态」发布后立刻对全公司可见，其他人刷新即可看到，还能点赞。'],
      ['为什么我约不到某个时段？', '那个时段已被同事先约走了。系统会在冲突时自动推荐同类型里还空着的资源，点一下就能改订。'],
      ['审批卡住了怎么办？', '在「我的待办」能看到卡在哪个节点、由谁处理。超过 SLA 会自动提醒审批人。'],
      ['公告我怎么知道谁没看？', '公告详情页有已读率与未读名单，重要公告还能要求「确认已读」形成留痕。'],
      ['手机上没有网络能用吗？', '可以。APK 打开就是离线优先，预约、审批、公告都以本机数据演示；连内网后会自动切到公司服务器。'],
      ['3D 看房怎么操作？', '手指拖动环视，左下方向键走动，右上角可切换第一视角 / 俯视 / 全景。'],
      ['头像怎么换成自己的照片？', '「我的 - 头像」或「设置 - 基本设置 - 换头像」，电脑端从文件里选，手机端从相册选。'],
      ['抽奖为什么点不动了？', '每人每天只能抽 1 次（全公司一样，包括管理员），第二天 00:00 重置。']
    ];
    return {
      html: `
      <div class="page no-tab">
        ${navBar('帮助与反馈', { sub: '常见问题 · 联系人 · 提建议' })}
        <div class="wrap">
          <div class="card" style="background:linear-gradient(120deg,#EAF7EF,#F8FDF5);display:flex;gap:12px;align-items:center">
            <div style="width:48px;flex:0 0 auto">${Mascot.art('me')}</div>
            <div style="flex:1">
              <div class="f13 b8">找不到答案？直接找我们</div>
              <div class="f11 sub" style="margin-top:2px">IT 服务台 分机 8001 · 行政 分机 8002</div>
            </div>
            <button class="btn sm" data-act="callOne" data-name="IT 服务台" data-phone="分机 8001">联系</button>
          </div>

          <div class="section-title" style="padding-left:2px;margin-top:14px">常见问题</div>
          ${faqs.map((f, i) => `
            <div class="faq" data-faq>
              <div class="q" data-act="toggleFaq">
                <span>${f[0]}</span><i>＋</i>
              </div>
              <div class="a">${f[1]}</div>
            </div>`).join('')}

          <div class="btn-row mt12">
            <button class="btn ghost" style="flex:1" data-act="feedback">提建议</button>
            <button class="btn" style="flex:1" data-act="reportBug">报告问题</button>
          </div>
          <div class="center f11 sub" style="padding:12px 0">办公小管家 v${CFG.version} · ${CFG.company}</div>
        </div>
      </div>`
    };
  }
};

ACT.toggleFaq = function (el) {
  el.parentElement.classList.toggle('open');
};

/* ============================================================ 图片审核台 */

let AV_AUDITS = null;

/** 时间戳 → 相对文案 */
function avAgo(ts) {
  if (!ts) return '';
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return '刚刚';
  if (m < 60) return m + ' 分钟前';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' 小时前';
  const d = Math.floor(h / 24);
  return d + ' 天前';
}

function avStatusChip(st) {
  if (st === 'passed') return '<span class="chip green">已通过</span>';
  if (st === 'rejected') return '<span class="chip red">已驳回</span>';
  return '<span class="chip orange">审核中</span>';
}

PAGES.avatarAudit = {
  tab: 'services',
  view() {
    if (!isManager()) {
      return {
        html: `
        <div class="page no-tab">
          ${navBar('图片审核台', { sub: '管理侧视图' })}
          <div class="wrap">
            <div class="empty">
              ${Mascot.empty()}
              <div>这个页面只对行政管理员与高管开放</div>
              <div class="f11" style="margin-top:6px">用于复核同事上传的头像图片</div>
              <button class="btn sm mt12" data-act="go" data-to="/settings">切换角色体验</button>
            </div>
          </div>
        </div>`
      };
    }
    if (!AV_AUDITS) {
      Biz.avatarAudits().then(o => { AV_AUDITS = o; App.refresh(true); }).catch(() => { });
      return bizSkeleton('图片审核台', '正在读取审核队列');
    }
    const list = AV_AUDITS.list || [];
    const pending = list.filter(a => a.status === 'pending');
    const done = list.filter(a => a.status !== 'pending');

    return {
      html: `
      <div class="page no-tab">
        ${navBar('图片审核台', { sub: '内置审核 AI 自动初筛', right: `<button class="btn sm ghost" data-act="reloadAvAudit">刷新</button>` })}
        <div class="wrap">
          <div class="card" style="padding:14px 16px">
            <div class="f12 b8" style="margin-bottom:6px">审核说明</div>
            <div class="f11 sub" style="line-height:1.8">
              员工上传的自定义头像会先经<b style="color:inherit">内置图片审核 AI</b>自动初筛（约 3~5 分钟出结果），
              审核通过后头像自动生效；驳回的会提示员工更换。这里可对结果进行人工复核覆盖。
            </div>
          </div>

          ${pending.length ? `
          <div class="section-title" style="padding-left:2px;margin-top:14px">待审核（${pending.length}）</div>
          ${pending.map(a => avAuditCard(a)).join('')}
          ` : `
          <div class="card" style="margin-top:14px;padding:18px;text-align:center">
            <div class="f13 b8" style="margin-bottom:4px">暂无待审核图片</div>
            <div class="f11 sub">内置审核 AI 会在员工上传后 3~5 分钟内自动完成初筛</div>
          </div>`}

          ${done.length ? `
          <div class="section-title" style="padding-left:2px;margin-top:16px">已处理（${done.length}）</div>
          ${done.map(a => avAuditCard(a, true)).join('')}
          ` : ''}

          <div class="center f11 sub" style="padding:14px 0 4px">
            审核记录存于本机业务库 · 正式环境接内容安全服务后由平台侧统一管控
          </div>
        </div>
      </div>`
    };
  }
};

function avAuditCard(a, done) {
  return `
    <div class="card" style="margin-top:10px">
      <div class="av-audit-row">
        <div class="av-audit-img">${a.data && a.data.indexOf('data:') === 0
          ? `<img src="${a.data}" alt="">`
          : `<div class="av-audit-ph">${Avatar.html({ emp: a.emp })}</div>`}</div>
        <div style="flex:1;min-width:0">
          <div class="f13 b8">${U.escape(a.name || '')} <span class="f11 sub" style="font-weight:400">${U.escape(a.dept || '')}</span></div>
          <div class="f11 sub" style="margin-top:3px">工号 ${U.escape(a.emp || '')} · 提交于 ${avAgo(a.submittedAt)}</div>
          <div style="margin-top:6px">${avStatusChip(a.status)}
            ${a.reason ? `<span class="f11 sub" style="margin-left:6px">${U.escape(a.reason)}</span>` : ''}
          </div>
        </div>
      </div>
      ${done ? '' : `
      <div class="btn-row" style="margin-top:10px">
        <button class="btn" style="flex:1" data-act="avAuditReview" data-id="${U.escape(a.id)}" data-decision="passed">通过</button>
        <button class="btn ghost" style="flex:1" data-act="avAuditReview" data-id="${U.escape(a.id)}" data-decision="rejected">驳回</button>
      </div>`}
    </div>`;
}

ACT.reloadAvAudit = function () {
  AV_AUDITS = null;
  App.refresh();
};

ACT.avAuditReview = function (el) {
  const id = el.dataset.id;
  const decision = el.dataset.decision;
  Biz.avatarAuditReview(id, decision).then(o => {
    if (o && o.ok) {
      UI.toast(decision === 'passed' ? '已通过，头像已生效' : '已驳回');
      AV_AUDITS = null;
      App.refresh();
    } else {
      UI.toast((o && o.msg) || '操作失败');
    }
  });
};
