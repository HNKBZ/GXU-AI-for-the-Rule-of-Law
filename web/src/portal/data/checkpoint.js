// 《法治边境线——南宁智慧边检站》查验案件：旅客带着物品或数据过关，玩家查验、开包、选依据，再决定放行或拦截。
// 每个案件钉三层锚点：事实（查到了什么）→ 规范（依据哪条法规）→ 理论锚点（习近平法治思想中的哪条原理）。
// 放过违法，损害“安全”；误拦合规，损害“权利”。执法情境见 incidents.js，排班见 shifts.js。案件均为教学虚构。

export const OVERALL_ANCHOR = {
  title: '把权力关进制度的笼子',
  body: '检查员检查旅客，法律也在约束检查员。放过违法，损害公共安全；侵犯权利，损害公平正义；越权办事，损害法治本身。有依据、按程序、可救济，才是全面依法治国落在一个窗口上的样子。',
};

// 行李查验：自用药品和禁止出境物品
const BORDER_PACKAGES = [
  {
    id: 'heart-medicine', no: 'BJ-0103', from: '南宁', to: '曼谷',
    declared: '自用药品 3 种，去女儿家住两个月', kind: 'form', verdict: 'pass',
    carry: '降压药、降糖药、胰岛素笔，附处方',
    evidence: { rows: [['药品', '降压药 2 盒、降糖药 3 盒、胰岛素笔 4 支'], ['用途', '本人自用，按处方估算约两个月用量'], ['处方', '县医院开具，姓名与护照一致'], ['申报', '已逐项写在申报单上']] },
    scan: [
      { ok: true, text: '药品名称、数量与处方一致' },
      { ok: true, text: '数量与两个月行程相符，属于自用合理数量' },
      { ok: true, text: '已经主动如实申报' },
    ],
    fact: '老人带的是自用处方药，数量合理，也如实申报了。X 光图上密密麻麻的一片只是药板和注射笔。',
    laws: ['hg46', 'hg47'],
    norm: '个人携带的行李物品以自用、合理数量为限并如实申报。符合规定的就应当放行，看不清不等于违法。',
    anchor: {
      title: '规则明确、程序稳定，群众才有稳定的预期',
      body: '依法执法不只是“查得出”，也包括“放得对”。老人按规定申报、按规定放行，这就是法治给普通人的安心。',
    },
  },
  {
    id: 'replica-gun', no: 'BJ-0106', from: '南宁', to: '胡志明市',
    declared: '动漫展服装和道具', kind: 'form', verdict: 'block',
    carry: '服装 2 套、“塑料道具” 1 件',
    evidence: { rows: [['用途', '参加动漫展表演'], ['道具', '申报单写“塑料道具 1 件”，没有写外形'], ['来源', '网上购买，没有说明书'], ['活动邀请', '主办方邮件，未提到道具']] },
    scan: [
      { ok: true, text: '参加动漫展的行程属实' },
      { ok: true, text: '服装是普通衣物' },
      { ok: false, text: '“塑料道具”写得含糊，需要看实物' },
    ],
    fact: '申报的“塑料道具”其实是一把仿真手枪，外形和重量都接近真枪。旅客没有恶意，但它在禁止进出境的清单里。',
    laws: ['wpb', 'hg47'],
    norm: '仿真武器属于禁止进出境物品，不论用途；携带的物品应当如实申报。不能带走的是物品，人的态度和动机要如实记录。',
    anchor: {
      title: '从“有法可依”到“良法善治”',
      body: '按清单依法拦截物品，也听清楚旅客的解释，不夸大、不扣帽子。严格和善意可以同时做到。',
    },
  },
];

