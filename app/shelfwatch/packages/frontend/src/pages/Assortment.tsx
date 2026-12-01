import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import { useMemo } from 'react';

import { useFilters } from '@/app/filters';
import { CATEGORY_SERIES, groupedBarSpec, table, weeklyLineSpec } from '@/components/charts';
import { Kpi, Panel, Region, deltaText, fmtEur, fmtInt, fmtPct, toneOf, weekShort } from '@/components/ui';
import { cn } from '@/lib/utils';
import { num, str, useShelf, type Row } from '@/queries/shelf';

import { useBrandRetailer } from './Price';

function AssortKpis() {
  const f = useFilters();
  const m = useShelf('kpiMine');
  const c = useShelf('kpiCategory');
  const r = m.rows[0] ?? {};
  const k = c.rows[0] ?? {};
  return (
    <Region loading={m.isLoading || c.isLoading} error={m.error ?? c.error} h="h-[128px]">
      <section aria-label="Sortimenta rādītāji" className="grid grid-cols-2 gap-400 xl:grid-cols-4">
        <Kpi mine label={`SKU sarakstā · ${f.myBrand}`} value={fmtInt(num(r.Listed))} delta={deltaText(num(r.Listed), num(r.ListedPW), 'int')} tone={toneOf(num(r.Listed), num(r.ListedPW), true)} sub={`${f.category} · ${f.country}`} />
        <Kpi label="Daļa sortimentā" value={fmtPct(num(r.Share))} delta={deltaText(num(r.Share), num(r.SharePW), 'pp')} tone={toneOf(num(r.Share), num(r.SharePW), true)} sub={`Kategorijā ${fmtInt(num(k.Listed))} SKU`} />
        <Kpi label="Kategorijas izmaiņas" value={`${num(k.New) ?? 0} / ${num(k.Delist) ?? 0}`} sub="jauni / izņemti SKU šonedēļ" />
        <Kpi label={`Nav pieejami · ${f.myBrand}`} value={fmtPct(num(r.OOS) ?? 0)} delta={deltaText(num(r.OOS) ?? 0, num(r.OOSPW) ?? 0, 'pp')} tone={toneOf(num(r.OOS) ?? 0, num(r.OOSPW) ?? 0, false)} sub={`Kategorijā ${fmtPct(num(r.CatOOS))} · ${num(r.OOSSKUs) ?? 0} SKU`} />
      </section>
    </Region>
  );
}

function ListedByBrand() {
  const f = useFilters();
  const theme = useCssTheme();
  const br = useBrandRetailer();
  const brandKey = [f.myBrand, ...f.competitors].join('|');
  const brands = brandKey.split('|');
  const data = useMemo(
    () => table([{ name: 'brand', displayName: 'Zīmols' }, { name: 'retailer', displayName: 'Tīkls' }, { name: 'value', displayName: 'SKU sarakstā', format: '#,0' }], br.rows.filter((r) => brandKey.split('|').includes(str(r.Brand))).map((r) => [str(r.Brand), str(r.Retailer), num(r.Listed)])),
    [br.rows, brandKey]
  );
  return (
    <Region loading={br.isLoading} error={br.error} h="h-[300px]">
      <VegaVisual
        spec={groupedBarSpec(brands, 'SKU sarakstā', ',.0f')}
        data={data}
        theme={theme}
        header={{ title: 'SKU sarakstā pa zīmoliem', subtitle: `${f.category} · izvēlētā nedēļa` }}
        style={{ height: 280 }}
        containerRootClassName="xl:col-span-2"
        containerClassName="rounded-2xl border border-border bg-card p-400"
      />
    </Region>
  );
}

