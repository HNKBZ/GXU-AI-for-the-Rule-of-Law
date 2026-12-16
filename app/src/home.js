// web/src/home.js 与 app/src/home.js 内容相同，修改时请同步。

// 首页的功能入口。功能上线后在这里修改名称和说明。
export const FEATURES = [
  { name: '法律问答', summary: '描述遇到的问题，查找相关的法律依据' },
  { name: '法规检索', summary: '按关键词或条文编号查找法律法规' },
  { name: '案例检索', summary: '查找相似案件和裁判要点' },
];

export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return '上午好';
  if (hour >= 11 && hour < 13) return '中午好';
  if (hour >= 13 && hour < 18) return '下午好';
  return '晚上好';
}

export function welcome(isNewUser) {
  if (isNewUser === null) return '欢迎回来。';
  return isNewUser ? '注册成功，欢迎使用法镜 AI。' : '登录成功，欢迎回来。';
}

// 部分安卓机型没有完整的 Intl，这里自行拼接日期。
export function formatTime(time) {
  const date = new Date(time);
  const pad = number => String(number).padStart(2, '0');
  return date.getFullYear() + ' 年 ' + (date.getMonth() + 1) + ' 月 ' + date.getDate() + ' 日 '
    + pad(date.getHours()) + ':' + pad(date.getMinutes());
}
