/* =========================================================================
   V2.4 · 行政办事：资产管家 / 用印台账
   两件事都属于"事后要查得到"的行政资产，所以都做成台账式页面：
   一物一条、谁在用、什么时候该还，扫一下码就能对上。
   ========================================================================= */

var PAGES = PAGES || {};

/* ------------------------------------------------------- 日期小工具 */
/** 距今天还有几天：正数=未来，负数=已过，null=无期限 */
function hubDaysLeft(date) {
  if (!date) return null;
  const d = new Date(date + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / 86400000);
}

function hubDateCN(date) {
  if (!date) return '—';
  const p = String(date).split('-');
  if (p.length !== 3) return date;
  return `${p[0]}-${p[1]}-${p[2]}`;
}

/* ============================================================ 资产管家 */

function assetSeed() {
  return [
    {
      id: 'AS-2023-0418', name: 'MacBook Pro 14" M3', type: '笔记本电脑', icon: '💻',
      sn: 'C02XK9YHMD6M', got: '2023-11-06', warranty: '2027-11-06', price: 16999,
      place: 'A 座 12F-08', status: '在用', note: '标配 · 含 96W 电源'
    },
    {
      id: 'AS-2023-0419', name: 'Dell U2723QE 27 寸', type: '显示器', icon: '🖥️',
      sn: 'CN0H7K2PX-7421', got: '2023-11-06', warranty: '2027-11-06', price: 3299,
      place: 'A 座 12F-08', status: '在用', note: '4K · 含 HDMI 与 Type-C 线'
    },
    {
      id: 'AS-2024-0112', name: '罗技 MX 键鼠套装', type: '外设', icon: '⌨️',
      sn: 'LGT-MXK-88215', got: '2024-01-12', warranty: '2027-01-12', price: 1299,
      place: 'A 座 12F-08', status: '在用', note: '键鼠各一 · 已配对'
    },
    {
      id: 'AS-2022-0733', name: '员工工牌（含门禁）', type: '门禁卡', icon: '🪪',
      sn: 'EMP-YG2023019', got: '2022-10-08', warranty: '', price: 50,
      place: '随身', status: '在用', note: '遗失补办 ¥50 · 行政 3F 前台'
    },
    {
      id: 'AS-2022-0734', name: '12F A 区储物柜钥匙', type: '钥匙', icon: '🔑',
      sn: 'LCK-12A-08', got: '2022-10-08', warranty: '', price: 20,
      place: '随身', status: '在用', note: '退租时随工牌一起交回'
    },
    {
      id: 'AS-2021-0021', name: 'ThinkPad T14（旧机）', type: '笔记本电脑', icon: '💻',
      sn: 'PF-2KJ8LQ', got: '2021-09-01', warranty: '2024-09-01', price: 8999,
      place: '已回收至 B1 资产库', status: '待归还', note: '换机后旧机未交回，行政已提醒 2 次'
    }
  ];
}

function ensureAssets() {
  if (!Array.isArray(Store.s.assets) || !Store.s.assets.length) {
    Store.s.assets = assetSeed();
    Store.save();
  }
  return Store.s.assets;
}

