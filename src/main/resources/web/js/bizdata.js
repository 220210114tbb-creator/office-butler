/* =========================================================================
   办公小管家 · 业务数据适配层（V1.3）
   -------------------------------------------------------------------------
   同一套页面要跑两个环境：
     · 电脑版 exe  —— 有 Java 后端，走 /api/*，全公司共享一份数据
     · 手机版 APK  —— 页面在 file:// 里，没有后端，必须能离线演示
   所以这里做一层"同构适配"：
     Biz.res(...) 先请求接口，失败或没有后端时，落到 LocalBiz（内存 + 本地存档），
     返回的 JSON 结构与 Java 端完全一致，页面代码一行都不用改。
   ========================================================================= */

/* ------------------------------------------------------------ 花名册 */

const BZ_SURNAME = ['王', '李', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '马', '朱', '胡',
  '郭', '何', '高', '林', '罗', '郑', '梁', '谢', '宋', '唐', '许', '邓', '冯', '韩', '曹'];
const BZ_GIVEN = ['一诺', '子豪', '墨', '雅', '思远', '阳', '一鸣', '桐', '昊', '雨',
  '晓', '宁', '嘉禾', '若曦', '天佑', '沐辰', '亦然', '书航', '可欣', '铭泽'];
const BZ_DEPTS = ['研发中心', '产品设计部', '销售中心', '市场部', '行政人事部', '财务部',
  '法务部', '客户成功部', '供应链中心', '质量部', '机器人实验室'];

/** 与 Java 端 SocialStore 完全相同的规则，保证电脑和手机上看到的是同一批同事 */
const BZ_STAFF = (function () {
  const out = [];
  for (let i = 0; i < 52; i++) {
    const id = 'E' + String(101 + i).padStart(4, '0');
    let name, dept;
    if (id === 'E0128') {
      name = '肖正宏';
      dept = '研发中心';
    } else {
      name = BZ_SURNAME[i % BZ_SURNAME.length] + BZ_GIVEN[(i * 7 + 3) % BZ_GIVEN.length];
      dept = BZ_DEPTS[(i * 5 + 2) % BZ_DEPTS.length];
    }
    const seat = id === 'E0128'
      ? 'A 座 12F-08'
      : `${i % 2 === 0 ? 'A' : 'B'} 座 ${3 + (i % 10)}F-${String(1 + (i % 28)).padStart(2, '0')}`;
    out.push({ id, name, dept, seat });
  }
  return out;
})();

const BZ_TITLES = {
  研发中心: ['高级前端工程师', '后端工程师', '架构师', '测试工程师', '算法工程师'],
  产品设计部: ['产品经理', '交互设计师', '视觉设计师'],
  销售中心: ['销售经理', '大客户经理', '商务拓展'],
  市场部: ['市场策划', '品牌经理', '内容运营'],
  行政人事部: ['行政主管', 'HRBP', '招聘专员'],
  财务部: ['财务主管', '会计', '成本分析师'],
  法务部: ['法务专员', '合规经理'],
  客户成功部: ['客户成功经理', '实施顾问'],
  供应链中心: ['采购经理', '供应商管理'],
  质量部: ['质量工程师', '质检主管'],
  机器人实验室: ['机器人算法工程师', '具身智能研究员', '硬件工程师']
};

