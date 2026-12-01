import {
  ArrowLeftRight,
  Boxes,
  LayoutDashboard,
  ListChecks,
  Moon,
  Percent,
  Sparkles,
  Sun,
  Tag,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { useAppTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';

import { useFilters, type PageId } from './filters';
import { FilterBar } from './FilterBar';

const NAV: { id: PageId; label: string; icon: typeof Tag; group: 'Analīze' | 'Intelekts' }[] = [
  { id: 'overview', label: 'Pārskats', icon: LayoutDashboard, group: 'Analīze' },
  { id: 'price', label: 'Cenas', icon: Tag, group: 'Analīze' },
  { id: 'promo', label: 'Akcijas', icon: Percent, group: 'Analīze' },
  { id: 'assort', label: 'Sortiments', icon: ListChecks, group: 'Analīze' },
  { id: 'lvlt', label: 'LV pret LT', icon: ArrowLeftRight, group: 'Analīze' },
  { id: 'product', label: 'Produkta detaļas', icon: Boxes, group: 'Analīze' },
  { id: 'insights', label: 'AI secinājumi', icon: Sparkles, group: 'Intelekts' },
];

export const PAGE_TITLES: Record<PageId, { title: string; sub: string }> = {
  overview: { title: 'Nedēļas plaukta pulss', sub: 'Jūsu zīmols pret konkurentiem šonedēļ' },
  price: { title: 'Cenu pozicionēšana', sub: 'Regulārās plaukta cenas un cena par kg' },
  promo: { title: 'Akcijas', sub: 'Kas ir akcijā, cik dziļi un cik bieži' },
  assort: { title: 'Sortiments un pieejamība', sub: 'Jauni un izņemti SKU, nav pieejami' },
  lvlt: { title: 'LV pret LT', sub: 'Tā pati prece, tas pats tīkls, divas valstis (Rimi)' },
  product: { title: 'Produkta detaļas', sub: 'Cenu un akciju vēsture' },
  insights: { title: 'AI secinājumi', sub: 'Tiek ģenerēti pēc katras nedēļas nolasīšanas' },
};

function Nav() {
  const { page, setPage } = useFilters();
  return (
    <nav aria-label="Galvenā navigācija" className="flex w-[232px] shrink-0 flex-col gap-100 bg-nav px-300 py-500 text-nav-foreground max-md:w-full max-md:flex-row max-md:flex-wrap max-md:py-300">
      <div className="flex items-center gap-300 px-300 pb-500 max-md:pb-200">
        <span className="flex size-[28px] items-center justify-center rounded-lg bg-mine text-white" aria-hidden="true">
          <Boxes className="icon-size-200" />
        </span>
        <span className="flex flex-col leading-200">
          <span className="text-400 font-bold text-white">ShelfWatch</span>
          <span className="text-100 uppercase tracking-widest text-nav-foreground">Baltics</span>
        </span>
      </div>
      {(['Analīze', 'Intelekts'] as const).map((g) => (
        <div key={g} className="contents">
          <span className="px-300 pt-400 pb-100 text-100 font-semibold uppercase tracking-widest text-nav-foreground/80 max-md:hidden">{g}</span>
          {NAV.filter((n) => n.group === g).map((n) => {
            const Icon = n.icon;
            const active = page === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setPage(n.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-[44px] items-center gap-300 rounded-xl px-300 text-left text-300 transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                  active ? 'bg-nav-active font-semibold text-white shadow-[inset_3px_0_0_var(--color-mine)]' : 'font-medium hover:bg-nav-active/60 hover:text-white'
                )}
              >
                <Icon className="icon-size-200" aria-hidden="true" />
                {n.label}
              </button>
            );
          })}
        </div>
      ))}
      <div className="mt-auto flex flex-col gap-200 border-t border-nav-active p-300 text-200 max-md:hidden">
        <span className="text-100 font-semibold uppercase tracking-widest">Pārklājums</span>
        <span className="leading-300">Rimi, Barbora (LV + LT), IKI LT · e-veikalu nolasīšana katru nedēļu</span>
      </div>
    </nav>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { page } = useFilters();
  const { isDark, toggleTheme } = useAppTheme();
  const t = PAGE_TITLES[page];
  return (
    <div className="flex min-h-full bg-background max-md:flex-col">
      <Nav />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-400 border-b border-border bg-card px-600 py-300">
          <div className="flex min-w-[220px] flex-col">
            <h1 className="text-500 font-bold leading-500">{t.title}</h1>
            <span className="text-200 text-muted-foreground">{t.sub}</span>
          </div>
          <FilterBar />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Pārslēgt uz gaišo režīmu' : 'Pārslēgt uz tumšo režīmu'}
            className="ml-auto flex size-[44px] items-center justify-center rounded-xl border border-input bg-card hover:bg-hover focus-visible:outline-2 focus-visible:outline-ring"
          >
            {isDark ? <Sun className="icon-size-200" /> : <Moon className="icon-size-200" />}
          </button>
        </header>
        <main className="mx-auto w-full max-w-[1680px] flex-1 p-600">{children}</main>
      </div>
    </div>
  );
}
