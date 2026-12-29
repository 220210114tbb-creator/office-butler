/* =========================================================================
   办公小管家 · 静态数据与初始状态
   —— 企业：阳光科技（Yango Tech）· 园区：阳光大厦 A/B 座
   ========================================================================= */

const CFG = {
  appName: '办公小管家',
  company: '阳光科技',
  companyEn: 'YANGO TECH',
  building: '阳光大厦',
  employees: 1284,          // 全公司在册员工数
  version: '2.9.2',
  /* 演示账号工号（正式环境由 SSO 登录态决定，见 SocialStore 注释） */
  emp: 'E0128',
  /* 奖品库自动同步地址（留空则使用内置库；填入企业 CDN 上的 prizes.json 即可自动更新） */
  prizesUrl: '',
  api: (location.protocol === 'http:' || location.protocol === 'https:') ? '/api' : null
};

/* ------------------------------------------------------------ 食堂菜单 */
const DISHES = [
  { id: 'd1', win: '自选餐', name: '黑椒牛柳饭', desc: '现炒牛柳 + 时蔬 + 米饭', price: 22, old: 26, kcal: 680, icon: '🍱', tag: '人气 No.1' },
  { id: 'd2', win: '自选餐', name: '香菇滑鸡饭', desc: '土鸡腿肉 + 香菇 + 青菜', price: 18, old: 0, kcal: 620, icon: '🍗', tag: '' },
  { id: 'd3', win: '自选餐', name: '番茄炒蛋盖饭', desc: '经典家常，酸甜下饭', price: 14, old: 0, kcal: 540, icon: '🍅', tag: '轻负担' },
  { id: 'd4', win: '面档', name: '红烧牛肉面', desc: '手工拉面 + 大块牛腩', price: 20, old: 24, kcal: 720, icon: '🍜', tag: '' },
  { id: 'd5', win: '面档', name: '酸辣粉', desc: '红薯粉 + 花生碎 + 香菜', price: 13, old: 0, kcal: 480, icon: '🍲', tag: '' },
  { id: 'd6', win: '面档', name: '三鲜馄饨', desc: '鲜虾猪肉馅，汤头清甜', price: 16, old: 0, kcal: 420, icon: '🥟', tag: '' },
  { id: 'd7', win: '轻食', name: '鸡胸藜麦沙拉', desc: '低脂高蛋白，健身党首选', price: 24, old: 0, kcal: 320, icon: '🥗', tag: '健身推荐' },
  { id: 'd8', win: '轻食', name: '牛油果三明治', desc: '全麦吐司 + 牛油果 + 蛋', price: 19, old: 0, kcal: 380, icon: '🥪', tag: '' },
  { id: 'd9', win: '咖啡', name: '生椰拿铁', desc: '现磨浓缩 + 厚椰乳', price: 15, old: 18, kcal: 210, icon: '🥤', tag: '下午必备' },
  { id: 'd10', win: '咖啡', name: '美式咖啡', desc: '深烘豆，微苦回甘', price: 10, old: 0, kcal: 5, icon: '☕', tag: '' },
  { id: 'd11', win: '咖啡', name: '桂花乌龙', desc: '冷萃茶底 + 桂花蜜', price: 12, old: 0, kcal: 90, icon: '🧋', tag: '' },
  { id: 'd12', win: '夜宵', name: '关东煮套餐', desc: '8 串 + 高汤，加班救星', price: 17, old: 0, kcal: 300, icon: '🍢', tag: '20:00 后供应' }
];

/* ------------------------------------------------------------ 健身团课 */
const COURSES = [
  { id: 'c1', name: '燃脂搏击', coach: 'Leo', time: '12:15', dur: 45, room: 'A 座 3F 团操房', cap: 20, taken: 17, level: '中高强度', icon: '🥊' },
  { id: 'c2', name: '普拉提塑形', coach: 'Mia', time: '12:30', dur: 50, room: 'A 座 3F 瑜伽室', cap: 16, taken: 9, level: '低强度', icon: '🧘' },
  { id: 'c3', name: '动感单车', coach: '阿凯', time: '18:30', dur: 40, room: 'B 座 2F 单车房', cap: 24, taken: 24, level: '高强度', icon: '🚴' },
  { id: 'c4', name: '肩颈放松', coach: 'Coco', time: '19:00', dur: 30, room: 'A 座 3F 拉伸区', cap: 18, taken: 6, level: '低强度', icon: '🤸' },
  { id: 'c5', name: '核心训练', coach: '大熊', time: '20:00', dur: 45, room: 'B 座 2F 器械区', cap: 15, taken: 11, level: '中强度', icon: '💪' }
];

/* ------------------------------------------------------------ 理疗项目 */
/* 图都是随包分发的实拍图（web/img/spa），离线也能看 */
const MASSAGE_ITEMS = [
  { id: 'm1', name: '肩颈深度舒缓', dur: 30, price: 88, desc: '斜方肌 + 颈后肌群松解，久坐党首选', icon: '💆', img: 'img/spa/jj.jpg', focus: '肩颈 / 斜方肌', tags: ['久坐必做', '可走医保'] },
  { id: 'm2', name: '全身经络推拿', dur: 60, price: 168, desc: '从肩背到小腿，按经络走向整体疏通', icon: '🙌', img: 'img/spa/oil.jpg', focus: '全身 / 经络', tags: ['深度放松'] },
  { id: 'm3', name: '足底反射理疗', dur: 40, price: 108, desc: '中药泡脚 + 足底反射区按压', icon: '🦶', img: 'img/spa/zd.jpg', focus: '足底 / 小腿', tags: ['解乏', '助眠'] },
  { id: 'm4', name: '腰背温灸调理', dur: 45, price: 138, desc: '艾灸温敷腰背，适合手脚冰凉、久坐腰酸', icon: '🔥', img: 'img/spa/yb.jpg', focus: '腰背 / 督脉', tags: ['温灸', '女生友好'] },
  { id: 'm5', name: '拔罐祛湿', dur: 30, price: 78, desc: '走罐 + 留罐，肩背发紧、湿气重时来一次', icon: '🫙', img: 'img/spa/m5.jpg', focus: '肩背 / 祛湿', tags: ['罐印 3-5 天', '当天别洗澡'] },
  { id: 'm6', name: '刮痧排毒', dur: 30, price: 88, desc: '牛角板刮拭膀胱经，出痧快、第二天更轻', icon: '🪮', img: 'img/spa/m6.jpg', focus: '背部 / 膀胱经', tags: ['出痧明显'] },
  { id: 'm7', name: '热石经络 SPA', dur: 75, price: 228, desc: '45℃ 玄武岩沿经络推按，冬天最舒服', icon: '🪨', img: 'img/spa/m7.jpg', focus: '全身 / 经络', tags: ['冬季限定', '含精油'] },
  { id: 'm8', name: '头疗助眠', dur: 40, price: 118, desc: '头皮经络 + 耳周放松，加班后睡得更沉', icon: '🧠', img: 'img/spa/m8.jpg', focus: '头颈 / 助眠', tags: ['助眠', '含洗头'] },
  { id: 'm9', name: '泰式古法拉伸', dur: 60, price: 188, desc: '被动拉伸 + 按压，久坐僵硬的腰胯最需要', icon: '🤸', img: 'img/spa/m9.jpg', focus: '全身 / 拉伸', tags: ['强度偏高'] },
  { id: 'm10', name: '运动损伤修复', dur: 50, price: 198, desc: '深层筋膜 + 扳机点处理，健身跑步后的酸痛', icon: '🏃', img: 'img/spa/m10.jpg', focus: '筋膜 / 运动损伤', tags: ['健身党', '需说明伤处'] },
  { id: 'm11', name: '淋巴排毒疏通', dur: 60, price: 178, desc: '沿淋巴走向轻推，久坐水肿、腿部发沉', icon: '💧', img: 'img/spa/m11.jpg', focus: '淋巴 / 四肢', tags: ['力度轻', '水肿友好'] },
  { id: 'm12', name: '眼部舒缓护理', dur: 25, price: 68, desc: '眼周穴位 + 热敷，盯屏幕一天后的救星', icon: '👁️', img: 'img/spa/m12.jpg', focus: '眼周 / 头面', tags: ['午休可做'] },
  { id: 'm13', name: '耳穴调理', dur: 30, price: 88, desc: '耳穴压豆 + 按揉，失眠、肩颈紧都能调', icon: '👂', img: 'img/spa/m13.jpg', focus: '耳穴 / 全身调理', tags: ['耳穴压豆'] },
  { id: 'm14', name: '芳香精油 SPA', dur: 90, price: 258, desc: '全身精油手法，含肩颈加强，最适合彻底放空', icon: '🌿', img: 'img/spa/m14.jpg', focus: '全身 / 精油', tags: ['90 分钟', '含淋浴'] }
];

/* 理疗房间：一个时段一间，先到先得（3F 健康中心整层 9 个区域） */
const MASSAGE_ROOMS = [
  { id: 'mr1', name: '静心单人理疗室', cap: 1, floor: 'A 座 3F · 301', img: 'img/spa/room1.jpg', tag: '独立卫浴', gear: '独立卫浴 · 香薰 · 地暖 · 白噪音' },
  { id: 'mr2', name: '双人理疗室', cap: 2, floor: 'A 座 3F · 302', img: 'img/spa/room2.jpg', tag: '双床同行', gear: '闺蜜/同事同行 · 双床 · 隔断帘' },
  { id: 'mr3', name: '足疗区 4 号位', cap: 1, floor: 'A 座 3F · 305', img: 'img/spa/room3.jpg', tag: '可投屏', gear: '电动足疗椅 · 药浴桶 · 投影' },
  { id: 'mr4', name: '足疗三人包间', cap: 3, floor: 'A 座 3F · 306', img: 'img/spa/room4.jpg', tag: '三人同行', gear: '电动足疗椅 ×3 · 药浴桶 · 可投屏' },
  { id: 'mr5', name: '艾灸温灸房', cap: 2, floor: 'A 座 3F · 307', img: 'img/spa/room5.jpg', tag: '无烟艾灸', gear: '无烟艾灸仪 · 排风 · 温敷床' },
  { id: 'mr6', name: '芳疗双人套房', cap: 2, floor: 'A 座 3F · 308', img: 'img/spa/room6.jpg', tag: '含浴缸', gear: '精油芳疗 · 双床 · 淋浴 + 浴缸' },
  { id: 'mr7', name: '泰式拉伸房', cap: 2, floor: 'A 座 3F · 309', img: 'img/spa/room7.jpg', tag: '地垫拉伸', gear: '泰式地垫 · 靠枕 · 拉伸辅助带' },
  { id: 'mr8', name: '头疗助眠室', cap: 1, floor: 'A 座 3F · 310', img: 'img/spa/room8.jpg', tag: '含洗头', gear: '洗头床 · 头部按摩仪 · 遮光静音' },
  { id: 'mr9', name: '中药汗蒸房', cap: 1, floor: 'A 座 3F · 311', img: 'img/spa/room9.jpg', tag: '中药包', gear: '玉石汗蒸 · 中药包可选 · 独立淋浴' }
];

