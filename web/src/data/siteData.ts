export type ChannelId = 'home' | 'history' | 'global' | 'lawaid' | 'compliance'
export type ThemeMode = 'crimson' | 'parchment'

export interface PrincipleItem {
  id: number
  shortTitle: string
  fullTitle: string
  summary: string
  guangxiPractice: string
  targetChannel: ChannelId
  targetLabel: string
}

// 严格遵循中央全面依法治国工作会议正式确立的习近平法治思想完整“十一个坚持”
export const XI_PRINCIPLES: PrincipleItem[] = [
  {
    id: 1,
    shortTitle: '党的领导',
    fullTitle: '坚持党对全面依法治国的领导',
    summary: '党的领导是推进全面依法治国的根本保证，确保国家法治建设与人工智能战略始终沿着正确政治方向行稳致远。',
    guangxiPractice: '广西统筹推进“人工智能+”行动与安全治理底座建设，坚持党建引领边疆民族地区数字治理现代化。',
    targetChannel: 'history',
    targetLabel: '前往法脉与典例',
  },
  {
    id: 2,
    shortTitle: '以人民为中心',
    fullTitle: '坚持以人民为中心',
    summary: '全面依法治国最广泛、最深厚的基础是人民，必须把体现人民利益、反映人民愿望、维护人民权益落实到数字时代法治全过程。',
    guangxiPractice: '聚焦广西群众反 AI 拟声诈骗、非遗传承人声音权保护与“三月三”文旅消费反杀熟，守护数字民权。',
    targetChannel: 'lawaid',
    targetLabel: '前往普法与民权',
  },
  {
    id: 3,
    shortTitle: '中国法治道路',
    fullTitle: '坚持中国特色社会主义法治道路',
    summary: '从中国国情和实际出发，走符合国情与时代特征的法治之路，在 AI 治理领域走出“统筹发展与安全”的中国方案。',
    guangxiPractice: '结合广西区位与产业特色，探索兼顾创新活力与合规底线的智慧法治服务路径。',
    targetChannel: 'history',
    targetLabel: '查看法治编年史',
  },
  {
    id: 4,
    shortTitle: '依宪治国',
    fullTitle: '坚持依宪治国、依宪执政',
    summary: '宪法是国家根本法，保护公民人格尊严与通信秘密等基本权利，是人工智能时代一切单行立法与监管规制的根本法依据。',
    guangxiPractice: '广西大学与基层单位持续开展宪法与数字时代公民基本权利普法宣传。',
    targetChannel: 'history',
    targetLabel: '查看法治知识星图',
  },
  {
    id: 5,
    shortTitle: '法治现代化',
    fullTitle: '坚持在法治轨道上推进国家治理体系和治理能力现代化',
    summary: '善于运用法治思维和法治方式应对新技术变革挑战，以良法善治把人工智能纳入制度化、规范化治理轨道。',
    guangxiPractice: '以敏捷治理落实《生成式 AI 暂行办法》《人工智能生成合成内容标识办法》等前沿监管规则。',
    targetChannel: 'compliance',
    targetLabel: '前往合规与伦理',
  },
  {
    id: 6,
    shortTitle: '法治体系',
    fullTitle: '坚持建设中国特色社会主义法治体系',
    summary: '统筹立改废释纂，加快完善人工智能、大数据、云计算、算法伦理等新兴领域法律规范体系与高效法治实施体系。',
    guangxiPractice: '通过本平台动态法治知识星图与国标水印闭环，直观呈现我国多层次 AI 治理规范体系。',
    targetChannel: 'compliance',
    targetLabel: '体验合规工坊',
  },
  {
    id: 7,
    shortTitle: '一体建设',
    fullTitle: '坚持依法治国、依法执政、依法行政共同推进，法治国家、法治政府、法治社会一体建设',
    summary: '实现政府严格依法监管平台算法、企业落实合规主体责任、全社会共建共享清朗可信的智能生态格局。',
    guangxiPractice: '推动政府网信监管、广西科技企业算法备案与西大校园学术诚信自律三方协同。',
    targetChannel: 'lawaid',
    targetLabel: '体验民权自救箱',
  },
  {
    id: 8,
    shortTitle: '立法守法',
    fullTitle: '坚持全面推进科学立法、严格执法、公正司法、全民守法',
    summary: '以科学立法划红线、严格执法治杀熟、公正司法立标杆判例、全民守法筑根基，推进全面依法治国各环节协同发力。',
    guangxiPractice: '依托全国典型 AI 判例卷宗库与权威法条 RAG 普法工具，助力广西基层群众尊法学法守法用法。',
    targetChannel: 'lawaid',
    targetLabel: '打开智慧普法台',
  },
  {
    id: 9,
    shortTitle: '涉外法治',
    fullTitle: '坚持统筹推进国内法治和涉外法治',
    summary: '积极参与全球人工智能治理规则制定，推动落实《全球人工智能治理倡议》，坚决反对算法霸权，维护国家数字主权。',
    guangxiPractice: '立足中国—东盟信息港与广西自贸试验区，探索面向东盟的多语种 AI 治理合作与跨境数据合规对接。',
    targetChannel: 'global',
    targetLabel: '前往全球与东盟',
  },
  {
    id: 10,
    shortTitle: '法治队伍',
    fullTitle: '坚持建设德才兼备的高素质法治工作队伍',
    summary: '推进法治专门队伍革命化、正规化、专业化、职业化，加快培养既懂前沿人工智能技术又懂中国法治的复合型人才。',
    guangxiPractice: '广西大学人工智能专业推动思政法治与专业技术深度融合，培育兼具算法实力与法治信仰的复合型青年。',
    targetChannel: 'compliance',
    targetLabel: '体验代码合规审计',
  },
  {
    id: 11,
    shortTitle: '关键少数',
    fullTitle: '坚持抓住领导干部这个“关键少数”',
    summary: '各级领导干部与组织决策者要带头尊崇法治、敬畏法律，不断提高运用法治思维和法治方式驾驭人工智能发展的能力。',
    guangxiPractice: '在科技企业决策层与高校项目治理中强化首席合规意识，把依法治智落在决策第一道关口。',
    targetChannel: 'lawaid',
    targetLabel: '前往普法与民权',
  },
]

