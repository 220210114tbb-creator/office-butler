/* =========================================================================
   办公小管家 · 情感树洞（EAP 匿名倾听）  V2.3
   -------------------------------------------------------------------------
   这一版把「话术模板」拆成四层，各管一件事：

     ① 人格层 PERSONA  —— 她是谁。知遥，四十上下，做过几年 HR，后来做员工陪伴。
                          沉稳、温柔、有分寸、有生活感，不卖萌不讨好不煽情。
     ② 情绪层 analyze  —— 每轮先判断：情绪类型 / 强度 0~3 / 表达意愿 / 她此刻该做什么
                          （倾听·安慰·陪伴·梳理·建议），再决定回复多长。
     ③ 记忆层 recall   —— 记住这轮聊天里的人物、事件、时间，代词能接上，
                          问过的问题不再问，没聊完的话题会主动回去。
     ④ 语言层 compose  —— 按情绪选结构（先问后接 / 接住即止 / 接住+映照+一问），
                          句子从语料池里挑且不重复，带语气词、停顿、偶尔幽默和不同意见。

   底线（写死的，不靠"自觉"）：
     · 一段自然对话，不列清单、不加标题、不用 Markdown
     · 一次最多一个问号；连续两轮开口提问后，第三轮只回应不追问
     · 不说"你应该 / 这没什么 / 想开点 / 别想太多 / 我理解你的感受"
     · 不诊断、不建议用药、不替代专业咨询、不打听身份信息
     · 出现自伤/自杀/伤人/严重绝望 → 切固定安全流程，给可拨号渠道

   语音：成熟知性中低音（基频 0.84~0.88），六种语气各自的语速与停顿，
        逐片朗读、语尾下行、情绪词加重；深夜自动降强度。
   ========================================================================= */

