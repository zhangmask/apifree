import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatedBadge } from './components/motion/animated-badge';
import { Button } from './components/motion/button/base';
import { CARD_TARGET_CLASS, Card, CardContent } from './components/motion/card';
import { Checkbox } from './components/motion/checkbox';
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from './components/motion/combobox';
import { DateRangePicker } from './components/motion/date-range-picker';
import { Input } from './components/motion/input';
import { Popover, PopoverContent, PopoverTrigger } from './components/motion/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/motion/tabs';
import { parseAmountBound, readFilters, type Filters } from '../catalog';
import type { CatalogFilterProps, Choice } from './contracts';

type FilterDraft = Omit<Filters, 'currency' | 'min' | 'max'> & { currency: string; min: string; max: string };

function draftFrom(values: Filters): FilterDraft {
  return { ...values, currency: values.currency ?? '', min: String(values.min ?? ''), max: String(values.max ?? '') };
}

function filterHref(values: FilterDraft, keyword: string, english: boolean) {
  const params = new URLSearchParams();
  const fields = {
    kind: values.kind, q: keyword.trim(), sub: values.sub, scope: values.scope, card: values.card,
    audience: values.audience, online: values.online ? '1' : '',
    state: values.state !== 'current' ? values.state : '', sort: values.sort !== 'recommended' ? values.sort : '',
    date: values.date === 'published' ? values.date : '', from: values.from, to: values.to, within: values.within,
    currency: values.currency, min: values.min, max: values.max, lang: english ? 'en' : '',
  };
  for (const [key, value] of Object.entries(fields)) if (value) params.set(key, String(value));
  for (const value of values.regions) params.append('region', value);
  for (const value of values.tags) params.append('tag', value);
  return `/browse${params.size ? '?' + params : ''}`;
}

function FilterChoice({ label, value, options, onChange }: {
  label: string; value: string; options: Choice[]; onChange: (value: string) => void;
}) {
  return <div className="filter-field">
    <span>{label}</span>
    <Combobox value={value} onValueChange={onChange}>
      <ComboboxTrigger><ComboboxInput aria-label={label} placeholder={label} /></ComboboxTrigger>
      <ComboboxContent className="z-[10000]"><ComboboxList ariaLabel={label}>
        {options.map(option => <ComboboxItem key={option.value} value={option.value} textValue={option.label}>{option.label}</ComboboxItem>)}
      </ComboboxList></ComboboxContent>
    </Combobox>
  </div>;
}

