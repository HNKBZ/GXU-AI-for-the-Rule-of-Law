// 人机共审模拟法庭的案件编号与证据编号。前端案件数据和后端投票校验共用，避免两边不一致。
export const COURT_CASES = {
  'voice-clone': ['drive', 'report', 'chat', 'contract', 'comments', 'loss'],
};
// 预设问题编号，与前端案件数据一致
export const COURT_QUESTIONS = {
  'voice-clone': ['p-consent', 'p-loss', 'p-know', 'd-ai', 'd-consent', 'd-chat', 'd-profit', 'w-who', 'w-told', 'w-label'],
};
export const FINDING_VALUES = ['accept', 'doubt', 'reject'];
// 多人房间的庭审步骤和可选的投票时长（秒）
export const ROOM_STEPS = ['lobby', 'open', 'evidence', 'ask', 'vote', 'advice', 'rule'];
export const VOTE_SECONDS = [30, 60, 120, 180];
export const OPINION_SIDES = ['plaintiff', 'defendant', 'unsure'];
export const REASON_MAX = 80;