export interface NewsItem {
  id: string
  category: '国内法治' | '国际涉外' | 'AI 治理' | '广西本土'
  title: string
  source: string
  date: string
  tag: string
  summary: string
  lawRef: string
  commentary: string
}

export const AUTHORITY_NEWS: NewsItem[] = [
  {
    id: 'n1',
    category: 'AI 治理',
    title: '《人工智能生成合成内容标识办法》正式施行，显式提示与隐式元数据成硬性底线',
    source: '国家互联网信息办公室',
    date: '2025-09',
    tag: '重磅新规',
    summary: '明确服务提供者须在 AI 生成的文本、图片、音频、视频中添加显著提示标识，并在文件元数据中写入隐式溯源标识，严禁恶意删除篡改。',
    lawRef: '《人工智能生成合成内容标识办法》第 4 条、第 5 条、第 10 条',
    commentary: '以“透明可溯”化解深度伪造信任危机，既守住清朗网络空间底线，又不阻碍 AIGC 产业合规创新。',
  },
  {
    id: 'n2',
    category: '广西本土',
    title: '广西加快打造中国—东盟人工智能创新合作中心，同步夯实跨境数据合规底座',
    source: '广西日报 / 中国—东盟信息港',
    date: '2025-11',
    tag: '东盟战略',
    summary: '围绕“北上广研发+广西集成+东盟应用”路径，探索面向东盟小语种语料库建设、跨境数据分级分类流动与安全评估机制。',
    lawRef: '《数据安全法》《促进和规范数据跨境流动规定》',
    commentary: '生动践行“统筹推进国内法治和涉外法治”，展现广西服务国家面向东盟开放前沿的法治担当。',
  },
  {
    id: 'n3',
    category: '国内法治',
    title: '北京互联网法院宣判全国首例“AI 声音侵权案”，明确自然人声音权受民法典保护',
    source: '最高人民法院公报案例',
    date: '2024-04',
    tag: '里程碑判例',
    summary: '未经配音演员授权，被告使用其录音经 AI 化处理生成语音产品对外出售。法院认定 AI 生成声音具有可识别性即落入声音权保护范围。',
    lawRef: '《中华人民共和国民法典》第 1019 条、第 1023 条',
    commentary: '为“AI 克隆名人/非遗传承人声音带货”划下清晰法治红线，充分体现以人民为中心的数字民权司法保护。',
  },
  {
    id: 'n4',
    category: '国际涉外',
    title: '中方推动落实《全球人工智能治理倡议》及联大 AI 能力建设决议，弥合智能鸿沟',
    source: '新华社',
    date: '2025-07',
    tag: '全球治理',
    summary: '倡导以人为本、智能向善，反对利用技术垄断制造发展壁垒，推动发展中国家特别是东盟及全球南方国家平等享有 AI 发展与治理话语权。',
    lawRef: '《全球人工智能治理倡议》核心原则',
    commentary: '为全球 AI 治理贡献中国智慧与中国方案，与西方单边技术遏制形成鲜明制度对比。',
  },
  {
    id: 'n5',
    category: 'AI 治理',
    title: '四部门深化“清朗·网络平台算法典型问题治理”，严查大数据杀熟与骑手算法压榨',
    source: '中央网信办',
    date: '2025-03',
    tag: '算法公平',
    summary: '聚焦信息茧房、利用算法实施价格歧视、盲目压缩外卖骑手配送时限等问题，督促平台公开核心算法规则并保障用户关闭推荐权。',
    lawRef: '《互联网信息服务算法推荐管理规定》第 17 条、第 20 条、第 21 条',
    commentary: '用制度刚性撬开“算法黑箱”，让技术效率服从公平正义与劳动者生命安全。',
  },
  {
    id: 'n6',
    category: '广西本土',
    title: '广西多地公安联合网信开展“AI 拟声/换脸”反诈专项宣传，守护乡音信任安全',
    source: '广西法治日报',
    date: '2025-10',
    tag: '数字民权',
    summary: '针对不法分子利用桂柳话、白话等乡音样本合成语音精准诈骗老年群体，强化深度合成治理科普与亲属视频核验机制。',
    lawRef: '《反电信网络诈骗法》《互联网信息服务深度合成管理规定》',
    commentary: '科技向善必须兼顾技术弱势群体权益，让边疆民族地区群众共享安全可信的数字生活。',
  },
]