/* 理疗时段（午休和下班后最抢手） */
const MASSAGE_SLOTS = ['10:00', '11:00', '12:30', '14:00', '15:30', '17:00', '18:30', '19:30'];

const THERAPISTS = [
  { id: 't1',  name: '王秀兰', years: 15, score: 4.9, goodAt: '中医推拿 · 正骨', style: '手法沉稳', img: 'img/spa/th1.jpg',  star: ['m1', 'm2'], good: ['m1', 'm2', 'm14'], tags: ['资深', '可走医保'] },
  { id: 't2',  name: '李慧',   years: 8,  score: 4.8, goodAt: '温灸 · 腰背',   style: '力度可调', img: 'img/spa/th2.jpg',  star: ['m4'], good: ['m4', 'm2'], tags: ['温灸', '女生友好'] },
  { id: 't3',  name: '陈小雨', years: 5,  score: 4.7, goodAt: '足底 · 小腿',   style: '轻快细致', img: 'img/spa/th3.jpg',  star: ['m3'], good: ['m3'], tags: ['足疗', '年轻手法'] },
  { id: 't4',  name: '张敏',   years: 10, score: 4.8, goodAt: '淋巴 · 排毒',   style: '轻柔流畅', img: 'img/spa/th4.jpg',  star: ['m11'], good: ['m11', 'm14'], tags: ['水肿友好'] },
  { id: 't5',  name: '周雅',   years: 6,  score: 4.8, goodAt: '芳疗 · 热石',   style: '氛围感强', img: 'img/spa/th5.jpg',  star: ['m14', 'm7'], good: ['m14', 'm7'], tags: ['精油', '热石'] },
  { id: 't6',  name: '吴静',   years: 7,  score: 4.7, goodAt: '头疗 · 助眠',   style: '安静不尬聊', img: 'img/spa/th6.jpg', star: ['m8'], good: ['m8', 'm12'], tags: ['助眠', '头疗'] },
  { id: 't7',  name: '赵国强', years: 20, score: 5.0, goodAt: '筋膜 · 运动损伤', style: '力道最重', img: 'img/spa/th7.jpg', star: ['m10'], good: ['m10', 'm2', 'm1'], tags: ['健身党', '深层'] },
  { id: 't8',  name: 'Leo',    years: 9,  score: 4.9, goodAt: '泰式 · 拉伸',   style: '节奏带感', img: 'img/spa/th8.jpg',  star: ['m9'], good: ['m9', 'm2'], tags: ['拉伸', '强度偏高'] },
  { id: 't9',  name: '孙浩',   years: 12, score: 4.8, goodAt: '拔罐 · 刮痧',   style: '下手干脆', img: 'img/spa/th9.jpg',  star: ['m5', 'm6'], good: ['m5', 'm6'], tags: ['罐印漂亮', '祛湿'] },
  { id: 't10', name: '小郭',   years: 3,  score: 4.6, goodAt: '眼部 · 耳穴',   style: '细致耐心', img: 'img/spa/th10.jpg', star: ['m12', 'm13'], good: ['m12', 'm13'], tags: ['午休快做'] }
];

/* ------------------------------------------------------------ 宇树机器人 */
const ROBOTS = [
  {
    id: 'go2-01', model: 'Unitree Go2', name: '小黄', kind: '四足巡检犬',
    battery: 82, status: '巡检中', loc: 'B 座 3F 走廊', speed: 0.9, temp: 38,
    tag: '巡检', color: '#F5C63B', pos: { x: 0.62, y: 0.34 }, capability: ['园区巡检', '快递代拿', '文件递送'],
    distance: 86, eta: 3, cg: 'dog'
  },
  {
    id: 'g1-01', model: 'Unitree G1', name: '阿铁', kind: '人形迎宾',
    battery: 64, status: '待命', loc: 'A 座 1F 大堂', speed: 0.6, temp: 41,
    tag: '迎宾', color: '#7FB6E0', pos: { x: 0.24, y: 0.68 }, capability: ['访客引导', '表演合影', '手势指引'],
    distance: 120, eta: 5, cg: 'human'
  },
  {
    id: 't1-01', model: 'Unitree T1', name: '小飞', kind: '配送车',
    battery: 45, status: '配送中', loc: 'A 座 12F 电梯厅', speed: 1.1, temp: 35,
    tag: '配送', color: '#8BCE69', pos: { x: 0.46, y: 0.5 }, capability: ['送餐到工位', '快递配送', '文件递送'],
    distance: 20, eta: 1, cg: 'cart'
  },
  {
    id: 'go2-02', model: 'Unitree Go2', name: '小豆', kind: '四足巡检犬',
    battery: 23, status: '充电中', loc: 'B1 充电桩 2 号', speed: 0, temp: 30,
    tag: '充电', color: '#C8B9A0', pos: { x: 0.84, y: 0.74 }, capability: ['园区巡检', '夜间安防'],
    distance: 0, eta: 0, cg: 'dog'
  }
];

/* 机器人能替你办的事（服务优先，而不是"机器人中心"） */
const ROBOT_SERVICES = [
  { id: 'meal', name: '把饭送到工位', desc: '食堂出餐柜取餐，直达你的工位', cg: 'cart', from: 'A 座 2F 食堂取餐柜', to: '我的工位', eta: '6-8 分钟', icon: '🍱' },
  { id: 'express', name: '代取快递', desc: 'B1 驿站凭码取件，送上楼', cg: 'dog', from: 'B1 菜鸟驿站', to: '我的工位', eta: '8-10 分钟', icon: '📦' },
  { id: 'doc', name: '跨楼送文件', desc: '合同、盖章件、样品箱都能送', cg: 'cart', from: 'A 座 12F 工位区', to: 'B 座 5F 法务部', eta: '5-9 分钟', icon: '📄' },
  { id: 'supply', name: '领办公物料', desc: '行政仓库直送：纸笔、耗材、零食', cg: 'arm', from: 'B1 行政仓库', to: '我的工位', eta: '10 分钟', icon: '📎' },
  { id: 'guide', name: '接待我的访客', desc: '大堂接到人，一路带到会议室', cg: 'human', from: 'A 座 1F 大堂', to: 'A 座 5F 会议室', eta: '3 分钟', icon: '🧑‍💼' },
  { id: 'patrol', name: '巡一遍工区', desc: '消防通道 / 水电 / 加班安全巡检', cg: 'dog', from: 'A 座 12F 工位区', to: 'B 座 3F 实验室', eta: '约 18 分钟', icon: '🛡️' }
];

/* 各机器人的可接单类型 */
const ROBOT_SKILLS = {
  'go2-01': ['express', 'patrol', 'doc'],
  'g1-01': ['guide', 'patrol'],
  't1-01': ['meal', 'express', 'doc', 'supply'],
  'go2-02': ['patrol']
};


/* 任务类型 */
const ROBOT_TASKS = [
  { id: 'meal', name: '送餐到工位', icon: '🍱', desc: '食堂出餐 → 你的工位', eta: '3-6 分钟' },
  { id: 'express', name: '快递代拿', icon: '📦', desc: '菜鸟驿站 → 你的工位', eta: '5-8 分钟' },
  { id: 'doc', name: '文件递送', icon: '📄', desc: '跨楼层/跨楼栋送文件', eta: '4-9 分钟' },
  { id: 'patrol', name: '园区巡检', icon: '🔍', desc: '消防通道/水电表巡检', eta: '全程约 20 分钟' },
  { id: 'guide', name: '访客引导', icon: '🧑‍💼', desc: '大堂 → 会议室', eta: '2-4 分钟' },
  { id: 'show', name: '表演合影', icon: '🎉', desc: '年会/团建暖场表演', eta: '预约制' }
];

const FLOORS = ['B1 停车场', '1F 大堂', '3F 健身房', '5F 会议室层', '12F 研发中心', '15F 高管层'];

/* ------------------------------------------------------------ 快递 */
const EXPRESS = [
  { id: 'e1', comp: '顺丰速运', shelf: 'B-12', code: '8832', time: '09:20', size: '小件', icon: '📦', status: '待取' },
  { id: 'e2', comp: '京东物流', shelf: 'A-04', code: '5170', time: '10:05', size: '中件', icon: '🎁', status: '待取' },
  { id: 'e3', comp: '中通快递', shelf: 'C-21', code: '2246', time: '11:32', size: '大件', icon: '🗃️', status: '待取' }
];

/* ------------------------------------------------------------ 会议室 */
const MEETINGS = [
  { id: 'r1', name: '星辰会议室', cap: 12, floor: '5F', devices: ['4K 投屏', '视频会议', '白板'], busy: ['09:00', '10:30', '14:00'] },
  { id: 'r2', name: '远航会议室', cap: 8, floor: '5F', devices: ['投屏', '白板'], busy: ['11:00', '15:30'] },
  { id: 'r3', name: '灵感讨论间', cap: 4, floor: '12F', devices: ['电视', '沙发'], busy: ['13:30'] },
  { id: 'r4', name: '报告厅', cap: 60, floor: '1F', devices: ['舞台', '灯光', '直播'], busy: ['16:00'] }
];

const SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'];

/* ------------------------------------------------------------ 通讯录 */
const DEPTS = [
  {
    name: '研发中心', members: [
      { name: '肖正宏', title: '高级前端工程师', phone: '13800006688', ext: '6688', icon: '🧑‍💻', me: true },
      { name: '张启明', title: '研发总监', phone: '13900001234', ext: '6101', icon: '👨‍💼' },
      { name: '李思远', title: '后端工程师', phone: '13700005678', ext: '6120', icon: '👨‍🔧' },
      { name: '陈墨', title: '算法工程师', phone: '13600009988', ext: '6132', icon: '🧑‍🔬' }
    ]
  },
  {
    name: '行政人事部', members: [
      { name: '王雅', title: '行政主管', phone: '13500002211', ext: '6001', icon: '👩‍💼' },
      { name: '刘畅', title: 'HRBP', phone: '13400003322', ext: '6008', icon: '👩‍🏫' }
    ]
  },
  {
    name: '机器人实验室', members: [
      { name: '周航', title: '机器人算法负责人', phone: '13300007766', ext: '6801', icon: '🧑‍🚀' },
      { name: '孙阳', title: '具身智能工程师', phone: '13200008899', ext: '6805', icon: '🤖' }
    ]
  }
];