PAGES.assets = {
  tab: 'services',
  view() {
    const list = ensureAssets();
    const inUse = list.filter(a => a.status === '在用').length;
    const soon = list.filter(a => {
      const d = hubDaysLeft(a.warranty);
      return d !== null && d >= 0 && d <= 120;
    }).length;
    const back = list.filter(a => a.status === '待归还').length;

    return {
      html: `
      <div class="page">
        ${navBar('资产管家', { sub: '我的设备 · 扫码可查', right: `<button class="btn sm ghost" data-act="assetScan">扫码</button>` })}
        <div class="wrap">
          <div class="hub-hero">
            <div class="hs"><b>${inUse}</b><span>在用资产</span></div>
            <div class="hs"><b>${soon}</b><span>保修将到期</span></div>
            <div class="hs"><b>${back}</b><span>待归还</span></div>
          </div>

          <div class="hub-note">
            入职领的每一件东西都记在这里：<b>型号、序列号、保修期</b>一码可查，
            报修不用再翻邮件找 SN。离职时按这份清单交回就行。
          </div>

          ${list.map(a => {
        const d = hubDaysLeft(a.warranty);
        const wTxt = d === null ? '无保修期限'
          : d < 0 ? `已过保 ${Math.abs(d)} 天`
            : d <= 120 ? `还有 ${d} 天到期`
              : `保修至 ${a.warranty}`;
        const wCls = d === null ? '' : d < 0 ? 'as-warn' : d <= 120 ? 'as-warn' : 'as-ok';
        return `
            <div class="as-item" data-act="assetDetail" data-id="${a.id}" style="cursor:pointer">
              <div class="as-hd">
                <div class="ic">${a.icon}</div>
                <div style="flex:1;min-width:0">
                  <div class="b8 f13">${a.name}</div>
                  <div class="as-sn">${a.id} · SN ${a.sn}</div>
                </div>
                <span class="chip ${a.status === '在用' ? 'green' : 'orange'}">${a.status}</span>
              </div>
              <div class="as-kv" style="margin-top:9px"><span>领用 ${hubDateCN(a.got)}</span><b class="${wCls}">${wTxt}</b></div>
            </div>`;
      }).join('')}

          <div class="btn-row mt12">
            <button class="btn ghost" style="flex:1" data-act="assetClaim">领用 / 增配</button>
            <button class="btn" style="flex:1" data-act="assetReturnList">离职归还清单</button>
          </div>
          <div class="center f11 sub" style="padding:12px 0">资产数据由行政资产库同步 · 每月 1 日校准</div>
        </div>
      </div>`
    };
  }
};

ACT.assetScan = function () {
  UI.toast('把镜头对准设备上的资产二维码，可直接调出这台机器的档案');
};

ACT.assetDetail = function (el) {
  const a = ensureAssets().find(x => x.id === el.dataset.id);
  if (!a) return;
  const d = hubDaysLeft(a.warranty);
  UI.sheet(`
    <div class="center" style="padding:2px 0 6px">
      <div style="font-size:40px;line-height:1">${a.icon}</div>
      <h3 style="margin:8px 0 2px">${a.name}</h3>
      <p class="desc">${a.type} · ${a.id}</p>
    </div>
    <div class="card" style="background:#fff">
      <div class="as-kv" style="border-top:0"><span>序列号</span><b class="as-sn" style="font-size:11px">${a.sn}</b></div>
      <div class="as-kv"><span>领用日期</span><b>${a.got}</b></div>
      <div class="as-kv"><span>保修</span><b class="${d !== null && d <= 120 ? 'as-warn' : ''}">${a.warranty || '无'}${d !== null && d >= 0 ? `（剩 ${d} 天）` : ''}</b></div>
      <div class="as-kv"><span>资产价值</span><b>${a.price ? U.money(a.price) : '—'}</b></div>
      <div class="as-kv"><span>当前位置</span><b>${a.place}</b></div>
      <div class="as-kv" style="border-bottom:0"><span>备注</span><b style="max-width:60%;text-align:right">${a.note || '—'}</b></div>
    </div>
    <div class="btn-row mt12">
      <button class="btn ghost" style="flex:1" data-act="assetRepair" data-id="${a.id}">报修</button>
      <button class="btn" style="flex:1" data-act="assetSwap" data-id="${a.id}">申请更换</button>
    </div>
    <button class="btn block ghost mt8" onclick="UI.closeSheet()">关闭</button>
  `);
};

ACT.assetRepair = function (el) {
  const a = ensureAssets().find(x => x.id === el.dataset.id);
  UI.closeSheet();
  setTimeout(() => {
    App.go('/ticket?type=it' + (a ? '&asset=' + encodeURIComponent(a.sn) : ''));
    UI.toast(a ? `已带上 SN ${a.sn}，IT 能直接看到这台机器` : '已跳到报修');
  }, 200);
};

ACT.assetSwap = function (el) {
  const a = ensureAssets().find(x => x.id === el.dataset.id);
  UI.closeSheet();
  setTimeout(() => {
    App.go('/approval?type=asset');
    UI.toast(a ? `按「${a.name}」发起更换申请` : '');
  }, 200);
};

ACT.assetClaim = function () {
  App.go('/approval?type=asset');
};