export interface TimelineNode {
  year: string
  track: 'general' | 'ai'
  title: string
  subtitle: string
  desc: string
  significance: string
}

export const DUAL_TIMELINE: TimelineNode[] = [
  {
    year: '1954',
    track: 'general',
    title: '新中国第一部宪法颁布',
    subtitle: '奠定社会主义法治根基',
    desc: '第一届全国人民代表大会第一次会议通过《中华人民共和国宪法》，确立国家根本制度与公民基本权利。',
    significance: '开启新中国宪制法治建设壮阔历程。',
  },
  {
    year: '1997',
    track: 'general',
    title: '确立“依法治国”基本方略',
    subtitle: '党的十五大里程碑',
    desc: '正式提出依法治国、建设社会主义法治国家，1999 年写入宪法，中国特色社会主义法律体系加快形成。',
    significance: '治国理政迈入全面法治化轨道。',
  },
  {
    year: '2014',
    track: 'general',
    title: '绘就全面依法治国总蓝图',
    subtitle: '党的十八届四中全会',
    desc: '首次以中央全会专题研究全面推进依法治国，明确建设中国特色社会主义法治体系、建设社会主义法治国家总目标。',
    significance: '全面依法治国进入顶层设计系统推进新阶段。',
  },
  {
    year: '2020',
    track: 'general',
    title: '习近平法治思想确立与《民法典》颁布',
    subtitle: '“十一个坚持” · 法典化时代',
    desc: '中央全面依法治国工作会议正式确立习近平法治思想；同年颁布《民法典》，人格权独立成编并首次写入声音权与隐私保护。',
    significance: '为新时代法治中国建设和数字民权保护提供根本遵循与民法典基石。',
  },
  {
    year: '2021–2023',
    track: 'ai',
    title: '数字法治底座与 AI 敏捷专项立法',
    subtitle: '数安法 · 个保法 · 算法/深伪/生成式 AI 规定',
    desc: '《数据安全法》《个人信息保护法》施行，中国随后率先出台算法推荐、深度合成与生成式 AI 暂行办法，领跑全球 AI 治理。',
    significance: '探索出“统筹发展与安全、分类分级监管”的中国特色 AI 治理路径。',
  },
  {
    year: '2025+',
    track: 'ai',
    title: '标识新规施行与面向东盟涉外法治合作',
    subtitle: '《AI 标识办法》· 《全球 AI 治理倡议》',
    desc: '2025 年《人工智能生成合成内容标识办法》正式施行，显隐式双标识筑牢内容可信防线；广西依托东盟信息港推进跨境合规协作。',
    significance: '实现国内法治精密规制与涉外法治规则引领的双向跃升。',
  },
]