/* ------------------------------------------------------------ 公告 */
const NOTICES = [
  {
    id: 'n1', title: '关于本周五下午消防演练的通知', tag: '重要', time: '今天 08:30', from: '行政人事部',
    body: '全体同事：本周五 15:00 将在 A 座进行消防疏散演练，届时 A 座 1F-15F 消防警报会响起，请大家按指引从消防通道有序疏散至北广场集合。演练预计 30 分钟，期间电梯停运，请提前安排好会议。'
  },
  {
    id: 'n2', title: '食堂新增「轻食窗口」，健身党有福了', tag: '生活', time: '昨天 17:20', from: '后勤保障部',
    body: 'A 座 2F 食堂自本周起新增轻食窗口，提供鸡胸藜麦沙拉、牛油果三明治等低脂餐品，支持餐补支付。健身结束后可以直接在 App 内点餐，让 T1 配送机器人送到工位。'
  },
  {
    id: 'n3', title: '宇树 Go2 巡检犬正式上岗，欢迎体验', tag: '科技', time: '11-11 10:00', from: '机器人实验室',
    body: '由公司自研团队训练的 Unitree Go2 巡检犬「小黄」已正式上岗，可承担园区巡检、快递代拿、文件递送等任务。在 App 首页进入「宇树机器人」，即可一键召唤。使用中如有问题请联系机器人实验室周航（分机 6801）。'
  }
];

/* ------------------------------------------------------------ 班车 */
/* 班车线路已迁到 js/buslines.js（BUS_LINES + BusLive），
   这里不再留一份"只有时间点"的旧数据，避免两处对不上 */

/* ------------------------------------------------------------ 初始状态 */
function seedState() {
  return {
    version: 1,
    /* 通勤班车：我的线路 + 上车站（空对象 = 还没设置） */
    bus: {},
    user: {
      name: '肖正宏', displayName: '正宏', empNo: 'YG2023019', dept: '研发中心', title: '高级前端工程师',
      points: 1280, phone: '138****6688', email: 'xiaozh@yango.com', floor: 12, seat: 'A 座 12F-08',
      joinDays: 412, streak: 12, company: '阳光科技', verified: true,
      /* 头像：空 = 按工号自动分配系统头像；p01~p15 = 指定系统头像；data:... = 用户自己上传 */
      avatar: '',
      /* 头像框：未填 = 按性别给个默认（女兔耳、男狐耳，仅作初值）；none/bunny/fox/cat/bear/panda/deer/tiger/crown/star/flower */
      gender: 'female',
      frame: 'auto'
    },
    punch: {
      todayIn: '08:56', todayOut: null, method: '公司 WiFi · 阳光大厦 A 座',
      records: {
        '2026-11-02': 'in', '2026-11-03': 'in', '2026-11-04': 'late', '2026-11-05': 'in',
        '2026-11-06': 'in', '2026-11-09': 'in', '2026-11-10': 'off', '2026-11-11': 'in',
        '2026-11-12': 'in', '2026-11-13': 'in'
      }
    },
    cart: {},
    orders: [
      { id: 'A102', time: '昨天 12:06', total: 36, items: '黑椒牛柳饭 ×1、生椰拿铁 ×1', status: '已完成', mode: '堂食自取', code: 'A102' }
    ],
    express: EXPRESS.slice(),
    expressOrders: [],
    robots: ROBOTS.slice(),
    tasks: [
      { id: 'RB88201', type: 'patrol', typeName: '园区巡检', robot: 'Go2-01 小黄', from: 'B 座 1F', to: 'B 座 3F 走廊', status: '进行中', progress: 62, time: '14:20', eta: 8 }
    ],
    courses: COURSES.slice(),
    myCourses: [],
    massage: { my: [] },
    leave: {
      balances: [{ k: '年假', v: 8.5, unit: '天', color: '#F0743A' }, { k: '调休', v: 3, unit: '天', color: '#4C9FDC' }, { k: '病假', v: 5, unit: '天', color: '#8BCE69' }],
      applications: [
        { id: 'L20261101', type: '年假', range: '2026-11-20 ~ 2026-11-21', days: 2, reason: '回老家办事', approver: '张启明', status: '待审批', time: '11-12 16:20' }
      ]
    },
    lottery: {
      /* 每人每天只能抽 1 次：lastDate 是最后一次抽奖的日期，非今天则重置 */
      freeLeft: 1, lastDate: '', records: [], weekScore: 760, weekDraws: 6,
      weekStart: '2026-11-09', lastPrizeId: null, won: {}
    },
    photos: [],
    meetings: [],
    expenses: [
      { id: 'X20261028', type: '差旅费', amount: 1280, date: '2026-10-28', desc: '深圳客户现场支持', status: '财务审核中', time: '10-29 09:12' },
      { id: 'X20261105', type: '交通费', amount: 86, date: '2026-11-05', desc: '打车往返客户公司', status: '已到账', time: '11-06 14:40' }
    ],
    itTickets: [],
    visitors: [],
    messages: [
      { id: 'm1', type: '审批', title: '你的请假申请已提交', body: '年假 2 天（11-20 ~ 11-21）已提交给张启明审批，预计 4 小时内处理。', time: '16:20', icon: '📝', unread: true },
      { id: 'm2', type: '机器人', title: '小黄已完成巡检任务', body: 'B 座 3F 消防通道巡检完成，一切正常，共耗时 18 分钟。', time: '14:38', icon: '🤖', unread: true },
      { id: 'm3', type: '食堂', title: '午餐已备好，请取餐', body: '取餐码 A208，A 座 2F 自选餐 3 号窗口，请在 15 分钟内取餐。', time: '12:05', icon: '🍱', unread: false },
      { id: 'm4', type: '系统', title: '本月餐补已到账', body: '11 月餐补 ¥600 已充值到账户，可在食堂、咖啡吧消费。', time: '11-01 09:00', icon: '💰', unread: false }
    ],
    settings: {
      /* 通知 */
      notify: true, sound: true,
      notifyApproval: true, notifyRes: true, notifyNotice: true, notifyFood: true, notifyRobot: true,
      dndFrom: '22:00', dndTo: '08:00', notifyWay: '应用内 + 系统通知',
      /* 启动与运行 */
      autoStart: false, minimizeToTray: true, startPage: '首页',
      homeWeather: true, homeLocation: true, voiceFab: true,
      /* 外观 */
      theme: 'cream', radius: '标准', motion: true, dark: false,
      appearance: 'system',   // light / dark / system（默认跟随系统）
      /* 安全 */
      lockEnable: false, lockPin: '0000', lockAfter: '5 分钟后',
      hideSalary: false, hideEmpNo: false,
      /* 角色（演示用，正式环境由后台下发） */
      role: 'admin'
    }
  };
}

/* =========================================================================
   奖品库 —— 按"当前已发布在售"的数码新品维护
   版本：2026 Q4（数据截至 2026-11-13）
   说明：Java 端 /api/prizes 会优先读取远程 prizes.json（可在 CFG.prizesUrl 配置），
        实现奖品随新品发布自动更新；离线时回退到这份内置库。
   ========================================================================= */
const PRIZE_CATALOG = [
  {
    id: 'ip18p', name: 'iPhone 18 Pro', spec: '256GB · 星宇橙', brand: 'Apple',
    price: 9999, tier: 'S', kind: 'phone', released: '2026-09-18', stock: 2,
    score: 500, chance: 0.0002, tag: '年度机皇', hot: true
  },
  {
    id: 'mate90p', name: '华为 Mate 90 Pro', spec: '12GB+256GB · 曜金黑', brand: 'HUAWEI',
    price: 6999, tier: 'S', kind: 'phone', released: '2026-10-01', stock: 3,
    score: 420, chance: 0.0005, tag: '鸿蒙旗舰', hot: true
  },
  {
    id: 'mi18p', name: '小米 18 Pro', spec: '12GB+256GB · 雪山白', brand: 'Xiaomi',
    price: 5999, tier: 'A', kind: 'phone', released: '2026-09-25', stock: 5,
    score: 380, chance: 0.0008, tag: '2 亿像素'
  },
  {
    id: 'ipadp', name: 'iPad Pro 13″', spec: 'M5 · 256GB 无线局域网', brand: 'Apple',
    price: 9999, tier: 'S', kind: 'tablet', released: '2025-10-22', stock: 1,
    score: 480, chance: 0, tag: '生产力'
  },
  {
    id: 'watch12', name: 'Apple Watch Series 12', spec: '42mm · 蜂窝版', brand: 'Apple',
    price: 2999, tier: 'A', kind: 'watch', released: '2026-09-18', stock: 6,
    score: 260, chance: 0.0035, tag: '健康监测'
  },
  {
    id: 'airpods3', name: 'AirPods Pro 3', spec: '主动降噪 · USB-C', brand: 'Apple',
    price: 1899, tier: 'B', kind: 'buds', released: '2025-09-10', stock: 12,
    score: 180, chance: 0.01, tag: '通勤必备'
  },
  {
    id: 'switch2', name: 'Nintendo Switch 2', spec: '马力欧赛车世界 同捆', brand: 'Nintendo',
    price: 2999, tier: 'B', kind: 'console', released: '2025-06-05', stock: 2,
    score: 240, chance: 0, tag: '团建神器'
  },
  {
    id: 'pocket3', name: 'DJI Osmo Pocket 3', spec: '全能套装', brand: 'DJI',
    price: 3499, tier: 'B', kind: 'camera', released: '2023-10-25', stock: 3,
    score: 280, chance: 0, tag: 'Vlog 神器'
  }
];

/* 真机图：随包分发的透明底产品渲染图（web/img/prize），缩略图与大图都用它
   —— 和奖品库的 id 一一对应，远程 prizes.json 不下发图片时也能显示 */
const PRIZE_IMG = {
  ip18p: 'img/prize/ip18p.png',
  mate90p: 'img/prize/mate90p.png',
  mi18p: 'img/prize/mi18p.png',
  watch12: 'img/prize/watch12.png',
  ipadp: 'img/prize/ipadp.png',
  airpods3: 'img/prize/airpods3.png',
  switch2: 'img/prize/switch2.png',
  pocket3: 'img/prize/pocket3.png'
};
window.PRIZE_IMG = PRIZE_IMG;   // 别的脚本按 window 取，显式挂一次

/* 转盘 8 格：数码大奖 + 积分保底（权重与上表 chance 对齐，总和 100%） */
const PRIZE_WHEEL = [
  { label: 'iPhone<br>18 Pro', color: '#FFE08A', prizeId: 'ip18p', weight: 0.02 },
  { label: '8 积分', color: '#F3EAD9', type: 'points', val: 8, weight: 70.5 },
  { label: 'Mate 90<br>Pro', color: '#CDE9F8', prizeId: 'mate90p', weight: 0.05 },
  { label: '30 积分', color: '#D8F0CB', type: 'points', val: 30, weight: 22 },
  { label: '小米 18<br>Pro', color: '#E6DCF8', prizeId: 'mi18p', weight: 0.08 },
  { label: '100 积分', color: '#FFDDC9', type: 'points', val: 100, weight: 6 },
  { label: 'Watch<br>S12', color: '#FFD3DC', prizeId: 'watch12', weight: 0.35 },
  { label: 'AirPods<br>Pro 3', color: '#FFE9B0', prizeId: 'airpods3', weight: 1 }
];

