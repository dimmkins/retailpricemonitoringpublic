import { Copy, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';

import { useFilters, type PageId } from '@/app/filters';
import { AiMark, LEVEL_LABEL, Panel, Region, SEV_LABEL, SevChip, TYPE_ICON, TYPE_LABEL } from '@/components/ui';
import { cn } from '@/lib/utils';
import { RETAILER_LABEL, str, useShelf } from '@/queries/shelf';

const PAGE_LABEL: Record<string, string> = { Promotions: 'akcijas', Price: 'cenas', Assortment: 'sortiments', 'LV vs LT': 'LV pret LT', 'Product detail': 'produkts' };
const PAGE_OF: Record<string, PageId> = { Promotions: 'promo', Price: 'price', Assortment: 'assort', 'LV vs LT': 'lvlt', 'Product detail': 'product' };

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('h-[36px] rounded-full border px-400 text-300 font-semibold focus-visible:outline-2 focus-visible:outline-ring', on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card hover:bg-hover')}>
      {children}
    </button>
  );
}

export function InsightsPage() {
  const f = useFilters();
  const [allCats, setAllCats] = useState(true);
  const q = useShelf('insights', { insightCategory: allCats ? 'all' : 'selected' });
  const dg = useShelf('digest');
  const [level, setLevel] = useState('All');
  const [sev, setSev] = useState('All');
  const [type, setType] = useState('All');
  const [copied, setCopied] = useState(false);

  const rows = useMemo(
    () => q.rows.filter((r) => (level === 'All' || str(r.Level) === level) && (sev === 'All' || str(r.Severity) === sev) && (type === 'All' || str(r.Type) === type)),
    [q.rows, level, sev, type]
  );
  const count = (s: string) => q.rows.filter((r) => str(r.Severity) === s).length;
  const types = [...new Set(q.rows.map((r) => str(r.Type)))];
  const d = dg.rows[0];

  const copy = async () => {
    const text = [`ShelfWatch nedēļas kopsavilkums · ${f.myBrand} · nedēļa no ${f.week}`, d ? str(d.Text) : '', '', ...q.rows.slice(0, 10).map((r) => `• [${SEV_LABEL[str(r.Severity)] ?? str(r.Severity)}] ${str(r.Title)} — ${str(r.Text)}`)].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-500">
      <section aria-label="Nedēļas kopsavilkums" className="flex flex-wrap items-center gap-600 rounded-2xl bg-nav p-600 text-white">
        <div className="flex min-w-[280px] flex-1 flex-col gap-200">
          <div className="flex flex-wrap items-center gap-300">
            <Sparkles className="icon-size-300 text-mine" aria-hidden="true" />
            <h2 className="text-500 font-bold">Nedēļas kopsavilkums · {f.myBrand}</h2>
            <span className="text-200 text-nav-foreground">{q.rows.length} secinājumi · {count('High')} augsti · {count('Medium')} vidēji · {count('Info')} info</span>
          </div>
          <Region loading={dg.isLoading} error={dg.error} h="h-[60px]">
            <p className="max-w-[1100px] text-400 leading-500 text-white/90">{d ? str(d.Text) : `${f.myBrand} šonedēļ kopsavilkuma nav — tos ģenerē 120 lielākajiem zīmoliem.`}</p>
          </Region>
          {d && <span className="text-200 text-nav-foreground">{str(d.By) === 'ai' ? 'Uzrakstījis Fabric AI no šīs nedēļas faktiem' : 'Noteikumu kopsavilkums'}</span>}
        </div>
        <button type="button" onClick={copy} className="flex h-[44px] items-center gap-200 rounded-xl bg-mine px-500 text-300 font-bold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-white">
          <Copy className="icon-size-200" aria-hidden="true" /> {copied ? 'Nokopēts' : 'Kopēt kopsavilkumu + top 10'}
        </button>
      </section>

      <section aria-label="Filtri" className="flex flex-wrap items-center gap-200">
        <span className="mr-100 text-200 font-semibold text-muted-foreground">Līmenis</span>
        {['All', 'Category', 'Brand', 'Product'].map((l) => <Chip key={l} on={level === l} onClick={() => setLevel(l)}>{l === 'All' ? 'Visi' : LEVEL_LABEL[l] ?? l}</Chip>)}
        <span className="mx-200 h-[24px] w-px bg-border" />
        <span className="mr-100 text-200 font-semibold text-muted-foreground">Nopietnība</span>
        {['All', 'High', 'Medium', 'Info'].map((s) => <Chip key={s} on={sev === s} onClick={() => setSev(s)}>{s === 'All' ? 'Visi' : SEV_LABEL[s] ?? s}{s !== 'All' ? ` ${count(s)}` : ''}</Chip>)}
        <span className="mx-200 h-[24px] w-px bg-border" />
        <span className="mr-100 text-200 font-semibold text-muted-foreground">Tips</span>
        {['All', ...types].map((t) => <Chip key={t} on={type === t} onClick={() => setType(t)}>{t === 'All' ? 'Visi' : TYPE_LABEL[t] ?? t}</Chip>)}
        <span className="mx-200 h-[24px] w-px bg-border" />
        <Chip on={allCats} onClick={() => setAllCats(!allCats)}>{allCats ? 'Visas kategorijas' : `Tikai ${f.category}`}</Chip>
      </section>

      <Panel title="Secinājumi" subtitle={`Jūsu zīmols, konkurenti (${f.competitors.join(', ')}) un kategorijas signāli · ${f.country} tīkli`}>
        <Region loading={q.isLoading} error={q.error} empty={!rows.length} h="h-[400px]">
          <div className="grid gap-400 lg:grid-cols-2">
            {rows.slice(0, 60).map((r) => {
              const Icon = TYPE_ICON[str(r.Type)] ?? Sparkles;
              const page = PAGE_OF[str(r.Page)];
              return (
                <article key={str(r.Id)} className={cn('flex gap-400 rounded-xl border p-400', str(r.Brand) === f.myBrand ? 'border-mine-border bg-mine-tint' : 'border-border bg-card')}>
                  <span className="flex size-[40px] shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><Icon className="icon-size-200" aria-hidden="true" /></span>
                  <div className="flex min-w-0 flex-1 flex-col gap-100">
                    <div className="flex flex-wrap items-center gap-200">
                      <SevChip sev={str(r.Severity)} />
                      <span className="text-100 font-semibold uppercase tracking-wide text-muted-foreground">{TYPE_LABEL[str(r.Type)] ?? str(r.Type)} · {LEVEL_LABEL[str(r.Level)] ?? str(r.Level)}</span>
                      <span className="ml-auto text-200 text-muted-foreground">{[str(r.Brand), RETAILER_LABEL[str(r.Retailer)] ?? '', str(r.Category)].filter(Boolean).join(' · ')}</span>
                    </div>
                    <h3 className="text-300 font-bold">{str(r.Title)}</h3>
                    <p className="text-300 leading-300">{str(r.Text)}</p>
                    <div className="mt-100 flex flex-wrap items-center gap-400 text-200">
                      {page && (
                        <button type="button" onClick={() => (page === 'product' && r.ProductSK != null ? f.openProduct(Number(r.ProductSK)) : f.setPage(page))} className="font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                          Atvērt: {PAGE_LABEL[str(r.Page)] ?? str(r.Page)} →
                        </button>
                      )}
                      {str(r.Action) && <span className="text-muted-foreground">{str(r.Action)}</span>}
                      <span className="ml-auto"><AiMark by={str(r.By)} /></span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {rows.length > 60 && <p className="text-200 text-muted-foreground">Rādīti 60 svarīgākie no {rows.length} secinājumiem. Sašauriniet filtrus, lai redzētu vairāk.</p>}
        </Region>
      </Panel>
    </div>
  );
}