export interface CaseRecord {
  id: string
  type: 'AI 治理判例' | '经典民生判例'
  title: string
  court: string
  year: string
  keywords: string[]
  facts: string
  ruling: string
  lawBasis: string
  aiLesson: string
}

export const CLASSIC_CASES: CaseRecord[] = [
  {
    id: 'c1',
    type: 'AI 治理判例',
    title: '全国首例“AI 声音侵权案”（殷某某诉某科技公司）',
    court: '北京互联网法院 · (2023)京0491民初12142号',
    year: '2024',
    keywords: ['数字民权', '声音权', '深度合成'],
    facts: '配音演员殷某某发现某平台未经授权，利用其录音样本通过 AI 算法合成高度近似的声音产品对外售卖。',
    ruling: '法院判决被告赔礼道歉并赔偿经济损失，明确自然人声音权益及于可识别的 AI 合成声音。',
    lawBasis: '《民法典》第 1019 条、第 1023 条',
    aiLesson: '采集广西非遗传承人、主播等声纹进行模型训练与商业化前，必须获得明确书面授权。',
  },
  {
    id: 'c2',
    type: 'AI 治理判例',
    title: '全国首例“AI 文生图著作权案”（李某诉刘某）',
    court: '北京互联网法院 · (2023)京0491民初11279号',
    year: '2023',
    keywords: ['人工智能法治', '知识产权', '人机主体'],
    facts: '原告通过反复调整提示词、参数与审美筛选用开源大模型生成图片，被告未经许可去水印商用。',
    ruling: '法院认定体现人类独创性智力投入的 AI 辅助生成图片受著作权法保护，同时重申“人是创作主体，AI 是工具”。',
    lawBasis: '《著作权法》第 3 条、第 10 条',
    aiLesson: '印证课程总原则：价值判断、审美筛选与智力主导在人，过程留痕同样是确权关键。',
  },
  {
    id: 'c3',
    type: 'AI 治理判例',
    title: '在线旅游平台“大数据杀熟”消费者维权案',
    court: '绍兴市中级人民法院终审典型案例',
    year: '2021',
    keywords: ['算法公平', '知情权', '价格歧视'],
    facts: '老用户在平台预订酒店时支付房费明显高于酒店挂牌价，平台利用算法画像实施差异化不公平定价。',
    ruling: '法院认定构成消费欺诈，判令退一赔三，并要求平台整改不合理的个人信息收集与算法定价条款。',
    lawBasis: '《消费者权益保护法》第 55 条、《个人信息保护法》第 24 条',
    aiLesson: '推荐与定价算法不得对交易条件相同的消费者实行不合理差别待遇。',
  },
  {
    id: 'c4',
    type: '经典民生判例',
    title: '“人脸识别第一案”（郭某诉杭州某野生动物世界）',
    court: '杭州市中级人民法院终审 · 最高法指导案例',
    year: '2021',
    keywords: ['数字民权', '生物特征', '最小必要'],
    facts: '景区单方将年卡入园方式由指纹强制改为人脸识别，拒绝消费者保持原方式入园并删除面部信息。',
    ruling: '法院判决删除原告面部特征信息并赔偿损失，确立处理敏感生物信息须遵循“正当、必要、知情同意”原则。',
    lawBasis: '《民法典》第 1035 条、《个人信息保护法》第 28 条',
    aiLesson: '推动智慧景区与校园刷脸设备回归自愿与安全边界，为 AI 视觉落地划定隐私底线。',
  },
]

