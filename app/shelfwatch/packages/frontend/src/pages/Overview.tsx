import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import { useMemo } from 'react';

import { useFilters } from '@/app/filters';
import { CATEGORY_SERIES, table, weeklyLineSpec } from '@/components/charts';
import { AiMark, Kpi, Panel, Region, SevChip, TYPE_LABEL, deltaText, fmtEur, fmtInt, fmtPct, fmtSignedPct, toneOf, weekShort } from '@/components/ui';
import { cn } from '@/lib/utils';
import { num, str, useShelf } from '@/queries/shelf';

export function AiSummary({ limit = 3 }: { limit?: number }) {
  const { setPage } = useFilters();
  const q = useShelf('insights');
  const top = q.rows.slice(0, limit);
  return (
    <Panel
      title="Šī nedēļa 30 sekundēs"
      subtitle="AI kopsavilkums par jaunāko nolasīšanu: jūsu zīmols, konkurenti un kategorija"
      actions={
        <button type="button" onClick={() => setPage('insights')} className="text-300 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
          Visi secinājumi ({q.rows.length}) →
        </button>
      }
    >
      <Region loading={q.isLoading} error={q.error} empty={!top.length} h="h-[96px]">
        <div className="grid gap-400 md:grid-cols-3">
          {top.map((r) => (
            <article key={str(r.Id)} className="flex flex-col gap-200 rounded-xl bg-secondary p-400">
              <div className="flex items-center gap-200">
                <SevChip sev={str(r.Severity)} />
                <span className="text-100 font-semibold uppercase tracking-wide text-muted-foreground">{TYPE_LABEL[str(r.Type)] ?? str(r.Type)}</span>
                <span className="ml-auto"><AiMark by={str(r.By)} /></span>
              </div>
              <h3 className="text-300 font-bold leading-300">{str(r.Title)}</h3>
              <p className="text-300 leading-300 text-foreground/90">{str(r.Text)}</p>
            </article>
          ))}
        </div>
      </Region>
    </Panel>
  );
}

export function MineKpis() {
  const f = useFilters();
  const q = useShelf('kpiMine');
  const r = q.rows[0] ?? {};
  const v = (k: string) => num(r[k]);
  return (
    <Region loading={q.isLoading} error={q.error} h="h-[128px]">
      <section aria-label="Galvenie rādītāji" className="grid grid-cols-2 gap-400 lg:grid-cols-3 2xl:grid-cols-6">
        <Kpi mine label={`SKU sarakstā · ${f.myBrand}`} value={fmtInt(v('Listed'))} delta={deltaText(v('Listed'), v('ListedPW'), 'int')} tone={toneOf(v('Listed'), v('ListedPW'), true)} sub={`no ${fmtInt(v('CatListed'))} kategorijā`} />
        <Kpi label="Daļa sortimentā" value={fmtPct(v('Share'))} delta={deltaText(v('Share'), v('SharePW'), 'pp')} tone={toneOf(v('Share'), v('SharePW'), true)} sub="jūsu SKU / kategorijas SKU" />
        <Kpi label="Akciju īpatsvars" value={fmtPct(v('Promo') ?? 0)} delta={deltaText(v('Promo') ?? 0, v('PromoPW') ?? 0, 'pp')} sub={`Kategorijā ${fmtPct(v('CatPromo'))}`} />
        <Kpi label="Vid. atlaides dziļums" value={fmtPct(v('Disc'))} delta={deltaText(v('Disc'), v('DiscPW'), 'pp')} sub={`Kategorijā ${fmtPct(v('CatDisc'))}`} />
        <Kpi label="Cenu indekss pret kategoriju" value={v('Idx') == null ? '—' : Math.round(v('Idx') as number)} delta={deltaText(v('Idx'), v('IdxPW'), 'idx')} sub={`${fmtEur(v('Ppkg'))}/kg pret ${fmtEur(v('CatPpkg'))}/kg`} />
        <Kpi label="Nav pieejami" value={fmtPct(v('OOS') ?? 0)} delta={deltaText(v('OOS') ?? 0, v('OOSPW') ?? 0, 'pp')} tone={toneOf(v('OOS') ?? 0, v('OOSPW') ?? 0, false)} sub={`Kategorijā ${fmtPct(v('CatOOS'))}`} />
      </section>
    </Region>
  );
}

function PromoTrend() {
  const f = useFilters();
  const theme = useCssTheme();
  const q = useShelf('trend');
  const data = useMemo(() => {
    const weeks = [...new Set(q.rows.map((r) => str(r['Week Start'])))].sort();
    const rows: (string | number | null)[][] = [];
    const cat = new Map<string, number | null>();
    for (const r of q.rows) {
      const idx = weeks.indexOf(str(r['Week Start']));
      rows.push([idx, weekShort(str(r['Week Label'])), str(r.Brand), num(r.Promo) ?? 0]);
      cat.set(str(r['Week Start']), num(r.CatPromo));
    }
    for (const [w, v] of cat) rows.push([weeks.indexOf(w), '', CATEGORY_SERIES, v]);
    // category rows need the label too
    const label = new Map(q.rows.map((r) => [weeks.indexOf(str(r['Week Start'])), weekShort(str(r['Week Label']))]));
    for (const row of rows) if (row[1] === '') row[1] = label.get(row[0] as number) ?? '';
    return table(
      [
        { name: 'idx', displayName: 'Indekss' },
        { name: 'week', displayName: 'Nedēļa' },
        { name: 'series', displayName: 'Zīmols' },
        { name: 'value', displayName: 'Akciju īpatsvars', format: '0%' },
      ],
      rows
    );
  }, [q.rows]);
  return (
    <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[320px]">
      <VegaVisual
        spec={weeklyLineSpec(f.myBrand, f.competitors, 'Akciju īpatsvars', '.0%')}
        data={data}
        theme={theme}
        header={{ title: 'Akciju īpatsvara tendence', subtitle: `% zīmola SKU akcijā · ${f.category} · ${f.country} · pēdējās 13 nedēļas` }}
        style={{ height: 300 }}
        containerRootClassName="xl:col-span-3"
        containerClassName="rounded-2xl border border-border bg-card p-400"
      />
    </Region>
  );
}

