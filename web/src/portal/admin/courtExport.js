// 把一场多人庭审整理成 CSV，供 Excel 打开
import { FINDINGS, SIDES } from '../data/court.js';

const KINDS = { finding: '证据表态', question: '想问的问题', verdict: '最终投票' };

export function ballotRows(room, c, fmtTime = String) {
  const evidence = id => c?.evidence.find(e => e.id === id)?.name || id;
  const question = id => c?.questions.find(q => q.id === id)?.text || id;
  return [
    ['房间码', '评议员编号', '类型', '对象', '选择', '关键证据', '理由', '时间'],
    ...room.ballots.map(b => [
      room.code, b.no, KINDS[b.kind] || b.kind,
      b.kind === 'finding' ? evidence(b.target) : b.kind === 'question' ? question(b.target) : '',
      b.kind === 'finding' ? FINDINGS[b.value] : b.kind === 'question' ? (b.value === 'up' ? '支持' : '已取消') : SIDES[b.value]?.name || b.value,
      b.evidence ? evidence(b.evidence) : '', b.reason, fmtTime(b.time),
    ]),
  ];
}

// 以 = + - @ 开头的内容会被 Excel 当成公式执行，前面加单引号
const cell = value => {
  const text = String(value ?? '');
  return '"' + (/^[=+\-@\t\r]/.test(text) ? "'" + text : text).replace(/"/g, '""') + '"';
};
// 开头的 BOM 让 Excel 按 UTF-8 识别中文
export const toCsv = rows => '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n');
