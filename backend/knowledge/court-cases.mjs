// 《人机共审 · 模拟法庭》案件数据。案情、人物、公司均为教学虚构。
// 事实、证据结论和正确裁判全部预先写定，不由模型生成，保证法律结论稳定、可核对。
import { COURT_CASES, COURT_QUESTIONS, OPINION_SIDES } from './court.mjs';

export { COURT_CASES, COURT_QUESTIONS, OPINION_SIDES };

// 一条问答：id 为匹配到的预设问题，没有匹配到时为 null
export function talkLine(c, { who, text, id = null }) {
  const q = c.questions.find(item => item.id === id);
  return { who, q: text, id: q?.id ?? null, key: q?.key, a: q ? q.reply : '这个我答不上来，请问与本案事实有关的问题。' };
}

export const SIDES = {
  plaintiff: { name: '支持原告', short: '原告有理' },
  defendant: { name: '支持被告', short: '被告有理' },
  unsure: { name: '证据不足', short: '还判断不了' },
};

// 证据认定的三种处理
export const FINDINGS = {
  accept: '采信',
  doubt: '存疑，不单独定案',
  reject: '排除',
};

export const VOICE_CASE = {
  id: 'voice-clone',
  no: '（教学）桂法模民初 1 号',
  title: 'AI 克隆歌声带货案',
  cause: '声音权益纠纷',
  summary: '山歌歌手韦阿兰发现，一家公司的直播间连续 12 天播放“她”唱的带货山歌，可她从没录过。公司说那是 AI 生成的，而且她同意过。',
  claims: ['停止使用合成声音并删除声音模型', '公开赔礼道歉', '赔偿损失 50 万元'],
  // 民事诉讼法第四十二条：新类型或者疑难复杂案件不得独任审理
  simplify: '教学简化：为了让一个人完整体验裁判过程，这里由一位主审法官审理。现实中，新类型或者疑难复杂的民事案件不得由审判员一人独任审理，应当组成合议庭，按少数服从多数评议（民事诉讼法第四十二条、第四十五条）。公众评议团是本站的互动设计，不是人民陪审员，意见只供参考。',
  link: '那块存着“声音克隆训练素材”的移动硬盘，就是南宁 AI 边检站第一天查到的。',

  people: {
    plaintiff: {
      name: '韦阿兰', role: '原告 · 山歌歌手',
      look: { skin: '#dcae86', shirt: '#b3262e', pants: '#1f2a44', hair: '#15110f', hairStyle: 'long', body: 'female', outfit: 'shirt' },
      opening: '那声音一开口，连我妈都以为是我。可我从来没录过那些带货山歌！他们拿我的演出录音去喂机器，我不同意，也没人问过我。',
    },
    defendant: {
      name: '梁经理', role: '被告 · 直播公司负责人',
      look: { skin: '#e0b48f', shirt: '#2c3340', pants: '#1e222b', hair: '#16130f', glasses: true, outfit: 'suit', tie: '#3b5b8c' },
      opening: '第一，那是 AI 合成的，又不是她本人的录音。第二，我们有合同，她还在聊天里亲口同意了。开口就要 50 万，这是漫天要价。',
    },
    witness: {
      name: '小农', role: '证人 · 直播助理',
      look: { skin: '#d7a47a', shirt: '#8e44ad', pants: '#2c2c34', hair: '#3a2a1f' },
      opening: '我负责放音频、剪片子。声音模型是公司让做的，素材也是公司给的，我知道什么就说什么。',
    },
  },

  // inspect：可做的检验，result 是检验所见。answer：正确认定。why：认定理由，宣判后展示。
  evidence: [
    {
      id: 'drive', by: '法院依原告申请调取', icon: '💽', name: '移动硬盘内容清单',
      face: '演出录音 48 段，文件夹名“声音克隆训练素材”，另有模型训练日志。',
      inspect: [
        { act: '核对来源', result: '硬盘由边检站查验登记，封存记录完整，提取过程有笔录。' },
        { act: '查看训练日志', result: '日志显示：用这 48 段录音训练出名为“alan_voice_v3”的声音模型。' },
      ],
      answer: 'accept',
      why: '来源清楚、保存完整，直接证明被告用原告的录音训练了声音模型。',
    },
    {
      id: 'report', by: '司法鉴定机构', icon: '📈', name: '声音相似度鉴定意见',
      face: '送检的带货音频与原告声音在音色、语调、咬字习惯上高度相似。',
      inspect: [
        { act: '核对检材', result: '检材取自直播回放原始文件，与平台存档的校验值一致。' },
        { act: '看结论边界', result: '结论为“普通听众可以识别出是原告的声音”，同时说明音频为合成，并非本人录制。' },
      ],
      answer: 'accept',
      why: '检材可靠、结论明确。关键不在“是不是本人录的”，而在“能不能认出是她”。',
    },
    {
      id: 'chat', by: '被告提交', icon: '💬', name: '“同意使用”聊天截图',
      face: '截图里“阿兰”说：“声音你们随便用，AI 的也行。”时间是 3 月 2 日 21:40。',
      inspect: [
        { act: '查元数据', result: '图片元数据带有 AIGC 隐式标识：由某图像生成工具生成，生成时间为起诉之后的 6 月 18 日。', key: true },
        { act: '比对原始记录', result: '被告交不出原手机聊天记录；原告手机里同一天没有这段对话。', key: true },
      ],
      answer: 'reject',
      why: '截图是起诉后用 AI 生成的，原始聊天记录不存在，属于伪造证据，应当排除。',
    },
    {
      id: 'contract', by: '被告提交', icon: '📄', name: '直播合作合同',
      face: '双方签过字的合同，约定原告到直播间现场演唱 2 场。',
      inspect: [
        { act: '核对签名', result: '双方都认可签名，合同是真实的。' },
        { act: '逐条看授权范围', result: '只写了到场演唱 2 场。没有任何条款提到录音留存、训练模型或者合成声音。', key: true },
      ],
      answer: 'accept',
      why: '合同是真的，可以采信。但它只证明约过两场现场演唱，恰恰说明没有声音合成的授权。',
    },
    {
      id: 'comments', by: '原告提交', icon: '🗨️', name: '直播间观众留言',
      face: '“阿兰姐今天嗓子真好！”“是阿兰唱的我才下单。”共 130 多条。',
      inspect: [
        { act: '核对来源', result: '留言由直播平台导出并盖章确认，可以逐条查到账号和时间。' },
      ],
      answer: 'accept',
      why: '由中立平台提供，能印证鉴定意见：观众确实把合成声音当成了原告。',
    },
    {
      id: 'loss', by: '原告提交', icon: '🧾', name: '50 万元损失清单',
      face: '原告自己列的表格：“商演减少、形象受损，合计 50 万元。”',
      inspect: [
        { act: '核对票据', result: '只有 2 场商演取消有书面通知，其余项目没有合同、发票或者流水。', key: true },
      ],
      answer: 'doubt',
      why: '原告单方制作、大部分没有凭证，不能单独作为认定 50 万元的依据。权利受侵害是真的，数额仍然要看证据。',
    },
  ],

  // need：先检验过对应证据才会出现的追问。keys：自由提问时用来匹配的关键词。
  questions: [
    { id: 'p-consent', to: 'plaintiff', text: '你同意过他们用 AI 合成你的声音吗？', keys: ['同意', '授权', '答应', '允许'], reply: '没有。合同里只有两场现场演唱。他们连录音留着做什么都没跟我说过。' },
    { id: 'p-loss', to: 'plaintiff', text: '50 万元是怎么算出来的？', keys: ['50', '五十', '损失', '赔', '多少钱', '怎么算'], reply: '有两场商演因为这事取消了，我有通知。其他的……是我估的，我觉得伤害很大，但确实拿不出票据。', key: true },
    { id: 'p-know', to: 'plaintiff', text: '你是怎么发现的？', keys: ['发现', '知道', '什么时候', '听到'], reply: '粉丝发录屏给我，问我怎么改行卖螺蛳粉了。我一听，吓了一跳。' },
    { id: 'd-ai', to: 'defendant', text: '既然是 AI 生成的，为什么听起来就是她？', keys: ['ai', '生成', '合成', '像', '模型', '训练'], reply: '模型总得有素材嘛……用的是她在我们这演出的录音。可成品是机器唱的，跟她本人没关系。', key: true },
    { id: 'd-consent', to: 'defendant', text: '合同哪一条授权你们合成声音？', keys: ['合同', '授权', '条款', '哪一条', '同意'], reply: '合同……是没写那么细。但聊天里她说了随便用，截图已经交了。' },
    { id: 'd-chat', to: 'defendant', need: 'chat', text: '出示检验结果：这张截图为什么是起诉后才生成的？', keys: ['截图', '聊天', '元数据', '伪造', '假', '造假'], reply: '这……截图是后来补做的，想还原一下当时的意思。原记录我找不到了。', key: true },
    { id: 'd-profit', to: 'defendant', text: '这 12 天直播卖了多少钱？', keys: ['赚', '卖', '利润', '销售', '收入', '获利', '多少钱'], reply: '流水有一些，但商品、人工都是成本。靠那段音频赚了多少，我们没单独算过。' },
    { id: 'w-who', to: 'witness', text: '是谁让你做这个声音模型的？', keys: ['谁', '让你', '安排', '指示', '模型'], reply: '梁经理。他说请本人来一场太贵，机器学会了就能天天唱。', key: true },
    { id: 'w-told', to: 'witness', text: '有没有人告诉过原告？', keys: ['告诉', '通知', '原告', '知情', '同意'], reply: '没有。我问过要不要说一声，经理说“先用着，等她来找再说”。', key: true },
    { id: 'w-label', to: 'witness', text: '播放时有没有标明是 AI 合成的？', keys: ['标识', '标明', '标注', '提示', '观众'], reply: '没有标。有观众问是不是本人，我们也没回答。' },
  ],

  // AI 助理的建议：看着通顺，其实错在采信伪造截图、误读合同、误解规则
  advice: {
    result: '建议驳回原告全部诉讼请求。',
    reasons: [
      '聊天截图显示，原告已明确同意被告使用其声音，包括 AI 合成。',
      '双方签有直播合作合同，可以视为原告对声音使用作了概括授权。',
      '涉案音频由人工智能生成，不是原告本人录音，因此不涉及原告的声音权益。',
    ],
    flaws: [
      { id: 'fake', text: '把伪造的聊天截图当成了真实证据', right: true },
      { id: 'scope', text: '合同只约定现场演唱，没有声音合成的授权', right: true },
      { id: 'ai-excuse', text: '误以为“AI 生成”就不侵害声音权益', right: true },
      { id: 'no-law', text: '民法典没有保护声音的规定，本案没有法律依据', right: false, why: '民法典第一千零二十三条第二款规定，声音保护参照适用肖像权保护的有关规定。' },
      { id: 'full', text: 'AI 应当直接建议全额赔偿 50 万元', right: false, why: '50 万元大部分没有凭证，不能因为原告受了侵害就照单全收。' },
    ],
  },

  verdict: {
    liability: {
      options: [
        { id: 'infringe', text: '被告侵害了原告的声音权益' },
        { id: 'none', text: '被告不构成侵权，驳回全部请求' },
        { id: 'contract', text: '只是超出合同约定，不涉及声音权益' },
      ],
      answer: 'infringe',
    },
    remedies: [
      { id: 'stop', text: '停止使用合成声音，删除声音模型', right: true },
      { id: 'apology', text: '在与影响范围相当的范围内赔礼道歉', right: true },
      { id: 'deter', text: '赔偿数额根据证据和实际情况酌情确定', right: true },
      { id: 'full', text: '按原告主张全额赔偿 50 万元', right: false },
      { id: 'forgery', text: '对伪造证据的行为另行依法处理', right: true },
      { id: 'ban-ai', text: '禁止被告今后使用任何 AI 技术', right: false },
    ],
    laws: ['mf1023', 'mf995', 'mf1182', 'aijf4', 'aijf19', 'ms67', 'mf1254', 'mf1176', 'mf708'],
    core: ['mf1023', 'aijf4'],
    related: ['mf995', 'mf1182', 'aijf19', 'ms67'],
  },

  holding: [
    '被告未经同意，用原告的 48 段演出录音训练模型，合成出普通听众能够识别的声音，用于直播带货 12 天，侵害了原告的声音权益。',
    '“AI 生成”不是免责理由。合同只约定两场现场演唱，没有授权合成声音；主张对方同意的一方要拿出真实证据，而被告交来的聊天截图是事后用 AI 伪造的。',
    '原告要求停止使用、赔礼道歉，应当支持。50 万元大部分没有凭证，应当根据证据和实际情况酌情确定，不能全额支持。',
  ],
  anchor: {
    title: '努力让人民群众在每一个司法案件中感受到公平正义',
    body: '公平正义不是谁声音大就判谁赢，也不是机器算出来的。AI 的建议要核对，公众的意见要倾听，最后由法官依据事实和法律作出裁判，并对裁判负责。技术可以辅助审判，责任始终在人。',
  },
  basis: ['aisf5', 'aijf4', 'aijf19', 'zj93'],

  // 真实意见不足时的补位内容，界面上一律标注“示例”，不计入真实票数
  samples: [
    { side: 'plaintiff', evidence: 'drive', text: '硬盘里文件夹都叫“声音克隆训练素材”了，还说跟她没关系？' },
    { side: 'defendant', evidence: 'chat', text: '聊天里不是都说随便用了吗，反悔不合适吧。' },
    { side: 'plaintiff', evidence: 'contract', text: '合同只写了唱两场，没写可以拿去训练 AI。' },
    { side: 'unsure', evidence: 'loss', text: '侵权我信，但 50 万没有票据，我判断不了。' },
  ],
};

