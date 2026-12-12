import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { DiscoverySearch, SiteSearch } from './search';
import type { PublicComponents } from './contracts';

const renderers: { [K in keyof PublicComponents]: (props: PublicComponents[K]) => Promise<React.ReactNode> } = {
  search: async props => <SiteSearch {...props} />,
  discoverySearch: async props => <DiscoverySearch {...props} />,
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

async function mount<K extends keyof PublicComponents>(element: HTMLElement, name: K, props: PublicComponents[K]) {
  const content = await renderers[name](props);
  createRoot(element).render(<MotionConfig reducedMotion="user">{content}</MotionConfig>);
}

for (const element of document.querySelectorAll<HTMLElement>('[data-widget]')) {
  const name = element.dataset.widget as keyof PublicComponents;
  const data = element.nextElementSibling;
  if (!Object.hasOwn(renderers, name) || data?.getAttribute('type') !== 'application/json') continue;
  mount(element, name, JSON.parse(data.textContent || '{}')).catch(error => console.error('Rhinoloot component', name, error));
}