export interface EraStage {
  era: string
  badge: string
  difficulty: number // 维权难度 1-100
  lawStatus: string
  outcome: string
  laws: string
}

export const TIME_SHUTTLE_SCENARIOS: Record<
  string,
  { title: string; subtitle: string; stages: EraStage[] }
> = {
  voice: {
    title: '广西非遗博主肖像/声音被擅自盗用商业带货',
    subtitle: '对应主题四核心：数字民权与人格权保护',
    stages: [
      {
        era: '1986 民法通则时期',
        badge: '起步探索',
        difficulty: 88,
        lawStatus: '仅初步规定自然人肖像权，尚无声音权与网络数字复制概念。',
        outcome: '若仅模仿声音未用真人照片，法律几乎处于空白状态，取证与举证成本极高。',
        laws: '《民法通则》第 100 条（仅限传统肖像）',
      },
      {
        era: '2009 侵权责任法时期',
        badge: '网络拓展',
        difficulty: 65,
        lawStatus: '确立网络服务提供者“通知—删除”规则，但声音权益与深度伪造仍缺专门条款。',
        outcome: '可要求平台下架假冒视频，但对 AI 克隆声纹的侵权定性与赔偿标准争议较大。',
        laws: '《侵权责任法》第 36 条',
      },
      {
        era: '2021 《民法典》施行',
        badge: '法典护民',
        difficulty: 32,
        lawStatus: '人格权独立成编，首次明确禁止利用信息技术手段伪造侵害肖像权，并参照保护自然人声音权。',
        outcome: '维权于法有据！北京互联网法院据此判出全国首例 AI 声音侵权胜诉标杆案。',
        laws: '《民法典》第 1019 条、第 1023 条',
      },
      {
        era: '2025+ AI 治理新时代',
        badge: '全链兜底',
        difficulty: 15,
        lawStatus: '《深度合成规定》+《人工智能生成合成内容标识办法》双重发力，强制显/隐式溯源标识。',
        outcome: '无标识直接违规下架，隐式元数据精准锁定制作与传播主体，群众维权高效有力。',
        laws: '《民法典》+《深度合成规定》+《AI 内容标识办法》',
      },
    ],
  },
  price: {
    title: '“三月三”赴桂旅游订酒店遭遇算法大数据杀熟',
    subtitle: '对应主题四核心：算法公平与消费者权益',
    stages: [
      {
        era: '1980s 计划与市场过渡期',
        badge: '萌芽阶段',
        difficulty: 85,
        lawStatus: '尚无专门消费者权益保护法，价格纠纷多靠行政调解处理。',
        outcome: '缺乏“退一赔三”等惩罚性赔偿机制，个体旅客异地维权困难重重。',
        laws: '行政价格管理条例',
      },
      {
        era: '2013 新消保法修订',
        badge: '消费维权强化',
        difficulty: 58,
        lawStatus: '完善网购七日无理由退货与欺诈“退一赔三”，但面对隐蔽的算法黑箱定价仍难举证。',
        outcome: '消费者很难证明平台是“故意杀熟”还是正常浮动定价。',
        laws: '《消费者权益保护法》第 55 条',
      },
      {
        era: '2021 《个人信息保护法》',
        badge: '直击自动化决策',
        difficulty: 28,
        lawStatus: '第 24 条明文禁止通过自动化决策在交易价格上实行不合理差别待遇，且确立过错推定举证责任！',
        outcome: '平台须自证算法公平，群众依法享有要求解释与拒绝个性化推送的权利。',
        laws: '《个人信息保护法》第 24 条、第 69 条',
      },
      {
        era: '2025+ 算法综合治理时代',
        badge: '阳光算法',
        difficulty: 14,
        lawStatus: '《算法推荐管理规定》常态化备案与“清朗”专项治理协同监管，一键关闭推荐成为标配。',
        outcome: '算法黑箱被纳入备案审查与社会监督，护航广西文旅消费公平透明。',
        laws: '《个保法》+《算法推荐管理规定》第 21 条',
      },
    ],
  },
}

