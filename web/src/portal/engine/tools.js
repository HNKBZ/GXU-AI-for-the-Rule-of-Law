// 维权文书、学术红绿灯与算法黑箱模拟模型。

export const LETTER_TYPES = [
  {
    id: 'pricing', name: '大数据杀熟', target: '市场监督管理部门（12315）',
    laws: ['gb24', 'sf21', 'xb55'],
    demands: ['退还差价', '按价款三倍增加赔偿（不足 500 元按 500 元）', '停止对本人实行差别定价', '提供不针对个人特征的选项'],
    evidence: ['本人账号下单页面截图（含时间、价格）', '同一时间他人账号或其他渠道的价格截图', '订单详情与支付凭证', '与平台客服的沟通记录', '录屏：同一商品在不同账号下的比价过程'],
  },
  {
    id: 'deepfake', name: 'AI 换脸 / 盗用声音', target: '网信部门违法和不良信息举报中心（12377）及涉事平台',
    laws: ['mf1019', 'mf1023', 'bs'],
    demands: ['立即删除侵权内容并断开链接', '披露上传者及生成服务提供者信息', '公开赔礼道歉', '赔偿精神损害及维权合理开支'],
    evidence: ['侵权内容链接、截图及录屏（含发布时间、账号）', '可证明本人身份与肖像、声音的材料', '内容传播范围证明（播放量、转发量）', '必要时通过公证或可信时间戳固定证据', '因此产生损失的证明材料'],
  },
  {
    id: 'fraud', name: '消费欺诈 / 虚假宣传', target: '市场监督管理部门（12315）',
    laws: ['xb8', 'xb55', 'xb26'],
    demands: ['退还货款', '按价款三倍增加赔偿（不足 500 元按 500 元）', '责令商家停止虚假宣传'],
    evidence: ['商品宣传页面截图', '订单、支付凭证与物流记录', '实物照片或检测报告', '与商家的沟通记录'],
  },
];

function today() {
  const d = new Date();
  return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
}

// form: { type, platform, date, amount, facts, name, contact, demands: [] }
export function buildLetter(form, lawIndex) {
  const type = LETTER_TYPES.find(t => t.id === form.type) || LETTER_TYPES[0];
  const laws = type.laws.map(id => lawIndex[id]).filter(Boolean);
  const demands = form.demands?.length ? form.demands : type.demands;
  const lines = [
    '投诉举报书',
    '',
    '致：' + type.target,
    '',
    '投诉人：' + (form.name || '（姓名）') + '　联系方式：' + (form.contact || '（电话或邮箱）'),
    '被投诉方：' + (form.platform || '（平台或商家名称）'),
    '',
    '一、事实经过',
    (form.date ? form.date + '，' : '') + (form.facts || '（请描述事情经过）') + (form.amount ? '涉及金额 ' + form.amount + ' 元。' : ''),
    '',
    '二、投诉请求',
    ...demands.map((d, i) => (i + 1) + '. ' + d + '；'),
    '',
    '三、法律依据',
    ...laws.map(law => '《' + law.law + '》' + law.article + (law.verbatim ? '：“' + law.text + '”' : '（要点）：' + law.text)),
    '',
    '综上，被投诉方的行为侵害了本人合法权益，恳请依法调查处理。',
    '',
    '投诉人：' + (form.name || '__________'),
    today(),
  ];
  return { title: type.name + '投诉举报书', text: lines.join('\n'), evidence: type.evidence };
}

export const ACADEMIC_USES = [
  { id: 'search', name: '检索资料、了解概念', base: 'green' },
  { id: 'polish', name: '润色语句、检查语法', base: 'green' },
  { id: 'translate', name: '翻译外文文献', base: 'green' },
  { id: 'outline', name: '生成提纲或思路建议', base: 'yellow' },
  { id: 'code', name: '辅助编写或调试实验代码', base: 'yellow' },
  { id: 'paragraph', name: '直接生成正文段落', base: 'red' },
  { id: 'data', name: '生成实验数据、图表或结论', base: 'red' },
  { id: 'reference', name: '生成参考文献列表', base: 'red' },
  { id: 'ghost', name: '生成全文后直接提交', base: 'red' },
];