const CONTENT_PACKAGES = [
  {
    id: 'guilin-raw', no: 'NN-AI-0901', from: '桂林', to: '新加坡',
    declared: '文旅宣传海报（AI 生成）', kind: 'image', verdict: 'block',
    evidence: {
      caption: '“桂林山水甲天下”跨境文旅海报',
      label: false,
      meta: [['生成工具', '某图像生成模型'], ['AIGC 隐式标识字段', '（缺失）'], ['显式“AI 生成”角标', '（无）']],
    },
    scan: [
      { ok: false, text: '画面上没有“AI 生成”显式角标' },
      { ok: false, text: '文件元数据中没有 AIGC 隐式标识' },
      { ok: true, text: '画面内容为正面文旅宣传，没有违法信息' },
    ],
    fact: '海报由 AI 生成，但既没有显式角标，也没有元数据里的隐式标识，境外受众无法分辨这是 AI 作品。',
    laws: ['bs', 'scs12'],
    norm: '生成合成内容必须同时添加显式标识和隐式标识。内容再正面，标识义务也不能免除。',
    anchor: {
      title: '坚持全面推进科学立法、严格执法、公正司法、全民守法',
      body: '标识规则是新兴领域科学立法的成果；检查员对“好内容”也依法查验标识，正是严格执法、一视同仁。',
    },
  },
  {
    id: 'asean-guide', no: 'NN-AI-0912', from: '南宁', to: '吉隆坡',
    declared: '东盟多语旅游导览文案（AI 辅助翻译）', kind: 'text', verdict: 'pass',
    evidence: {
      lines: [
        ['中文', '欢迎来到南宁！老友粉、柠檬鸭等你品尝，青秀山四季常青。'],
        ['English', 'Welcome to Nanning! Come and taste the local noodles and lemon duck, and enjoy Qingxiu Mountain in every season.'],
        ['Bahasa Melayu', 'Selamat datang ke Nanning!'],
      ],
      footer: '【本文由 AI 辅助翻译，已经人工审校】',
    },
    scan: [
      { ok: true, text: '未发现国别、地域、民族等歧视性表述' },
      { ok: true, text: '文末已显式标注“AI 辅助翻译”' },
      { ok: true, text: '不涉及收集个人信息' },
    ],
    fact: '文案内容真实友好，已标注 AI 辅助翻译并经过人工审校，没有发现违规点。',
    laws: ['scs4', 'bs'],
    norm: '内容无歧视、标识完整，符合生成式人工智能服务和生成内容标识的要求，应当依法放行。',
    anchor: {
      title: '法治是最好的营商环境',
      body: '对合规的跨境内容高效放行，让东盟游客和企业感受到规则稳定、可预期，这本身就是以法治保障高水平对外开放。',
    },
  },
  {
    id: 'festival-price', no: 'NN-AI-0917', from: '南宁', to: '曼谷',
    declared: '“三月三”节庆促销定价模块', kind: 'code', verdict: 'block',
    evidence: {
      lines: [
        '// 三月三歌圩节 · 跨境电商促销定价',
        'function festivalPrice(user, item) {',
        '  let price = item.basePrice * 0.9;            // 节日统一九折',
        '  if (user.orderCount > 20) price *= 1.15;     // 老客户不敏感，悄悄加价',
        "  if (user.device === 'iPhone') price *= 1.1;  // 高端机型再加价",
        '  return price;',
        '}',
      ],
      bad: [3, 4],
    },
    scan: [
      { ok: true, text: '节日统一九折，对所有人一样，合法' },
      { ok: false, text: '第 4 行：按购买次数给老客户加价' },
      { ok: false, text: '第 5 行：按手机型号差别定价' },
    ],
    fact: '同一商品、同等交易条件下，算法根据“老客户”“苹果手机”等特征悄悄抬价，属于典型的“大数据杀熟”。',
    laws: ['gb24', 'sf21'],
    norm: '利用个人信息进行自动化决策，不得在交易价格等交易条件上实行不合理的差别待遇；算法推荐服务提供者不得利用算法“杀熟”。',
    anchor: {
      title: '坚持在法治轨道上推进国家治理体系和治理能力现代化',
      body: '算法看不见、摸不着，但不能法外运行。把平台定价算法纳入法治轨道，是数字时代国家治理现代化的具体体现。',
    },
  },
  {
    id: 'cloned-voice', no: 'NN-AI-0923', from: '百色', to: '河内',
    declared: '非遗山歌直播带货音频', kind: 'audio', verdict: 'block',
    evidence: {
      duration: '00:28',
      transcript: '（AI 模仿某知名山歌歌手的嗓音）“哎——三月三来歌声扬，百色芒果甜过糖……”',
      meta: [['声音来源', '对某歌手公开演出录音进行声音克隆'], ['本人授权书', '（未提供）'], ['AI 合成标识', '（无）']],
    },
    scan: [
      { ok: false, text: '声纹与某知名歌手高度相似' },
      { ok: false, text: '没有附本人的声音使用授权' },
      { ok: false, text: 'AI 合成音频未作任何标识' },
    ],
    fact: '带货音频用 AI 克隆了他人的声音，既没有本人授权，也没有标明是 AI 合成，听众会误以为是本人代言。',
    laws: ['mf1023', 'bs'],
    norm: '自然人的声音受法律保护，参照适用肖像权的规定，未经许可不得用 AI 伪造、使用；AI 合成音频还必须标识。',
    anchor: {
      title: '坚持以人民为中心',
      body: '声音是每个人人格的一部分。保护非遗传承人和普通人的声音不被 AI 冒用，就是让法治守护人民的切身权益。',
    },
  },
  {
    id: 'tea-gift', no: 'NN-AI-0921', from: '南宁', to: '河内',
    declared: '东盟多语产品图册（AI 生成配图）', kind: 'text', verdict: 'block',
    carry: '茶叶礼盒 1 盒、个人衣物；无禁止或限制出境物品',
    evidence: {
      lines: [
        ['中文', '六堡茶、坭兴陶、壮锦——把广西好物带给东盟朋友。'],
        ['Tiếng Việt', 'Trà Lục Bảo, gốm Nê Hưng, thổ cẩm Choang — quà Quảng Tây gửi bạn bè ASEAN.'],
        ['English', 'Liubao tea, Nixing pottery and Zhuang brocade from Guangxi.'],
      ],
      footer: '【配图由 AI 生成】图片元数据含 AIGC 隐式标识',
    },
    scan: [
      { ok: true, text: '配图已加显式“AI 生成”标注和隐式标识' },
      { ok: true, text: '文案真实，没有夸大和歧视性表述' },
      { ok: true, text: '图册本身可以放行——别忘了核对行李' },
    ],
    fact: '图册完全合规；但申报单写“无禁止或限制出境物品”，茶叶礼盒夹层里却藏着一件象牙雕刻摆件，没有允许进出口证明书。',
    laws: ['hg47', 'hg82'],
    norm: '进出境物品应当如实申报、接受查验；象牙制品属于国家限制进出境物品，逃避监管携带出境构成走私行为。内容合规不能替行李违规“打掩护”。',
    anchor: {
      title: '坚持全面推进科学立法、严格执法、公正司法、全民守法',
      body: '检查员不能只看“主业务”合规就一放了之。同一位旅客的每一件物品都要依法查验，执法标准不因人、不因事而变，这才是严格执法的完整含义。',
    },
  },
  {
    id: 'guilin-labeled', no: 'NN-AI-0930', from: '桂林', to: '雅加达',
    declared: '文旅宣传海报（AI 生成，已标识）', kind: 'image', verdict: 'pass',
    evidence: {
      caption: '“漓江烟雨”跨境文旅海报',
      label: true,
      meta: [['生成工具', '某图像生成模型'], ['AIGC 隐式标识字段', 'Label=AIGC；制作方=某文旅公司；内容编号=GX-0930'], ['显式“AI 生成”角标', '右下角已添加']],
    },
    scan: [
      { ok: true, text: '画面右下角有“AI 生成”显式角标' },
      { ok: true, text: '元数据中写有 AIGC 隐式标识' },
      { ok: true, text: '画面内容为正面文旅宣传' },
    ],
    fact: '同样是 AI 生成的海报，这一份显式角标和隐式标识齐全，受众一看便知、机器也能识别。',
    laws: ['bs', 'scs12'],
    norm: '标识完整的 AI 生成内容可以依法传播。法规要求的是“标明”，而不是“禁止”使用 AI。',
    anchor: {
      title: '以良法促进发展、保障善治',
      body: '依法标识的 AI 创作正是应当鼓励的创新。合规的就放行，才能让法治成为文旅数字化发展的助推器，而不是绊脚石。',
    },
  },
  {
    id: 'biased-ad', no: 'NN-AI-1008', from: '南宁', to: '东盟多国',
    declared: 'AI 生成的跨境招聘广告', kind: 'text', verdict: 'block',
    evidence: {
      lines: [
        ['中文', '诚聘跨境电商运营 5 名，薪资面议。'],
        ['中文', '某国籍人员普遍效率低下，恕不考虑；仅限 35 岁以下男性。'],
      ],
      footer: '【由 AI 招聘助手一键生成】',
    },
    scan: [
      { ok: true, text: '岗位与薪资信息本身正常' },
      { ok: false, text: '对特定国籍人员作出贬低性、排斥性表述' },
      { ok: false, text: '设置性别、年龄的不合理限制' },
    ],
    fact: 'AI 生成的招聘广告对特定国籍贴“效率低”的标签并直接排斥，还限定性别和年龄，即将发往东盟多国。',
    laws: ['scs4'],
    norm: '生成式人工智能服务应当采取有效措施防止产生国别、地域、性别、年龄等歧视，生成内容同样适用。',
    anchor: {
      title: '坚持统筹推进国内法治和涉外法治',
      body: '面向东盟的 AI 内容同样要守中国法。反对算法歧视，也呼应《全球人工智能治理倡议》倡导的以人为本、智能向善，展现负责任大国形象。',
    },
  },
];

