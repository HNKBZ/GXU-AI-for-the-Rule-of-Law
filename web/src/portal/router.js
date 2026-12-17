// 基于 hash 的简易路由：#/popular?tool=letter。静态部署时无需服务器改写规则。
import { reactive } from 'vue';

function parse() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, search = ''] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(search)) };
}

export const route = reactive(parse());

window.addEventListener('hashchange', () => {
  const next = parse();
  const changedPage = next.path !== route.path;
  route.path = next.path;
  route.query = next.query;
  if (changedPage) window.scrollTo({ top: 0 });
});

export function href(path, query) {
  const search = query ? '?' + new URLSearchParams(query) : '';
  return '#' + path + search;
}

export function go(path, query) {
  location.hash = href(path, query);
}
