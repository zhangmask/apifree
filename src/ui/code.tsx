import { CodeBlock } from './components/agents/code-block';
import type { PublicComponents } from './contracts';

export default function ListingCode({ title, code, locale }: PublicComponents['code']) {
  return <div className="code-component" data-component-source="beui-code-block">
    <CodeBlock filename={title} code={code} language="text" wrap showLineNumbers={false}
      labels={locale === 'en' ? undefined : { ready: '可复制', copy: '复制', copied: '已复制' }} />
  </div>;
}