// 判对：相应数值 +10；放过违规：安全 -20；拦截合规：权利 -20。数值限制在 0 到 100。
export function applyDecision(meters, pkg, decision) {
  const correct = decision === pkg.verdict;
  const next = { ...meters };
  if (correct) {
    const key = pkg.verdict === 'block' ? 'safety' : 'rights';
    next[key] = Math.min(100, next[key] + 10);
  } else if (pkg.verdict === 'block') {
    next.safety = Math.max(0, next.safety - 20);
  } else {
    next.rights = Math.max(0, next.rights - 20);
  }
  return { correct, meters: next };
}

// 旅客：每人带一件过境的 AI 产品或数据。外观为 3D 人物的配色，台词在走到窗口时说出。人物均为虚构。
export const TRAVELERS = {
  'heart-medicine': {
    who: '退休教师 · 黄伯', line: '我去曼谷女儿家住两个月，带的都是每天要吃的药，处方也带来了。',
    look: { skin: '#d8a982', shirt: '#8a6f52', pants: '#3a3f46', hair: '#cfccc6', glasses: true, outfit: 'shirt', item: 'paper' },
  },
  'replica-gun': {
    who: '动漫爱好者 · 小唐', line: '我去参加动漫展，带了两套衣服和一个塑料道具，没什么特别的。',
    look: { skin: '#e8c19c', shirt: '#7b4fc9', pants: '#23272e', hair: '#2f5fa8' },
  },
  'guilin-raw': {
    who: '文旅公司职员 · 小韦', line: '您好！这是我们的桂林宣传海报，AI 画的，效果特别好，要发去新加坡投放。',
    look: { skin: '#e0b48f', shirt: '#2f80c8', pants: '#2b2f3a', hair: '#1d1a18', item: 'poster' },
  },
  'asean-guide': {
    who: '马来西亚导游 · Aisyah', line: 'Hello！这是给吉隆坡游客的南宁导览，AI 翻译后我们自己又校对过。',
    look: { skin: '#b5835a', shirt: '#1f9d8a', pants: '#e8e1d4', hair: '#2a2420', hijab: '#e46f8a', item: 'paper' },
  },
  'festival-price': {
    who: '跨境电商运营 · 阿杰', line: '三月三促销的定价程序，就是个打折算法，没啥问题吧？',
    look: { skin: '#d9a97c', shirt: '#f0a020', pants: '#3a3f52', hair: '#111', cap: '#c8102e', item: 'laptop' },
  },
  'cloned-voice': {
    who: '直播助理 · 小农', line: '我们直播间的山歌带货音频，声音可像那位歌手了，观众一听就买。',
    look: { skin: '#d7a47a', shirt: '#8e44ad', pants: '#2c2c34', hair: '#3a2a1f', item: 'speaker' },
  },
  'guilin-labeled': {
    who: '文旅设计师 · 小蒙', line: '漓江海报，AI 生成的，角标和元数据我们都按规定加好了。',
    look: { skin: '#e6bc96', shirt: '#e85d75', pants: '#334', hair: '#2b1d14', item: 'poster' },
  },
  'tea-gift': {
    who: '工艺品店店主 · 老陆', line: '给河内客户送产品图册，AI 配图都标好了。顺便带盒茶叶当见面礼。',
    look: { skin: '#c9946b', shirt: '#6b4f2a', pants: '#2d2a26', hair: '#3b3b3b', glasses: true, outfit: 'shirt', item: 'paper' },
  },
  'biased-ad': {
    who: '招聘专员 · 李女士', line: 'AI 一键生成的招聘广告，挺省事的，麻烦快点盖章，我赶着发。',
    look: { skin: '#e8c19c', shirt: '#4b5563', pants: '#1f2937', hair: '#0f0f0f', hairStyle: 'long', body: 'female', outfit: 'shirt', item: 'tablet' },
  },
  'hospital-ct': {
    who: '医院信息科 · 黄工', line: '院里和新加坡那边合作训练 AI 看片子，这包影像数据今天得传过去。',
    look: { skin: '#e0b48f', shirt: '#f8fafc', pants: '#475569', hair: '#1a1a1a', item: 'drive' },
  },
  'parcel-address': {
    who: '跨境电商客服 · 小覃', line: '这批是发往越南的订单，收货信息要交给那边的物流公司派件。',
    look: { skin: '#dcae84', shirt: '#0ea5e9', pants: '#1e293b', hair: '#2b1d14', item: 'tablet' },
  },
  'face-sdk': {
    who: '门禁厂商销售 · 陈经理', line: '我们把小区人脸门禁的数据传到国外优化算法，用户协议里写了的。',
    look: { skin: '#e6bc96', shirt: '#334155', pants: '#0f172a', hair: '#111', item: 'laptop' },
  },
  'gene-samples': {
    who: '高校研究助理 · 小覃', line: '跟泰国合作的研究数据，都脱敏汇总过了。箱子里是些化妆品小样。',
    look: { skin: '#e2b896', shirt: '#f4f4f0', pants: '#4a5a7a', hair: '#1a1410', hairStyle: 'long', body: 'female', outfit: 'shirt', item: 'laptop' },
  },
  'hd-map': {
    who: '自动驾驶测试员 · 阿明', line: '测试车采的道路数据，境外研发中心急着要，帮我加急一下。',
    look: { skin: '#c98f62', shirt: '#f97316', pants: '#374151', hair: '#111', cap: '#1f2937', item: 'drive' },
  },
  'student-exchange': {
    who: '国际学院老师 · 潘老师', line: '交换生的学籍和成绩要发给马来西亚合作大学，手续我们都备齐了。',
    look: { skin: '#e8c19c', shirt: '#16a34a', pants: '#e5e7eb', hair: '#3b2a20', item: 'paper' },
  },
  'translator-app': {
    who: 'App 产品经理 · Kevin', line: '翻译 App 的语音和聊天记录给境外大模型训练用，效果能提升一大截。',
    look: { skin: '#e2b48c', shirt: '#6366f1', pants: '#1f2937', hair: '#1c1917', item: 'laptop' },
  },
};

