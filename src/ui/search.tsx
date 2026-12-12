import { useEffect, useRef, useState } from 'react';
import { Bot, CalendarDays, Cpu, FilePlus, History, Newspaper, Search, Wrench, type LucideIcon } from 'lucide-react';
import { Button } from './components/motion/button/base';
import { CommandPalette, type CommandItem } from './components/motion/command-palette';
import { Input } from './components/motion/input';
import type { PublicComponents } from './contracts';

interface SearchRecord {
  id: number;
  title: string;
  platform: string;
  category: { main: string };
  tags: string[];
}

const categoryIcons: Record<string, LucideIcon> = { api: Cpu, events: CalendarDays, products: Wrench, news: Newspaper, bot: Bot };

async function loadSearchIndex() {
  const records: SearchRecord[] = [];
  let page = 1;
  let total = 0;
  do {
    const response = await fetch(`/api/catalog?state=current&limit=100&page=${page}`);
    if (!response.ok) throw new Error(`Search index ${response.status}`);
    const result: { count: number; data: SearchRecord[] } = await response.json();
    records.push(...result.data);
    total = result.count;
    if (!result.data.length) break;
    page++;
  } while (records.length < total);
  return records;
}

export function SiteSearch({ locale, categories }: PublicComponents['search']) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState<SearchRecord[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [apple, setApple] = useState(false);
  const requested = useRef(false);
  const english = locale === 'en';

  /* navigator 在服务端不存在，所以初值固定为 false、挂载后再纠正：
     这样服务端和客户端首帧完全一致，Mac 上也不会闪一下快捷键提示。 */
  useEffect(() => setApple(/Mac|iPhone|iPad/.test(navigator.platform)), []);

  useEffect(() => {
    if (!open || requested.current) return;
    requested.current = true;
    setStatus('loading');
    loadSearchIndex().then(data => {
      setRecords(data);
      setStatus('ready');
    }, () => {
      requested.current = false;
      setStatus('error');
    });
  }, [open]);

  const navigate = (href: string) => () => window.location.assign(href);
  const suffix = english ? '&lang=en' : '';
  const items: CommandItem[] = [
    ...categories.map(category => ({ id: 'nav-' + category.value, group: english ? 'Navigation' : '导航', label: category.label, icon: categoryIcons[category.value], onSelect: navigate(category.href) })),
    { id: 'recent-updates', group: english ? 'Actions' : '快捷操作', label: english ? 'See latest changes' : '查看最近变化', icon: History,
      onSelect: navigate('/browse?sort=updated&state=all' + suffix) },
    { id: 'submit-listing', group: english ? 'Actions' : '快捷操作', label: english ? 'Submit a listing' : '投稿档案', icon: FilePlus,
      onSelect: navigate(english ? '/submit?lang=en' : '/submit') },
    ...records.map(record => ({
      id: String(record.id), label: record.title,
      group: categories.find(category => category.value === record.category.main)?.label,
      keywords: [record.platform, ...record.tags],
      icon: categoryIcons[record.category.main],
      onSelect: navigate(`/content/${record.id}${english ? '?lang=en' : ''}`),
    })),
  ];
  const empty = status === 'loading' ? (english ? 'Loading listings…' : '正在加载档案…')
    : status === 'error' ? (english ? 'Could not load listings.' : '暂时无法加载档案。')
    : (english ? 'No matching listings.' : '没有匹配的条目。');

  return <div data-component-source="beui-command-palette">
    <Button variant="outline" size="sm" type="button" className="head-search" onClick={() => setOpen(true)} aria-haspopup="dialog">
      <Search size={15} aria-hidden />{english ? 'Search' : '搜索'} <kbd>{apple ? '⌘ K' : 'Ctrl K'}</kbd>
    </Button>
    <CommandPalette items={items} open={open} onOpenChange={setOpen} recent={`rhinoloot-search-${locale}`}
      emptyMessage={empty} placeholder={english ? 'Search providers, models, competitions…' : '搜索平台、模型或赛事…'}
      labels={english ? undefined : { dialog: '全站搜索', close: '关闭搜索', list: '搜索结果', results: '档案', navigate: '移动', select: '打开', dismiss: '关闭', recent: '最近打开', clearRecent: '清除最近打开' }} />
  </div>;
}

export function DiscoverySearch({ locale }: PublicComponents['discoverySearch']) {
  const english = locale === 'en';
  const label = english ? 'Search providers, models or competitions' : '搜平台、模型或赛事';
  return <form className="discovery-form" action="/browse" role="search">
    {english && <input type="hidden" name="lang" value="en" />}
    <Input classNames={{ field: 'h-12 bg-card' }} type="search" name="q" aria-label={label} placeholder={english ? 'Search listings' : label} maxLength={100} leftIcon={<Search size={18} aria-hidden />} />
    <Button size="lg" type="submit">{english ? 'Search' : '搜索'}</Button>
  </form>;
}
