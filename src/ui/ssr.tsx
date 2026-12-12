import { renderToString } from 'react-dom/server';
import { MotionConfig } from 'motion/react';
import { DiscoverySearch, SiteSearch } from './search';
import { BotHandoff } from './bot-handoff';
import { Detail } from './detail';
import { CatalogWorkspace } from './catalog-workspace';
import type { PublicComponents } from './contracts';

/**
 * 服务端用同一套 React 组件渲染 widget，客户端再由 main.tsx 用 createRoot 重建。
 * 之前这里是手写的「仿 React 版」HTML，两套实现必然走岔，
 * 刷新时就会先画出旧版、React 挂载后再换成另一版。
 * 现在服务端输出就是 React 的输出，重建前后逐像素一致，闪烁无从发生。
 *
 * code 这个 widget 目前没有任何页面在用，保持手写静态内容，不进这里。
 */
const renderers: { [K in keyof PublicComponents]?: (props: PublicComponents[K]) => React.ReactNode } = {
  search: props => <SiteSearch {...props} />,
  discoverySearch: props => <DiscoverySearch {...props} />,
  botHandoff: props => <BotHandoff {...props} />,
  detail: props => <Detail {...props} />,
  catalog: props => <CatalogWorkspace initialView={props} />,
};

export const hasServerRenderer = (name: keyof PublicComponents) => Object.hasOwn(renderers, name);

export function renderWidgetHtml<K extends keyof PublicComponents>(name: K, props: PublicComponents[K]) {
  const render = renderers[name];
  if (!render) throw new Error(`No server renderer for widget: ${name}`);
  /* MotionConfig 要和 main.tsx 里保持一致，否则两边的 reducedMotion 上下文不同 */
  return renderToString(<MotionConfig reducedMotion="user">{render(props)}</MotionConfig>);
}