var Treehole = (function () {
  'use strict';

  /* ============================================================ 人工支持渠道 */
  var HOTLINES = [
    { n: '企业 EAP 24 小时热线', t: '400-820-1234', tel: '4008201234', tip: '公司付费，可匿名，可要求不上报' },
    { n: '全国心理援助热线', t: '12356', tel: '12356', tip: '国家卫健委开通，24 小时' },
    { n: '如果有立即危险', t: '120 / 110', tel: '120', tip: '先保证人身安全，再联系热线' }
  ];

  /* ============================================================ ① 人格层
     人格不是一段 prompt，而是几个可调的旋钮 + 一批"她真的会这么说"的口头语。
     旋钮影响生成概率，口头语是她说话的手感。 */
  var PERSONA = {
    name: '知遥',
    called: '知姐',              // 用户怎么叫她
    age: 40,
    temper: {
      warmth: 0.82,              // 温度：先接情绪再加分析
      humor: 0.16,               // 幽默：只在轻松语境冒头
      pause: 0.42,               // 停顿：句首"嗯……"式的沉吟
      pushback: 0.18,            // 不同意见：不无条件顺着
      granular: 0.55             // 具体化：把模糊的话往下问一层
    },
    // 她的口头语：只在合适位置插，不堆砌
    pre: ['嗯', '嗯……', '唉', '说实话', '你别说', '也是', '懂了'],
    // 她不会说的话（兜底替换）
    banned: ['这没什么', '想开点', '别想太多', '多大点事', '不至于',
      '我理解你的感受', '很高兴为你服务', '还有什么可以帮',
      '一切都会好起来', '请不要难过']
  };

  /* ============================================================ ② 情绪层词库
     每类给：接住 / 映照（讲机制，不复读原话）/ 追问 / 建议 / 站队 / 陪伴
     tone 决定语音语气与顶部状态字。 */
  var SETS = {
    tired: {
      id: 'tired', label: '疲惫', tone: 'comfort', state: '陪着你，不催',
      kw: ['累', '疲', '撑不住', '没力气', '精疲力尽', '熬夜', '加班到', '扛不住', '透支', '困',
        '顶不住', 'burnout', '卷不动', '早起', '睡不够', '麻木',
        '请假', '不想上班', '起不来', '不想动', '头疼', '头痛', '不舒服', '失眠', '睡不着觉',
        '胃疼', '胃', '肩', '腰', '眼睛干', '感冒', '生病', '没精神', '缓不过来'],
      hold: [
        '听着就是真的累了，不是嘴上抱怨那种累。',
        '这种累我听得出来，是那种连话都懒得多说的累。',
        '嗯……你这是绷了太久，一下子松不下来。',
        '累到这个份上，还能坐在这儿跟我说两句，已经不容易了。'
      ],
      reflect: [
        '人一直绷着，最先坏掉的不是身体，是"想休息"这个念头——它会先消失。',
        '累到一定程度，休息也变成一件要安排的事，这就很荒谬了。',
        '长期缺觉的人，情绪会比平时薄一层，一点小事就能戳破，这跟性格没关系。'
      ],
      probe: [
        '这个月有几天是准点走的？',
        '最近一次睡到自然醒，是什么时候了？',
        '是活儿太多，还是心里一直放不下？',
        '今晚还得接着干吗？'
      ],
      advise: [
        '真要缓，别想着一次补回来。今晚先把最小的一件砍掉——那条可以明天回的消息，就别回了。',
        '如果整块休息一时半会腾不出来，就守住睡觉这一件。别的都可以将就，这个不行。'
      ],
      stand: ['说句实在的，累成这样还要求自己"状态好一点"，本身就有点苛刻了。'],
      company: ['不用说话也行，我在这儿待着。']
    },

    anxious: {
      id: 'anxious', label: '焦虑', tone: 'listen', state: '在听，慢慢说',
      kw: ['焦虑', '担心', '害怕', '紧张', '不安', '慌', '睡不着', '失眠', '心慌', '压力大', '压力好大',
        '压得', '前途', '裁员', '绩效', '考核', 'KPI', 'OKR', '万一', '来不及'],
      hold: [
        '心里一直悬着的时候，最难熬。',
        '这种等一个结果的感觉，比结果本身还磨人。',
        '嗯，能感觉到你这几天脑子没停过。',
        '悬着的事最占地方，什么都不做也在耗。'
      ],
      reflect: [
        '脑子停不下来，往往不是因为事多，是因为事不定。',
        '人一焦虑就会反复推演，可推演出来的十个版本里，九个不会发生。',
        '真正压人的通常不是那件事，是"我控制不了它"这件事。'
      ],
      probe: [
        '现在最放不下的是哪一件？',
        '这些担心里，有几件是你真能左右的？',
        '如果明天就出结果，你打算怎么办？'
      ],
      advise: [
        '要不把它拆一下：哪些是你这几天能动的，哪些只能等。能动的先动一件，等的就先放着。',
        '与其在脑子里过十遍，不如把最坏的那个结果写下来——写出来通常会小一圈。'
      ],
      stand: ['不过有句话我得说，你现在这个紧张程度，已经超过这件事本身该占的分量了。'],
      company: ['先别急着解决，坐一会儿也行。']
    },

    low: {
      id: 'low', label: '委屈低落', tone: 'comfort', state: '陪着你',
      kw: ['难过', '低落', '想哭', '哭', '委屈', '失落', '没意思', '提不起劲', '丧', '压抑',
        '郁闷', '沮丧', '不想说话', '空', '难受', '心里堵', '憋',
        '当着', '难堪', '丢脸', '下不来台', '抬不起头', '没面子'],
      hold: [
        '听着就不好受，这事儿搁谁身上都堵。',
        '嗯……这种委屈，说出来都要费点劲。',
        '能感觉到你心里那块是沉的。',
        '这事儿是真的让人难受，不用先替它找理由。'
      ],
      reflect: [
        '委屈最难受的地方，是它常常没法明说——说重了显得计较，说轻了没人当回事。',
        '人被伤到的时候，第一反应往往不是生气，是先愣住，回头才一点点疼起来。',
        '有些难受不需要理由成立才算数，你觉得难受，它就已经在了。'
      ],
      probe: [
        '这份情绪，跟人说过吗？',
        '是今天才这样的，还是有一阵子了？',
        '现在最想干的，是骂一顿还是哭一场？'
      ],
      advise: [
        '不急着好起来。今晚允许自己丧一会儿，别一边难受一边怪自己难受。',
        '如果实在憋得慌，找个能接住的人说一遍，哪怕只说三句。'
      ],
      stand: ['我先说一句，这事儿你不需要表现得"没事"，难受就是难受。'],
      company: ['不想说就歇着，我陪着。']
    },

    angry: {
      id: 'angry', label: '生气', tone: 'firm', state: '站你这边',
      kw: ['气愤', '生气', '气死', '火大', '受不了', '离谱', '凭什么', '不公平', '甩锅', '憋屈',
        '想骂', '讨厌', '烦死', '过分', '恶心', '欺负', '针对我', '欺负人'],
      hold: [
        '换我我也得火。',
        '这事儿确实离谱，你气得不冤。',
        '听着就憋屈，这口气确实咽不下去。',
        '嗯，这个反应我一点不意外。'
      ],
      reflect: [
        '有时候气的不是这件事，是那种"说了也没用"的无力感。',
        '人会在意才会气，你气成这样，说明这事儿对你是重要的。',
        '被不公平对待的时候，最难的是你还得继续配合，脸上不能有表情。'
      ],
      probe: [
        '最让你过不去的是哪一句？',
        '当时你回他了吗，还是忍下来了？',
        '这口气现在还在胸口顶着？'
      ],
      advise: [
        '先别急着去讲道理，气头上说的话容易被人拿去做文章。要不先把想说的写下来，明天再看要不要发。',
        '如果这事儿还得继续合作，那就把边界摆清楚一次，别攒着——攒到后面会一起爆。'
      ],
      stand: ['这话我说得直一点：就算你有不到位的地方，也不该被那样对待。'],
      company: ['想骂就骂，这儿没人给你记着。']
    },

    lonely: {
      id: 'lonely', label: '孤独', tone: 'comfort', state: '在这儿',
      kw: ['孤独', '寂寞', '没人', '一个人', '没人懂', '没人说', '孤立', '格格不入', '融不进去',
        '透明', '边缘', '插不上话'],
      hold: [
        '身边有人和有人懂，是两件事。',
        '那种被晾在一边的滋味，我懂。',
        '嗯，一个人扛久了，会觉得自己像个局外人。',
        '听着有点凉，这种孤单。'
      ],
      reflect: [
        '成年以后最难的一点是，大家都在忙，没人有空先问你一句"你还好吗"。',
        '不是你不会社交，是能接住你的那种关系，本来就少。',
        '孤独感常常不是因为没人，是因为在最想说话的那一刻，翻遍通讯录找不到一个能打的。'
      ],
      probe: [
        '身边有没有一个，哪怕只说一句也能听懂你的人？',
        '这种感觉是最近才有的，还是很久了？',
        '一个人的时候，你一般怎么过？'
      ],
      advise: [
        '不用逼自己广交朋友。先找一个能说上半句真话的人，一个就够。',
        '如果身边实在没有，那就先在这儿说。说出来至少不用自己一个人扛着。'
      ],
      stand: ['我不太会说"你还有我"这种话，但你现在说的这些，我是真在听。'],
      company: ['这儿不吵，你想待多久都行。']
    },

    selfblame: {
      id: 'selfblame', label: '自责', tone: 'warm', state: '想跟你说句公道话',
      kw: ['我的错', '怪我', '我不行', '没用', '废物', '失败', '拖累', '对不起', '后悔',
        '都是我', '不够好', '不配', '丢人', '蠢', '差劲', '能力不行', '做什么都不对',
        '怀疑自己', '我这种人', '是不是我不行', '没做好'],
      hold: [
        '你现在对自己挺狠的。',
        '嗯……听着你把所有账都算在自己头上了。',
        '这份自责，比事情本身还重。',
        '能感觉到你在反复回放那一段。'
      ],
      reflect: [
        '出事之后复盘，人最容易只看见自己的部分，因为别人的那部分你看不见。',
        '对自己要求高的人，一旦没做到，第一反应就是审判自己，这几乎是个条件反射。',
        '自我怀疑一旦开头，就会自动去找证据，找不到也会造一个出来。'
      ],
      probe: [
        '如果这话是你最好的朋友说给你听的，你会怎么回他？',
        '这件事里，真的全是你的部分吗？',
        '你现在骂自己的这句话，你会对着别人说吗？'
      ],
      advise: [
        '先别急着定性"我不行"。把这件事拆开看：哪些是判断失误，哪些是信息不够，哪些根本不由你。',
        '试着把"我搞砸了"换成"这件事我没做好"。差一个词，但重量差很多。'
      ],
      stand: ['我不太同意你对自己的这个评价。至少从你说的这些看，你是在认真负责的人。'],
      company: ['先不评判了，歇一会儿。']
    },

    lost: {
      id: 'lost', label: '迷茫', tone: 'listen', state: '陪你捋一捋',
      kw: ['迷茫', '不知道', '没方向', '意义', '要不要', '该不该', '选择', '纠结', '犹豫',
        '未来', '转行', '辞职', '留下', '走不走', '换工作', '换个工作', '跳槽'],
      hold: [
        '卡在这种路口，最耗人。',
        '嗯，这种反复权衡的状态，比做决定还累。',
        '两边都有舍不得的，才叫纠结。',
        '听起来你不是没想法，是不敢确定。'
      ],
      reflect: [
        '纠结往往不是没有答案，是两个答案都有你舍不得的东西。',
        '想不清楚的时候，缺的通常不是道理，是信息或者时间。',
        '人在做重大决定前会反复推翻自己，这不是软弱，是在认真。'
      ],
      probe: [
        '如果两边都不用管别人怎么看，你更想选哪个？',
        '你最怕失去的是什么？',
        '这件事你心里其实已经有倾向了吧？'
      ],
      advise: [
        '别急着选。先想一件事：三年后你希望自己在干什么，哪个选项离它更近。',
        '把两个选项各自最坏的结果写下来，看哪个你更能接受。答案常常在这儿。'
      ],
      stand: ['不过我得提醒一句，一直不选，本身也是一种选择，而且是代价不小的那种。'],
      company: ['想不清楚就先不想，脑子也需要喘口气。']
    },

    work: {
      id: 'work', label: '职场', tone: 'listen', state: '在听',
      kw: ['领导', '老板', '同事', '部门', '汇报', '会议', '会上', '项目', '客户', '甲方',
        '背锅', '同事关系', '职场', '升职', '调岗', '离职', '转正', '试用期', '站队', '汇报线',
        '开会', '批评', '当众', '针对', '穿小鞋', '边缘化', '抢功', '挨批', '点名',
        '工作', '上班', '下班', '工位', '周末也在'],
      hold: [
        '单位里这种事最磨人，因为躲不开。',
        '听着你在里面挺被动的。',
        '嗯，这种事说出来都费劲，还得每天照面。',
        '职场里最难的部分，常常不是事，是人和人之间那点分寸。'
      ],
      reflect: [
        '工作里最消耗的往往不是活儿，是那些说不清、又必须每天面对的关系。',
        '被误解又解释不清的时候，难的是你还得继续配合，脸上不能有情绪。',
        '我猜未必是能力的事。有时候就是位置不对，干得再多也没人看见。',
        '这种事最磨人的地方在于，你还得装作没受影响，第二天照常上班。'
      ],
      probe: [
        '这件事里，你最需要被谁理解？',
        '明天还得面对同样的场面吗？',
        '有没有一个同事，是你能说上话的？'
      ],
      advise: [
        '如果非解决不可，挑一次单独沟通，别在群里、别在会上。人一有观众就要面子。',
        '先分清这是一次性的冲突，还是长期的模式。一次性的忍一忍，模式性的就得想办法换位置。'
      ],
      stand: ['有一点我想说清楚：这不一定是你的问题，别急着往自己身上算。'],
      company: ['今天先不聊工作了，说点别的也行。']
    },

    family: {
      id: 'family', label: '家庭', tone: 'warm', state: '在听',
      kw: ['家里', '爸妈', '父母', '老公', '老婆', '对象', '男朋友', '女朋友', '孩子', '结婚',
        '催', '婆', '公公', '离婚', '家人', '妈', '爸', '亲戚'],
      hold: [
        '夹在中间最难受，两头都不是人。',
        '越亲近的人，话越容易说到心里去。',
        '嗯，家里的事最难办，因为不能不理。',
        '听着你在这件事里挺为难的。'
      ],
      reflect: [
        '家人的期待和你自己想要的生活，常常不在一条线上，这不是谁不讲理。',
        '越是亲近，越容易觉得"你应该懂我"，可偏偏最缺的就是那句话。',
        '家里的事一旦扯上"为你好"，就变得没法讲道理。'
      ],
      probe: [
        '这件事里，你最想守住的是什么？',
        '你有试过把你的感受说给他们听吗？',
        '如果不用顾着任何人，你想怎么安排？'
      ],
      advise: [
        '跟家里人说话，讲道理通常没用。不如讲感受："你这样说，我心里不好受"，比"你不该这样"管用。',
        '如果一时说不通，先守住底线，别急着说服。有些事只能靠时间。'
      ],
      stand: ['不过有句实话，家里人的出发点是一回事，让你难受是另一回事，这两件不用互相抵消。'],
      company: ['家里的事急不来，先放一放。']
    },

    calm: {
      id: 'calm', label: '平静', tone: 'warm', state: '在',
      kw: ['还好', '平静', '一般', '就那样', '没什么', '还行', '普通', '正常'],
      hold: [
        '嗯，那就不急着说什么。',
        '行，那咱们就随便聊聊。',
        '嗯，我在。',
        '"还好"这两个字，有时候背后东西不少。'
      ],
      reflect: [
        '不急着有情绪，也是一种状态。',
        '有时候平静不是没事，是事情还没找到出口。'
      ],
      probe: [
        '今天过得怎么样，从早上说起也行。',
        '最近有没有一件小事，让你心里动了一下？',
        '想聊点什么，还是就想待着？'
      ],
      advise: [],
      stand: [],
      company: ['那就这样待着，也行。']
    },

    positive: {
      id: 'positive', label: '轻松', tone: 'happy', state: '跟着你高兴',
      kw: ['开心', '高兴', '太好了', '成功', '顺利', '喜欢', '幸福', '感动', '松了口气',
        '搞定', '通过', '升职了', '成了', '赢了', '笑死', '哈哈',
        '好事', '终于', '夸', '表扬', '被夸', '过了', '顺'],
      hold: [
        '听着就替你高兴。',
        '这事儿听着就让人松一口气。',
        '嗯，这个我听着也舒服。',
        '不错啊，这值得说一遍。'
      ],
      reflect: [
        '好事也值得被认真说一遍，不用急着翻篇。',
        '开心的时刻说出来，会留得久一点。'
      ],
      probe: [
        '最让你开心的是哪一部分？',
        '这事儿你准备了多久？',
        '想跟谁说这个好消息？'
      ],
      advise: [],
      stand: [],
      company: ['难得的好心情，多待一会儿。']
    },

    neutral: {
      id: 'neutral', label: '未明说', tone: 'listen', state: '在听',
      kw: [],
      hold: [
        '嗯，我听到了。',
        '嗯……你说的这个，我得想一下。',
        '好，你说。',
        '嗯，接着说。'
      ],
      reflect: [
        '有些事一开始说不清楚也正常，它本来还没成形。',
        '话憋在心里放久了，会变得比事情本身还沉。'
      ],
      probe: [
        '这件事里，最让你难受的是哪一块？',
        '再具体一点，会是什么样子？',
        '这种感觉是最近才有的吗？'
      ],
      advise: [],
      stand: [],
      company: ['想到哪儿说到哪儿，不用有条理。']
    }
  };

  /* ============================================================ 场景细化
     同一类情绪在不同处境里，说法差很远。"被当众批评"和"活儿太多"都是难受，
     但接的话不能一样。命中场景就先说场景，再说情绪。 */
  var SCENE = [
    {
      id: 'public', types: ['work', 'angry', 'low', 'selfblame'],
      test: /(当众|当着|会上|公开|大家的面|所有人|点名|当面|一屋子)/,
      hold: [
        '当着一屋子人说你，这事儿换谁都下不来台。',
        '当着所有人的面被说，那种感觉比批评本身难受得多。',
        '这种场合最伤人，因为你还得坐在那儿听完。'
      ],
      reflect: [
        '当众被否定的那一刻，人大多是先愣住，等回过神来，已经在心里把自己骂了三遍。',
        '丢脸和做错是两件事，可在那个场合里，人很难分得开。',
        '真正难受的不是那几句话，是所有人都看着你的时候，你没法解释。'
      ],
      probe: [
        '当时屋里都是谁？',
        '你当时回他了吗，还是就那么听着？',
        '后来有人私下跟你说过话吗？'
      ]
    },
    {
      id: 'family_push', types: ['family', 'low', 'anxious', 'lost'],
      test: /(催婚|催我|相亲|逼我|为你好|再不找|年纪|该结婚|生孩子)/,
      hold: [
        '这种"都是为你好"的压力，最难拒绝。',
        '被家里这么催，反驳显得不懂事，不反驳又憋得慌。',
        '嗯，这话听多了，人是会烦的。'
      ],
      reflect: [
        '催的人往往觉得是在关心，被催的人听到的是"你现在这样不行"。',
        '这种事最难的地方是，你没法跟他们讲道理，一讲就成了顶嘴。',
        '他们担心的是你的以后，你要的是现在的日子能自己做主，两边其实没在说一件事。'
      ],
      probe: [
        '你跟他们说过自己的想法吗？',
        '每次说到这个，最后是怎么收场的？',
        '这件事上，你最不想让步的是哪一点？'
      ]
    },
    {
      id: 'overload', types: ['tired', 'anxious', 'low', 'work'],
      test: /(一件接一件|连着|堆在一起|同时|喘不上气|没停过|连轴|忙不完|压得|周末|没休息|还得)/,
      hold: [
        '事情一直追着人跑，最累的不是量，是看不见头。',
        '连周末都被占掉，这种累是回不了血的。',
        '嗯，压得喘不上气，这话不是夸张。',
        '一直这么转，人是会麻的。'
      ],
      reflect: [
        '事情堆在一起的时候，真正让人崩的不是量，是不知道先做哪个。',
        '一直有事情追着，人就会失去"停下来"的能力，哪怕空下来也松不开。',
        '这种时候效率其实已经不重要了，能撑住就不容易。'
      ],
      probe: [
        '这些事里，有哪一件是可以往后放的？',
        '最近有没有一天，是真的什么都没干的？',
        '现在是身体先扛不住，还是心里先扛不住？'
      ]
    }
  ];

  SCENE.push({
    id: 'body', types: ['tired', 'anxious', 'low'],
    test: /(头疼|头痛|不舒服|失眠|睡不着|胃|肩|腰|身体|生病|感冒|眼睛干|没精神)/,
    hold: [
      '身体先亮红灯了，这通常不是一天两天的事。',
      '都开始头疼了，这已经不是"有点累"的程度了。',
      '嗯……人扛不住的时候，身体往往比嘴先说实话。'
    ],
    reflect: [
      '长期睡不好，情绪会比平时薄一层，一点小事就能戳破，这跟性格没关系。',
      '身体比脑子诚实。它先喊停，多半是你心里已经撑了很久。',
      '这种时候休息不是奖励，是必需品，不用等忙完才配。'
    ],
    probe: [
      '这阵子有去医院看过吗？',
      '头疼一般什么时候最厉害？',
      '最近有没有一天是能早睡的？'
    ]
  });

  function matchScene(text, type) {
    for (var i = 0; i < SCENE.length; i++) {
      if (SCENE[i].types.indexOf(type) >= 0 && SCENE[i].test.test(text)) return SCENE[i];
    }
    return null;
  }

  /** 只在"还有没用过的"时返回，用完了返回空，交给主池兜底 */
  function pickFresh(arr, seed, ctx, key) {
    if (!arr || !arr.length) return '';
    var used = ctx.used[key] || (ctx.used[key] = {});
    var avail = [];
    for (var i = 0; i < arr.length; i++) if (!used[i]) avail.push(i);
    if (!avail.length) return '';
    var idx = avail[Math.floor(rnd(seed + 1) * avail.length) % avail.length];
    used[idx] = 1;
    return arr[idx];
  }

  /* 通用语块 */
  var OPEN_Q = [
    '今天怎么样？',
    '最近还好吗？',
    '这两天过得怎么样？'
  ];
  // "先问后接"——真人最常用的开场，比"我理解你"自然得多
  var PREQ = {
    work: ['怎么了，是最近工作上出了什么事，还是这种感觉已经持续一阵子了？',
      '是这一件事，还是最近一直这样？'],
    low: ['出什么事了？', '是今天发生的，还是积了一阵子？'],
    tired: ['是活儿太多，还是心里放不下？', '这阵子一直这样吗？'],
    angry: ['怎么说的？', '当时是什么情况？'],
    family: ['家里又提了？', '是谁说的？'],
    default: ['怎么了？', '是出什么事了吗？', '这是怎么开始的？']
  };
  // 陪伴句：不追问，只待着（用户沉默/不想说时用）
  var STAY = [
    '不想说就先不说，我在这儿。',
    '没事，慢慢来。',
    '那先歇会儿，不急着说。',
    '嗯，我知道。'
  ];
  // 收尾（道谢/结束）
  var THANKS = [
    '不用谢。能说出来，本身就已经在动这件事了。',
    '嗯，那今天就到这儿。别急着有结论，先去睡一觉。',
    '好。想接着说的时候，我还在这儿。'
  ];
  // 轻幽默：只在正向或平静、且强度低时冒头
  var HUMOR = [
    '这话要是被你们领导听见，估计得沉默三秒。',
    '听起来像那种电视剧里才有的情节，结果发生在现实里。',
    '这么一说，我都有点想替你叹口气。',
    '行，那今天算你赢了一回。'
  ];
  var SHORT_INPUT_HINT = [
    '嗯，我在。',
    '嗯。',
    '在听。'
  ];

  /* ============================================================ 风险识别 */
  var RISK_HIGH = ['自杀', '不想活', '活不下去', '活够了', '死了算了', '想死', '结束生命', '了结',
    '轻生', '自残', '割腕', '自伤', '跳楼', '跳下去', '吃安眠药', '一了百了', '伤害自己',
    '伤害他人', '杀了他', '想消失', '不如死', '活着没意义', '没有意义了', '解脱'];
  var RISK_SOFT = ['绝望', '没希望', '看不到头', '熬不下去', '崩溃', '撑不下去', '扛不下去', '没救了'];
  var NEG = ['不会', '不想', '没有', '从来没', '不是', '不至于', '怎么可能', '才不会'];

  function riskLevel(t) {
    var s = String(t || '');
    for (var i = 0; i < RISK_HIGH.length; i++) {
      var kw = RISK_HIGH[i], at = s.indexOf(kw);
      if (at < 0) continue;
      var pre = s.slice(Math.max(0, at - 4), at);
      var negated = NEG.some(function (n) { return pre.indexOf(n) >= 0; });
      if (negated && kw !== '不想活') continue;
      return 2;
    }
    for (var j = 0; j < RISK_SOFT.length; j++) if (s.indexOf(RISK_SOFT[j]) >= 0) return 1;
    return 0;
  }

  function crisisReply() {
    return '我听见了，你现在一定很难受，谢谢你愿意把这些说出来。'
      + '我很在意你现在的安全，也想认真跟你说：这种情况已经超出我能陪你的范围，需要更专业的人一起帮你。'
      + '如果你现在有伤害自己的念头，或者已经做了什么，请马上打 120，或者让身边的人陪着你，别一个人待着。'
      + '也可以打企业 EAP 的 24 小时热线 400-820-1234，或者全国心理援助热线 12356，都是免费的，可以匿名。'
      + '还有一件事我想跟你说清楚：如果你处在危险里，我不会替你保密到什么都不说，但只会按安全例外流程，交给能真正帮到你的人。';
  }

  function softRiskTail() {
    return '如果这种"看不到头"的感觉一直压着，其实可以找专业的人聊聊，EAP 热线 400-820-1234 是匿名的，不用报名字。';
  }

  /* ============================================================ 工具 */
  function rnd(n) {
    var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  /** 从池子里挑一条"这个会话里还没说过"的，避免连续两轮同一句 */
  function pick(arr, seed, ctx, key) {
    if (!arr || !arr.length) return '';
    if (!ctx || !key) return arr[Math.abs(seed) % arr.length];
    var used = ctx.used[key] || (ctx.used[key] = {});
    var avail = [];
    for (var i = 0; i < arr.length; i++) if (!used[i]) avail.push(i);
    if (!avail.length) {
      ctx.used[key] = used = {};
      for (var j = 0; j < arr.length; j++) avail.push(j);
    }
    var idx = avail[Math.floor(rnd(seed + 1) * avail.length) % avail.length];
    used[idx] = 1;
    return arr[idx];
  }

  function isNight() {
    var h = new Date().getHours();
    return h >= 22 || h < 6;
  }

  /* ============================================================ ③ 记忆层
     实体、事件、时间：只做"能接上话"的最小集合，不推断用户没说过的事。 */
  var ENT = [
    { k: 'leader', n: '领导', re: /(领导|老板|老大|上司|主管|总监|经理|boss)/i },
    { k: 'peer', n: '同事', re: /(同事|搭档|同组|组里|团队|下属|实习生)/ },
    { k: 'family', n: '家里人', re: /(我妈|妈妈|母亲|我爸|爸爸|父亲|家里|婆婆|公公|老人)/ },
    { k: 'partner', n: '另一半', re: /(老公|老婆|对象|男朋友|女朋友|爱人|先生|太太)/ },
    { k: 'child', n: '孩子', re: /(孩子|儿子|女儿|娃)/ },
    { k: 'client', n: '客户', re: /(客户|甲方|用户方)/ }
  ];
  var EVENT = [
    { k: 'meeting', n: '开会', re: /(开会|会议|会上|例会|周会|评审会)/ },
    { k: 'review', n: '汇报', re: /(汇报|述职|评审|答辩|述职会)/ },
    { k: 'project', n: '项目', re: /(项目|需求|方案|改稿|返工|第五版|版本来回)/ },
    { k: 'perf', n: '绩效', re: /(绩效|考核|KPI|OKR|评级|打分|末位)/ },
    { k: 'layoff', n: '裁员', re: /(裁员|优化|降本|缩编)/ },
    { k: 'ot', n: '加班', re: /(加班|通宵|996|周末也在|连轴)/ },
    { k: 'promo', n: '晋升', re: /(晋升|升职|加薪|调岗|转岗|offer)/ }
  ];
  var TIME_WORDS = ['今天', '昨天', '前天', '上周', '上个月', '最近', '这阵子', '一直', '半年', '一年'];

  function remember(text, ctx) {
    var s = text || '';
    ENT.concat(EVENT).forEach(function (e) {
      if (e.re.test(s)) {
        var dup = ctx.mem.some(function (m) { return m.k === e.k; });
        if (!dup) ctx.mem.push({ k: e.k, n: e.n, turn: ctx.turns });
        ctx.primary = e.n;
      }
    });
    TIME_WORDS.forEach(function (w) {
      if (s.indexOf(w) >= 0 && ctx.time !== w) ctx.time = w;
    });
    if (ctx.mem.length > 8) ctx.mem = ctx.mem.slice(-8);
  }

  /** 代词接续：用户说"他又说了"时，指回上一轮那个人 */
  function hasPronoun(s) {
    return /(他|她|他们|它|这人|那人|对方)/.test(s) && s.length <= 28;
  }

  /* ============================================================ ② 情绪判定 */
  function analyze(text, ctx) {
    var s = String(text || '');
    var bare = s.replace(/\s/g, '');
    var len = bare.length;

    var ex = (s.match(/[!！]/g) || []).length;
    var rep = /(.)\1{2,}/.test(s);
    var deg = /(特别|非常|超级|太|真的|极其|完全|一点都|根本|彻底|简直)/.test(s);
    var abso = /(永远|从来不|所有人|每次都|没人会|一定|从来)/.test(s);
    var dirty = /(他妈|tmd|傻逼|操|妈的|滚)/i.test(s);
    var negMany = (s.match(/(不|没|别)/g) || []).length;

    // 打分选情绪
    var best = 'neutral', bestScore = 0;
    Object.keys(SETS).forEach(function (k) {
      var set = SETS[k], score = 0;
      set.kw.forEach(function (w) {
        if (s.indexOf(w) >= 0) score += (w.length >= 2 ? 2 : 1);
      });
      // 职场/家庭类里的"领导""妈妈"多是背景，不是情绪本身，降一档
      if ((k === 'work' || k === 'family') && score > 0) score -= 1;
      if (score > bestScore) { bestScore = score; best = k; }
    });

    // 强度 0~3
    var it = 1;
    if (ex || rep) it++;
    if (deg || abso || dirty) it++;
    if (len > 70 && negMany >= 3) it++;
    if (len <= 8 && !deg) it = Math.min(it, 1);
    if (len <= 4) it = 0;
    it = Math.max(0, Math.min(3, it));

    // 表达意愿
    var lowWill = /(不想说|算了|没什么好说的|随便|懒得说|说不动|说不清)/.test(s) || len <= 6;

    // 想要什么
    var want = 'listen';
    if (/(就想吐槽|别分析|别说教|不用建议|只想说说|你别给我建议)/.test(s)) want = 'vent';
    else if (/(怎么办|该怎么|你觉得|能不能|要不要|是不是该|是不是应该|值不值得|给我点建议|帮我分析|我该不该|怎么弄|如何是好)/.test(s)) want = 'advice';
    else if (/(难受|想哭|撑不住|好累|委屈|抱抱|陪陪我|安慰)/.test(s)) want = 'comfort';

    // 长段落倾诉：多是"想被听完"，不是"想要方案"
    if (len > 80 && want === 'listen') want = 'vent';

    return {
      type: best,
      set: SETS[best],
      intensity: it,
      len: len,
      willing: lowWill ? 0 : (len > 40 ? 2 : 1),
      want: want,
      text: s
    };
  }

  /** 回复长度档 0=一句话 1=两句 2=三四句 3=多两句但要松 */
  function lengthFor(a, ctx) {
    if (a.willing === 0) return 0;
    if (a.want === 'vent') return a.len > 120 ? 2 : 3;
    if (a.want === 'advice') return 3;
    if (a.type === 'lost') return 3;
    if (a.type === 'tired' && a.intensity >= 2) return 1;
    if (a.intensity >= 2) return 2;
    if (a.len > 60) return 3;
    // 节奏：连续同一长度会像节拍器，抖一下
    if (ctx.lastLen === 2) return a.intensity >= 1 ? 2 : 1;
    return 2;
  }

  /* ============================================================ 上下文 */
  function newCtx(opts) {
    return {
      turns: 0,
      lastMood: '',
      lastLen: -1,
      lastStruct: '',
      askStreak: 0,       // 连续几轮以提问结尾
      used: {},           // 用过的句子，防复读
      asked: {},          // 问过的问题
      mem: [],            // 实体记忆
      primary: '',        // 最近提到的人
      time: '',
      thread: '',         // 没聊完的话头
      moods: [],
      night: isNight(),
      longMem: (opts && opts.longMem) || null
    };
  }

  /* ============================================================ ④ 语言层 */
  function compose(a, ctx, opt) {
    var set = a.set;
    var scene = matchScene(a.text, a.type);
    // 种子掺入文本本身：不同的话选不同的句子，换个人来聊不会听到同一套
    var hash = 0;
    for (var i = 0; i < a.text.length; i++) hash = (hash * 31 + a.text.charCodeAt(i)) % 9973;
    var seed = ctx.turns * 17 + hash + a.len * 3;
    var parts = [];
    var len = opt.len;
    var useHerm = false;

    // 结构：真人不会每轮都"接住→映照→提问"
    var struct;
    if (len === 0) struct = 'stay';
    else if (a.want === 'vent') struct = (ctx.turns % 3 === 0 ? 'A' : 'B');
    else if (a.want === 'advice') struct = 'C';
    else if (a.intensity >= 2) struct = 'A';
    else struct = ['A', 'B', 'D', 'A', 'C'][(ctx.turns + Math.floor(rnd(seed) * 3)) % 5];
    if (struct === ctx.lastStruct && struct !== 'A') struct = struct === 'B' ? 'D' : 'B';
    ctx.lastStruct = struct;

    // 「先问后接」：一句反问开场，最像人在听
    if (struct === 'D') {
      var pre = PREQ[set.id] || PREQ[a.type] || PREQ.default;
      parts.push(pick(pre, seed + 3, ctx, 'preq_' + a.type));
      useHerm = true;
    }

    // 接住（必须）：场景优先，其次才是情绪通用池
    var hold = (scene && pickFresh(scene.hold, seed + 5, ctx, scene.id + '_h'))
      || pick(set.hold, seed + 5, ctx, a.type + '_hold');
    if (struct === 'D') hold = hold.replace(/^嗯[，。]?/, '');
    if (!hold) hold = '嗯，我在听。';
    if (!/[。！？…]$/.test(hold)) hold += '。';
    parts.push(hold);

    // 映照 / 建议 / 陪伴
    if (len >= 2 && struct !== 'B') {
      // 一口气说了很长一段还夹着"该不该"：先别急着给方案，这轮先把话捋清楚
      if (a.want === 'advice' && a.len <= 90 && set.advise && set.advise.length) {
        parts.push(pick(set.advise, seed + 7, ctx, a.type + '_adv'));
      } else {
        var refl = (scene && pickFresh(scene.reflect, seed + 7, ctx, scene.id + '_r'))
          || pick(set.reflect, seed + 7, ctx, a.type + '_ref');
        if (refl) parts.push(refl);
      }
    }

    // 站队 / 不同意见（不无条件顺着）
    if (len >= 2 && a.want !== 'advice' && set.stand && set.stand.length
      && rnd(seed + 11) < PERSONA.temper.pushback) {
      parts.push(pick(set.stand, seed + 11, ctx, a.type + '_stand'));
    }

    // 轻幽默（只在不难受的时候）
    // 幽默只在"没什么情绪"的时候冒头；人在高兴或难受时说俏皮话会跑偏
    if ((a.type === 'calm' || a.type === 'neutral')
      && a.intensity <= 1 && rnd(seed + 13) < PERSONA.temper.humor) {
      parts.push(pick(HUMOR, seed + 13, ctx, 'humor'));
    }

    // 推进
    var canAsk = !useHerm && ctx.askStreak < 2 && a.want !== 'vent' && len >= 1;
    if (struct === 'B' && !useHerm && ctx.askStreak < 2) canAsk = true;

    if (canAsk) {
      var q = (scene && pickFresh(scene.probe, seed + 17, ctx, scene.id + '_p'))
        || pick(set.probe, seed + 17, ctx, a.type + '_probe');
      if (q) { parts.push(q); ctx.askStreak++; }
    } else if (len >= 1) {
      // 不追问，给一句落点（留白，比硬问更舒服）
      parts.push(pick(set.company && set.company.length ? set.company : STAY, seed + 19, ctx, a.type + '_co'));
      ctx.askStreak = 0;
    } else {
      ctx.askStreak = 0;
      if (struct !== 'stay' && rnd(seed + 23) < 0.4) {
        parts.push(pick(STAY, seed + 23, ctx, 'stay'));
      }
    }

    // 回到没聊完的话头：只在本轮没提问时，才不会连抛两个问题
    if (!canAsk && ctx.thread && ctx.turns > 2 && ctx.turns % 4 === 0 && parts.length >= 2) {
      parts.push('对了，刚才你提的那件事，后来有变化吗？');
      ctx.thread = '';
    }

    // 起手语气词（不是每轮都有，多了就假）
    if (a.intensity <= 2 && ctx.lastPreTurn !== ctx.turns - 1
      && rnd(seed + 29) < 0.22 && parts.length && !/^[嗯唉]/.test(parts[0])) {
      // 头两轮不用"也是 / 懂了 / 你别说"这类要接前文的词，否则像在自言自语
      var prePool = ctx.turns <= 2 ? ['嗯', '嗯……', '唉', '说实话'] : PERSONA.pre;
      var pre2 = pick(prePool, seed + 29, ctx, 'pre');
      var rest = parts[0].replace(/^[嗯唉，。…]+/, '');
      parts[0] = (/[，。…]$/.test(pre2) ? pre2 : pre2 + '，') + rest;
      ctx.lastPreTurn = ctx.turns;
    }

    // 句数收敛：按真实句号数算，超了就砍"中间那块"，保留接住 + 推进
    function sCount(arr) {
      return arr.reduce(function (n, x) {
        return n + (String(x).match(/[。！？…]/g) || []).length;
      }, 0);
    }
    var cap = len >= 3 ? 5 : (len >= 2 ? 4 : 2);
    while (parts.length > 2 && sCount(parts) > cap) {
      parts.splice(parts.length - 2, 1);
    }

    var out = parts.join('');
    if (window.__TH_DBG) window.__TH_DBG.push({struct:struct,len:len,parts:parts.slice(),type:a.type});
    // 兜底：禁语替换
    PERSONA.banned.forEach(function (b) {
      if (out.indexOf(b) >= 0) out = out.split(b).join('');
    });
    // 只保留一个问号：多余的换成句号
    var qs = (out.match(/？/g) || []).length;
    if (qs > 1) {
      var seen = 0;
      out = out.replace(/？/g, function () { seen++; return seen === 1 ? '？' : '。'; });
    }
    return out.replace(/[，。]{2,}/g, '。').replace(/。，/g, '。').trim();
  }

  /* ============================================================ 主入口 */
  function reply(text, ctx) {
    ctx = ctx || newCtx();
    var raw = String(text || '').trim();
    ctx.turns++;

    // 1) 风险优先
    var lv = riskLevel(raw);
    if (lv === 2) {
      ctx.lastMood = 'crisis';
      ctx.moods.push({ mood: 'crisis', at: Date.now() });
      return {
        text: crisisReply(), mood: 'crisis', risk: 2, hotline: true,
        tone: 'serious', state: '认真跟你说件事'
      };
    }

    // 2) 晚安 / 收摊
    if (/(晚安|先睡了|我去睡了|睡了|明天再聊)/.test(raw) && raw.length <= 10) {
      ctx.askStreak = 0;
      return {
        text: pick(['嗯，去睡吧。今晚别在脑子里过了，明天再说。',
          '晚安。把手机放下，别再想白天那些事了。',
          '好，去睡。睡着了就不想了。'], ctx.turns, ctx, 'goodnight'),
        mood: 'calm', risk: 0, tone: 'comfort', state: '晚安'
      };
    }

    // 3) 明说不想讲：只陪着，绝不追问
    if (/(算了|不想说|不说了|没什么好说的|说不出来|懒得说)/.test(raw) && raw.length <= 14) {
      ctx.askStreak = 0;
      return {
        text: pick(['行，那就不说。我在这儿待着，你想开口了再说。',
          '嗯，那先放着。不用勉强自己。',
          '好，不说了。歇一会儿。'], ctx.turns, ctx, 'quit'),
        mood: 'calm', risk: 0, tone: 'comfort', state: '不催你'
      };
    }

    // 3) 极短回应：不追问，先留空间
    var plea = /(怎么办|帮帮我|救救我|如何是好|憋不住|受不了了)/.test(raw);
    if (!plea && (raw.length <= 3
      || /^(嗯+|哦+|啊+|好+|行|对|是|没有|还好|不知道|随便)[。.!！?？~～]*$/.test(raw))) {
      var t2 = pick(SHORT_INPUT_HINT, ctx.turns, ctx, 'short');
      var stay = pick(STAY, ctx.turns + 5, ctx, 'stay');
      ctx.askStreak = 0;
      return { text: t2 + stay, mood: 'calm', risk: 0, tone: 'comfort', state: '在这儿' };
    }

    // 3) 道谢 / 收尾：不再抛问题
    if (/谢谢|感谢|辛苦你|先这样|改天再聊|不聊了|先睡了/.test(raw) && ctx.turns > 1) {
      return { text: pick(THANKS, ctx.turns, ctx, 'thanks'), mood: 'calm', risk: 0, tone: 'warm', state: '好' };
    }

    // 4) 记忆：先记再答，才能接得上
    remember(raw, ctx);

    var a = analyze(raw, ctx);

    // 只撂下一句"你说我该怎么办"却没说是什么事：先问清楚，别硬编
    if (a.want === 'advice' && a.type === 'neutral' && raw.length <= 14) {
      return {
        text: pick(['你先说说是什么事，我才好跟你一块儿想。',
          '具体是哪件事？不知道前因后果，我给的建议多半没用。'], ctx.turns, ctx, 'askfirst'),
        mood: 'calm', risk: 0, tone: 'listen', state: '在听'
      };
    }

    // 代词接续：短句里出现"他/她"，说明在说同一个人
    if (hasPronoun(raw) && ctx.primary && a.type === 'neutral') {
      a.type = 'work';
      a.set = SETS.work;
    }

    var len = lengthFor(a, ctx);
    var out = compose(a, ctx, { len: len });

    // 严重绝望：正常陪伴里补一句渠道，但不打断
    if (lv === 1 && out.length < 260) out += softRiskTail();

    ctx.lastMood = a.type;
    ctx.lastLen = len;
    ctx.moods.push({ mood: a.type, intensity: a.intensity, at: Date.now() });
    if (ctx.moods.length > 40) ctx.moods = ctx.moods.slice(-40);
    // 留一个话头，之后可以回去
    if (a.type !== 'neutral' && a.type !== 'calm' && a.type !== 'positive') ctx.thread = a.type;

    return {
      text: out,
      mood: a.set.label,
      type: a.type,
      intensity: a.intensity,
      want: a.want,
      risk: lv,
      hotline: lv === 1,
      tone: a.set.tone,
      state: a.set.state,
      primary: ctx.primary,
      night: ctx.night
    };
  }

  /** 开场：有长期记忆就接着上次说，没有就轻描淡写地开 */
  function openLine(longMem) {
    if (longMem && longMem.last) {
      var tail = longMem.mood === 'crisis'
        ? '上次你说得挺重的，我一直记着。'
        : '上次你提到' + longMem.last + '，后来怎么样了？';
      return '又见面了。' + tail + '不想说那件也行，说说今天。';
    }
    if (isNight()) {
      return '这么晚还没睡。我是知遥，你叫我知姐就行。这儿不用报名字，也没有工号。';
    }
    return '我是知遥，你叫我知姐就行。这儿不用报名字，也没有工号，说什么都不会被评判。';
  }

  /* ============================================================ 语音层
     目标：成熟知性女声，中低音、温润、有厚度。Web Speech 只给 rate/pitch 两个旋钮，
     所以用「选音色 + 压基频 + 分片韵律 + 语尾下行 + 关键词加重」四件事逼近。 */
  var VOICE_TIERS = [
    { re: /xiaoyi|晓伊/i, w: 40, note: '成熟知性' },
    { re: /huihui|慧慧/i, w: 38, note: '温润中音' },
    { re: /xiaoxiao|晓晓/i, w: 28, note: '清亮' },
    { re: /tingting|婷婷/i, w: 30, note: '柔和' },
    { re: /meijia|美佳/i, w: 29, note: '自然' },
    { re: /yaoyao|瑶瑶/i, w: 20, note: '偏年轻' },
    { re: /xiaomo|晓墨/i, w: 34, note: '低沉' },
    { re: /female|woman|女声|女/i, w: 12, note: '' }
  ];
  var VOICE_BAN = /(yunxi|云希|kangkang|康康|yunyang|云扬|liang|良|male|男|david|mark)/i;

  var TONE = {
    listen: { rate: 0.90, pitch: 0.86, gap: [110, 190], drop: 0.010 },
    comfort: { rate: 0.84, pitch: 0.84, gap: [160, 270], drop: 0.015 },
    warm: { rate: 0.92, pitch: 0.87, gap: [100, 170], drop: 0.008 },
    happy: { rate: 1.00, pitch: 0.93, gap: [85, 140], drop: 0.004 },
    firm: { rate: 0.91, pitch: 0.85, gap: [120, 185], drop: 0.007 },
    serious: { rate: 0.86, pitch: 0.83, gap: [150, 230], drop: 0.005 }
  };
  var EMPHASIS = /(难受|委屈|累|别|慢慢|对不起|没关系|听着|真的|其实|我懂|在意|安全)/;

  var _voice = null, _voiceName = '', _rate = 1, _speaking = false, _queue = [], _onState = null, _night = null;

  function voices() {
    if (!window.speechSynthesis) return [];
    var vs = speechSynthesis.getVoices() || [];
    var zh = vs.filter(function (v) {
      return /zh|cmn|Chinese/i.test((v.lang || '') + ' ' + (v.name || '')) && !VOICE_BAN.test(v.name || '');
    });
    return zh.map(function (v) {
      var w = 40;
      VOICE_TIERS.forEach(function (t) { if (t.re.test(v.name || '')) w = t.w; });
      if (v.localService) w += 8;
      return { name: v.name, lang: v.lang, local: !!v.localService, score: w, raw: v };
    }).sort(function (a, b) { return b.score - a.score; });
  }

  var VOICE_CN = {
    Huihui: '慧慧', Yaoyao: '瑶瑶', Xiaoxiao: '晓晓', Xiaoyi: '晓伊', Xiaomo: '晓墨',
    Tingting: '婷婷', Meijia: '美佳', Sinji: '善怡', Hanhan: '涵涵', Kangkang: '康康'
  };

  /** 把系统语音名翻成"中文名 + 一句话音色说明"，面板上直接看得懂 */
  function voiceLabel(name) {
    var raw = String(name || '');
    var cn = '', note = '';
    var m = raw.match(/Microsoft\s+([A-Za-z]+)/i) || raw.match(/^([A-Za-z]+)/);
    var key = m ? m[1] : '';
    if (VOICE_CN[key]) cn = VOICE_CN[key];
    VOICE_TIERS.forEach(function (t) { if (t.re.test(raw)) { note = t.note; } });
    if (!cn) {
      if (/xiaoyi/i.test(raw)) cn = '晓伊';
      else if (/xiaoxiao/i.test(raw)) cn = '晓晓';
      else if (/huihui/i.test(raw)) cn = '慧慧';
      else cn = raw.split('-')[0].replace(/Microsoft\s*/i, '').trim();
    }
    if (!note) note = '可用';
    return { label: cn, note: note };
  }

  function pickVoice() {
    if (_voiceName) {
      var all = voices();
      for (var i = 0; i < all.length; i++) if (all[i].name === _voiceName) return all[i].raw;
    }
    var list = voices();
    return list.length ? list[0].raw : null;
  }

  function ensureVoices() {
    if (!window.speechSynthesis) return;
    _voice = pickVoice();
    if (!_voice) {
      speechSynthesis.onvoiceschanged = function () { _voice = pickVoice(); };
    }
  }

  function setVoice(name) {
    _voiceName = name || '';
    _voice = pickVoice();
  }

  function setRate(x) { _rate = Math.max(0.7, Math.min(1.3, +x || 1)); }
  function rate() { return _rate; }
  function night() { return _night == null ? isNight() : _night; }
  function setNight(v) { _night = !!v; }

  /** 切"呼吸单位"：长句按逗号再切一刀，语调才不像念稿 */
  function chunk(text) {
    var s = String(text || '').replace(/\s+/g, '');
    var out = [], buf = '';
    for (var i = 0; i < s.length; i++) {
      buf += s[i];
      if ('。！？；!?;'.indexOf(s[i]) >= 0) { out.push(buf); buf = ''; }
      else if (buf.length >= 26 && '，、,：:'.indexOf(s[i]) >= 0) { out.push(buf); buf = ''; }
    }
    if (buf) out.push(buf);
    return out.filter(Boolean);
  }

  function setState(on) {
    _speaking = on;
    if (_onState) { try { _onState(on); } catch (e) { } }
  }

  /**
   * 朗读：按语气取基准韵律 → 逐片微调（关键词加重、语尾逐片下行）
   * @param {string} text
   * @param {object} opts {tone:'comfort', mood:'', onend}
   */
  function speak(text, opts) {
    opts = opts || {};
    if (!window.speechSynthesis) { if (opts.onend) opts.onend(); return false; }
    stopSpeak();
    ensureVoices();

    var tone = TONE[opts.tone] || TONE.listen;
    var nightOn = night();
    var baseRate = tone.rate * _rate;
    var basePitch = tone.pitch;
    if (nightOn) { baseRate *= 0.94; basePitch -= 0.02; }
    // 基频再压一档：成熟女声不尖
    basePitch = Math.max(0.6, basePitch - 0.02);

    var list = chunk(text);
    if (!list.length) { if (opts.onend) opts.onend(); return false; }
    _queue = list.map(function (t) { return t; });

    var total = list.length, i = 0;

    function next() {
      if (!_queue.length) {
        setState(false);
        if (opts.onend) opts.onend();
        return;
      }
      var piece = _queue.shift();
      var idx = i++;
      var u = new SpeechSynthesisUtterance(piece);
      if (_voice) u.voice = _voice;
      u.lang = (_voice && _voice.lang) || 'zh-CN';

      var emph = EMPHASIS.test(piece);
      var isQ = /[？?]$/.test(piece);
      var isTail = /(。|！|…)$/.test(piece);

      // 关键词加重：放慢一点点、压低一点点，重音就出来了
      u.rate = baseRate * (emph ? 0.955 : 1) * (isQ ? 1.01 : 1);
      // 语尾下行：整段越往后基频越低，避免每句都往上挑
      var drop = tone.drop * (idx / Math.max(1, total - 1));
      u.pitch = Math.max(0.55, basePitch - drop + (isQ ? 0.018 : 0));
      u.volume = nightOn ? 0.9 : 1;

      u.onstart = function () { setState(true); };
      u.onend = function () {
        if (_queue.length) {
          var gap = tone.gap[0] + Math.random() * (tone.gap[1] - tone.gap[0]);
          if (!isTail) gap *= 0.6;
          setTimeout(next, gap);
        } else { setState(false); if (opts.onend) opts.onend(); }
      };
      u.onerror = function () {
        if (_queue.length) setTimeout(next, 60);
        else { setState(false); if (opts.onend) opts.onend(); }
      };
      try { speechSynthesis.speak(u); } catch (e) { setState(false); if (opts.onend) opts.onend(); }
    }
    next();
    return true;
  }

  function stopSpeak() {
    _queue = [];
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { }
    setState(false);
  }

  function onState(fn) { _onState = fn; }
  function speaking() { return _speaking; }

  /** 试听：固定一句，方便比较不同音色 */
  function preview(name) {
    var t = '嗯，我在听。你慢慢说，不着急。';
    if (name) { setVoice(name); }
    return speak(t, { tone: 'comfort' });
  }

  /* ============================================================ 语音输入 */
  var _rec = null, _listening = false;

  function asrSupported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  function listen(o) {
    o = o || {};
    if (!asrSupported()) { if (o.onError) o.onError('unsupported'); return false; }
    stopListen();
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var r;
    try { r = new SR(); } catch (e) { if (o.onError) o.onError('init'); return false; }
    _rec = r;
    r.lang = 'zh-CN';
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;

    r.onstart = function () { _listening = true; if (o.onStart) o.onStart(); };
    r.onresult = function (ev) {
      var finalTxt = '', tmp = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalTxt += t; else tmp += t;
      }
      if (tmp && o.onPartial) o.onPartial(tmp);
      if (finalTxt && o.onFinal) o.onFinal(finalTxt.trim());
    };
    r.onerror = function (ev) { _listening = false; if (o.onError) o.onError(ev.error || 'error'); };
    r.onend = function () { _listening = false; if (o.onEnd) o.onEnd(); };
    try { r.start(); } catch (e) { if (o.onError) o.onError('start'); return false; }
    return true;
  }

  function stopListen() {
    if (_rec) { try { _rec.onend = null; _rec.stop(); } catch (e) { } _rec = null; }
    _listening = false;
  }

  function listening() { return _listening; }

  /* ============================================================ 对外 */
  return {
    PERSONA: PERSONA,
    HOTLINES: HOTLINES,
    SETS: SETS,
    newCtx: newCtx,
    reply: reply,
    __dbg: null,
    openLine: openLine,
    analyze: analyze,
    riskLevel: riskLevel,
    speak: speak,
    stopSpeak: stopSpeak,
    onState: onState,
    speaking: speaking,
    listen: listen,
    stopListen: stopListen,
    listening: listening,
    asrSupported: asrSupported,
    ensureVoices: ensureVoices,
    voices: voices,
    voiceLabel: voiceLabel,
    setVoice: setVoice,
    setRate: setRate,
    rate: rate,
    night: night,
    setNight: setNight,
    preview: preview,
    isNight: isNight
  };
})();