/* 本周欧气榜（模拟全公司数据；真实部署时由 HR 接口下发） */
const LOTTERY_RANK = [
  { name: '林一诺', dept: '产品设计部', score: 1860, wins: 3, best: 'AirPods Pro 3', avatar: '🦊' },
  { name: '周子豪', dept: '销售中心', score: 1520, wins: 2, best: 'Apple Watch S12', avatar: '🐯' },
  { name: '陈墨', dept: '研发中心', score: 1340, wins: 2, best: '100 积分', avatar: '🐼' },
  { name: '王雅', dept: '行政人事部', score: 1180, wins: 1, best: '30 积分', avatar: '🐰' },
  { name: '李思远', dept: '研发中心', score: 1050, wins: 1, best: '8 积分', avatar: '🐻' },
  { name: '孙阳', dept: '机器人实验室', score: 980, wins: 1, best: '30 积分', avatar: '🐨' },
  { name: '赵一鸣', dept: '财务部', score: 910, wins: 1, best: '8 积分', avatar: '🐸' },
  { name: '吴桐', dept: '市场部', score: 840, wins: 0, best: '—', avatar: '🐧' },
  { name: '郑昊', dept: '法务部', score: 720, wins: 0, best: '—', avatar: '🐺' },
  { name: '何雨', dept: '客户成功部', score: 660, wins: 0, best: '—', avatar: '🐮' },
  { name: '马晓', dept: '供应链中心', score: 540, wins: 0, best: '—', avatar: '🐷' },
  { name: '徐宁', dept: '质量部', score: 420, wins: 0, best: '—', avatar: '🐹' }
];

/* 部门欧气榜 */
const DEPT_RANK = [
  { dept: '研发中心', score: 12860, people: 186, color: '#4C9FDC' },
  { dept: '销售中心', score: 11420, people: 142, color: '#F0743A' },
  { dept: '产品设计部', score: 9860, people: 64, color: '#9A7ED0' },
  { dept: '行政人事部', score: 7420, people: 38, color: '#8BCE69' },
  { dept: '机器人实验室', score: 6180, people: 26, color: '#4FBF9F' }
];

/* 语音助手能听懂的话（演示模式） */
const VOICE_HINTS = [
  { say: '帮我点一份黑椒牛柳饭', to: '/food?kw=黑椒牛柳饭' },
  { say: '叫机器人来取快递', to: '/robot?service=express' },
  { say: '看看本周欧气榜', to: '/benefits/rank' },
  { say: '我今天打卡了吗', to: '/punch' },
  { say: '帮我请个假', to: '/leave' }
];

/* =========================================================================
   健身房 · 可预约房间（3D 场景按 scene 类型生成，见 room3d.js）
   —— 每间房都含：训练区 + 男女更衣/淋浴/卫生间 + 饮料机 + 休息区 + 抽烟区
   ========================================================================= */
const GYM_ROOMS = [
  {
    id: 'GYM-01', name: '力量训练间', floor: 'A 座 3F', area: '120㎡', cap: 6, type: '力量',
    scene: 'strength', tint: '#F0743A',
    gear: '深蹲架 ×2 · 卧推凳 ×3 · 哑铃 2-40kg',
    highlights: ['自由力量区', '全身镜墙', '橡胶减震地垫']
  },
  {
    id: 'GYM-02', name: '有氧运动间', floor: 'A 座 3F', area: '150㎡', cap: 8, type: '有氧',
    scene: 'cardio', tint: '#4C9FDC',
    gear: '跑步机 ×6 · 椭圆机 ×4 · 划船机 ×2',
    highlights: ['落地窗采光', '独立新风', '心率联动屏幕']
  },
  {
    id: 'GYM-03', name: '私教 1 号间', floor: 'A 座 3F', area: '28㎡', cap: 2, type: '私教',
    scene: 'private', tint: '#9A7ED0',
    gear: '可调哑铃 · 训练凳 · 全身镜',
    highlights: ['一对一私密', '体测仪', '可预约教练']
  },
  {
    id: 'GYM-04', name: '团操房', floor: 'A 座 3F', area: '180㎡', cap: 20, type: '团课',
    scene: 'group', tint: '#E8873A',
    gear: '音响 · 投影 · 瑜伽垫 ×20',
    highlights: ['镜面墙', '专业音响', '可投屏跟练']
  },
  {
    id: 'GYM-05', name: '瑜伽冥想室', floor: 'A 座 3F', area: '90㎡', cap: 12, type: '瑜伽',
    scene: 'yoga', tint: '#4FBF9F',
    gear: '地暖 · 香薰机 · 辅具柜',
    highlights: ['静音区', '地暖', '香薰']
  },
  {
    id: 'GYM-06', name: '拉伸恢复区', floor: 'A 座 3F', area: '60㎡', cap: 6, type: '恢复',
    scene: 'stretch', tint: '#8BCE69',
    gear: '泡沫轴 · 筋膜枪 · 拉伸架',
    highlights: ['筋膜放松', '按摩床', '运动后恢复']
  },
  {
    id: 'GYM-07', name: '乒乓 & 台球间', floor: 'B 座 2F', area: '110㎡', cap: 8, type: '球类',
    scene: 'ball', tint: '#C77DBB',
    gear: '乒乓台 ×2 · 台球桌 ×1',
    highlights: ['部门赛场地', '球拍租借', '计分屏']
  }
];

/* =========================================================================
   健身推荐 · 男女爆款训练计划
   —— 不知道练什么时的参考答案：女生 8 套 / 男生 8 套，都是馆里练得最多的
   —— 只给参考，最终练哪套由自己挑（sex: f 女 / m 男）
   —— goal: 减脂 | 塑形 | 增肌 | 体态 | 恢复
   —— focus: 全身 | 臀腿 | 核心 | 上半身 | 手臂
   —— level: 低 | 中 | 高 · dur 分钟 · kcal 估算消耗 · room 适配房间 id
   ========================================================================= */
