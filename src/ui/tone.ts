/**
 * 分类色：档案卡片图标 tile 的渐变 + 外发光。
 * 放在这里而不是组件里，是因为服务端渲染的静态兜底（src/pages/home.ts）也要用同一套值。
 */
export const categoryTone: Record<string, { tile: string; glow: string }> = {
  api: { tile: 'linear-gradient(150deg,#3B6BFF,#1E3FBF)', glow: 'rgba(47,91,255,.85)' },
  events: { tile: 'linear-gradient(150deg,#8B5CF6,#5B21B6)', glow: 'rgba(124,58,237,.85)' },
  products: { tile: 'linear-gradient(150deg,#10B981,#047857)', glow: 'rgba(5,150,105,.85)' },
  news: { tile: 'linear-gradient(150deg,#F59E0B,#B45309)', glow: 'rgba(217,119,6,.85)' },
};

/** tile 的内高光 + 底部内阴影 + 分类色外发光。 */
export const tileShadow = (glow: string) =>
  `inset 0 1px 0 rgba(255,255,255,.45), inset 0 -10px 16px -10px rgba(0,0,0,.4), 0 10px 22px -10px ${glow}`;
