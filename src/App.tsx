import { Suspense, lazy } from 'react';
import { LibraryApp } from '@/pages/Library/LibraryApp';

/**
 * 开发期的原型页面（房间/身体/花园/三条闭环流程/图鉴）只在这里挂载。
 * 生产构建里 import.meta.env.DEV 是 false，整个动态 import 会被摇掉——
 * 线上不该存在这些页面，也不该有人能从产物里翻出来。
 */
const DevRoutes = import.meta.env.DEV ? lazy(() => import('@/pages/dev/DevRoutes')) : null;

export default function App() {
  if (!DevRoutes) return <LibraryApp />;
  return (
    <Suspense fallback={null}>
      <DevRoutes />
    </Suspense>
  );
}