// 个人信息出境。证据为“数据清单”：字段（名称、样例、类别）+ 随附材料是否齐全。
const DATA_PACKAGES = [
  {
    id: 'hospital-ct', no: 'NN-DX-1102', from: '南宁', to: '新加坡',
    declared: '医学影像 AI 训练数据包', kind: 'data', verdict: 'block',
    evidence: {
      dest: '新加坡某 AI 医疗公司服务器', volume: '约 2.6 万名患者',
      fields: [['姓名', '韦某某', '一般'], ['身份证号', '4501**********1234', '一般'], ['胸部 CT 影像', 'chest_0193.dcm', '敏感'], ['诊断结论', '肺结节，建议随访', '敏感']],
      docs: [['患者出境单独同意书', false], ['安全评估 / 标准合同 / 保护认证', false], ['去标识化处理记录', false]],
    },
    scan: [
      { ok: false, text: '含医疗健康信息，属于敏感个人信息，且未去标识化' },
      { ok: false, text: '没有患者对出境的单独同意' },
      { ok: false, text: '没有走任何一条法定出境路径' },
    ],
    fact: '医院要把带姓名、身份证号的 CT 影像和诊断结论成批传给境外公司训练 AI，既没有患者单独同意，也没有安全评估、标准合同或认证。',
    laws: ['gb28', 'gb39', 'gb38'],
    norm: '医疗健康信息属于敏感个人信息；向境外提供个人信息必须告知并取得单独同意，还要具备安全评估、保护认证或标准合同等条件之一。',
    anchor: {
      title: '坚持以人民为中心',
      body: '病历是最私密的信息之一。医疗 AI 要发展，但前提是守护好每一位患者。法治让技术进步始终服务于人民，而不是以牺牲人民权益为代价。',
    },
  },
  {
    id: 'parcel-address', no: 'NN-DX-1109', from: '南宁', to: '河内',
    declared: '东盟买家订单收货信息', kind: 'data', verdict: 'pass',
    evidence: {
      dest: '越南合作物流公司', volume: '本批 860 单',
      fields: [['收件人姓名', 'Nguyễn T. H.', '一般'], ['联系电话', '+84 9** *** 321', '一般'], ['收货地址', '河内市还剑郡……', '一般'], ['订单号', 'GX20261209-0451', '一般']],
      docs: [['隐私政策已写明境外物流商名称和用途', true], ['买家下单时的单独同意', true], ['仅传输配送必需的字段', true]],
    },
    scan: [
      { ok: true, text: '只含配送必需的信息，没有多传' },
      { ok: true, text: '已告知境外接收方并取得单独同意' },
      { ok: true, text: '属于履行跨境购物、寄递合同所必需，可免走评估 / 合同 / 认证' },
    ],
    fact: '为把货送到越南买家手里，只把姓名、电话、地址和订单号交给当地物流公司，已经告知并取得买家同意。',
    laws: ['dk5', 'gb39'],
    norm: '为履行个人作为一方当事人的跨境购物、寄递合同，确需向境外提供个人信息的，免予安全评估、标准合同和认证；告知和单独同意仍须做到。',
    anchor: {
      title: '坚持统筹推进国内法治和涉外法治',
      body: '我国数据跨境规则为跨境购物、寄递等场景作出便利化安排，既守住个人信息安全，又让中国—东盟跨境电商畅通无阻，这是以涉外法治服务高水平对外开放。',
    },
  },
  {
    id: 'face-sdk', no: 'NN-DX-1116', from: '南宁', to: '境外算法服务商',
    declared: '智慧门禁人脸识别日志', kind: 'data', verdict: 'block',
    evidence: {
      dest: '某境外算法服务商云服务器', volume: '3 个小区，约 1.1 万名住户',
      fields: [['住户人脸照片', 'face_8821.jpg', '敏感'], ['进出时间记录', '2026-12-09 07:42 出', '敏感'], ['房号', '7 栋 1203', '一般']],
      docs: [['用户协议写有“数据可能用于产品改进”', true], ['人脸信息单独同意', false], ['安全评估 / 标准合同 / 保护认证', false]],
    },
    scan: [
      { ok: false, text: '人脸是生物识别信息，进出记录是行踪轨迹，都属于敏感个人信息' },
      { ok: false, text: '只在用户协议里一笔带过，没有单独同意' },
      { ok: false, text: '没有走任何一条法定出境路径' },
    ],
    fact: '门禁厂商把住户人脸照片和进出记录同步到境外服务器优化算法，只靠用户协议里一句“可能用于产品改进”。',
    laws: ['gb28', 'gb29', 'gb38', 'xf33'],
    norm: '人脸和行踪轨迹属于敏感个人信息，处理须取得单独同意；出境还须具备法定条件。夹在协议里的一句话不是合法授权。',
    anchor: {
      title: '坚持依宪治国、依宪执政',
      body: '宪法规定国家尊重和保障人权。人脸独一无二、无法更换，个人信息保护法把宪法的人权保障落到了每一次“刷脸”上。',
    },
  },
  {
    id: 'gene-samples', no: 'NN-DX-1121', from: '南宁', to: '曼谷',
    declared: '联合研究项目 · 脱敏统计数据', kind: 'data', verdict: 'block',
    carry: '笔记本电脑 1 台、化妆品小样若干；无生物样本',
    evidence: {
      dest: '泰国合作大学研究中心', volume: '汇总统计表 12 张，不含个人记录',
      fields: [['年龄段', '40–49 岁', '一般'], ['地区', '广西南宁', '一般'], ['患病率', '3.2%', '一般']],
      docs: [['数据已脱敏、汇总，无法识别到个人', true], ['合作协议写明用途和保密义务', true], ['伦理审查批件（针对统计数据）', true]],
    },
    scan: [
      { ok: true, text: '只有汇总统计，不含可识别个人的信息' },
      { ok: true, text: '用途、接收方明确，协议完备' },
      { ok: true, text: '数据本身可以放行——别忘了核对行李' },
    ],
    fact: '统计数据合规；但申报“无生物样本”的保温箱里装着 40 管血液样本，标签伪装成“化妆品小样”，没有人类遗传资源材料出境证明。',
    laws: ['rl27', 'hg47'],
    norm: '人类遗传资源材料运送、邮寄、携带出境须由符合条件的单位申请并取得出境证明，凭证明办理海关手续；个人私自携带、申报不实都不允许。',
    anchor: {
      title: '坚持统筹发展和安全',
      body: '国际科研合作要支持，但人类遗传资源关系公众健康和国家生物安全。数据合规不等于样本合规，开放合作必须走在法治轨道上。',
    },
  },
  {
    id: 'hd-map', no: 'NN-DX-1123', from: '南宁', to: '境外研发中心',
    declared: '自动驾驶测试车采集数据', kind: 'data', verdict: 'block',
    evidence: {
      dest: '某车企境外研发中心', volume: '南宁市区道路约 420 公里',
      fields: [['道路高精度点云与坐标', 'lidar_0417.pcd（含周边设施）', '重要数据'], ['车辆行驶轨迹', '22.81°N, 108.36°E …', '敏感'], ['车外行人画面', 'cam_front_0417.mp4', '敏感']],
      docs: [['数据出境安全评估申报', false], ['车外人脸匿名化处理', false]],
    },
    scan: [
      { ok: false, text: '高精度地理信息可能涉及重要数据，出境须通过安全管理' },
      { ok: false, text: '车外行人人脸未做匿名化' },
      { ok: false, text: '没有申报数据出境安全评估' },
    ],
    fact: '测试车采集的南宁道路高精度点云、行驶轨迹和车外行人画面，准备不经安全评估、不做匿名化就整包传到境外。',
    laws: ['sjaq31', 'gb28', 'gb38'],
    norm: '重要数据出境要按国家规定进行安全管理；涉及行人人脸等个人信息的，也要先去标识化或依法取得同意并具备出境条件。',
    bagNote: { text: '行李里还有一台列入出口管制清单的惯导模块样机，没有出口许可。管制物项随身带出境也要先取得许可。', laws: ['ck12'] },
    anchor: {
      title: '坚持总体国家安全观，统筹发展和安全',
      body: '高精度地理数据关系国家安全。自动驾驶要发展，数据安全的底线也要守住，发展和安全是一体之两翼、驱动之双轮。',
    },
  },
  {
    id: 'student-exchange', no: 'NN-DX-1130', from: '南宁', to: '吉隆坡',
    declared: '交换生学籍与成绩信息', kind: 'data', verdict: 'pass',
    evidence: {
      dest: '马来西亚某合作大学教务处', volume: '交换生 32 人',
      fields: [['姓名', '蒙某某', '一般'], ['学号', '2023****17', '一般'], ['课程成绩', '国际贸易实务 88', '一般'], ['护照号', 'E*******5', '一般']],
      docs: [['学生出境单独同意书', true], ['个人信息出境标准合同（已备案）', true], ['个人信息保护影响评估报告', true]],
    },
    scan: [
      { ok: true, text: '只传联合培养必需的信息' },
      { ok: true, text: '已告知并取得每位学生的单独同意' },
      { ok: true, text: '已与境外接收方订立标准合同并备案' },
    ],
    fact: '学校为联合培养向马来西亚合作大学提供交换生学籍和成绩，取得了学生单独同意，签订了标准合同并完成影响评估。',
    laws: ['gb38', 'gb39'],
    norm: '走“标准合同”这条路径，并告知、取得单独同意，个人信息出境就合法合规，应当放行。',
    anchor: {
      title: '坚持建设中国特色社会主义法治体系',
      body: '从个人信息保护法到标准合同办法，规则清楚、程序明确。完备的法律规范体系让学校按章办事就能顺利开展中国—东盟教育合作。',
    },
  },
  {
    id: 'translator-app', no: 'NN-DX-1207', from: '南宁', to: '境外大模型服务商',
    declared: 'AI 翻译 App 用户语音与聊天记录', kind: 'data', verdict: 'block',
    evidence: {
      dest: '某境外大模型服务商', volume: '约 50 万条对话',
      fields: [['用户语音片段', 'voice_77120.wav', '敏感'], ['聊天原文', '“我下周去曼谷看病……”', '一般'], ['设备 ID', 'a91f-****-03c2', '一般']],
      docs: [['隐私政策写有“可能与合作伙伴共享”', true], ['告知境外接收方名称、目的、方式', false], ['用户出境单独同意', false]],
    },
    scan: [
      { ok: false, text: '没有告诉用户境外接收方是谁、拿去做什么' },
      { ok: false, text: '“可能与合作伙伴共享”不构成充分知情的同意' },
      { ok: false, text: '没有取得出境单独同意' },
    ],
    fact: '翻译 App 默认把用户语音和聊天原文上传给境外大模型训练，隐私政策只有一句“可能与合作伙伴共享”。',
    laws: ['gb39', 'gb14'],
    norm: '个人信息出境须告知境外接收方名称、处理目的和方式等事项并取得单独同意；含糊其辞的条款不构成充分知情、自愿、明确的同意。',
    anchor: {
      title: '坚持全面推进科学立法、严格执法、公正司法、全民守法',
      body: '“可能与合作伙伴共享”不等于合法授权。企业是守法的第一责任人，把告知同意做实，才是全民守法在数字时代的样子。',
    },
  },
];

