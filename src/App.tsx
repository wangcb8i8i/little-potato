import { LibraryApp } from '@/pages/Library/LibraryApp';
import { FxLab } from '@/dev/FxLab';

/** 学习库（唯一链路）。旧的三站一课已删除，历史在 git 里。 */
export default function App() {
  // ?fx 是反馈对照台：只为「选哪一种回应」而存在，定了就删
  if (typeof location !== 'undefined' && location.search.includes('fx')) return <FxLab />;
  return <LibraryApp />;
}
