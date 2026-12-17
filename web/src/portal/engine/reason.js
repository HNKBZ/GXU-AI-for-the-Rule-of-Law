// AI 法理推演：按关键词匹配场景，给出分步推理、适用法条和工具入口。
// 目前为本地规则引擎，接入大模型后可在 reason() 中替换为接口调用，返回结构保持不变。

export const SCENARIOS = [
  {
    id: 'pricing', name: '大数据杀熟',
    keywords: ['杀熟', '老用户', '老会员', '价格不一样', '比别人贵', '差别定价', '不同价', '会员价更高', '同一商品'],
    fact: '同一商品或服务，平台根据你的身份、设备或消费记录给出了更高价格。',
    relation: '你与平台之间是消费合同关系；平台利用个人信息进行自动化定价，属于个人信息处理和算法推荐活动。',
    laws: ['gb24', 'sf21', 'xb55'],
    conclusion: '对相同交易条件实行不合理差别待遇违法；构成价格欺诈的，可以主张“退一赔三”。',
    tools: [{ name: '一键维权文书', path: '/popular', query: { tool: 'letter', type: 'pricing' } }, { name: '算法黑箱控制台', path: '/ethics' }],
  },
  {
    id: 'deepfake', name: 'AI 换脸与拟声',
    keywords: ['换脸', '声音', '拟声', '克隆', '深度伪造', 'deepfake', '合成我的', '假视频', '冒充我'],
    fact: '有人未经你同意，用 AI 合成了你的脸或声音并加以使用或传播。',
    relation: '涉及肖像权、声音权益等人格权，以及生成合成内容的标识与平台管理义务。',
    laws: ['mf1019', 'mf1023', 'bs'],
    conclusion: '未经同意利用信息技术伪造他人肖像、声音构成侵权，可要求停止侵害、删除、赔礼道歉并赔偿损失；涉及诈骗应立即报警。',
    tools: [{ name: '多模态内容鉴真', path: '/compliance', query: { tool: 'verify' } }, { name: '一键维权文书', path: '/popular', query: { tool: 'letter', type: 'deepfake' } }],
  },
  {
    id: 'privacy', name: '个人信息与隐私',
    keywords: ['人脸', '隐私', '个人信息', '隐私协议', '隐私政策', '权限', '通讯录', '定位', '泄露', '摄像头', '刷脸'],
    fact: 'App 或机构收集、使用了你的个人信息，可能超出必要范围或未取得有效同意。',
    relation: '你与个人信息处理者之间的个人信息处理关系，受个人信息保护法和民法典人格权编调整。',
    laws: ['gb6', 'gb16', 'gb28', 'gb29'],
    conclusion: '收集应限于最小必要范围；人脸等敏感信息需单独同意；非必需不得以拒绝授权为由拒绝服务。',
    tools: [{ name: '隐私协议照妖镜', path: '/popular', query: { tool: 'privacy' } }, { name: '12377 举报', url: 'https://www.12377.cn' }],
  },
  {
    id: 'job', name: '兼职与工资',
    keywords: ['兼职', '工资', '押金', '欠薪', '拖欠', '劳动合同', '实习', '打工', '培训费', '扣证'],
    fact: '你在求职或工作中被要求先交钱、被扣证件，或工资被拖欠克扣。',
    relation: '你与用人单位之间的劳动关系（或劳务关系），受劳动法、劳动合同法调整。',
    laws: ['ldht9', 'ldf50', 'ldht82'],
    conclusion: '用人单位不得以任何名义向劳动者收取财物或扣押证件；工资须按月足额支付；先交钱的兼职多为诈骗。',
    tools: [{ name: '生活避坑手册 · 兼职', path: '/popular', query: { tool: 'handbook', scene: 'job' } }, { name: '12348 法律服务', url: 'https://www.12348.gov.cn' }],
  },
  {
    id: 'rent', name: '租房纠纷',
    keywords: ['租房', '房东', '退租', '维修', '热水器', '中介', '房租'],
    fact: '租房过程中出现押金、维修或房屋状况方面的争议。',
    relation: '你与出租人之间的房屋租赁合同关系，受民法典合同编调整。',
    laws: ['mf708', 'mf712'],
    conclusion: '出租人应按约交付并保持房屋适用，一般负有维修义务；押金退还按合同约定处理，注意留存证据。',
    tools: [{ name: '生活避坑手册 · 租房', path: '/popular', query: { tool: 'handbook', scene: 'rent' } }],
  },
  {
    id: 'fraud', name: '电信网络诈骗',
    keywords: ['诈骗', '刷单', '转账', '冒充', '客服', '退款', '借钱', '中奖', '投资', '骗'],
    fact: '有人通过电话、网络等非接触方式诱导你转账或提供验证码。',
    relation: '可能涉及电信网络诈骗犯罪，适用反电信网络诈骗法和刑法。',
    laws: ['fzp2', 'mf1023'],
    conclusion: '立即停止转账，保留证据并拨打 110 报警；可拨打 96110 反诈专线咨询。',
    tools: [{ name: '生活避坑手册 · 防诈', path: '/popular', query: { tool: 'handbook', scene: 'fraud' } }],
  },
  {
    id: 'academic', name: '学术诚信与 AI',
    keywords: ['论文', '作业', '代写', '查重', '学术', '毕业设计', '用AI写', 'AI写'],
    fact: '你在论文、作业中使用了 AI 工具，需要判断是否合规。',
    relation: '涉及学位法、学校学术规范和课程要求。',
    laws: ['xwf37'],
    conclusion: '查资料、润色等辅助使用通常可以，但应如实声明；让 AI 生成主体内容当作自己的成果，存在学术不端风险。',
    tools: [{ name: '西大 AI 学术红绿灯', path: '/popular', query: { tool: 'academic' } }],
  },
  {
    id: 'copyright', name: 'AI 生成物版权',
    keywords: ['版权', '著作权', '文生图', 'AI作品', 'AI画', '生成的图', '水印'],
    fact: 'AI 生成内容的权利归属或被他人使用发生争议。',
    relation: '涉及著作权法中“作品”的认定，以及生成合成内容标识规定。',
    laws: ['zzq3', 'bs'],
    conclusion: '有独创性智力投入的 AI 辅助生成内容可能构成作品；擅自删除署名、标识可能侵权或违规。',
    tools: [{ name: '国标水印签发', path: '/compliance', query: { tool: 'sign' } }, { name: '典藏判例卷宗', path: '/history', query: { tool: 'cases' } }],
  },
  {
    id: 'shopping', name: '网购与消费欺诈',
    keywords: ['假货', '欺诈', '虚假宣传', '退一赔三', '网购', '以次充好', '霸王条款', '解释权'],
    fact: '商家存在虚假宣传、以次充好或使用霸王条款。',
    relation: '你与经营者之间的消费合同关系，受消费者权益保护法调整。',
    laws: ['xb8', 'xb26', 'xb55'],
    conclusion: '经营者欺诈的，可主张价款三倍的增加赔偿（不足 500 元按 500 元）；霸王条款对消费者不发生效力。',
    tools: [{ name: '一键维权文书', path: '/popular', query: { tool: 'letter', type: 'fraud' } }, { name: '12315 投诉', url: 'https://www.12315.cn' }],
  },
  {
    id: 'sport', name: '运动受伤',
    keywords: ['打球', '运动', '受伤', '比赛', '篮球', '足球', '羽毛球', '撞伤'],
    fact: '参加文体活动时被其他参加者碰撞受伤。',
    relation: '涉及侵权责任中的自甘风险规则。',
    laws: ['mf1176'],
    conclusion: '自愿参加有风险的文体活动，一般不能要求其他参加者赔偿；对方有故意或重大过失的除外。',
    tools: [{ name: '典藏判例卷宗', path: '/history', query: { tool: 'cases' } }],
  },
  {
    id: 'ebike', name: '电动车出行',
    keywords: ['电动车', '电驴', '头盔', '限速', '非机动车'],
    fact: '驾驶电动自行车出行涉及速度、头盔等交通规则。',
    relation: '适用道路交通安全法及广西地方性规定。',
    laws: ['dj58'],
    conclusion: '非机动车道内最高时速 15 公里，佩戴头盔等要求以广西本地规定为准。',
    tools: [{ name: '生活避坑手册 · 出行', path: '/popular', query: { tool: 'handbook', scene: 'ebike' } }],
  },
];

