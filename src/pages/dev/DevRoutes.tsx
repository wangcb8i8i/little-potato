import { Suspense, lazy } from 'react';
import { LibraryApp } from '@/pages/Library/LibraryApp';

const PicsPage = lazy(() => import('@/pages/Pics/PicsPage').then((m) => ({ default: m.PicsPage })));
const RoomProto = lazy(() => import('@/pages/RoomProto/RoomProto').then((m) => ({ default: m.RoomProto })));
const BodyProto = lazy(() => import('@/pages/RoomProto/BodyProto').then((m) => ({ default: m.BodyProto })));
const GardenProto = lazy(() => import('@/pages/GardenProto/GardenProto').then((m) => ({ default: m.GardenProto })));
const Flow = lazy(() => import('@/pages/Flow/Flow').then((m) => ({ default: m.Flow })));
const Flow2 = lazy(() => import('@/pages/Flow2/Flow2').then((m) => ({ default: m.Flow2 })));
const PaperFlow = lazy(() => import('@/pages/Paper/PaperFlow').then((m) => ({ default: m.PaperFlow })));
const LifeDemo = lazy(() => import('@/pages/Paper/LifeDemo').then((m) => ({ default: m.LifeDemo })));
const EnProto = lazy(() => import('@/pages/EnProto/EnProto').then((m) => ({ default: m.EnProto })));

/**
 * 开发期的入口：`?room=A|B|C|D`、`?body`、`?garden`、`?flow`、`?flow2`、`?life`、`?paper`、`?pics`、`?en`。
 * 拿眼睛验设计的地方，不是给孩子用的门。
 */
export default function DevRoutes() {
  const route = new URLSearchParams(window.location.search);
  let page = <LibraryApp />;
  if (route.has('pics')) page = <PicsPage />;
  else if (route.has('en')) page = <EnProto />;
  else if (route.has('room')) page = <RoomProto />;
  else if (route.has('body')) page = <BodyProto />;
  else if (route.has('garden')) page = <GardenProto />;
  else if (route.has('life')) page = <LifeDemo />;
  else if (route.has('paper')) page = <PaperFlow />;
  else if (route.has('flow2')) page = <Flow2 />;
  else if (route.has('flow')) page = <Flow />;
  return <Suspense fallback={null}>{page}</Suspense>;
}