// 根据使用方式与是否声明给出红黄绿灯。
export function academicLight(selected, declared) {
  const uses = ACADEMIC_USES.filter(u => selected.includes(u.id));
  if (!uses.length) return { light: 'none', items: [] };
  const items = uses.map(use => {
    let light = use.base;
    let note = '';
    if (use.id === 'ghost' || use.id === 'data') note = '属于代写或伪造，严重违反学术诚信，可能被认定为学术不端。';
    else if (use.id === 'reference') note = 'AI 常编造不存在的文献，必须逐条核实，未核实直接使用属于严重错误。';
    else if (use.id === 'paragraph') {
      light = declared ? 'yellow' : 'red';
      note = declared ? '已声明，但正文主体应为本人撰写，需遵守课程对 AI 生成比例的要求。' : '未声明直接使用 AI 生成的正文，存在代写风险。';
    } else if (use.base === 'yellow') {
      light = declared ? 'green' : 'yellow';
      note = declared ? '已如实声明，属合理辅助使用。' : '建议在文末声明使用了 AI 及其用途。';
    } else note = declared ? '属合理辅助使用。' : '合理辅助使用，建议一并声明。';
    return { ...use, light, note };
  });
  const order = { red: 3, yellow: 2, green: 1 };
  const light = items.reduce((worst, item) => (order[item.light] > order[worst] ? item.light : worst), 'green');
  return { light, items };
}

export function declarationTemplate(selected) {
  const names = ACADEMIC_USES.filter(u => selected.includes(u.id) && !['ghost', 'data'].includes(u.id)).map(u => u.name);
  return '人工智能工具使用声明\n\n本人在完成本文过程中使用了 ________（工具名称及版本），用途为：' +
    (names.length ? names.join('、') : '________') +
    '。AI 生成的内容均经本人核实、修改，文中观点、数据与结论由本人负责。本文未使用 AI 代写正文主体，所引文献均经本人逐一核对。\n\n声明人：________　日期：________';
}

const clamp = value => Math.max(0, Math.min(100, Math.round(value)));

// 算法黑箱教学模型：四个参数 0–100，输出三个场景的指标。仅为教学示意，非真实数据。
export function simulateAlgorithm({ profit, fairness, privacy, regulation }) {
  const riderRisk = clamp(18 + 0.62 * profit - 0.28 * fairness - 0.3 * regulation);
  const priceGap = clamp(0.42 * profit - 0.22 * fairness - 0.2 * regulation - 0.1 * privacy);
  const dataUse = clamp(30 + 0.5 * profit - 0.55 * privacy - 0.2 * regulation);
  const languages = [
    { name: '普通话', base: 96, gap: 0 },
    { name: '桂柳话', base: 74, gap: 0.12 },
    { name: '壮语', base: 58, gap: 0.3 },
    { name: '越南语', base: 70, gap: 0.2 },
    { name: '泰语', base: 66, gap: 0.22 },
  ].map(lang => ({
    name: lang.name,
    accuracy: clamp(lang.base + lang.gap * (fairness - 50) * 0.9 - lang.gap * (profit - 50) * 0.3),
  }));
  const spread = Math.max(...languages.map(l => l.accuracy)) - Math.min(...languages.map(l => l.accuracy));
  const warnings = [];
  if (riderRisk >= 60) warnings.push({ text: '骑手超时与交通安全风险偏高', law: 'sf20' });
  if (priceGap >= 20) warnings.push({ text: '老用户与新用户价差明显，涉嫌大数据杀熟', law: 'sf21' });
  if (dataUse >= 60) warnings.push({ text: '个人信息使用强度超出必要范围', law: 'gb6' });
  if (spread >= 30) warnings.push({ text: '小语种识别公平度差距过大', law: 'gb24' });
  return { riderRisk, priceGap, dataUse, languages, spread, warnings };
}
