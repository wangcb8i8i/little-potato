import { Suspense, lazy } from 'react';
import { LibraryApp } from '@/pages/Library/LibraryApp';

/**
 * 线上开着的门：`?en` 这一截能直接打开的页面。
 * 进了这张表的才会进生产产物；没进来的只有开发期能开（见下面的 DevRoutes）。
 */
const ROUTES = {
  en: lazy(() => import('@/pages/EnProto/EnProto').then((m) => ({ default: m.EnProto }))),
};

/**
 * 开发期的原型页面（房间/身体/花园/三条闭环流程/图鉴）只在这里挂载。
 * 生产构建里 import.meta.env.DEV 是 false，整个动态 import 会被摇掉——
 * 线上不该存在这些页面，也不该有人能从产物里翻出来。
 */
const DevRoutes = import.meta.env.DEV ? lazy(() => import('@/pages/dev/DevRoutes')) : null;

export default function App() {
  const search = new URLSearchParams(window.location.search);
  const Page = Object.entries(ROUTES).find(([key]) => search.has(key))?.[1];
  if (Page) {
    return (
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    );
  }
  if (!DevRoutes) return <LibraryApp />;
  return (
    <Suspense fallback={null}>
      <DevRoutes />
    </Suspense>
  );
}