export interface AseanRegion {
  id: string
  name: string
  role: string
  coords: { x: number; y: number }
  policyLevel: string
  highlight: string
  cooperation: string
}

export const ASEAN_REGIONS: AseanRegion[] = [
  {
    id: 'nanning',
    name: '中国·广西南宁（核心枢纽）',
    role: '中国—东盟信息港 · 面向东盟 AI 创新合作前沿',
    coords: { x: 43, y: 24 },
    policyLevel: '全链条敏捷立法 + 跨境试点',
    highlight: '“北上广研发+广西集成+东盟应用”战略支点，落地《AI 内容标识办法》与自贸区数据负面清单探索。',
    cooperation: '推动中国—东盟多语种语料库共享、算力协同与安全合规标准互认。',
  },
  {
    id: 'vietnam',
    name: '越南（河内）',
    role: '陆海相邻 · 跨境电商与制造协同',
    coords: { x: 40, y: 36 },
    policyLevel: '国家 AI 战略加速立法中',
    highlight: '实施《个人数据保护法令》(PDPD)，注重数据本地化与跨境传输影响评估。',
    cooperation: '中越跨境电商直播、农业 AI 应用需同步满足双方个人数据出境合规要求。',
  },
  {
    id: 'thailand',
    name: '泰国（曼谷）',
    role: '数字经济活跃 · 东盟 AI 治理骨干',
    coords: { x: 31, y: 49 },
    policyLevel: 'PDPA 生效 + AI 伦理指南',
    highlight: '全面实施《个人数据保护法》(PDPA)，推出国家人工智能伦理准则与医疗/文旅 AI 沙盒。',
    cooperation: '中泰智慧文旅、跨境支付场景注重隐私告知透明与小语种算法无偏见。',
  },
  {
    id: 'malaysia',
    name: '马来西亚（吉隆坡）',
    role: '东盟算力枢纽 · 积极对接中国 AI 生态',
    coords: { x: 37, y: 69 },
    policyLevel: 'PDPA 修订 + 国家 AI 治理准则',
    highlight: '发布国家人工智能治理与伦理指南（AIGE），鼓励负责任的生成式 AI 产业落地。',
    cooperation: '中马“两国双园”数字化升级中的工业数据合规与绿色算力协同。',
  },
  {
    id: 'singapore',
    name: '新加坡',
    role: '东盟治理规则标杆 · 模型评测先锋',
    coords: { x: 42, y: 77 },
    policyLevel: '软法引领 + AI Verify 评测体系',
    highlight: '发布《生成式 AI 治理框架》及东盟《AI 治理与伦理指南》，强调自愿测试工具与务实平衡。',
    cooperation: '与中国“统筹发展与安全”理念高度互补，具备大模型安全评测互认合作空间。',
  },
  {
    id: 'indonesia',
    name: '印度尼西亚（雅加达）',
    role: '东盟最大数字消费市场',
    coords: { x: 54, y: 88 },
    policyLevel: 'PDP 法案落地 + 伦理通函',
    highlight: '《个人数据保护法》正式生效，强调本国文化多样性保护与数字主权安全。',
    cooperation: '面向印尼市场的 AI 营销与客服需重点防范宗教文化偏见与敏感数据出境风险。',
  },
]