function WhereListed() {
  const f = useFilters();
  const q = useShelf('mineCategoryRetailer');
  const retailers = ['Rimi LV', 'Barbora LV', 'Rimi LT', 'Barbora LT', 'IKI LT'];
  const cats = [...new Set(q.rows.map((r) => str(r.Category)))];
  const cell = (c: string, ret: string) => num(q.rows.find((r) => str(r.Category) === c && str(r.Retailer) === ret)?.Listed);
  return (
    <Panel title={`Kur pieejams ${f.myBrand}`} subtitle="SKU skaits: kategorija × tīkls · visas monitorētās kategorijas" className="xl:col-span-3">
      <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[260px]">
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-100 text-300">
            <thead>
              <tr className="text-100 uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="p-200 text-left font-semibold">Kategorija</th>
                {retailers.map((r) => (
                  <th key={r} scope="col" className="p-200 font-semibold">{r}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cats.map((c) => (
                <tr key={c}>
                  <th scope="row" className={cn('p-200 text-left font-bold', c === f.category && 'text-mine-foreground')}>{c}</th>
                  {retailers.map((r) => {
                    const n = cell(c, r);
                    return (
                      <td key={r} className={cn('rounded-lg p-200 text-center font-bold', n == null ? 'bg-muted font-normal text-muted-foreground' : n >= 20 ? 'bg-comp-1 text-white' : n >= 5 ? 'bg-comp-2 text-white' : 'bg-comp-3 text-foreground')}>
                        {n ?? '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Region>
    </Panel>
  );
}

function ProductList({ title, rows, loading, error, price, count, badge }: { title: string; rows: Row[]; loading: boolean; error?: Error; price: string; count: string; badge: string }) {
  const f = useFilters();
  return (
    <Panel title={title} actions={<span className={cn('rounded-full px-300 py-100 text-200 font-bold', badge)}>{count}</span>}>
      <Region loading={loading} error={error} empty={!rows.length} h="h-[220px]">
        <ul className="flex max-h-[300px] flex-col overflow-auto">
          {rows.map((r) => (
            <li key={str(r['Product SK'])} className={cn('flex items-center gap-300 border-b border-border py-200', str(r.Brand) === f.myBrand && 'bg-mine-tint')}>
              <button type="button" onClick={() => f.openProduct(Number(r['Product SK']))} className="flex min-w-0 flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-ring">
                <span className="truncate text-300 font-semibold hover:underline">{str(r.Product)}</span>
                <span className="text-200 text-muted-foreground">{str(r.Brand)} · {str(r.Retailer)}</span>
              </button>
              <span className="text-300 font-bold">{fmtEur(num(r[price]))}</span>
            </li>
          ))}
        </ul>
      </Region>
    </Panel>
  );
}

function OosTrend() {
  const f = useFilters();
  const theme = useCssTheme();
  const q = useShelf('trend');
  const data = useMemo(() => {
    const weeks = [...new Set(q.rows.map((r) => str(r['Week Start'])))].sort();
    const label = (w: string) => weekShort(str(q.rows.find((r) => str(r['Week Start']) === w)?.['Week Label']));
    const rows: (string | number | null)[][] = q.rows.filter((r) => str(r.Brand) === f.myBrand).map((r) => [weeks.indexOf(str(r['Week Start'])), label(str(r['Week Start'])), f.myBrand, num(r.OOS) ?? 0]);
    for (const w of weeks) rows.push([weeks.indexOf(w), label(w), CATEGORY_SERIES, num(q.rows.find((r) => str(r['Week Start']) === w)?.CatOOS) ?? 0]);
    return table([{ name: 'idx', displayName: 'Indekss' }, { name: 'week', displayName: 'Nedēļa' }, { name: 'series', displayName: 'Sērija' }, { name: 'value', displayName: 'Nav pieejami', format: '0.0%' }], rows);
  }, [q.rows, f.myBrand]);
  return (
    <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[260px]">
      <VegaVisual
        spec={weeklyLineSpec(f.myBrand, [], 'Nav pieejami', '.1%')}
        data={data}
        theme={theme}
        header={{ title: 'Nepieejamības līmenis', subtitle: `Jūsu zīmols pret kategoriju · ${f.country} · pēdējās 13 nedēļas` }}
        style={{ height: 240 }}
        containerClassName="rounded-2xl border border-border bg-card p-400"
      />
    </Region>
  );
}

export function AssortmentPage() {
  const n = useShelf('newListings');
  const d = useShelf('delistings');
  const o = useShelf('oos');
  return (
    <div className="flex flex-col gap-500">
      <AssortKpis />
      <div className="grid gap-500 xl:grid-cols-5">
        <ListedByBrand />
        <WhereListed />
      </div>
      <div className="grid gap-500 lg:grid-cols-2 2xl:grid-cols-4">
        <ProductList title="Jauni SKU" rows={n.rows} loading={n.isLoading} error={n.error} price="Now" count={String(n.rows.length)} badge="bg-sev-info-bg text-sev-info" />
        <ProductList title="Izņemti SKU" rows={d.rows} loading={d.isLoading} error={d.error} price="Last" count={String(d.rows.length)} badge="bg-sev-high-bg text-sev-high" />
        <ProductList title="Pašlaik nav pieejami" rows={o.rows} loading={o.isLoading} error={o.error} price="Now" count={String(o.rows.length)} badge="bg-sev-medium-bg text-sev-medium" />
        <OosTrend />
      </div>
    </div>
  );
}