const GYM_PLANS = [
  /* ---------------------------------------------- 女生·爆款 */
  {
    id: 'wp-f1', sex: 'f', name: '蜜桃臀 4 周塑形', badge: '爆款 No.1',
    goal: '塑形', focus: '臀腿', level: '中', dur: 45, kcal: 260,
    gear: '哑铃 · 弹力带 · 训练凳', room: 'GYM-01', coach: 'Mia',
    hot: 21800, rating: 4.9,
    suit: '久坐塌臀 / 想穿裤子更挺',
    desc: '臀大肌上提 + 臀中肌填胯，专治久坐一天的"坐扁臀"和假胯宽，一周 2 次、4 周能看出裤型变化。',
    moves: [
      { n: '蚌式开合（弹力带）', s: '3 组 × 20 次/侧', d: '侧躺脚跟并住，只让膝盖打开，先唤醒臀中肌' },
      { n: '负重臀桥', s: '4 组 × 15 次', d: '顶峰夹紧停 1 秒，肋骨别往上翻，用臀不用腰' },
      { n: '保加利亚分腿蹲', s: '3 组 × 12 次/侧', d: '重心压在前脚跟，膝盖对准脚尖方向' },
      { n: '直腿硬拉（哑铃）', s: '4 组 × 12 次', d: '只屈髋不屈腰，感觉大腿后侧被拉长' },
      { n: '侧卧抬腿', s: '3 组 × 15 次/侧', d: '慢下快上，脚尖朝前别外翻' }
    ],
    tips: ['前两周先练动作模式，重量宁轻勿重', '练完 10 分钟臀腿拉伸，第二天才不会酸到下不了楼']
  },
  {
    id: 'wp-f2', sex: 'f', name: '马甲线核心 15 分钟', badge: '午休快练',
    goal: '塑形', focus: '核心', level: '中', dur: 15, kcal: 110,
    gear: '徒手 · 瑜伽垫', room: 'GYM-04', coach: 'Coco',
    hot: 19400, rating: 4.8,
    suit: '肚子松 / 产后恢复 / 午休只有 20 分钟',
    desc: '五个动作、一轮 15 分钟，把深层的腹横肌叫醒。腰围变化不靠卷腹数量，靠每天都做。',
    moves: [
      { n: '死虫式', s: '3 组 × 12 次/侧', d: '腰始终贴地，手脚放下去时呼气' },
      { n: '平板支撑', s: '3 组 × 40 秒', d: '屁股别翘也别塌，夹臀收腹' },
      { n: '仰卧交替抬腿', s: '3 组 × 15 次/侧', d: '腰离地就减小幅度，别硬撑' },
      { n: '俄罗斯转体', s: '3 组 × 20 次', d: '转的是胸廓不是手，速度慢一点' },
      { n: '登山跑', s: '3 组 × 30 秒', d: '肩膀在手腕正上方，别弓背' }
    ],
    tips: ['腰部有刺痛立刻停，说明在用腰代偿', '配合每天 8000 步，比单纯练腹更快看到线']
  },
  {
    id: 'wp-f3', sex: 'f', name: '普拉提体态塑形', badge: '教练推荐',
    goal: '体态', focus: '全身', level: '低', dur: 50, kcal: 180,
    gear: '瑜伽垫 · 普拉提圈', room: 'GYM-05', coach: 'Mia',
    hot: 16800, rating: 4.9,
    suit: '含胸驼背 / 骨盆前倾 / 想练得"直"一点',
    desc: '不追求大汗，靠控制把肋骨收回去、把骨盆摆正。练完站姿会明显不一样，拍照最诚实。',
    moves: [
      { n: '百次呼吸', s: '100 次（10 组 × 10）', d: '手臂小幅上下拍，吸气 5 次呼气 5 次' },
      { n: '单腿画圈', s: '3 组 × 10 圈/侧', d: '骨盆稳住不晃，圈画小一点更准' },
      { n: '侧卧抬腿', s: '3 组 × 15 次/侧', d: '腰下留一条缝，别整个人歪过去' },
      { n: '游泳式', s: '3 组 × 20 秒', d: '对侧手脚同时抬起，脖子别后仰' },
      { n: '卷腹起身', s: '3 组 × 12 次', d: '一节一节起，像卷毯子而不是折身体' }
    ],
    tips: ['全程记住"肋骨收、肩膀远离耳朵"', '幅度小但控制住，比大幅甩动有效得多']
  },
  {
    id: 'wp-f4', sex: 'f', name: '燃脂操跟练版', badge: '出汗最多',
    goal: '减脂', focus: '全身', level: '高', dur: 45, kcal: 380,
    gear: '徒手 · 一块空地', room: 'GYM-04', coach: 'Leo',
    hot: 15300, rating: 4.7,
    suit: '想掉秤 / 一个人练没劲 / 喜欢跟音乐',
    desc: '跟着团操房的音乐节奏走，45 分钟里心率一直在燃脂区间，是馆里掉秤最快的一节课。',
    moves: [
      { n: '开合跳热身', s: '3 分钟', d: '落地屈膝缓冲，前脚掌先着地' },
      { n: '波比跳', s: '4 组 × 10 次', d: '撑不住就先去掉跳跃，别塌腰' },
      { n: '高抬腿', s: '4 组 × 30 秒', d: '大腿抬到与地面平行，手臂配合摆' },
      { n: '深蹲跳', s: '3 组 × 12 次', d: '落地轻一点，膝盖别内扣' },
      { n: '拳击组合', s: '5 分钟', d: '出拳吐气，转髋带动，不要只甩手' }
    ],
    tips: ['心率控制在最大心率的 70%–80%（约 130–150）', '膝踝不舒服就换低冲击版本，别硬跳']
  },
  {
    id: 'wp-f5', sex: 'f', name: '薄背天鹅颈', badge: '办公室必练',
    goal: '体态', focus: '上半身', level: '低', dur: 20, kcal: 90,
    gear: '弹力带 · 泡沫轴', room: 'GYM-06', coach: '周雅',
    hot: 12600, rating: 4.8,
    suit: '一天 8 小时电脑 / 脖子前引 / 斜方肌厚',
    desc: '圆肩驼背是"坐"出来的，也能"练"回去。每天 20 分钟，两周后同事会问你是不是长高了。',
    moves: [
      { n: '泡沫轴滚上背', s: '2 分钟', d: '在肩胛骨下缘来回滚，遇到痛点停 20 秒' },
      { n: '弹力带面拉', s: '3 组 × 15 次', d: '拉到脸两侧，肩胛骨往中间夹' },
      { n: '俯身 Y 字', s: '3 组 × 12 次', d: '拇指朝上，只用背发力，别耸肩' },
      { n: '靠墙天使', s: '3 组 × 10 次', d: '后脑、上背、臀都贴墙，手肘尽量贴墙滑' },
      { n: '颈前引拉伸', s: '2 组 × 30 秒/侧', d: '下巴微收，手轻压后脑，别用力掰' }
    ],
    tips: ['每天 20 分钟 > 周末一次狠练', '把显示器垫高 10cm，比任何拉伸都管用']
  },
  {
    id: 'wp-f6', sex: 'f', name: '蜜腿线条（内外侧）', badge: '',
    goal: '塑形', focus: '臀腿', level: '中', dur: 30, kcal: 190,
    gear: '固定器械', room: 'GYM-01', coach: '阿凯',
    hot: 11300, rating: 4.7,
    suit: '大腿内侧松 / 小腿显粗 / 想要直线腿型',
    desc: '固定器械好上手、不用人保护，把大腿内外侧和小腿一起练，裤腿会慢慢变松。',
    moves: [
      { n: '腿举', s: '4 组 × 15 次', d: '脚距与肩同宽，膝盖别锁死' },
      { n: '坐姿腿屈伸', s: '3 组 × 15 次', d: '顶端停 1 秒，慢慢放回' },
      { n: '俯卧腿弯举', s: '3 组 × 15 次', d: '只动小腿，屁股别抬起来' },
      { n: '站姿提踵', s: '4 组 × 20 次', d: '脚跟尽量抬高，落下时拉伸小腿' },
      { n: '大腿内侧夹', s: '3 组 × 20 次', d: '夹紧停 2 秒，回放要慢' }
    ],
    tips: ['离心（放回）慢 2 秒，线条才紧', '重量以"最后 3 次有点抖"为准，不是越重越好']
  },
  {
    id: 'wp-f7', sex: 'f', name: '经期舒缓瑜伽', badge: '特殊时期',
    goal: '恢复', focus: '全身', level: '低', dur: 25, kcal: 70,
    gear: '瑜伽垫 · 抱枕', room: 'GYM-05', coach: 'Coco',
    hot: 9800, rating: 4.9,
    suit: '经期第 1–3 天 / 腰酸 / 不想动但又想动',
    desc: '不压腹、不倒立，只做打开髋部和放松腰背的体式。疼的时候练完会明显松一口气。',
    moves: [
      { n: '婴儿式', s: '3 分钟', d: '额头垫抱枕，呼吸放到最长' },
      { n: '猫牛式', s: '10 次', d: '跟着呼吸动脊柱，别用力压腰' },
      { n: '仰卧束角', s: '3 分钟', d: '膝盖下各垫一个抱枕，完全被动放松' },
      { n: '快乐婴儿式', s: '2 分钟', d: '轻轻左右晃，腰会舒服很多' },
      { n: '腹式呼吸', s: '5 分钟', d: '吸气肚子鼓，呼气肚子收，手放小腹感受' }
    ],
    tips: ['量大或头晕就先休息，不必勉强打卡', '这几天不练腹、不练倒立、不泡热水澡']
  },
  {
    id: 'wp-f8', sex: 'f', name: '椭圆机间歇燃脂', badge: '',
    goal: '减脂', focus: '全身', level: '中', dur: 30, kcal: 280,
    gear: '椭圆机', room: 'GYM-02', coach: '大熊',
    hot: 8700, rating: 4.6,
    suit: '膝盖不太敢跑 / 想出点汗又不想太累',
    desc: '椭圆机对膝盖最友好，用"1 分钟快 + 2 分钟慢"的间歇，30 分钟比匀速走一小时还顶。',
    moves: [
      { n: '平坡热身', s: '5 分钟', d: '阻力 3–4，先把心率带起来' },
      { n: '快慢间歇', s: '6 组（1 分钟快 + 2 分钟慢）', d: '快的那 1 分钟阻力加到 8–10' },
      { n: '反向踩', s: '3 分钟', d: '偶尔倒踩能练到不同肌群，注意别绊' },
      { n: '放松', s: '4 分钟', d: '阻力降到 2，慢慢把心率降下来' }
    ],
    tips: ['脚掌全程不离踏板，别踮脚', '阻力以"能说短句、唱不了歌"为准']
  },

  /* ---------------------------------------------- 男生·爆款 */
  {
    id: 'wp-m1', sex: 'm', name: '卧推三大项入门', badge: '爆款 No.1',
    goal: '增肌', focus: '上半身', level: '中', dur: 40, kcal: 300,
    gear: '杠铃 · 哑铃 · 卧推凳', room: 'GYM-01', coach: '大熊',
    hot: 23600, rating: 4.9,
    suit: '胸平 / 第一次进力量区 / 想先把架子搭起来',
    desc: '胸、肩、三头一次练到，是男生进健身房的第一课。5×5 的重量慢慢加，别一上来就冲极限。',
    moves: [
      { n: '空杆热身', s: '2 组 × 15 次', d: '先把肩胛后收下沉的感觉找到' },
      { n: '平板卧推', s: '5 组 × 5 次', d: '落点在乳头连线，大重量一定找人保护' },
      { n: '上斜哑铃卧推', s: '4 组 × 10 次', d: '30° 左右，练上胸让胸型更立体' },
      { n: '双杠臂屈伸', s: '3 组 × 8 次', d: '身体前倾一点，别耸肩' },
      { n: '绳索夹胸', s: '3 组 × 15 次', d: '收的时候想"抱一棵树"，顶峰夹 1 秒' }
    ],
    tips: ['每周加 2.5kg 就够，涨太快容易伤肩', '肩膀疼就把杠铃换成哑铃，活动范围自己控']
  },
  {
    id: 'wp-m2', sex: 'm', name: '五分化增肌周计划', badge: '老手常用',
    goal: '增肌', focus: '全身', level: '高', dur: 60, kcal: 450,
    gear: '固定器械 · 自由重量', room: 'GYM-01', coach: '阿凯',
    hot: 20100, rating: 4.8,
    suit: '练了半年没变化 / 想系统排一周',
    desc: '胸、背、腿、肩、手臂各占一天，每个部位一周打透一次，比每天全身乱练有效得多。',
    moves: [
      { n: '周一 胸', s: '6 个动作 · 8–12 次 × 4 组', d: '平板推 + 上斜推 + 夹胸，最后双杠收尾' },
      { n: '周二 背', s: '6 个动作 · 8–12 次 × 4 组', d: '引体/下拉打头，划船补厚度' },
      { n: '周三 腿', s: '5 个动作 · 10–15 次 × 4 组', d: '深蹲或腿举打头，一定要练到腿软' },
      { n: '周四 肩', s: '5 个动作 · 10–15 次 × 4 组', d: '推举 + 侧平举，侧平举才是宽肩关键' },
      { n: '周五 手臂', s: '5 个动作 · 10–15 次 × 4 组', d: '二头三头交替，泵感拉满就收' }
    ],
    tips: ['睡够 7 小时比多练一组更涨肌肉', '每 8–12 周减载一周，重量减半，让关节缓过来']
  },
  {
    id: 'wp-m3', sex: 'm', name: '引体向上 + 背阔轰炸', badge: '拉不开先看',
    goal: '增肌', focus: '上半身', level: '高', dur: 30, kcal: 240,
    gear: '单杠 · 高位下拉', room: 'GYM-01', coach: '大熊',
    hot: 17200, rating: 4.8,
    suit: '一个引体都拉不起来 / 想要倒三角',
    desc: '背宽了整个人才显壮。先用弹力带辅助把引体练起来，再用下拉和划船补厚度。',
    moves: [
      { n: '弹力带辅助引体', s: '4 组 × 6 次', d: '想"用肘往下拉"，别用手臂拽' },
      { n: '高位下拉', s: '4 组 × 10 次', d: '拉到锁骨位置，回放慢 3 秒' },
      { n: '坐姿划船', s: '4 组 × 12 次', d: '肩胛骨先动，肘贴近身体' },
      { n: '直臂下压', s: '3 组 × 15 次', d: '手臂基本伸直，感受背阔肌收缩' },
      { n: '农夫行走', s: '3 组 × 30m', d: '两只手各提一只重哑铃，走得稳一点' }
    ],
    tips: ['引体前先做 2 组悬垂，肩膀更安全', '握力不够就用助力带，别让手先累']
  },
  {
    id: 'wp-m4', sex: 'm', name: '硬拉 + 后链强化', badge: '进阶',
    goal: '增肌', focus: '臀腿', level: '高', dur: 35, kcal: 320,
    gear: '杠铃 · 腰带', room: 'GYM-01', coach: '阿凯',
    hot: 14900, rating: 4.7,
    suit: '腰容易酸 / 想要整体厚度',
    desc: '硬拉练的是整条后链——臀、腿后侧、下背。动作对了整个人像被"撑"起来，动作错了腰先废。',
    moves: [
      { n: '罗马尼亚硬拉', s: '4 组 × 10 次', d: '先把屈髋学会，膝盖微屈不动' },
      { n: '传统硬拉', s: '5 组 × 5 次', d: '杠铃贴小腿走，起的时候脚蹬地' },
      { n: '臀冲', s: '4 组 × 12 次', d: '上背靠凳，顶峰夹臀 1 秒' },
      { n: '俯卧腿弯举', s: '3 组 × 12 次', d: '慢放，腿后侧才有感觉' },
      { n: '背屈伸', s: '3 组 × 15 次', d: '起来到与地面平就够，别过度后仰' }
    ],
    tips: ['腰一旦有刺痛当天就停，不要硬撑', '先练动作再加重量，腰带不是护身符']
  },
  {
    id: 'wp-m5', sex: 'm', name: '坡度快走燃脂', badge: '不伤膝',
    goal: '减脂', focus: '全身', level: '中', dur: 30, kcal: 300,
    gear: '跑步机', room: 'GYM-02', coach: 'Leo',
    hot: 13400, rating: 4.6,
    suit: '体重大不想跑 / 想减脂但怕伤膝',
    desc: '坡度 12、速度 5.5，走 20 分钟就够掉一身汗，膝盖压力比跑步小得多，是减脂期最稳的选择。',
    moves: [
      { n: '平坡热身', s: '5 分钟', d: '速度 4，先让身体热起来' },
      { n: '坡度走', s: '20 分钟（坡度 12 / 速度 5.5）', d: '手别扶扶手，摆臂自然' },
      { n: '平坡慢走', s: '5 分钟', d: '速度降到 3.5，把心率带下来' }
    ],
    tips: ['膝盖不舒服把坡度降到 8，速度提一点', '走完拉伸小腿 2 分钟，第二天不紧']
  },
  {
    id: 'wp-m6', sex: 'm', name: 'HIIT 划船 + 战绳', badge: '20 分钟出汗',
    goal: '减脂', focus: '全身', level: '高', dur: 25, kcal: 330,
    gear: '划船机 · 战绳 · 壶铃', room: 'GYM-02', coach: '大熊',
    hot: 11800, rating: 4.7,
    suit: '时间少 / 想练心肺 / 讨厌长时间有氧',
    desc: '25 分钟高强度间歇，练完还有几个小时的后燃效应。上班前来一组，一天都清醒。',
    moves: [
      { n: '划船 500m', s: '4 组（间歇 90 秒）', d: '顺序是腿—髋—手，腰背保持中立' },
      { n: '战绳', s: '6 组 × 30 秒', d: '半蹲稳住，用肩带动绳子打浪' },
      { n: '壶铃摆荡', s: '4 组 × 15 次', d: '靠髋往前顶，不是用手臂抬' },
      { n: '登山跑', s: '4 组 × 30 秒', d: '核心收紧，屁股别往上翘' }
    ],
    tips: ['宁可按自己节奏降速，也别动作变形', '练前一定热身 5 分钟，冷身直接上很容易岔气']
  },
  {
    id: 'wp-m7', sex: 'm', name: '圆肩驼背矫正', badge: '办公室必练',
    goal: '体态', focus: '上半身', level: '低', dur: 20, kcal: 80,
    gear: '弹力带 · 泡沫轴', room: 'GYM-06', coach: '赵国强',
    hot: 10200, rating: 4.8,
    suit: '圆肩 / 抬头纹深 / 胸练得多背练得少',
    desc: '推得多、拉得少，肩膀一定往前跑。这 20 分钟专门练"拉"的那一半，练完站直会轻松很多。',
    moves: [
      { n: '胸小肌拉伸', s: '2 组 × 40 秒/侧', d: '手扶门框，身体慢慢往前送' },
      { n: '弹力带面拉', s: '4 组 × 15 次', d: '拉到脸两侧，肘高于手腕' },
      { n: '俯身 W 字', s: '3 组 × 12 次', d: '肩胛骨往下往中间收，别耸肩' },
      { n: '墙天使', s: '3 组 × 10 次', d: '手肘尽量贴墙滑上去，腰别拱' },
      { n: '死悬', s: '3 组 × 20 秒', d: '单杠上完全放松挂住，把肩膀拉开' }
    ],
    tips: ['推拉比例至少 1:2，练一次胸就练两次背', '每天久坐 1 小时起来做 10 个靠墙天使']
  },
  {
    id: 'wp-m8', sex: 'm', name: '手臂泵感（二头三头）', badge: '',
    goal: '增肌', focus: '手臂', level: '中', dur: 25, kcal: 160,
    gear: '哑铃 · 曲杆 · 绳索', room: 'GYM-01', coach: '阿凯',
    hot: 8600, rating: 4.6,
    suit: '穿短袖袖口空 / 想练完直接拍照',
    desc: '手臂单独练放在大肌群之后，25 分钟把二头三头都灌满血，袖口撑起来最直观。',
    moves: [
      { n: '杠铃弯举', s: '4 组 × 10 次', d: '肘固定在体侧，别用身体甩' },
      { n: '锤式弯举', s: '3 组 × 12 次', d: '练肱肌，手臂看起来更粗' },
      { n: '绳索下压', s: '4 组 × 12 次', d: '大臂夹紧，到底部停 1 秒' },
      { n: '窄距卧推', s: '3 组 × 10 次', d: '手距与肩同宽，肘贴近身体' },
      { n: '腕弯举', s: '3 组 × 20 次', d: '小臂也要练，握力才跟得上' }
    ],
    tips: ['每次练完做 1 分钟手臂拉伸，第二天不那么僵', '手臂恢复快，一周练 2 次也不会过度']
  }
];