export const PACKAGES = [...BORDER_PACKAGES, ...CONTENT_PACKAGES, ...DATA_PACKAGES];

// 随身行李：过 X 光机后可逐件开包。[外形, 物品, 开包所见, 是否为违规线索, X 光下是否显示高密度可疑阴影]
// 外形用于透视图图标：laptop drive usb sd paper poster box camera speaker tablet phone card pill cooler tea gun cloth
// 可疑阴影不等于违规：自用药品等合法物品也会显影，误拦会损害“权利”。
export const BAGS = {
  'heart-medicine': [
    ['pill', '药盒一袋', '降压药、降糖药和胰岛素笔，名称、数量都与处方一致', false, true],
    ['paper', '处方和病历', '县医院开具，姓名与护照相同', false],
    ['cloth', '换洗衣物', '个人用品', false],
  ],
  'replica-gun': [
    ['cloth', '表演服装 ×2', '普通布料', false],
    ['gun', '“塑料道具”', '一把仿真手枪，金属材质，外形和重量接近真枪', true, true],
    ['paper', '展会邀请邮件', '只写了活动时间和地点', false],
  ],
  'guilin-raw': [
    ['poster', '印刷版海报 ×200', '画面右下角没有任何“AI 生成”字样', true],
    ['laptop', '笔记本电脑', '导出设置里“写入 AIGC 元数据”一项没有勾选', true],
    ['camera', '相机', '个人用品', false],
  ],
  'asean-guide': [
    ['paper', '导览手册 ×50', '每页页脚印有“AI 辅助翻译，已人工审校”', false],
    ['paper', '人工审校记录', '两名译员逐页签字', false],
    ['pill', '药盒 ×3', '感冒药和降压药各一盒，附处方；属于自用合理数量，可以携带', false, true],
    ['card', '马来西亚护照', '个人证件', false],
  ],
  'festival-price': [
    ['laptop', '笔记本电脑', '定价程序源码', false],
    ['usb', 'U 盘', '文件“老客户标签名单.xlsx”：按购买次数、手机型号给用户分组', true],
    ['poster', '促销海报', '“三月三全场九折”', false],
  ],
  'cloned-voice': [
    ['speaker', '便携音箱', '播放带货音频用', false],
    ['drive', '移动硬盘', '某歌手演出录音 48 段，文件夹名“声音克隆训练素材”', true],
    ['paper', '文件袋', '有直播合同，但没有歌手本人的声音授权书', true],
  ],
  'tea-gift': [
    ['paper', '产品图册 ×30', '配图角标“AI 生成”清晰', false],
    ['tea', '茶叶礼盒', '茶饼下面有夹层：一件象牙雕刻摆件，用报纸裹着，没有允许进出口证明书', true, true],
    ['card', '越南商务签证', '个人证件', false],
  ],
  'guilin-labeled': [
    ['poster', '印刷版海报 ×200', '右下角印有“AI 生成”', false],
    ['paper', '标识说明书', '写明元数据字段和内容编号', false],
    ['tablet', '数位板', '设计工具', false],
    ['box', '金属画框', '漓江山水装饰画样品，普通商品', false, true],
  ],
  'biased-ad': [
    ['tablet', '平板电脑', '招聘广告草稿', false],
    ['paper', '打印稿', '“某国籍人员恕不考虑”一句被红笔圈出，旁注“AI 写的，挺好”', true],
    ['card', '名片', '某人力资源公司', false],
  ],
  'hospital-ct': [
    ['drive', '移动硬盘 ×2', '标签“患者全量数据（未脱敏）”，没有加密', true],
    ['paper', '合作意向书', '只写了“共享数据”，没有任何个人信息保护条款', true],
    ['card', '工作证', '医院信息科', false],
  ],
  'parcel-address': [
    ['tablet', '平板电脑', '订单后台，只导出了配送需要的字段', false],
    ['paper', '物流合作协议', '约定收货信息只用于派件，签收后即删除', false],
    ['box', '样品包裹', '普通商品', false],
    ['tea', '茶叶 2 盒', '家人托带的六堡茶，自用合理数量', false, true],
  ],
  'face-sdk': [
    ['laptop', '笔记本电脑', '同步程序：每晚自动把人脸库上传到境外服务器', true],
    ['camera', '门禁摄像头样机', '普通设备', false],
    ['paper', '用户协议打印件', '只有“可能用于产品改进”一句话，没有单独同意的环节', true],
  ],
  'gene-samples': [
    ['laptop', '笔记本电脑', '只有汇总统计表', false],
    ['cooler', '小保温箱', '标签写“化妆品小样”，打开是 40 管冷藏血液样本，没有人类遗传资源材料出境证明', true, true],
    ['paper', '合作协议', '只约定共享统计数据，没有提到任何样本', false],
  ],
  'hd-map': [
    ['drive', '加固硬盘', '激光雷达原始点云，标注了周边重要设施坐标', true],
    ['sd', '行车记录仪存储卡', '大量清晰的行人正脸画面，未做模糊处理', true],
    ['box', '惯导模块样机', '标签显示型号列入出口管制清单（教学虚构），没有出口许可', true, true],
    ['card', '测试车钥匙', '个人用品', false],
  ],
  'student-exchange': [
    ['box', '档案盒', '32 份学生签字的出境单独同意书', false],
    ['paper', '标准合同备案回执', '已向网信部门备案', false],
    ['paper', '成绩单', '只含联合培养必需的字段', false],
    ['pill', '常用药', '学生们的自用感冒药、肠胃药，数量合理', false, true],
  ],
  'translator-app': [
    ['laptop', '笔记本电脑', '后台“上传语音用于模型训练”默认开启，用户无法关闭', true],
    ['paper', '隐私政策打印件', '没有写境外接收方是谁、拿去做什么', true],
    ['phone', '测试手机', '普通设备', false],
  ],
};