ACT.assetReturnList = function () {
  const list = ensureAssets().filter(a => a.status !== '已归还');
  UI.sheet(`
    <h3>离职归还清单</h3>
    <p class="desc">最后工作日当天 18:00 前交到 B1 资产库 · 共 ${list.length} 件</p>
    <div class="card" style="padding:4px 14px;background:#fff">
      ${list.map(a => `
        <div class="row">
          <div class="thumb" style="background:#F7F3E9">${a.icon}</div>
          <div class="grow"><div class="t f12">${a.name}</div><div class="s">${a.id} · ${a.sn}</div></div>
          <span class="chip">${a.status}</span>
        </div>`).join('')}
    </div>
    <div class="hub-note" style="margin-top:10px">钥匙、工牌、门禁卡没交回会按成本价扣款；电脑请先自行备份并退出公司账号。</div>
    <button class="btn block mt12" data-act="assetReturnSubmit">生成交接单</button>
  `);
};

ACT.assetReturnSubmit = function () {
  UI.closeSheet();
  setTimeout(() => UI.toast('交接单已生成，行政与 IT 会同步收到'), 220);
};

/* ============================================================ 用印台账 */

function sealLogSeed() {
  return [
    {
      id: 'SEAL-2026-0182', seal: '公章', doc: '与深圳客户的技术服务合同', count: 4,
      who: '张启明', dept: '商务部', out: '2026-11-27 14:20', due: '2026-12-01', back: '', status: '在借'
    },
    {
      id: 'SEAL-2026-0176', seal: '合同章', doc: '供应商框架协议', count: 2,
      who: '李思远', dept: '采购部', out: '2026-11-25 10:05', due: '2026-11-28', back: '2026-11-26 16:40', status: '已归还'
    },
    {
      id: 'SEAL-2026-0170', seal: '营业执照副本', doc: '银行开户资料', count: 1,
      who: '王雅', dept: '财务部', out: '2026-11-20 09:30', due: '2026-11-22', back: '2026-11-21 11:10', status: '已归还'
    },
    {
      id: 'SEAL-2026-0165', seal: '法人章', doc: '投标授权书', count: 1,
      who: '陈立', dept: '解决方案部', out: '2026-11-18 15:45', due: '2026-11-19', back: '2026-11-19 09:05', status: '已归还'
    },
    {
      id: 'SEAL-2026-0188', seal: '公章', doc: '员工在职证明', count: 3,
      who: (Store.s && Store.s.user && Store.s.user.name) || '肖正宏',
      dept: (Store.s && Store.s.user && Store.s.user.dept) || '研发中心',
      out: `${U.today()} 11:08`, due: U.today(), back: `${U.today()} 17:30`, status: '已归还'
    }
  ];
}

function ensureSealLog() {
  if (!Array.isArray(Store.s.sealLog) || !Store.s.sealLog.length) {
    Store.s.sealLog = sealLogSeed();
    Store.save();
  }
  return Store.s.sealLog;
}

const SEAL_KINDS = [
  { n: '公章', i: '🔴', d: '对外合同、证明' },
  { n: '合同章', i: '🟠', d: '合同专用' },
  { n: '财务章', i: '🔵', d: '银行、税务' },
  { n: '法人章', i: '🟣', d: '法定代表人' },
  { n: '营业执照副本', i: '📄', d: '开户、投标' }
];

