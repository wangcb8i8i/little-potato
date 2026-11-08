import { LibraryApp } from '@/pages/Library/LibraryApp';
import { PicsPage } from '@/pages/Pics/PicsPage';

/** 学习库（唯一链路）。旧的三站一课已删除，历史在 git 里。 */
export default function App() {
  // 图鉴只在开发期存在：`?pics` 是拿眼睛验图的地方，不是给孩子用的入口
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('pics')) return <PicsPage />;
  return <LibraryApp />;
}