function MineAcrossRetailers() {
  const f = useFilters();
  const q = useShelf('mineRetailers');
  return (
    <Panel title={`${f.myBrand} visos 5 tīklos`} subtitle="Visas monitorētās kategorijas · izvēlētā nedēļa" className="xl:col-span-2">
      <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[220px]">
        <table className="w-full border-collapse text-300">
          <thead>
            <tr className="text-left text-100 uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="py-200 font-semibold">Tīkls</th>
              <th scope="col" className="py-200 text-right font-semibold">SKU</th>
              <th scope="col" className="py-200 text-right font-semibold">Daļa</th>
              <th scope="col" className="py-200 pl-400 font-semibold">Akcijas pret visu tīklu</th>
              <th scope="col" className="py-200 text-right font-semibold">Nav</th>
            </tr>
          </thead>
          <tbody>
            {q.rows.map((r) => {
              const p = num(r.Promo) ?? 0;
              const ap = num(r.AllPromo) ?? 0;
              return (
                <tr key={str(r.Retailer)} className="border-t border-border">
                  <th scope="row" className="py-300 text-left font-semibold">{str(r.Retailer)}</th>
                  <td className="py-300 text-right">{fmtInt(num(r.Listed))}</td>
                  <td className="py-300 text-right">{fmtPct(num(r.Listed) != null && num(r.AllListed) ? (num(r.Listed) as number) / (num(r.AllListed) as number) : null)}</td>
                  <td className="py-300 pl-400">
                    <div className="flex items-center gap-300">
                      <div className="relative h-[10px] w-[140px] rounded-full bg-muted" aria-hidden="true">
                        <div className="absolute inset-y-0 left-0 rounded-full bg-mine" style={{ width: `${Math.min(p, 1) * 100}%` }} />
                        <div className="absolute -top-[3px] h-[16px] w-[2px] bg-foreground" style={{ left: `${Math.min(ap, 1) * 100}%` }} />
                      </div>
                      <span className="min-w-[48px] font-bold text-mine-foreground">{fmtPct(p)}</span>
                      <span className="text-200 text-muted-foreground">tīklā {fmtPct(ap)}</span>
                    </div>
                  </td>
                  <td className="py-300 text-right">{num(r.OOS) ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="text-200 text-muted-foreground">Josla = jūsu akciju īpatsvars · svītra = viss tīkls. IKI LT rāda tikai pieejamās preces.</p>
      </Region>
    </Panel>
  );
}

function BiggestMoves() {
  const f = useFilters();
  const q = useShelf('moves');
  return (
    <Panel title="Lielākās izmaiņas šonedēļ" subtitle="Maksātā cena pret iepriekšējo nedēļu (akcijas sākums/beigas vai regulārās cenas maiņa) · jūsu zīmols un konkurenti · klikšķiniet, lai atvērtu produktu">
      <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[150px]">
        <div className="grid gap-400 sm:grid-cols-2 xl:grid-cols-5">
          {q.rows.slice(0, 5).map((r) => {
            const prev = num(r.Prev) ?? 0;
            const now = num(r.Now) ?? 0;
            const chg = prev ? now / prev - 1 : null;
            const mine = str(r.Brand) === f.myBrand;
            const what = num(r.Start) ? 'Akcija sākta' : num(r.End) ? 'Akcija beigusies' : num(r.Reg) != null ? 'Regulārās cenas maiņa' : 'Cenas maiņa';
            return (
              <button
                key={`${str(r['Product SK'])}`}
                type="button"
                onClick={() => f.openProduct(Number(r['Product SK']))}
                className={cn('flex flex-col gap-200 rounded-xl border p-400 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-ring', mine ? 'border-mine-border bg-mine-tint' : 'border-border bg-secondary')}
              >
                <span className="text-100 font-bold uppercase tracking-wide text-muted-foreground">{str(r.Brand)} · {str(r.Retailer)}</span>
                <span className="line-clamp-2 text-300 font-semibold leading-300">{str(r.Product)}</span>
                <span className="mt-auto flex items-baseline gap-200">
                  <span className="text-200 text-muted-foreground line-through">{fmtEur(prev)}</span>
                  <span className="text-500 font-bold">{fmtEur(now)}</span>
                  <span className={cn('rounded-md px-200 py-100 text-200 font-bold', chg != null && chg > 0 ? 'bg-sev-high-bg text-sev-high' : 'bg-sev-info-bg text-sev-info')}>{fmtSignedPct(chg, 0)}</span>
                </span>
                <span className="text-200 text-muted-foreground">{what}</span>
              </button>
            );
          })}
        </div>
      </Region>
    </Panel>
  );
}

export function OverviewPage() {
  return (
    <div className="flex flex-col gap-500">
      <AiSummary />
      <MineKpis />
      <div className="grid gap-500 xl:grid-cols-5">
        <PromoTrend />
        <MineAcrossRetailers />
      </div>
      <BiggestMoves />
    </div>
  );
}
