import { createRoot } from 'react-dom/client';
import type { PublicComponents } from './contracts';

const renderers: { [K in keyof PublicComponents]: (props: PublicComponents[K]) => Promise<React.ReactNode> } = {
  search: async props => {
    const { SiteSearch } = await import('./search');
    return <SiteSearch {...props} />;
  },
  discoverySearch: async props => {
    const { DiscoverySearch } = await import('./search');
    return <DiscoverySearch {...props} />;
  },
  botHandoff: async props => {
    const { BotHandoff } = await import('./bot-handoff');
    return <BotHandoff {...props} />;
  },
  detail: async props => {
    const { Detail } = await import('./detail');
    return <Detail {...props} />;
  },
  catalog: async props => {
    const { CatalogWorkspace } = await import('./catalog-workspace');
    return <CatalogWorkspace initialView={props} />;
  },
  code: async props => {
    const { default: ListingCode } = await import('./code');
    return <ListingCode {...props} />;
  },
};

/* 组件节点按「岛」缓存：预取和真正挂载用的是同一个 Promise，组件代码只取一次。
   提前构造元素没有副作用，React 也不会因为元素被复用一次就出问题。 */
const nodes = new Map<Element, Promise<React.ReactNode>>();
function node<K extends keyof PublicComponents>(element: Element, name: K, props: PublicComponents[K]) {
  let pending = nodes.get(element);
  if (!pending) {
    pending = renderers[name](props);
    nodes.set(element, pending);
  }
  return pending;
}

/* motion 从主入口挪到这里：它只被下面这些岛用到，静态 import 会让首页第一包就背上它。 */
async function mount<K extends keyof PublicComponents>(element: HTMLElement, name: K, props: PublicComponents[K]) {
  const [{ MotionConfig }, content] = await Promise.all([import('motion/react'), node(element, name, props)]);
  createRoot(element).render(<MotionConfig reducedMotion="user">{content}</MotionConfig>);
}

const idle: (task: () => void) => void =
  typeof window.requestIdleCallback === 'function'
    ? task => window.requestIdleCallback(() => task(), { timeout: 4000 })
    : task => window.setTimeout(task, 800);

/* 首屏里的岛先挂；首屏外的岛等它们挂完、再空一会儿才预取组件代码，
   否则预取会和首屏抢带宽，等于把要等的东西从一个包换到另一个包。 */
const onScreen: Promise<void>[] = [];
const deferred: (() => void)[] = [];

for (const element of document.querySelectorAll<HTMLElement>('[data-widget]')) {
  const name = element.dataset.widget as keyof PublicComponents;
  const data = element.nextElementSibling;
  if (!Object.hasOwn(renderers, name) || data?.getAttribute('type') !== 'application/json') continue;
  const props = JSON.parse(data.textContent || '{}');
  const load = () => mount(element, name, props).catch(error => console.error('Rhinoloot component', name, error));
  /* 首屏里的岛立刻挂；首屏外的（首页档案区在 hero 之下）等接近视口再说，
     免得它把首屏要用的带宽全吃掉，顺带让首帧少一次大渲染。
     服务端的静态 HTML 已经能看能点（分类是链接、卡片是链接），不挂 JS 也不影响浏览。 */
  if (element.getBoundingClientRect().top < window.innerHeight) {
    onScreen.push(load());
    continue;
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    void load();
  }, { rootMargin: '300px 0px' });
  observer.observe(element);
  deferred.push(() => { void node(element, name, props).catch(() => {}); });
  /* JS 还没挂上时，面板开不出来；点「筛选」直接去列表页，至少不是点了没反应 */
  if (name === 'catalog') {
    const jump = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('.catalog-filter-trigger') || !element.contains(target)) return;
      if (Object.keys(element).some(key => key.startsWith('__reactContainer'))) return;
      event.preventDefault();
      window.location.assign('/browse' + window.location.search);
    };
    document.addEventListener('click', jump, true);
    const untilMounted = window.setInterval(() => {
      if (!Object.keys(element).some(key => key.startsWith('__reactContainer'))) return;
      window.clearInterval(untilMounted);
      document.removeEventListener('click', jump, true);
    }, 500);
  }
}

void Promise.allSettled(onScreen).then(() => {
  window.setTimeout(() => {
    for (const task of deferred) idle(task);
  }, 1200);
});