PAGES.seal = {
  tab: 'services',
  view() {
    const log = ensureSealLog();
    const out = log.filter(x => x.status === '在借');
    const now = new Date();
    const thisMonth = log.filter(x => String(x.out).slice(0, 7) === U.today().slice(0, 7)).length;
    const overdue = out.filter(x => {
      const d = hubDaysLeft(x.due);
      return d !== null && d < 0;
    }).length;
    const mine = log.filter(x => x.who === Store.s.user.name);

    return {
      html: `
      <div class="page">
        ${navBar('用印台账', { sub: '谁借了 · 何时还 · 一目了然' })}
        <div class="wrap">
          <div class="hub-hero">
            <div class="hs"><b>${out.length}</b><span>在借</span></div>
            <div class="hs"><b>${thisMonth}</b><span>本月用印</span></div>
            <div class="hs"><b>${overdue}</b><span>逾期未还</span></div>
          </div>

          <div class="hub-note">
            每一次借章都会留痕：<b>借用人、文件名、份数、归还时间</b>。
            真出事时，这份台账就是公司唯一的举证材料，所以请当天归还、当天登记。
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px">印章柜 · 当前状态</div>
          <div class="card" style="padding:6px 14px">
            ${SEAL_KINDS.map(k => {
        const on = out.filter(x => x.seal === k.n);
        return `
              <div class="row">
                <div class="thumb" style="background:${on.length ? '#FFF6E4' : '#F7F3E9'}">${k.i}</div>
                <div class="grow">
                  <div class="t f12">${k.n}</div>
                  <div class="s">${on.length ? `在借：${on.map(x => x.who).join('、')}` : `在柜 · ${k.d}`}</div>
                </div>
                <span class="chip ${on.length ? 'orange' : 'green'}">${on.length ? '借出' : '在柜'}</span>
              </div>`;
      }).join('')}
          </div>

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">
            我的借用记录
            <span class="more" data-act="sealApply">申请用印 ›</span>
          </div>
          ${mine.length ? mine.map(x => `
            <div class="seal-item">
              <div class="seal-stamp ${x.status === '在借' ? 'in' : ''}">${x.status === '在借' ? '借' : '还'}</div>
              <div style="flex:1;min-width:0">
                <div class="b8 f12">${x.seal} · ${x.doc}</div>
                <div class="f11 sub" style="margin-top:2px">${x.count} 份 · ${x.out} 借出</div>
                <div class="f11 sub">${x.back ? `已归还 ${x.back}` : `应还 ${x.due}`}</div>
              </div>
              ${x.status === '在借' ? `<button class="btn sm" data-act="sealBack" data-id="${x.id}">归还</button>` : '<span class="chip green">已归还</span>'}
            </div>`).join('')
        : `<div class="hub-empty">本月你还没借过印章<br>要用章就在上面点「申请用印」</div>`}

          <div class="section-title" style="padding-left:4px;padding-right:4px;margin-top:14px">全公司台账</div>
          ${log.map(x => {
        const late = x.status === '在借' && (hubDaysLeft(x.due) || 0) < 0;
        return `
            <div class="seal-item">
              <div class="seal-stamp ${x.status === '在借' ? 'in' : ''}">${x.status === '在借' ? '借' : '还'}</div>
              <div style="flex:1;min-width:0">
                <div class="b8 f12">${x.seal} · ${x.doc}（${x.count} 份）</div>
                <div class="f11 sub" style="margin-top:2px">${x.who}${x.dept ? ' · ' + x.dept : ''} · ${x.out} 借出</div>
                <div class="f11 sub">${x.back ? '已归还 ' + x.back : (late ? `<span class="as-warn">已逾期 · 应还 ${x.due}</span>` : `应还 ${x.due}`)}</div>
              </div>
              <span class="chip ${x.status === '在借' ? (late ? 'red' : 'orange') : 'green'}">${late ? '逾期' : x.status}</span>
            </div>`;
      }).join('')}

          <div class="btn-row mt12">
            <button class="btn ghost" style="flex:1" data-act="sealScan">扫码归还</button>
            <button class="btn" style="flex:1" data-act="sealApply">申请用印</button>
          </div>
          <div class="center f11 sub" style="padding:12px 0">盖章前请先在「审批中心 - 用印」拿到审批号<br>行政 3F 前台 · 分机 8002</div>
        </div>
      </div>`
    };
  }
};

ACT.sealApply = function () {
  App.go('/approval?type=seal');
};

ACT.sealScan = function () {
  UI.toast('对着印章柜的二维码扫一下，系统自动登记归还时间');
};

ACT.sealBack = function (el) {
  const log = ensureSealLog();
  const x = log.find(i => i.id === el.dataset.id);
  if (!x) return;
  UI.confirm('确认归还？', `${x.seal} · ${x.doc}（${x.count} 份）<br>归还后行政会核对文件与印章状态。`, '已放回印章柜', () => {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    x.back = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    x.status = '已归还';
    Store.save();
    UI.toast('已登记归还，台账同步更新');
    App.refresh(true);
  });
};
