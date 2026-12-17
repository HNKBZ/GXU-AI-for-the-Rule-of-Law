// 隐私协议照妖镜：逐句识别风险条款，给出红/黄/绿标记、法律依据和风险评分。

const RULES = [
  { level: 'red', tag: '强制授权', law: 'gb16', test: s => /(不同意|拒绝|未授权|不授权|关闭).{0,15}(无法|不能|将不能|不可|不再).{0,10}(使用|提供|登录|注册)/.test(s) },
  { level: 'red', tag: '默认同意', law: 'gb14', test: s => /默认(勾选|同意|开启|授权)|视为(您)?(已)?同意/.test(s) },
  { level: 'red', tag: '永久保存', law: 'gb19', test: s => /(永久|无限期|长期).{0,6}(保存|保留|存储)/.test(s) },
  { level: 'red', tag: '免责霸王条款', law: 'xb26', test: s => /(不承担|概不负责|免除|不负).{0,8}(任何)?(责任)|最终解释权/.test(s) },
  {
    level: 'red', tag: '敏感信息未单独同意', law: 'gb29',
    test: s => /人脸|面部(特征|信息)|生物识别|指纹|声纹|虹膜/.test(s) && !/单独同意|单独授权|另行(征得|取得)/.test(s),
  },
  {
    level: 'red', tag: '向第三方提供', law: 'gb44',
    test: s => /(共享|提供|披露|转让|出售).{0,12}(第三方|合作伙伴|关联公司|广告主)/.test(s) && /(无需|不另行|不再).{0,6}(通知|同意|告知)/.test(s),
  },
  {
    level: 'yellow', tag: '向第三方共享', law: 'gb44',
    test: s => /(共享|提供|披露|转让).{0,12}(第三方|合作伙伴|关联公司|广告主)/.test(s) && !/(无需|不另行|不再).{0,6}(通知|同意|告知)/.test(s) && !/匿名化|去标识化/.test(s),
  },
  { level: 'yellow', tag: '用户画像', law: 'dzsw18', test: s => /(用户)?画像|个性化(推荐|广告)|精准营销|兴趣标签/.test(s) && !/(关闭|退出|不针对)/.test(s) },
  { level: 'yellow', tag: '可能过度收集', law: 'gb6', test: s => /通讯录|短信|通话记录|相册|剪贴板|已安装应用(列表)?|设备上的(其他)?应用/.test(s) },
  { level: 'yellow', tag: '行踪轨迹', law: 'gb28', test: s => /(精确)?(地理)?位置|行踪|轨迹|GPS/i.test(s) },
  { level: 'yellow', tag: '单方变更条款', law: 'xb26', test: s => /(有权|保留).{0,10}(随时|单方).{0,8}(修改|变更|更新)/.test(s) },
  { level: 'green', tag: '用户权利保障', law: 'gb44', test: s => /撤回(您的)?同意|注销账(号|户)|删除(您的)?个人信息|查阅.{0,4}复制|更正/.test(s) },
  { level: 'green', tag: '安全措施', law: 'gb6', test: s => /匿名化|去标识化|最小必要|加密(存储|传输)|单独同意/.test(s) },
];

const WEIGHT = { red: -14, yellow: -6, green: 3 };

export function splitSentences(text) {
  return String(text || '')
    .split(/(?<=[。；;！!？?\n])/)
    .map(s => s.trim())
    .filter(s => s.length > 1);
}

export function scanPolicy(text) {
  const sentences = splitSentences(text).map(sentence => {
    const hits = RULES.filter(rule => rule.test(sentence));
    const level = hits.some(h => h.level === 'red') ? 'red' : hits.some(h => h.level === 'yellow') ? 'yellow' : hits.length ? 'green' : 'none';
    return { sentence, level, hits: hits.map(({ level: l, tag, law }) => ({ level: l, tag, law })) };
  });
  const counts = { red: 0, yellow: 0, green: 0 };
  let score = 100;
  for (const item of sentences) {
    for (const hit of item.hits) {
      counts[hit.level]++;
      score += WEIGHT[hit.level];
    }
  }
  score = Math.max(0, Math.min(100, score));
  const grade = score >= 80 ? '较安全' : score >= 60 ? '需留意' : '高风险';
  return { sentences, counts, score, grade };
}

export const SAMPLE_POLICY = `欢迎使用“桂林随拍”App。为向您提供拍照美化服务，我们需要访问您的相机和相册。
为了帮助您快速找到好友，我们会读取您的通讯录和通话记录。若您不同意授权通讯录，将无法使用本应用的全部功能。
我们会采集您的人脸特征信息用于美颜和身份验证。
我们会根据您的浏览记录形成用户画像，用于个性化推荐和精准营销。
您的个人信息将被永久保存在我们的服务器上。
我们可能将您的信息共享给合作伙伴，且无需另行通知您。
本公司有权随时单方修改本协议，修改后的协议一经公布即生效。
因第三方原因导致的信息泄露，本公司不承担任何责任。
您可以通过“设置-隐私”撤回您的同意，或申请注销账号。`;