/** 推荐目标分类（筛选条） */
const GYM_GOALS = [
  { id: 'all', name: '全部' },
  { id: '减脂', name: '减脂' },
  { id: '塑形', name: '塑形' },
  { id: '增肌', name: '增肌' },
  { id: '体态', name: '体态' },
  { id: '恢复', name: '恢复' }
];

/* =========================================================================
   食堂 · 外卖式菜库
   —— 每日 00:00 按日期种子轮换（同日全公司菜单一致），分类可筛选、可搜索
   ========================================================================= */
const FOOD_CATS = [
  { id: 'all', name: '全部', icon: '🍽️' },
  { id: 'rice', name: '饭类', icon: '🍚' },
  { id: 'noodle', name: '面食', icon: '🍜' },
  { id: 'dish', name: '炒菜', icon: '🥘' },
  { id: 'burger', name: '汉堡', icon: '🍔' },
  { id: 'pizza', name: '披萨', icon: '🍕' },
  { id: 'drink', name: '饮品', icon: '🥤' },
  { id: 'snack', name: '小吃', icon: '🍟' },
  { id: 'light', name: '轻食', icon: '🥗' },
  { id: 'soup', name: '汤粥', icon: '🍲' },
  { id: 'sweet', name: '甜品', icon: '🍰' }
];

/* 饮品二级分区：按瑞幸的门店菜单来分，找起来跟点外卖咖啡一样顺手 */
const DRINK_SUBS = [
  { id: 'all', name: '全部' },
  { id: 'coco', name: '生椰家族' },
  { id: 'latte', name: '拿铁' },
  { id: 'fruit', name: '果咖' },
  { id: 'tea', name: '茶饮' },
  { id: 'ice', name: '瑞纳冰' },
  { id: 'other', name: '果汁其他' }
];

const DRINK_SUB = {
  d01: 'coco', d02: 'latte', d03: 'tea', d04: 'other', d05: 'other',
  d06: 'other', d07: 'other', d08: 'other', d09: 'latte', d10: 'latte',
  d11: 'latte', d12: 'coco', d13: 'fruit', d14: 'fruit', d15: 'latte',
  d16: 'latte', d17: 'latte', d18: 'coco', d19: 'coco', d20: 'latte',
  d21: 'tea', d22: 'ice', d23: 'ice', d24: 'tea', d25: 'tea'
};

/* 点单页顶部轮播：每天换着推，别让首页只剩一张静态图 */
const FOOD_BANNERS = [
  {
    img: 'img/food/r01.jpg', item: 'r01', cta: '来一份', tag: '今日主推',
    title: '黑椒牛柳饭', sub: '现炒牛柳 + 时蔬，出锅 8 分钟送到工位'
  },
  {
    img: 'img/food/d01.jpg', item: 'd01', cta: '点一杯', tag: '咖啡季 · 第二杯半价',
    title: '生椰拿铁 13 元', sub: '现磨浓缩 + 厚椰乳，下午三点的续命水'
  },
  {
    img: 'img/food/n01.jpg', item: 'n01', cta: '来一碗', tag: '暖胃首选',
    title: '红烧牛肉面', sub: '手工拉面 + 大块牛腩，汤头熬足 6 小时'
  },
  {
    img: 'img/food/p02.jpg', item: 'p02', cta: '去拼单', tag: '四人拼单更划算',
    title: '超级至尊披萨', sub: '拼单人均 11 元，11:30 前下单不排队'
  }
];