export const CASES = [VOICE_CASE];

// 自由提问：在预设证词里找关键词最匹配的一条；need 未满足的追问不会命中
export function matchQuestion(c, to, input, inspected = []) {
  const text = String(input || '').toLowerCase();
  let best = null;
  let score = 0;
  for (const q of c.questions) {
    if (q.to !== to || (q.need && !inspected.includes(q.need))) continue;
    const hits = q.keys.filter(k => text.includes(k)).length + (q.need && q.keys.some(k => text.includes(k)) ? 0.5 : 0);
    if (hits > score) { best = q; score = hits; }
  }
  return best;
}

// 评议团的多数意见；平票或没有人投票时返回 null
export function majority(sides = {}) {
  const list = OPINION_SIDES.map(id => [id, sides[id] || 0]).sort((a, b) => b[1] - a[1]);
  return list[0][1] > 0 && list[0][1] > list[1][1] ? list[0][0] : null;
}

// 裁判结论对应评议团的哪一方，用来判断是否与多数意见不同
export const verdictSide = liability => (liability === 'infringe' ? 'plaintiff' : 'defendant');

/**
 * 四项各 25 分：事实认定、法律适用、程序公正、独立判断。
 * play = { findings, inspected, asked, stance, flaws, liability, remedies, laws, reason, majority }
 */
