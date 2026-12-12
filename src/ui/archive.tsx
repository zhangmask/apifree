import { useEffect, useRef } from 'react';
import { ArrowUpRight, CalendarDays, Cpu, Newspaper, Wrench, type LucideIcon } from 'lucide-react';
import { AnimatedBadge } from './components/motion/animated-badge';
import { CARD_TARGET_CLASS } from './components/motion/card';
import { categoryTone, tileShadow } from './tone';
import type { Locale } from '../catalog';
import type { CatalogCard } from './contracts';

const categoryIcons: Record<string, LucideIcon> = { api: Cpu, events: CalendarDays, products: Wrench, news: Newspaper };

/* 卡片封面是「原站自己声明的分享图」，由访客浏览器直接去原站取。
   有些站声明的其实是个方图标（512×512 的 logo），铺满卡片很难看，
   所以图到手后量一次实际像素：太窄的、接近正方形的都当图标处理，退回斜纹占位。
   首屏图常常在 hydration 之前就加载完了，光靠 onLoad 接不住，得再补一次 complete 检查。 */
function ListingCover({ src }: { src: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = ref.current;
    if (!image) return;
    // hydration 晚于图片加载时 onLoad 已经错过，所以自己也挂一次监听
    if (image.complete) {
      inspect(image);
      return;
    }
    const onLoad = () => inspect(image);
    image.addEventListener('load', onLoad);
    // 第三方 CDN 有时既不报错也不完成（超时、被墙），隔几秒再查一次，避免留下破图
    const timer = setTimeout(() => inspect(image), 4000);
    return () => {
      image.removeEventListener('load', onLoad);
      clearTimeout(timer);
    };
  }, [src]);
  return <img ref={ref} className="listing-cover" src={src} alt="" decoding="async" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} onLoad={event => inspect(event.currentTarget)} />;
}

function inspect(image: HTMLImageElement) {
  // 槽位是固定高度裁切，方图也不会撑破版式。阈值放到 160：阿里云、AI生成世界这类只有 199～200px 的分享图
  // 原来被 280 一刀切藏掉，白空着；再小的（56px、80px）才是真站标，退回占位。
  // 高度也要卡一道：讯飞那张是 136×30 的横幅条，铺到 132px 高的槽里就是一条糊线。
  if (!image.complete) return;
  if (!image.naturalWidth || image.naturalWidth < 160 || image.naturalHeight < 80) image.hidden = true;
}

export function ListingStatus({ state, label }: { state: string; label: string }) {
  const status = state === 'open' ? 'success' : state === 'upcoming' || state === 'published' ? 'info' : 'neutral';
  return <AnimatedBadge size="sm" status={status} showIcon={false}>{label}</AnimatedBadge>;
}

export default function Archive({ cards, locale }: { cards: CatalogCard[]; locale: Locale }) {
  const english = locale === 'en';
  const action = english ? 'View details' : '看详情';
  const countdown = (days: number) => days <= 0 ? (english ? 'Today' : '今天截止') : english ? `${days}d left` : `剩 ${days} 天`;
  return <ul className="listing-grid">
    {cards.map(card => {
      const Icon = categoryIcons[card.kind] ?? Cpu;
      const tone = categoryTone[card.kind] ?? categoryTone.api;
      return <li key={card.id}>
        <article className="listing-card" onPointerMove={event => {
          /* 只写两个变量：边缘光和柔光的位置交给 CSS 算 */
          const box = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
          event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`);
        }}>
          <div className="listing-top">
            <span className="listing-tile" style={{ background: tone.tile, boxShadow: tileShadow(tone.glow) }}><Icon aria-hidden size={18} /></span>
            <span className="listing-cat">{card.category}</span>
            <ListingStatus state={card.state} label={card.status} />
          </div>
          <h3 className="listing-title">{card.title}</h3>
          <p className="listing-provider">{card.platform}</p>
          {card.value ? <p className="listing-value"><b>{card.value}</b></p> : <p className="listing-summary">{card.summary}</p>}
          <div className="listing-media" style={{ background: tone.tile }}>
            <span className="listing-media-fallback" aria-hidden><b>{card.category}</b></span>
            {card.cover && <ListingCover key={card.cover} src={card.cover} />}
          </div>
          {!!card.tags.length && <ul className="listing-tags">{card.tags.map(tag => <li key={tag}>{tag}</li>)}</ul>}
          <div className="listing-foot">
            <span className="listing-dl">{card.date}{card.daysLeft !== null && <em className={card.daysLeft <= 3 ? 'urgent' : undefined}>{countdown(card.daysLeft)}</em>}</span>
            <a href={card.href} aria-label={`${action} · ${card.title}`} className={`listing-go ${CARD_TARGET_CLASS}`}>{action}<ArrowUpRight size={14} aria-hidden /></a>
          </div>
        </article>
      </li>;
    })}
  </ul>;
}
