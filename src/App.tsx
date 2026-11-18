import { LibraryApp } from '@/pages/Library/LibraryApp';
import { PicsPage } from '@/pages/Pics/PicsPage';
import { RoomProto } from '@/pages/RoomProto/RoomProto';
import { BodyProto } from '@/pages/RoomProto/BodyProto';
import { GardenProto } from '@/pages/GardenProto/GardenProto';
import { Flow } from '@/pages/Flow/Flow';
import { Flow2 } from '@/pages/Flow2/Flow2';
import { PaperFlow } from '@/pages/Paper/PaperFlow';
import { LifeDemo } from '@/pages/Paper/LifeDemo';

/** 学习库（唯一链路）。旧的三站一课已删除，历史在 git 里。 */
export default function App() {
  // 图鉴只在开发期存在：`?pics` 是拿眼睛验图的地方，不是给孩子用的入口
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('pics')) return <PicsPage />;
  // 原型：小土豆的房间四版，`?room=A|B|C|D`。扔完就删，不给孩子用
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('room')) return <RoomProto />;
  // 原型：身体在变的四种隐喻，`?body=1..4`（未采用，留着做对照）
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('body')) return <BodyProto />;
  // 原型：花园——一株对一关，小动物是里程碑，`?garden`
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('garden')) return <GardenProto />;
  // 原型：一版的完整闭环（早上→花园→做题→收尾→睡一觉），`?flow`
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('life')) return <LifeDemo />;
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('paper')) return <PaperFlow />;
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('flow2')) return <Flow2 />;
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('flow')) return <Flow />;
  return <LibraryApp />;
}