const FOOD_CATALOG = [
  /* ---- 饭类 ---- */
  { id: 'r01', cat: 'rice', name: '黑椒牛柳饭', desc: '现炒牛柳 + 时蔬 + 米饭', price: 19, old: 22, kcal: 680, icon: '🍱', sold: 1280, good: 98, tag: '人气 No.1', spicy: 1, size: 1 },
  { id: 'r02', cat: 'rice', name: '香菇滑鸡饭', desc: '土鸡腿肉 + 香菇 + 青菜', price: 15, old: 0, kcal: 620, icon: '🍗', sold: 860, good: 96, spicy: 1, size: 1 },
  { id: 'r03', cat: 'rice', name: '番茄炒蛋盖饭', desc: '经典家常，酸甜下饭', price: 12, old: 0, kcal: 540, icon: '🍅', sold: 1540, good: 97, tag: '轻负担', size: 1 },
  { id: 'r04', cat: 'rice', name: '照烧鸡腿饭', desc: '日式照烧汁 + 温泉蛋', price: 18, old: 20, kcal: 660, icon: '🍛', sold: 720, good: 95, size: 1 },
  { id: 'r05', cat: 'rice', name: '咖喱牛肉饭', desc: '慢炖牛腩 + 咖喱土豆', price: 20, old: 0, kcal: 720, icon: '🍛', sold: 640, good: 96, spicy: 2, size: 1 },
  { id: 'r06', cat: 'rice', name: '梅菜扣肉饭', desc: '客家梅干菜 + 五花肉', price: 20, old: 0, kcal: 780, icon: '🍚', sold: 510, good: 94, size: 1 },
  { id: 'r07', cat: 'rice', name: '双拼烧腊饭', desc: '叉烧 + 烧鸭 + 油菜', price: 22, old: 26, kcal: 760, icon: '🍖', sold: 480, good: 97, size: 1 },
  { id: 'r08', cat: 'rice', name: '菌菇素斋饭', desc: '五种菌菇 + 糙米饭', price: 14, old: 0, kcal: 420, icon: '🍄', sold: 360, good: 93, tag: '素食', size: 1 },

  /* ---- 面食 ---- */
  { id: 'n01', cat: 'noodle', name: '红烧牛肉面', desc: '手工拉面 + 大块牛腩', price: 17, old: 20, kcal: 720, icon: '🍜', sold: 1120, good: 98, spicy: 1, size: 1 },
  { id: 'n02', cat: 'noodle', name: '酸辣粉', desc: '红薯粉 + 花生碎 + 香菜', price: 11, old: 0, kcal: 480, icon: '🍲', sold: 980, good: 96, spicy: 2 },
  { id: 'n03', cat: 'noodle', name: '三鲜馄饨', desc: '鲜虾猪肉馅，汤头清甜', price: 14, old: 0, kcal: 420, icon: '🥟', sold: 760, good: 97 },
  { id: 'n04', cat: 'noodle', name: '武汉热干面', desc: '芝麻酱 + 萝卜干 + 葱花', price: 10, old: 0, kcal: 520, icon: '🍝', sold: 890, good: 95, spicy: 1 },
  { id: 'n05', cat: 'noodle', name: '番茄鸡蛋面', desc: '现煮番茄汤底', price: 12, old: 0, kcal: 460, icon: '🍜', sold: 680, good: 94 },
  { id: 'n06', cat: 'noodle', name: '油泼扯面', desc: '宽面 + 辣椒面 + 热油', price: 14, old: 0, kcal: 610, icon: '🍝', sold: 540, good: 96, spicy: 3 },
  { id: 'n07', cat: 'noodle', name: '猪脚饭拌面', desc: '卤猪脚 + 手工面', price: 19, old: 0, kcal: 740, icon: '🍜', sold: 420, good: 95 },
  { id: 'n08', cat: 'noodle', name: '冬阴功海鲜粉', desc: '酸辣泰式汤底 + 鲜虾', price: 21, old: 24, kcal: 560, icon: '🍤', sold: 310, good: 94, spicy: 3 },

  /* ---- 炒菜 ---- */
  { id: 'c01', cat: 'dish', name: '宫保鸡丁', desc: '花生米 + 干辣椒，下饭', price: 17, old: 0, kcal: 520, icon: '🥘', sold: 930, good: 97, spicy: 2 },
  { id: 'c02', cat: 'dish', name: '鱼香肉丝', desc: '木耳笋丝，酸甜微辣', price: 16, old: 0, kcal: 480, icon: '🥘', sold: 870, good: 96, spicy: 1 },
  { id: 'c03', cat: 'dish', name: '糖醋里脊', desc: '外酥里嫩，酸甜口', price: 19, old: 0, kcal: 590, icon: '🍖', sold: 760, good: 95, tag: '同事推荐' },
  { id: 'c04', cat: 'dish', name: '麻婆豆腐', desc: '嫩豆腐 + 牛肉末', price: 13, old: 0, kcal: 380, icon: '🍲', sold: 1020, good: 97, spicy: 2 },
  { id: 'c05', cat: 'dish', name: '清炒时蔬', desc: '当日新鲜绿叶菜', price: 8, old: 0, kcal: 160, icon: '🥬', sold: 1240, good: 96 },
  { id: 'c06', cat: 'dish', name: '干锅花菜', desc: '腊肉 + 花菜，锅气足', price: 15, old: 0, kcal: 420, icon: '🥦', sold: 560, good: 94, spicy: 2 },
  { id: 'c07', cat: 'dish', name: '红烧排骨', desc: '冰糖上色，软烂脱骨', price: 22, old: 26, kcal: 640, icon: '🍖', sold: 480, good: 97 },
  { id: 'c08', cat: 'dish', name: '蒜蓉西兰花', desc: '少油快炒，健身友好', price: 10, old: 0, kcal: 180, icon: '🥦', sold: 690, good: 95, tag: '低脂' },
  { id: 'c09', cat: 'dish', name: '水煮牛肉', desc: '麻辣鲜香，配米饭', price: 24, old: 0, kcal: 680, icon: '🌶️', sold: 390, good: 96, spicy: 3 },
  { id: 'c10', cat: 'dish', name: '地三鲜', desc: '茄子土豆青椒', price: 14, old: 0, kcal: 460, icon: '🍆', sold: 620, good: 93 },

  /* ---- 汉堡 ---- */
  { id: 'h01', cat: 'burger', name: '双层芝士牛堡', desc: '两片牛肉 + 双芝士', price: 22, old: 26, kcal: 780, icon: '🍔', sold: 640, good: 96, size: 1 },
  { id: 'h02', cat: 'burger', name: '香辣鸡腿堡', desc: '整块鸡腿肉，微辣', price: 16, old: 0, kcal: 620, icon: '🍔', sold: 820, good: 95, spicy: 2 },
  { id: 'h03', cat: 'burger', name: '培根蛋堡', desc: '培根 + 煎蛋 + 生菜', price: 19, old: 0, kcal: 660, icon: '🥓', sold: 410, good: 94 },
  { id: 'h04', cat: 'burger', name: '鳕鱼堡', desc: '深海鳕鱼排 + 塔塔酱', price: 18, old: 0, kcal: 540, icon: '🐟', sold: 330, good: 93 },
  { id: 'h05', cat: 'burger', name: '植物肉堡', desc: '零胆固醇植物蛋白', price: 20, old: 0, kcal: 480, icon: '🌱', sold: 210, good: 92, tag: '素食' },
  { id: 'h06', cat: 'burger', name: '鸡排大亨', desc: '现炸鸡排 + 芝士片', price: 15, old: 0, kcal: 700, icon: '🍗', sold: 560, good: 95 },
  { id: 'h07', cat: 'burger', name: '墨西哥卷', desc: '牛肉 + 玉米 + 莎莎酱', price: 20, old: 0, kcal: 580, icon: '🌯', sold: 280, good: 94, spicy: 2 },

  /* ---- 披萨 ---- */
  { id: 'p01', cat: 'pizza', name: '玛格丽特披萨', desc: '番茄 + 马苏里拉 + 罗勒', price: 32, old: 38, kcal: 860, icon: '🍕', sold: 320, good: 96, size: 1 },
  { id: 'p02', cat: 'pizza', name: '超级至尊披萨', desc: '牛肉粒 + 培根 + 青椒', price: 41, old: 0, kcal: 1120, icon: '🍕', sold: 260, good: 97, size: 1 },
  { id: 'p03', cat: 'pizza', name: '夏威夷风情', desc: '菠萝 + 火腿，甜咸党', price: 36, old: 0, kcal: 980, icon: '🍍', sold: 190, good: 92, size: 1 },
  { id: 'p04', cat: 'pizza', name: '榴莲芝士披萨', desc: '金枕榴莲果肉', price: 44, old: 0, kcal: 1040, icon: '🍕', sold: 150, good: 95, size: 1 },
  { id: 'p05', cat: 'pizza', name: '黑椒牛肉披萨', desc: '黑椒汁 + 洋葱丝', price: 38, old: 0, kcal: 1000, icon: '🍕', sold: 210, good: 96, spicy: 1, size: 1 },
  { id: 'p06', cat: 'pizza', name: '四芝士披萨', desc: '四种芝士拉丝', price: 39, old: 0, kcal: 1080, icon: '🧀', sold: 170, good: 94, size: 1 },

  /* ---- 饮品（咖啡吧按瑞幸的菜单结构铺：生椰/厚乳/果咖/轻乳茶/瑞纳冰） ---- */
  { id: 'd01', cat: 'drink', name: '生椰拿铁', desc: '现磨浓缩 + 厚椰乳', price: 13, old: 15, kcal: 210, icon: '🥤', sold: 1860, good: 98, tag: '下午必备', size: 1 },
  { id: 'd02', cat: 'drink', name: '美式咖啡', desc: '深烘豆，微苦回甘', price: 8, old: 0, kcal: 5, icon: '☕', sold: 1420, good: 97, size: 1 },
  { id: 'd03', cat: 'drink', name: '桂花乌龙', desc: '冷萃茶底 + 桂花蜜', price: 10, old: 0, kcal: 90, icon: '🧋', sold: 980, good: 96, size: 1 },
  { id: 'd04', cat: 'drink', name: '鲜榨橙汁', desc: '4 个橙子现榨，无糖', price: 12, old: 0, kcal: 120, icon: '🍊', sold: 760, good: 97, tag: '维C', size: 1 },
  { id: 'd05', cat: 'drink', name: '珍珠奶茶', desc: '黑糖珍珠 + 鲜奶', price: 14, old: 0, kcal: 380, icon: '🧋', sold: 1180, good: 95, size: 1 },
  { id: 'd06', cat: 'drink', name: '柠檬气泡水', desc: '零糖零卡，解腻', price: 8, old: 0, kcal: 0, icon: '🍋', sold: 640, good: 94, size: 1 },
  { id: 'd07', cat: 'drink', name: '热豆乳', desc: '现磨黄豆，暖胃', price: 7, old: 0, kcal: 150, icon: '🥛', sold: 520, good: 96 },
  { id: 'd08', cat: 'drink', name: '杨枝甘露', desc: '芒果 + 西柚 + 西米', price: 15, old: 0, kcal: 320, icon: '🥭', sold: 880, good: 97, size: 1 },
  { id: 'd09', cat: 'drink', name: '无糖气泡美式', desc: '气泡 + 双份浓缩', price: 11, old: 0, kcal: 8, icon: '☕', sold: 430, good: 95, tag: '0 糖', size: 1 },
  { id: 'd10', cat: 'drink', name: '厚乳拿铁', desc: '现磨浓缩 + 厚牛乳，奶香厚', price: 15, old: 18, kcal: 250, icon: '🥛', sold: 1580, good: 98, tag: '门店销冠', size: 1 },
  { id: 'd11', cat: 'drink', name: '酱香拿铁', desc: '53° 酱香风味厚奶 + 浓缩', price: 19, old: 0, kcal: 320, icon: '🍶', sold: 960, good: 96, tag: '联名', size: 1 },
  { id: 'd12', cat: 'drink', name: '椰云拿铁', desc: '椰浆云顶 + 双份浓缩', price: 16, old: 0, kcal: 260, icon: '🥥', sold: 1240, good: 97, size: 1 },
  { id: 'd13', cat: 'drink', name: '橙 C 美式', desc: '鲜橙汁打底 + 冷萃', price: 13, old: 16, kcal: 120, icon: '🍊', sold: 1350, good: 97, tag: '维C', size: 1 },
  { id: 'd14', cat: 'drink', name: '柚 C 美式', desc: '红西柚 + 冷萃，微苦清爽', price: 13, old: 0, kcal: 110, icon: '🍊', sold: 880, good: 96, size: 1 },
  { id: 'd15', cat: 'drink', name: '陨石拿铁', desc: '黑糖珍珠 + 冰拿铁', price: 17, old: 0, kcal: 340, icon: '🧋', sold: 760, good: 95, size: 1 },
  { id: 'd16', cat: 'drink', name: '丝绒拿铁', desc: '丝绒奶盖，入口顺滑', price: 16, old: 0, kcal: 280, icon: '☕', sold: 690, good: 96, size: 1 },
  { id: 'd17', cat: 'drink', name: '桂花拿铁', desc: '桂花糖浆 + 拿铁，秋天味', price: 15, old: 0, kcal: 240, icon: '🌼', sold: 840, good: 97, tag: '秋日限定', size: 1 },
  { id: 'd18', cat: 'drink', name: '生椰丝绒拿铁', desc: '双倍椰乳 + 丝绒奶盖', price: 17, old: 0, kcal: 300, icon: '🥥', sold: 620, good: 96, size: 1 },
  { id: 'd19', cat: 'drink', name: '冰吸生椰拿铁', desc: '冰感椰乳，凉到喉咙', price: 16, old: 0, kcal: 210, icon: '🧊', sold: 540, good: 95, size: 1 },
  { id: 'd20', cat: 'drink', name: '山茶花拿铁', desc: '山茶花风味糖浆 + 拿铁', price: 17, old: 0, kcal: 250, icon: '🌺', sold: 480, good: 96, size: 1 },
  { id: 'd21', cat: 'drink', name: '茉莉花香轻乳茶', desc: '茉莉绿茶 + 轻乳，三分糖', price: 14, old: 0, kcal: 180, icon: '🍵', sold: 920, good: 97, tag: '轻负担', size: 1 },
  { id: 'd22', cat: 'drink', name: '抹茶瑞纳冰', desc: '宇治抹茶 + 冰沙 + 奶盖', price: 18, old: 0, kcal: 330, icon: '🍵', sold: 610, good: 96, size: 1 },
  { id: 'd23', cat: 'drink', name: '卡布奇诺瑞纳冰', desc: '咖啡冰沙 + 绵密奶泡', price: 18, old: 0, kcal: 350, icon: '🥤', sold: 520, good: 95, size: 1 },
  { id: 'd24', cat: 'drink', name: '碧螺知春拿铁', desc: '碧螺春茶底 + 浓缩', price: 17, old: 0, kcal: 220, icon: '🍃', sold: 380, good: 95, size: 1 },
  { id: 'd25', cat: 'drink', name: '西柚茉莉茶', desc: '西柚粒 + 茉莉绿茶，0 脂', price: 12, old: 0, kcal: 90, icon: '🍹', sold: 450, good: 94, tag: '0 脂', size: 1 },

  /* ---- 小吃 ---- */
  { id: 's01', cat: 'snack', name: '黄金薯条', desc: '现炸粗薯，配番茄酱', price: 8, old: 0, kcal: 320, icon: '🍟', sold: 1560, good: 96, size: 1 },
  { id: 's02', cat: 'snack', name: '盐酥鸡', desc: '九层塔 + 椒盐', price: 13, old: 0, kcal: 420, icon: '🍗', sold: 890, good: 97, spicy: 1 },
  { id: 's03', cat: 'snack', name: '鸡米花', desc: '一口一个，外酥里嫩', price: 11, old: 0, kcal: 380, icon: '🍗', sold: 760, good: 95 },
  { id: 's04', cat: 'snack', name: '烤肠', desc: '台式香肠，现烤', price: 6, old: 0, kcal: 240, icon: '🌭', sold: 1240, good: 94 },
  { id: 's05', cat: 'snack', name: '关东煮组合', desc: '8 串 + 高汤', price: 14, old: 0, kcal: 300, icon: '🍢', sold: 680, good: 96, tag: '加班救星' },
  { id: 's06', cat: 'snack', name: '手抓饼', desc: '加蛋加肠，现做', price: 9, old: 0, kcal: 460, icon: '🥞', sold: 920, good: 95 },
  { id: 's07', cat: 'snack', name: '炸鸡翅', desc: '三只装，微辣', price: 14, old: 0, kcal: 400, icon: '🍗', sold: 540, good: 96, spicy: 2 },
  { id: 's08', cat: 'snack', name: '爆米花', desc: '焦糖味，观影必备', price: 7, old: 0, kcal: 280, icon: '🍿', sold: 320, good: 93 },

  /* ---- 轻食 ---- */
  { id: 'l01', cat: 'light', name: '鸡胸藜麦沙拉', desc: '低脂高蛋白，健身党首选', price: 20, old: 0, kcal: 320, icon: '🥗', sold: 860, good: 97, tag: '健身推荐' },
  { id: 'l02', cat: 'light', name: '牛油果三明治', desc: '全麦吐司 + 牛油果 + 蛋', price: 16, old: 0, kcal: 380, icon: '🥪', sold: 640, good: 96 },
  { id: 'l03', cat: 'light', name: '三文鱼沙拉碗', desc: '烟熏三文鱼 + 时蔬', price: 27, old: 0, kcal: 340, icon: '🐟', sold: 380, good: 96 },
  { id: 'l04', cat: 'light', name: '希腊酸奶碗', desc: '酸奶 + 莓果 + 坚果', price: 15, old: 0, kcal: 260, icon: '🍨', sold: 520, good: 95, tag: '低糖' },
  { id: 'l05', cat: 'light', name: '全麦鸡肉卷', desc: '全麦饼 + 鸡胸 + 生菜', price: 17, old: 0, kcal: 360, icon: '🌯', sold: 460, good: 94 },
  { id: 'l06', cat: 'light', name: '烤时蔬拼盘', desc: '六种蔬菜，橄榄油', price: 14, old: 0, kcal: 180, icon: '🥦', sold: 320, good: 93, tag: '素食' },
  { id: 'l07', cat: 'light', name: '藜麦鸡肉饭', desc: '糙米 + 藜麦 + 鸡胸', price: 22, old: 0, kcal: 420, icon: '🍚', sold: 410, good: 96 },

  /* ---- 汤粥 ---- */
  { id: 't01', cat: 'soup', name: '皮蛋瘦肉粥', desc: '慢熬两小时，米油浓', price: 10, old: 0, kcal: 260, icon: '🥣', sold: 760, good: 97 },
  { id: 't02', cat: 'soup', name: '番茄蛋花汤', desc: '开胃解腻', price: 6, old: 0, kcal: 90, icon: '🍲', sold: 1120, good: 95 },
  { id: 't03', cat: 'soup', name: '玉米排骨汤', desc: '清甜，真材实料', price: 12, old: 0, kcal: 220, icon: '🌽', sold: 540, good: 96 },
  { id: 't04', cat: 'soup', name: '南瓜小米粥', desc: '养胃早餐首选', price: 7, old: 0, kcal: 180, icon: '🎃', sold: 680, good: 95 },
  { id: 't05', cat: 'soup', name: '酸辣汤', desc: '木耳豆腐，微辣', price: 7, old: 0, kcal: 140, icon: '🍲', sold: 460, good: 93, spicy: 2 },
  { id: 't06', cat: 'soup', name: '菌菇鸡汤', desc: '老母鸡 + 四种菌菇', price: 14, old: 0, kcal: 240, icon: '🍗', sold: 380, good: 97 },

  /* ---- 甜品 ---- */
  { id: 'w01', cat: 'sweet', name: '提拉米苏', desc: '意式经典，含咖啡酒', price: 15, old: 0, kcal: 320, icon: '🍰', sold: 620, good: 97 },
  { id: 'w02', cat: 'sweet', name: '芒果班戟', desc: '薄皮 + 鲜奶油 + 芒果', price: 14, old: 0, kcal: 280, icon: '🥭', sold: 540, good: 96 },
  { id: 'w03', cat: 'sweet', name: '蛋挞', desc: '葡式千层，两个装', price: 8, old: 0, kcal: 240, icon: '🥧', sold: 980, good: 96 },
  { id: 'w04', cat: 'sweet', name: '红豆双皮奶', desc: '水牛奶，口感嫩滑', price: 12, old: 0, kcal: 260, icon: '🍮', sold: 460, good: 95 },
  { id: 'w05', cat: 'sweet', name: '巧克力布朗尼', desc: '70% 黑巧，微苦', price: 13, old: 0, kcal: 340, icon: '🍫', sold: 380, good: 94 },
  { id: 'w06', cat: 'sweet', name: '桂花酒酿圆子', desc: '温热，暖胃甜汤', price: 10, old: 0, kcal: 220, icon: '🍡', sold: 320, good: 95 }
];

