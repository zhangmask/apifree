import type { Filters, Kind, Locale } from '../catalog';

export interface CatalogCard {
  id: number;
  title: string;
  platform: string;
  kind: Kind;
  category: string;
  summary: string;
  state: string;
  status: string;
  value: string;
  date: string;
  /** 距离截止还有几天；null = 没有截止时间。用于卡片上的倒计时胶囊。 */
  daysLeft: number | null;
  href: string;
  cover: string | null;
  tags: string[];
}

export interface TimelineEntry {
  id: number;
  title: string;
  date: string;
  kind: Kind;
  category: string;
  platform: string;
  label: string;
  value: string;
  href: string;
  cover: string | null;
}

export interface Choice { value: string; label: string }
type LinkChoice = Choice & { href: string };

export interface CatalogFilterProps {
  locale: Locale;
  values: Filters;
  showKeyword: boolean;
  subcategories: Choice[];
  audiences: Choice[];
  currencies: string[];
}

export interface CatalogView {
  href: string;
  languageHref: string;
  locale: Locale;
  landing: boolean;
  title: string;
  description: string;
  exchangeHref: string;
  active: string;
  tabs: LinkChoice[];
  filters: CatalogFilterProps;
  cards: CatalogCard[];
  count: number;
  botHref: string;
  resetHref: string;
  page: number;
  pageCount: number;
  previousHref: string;
  nextHref: string;
}

export interface ClaimInfo {
  officialUrl: string | null;
  originalUrl: string | null;
  steps: string[];
}

export interface ListingDetail {
  id: number;
  kind: Kind;
  locale: Locale;
  title: string;
  summary: string;
  platform: string;
  state: string;
  status: string;
  value: string;
  sponsor: string;
  published: { iso: string; text: string } | null;
  submitter: string;
  path: [LinkChoice, LinkChoice];
  subcategory: string;
  facts: [string, string][];
  requirements: [string, string][];
  claim: ClaimInfo;
  usage: string;
  locked: boolean;
  officialLabel: string;
  // locked 表示「领取步骤 / Bot 指令」这类加工内容需要登录；官方入口本身对未登录也开放
  loginHref: string;
}

export interface PublicComponents {
  search: { locale: Locale; categories: LinkChoice[] };
  discoverySearch: { locale: Locale };
  catalog: CatalogView;
  code: { title: string; code: string; locale: Locale };
  detail: ListingDetail;
  botHandoff: { locale: Locale; message: string; archiveHref: string; queryHref: string; feedHref: string };
}