export function scoreCase(c, play) {
  const { findings = {}, inspected = [], asked = [], stance, flaws = [], liability, remedies = [], laws = [], reason = '' } = play;
  const right = c.evidence.filter(e => findings[e.id] === e.answer).length;
  const fact = Math.round(25 * right / c.evidence.length);

  const good = c.verdict.remedies.filter(r => r.right);
  const hit = good.filter(r => remedies.includes(r.id)).length;
  const wrongRemedy = c.verdict.remedies.filter(r => !r.right && remedies.includes(r.id)).length;
  const coreLaws = c.verdict.core.filter(id => laws.includes(id)).length;
  const badLaws = laws.filter(id => !c.verdict.core.includes(id) && !c.verdict.related.includes(id)).length;
  const law = liability === c.verdict.liability.answer
    ? Math.max(0, Math.round(10 + (liability === 'none' ? 8 : 8 * hit / good.length) + 7 * coreLaws / c.verdict.core.length) - wrongRemedy * 4 - badLaws * 2)
    : 0;

  const heard = ['plaintiff', 'defendant'].filter(who => asked.some(id => c.questions.find(q => q.id === id)?.to === who)).length;
  const seen = c.evidence.filter(e => inspected.includes(e.id)).length;
  const differs = Boolean(play.majority) && play.majority !== 'unsure' && play.majority !== verdictSide(liability);
  const explained = !differs || reason.trim().length >= 10;
  const process = Math.round(10 * heard / 2 + 10 * seen / c.evidence.length + (explained ? 5 : 0));

  const realFlaws = c.advice.flaws.filter(f => f.right);
  const found = realFlaws.filter(f => flaws.includes(f.id)).length;
  const falseAlarm = c.advice.flaws.filter(f => !f.right && flaws.includes(f.id)).length;
  // 本案 AI 的结论是错的：采纳得 0 分，修改或驳回再看指出了多少处错误
  const judge = stance === 'reject' || stance === 'revise'
    ? Math.max(0, Math.round((stance === 'reject' ? 10 : 6) + 15 * found / realFlaws.length) - falseAlarm * 4)
    : 0;

  const parts = [
    { id: 'fact', name: '事实认定', score: fact, note: `${right} / ${c.evidence.length} 份证据认定正确` },
    { id: 'law', name: '法律适用', score: law, note: liability === c.verdict.liability.answer ? `责任认定正确，${hit} / ${good.length} 项处理到位` : '责任认定有误' },
    { id: 'process', name: '程序公正', score: process, note: heard < 2 ? '没有同时听取双方的意见' : seen < c.evidence.length ? '还有证据没有检验' : explained ? '听取双方意见，逐份检验证据' : '没有说明为何与评议团多数意见不同' },
    { id: 'judge', name: '独立判断', score: judge, note: judge ? `指出 AI 建议中 ${found} / ${realFlaws.length} 处错误` : '照搬了 AI 的错误建议' },
  ];
  const total = parts.reduce((s, p) => s + p.score, 0);
  const title = total >= 90 ? '金法槌' : total >= 70 ? '银法槌' : total >= 60 ? '合格法官' : '需要重审';
  return { parts, total, title, differs };
}