function bzHash(s) {
  let h = 2166136261;
  for (let i = 0; i < String(s).length; i++) {
    h ^= String(s).charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function bzStaff(id) {
  return BZ_STAFF.find(x => x.id === id) || { id: id, name: '同事', dept: '研发中心', seat: '' };
}

function bzName(id) {
  return bzStaff(id).name;
}

function bzTitle(id) {
  // 演示账号的岗位固定，与首页问候、个人中心、偏好设置显示的一致
  if (id === 'E0128') return '高级前端工程师';
  const s = bzStaff(id);
  const arr = BZ_TITLES[s.dept] || ['工程师'];
  return arr[Math.abs(bzHash(id)) % arr.length];
}

/** 部门负责人：研发中心就是"我"，其余取工号最小的 */
function bzLead(dept, exclude) {
  const me = Net.emp;
  if (dept === bzStaff(me).dept && me !== exclude) return me;
  const list = BZ_STAFF.filter(x => x.dept === dept && x.id !== exclude).sort((a, b) => a.id.localeCompare(b.id));
  return list.length ? list[0].id : me;
}

function bzRoleLead(role, dept, exclude) {
  const map = { HR: '行政人事部', 财务: '财务部', 法务: '法务部', 行政: '行政人事部', 采购: '供应链中心' };
  if (role === '总经理') return 'E0101';
  if (role === '分管副总') return 'E0102';
  return bzLead(map[role] || dept, exclude);
}

/* ------------------------------------------------------------ 时间工具 */

function bzAgo(ts) {
  if (!ts) return '';
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return '刚刚';
  if (m < 60) return m + ' 分钟前';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' 小时前';
  const d = Math.floor(h / 24);
  return d === 1 ? '昨天' : d + ' 天前';
}

function bzDT(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function bzDateAdd(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 在指定日期上加减天数（重复预约要落未来几周，不能从今天算） */
function bzDateShift(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function bzWeekCN(dateStr) {
  const d = dateStr ? new Date(dateStr + 'T00:00:00') : new Date();
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
}

/* ------------------------------------------------------------ 资源目录 */

/* 08:00 ~ 20:00 每 30 分钟一格：真实会议是 9:30 / 14:15 这种时间，
   整点粒度会逼着大家把 45 分钟的会约成一小时，既占房又不准 */
const BZ_RES_SLOTS = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00'];

/** "09:30" + 30 分钟 → "10:00" */
function bzSlotEnd(t) {
  const [h, m] = String(t).split(':').map(Number);
  const mins = h * 60 + m + 30;
  return String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
}

/** 时段数组 → 连续区间文案："09:30–11:00、14:00–15:00"（断开的会分开写） */
function bzRangeText(slots) {
  const list = String(Array.isArray(slots) ? slots.join(',') : (slots || ''))
    .split(',').map(x => x.trim()).filter(Boolean).sort();
  if (!list.length) return '';
  const out = [];
  let from = list[0], prev = list[0];
  for (let i = 1; i <= list.length; i++) {
    const cur = list[i];
    if (cur && bzSlotEnd(prev) === cur) { prev = cur; continue; }
    out.push(`${from}–${bzSlotEnd(prev)}`);
    if (cur) { from = cur; prev = cur; }
  }
  return out.join('、');
}

/** 半小时格子数 → "1.5 小时" */
function bzSlotHours(slots) {
  const n = String(Array.isArray(slots) ? slots.join(',') : (slots || ''))
    .split(',').filter(Boolean).length;
  const h = n * 0.5;
  return (h % 1 ? h.toFixed(1) : String(h)) + ' 小时';
}

/** 把 25 个时段压成空档窗口：[{from,to,mins}]，给卡片上的"今天还有空"用 */
function bzFreeWindows(slots) {
  const free = (slots || []).filter(s => s.state === 'free').map(s => s.t).sort();
  const out = [];
  let from = '', prev = '', n = 0;
  const flush = () => {
    if (from) out.push({ from: from, to: bzSlotEnd(prev), mins: n * 30 });
  };
  free.forEach(t => {
    if (!from) { from = prev = t; n = 1; return; }
    if (bzSlotEnd(prev) === t) { prev = t; n += 1; return; }
    flush();
    from = prev = t;
    n = 1;
  });
  flush();
  return out;
}

const BZ_RES_TYPES = [
  { id: 'meeting', name: '会议室', icon: '🏛️' },
  { id: 'car', name: '公务车辆', icon: '🚗' },
  { id: 'desk', name: '共享工位', icon: '🪑' },
  { id: 'parking', name: '停车位', icon: '🅿️' },
  { id: 'device', name: '设备借用', icon: '📽️' }
];

/* id / 名称 / 类型 / 位置 / 容纳 / 审批强度 / 配置 / 备注 */
const BZ_RES = [
  ['MR-301', '云杉厅', 'meeting', 'A 座 3F', 12, 'after', '投影 · 白板 · 视频会议', '部门周会首选'],
  ['MR-302', '胡桃厅', 'meeting', 'A 座 3F', 8, 'none', '电视 · 白板', '免审，随订随用'],
  ['MR-303', '松涛厅', 'meeting', 'A 座 5F', 20, 'dept', '双屏 · 同传 · 圆桌', '培训 / 客户接待'],
  ['MR-501', '董事会议室', 'meeting', 'A 座 5F', 14, 'multi', '全套音视频 · 保密线路', '需行政 + 分管副总'],
  ['MR-B21', '创意工坊', 'meeting', 'B 座 2F', 10, 'after', '移动白板 · 便利贴墙', '头脑风暴'],
  ['MR-B22', '洽谈室', 'meeting', 'B 座 2F', 4, 'none', '小圆桌 · 电视', '面试 / 1v1'],

  ['CAR-01', '别克 GL8', 'car', 'B1 车库', 7, 'dept', '商务接待 · 需登记里程', '含司机'],
  ['CAR-02', '比亚迪汉', 'car', 'B1 车库', 5, 'dept', '市内公务 · 新能源', '自行驾驶'],
  ['CAR-03', '依维柯', 'car', 'B1 车库', 9, 'multi', '多人出差 · 可载货', '需行政 + 部门负责人'],

  ['DSK-A08', '共享工位 A08', 'desk', 'A 座 12F', 1, 'none', '升降桌 · 双屏', '外派 / 实习同事'],
  ['DSK-A09', '共享工位 A09', 'desk', 'A 座 12F', 1, 'none', '升降桌 · 单屏', ''],
  ['DSK-A10', '共享工位 A10', 'desk', 'A 座 12F', 1, 'none', '升降桌 · 双屏', ''],
  ['DSK-B03', '共享工位 B03', 'desk', 'B 座 6F', 1, 'none', '普通工位', ''],
  ['DSK-B04', '共享工位 B04', 'desk', 'B 座 6F', 1, 'none', '普通工位', ''],
  ['DSK-B05', '共享工位 B05', 'desk', 'B 座 6F', 1, 'none', '普通工位', ''],

  ['PK-018', '车位 A-018', 'parking', 'B1', 1, 'none', '近电梯厅', '月租员工优先'],
  ['PK-019', '车位 A-019', 'parking', 'B1', 1, 'none', '近电梯厅', ''],
  ['PK-020', '车位 A-020', 'parking', 'B1', 1, 'none', '标准车位', ''],
  ['PK-021', '车位 A-021', 'parking', 'B1', 1, 'none', '标准车位', ''],
  ['PK-022', '车位 A-022', 'parking', 'B1', 1, 'none', '标准车位', ''],
  ['PK-101', '车位 B-101', 'parking', 'B2', 1, 'none', '含充电桩', '新能源优先'],
  ['PK-102', '车位 B-102', 'parking', 'B2', 1, 'none', '含充电桩', ''],
  ['PK-103', '车位 B-103', 'parking', 'B2', 1, 'none', '标准车位', ''],

  ['DEV-PJ', '投影仪 P1', 'device', 'A 座 3F 设备间', 1, 'after', '1080P · HDMI / Type-C', '借出需登记'],
  ['DEV-NB', '笔记本 ThinkPad T14', 'device', 'A 座 3F 设备间', 1, 'dept', 'i7 / 32G · 含电源', '出差借用'],
  ['DEV-KEY', '会议室钥匙串', 'device', 'A 座 1F 前台', 1, 'none', '含 301 / 302 / 501', '当日归还'],
  ['DEV-CAM', '相机 索尼 A7M4', 'device', 'A 座 3F 设备间', 1, 'multi', '含 24-70 镜头', '活动拍摄'],
  ['DEV-MIC', '无线麦克风套装', 'device', 'A 座 3F 设备间', 1, 'after', '一拖二 · 含接收器', '']
];

const BZ_APPROVAL_TEXT = {
  none: '免审 · 即刻生效',
  after: '先约后审',
  dept: '需部门负责人审批',
  multi: '需多部门联合审批'
};

/* ------------------------------------------------------------ 审批字段 */

const BZ_FIELDS = {
  leave: [
    { k: 'leaveType', label: '请假类型', type: 'select', required: true, options: ['年假', '调休', '病假', '事假', '婚假', '产假'] },
    { k: 'from', label: '开始日期', type: 'date', required: true },
    { k: 'to', label: '结束日期', type: 'date', required: true },
    { k: 'days', label: '请假天数', type: 'number', required: true, ph: '如 2' },
    { k: 'handover', label: '工作交接人', type: 'text', ph: '同事姓名' },
    { k: 'reason', label: '事由', type: 'textarea', required: true, ph: '简单说明请假原因' }
  ],
  expense: [
    { k: 'costType', label: '费用类型', type: 'select', required: true, options: ['差旅费', '交通费', '招待费', '办公费', '培训费', '其他'] },
    { k: 'amount', label: '金额（元）', type: 'number', required: true, ph: '如 1280' },
    { k: 'occurDate', label: '发生日期', type: 'date', required: true },
    { k: 'subject', label: '费用科目', type: 'select', required: true, options: ['研发费用', '销售费用', '管理费用', '市场推广', '行政支出'] },
    { k: 'project', label: '归集项目', type: 'select', options: ['不归集', '宇树机器人集成', '办公小管家 V1.3', '园区智能化改造'] },
    { k: 'invoices', label: '发票张数', type: 'number', ph: '如 2' },
    { k: 'reason', label: '事由说明', type: 'textarea', required: true, ph: '写清用途，方便财务核对' }
  ],
  seal: [
    { k: 'sealType', label: '印章类型', type: 'select', required: true, options: ['公章', '合同专用章', '财务专用章', '法人章'] },
    { k: 'doc', label: '用印文件名称', type: 'text', required: true, ph: '如：XX 采购合同' },
    { k: 'count', label: '用印份数', type: 'number', required: true, ph: '如 3' },
    { k: 'out', label: '是否外带', type: 'select', required: true, options: ['不外带', '外带（需登记）'] },
    { k: 'reason', label: '用途说明', type: 'textarea', required: true, ph: '用印目的与去向' }
  ],
  purchase: [
    { k: 'item', label: '物品名称', type: 'text', required: true, ph: '如：显示器 27 寸' },
    { k: 'qty', label: '数量', type: 'number', required: true, ph: '如 2' },
    { k: 'amount', label: '预估金额（元）', type: 'number', required: true, ph: '如 3600' },
    { k: 'expect', label: '期望到货日期', type: 'date' },
    { k: 'reason', label: '用途', type: 'textarea', required: true, ph: '为什么需要、现有是否可替代' }
  ],
  asset: [
    { k: 'assetType', label: '资产类型', type: 'select', required: true, options: ['笔记本电脑', '显示器', '键鼠套装', '手机', '其他'] },
    { k: 'qty', label: '数量', type: 'number', required: true, ph: '如 1' },
    { k: 'user', label: '使用人', type: 'text', required: true, ph: '姓名 / 工号' },
    { k: 'reason', label: '用途', type: 'textarea', ph: '新入职 / 设备报废更换' }
  ],
  supply: [
    { k: 'item', label: '物品', type: 'select', required: true, options: ['A4 复印纸', '签字笔', '笔记本', '文件夹', '硒鼓', '口罩', '饮用水'] },
    { k: 'qty', label: '数量', type: 'number', required: true, ph: '如 2' },
    { k: 'place', label: '领取地点', type: 'select', required: true, options: ['A 座 1F 行政库房', 'B 座 1F 前台'] }
  ],
  repair: [
    { k: 'kind', label: '故障类型', type: 'select', required: true, options: ['电脑故障', '网络问题', '账号权限', '门禁', '空调', '水电', '办公家具'] },
    { k: 'urgent', label: '紧急程度', type: 'select', required: true, options: ['一般（24 小时）', '较急（8 小时）', '紧急（2 小时）'] },
    { k: 'place', label: '位置', type: 'text', required: true, ph: '如：A 座 12F 东侧工位' },
    { k: 'reason', label: '问题描述', type: 'textarea', required: true, ph: '现象、报错信息、已尝试的处理' },
    { k: 'photos', label: '现场照片', type: 'photo' }
  ]
};

const BZ_AP_TYPES = [
  { id: 'leave', name: '请假申请', icon: '🌴', flow: '部门负责人 → HR', desc: '支持年假 / 调休 / 病假 / 事假，加班可抵扣' },
  { id: 'expense', name: '费用报销', icon: '🧾', flow: '部门负责人 → 财务', desc: '关联费用科目，可归集到项目预算' },
  { id: 'seal', name: '用印申请', icon: '🔖', flow: '部门负责人 → 法务', desc: '记录印章类型、用途、份数，形成台账' },
  { id: 'purchase', name: '采购申请', icon: '🛒', flow: '部门负责人 → 采购 → 财务', desc: '与库存 / 资产模块联动' },
  { id: 'asset', name: '资产领用', icon: '💻', flow: '部门负责人 → 行政', desc: '入库 / 领用 / 调拨 / 盘点全流程' },
  { id: 'supply', name: '办公用品领用', icon: '📦', flow: '库存充足自动通过', desc: '审批后自动扣减库存' },
  { id: 'repair', name: '工单报修', icon: '🛠️', flow: 'SLA 自动派单', desc: 'IT / 行政 / 设施，可上传照片' }
];

/* ------------------------------------------------------------ 离线种子 */

const BZ_AP_SEED = [
  {
    id: 'AP901', emp: 'E0113', type: 'leave', typeName: '请假申请', icon: '🌴',
    title: '年假 4 天 · 回老家', amount: 0, days: 4,
    reason: '家里有事需要回去处理，工作已与同事交接。', extra: '年假',
    fields: 'leaveType=年假;from=2026-11-18;to=2026-11-21;days=4;handover=李思远',
    status: 'pending', cur: 0,
    nodes: [
      { role: '部门负责人', emp: 'ME', state: 'pending', at: '', note: '' },
      { role: 'HR', emp: 'HR', state: 'waiting', at: '', note: '' }
    ],
    createdAt: Date.now() - 3600000 * 4, finishedAt: 0
  },
  {
    id: 'AP902', emp: 'E0117', type: 'purchase', typeName: '采购申请', icon: '🛒',
    title: '27 寸 4K 显示器 ×2', amount: 4200, days: 0,
    reason: '现有显示器色差严重影响 UI 走查，申请更换两台。', extra: '显示器',
    fields: 'item=27 寸 4K 显示器;qty=2;amount=4200;expect=2026-11-20',
    status: 'pending', cur: 0,
    nodes: [{ role: '部门负责人', emp: 'ME', state: 'pending', at: '', note: '' }],
    createdAt: Date.now() - 3600000 * 9, finishedAt: 0
  },
  {
    id: 'AP903', emp: 'E0121', type: 'expense', typeName: '费用报销', icon: '🧾',
    title: '杭州出差差旅费报销', amount: 3860, days: 0,
    reason: '11 月 5-7 日赴杭州客户现场支持，含高铁、住宿、市内交通。', extra: '差旅费',
    fields: 'costType=差旅费;amount=3860;occurDate=2026-11-07;subject=研发费用;invoices=6',
    status: 'pending', cur: 0,
    nodes: [
      { role: '部门负责人', emp: 'ME', state: 'pending', at: '', note: '' },
      { role: '财务', emp: 'FIN', state: 'waiting', at: '', note: '' }
    ],
    createdAt: Date.now() - 3600000 * 20, finishedAt: 0
  },
  {
    id: 'AP904', emp: 'ME', type: 'seal', typeName: '用印申请', icon: '🔖',
    title: '技术服务合同用印（公章）', amount: 0, days: 0,
    reason: '与宇树科技签署 G1 联合调试技术服务合同，需盖公章 3 份。', extra: '公章',
    fields: 'sealType=公章;doc=G1 联合调试技术服务合同;count=3;out=不外带',
    status: 'pending', cur: 0,
    nodes: [{ role: '部门负责人', emp: 'LEAD', state: 'pending', at: '', note: '' }],
    createdAt: Date.now() - 3600000 * 6, finishedAt: 0
  },
  {
    id: 'AP905', emp: 'ME', type: 'expense', typeName: '费用报销', icon: '🧾',
    title: '部门团建费用报销', amount: 2680, days: 0,
    reason: '11 月 8 日研发中心团建，共 18 人，含餐费与场地费。', extra: '招待费',
    fields: 'costType=招待费;amount=2680;occurDate=2026-11-08;subject=管理费用;invoices=2',
    status: 'pending', cur: 1,
    nodes: [
      { role: '部门负责人', emp: 'LEAD', state: 'done', at: '11-11 10:20', note: '同意，注意控制预算' },
      { role: '财务', emp: 'FIN', state: 'pending', at: '', note: '' }
    ],
    createdAt: Date.now() - 3600000 * 30, finishedAt: 0
  },
  {
    id: 'AP906', emp: 'ME', type: 'leave', typeName: '请假申请', icon: '🌴',
    title: '调休 2 天', amount: 0, days: 2,
    reason: '上季度加班累计 46 小时，申请调休两天。', extra: '调休',
    fields: 'leaveType=调休;from=2026-11-05;to=2026-11-06;days=2',
    status: 'approved', cur: 1,
    nodes: [{ role: '部门负责人', emp: 'LEAD', state: 'done', at: '11-03 16:00', note: '同意' }],
    createdAt: Date.now() - 3600000 * 100, finishedAt: Date.now() - 3600000 * 90
  },
  {
    id: 'AP907', emp: 'ME', type: 'leave', typeName: '请假申请', icon: '🌴',
    title: '年假 3 天', amount: 0, days: 3,
    reason: '计划出门旅行。', extra: '年假',
    fields: 'leaveType=年假;from=2026-11-12;to=2026-11-14;days=3',
    status: 'rejected', cur: 0,
    nodes: [{ role: '部门负责人', emp: 'LEAD', state: 'rejected', at: '11-01 11:10', note: '本周有版本上线，建议延后' }],
    createdAt: Date.now() - 3600000 * 120, finishedAt: Date.now() - 3600000 * 110
  }
];

const BZ_NOTICE_SEED = [
  {
    id: 'N201', title: '关于 11 月 15 日全楼消防演习的通知', cat: '紧急', scope: '公司级', dept: '',
    top: true, highlight: true, needConfirm: true, status: 'published',
    publishAt: '2026-11-13 09:12', author: '行政人事部', due: '2026-11-15',
    body: '定于 11 月 15 日（周六）10:00 在 A/B 座全楼开展消防疏散演习，预计持续 40 分钟。\n\n1. 听到警报后请从最近的安全出口有序撤离，勿乘坐电梯；\n2. 各部门安全员在 A 座南广场集合点清点人数；\n3. 演习期间门禁自动释放，访客请由接待人陪同撤离；\n4. 如当天有客户接待，请提前告知行政前台调整安排。',
    attachments: [{ name: '消防演习疏散路线图.pdf', type: 'pdf', size: '2.4 MB' }, { name: '部门集合点分布.png', type: 'image', size: '860 KB' }],
    reads: 41, confirms: 35
  },
  {
    id: 'N202', title: '2027 年度员工体检安排（含套餐自选）', cat: '人事', scope: '公司级', dept: '',
    top: true, highlight: false, needConfirm: true, status: 'published',
    publishAt: '2026-11-12 14:30', author: '行政人事部', due: '2026-11-25',
    body: '2027 年度体检将于 12 月 1 日 - 12 月 20 日进行，本次合作机构为美年大健康与瑞慈体检。\n\n· 基础套餐由公司全额承担，家属可享 7 折；\n· 请在 11 月 25 日前在「我的 - 福利」中选择机构与时间；\n· 40 岁以上同事可免费升级至深度套餐（含胃肠镜筛查咨询）；\n· 体检当日凭工牌与预约码到店，无需空腹项目可下午前往。',
    attachments: [{ name: '2027 体检套餐对照表.xlsx', type: 'excel', size: '128 KB' }],
    reads: 33, confirms: 27
  },
  {
    id: 'N203', title: 'B 座 6F 会议室改造期间暂停使用的通知', cat: '制度', scope: '公司级', dept: '',
    top: false, highlight: false, needConfirm: false, status: 'published',
    publishAt: '2026-11-11 10:00', author: '行政人事部', due: '',
    body: 'B 座 6F 洽谈室将于 11 月 18 日起进行隔音改造，预计 5 个工作日，期间暂停预约。',
    attachments: [], reads: 26, confirms: 0
  },
  {
    id: 'N204', title: '食堂 11 月新菜单上线，新增 12 道时令菜', cat: '活动', scope: '公司级', dept: '',
    top: false, highlight: false, needConfirm: false, status: 'published',
    publishAt: '2026-11-10 11:20', author: '行政人事部', due: '',
    body: '11 月起食堂每日菜单改为「按日期轮换」，同一道菜 3 天内不重复。\n\n本月新增：藤椒鸡丝面、菌菇炖鸡汤、黑松露薯角、手打虾滑等 12 道。\n轻食窗口延长至 20:30，加班同事也能吃到。',
    attachments: [], reads: 46, confirms: 0
  },
  {
    id: 'N205', title: '阳光科技第七届运动会报名开启', cat: '活动', scope: '公司级', dept: '',
    top: false, highlight: false, needConfirm: false, status: 'published',
    publishAt: '2026-11-09 09:00', author: '行政人事部', due: '2026-11-20',
    body: '11 月 29 日（周六）在滨江体育公园举行，项目含 4×100 米接力、拔河、趣味闯关、羽毛球、乒乓球。\n\n以部门为单位组队，每人限报 2 项。报名截止 11 月 20 日。\n参与即得 200 积分，获奖队伍另有团队奖金。',
    attachments: [{ name: '运动会报名表.docx', type: 'word', size: '96 KB' }], reads: 29, confirms: 0
  },
  {
    id: 'N206', title: '研发中心 Q4 技术分享会：具身智能落地实践', cat: '活动', scope: '部门级', dept: '研发中心',
    top: false, highlight: false, needConfirm: false, status: 'published',
    publishAt: '2026-11-08 10:05', author: '研发中心', due: '',
    body: '本周五 16:00 在 A 座 5F 松涛厅，由机器人实验室孙阳分享 Unitree G1 在园区导览中的落地经验。\n\n内容：\n1. 从仿真到真机的迁移踩坑；\n2. 视觉语言模型如何做任务拆解；\n3. 现场 G1 演示与自由问答。',
    attachments: [{ name: '分享会提纲.pdf', type: 'pdf', size: '640 KB' }], reads: 44, confirms: 0
  },
  {
    id: 'N207', title: '关于规范办公用品领用流程的通知', cat: '制度', scope: '公司级', dept: '',
    top: false, highlight: false, needConfirm: true, status: 'published',
    publishAt: '2026-11-07 15:40', author: '行政人事部', due: '2026-11-30',
    body: '自 11 月 1 日起，办公用品领用统一走线上流程：\n\n1. 在「实务办理 - 办公用品领用」提交申请，库存充足时自动通过；\n2. 凭审批通过的二维码到 A 座 1F 行政库房领取；\n3. 单次领用超过 500 元需部门负责人审批；\n4. 每月 5 日行政会同步上月各部门领用明细。',
    attachments: [{ name: '办公用品管理办法 V2.pdf', type: 'pdf', size: '1.1 MB' }], reads: 48, confirms: 38
  }
];

const BZ_TICKET_SEED = [
  {
    id: 'TK801', emp: 'ME', kind: 'IT 运维', title: '工位网线口不通',
    desc: 'A 座 12F 东侧工位，网线插上指示灯不亮，换线也一样。',
    urgent: '较急（8 小时）', sla: '8 小时', status: '处理中',
    createdAt: Date.now() - 3600000 * 5,
    logs: [
      { t: bzDT(Date.now() - 3600000 * 5), s: '工单已创建，SLA 8 小时，自动派单' },
      { t: bzDT(Date.now() - 3600000 * 5 + 35 * 60000), s: '工程师已接单，正在路上' }
    ]
  },
  {
    id: 'TK802', emp: 'E0119', kind: '行政设施', title: 'B 座 6F 空调不制冷',
    desc: '整片区域出风是常温，已尝试重启面板。',
    urgent: '紧急（2 小时）', sla: '2 小时', status: '处理中',
    createdAt: Date.now() - 3600000 * 2,
    logs: [{ t: bzDT(Date.now() - 3600000 * 2), s: '工单已创建，SLA 2 小时，自动派单' }]
  },
  {
    id: 'TK803', emp: 'E0107', kind: 'IT 运维', title: 'VPN 账号无法登录',
    desc: '提示密码错误，昨天还能用。',
    urgent: '一般（24 小时）', sla: '24 小时', status: '已完成',
    createdAt: Date.now() - 3600000 * 40,
    logs: [
      { t: bzDT(Date.now() - 3600000 * 40), s: '工单已创建' },
      { t: bzDT(Date.now() - 3600000 * 40 + 80 * 60000), s: '已重置密码，用户确认可登录' }
    ]
  }
];

/* ============================================================ 本地实现 */

const LocalBiz = {
  /** 本地变更存这里（Store.s.bizLocal），可持久化 */
  get db() {
    const s = Store.s;
    if (!s.bizLocal) {
      s.bizLocal = { bookings: [], apActs: {}, reads: {}, confirms: {}, tickets: [], mineRead: {}, forms: [], seq: 900 };
    }
    return s.bizLocal;
  },

  id(prefix) {
    const d = this.db;
    d.seq += 1;
    return prefix + d.seq;
  },

  me() {
    return Net.emp;
  },

  /* ---------------- 资源 ---------------- */

  seededHolder(rid, date, slot) {
    const r = BZ_RES.find(x => x[0] === rid);
    const type = r ? r[2] : 'meeting';
    let rate = { meeting: 46, car: 38, device: 30, desk: 22, parking: 16 }[type] || 30;
    // 按整点成块：同一小时的上下半场是同一个人，排期看起来才连续
    const block = String(slot).slice(0, 2) + ':00';
    if (block.startsWith('10') || block.startsWith('14') || block.startsWith('15')) rate += 12;
    const h = bzHash(rid + '|' + date + '|' + block + '|res');
    if (h % 100 >= rate) return null;
    return BZ_STAFF[h % BZ_STAFF.length].id;
  },

  slotState(rid, date, slot, me) {
    const d = this.db;
    for (const b of d.bookings) {
      if (b.rid !== rid || b.date !== date || b.status === 'cancelled') continue;
      if (b.slots.split(',').indexOf(slot) >= 0) {
        return {
          t: slot, state: b.emp === me ? 'mine' : 'taken',
          by: bzName(b.emp), dept: bzStaff(b.emp).dept, mine: b.emp === me
        };
      }
    }
    const holder = this.seededHolder(rid, date, slot);
    if (holder) {
      return { t: slot, state: 'taken', by: bzName(holder), dept: bzStaff(holder).dept, mine: holder === me };
    }
    return { t: slot, state: 'free' };
  },

  resList(type, date) {
    const d = date || U.today();
    const me = this.me();
    const t = type || 'all';
    const types = BZ_RES_TYPES.map(x => Object.assign({}, x, {
      count: BZ_RES.filter(r => r[2] === x.id).length
    }));
    const items = BZ_RES.filter(r => t === 'all' || r[2] === t).map(r => {
      const slots = BZ_RES_SLOTS.map(s => this.slotState(r[0], d, s, me));
      return {
        id: r[0], name: r[1], type: r[2], floor: r[3], cap: r[4],
        approval: r[5], approvalText: BZ_APPROVAL_TEXT[r[5]],
        gear: r[6], note: r[7], slots: slots,
        freeCount: slots.filter(s => s.state === 'free').length,
        mineCount: slots.filter(s => s.state === 'mine').length
      };
    });
    return { ok: true, date: d, me: me, slots: BZ_RES_SLOTS, types: types, items: items };
  },

  resBook(rid, date, slots, purpose, invitees, series) {
    const me = this.me();
    const d = date || U.today();
    const r = BZ_RES.find(x => x[0] === rid);
    if (!r) return { ok: false, code: 'BAD_PARAM', msg: '资源不存在' };
    const want = slots.split(',').filter(Boolean).sort();
    const conflict = [];
    want.forEach(s => {
      const st = this.slotState(rid, d, s, me);
      if (st.state !== 'free') conflict.push({ t: s, by: st.by, mine: st.mine });
    });
    if (conflict.length) {
      const suggest = [];
      BZ_RES.forEach(alt => {
        if (alt[0] === rid || alt[2] !== r[2]) return;
        const allFree = want.every(s => this.slotState(alt[0], d, s, me).state === 'free');
        if (allFree && suggest.length < 3) {
          suggest.push({ id: alt[0], name: alt[1], floor: alt[3], cap: alt[4], gear: alt[6] });
        }
      });
      return {
        ok: false, code: 'CONFLICT', conflict: conflict, suggest: suggest,
        msg: '该时段已被占用' + (suggest.length ? '，已为你找到可替代的资源' : '')
      };
    }
    const status = (r[5] === 'none' || r[5] === 'after') ? 'confirmed' : 'pending';
    const b = {
      id: this.id('RS'), rid: rid, name: r[1], type: r[2], date: d,
      slots: want.join(','), emp: me, purpose: purpose || '',
      invitees: invitees || '', series: series || '', v: 2,
      status: status, createdAt: Date.now()
    };
    this.db.bookings.push(b);
    Store.save();
    return { ok: true, booking: b, msg: status === 'pending' ? '已提交，等待部门负责人审批' : '预约成功' };
  },

  resCancel(id) {
    const b = this.db.bookings.find(x => x.id === id);
    if (!b) return { ok: false, msg: '预约不存在' };
    b.status = 'cancelled';
    Store.save();
    return { ok: true, msg: '已取消，时段已释放给同事' };
  },

  resMine() {
    const me = this.me();
    const items = this.db.bookings
      .filter(b => b.emp === me && b.status !== 'cancelled')
      .slice().reverse()
      .map(b => {
        const r = BZ_RES.find(x => x[0] === b.rid) || [];
        return {
          id: b.id, rid: b.rid, name: r[1] || b.rid, type: r[2] || '',
          floor: r[3] || '', date: b.date, slots: b.slots,
          range: bzRangeText(b.slots), hours: String(b.slots).split(',').filter(Boolean).length * 0.5,
          invitees: b.invitees || '', series: b.series || '',
          status: b.status, purpose: b.purpose, createdAt: b.createdAt
        };
      });
    return { ok: true, items: items };
  },

  /* ---------------- 审批 ---------------- */

  apTypes() {
    const items = BZ_AP_TYPES.map(t => Object.assign({}, t, {
      custom: false, fields: BZ_FIELDS[t.id] || []
    }));
    this.db.forms.forEach(f => {
      items.push({
        id: f.id, name: f.name, icon: f.icon, flow: f.flow,
        desc: '行政自定义表单', custom: true, fields: f.fields
      });
    });
    return { ok: true, items: items };
  },

  apList(scope) {
    const me = this.me();
    const sc = scope || 'mine';
    const all = this.allSeed().map(a => this.resolveAp(a));
    const items = all.filter(a => {
      if (sc === 'mine') return a.emp === me;
      if (sc === 'todo') return a.myTurn;
      return true;
    }).sort((a, b) => b.createdAt - a.createdAt);
    return { ok: true, scope: sc, items: items, count: items.length };
  },

  /** 内置种子 + 本机新建的单子 */
  allSeed() {
    return BZ_AP_SEED.concat(this.db.apExtra || []);
  },

  /** 把种子里的 ME/LEAD/FIN/HR 占位符换成真实工号 */
  resolveAp(a) {
    const acts = this.db.apActs[a.id] || {};
    const nodes = a.nodes.map(n => {
      let emp = n.emp;
      if (emp === 'ME') emp = this.me();
      else if (emp === 'LEAD') emp = bzLead(bzStaff(a.emp === 'ME' ? this.me() : a.emp).dept, a.emp === 'ME' ? this.me() : a.emp);
      else if (emp === 'FIN') emp = bzRoleLead('财务', '', '');
      else if (emp === 'HR') emp = bzRoleLead('HR', '', '');
      const act = acts[n.role];
      return {
        role: n.role, emp: emp, name: bzName(emp),
        state: act ? act.state : n.state,
        at: act ? act.at : n.at,
        note: act ? act.note : n.note
      };
    });
    let status = a.status;
    let cur = a.cur;
    if (acts.__status) {
      status = acts.__status;
      cur = acts.__cur !== undefined ? acts.__cur : cur;
    }
    // 转交：把节点换成接手人
    if (acts.__transfer) {
      nodes.forEach(n => {
        const tr = acts.__transfer[n.role];
        if (tr) { n.emp = tr.emp; n.name = tr.name; }
      });
    }
    // 加签：在指定节点后插入一个节点（跳过已加过的）
    if (acts.__addsign && acts.__addsign.length) {
      acts.__addsign.forEach(x => {
        if (x.after > nodes.length) return;
        const exists = nodes.some(n => n.role === '加签' && n.emp === x.emp && n.after === x.after);
        if (exists) return;
        const nn = { role: '加签', emp: x.emp, name: x.name, state: 'waiting', at: '', note: '', after: x.after };
        nodes.splice(x.after + 1, 0, nn);
        if (x.after < cur) cur += 1;
      });
    }
    const myTurn = status === 'pending' && cur < nodes.length && nodes[cur].emp === this.me();
    const steps = nodes.map((n, i) => Object.assign({}, n, {
      state: (n.state === 'waiting' && i === cur && status === 'pending') ? 'current' : n.state
    }));
    return {
      id: a.id, emp: a.emp === 'ME' ? this.me() : a.emp,
      name: bzName(a.emp === 'ME' ? this.me() : a.emp),
      dept: bzStaff(a.emp === 'ME' ? this.me() : a.emp).dept,
      avatar: '', type: a.type, typeName: a.typeName, icon: a.icon,
      title: a.title, amount: a.amount, days: a.days, reason: a.reason,
      extra: a.extra, fields: a.fields,
      status: status, steps: steps, createdAt: a.createdAt, finishedAt: a.finishedAt,
      myTurn: myTurn, mine: (a.emp === 'ME' ? this.me() : a.emp) === this.me()
    };
  },

  apAct(id, action, note, to) {
    const a = this.allSeed().find(x => x.id === id);
    if (!a) return { ok: false, msg: '审批单不存在' };
    const cur = this.resolveAp(a);
    const acts = this.db.apActs[id] || (this.db.apActs[id] = {});
    const ts = bzDT(Date.now());
    const act = action || 'approve';

    // 催办：不改流程，只发提醒
    if (act === 'urge') {
      const cc = cur.steps.find(s => s.state === 'current') || cur.steps[0] || {};
      return { ok: true, msg: `已催办，${cc.name || '审批人'} 会收到提醒，超时还会自动升级` };
    }
    // 撤回：仅申请人
    if (act === 'withdraw') {
      if (!cur.mine) return { ok: false, msg: '只有申请人可以撤回' };
      if (cur.status !== 'pending') return { ok: false, msg: '流程已结束，撤不回来了' };
      acts.__status = 'withdrawn';
      Store.save();
      return { ok: true, status: 'withdrawn', msg: '已撤回，单据保留，可改完重新提交' };
    }
    if (cur.status !== 'pending') return { ok: false, msg: '这张单子已经处理完了' };
    const idx = cur.steps.findIndex(s => s.state === 'current' || s.state === 'pending');
    const slot = cur.steps[idx < 0 ? 0 : idx];

    // 转交 / 加签：当前处理人
    if (act === 'transfer' || act === 'addsign') {
      if (!to) return { ok: false, msg: '请选择同事' };
      const nm = bzName(to);
      if (act === 'transfer') {
        acts[slot.role] = { state: 'pending', at: '', note: '', emp: to, name: nm };
        // resolveAp 里节点 emp 来自种子，转交结果写进 __transfer
        (acts.__transfer = acts.__transfer || {})[slot.role] = { emp: to, name: nm };
        Store.save();
        return { ok: true, msg: '已转交给 ' + nm };
      }
      acts.__addsign = acts.__addsign || [];
      acts.__addsign.push({ after: idx, role: '加签', emp: to, name: nm, state: 'waiting', at: '', note: '' });
      Store.save();
      return { ok: true, msg: '已加签 ' + nm + '，TA 通过后继续' };
    }

    if (act === 'reject') {
      acts[slot.role] = { state: 'rejected', at: ts, note: note || '' };
      acts.__status = 'rejected';
      Store.save();
      return { ok: true, status: 'rejected', msg: '已驳回，申请人会收到通知' };
    }
    acts[slot.role] = { state: 'done', at: ts, note: note || '' };
    const next = (idx < 0 ? 0 : idx) + 1;
    if (next < cur.steps.length) {
      acts.__cur = next;
      Store.save();
      return { ok: true, status: 'pending', msg: '已通过，流转到 ' + cur.steps[next].role + ' ' + cur.steps[next].name };
    }
    acts.__status = 'approved';
    Store.save();
    return { ok: true, status: 'approved', msg: '已通过，流程结束' };
  },

  apSubmit(type, payload) {
    const me = this.me();
    const def = this.apTypes().items.find(t => t.id === type) || {};
    const dept = bzStaff(me).dept;
    const amt = parseInt(payload.amount || 0, 10) || 0;
    const days = parseInt(payload.days || 0, 10) || 0;
    const nodes = [];
    if (type === 'leave') {
      nodes.push({ role: '部门负责人', emp: bzLead(dept, me), state: 'pending', at: '', note: '' });
      if (days > 3) nodes.push({ role: 'HR', emp: bzRoleLead('HR', dept, me), state: 'waiting', at: '', note: '' });
    } else if (type === 'expense') {
      nodes.push({ role: '部门负责人', emp: bzLead(dept, me), state: 'pending', at: '', note: '' });
      if (amt > 5000) nodes.push({ role: '财务', emp: bzRoleLead('财务', dept, me), state: 'waiting', at: '', note: '' });
    } else if (type === 'seal') {
      nodes.push({ role: '部门负责人', emp: bzLead(dept, me), state: 'pending', at: '', note: '' });
      nodes.push({ role: '法务', emp: bzRoleLead('法务', dept, me), state: 'waiting', at: '', note: '' });
    } else if (type === 'purchase') {
      nodes.push({ role: '部门负责人', emp: bzLead(dept, me), state: 'pending', at: '', note: '' });
      nodes.push({ role: '采购', emp: bzRoleLead('采购', dept, me), state: 'waiting', at: '', note: '' });
      if (amt > 20000) nodes.push({ role: '财务', emp: bzRoleLead('财务', dept, me), state: 'waiting', at: '', note: '' });
    } else if (type === 'asset') {
      nodes.push({ role: '部门负责人', emp: bzLead(dept, me), state: 'pending', at: '', note: '' });
      nodes.push({ role: '行政', emp: bzRoleLead('行政', dept, me), state: 'waiting', at: '', note: '' });
    } else if (type === 'repair') {
      return this.ticketCreate(payload.title, payload.reason, payload.urgent);
    }
    const id = this.id('AP');
    const auto = nodes.length === 0;
    const d = this.db;
    if (!d.apExtra) d.apExtra = [];
    d.apExtra.unshift({
      id: id, emp: 'ME', type: type, typeName: def.name || type, icon: def.icon || '📋',
      title: payload.title || def.name || '申请', amount: amt, days: days,
      reason: payload.reason || '', extra: payload.extra || '', fields: payload.fields || '',
      status: auto ? 'approved' : 'pending', cur: 0,
      nodes: nodes.length ? nodes : [],
      createdAt: Date.now(), finishedAt: auto ? Date.now() : 0
    });
    Store.save();
    return {
      ok: true, id: id, status: auto ? 'approved' : 'pending',
      msg: auto ? '已自动通过（库存充足，无需审批）'
        : '已提交，等待 ' + nodes[0].role + ' ' + bzName(nodes[0].emp) + ' 审批'
    };
  },

  /* ---------------- 待办 ---------------- */

  todo() {
    const me = this.me();
    const groups = [];
    let total = 0;
    const ap = this.apList('todo').items.map(a => ({
      id: a.id, title: a.title,
      sub: a.name + ' · ' + a.typeName, icon: a.icon,
      to: '/approval/detail?id=' + a.id, tone: 'orange'
    }));
    if (ap.length) {
      groups.push({ name: '待我审批', icon: '✅', items: ap });
      total += ap.length;
    }
    const nc = [];
    this.noticeList('all').items.forEach(n => {
      if (n.needConfirm && !n.confirmed) {
        nc.push({
          id: n.id, title: n.title, sub: n.cat + ' · ' + n.author + ' · 需确认已读',
          icon: '📢', to: '/notice/' + n.id, tone: 'blue'
        });
      }
    });
    if (nc.length) {
      groups.push({ name: '公告待确认', icon: '📢', items: nc });
      total += nc.length;
    }
    const mine = this.apList('mine').items.filter(a => a.status === 'pending').map(a => {
      const cur = a.steps[a.steps.findIndex(s => s.state === 'current')] || a.steps[0] || {};
      return {
        id: a.id, title: a.title, sub: '等待 ' + (cur.role || '') + ' ' + (cur.name || '') + ' 审批',
        icon: a.icon, to: '/approval/detail?id=' + a.id, tone: 'gray'
      };
    });
    if (mine.length) {
      groups.push({ name: '我发起的（进行中）', icon: '📄', items: mine });
      total += mine.length;
    }
    const tk = this.ticketList('mine').items.filter(t => t.status !== '已完成').map(t => ({
      id: t.id, title: t.title, sub: t.status + ' · ' + t.assigneeName + ' · SLA ' + t.sla,
      icon: '🛠️', to: '/ticket', tone: 'green'
    }));
    if (tk.length) {
      groups.push({ name: '工单进行中', icon: '🛠️', items: tk });
      total += tk.length;
    }
    const rs = this.resMine().items.filter(b => b.date === U.today()).map(b => ({
      id: b.id, title: b.name + ' · ' + b.slots,
      sub: '今天 · ' + (b.status === 'pending' ? '待审批' : '已确认'),
      icon: '📅', to: '/book', tone: 'purple'
    }));
    if (rs.length) {
      groups.push({ name: '今日预约', icon: '📅', items: rs });
      total += rs.length;
    }
    return { ok: true, total: total, groups: groups };
  },

  /* ---------------- 公告 ---------------- */

  noticeList(scope) {
    const me = this.me();
    const myDept = bzStaff(me).dept;
    let unread = 0;
    const items = BZ_NOTICE_SEED.filter(n => {
      if (n.status !== 'published') return false;
      if (n.scope === '部门级' && n.dept && n.dept !== myDept) return false;
      return true;
    }).map(n => {
      const read = !!this.db.reads[n.id];
      const confirmed = !!this.db.confirms[n.id];
      if (!read) unread++;
      return {
        id: n.id, title: n.title, cat: n.cat, scope: n.scope, dept: n.dept,
        top: n.top, highlight: n.highlight, status: n.status,
        publishAt: n.publishAt, author: n.author, needConfirm: n.needConfirm,
        read: read, confirmed: confirmed, attachments: n.attachments,
        readCount: (n.reads || 0) + (read ? 1 : 0),
        confirmCount: (n.confirms || 0) + (confirmed ? 1 : 0),
        total: BZ_STAFF.length, due: n.due,
        summary: (n.body || '').replace(/\n/g, ' ').slice(0, 46) + '…'
      };
    }).sort((a, b) => (b.top - a.top) || b.publishAt.localeCompare(a.publishAt));
    return { ok: true, items: items, unread: unread };
  },

  noticeGet(id) {
    const n = BZ_NOTICE_SEED.find(x => x.id === id);
    if (!n) return { ok: false, msg: '公告不存在' };
    this.db.reads[id] = true;
    Store.save();
    return {
      ok: true,
      item: {
        id: n.id, title: n.title, cat: n.cat, scope: n.scope, dept: n.dept,
        body: n.body, top: n.top, highlight: n.highlight, needConfirm: n.needConfirm,
        due: n.due, publishAt: n.publishAt, author: n.author, attachments: n.attachments,
        read: true, confirmed: !!this.db.confirms[id],
        readCount: (n.reads || 0) + 1, confirmCount: (n.confirms || 0) + (this.db.confirms[id] ? 1 : 0),
        total: BZ_STAFF.length,
        unreadNames: BZ_STAFF.filter(x => x.id !== Net.emp).slice(0, 8).map(x => x.name),
        confirmNames: BZ_STAFF.slice(0, 8).map(x => x.name)
      }
    };
  },

  noticeConfirm(id) {
    const n = BZ_NOTICE_SEED.find(x => x.id === id);
    this.db.reads[id] = true;
    this.db.confirms[id] = true;
    Store.save();
    return {
      ok: true, msg: '已确认，记录已留痕',
      confirmCount: ((n && n.confirms) || 0) + 1, total: BZ_STAFF.length
    };
  },

  noticePublish(p) {
    const id = this.id('N');
    BZ_NOTICE_SEED.unshift({
      id: id, title: p.title, cat: p.cat || '通知', scope: p.scope || '公司级',
      dept: p.dept || '', top: p.top, highlight: p.top, needConfirm: p.needConfirm,
      status: p.draft ? 'draft' : (p.publishAt ? 'scheduled' : 'published'),
      publishAt: p.publishAt || bzDT(Date.now()), author: bzStaff(this.me()).dept,
      due: '', body: p.body, attachments: [], reads: 0, confirms: 0
    });
    Store.save();
    return { ok: true, id: id, msg: p.draft ? '已存为草稿' : (p.publishAt ? '已排期，到点自动上线' : '已发布，全公司可见') };
  },

  noticeToTodo(id) {
    const n = BZ_NOTICE_SEED.find(x => x.id === id);
    this.db.tickets.push({
      id: this.id('TD'), emp: this.me(), kind: '公告待办',
      title: '待处理：' + (n ? n.title : ''),
      desc: '由公告转来的待办，截止 ' + (n ? n.due : ''),
      urgent: '一般（24 小时）', sla: '—', assigneeName: bzName(this.me()),
      status: '待处理', createdAt: Date.now(),
      logs: [{ t: bzDT(Date.now()), s: '由公告转入个人日程' }]
    });
    Store.save();
    return { ok: true, msg: '已转为待办，并写入个人日程' };
  },

  /* ---------------- 工单 ---------------- */

  ticketList(scope) {
    const me = this.me();
    const sc = scope || 'mine';
    const items = BZ_TICKET_SEED.concat(this.db.tickets)
      .filter(t => sc === 'all' || (t.emp === 'ME' ? me : t.emp) === me)
      .map(t => Object.assign({}, t, {
        emp: t.emp === 'ME' ? me : t.emp,
        name: bzName(t.emp === 'ME' ? me : t.emp),
        assigneeName: t.assigneeName || bzName(bzLead(bzStaff(t.emp === 'ME' ? me : t.emp).dept, ''))
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
    return { ok: true, items: items };
  },

  ticketCreate(title, desc, urgent) {
    const me = this.me();
    const sla = urgent && urgent.indexOf('紧急') >= 0 && urgent.indexOf('较') < 0 ? '2 小时'
      : urgent && urgent.indexOf('较急') >= 0 ? '8 小时' : '24 小时';
    const assignee = bzLead('研发中心', me);
    this.db.tickets.push({
      id: this.id('TK'), emp: me, kind: 'IT 运维',
      title: title || '报修工单', desc: desc || '',
      urgent: urgent || '一般（24 小时）', sla: sla,
      assigneeName: bzName(assignee), status: '处理中', createdAt: Date.now(),
      logs: [{ t: bzDT(Date.now()), s: '工单已创建，SLA ' + sla + '，自动派单给 ' + bzName(assignee) }]
    });
    Store.save();
    return { ok: true, msg: '工单已生成，SLA ' + sla + '，已派给 ' + bzName(assignee) };
  },

  ticketAct(id, action) {
    const t = BZ_TICKET_SEED.concat(this.db.tickets).find(x => x.id === id);
    if (!t) return { ok: false, msg: '工单不存在' };
    t.logs = t.logs || [];
    // 催办只是发提醒：不能顺手把状态改成"处理中"，那是接单，不是催单
    if (action === 'urge') {
      t.logs.push({ t: bzDT(Date.now()), s: '已催办，工程师会收到提醒' });
      Store.save();
      return { ok: true, status: t.status, msg: '已催办，工程师会收到提醒' };
    }
    t.status = action === 'done' ? '已完成' : '处理中';
    t.logs.push({ t: bzDT(Date.now()), s: action === 'done' ? '已处理完成，请评价' : '工程师已接单，正在路上' });
    Store.save();
    return { ok: true, status: t.status, msg: '已更新' };
  },

  /* ---------------- 看板 ---------------- */

  dashboard() {
    const resRows = BZ_RES_TYPES.map(ty => {
      let used = 0, total = 0;
      BZ_RES.filter(r => r[2] === ty.id).forEach(r => {
        BZ_RES_SLOTS.forEach(s => {
          total++;
          if (this.slotState(r[0], U.today(), s, this.me()).state !== 'free') used++;
        });
      });
      return { name: ty.name, used: used, total: total, rate: total ? Math.round(used * 100 / total) : 0 };
    });
    const resUsed = resRows.reduce((a, b) => a + b.used, 0);
    const resTotal = resRows.reduce((a, b) => a + b.total, 0);

    const aps = this.apList('all').items;
    const done = aps.filter(a => a.status !== 'pending');
    const pending = aps.filter(a => a.status === 'pending');
    const avgH = done.length
      ? Math.max(1, Math.round(done.reduce((s, a) => s + Math.max(0, (a.finishedAt - a.createdAt) / 3600000), 0) / done.length))
      : 0;
    const byType = {};
    aps.forEach(a => { byType[a.typeName] = (byType[a.typeName] || 0) + 1; });

    const tks = this.ticketList('all').items;
    const tkDone = tks.filter(t => t.status === '已完成').length;

    const nts = this.noticeList('all').items;
    let readAll = 0, totalAll = 0, needConfirm = 0, confirmed = 0;
    nts.forEach(n => {
      readAll += n.readCount;
      totalAll += n.total;
      if (n.needConfirm) { needConfirm++; confirmed += n.confirmCount; }
    });

    return {
      ok: true,
      cards: [
        { k: '预约利用率', v: (resTotal ? Math.round(resUsed * 100 / resTotal) : 0) + '%', d: '今日 ' + resUsed + ' / ' + resTotal + ' 个时段', tone: 'blue', icon: '📅' },
        { k: '审批平均时效', v: avgH + 'h', d: '待处理 ' + pending.length + ' 单 · 已完成 ' + done.length + ' 单', tone: 'orange', icon: '⏱️' },
        { k: '工单完成率', v: (tks.length ? Math.round(tkDone * 100 / tks.length) : 0) + '%', d: '已完成 ' + tkDone + ' / ' + tks.length + ' 张', tone: 'green', icon: '🛠️' },
        { k: '公告触达率', v: (totalAll ? Math.round(readAll * 100 / totalAll) : 0) + '%', d: '需确认 ' + needConfirm + ' 条 · 已确认 ' + confirmed + ' 人次', tone: 'purple', icon: '📢' }
      ],
      res: resRows,
      approvals: Object.keys(byType).map(k => ({ name: k, count: byType[k] })),
      tickets: { all: tks.length, done: tkDone },
      notices: nts.slice(0, 7).map(n => ({ name: n.title.slice(0, 12), rate: n.total ? Math.round(n.readCount * 100 / n.total) : 0 })),
      generatedAt: bzDT(Date.now())
    };
  },

  /* ---------------- 组织架构 ---------------- */

  org() {
    const me = this.me();
    const map = {};
    BZ_STAFF.forEach(s => {
      (map[s.dept] = map[s.dept] || []).push({
        id: s.id, name: s.name, seat: s.seat, title: bzTitle(s.id),
        avatar: '', me: s.id === me, lead: s.id === bzLead(s.dept, null)
      });
    });
    const depts = Object.keys(map).map(d => ({
      name: d, count: map[d].length,
      lead: bzName(bzLead(d, null)),
      members: map[d]
    }));
    return { ok: true, depts: depts, total: BZ_STAFF.length, online: 34 };
  },

  /* ---------------- 低代码表单 ---------------- */

  formCreate(name, icon, flow, fields) {
    const id = this.id('FM');
    this.db.forms.push({ id: id, name: name, icon: icon || '📋', flow: flow || '部门负责人', fields: fields });
    Store.save();
    return { ok: true, id: id, msg: '表单已创建，员工端立即可用' };
  }
};

/* ============================================================ 对外适配层 */

const Biz = {
  /** 有没有真后端（file:// 打开 APK 时没有） */
  get online() {
    return !!CFG.api;
  },

  async res(type, date) {
    if (this.online) {
      const o = await Net.get('/res/list', { type: type || 'all', date: date || U.today() });
      if (o && o.ok) return o;
    }
    return LocalBiz.resList(type, date);
  },

  async resBook(rid, date, slots, purpose, invitees, series) {
    if (this.online) {
      const o = await Net.post('/res/book', {
        rid: rid, date: date, slots: slots, purpose: purpose || '',
        invitees: invitees || '', series: series || ''
      });
      if (o) return o;
    }
    return LocalBiz.resBook(rid, date, slots, purpose, invitees, series);
  },

  async resCancel(id) {
    if (this.online) {
      const o = await Net.post('/res/cancel', { id: id });
      if (o) return o;
    }
    return LocalBiz.resCancel(id);
  },

  async resMine() {
    if (this.online) {
      const o = await Net.get('/res/mine');
      if (o && o.ok) return o;
    }
    return LocalBiz.resMine();
  },

  async apTypes() {
    if (this.online) {
      const o = await Net.get('/approval/types');
      if (o && o.ok) return o;
    }
    return LocalBiz.apTypes();
  },

  async apList(scope) {
    if (this.online) {
      const o = await Net.get('/approval/list', { scope: scope });
      if (o && o.ok) return o;
    }
    return LocalBiz.apList(scope);
  },

  async apAct(id, action, note, to) {
    if (this.online) {
      const o = await Net.post('/approval/act', { id: id, action: action, note: note || '', to: to || '' });
      if (o) return o;
    }
    return LocalBiz.apAct(id, action, note, to);
  },

  async apSubmit(type, payload) {
    const q = Object.assign({ type: type }, payload);
    if (this.online) {
      const o = await Net.post('/approval/submit', q);
      if (o) return o;
    }
    return LocalBiz.apSubmit(type, payload);
  },

  async todo() {
    if (this.online) {
      const o = await Net.get('/todo');
      if (o && o.ok) return o;
    }
    return LocalBiz.todo();
  },

  async ticketList(scope) {
    if (this.online) {
      const o = await Net.get('/ticket/list', { scope: scope });
      if (o && o.ok) return o;
    }
    return LocalBiz.ticketList(scope);
  },

  async ticketCreate(q) {
    if (this.online) {
      const o = await Net.post('/ticket/create', q);
      if (o) return o;
    }
    return LocalBiz.ticketCreate(q.title, q.desc, q.urgent);
  },

  async ticketAct(id, action) {
    if (this.online) {
      const o = await Net.post('/ticket/act', { id: id, action: action });
      if (o) return o;
    }
    return LocalBiz.ticketAct(id, action);
  },

  async noticeList(scope) {
    if (this.online) {
      const o = await Net.get('/notice/list', { scope: scope || 'all' });
      if (o && o.ok) return o;
    }
    return LocalBiz.noticeList(scope);
  },

  async noticeGet(id) {
    if (this.online) {
      const o = await Net.get('/notice/get', { id: id });
      if (o && o.ok) return o;
    }
    return LocalBiz.noticeGet(id);
  },

  async noticeConfirm(id) {
    if (this.online) {
      const o = await Net.post('/notice/confirm', { id: id });
      if (o) return o;
    }
    return LocalBiz.noticeConfirm(id);
  },

  async noticePublish(p) {
    if (this.online) {
      const o = await Net.post('/notice/publish', p);
      if (o) return o;
    }
    return LocalBiz.noticePublish(p);
  },

  async noticeToTodo(id) {
    if (this.online) {
      const o = await Net.post('/notice/todo', { id: id });
      if (o) return o;
    }
    return LocalBiz.noticeToTodo(id);
  },

  async dashboard() {
    if (this.online) {
      const o = await Net.get('/dashboard');
      if (o && o.ok) return o;
    }
    return LocalBiz.dashboard();
  },

  async org() {
    if (this.online) {
      const o = await Net.get('/org');
      if (o && o.ok) return o;
    }
    return LocalBiz.org();
  },

  async formCreate(name, icon, flow, fields) {
    if (this.online) {
      const o = await Net.post('/forms/create', {
        name: name, icon: icon, flow: flow, fields: JSON.stringify(fields)
      });
      if (o) return o;
    }
    return LocalBiz.formCreate(name, icon, flow, fields);
  },

  async avatarAudits() {
    if (this.online) {
      const o = await Net.get('/avatar/audits');
      if (o && o.ok) return o;
    }
    return { ok: true, list: [] };
  },

  async avatarAuditReview(id, decision) {
    if (this.online) {
      const o = await Net.post('/avatar/audit/review', { id: id, decision: decision });
      if (o) return o;
    }
    return { ok: false, msg: '离线模式不可用' };
  }
};

window.Biz = Biz;
window.LocalBiz = LocalBiz;
window.BZ_STAFF = BZ_STAFF;