/* 园区动态的标签（发布时可选） */
const FEED_TAGS = ['健身', '食堂', '提醒', '失物', '建议', '闲聊'];

/* =========================================================================
   语音助手 · 时段推测规则
   —— 只做"猜你可能要做什么"的建议，点不点、做什么仍由使用者决定
   ========================================================================= */
const VOICE_RULES = [
  {
    from: 6, to: 9.5, label: '早上',
    guess: '刚打完卡，先垫垫肚子？',
    items: [
      { icon: '🥣', title: '食堂早餐还热着', desc: '皮蛋瘦肉粥 + 蛋挞，7:00-9:00 供应', to: '/food', act: 'food' },
      { icon: '⏱️', title: '确认一下打卡', desc: '你今天 08:56 已打卡', to: '/punch' },
      { icon: '📅', title: '看今天的安排', desc: '3 个会议 · 1 个待审批', to: '/meeting' }
    ]
  },
  {
    from: 10.5, to: 13.5, label: '中午',
    guess: '忙了一上午，该吃饭了',
    items: [
      { icon: '🍱', title: '今日食堂爆款', desc: '黑椒牛柳饭 · 1280 人点过', to: '/food?kw=黑椒牛柳饭', hot: 1 },
      { icon: '🥤', title: '顺手来杯饮品', desc: '生椰拿铁 / 鲜榨橙汁，配餐刚好', to: '/food?tab=drink&kw=咖啡' },
      { icon: '🏃', title: '午休去动一动', desc: '有氧间 12:00 时段还空着', to: '/gym' }
    ]
  },
  {
    from: 13.5, to: 15, label: '午后',
    guess: '午后容易犯困，来点提神的？',
    items: [
      { icon: '☕', title: '来杯美式', desc: '10 元，5 分钟送到工位', to: '/food?tab=drink&kw=咖啡' },
      { icon: '💆', title: '肩颈有点僵？', desc: '理疗室 15:00 还有空位', to: '/massage' },
      { icon: '📦', title: '有快递没取', desc: 'B1 驿站 2 件待取', to: '/express' }
    ]
  },
  {
    from: 15, to: 18, label: '下午',
    guess: '快到下班点了，收个尾？',
    items: [
      { icon: '📝', title: '还有 1 个审批待处理', desc: '请假申请等你确认', to: '/leave' },
      { icon: '🏋️', title: '今晚练哪一间', desc: '力量间 18:00 已被约，有氧间还空', to: '/gym' },
      { icon: '🚌', title: '班车 18:10 发车', desc: '1 号线还有 12 个座', to: '/bus' }
    ]
  },
  {
    from: 18, to: 21, label: '傍晚',
    guess: '下班了，先吃饭还是先运动？',
    items: [
      { icon: '🍜', title: '晚餐推荐', desc: '红烧牛肉面 · 今日现熬汤底', to: '/food?kw=牛肉面' },
      { icon: '🏋️', title: '约一间健身房', desc: '3F 还有 3 间房可约', to: '/gym' },
      { icon: '🤖', title: '让机器人送份饭', desc: 'T1 配送车 8 分钟到工位', to: '/robot' }
    ]
  },
  {
    from: 21, to: 24, label: '晚上',
    guess: '还在加班？注意别太晚',
    items: [
      { icon: '🍢', title: '夜宵还开着', desc: '关东煮组合 17 元，20:00 后供应', to: '/food', hot: 1 },
      { icon: '🚕', title: '叫辆车回家', desc: '园区北门上车更快', to: '/bus' },
      { icon: '🌙', title: '记得打卡下班', desc: '今天还没打下班卡', to: '/punch' }
    ]
  },
  {
    from: 0, to: 6, label: '深夜',
    guess: '这个点还在公司，辛苦了',
    items: [
      { icon: '🍢', title: '来点热的', desc: '夜宵窗口还开着', to: '/food' },
      { icon: '🚕', title: '叫车回家', desc: '夜间打车可报销', to: '/bus' },
      { icon: '💤', title: '明天 9:30 有会', desc: '别忘了', to: '/meeting' }
    ]
  }
];