const FALLBACK = {
  id: 'general', name: '一般法律咨询',
  fact: '暂未识别出具体场景。',
  relation: '建议补充：发生了什么、对方是谁、造成了什么损失。',
  laws: ['xf5', 'mf1165'],
  conclusion: '可以先拨打 12348 公共法律服务热线获取免费法律咨询，或换个说法再问一次。',
  tools: [{ name: '12348 法律服务', url: 'https://www.12348.gov.cn' }],
};

export function matchScenario(question) {
  const text = String(question || '').toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const scenario of SCENARIOS) {
    const score = scenario.keywords.reduce((sum, word) => sum + (text.includes(word.toLowerCase()) ? word.length : 0), 0);
    if (score > bestScore) { best = scenario; bestScore = score; }
  }
  return best;
}

// 返回推演结果：分步推理 + 法条 + 工具。
export function reason(question) {
  const scenario = matchScenario(question) || FALLBACK;
  return {
    scenario: scenario.id,
    name: scenario.name,
    steps: [
      { title: '事实识别', body: scenario.fact },
      { title: '法律关系', body: scenario.relation },
      { title: '法条检索', body: '匹配到 ' + scenario.laws.length + ' 条相关规定，见下方原文。' },
      { title: '结论建议', body: scenario.conclusion },
    ],
    laws: scenario.laws,
    tools: scenario.tools,
  };
}