export default function CatalogFilters({ locale, values, showKeyword, subcategories, audiences, currencies, navigate, categories }: CatalogFilterProps & {
  navigate: (href: string) => void;
  categories: ReactNode;
}) {
  const english = locale === 'en';
  const t = (zh: string, en: string) => english ? en : zh;
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<'top' | 'bottom'>('bottom');
  const [bodyHeight, setBodyHeight] = useState(320);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(() => draftFrom(values));
  const [keyword, setKeyword] = useState(values.q);
  const [error, setError] = useState('');
  useEffect(() => setKeyword(values.q), [values.q]);
  const opportunities = !values.kind || values.kind === 'api' || values.kind === 'events';
  const api = values.kind === 'api';
  const events = values.kind === 'events';
  const amountCurrency = draft.currency || currencies[0] || '';
  const update = (changes: Partial<FilterDraft>) => {
    setDraft(previous => ({ ...previous, ...changes }));
    setError('');
  };

  const states = [
    { value: 'current', label: t('当前', 'Current') }, { value: 'open', label: t('进行中', 'Open') },
    { value: 'upcoming', label: t('未开始', 'Upcoming') }, { value: 'ended', label: t('已结束', 'Ended') },
    { value: 'unverified', label: t('时效待核实', 'Dates unverified') }, { value: 'all', label: t('全部状态', 'Any status') },
  ];
  const sorts = [
    { value: 'recommended', label: t('推荐顺序', 'Recommended') }, { value: 'newest', label: t('发布时间', 'Newest') },
    { value: 'updated', label: t('最近更新', 'Recently updated') },
    ...(opportunities ? [{ value: 'deadline', label: t('即将截止', 'Closing soon') }] : []),
  ];

  const active: { key: string; text: string; clear: Partial<FilterDraft> }[] = [];
  if (values.sub) active.push({ key: 'sub', text: subcategories.find(option => option.value === values.sub)?.label ?? values.sub, clear: { sub: '' } });
  if (values.state !== 'current') active.push({ key: 'state', text: states.find(option => option.value === values.state)!.label, clear: { state: 'current' } });
  if (values.sort !== 'recommended') active.push({ key: 'sort', text: sorts.find(option => option.value === values.sort)?.label ?? values.sort, clear: { sort: 'recommended' } });
  if (values.card) active.push({ key: 'card', text: t('免绑卡', 'No card'), clear: { card: '' } });
  if (values.scope) active.push({ key: 'scope', text: values.scope === 'llm' ? t('模型 API', 'Model APIs') : t('其他福利', 'Other benefits'), clear: { scope: '' } });
  if (values.audience) active.push({ key: 'audience', text: audiences.find(option => option.value === values.audience)?.label ?? '', clear: { audience: undefined } });
  if (values.online) active.push({ key: 'online', text: t('可线上参加', 'Online participation'), clear: { online: false } });
  for (const region of values.regions) active.push({ key: `region-${region}`, text: region, clear: { regions: values.regions.filter(item => item !== region) } });
  for (const tag of values.tags) active.push({ key: `tag-${tag}`, text: tag, clear: { tags: values.tags.filter(item => item !== tag) } });
  if (values.from || values.to) active.push({ key: 'date', text: `${values.date === 'published' ? t('发布', 'Published') : t('截止', 'Deadline')} ${values.from || '…'} – ${values.to || '…'}`, clear: { from: '', to: '' } });
  if (values.within) active.push({ key: 'within', text: t(`${values.within} 天内截止`, `Closes in ${values.within} days`), clear: { within: null } });
  if (values.currency || values.min !== null || values.max !== null) active.push({ key: 'amount',
    text: [values.currency, values.min !== null || values.max !== null ? `${values.min ?? '…'} – ${values.max ?? '…'}` : ''].filter(Boolean).join(' ') || t('金额', 'Amount'),
    clear: { currency: '', min: '', max: '', sort: values.sort === 'amount' ? 'recommended' : values.sort },
  });

  function apply() {
    const min = parseAmountBound(draft.min);
    const max = parseAmountBound(draft.max);
    if ((draft.min && min === null) || (draft.max && max === null)) return setError(t('请输入有效金额，最多两位小数。', 'Enter a valid amount with up to two decimal places.'));
    const currency = min !== null || max !== null || draft.sort === 'amount' ? amountCurrency : '';
    if (min !== null && max !== null && min > max) return setError(t('最高金额必须大于或等于最低金额。', 'Maximum must be at least the minimum.'));
    if (draft.from && draft.to && draft.from > draft.to) return setError(t('结束日期须在开始日期当天或之后。', 'The end must be on or after the start date.'));
    setOpen(false);
    trigger.current?.focus();
    navigate(filterHref({ ...draft, currency }, values.q, english));
  }

  const dateField = t('日期范围', 'Date range');
  const filterName = t('筛选', 'Filters');
  return <div className="catalog-controls">
    <div className="catalog-toolbar">
      <div className="catalog-categories">{categories}</div>
      <Popover open={open} onOpenChange={next => {
        if (next) {
          const rect = trigger.current?.getBoundingClientRect();
          if (rect) {
            const below = window.innerHeight - rect.bottom;
            setSide(rect.top > below ? 'top' : 'bottom');
            setBodyHeight(Math.min(380, Math.max(100, Math.max(below, rect.top) - 148)));
          }
          setDraft(draftFrom(values));
          setError('');
          requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus());
        }
        setOpen(next);
      }} side={side} align="end">
        <PopoverTrigger><Button ref={trigger} variant="outline" type="button" className="catalog-filter-trigger">
          <SlidersHorizontal size={16} aria-hidden />{filterName}
          {!!active.length && <AnimatedBadge status="info" size="sm" showIcon={false}>{active.length}</AnimatedBadge>}
        </Button></PopoverTrigger>
        <PopoverContent className="catalog-filter-panel w-[min(26rem,calc(100vw-2rem))] max-w-none">
          <div ref={panel} className="filter-inner" role="group" aria-label={filterName}>
            <Tabs defaultValue="conditions" variant="segment">
              <TabsList aria-label={t('筛选方式', 'Filter sections')}>
                <TabsTrigger value="conditions">{t('条件', 'Conditions')}</TabsTrigger>
                <TabsTrigger value="dates">{t('时间', 'Dates')}</TabsTrigger>
                {opportunities && currencies.length > 0 && <TabsTrigger value="amount">{t('金额', 'Amount')}</TabsTrigger>}
              </TabsList>
              <div className="filter-body" style={{ maxHeight: bodyHeight }}>
                <TabsContent value="conditions" className="filter-fields">
                  <FilterChoice label={t('状态', 'Status')} value={draft.state} options={states} onChange={state => update({ state })} />
                  <FilterChoice label={t('排序', 'Sort by')} value={draft.sort} options={sorts} onChange={sort => update({ sort })} />
                  {!!subcategories.length && <FilterChoice label={t('子类', 'Subcategory')} value={draft.sub || 'any'}
                    options={[{ value: 'any', label: t('不限', 'Any') }, ...subcategories]} onChange={sub => update({ sub: sub === 'any' ? '' : sub })} />}
                  {api && audiences.length > 0 && <FilterChoice label={t('适用对象', 'Who it’s for')} value={draft.audience || 'any'}
                    options={[{ value: 'any', label: t('不限', 'Any') }, ...audiences]}
                    onChange={value => update({ audience: value === 'any' ? undefined : value as Filters['audience'] })} />}
                  {api && <Card interactive selected={draft.card === 'no'} size="compact" className="filter-wide">
                    <CardContent><Checkbox className={CARD_TARGET_CLASS} checked={draft.card === 'no'} onCheckedChange={checked => update({ card: checked ? 'no' : '' })}
                      label={t('免绑卡', 'No payment card')} description={t('查看已明确无需绑卡的福利', 'Show benefits with a confirmed no-card requirement')} /></CardContent>
                  </Card>}
                  {events && <Card interactive selected={draft.online} size="compact" className="filter-wide">
                    <CardContent><Checkbox className={CARD_TARGET_CLASS} checked={draft.online} onCheckedChange={online => update({ online })}
                      label={t('可线上参加', 'Online participation')} description={t('查看明确支持线上参与的赛事', 'Show events with online participation listed')} /></CardContent>
                  </Card>}
                </TabsContent>
                <TabsContent value="dates" className="filter-dates">
                  {opportunities && <FilterChoice label={t('日期依据', 'Date field')} value={draft.date} options={[
                    { value: 'deadline', label: t('截止时间', 'Deadline') }, { value: 'published', label: t('发布时间', 'Published') },
                  ]} onChange={date => update({ date, within: null })} />}
                  {opportunities && draft.date === 'deadline' && <div className="filter-shortcuts">
                    {[7, 30].map(days => <Button key={days} type="button" size="sm" variant={draft.within === days ? 'secondary' : 'outline'}
                      aria-pressed={draft.within === days} onClick={() => update({ within: draft.within === days ? null : days, from: '', to: '' })}>
                      {t(`${days} 天内截止`, `Next ${days} days`)}
                    </Button>)}
                  </div>}
                  <DateRangePicker className="filter-calendar" label={dateField} locale={english ? 'en-GB' : 'zh-CN'}
                    labels={english ? undefined : {
                      placeholder: '选择日期', selectEnd: '选结束日期', startDate: '开始日期', endDate: '结束日期',
                      chooseMonth: '选择月份', chooseYear: '选择年份', previousMonth: '上一月', nextMonth: '下一月',
                      previousYear: '上一年', nextYear: '下一年', chooseStartDate: '选择开始日期', chooseEndDate: '选择结束日期',
                      clear: '清除', clearLabel: '清除日期范围', daysSelected: '已选 {count} 天', daySelected: '已选 {count} 天',
                    }}
                    value={draft.from ? { from: draft.from, to: draft.to || undefined } : draft.to ? { from: draft.to } : null}
                    onValueChange={range => update({ from: range?.from ?? '', to: range?.to ?? '', within: null })} />
                </TabsContent>
                {opportunities && currencies.length > 0 && <TabsContent value="amount" className="filter-fields">
                  <div className="filter-wide"><FilterChoice label={t('金额单位', 'Amount currency')} value={amountCurrency}
                    options={currencies.map(code => ({ value: code, label: code }))}
                    onChange={currency => update({ currency })} /></div>
                  <label className="filter-field">{t('最低金额', 'Minimum')}<Input inputMode="decimal" maxLength={15} value={draft.min} onChange={min => update({ min })} /></label>
                  <label className="filter-field">{t('最高金额', 'Maximum')}<Input inputMode="decimal" maxLength={15} value={draft.max} onChange={max => update({ max })} /></label>
                  <p className="filter-wide muted">{t('填写金额才会启用筛选。结果按所选币种的明确金额匹配。', 'Enter an amount to filter listings with a stated value in that currency.')}</p>
                </TabsContent>}
              </div>
            </Tabs>
            {error && <p className="filter-warning" role="alert">{error}</p>}
            <div className="filter-actions">
              <Button type="button" size="sm" variant="ghost" onClick={() => {
                setDraft(draftFrom(readFilters(new URLSearchParams(values.kind ? { kind: values.kind } : {}))));
                setError('');
              }}>{t('清空条件', 'Clear filters')}</Button>
              <Button type="button" size="sm" onClick={apply}>{t('应用筛选', 'Apply filters')}</Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
    {showKeyword && <form className="catalog-keyword" role="search" onSubmit={event => {
      event.preventDefault();
      navigate(filterHref(draftFrom(values), keyword, english));
    }}>
      <Input type="search" maxLength={100} value={keyword} onChange={setKeyword} aria-label={t('筛选档案', 'Search listings')}
        placeholder={t('搜平台、模型、赛事或工具', 'Search providers, models, events, or tools')} leftIcon={<Search size={16} aria-hidden />} />
      <Button type="submit" variant="secondary">{t('搜索', 'Search')}</Button>
    </form>}
    {!!active.length && <div className="catalog-active" aria-label={t('已应用条件', 'Active filters')}>
      {active.map(filter => <Button key={filter.key} type="button" size="sm" variant="outline"
        aria-label={`${t('移除筛选', 'Remove filter')} ${filter.text}`}
        onClick={() => navigate(filterHref({ ...draftFrom(values), ...filter.clear }, values.q, english))}>
        {filter.text}<X size={12} aria-hidden />
      </Button>)}
    </div>}
  </div>;
}
