import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import { useMemo } from 'react';

import { useFilters } from '@/app/filters';
import { CATEGORY_SERIES, groupedBarSpec, ladderSpec, table, weeklyLineSpec } from '@/components/charts';
import { Kpi, Panel, Region, deltaText, fmtEur, fmtInt, fmtSignedPct, toneOf, weekShort } from '@/components/ui';
import { cn } from '@/lib/utils';
import { num, str, useShelf, type Row } from '@/queries/shelf';

export function useBrandRetailer() {
  return useShelf('brandRetailer');
}

/** Brands to show: my brand + competitors + biggest others (by listed SKUs) up to `n`. */
export function pickBrands(rows: Row[], mine: string, comps: string[], n = 7): string[] {
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(str(r.Brand), (totals.get(str(r.Brand)) ?? 0) + (num(r.Listed) ?? 0));
  const others = [...totals.entries()].filter(([b]) => b !== mine && !comps.includes(b) && b !== '(no brand)').sort((a, b) => b[1] - a[1]).map(([b]) => b);
  return [mine, ...comps, ...others].filter((b) => totals.has(b)).slice(0, Math.max(n, comps.length + 1));
}

function PriceKpis() {
  const f = useFilters();
  const mine = useShelf('kpiMine');
  const cat = useShelf('kpiCategory');
  const br = useBrandRetailer();
  const m = mine.rows[0] ?? {};
  const c = cat.rows[0] ?? {};
  const comp = f.competitors[0];
  const gap = useMemo(() => {
    const sum = (b: string) => {
      const rs = br.rows.filter((r) => str(r.Brand) === b && num(r.Ppkg) != null);
      const n = rs.reduce((s, r) => s + (num(r.Listed) ?? 0), 0);
      return n ? rs.reduce((s, r) => s + (num(r.Ppkg) ?? 0) * (num(r.Listed) ?? 0), 0) / n : null;
    };
    const a = sum(f.myBrand);
    const b = comp ? sum(comp) : null;
    return a != null && b ? { pct: a / b - 1, a, b } : null;
  }, [br.rows, f.myBrand, comp]);
  return (
    <Region loading={mine.isLoading || cat.isLoading} error={mine.error ?? cat.error} h="h-[128px]">
      <section aria-label="Cenu rādītāji" className="grid grid-cols-2 gap-400 xl:grid-cols-4">
        <Kpi mine label={`Cenu indekss pret kategoriju · ${f.myBrand}`} value={num(m.Idx) == null ? '—' : Math.round(num(m.Idx) as number)} delta={deltaText(num(m.Idx), num(m.IdxPW), 'idx')} tone={toneOf(num(m.Idx), num(m.IdxPW), null)} sub="100 = kategorijas vidējā €/kg" />
        <Kpi label={`${f.myBrand} vid. cena par kg`} value={fmtEur(num(m.Ppkg))} sub={`Kategorijā ${fmtEur(num(m.CatPpkg))}`} />
        <Kpi label={`Starpība pret ${comp ?? 'konkurentu'} (€/kg)`} value={gap ? fmtSignedPct(gap.pct) : '—'} sub={gap ? `${fmtEur(gap.a)} pret ${fmtEur(gap.b)} par kg` : 'konkurents nav sarakstā'} />
        <Kpi label="Regulārās cenas izmaiņas" value={fmtInt((num(c.Up) ?? 0) + (num(c.Down) ?? 0))} sub={`${num(c.Up) ?? 0} ↑ · ${num(c.Down) ?? 0} ↓ · visa kategorija`} />
      </section>
    </Region>
  );
}

function Ladder() {
  const f = useFilters();
  const theme = useCssTheme();
  const br = useBrandRetailer();
  const data = useMemo(() => {
    const brands = pickBrands(br.rows, f.myBrand, f.competitors, 8);
    const rows: (string | number | boolean | null)[][] = [];
    const cats = new Map<string, number | null>();
    for (const r of br.rows) {
      cats.set(str(r.Retailer), num(r.CatPpkg));
      if (!brands.includes(str(r.Brand)) || num(r.Ppkg) == null) continue;
      const mine = str(r.Brand) === f.myBrand;
      rows.push([str(r.Retailer), str(r.Brand), num(r.Ppkg), 'Brand', mine, num(r.Listed), mine || f.competitors.includes(str(r.Brand)) ? 1 : 0]);
    }
    for (const [ret, v] of cats) rows.push([ret, CATEGORY_SERIES, v, 'Category', false, null, 0]);
    return table(
      [
        { name: 'retailer', displayName: 'Tīkls' },
        { name: 'brand', displayName: 'Zīmols' },
        { name: 'value', displayName: '€/kg', format: '€#,0.00' },
        { name: 'kind', displayName: 'Veids' },
        { name: 'isMine', displayName: 'Mans zīmols' },
        { name: 'listed', displayName: 'SKU sarakstā' },
        { name: 'label', displayName: 'Etiķete' },
      ],
      rows as (string | number | null)[][]
    );
  }, [br.rows, f.myBrand, f.competitors]);
  return (
    <Region loading={br.isLoading} error={br.error} empty={!br.rows.length} h="h-[300px]">
      <VegaVisual
        spec={ladderSpec()}
        data={data}
        theme={theme}
        header={{ title: 'Cenu kāpnes', subtitle: `Vidējā regulārā cena par kg pa zīmoliem · melnā svītra = kategorijas vidējā · ${f.category}` }}
        style={{ height: 280 }}
        containerRootClassName="xl:col-span-3"
        containerClassName="rounded-2xl border border-border bg-card p-400"
      />
    </Region>
  );
}

function IndexBars() {
  const f = useFilters();
  const theme = useCssTheme();
  const br = useBrandRetailer();
  const brandKey = [f.myBrand, ...f.competitors].join('|');
  const brands = brandKey.split('|');
  const data = useMemo(
    () =>
      table(
        [
          { name: 'brand', displayName: 'Zīmols' },
          { name: 'retailer', displayName: 'Tīkls' },
          { name: 'value', displayName: 'Cenu indekss', format: '0' },
        ],
        br.rows
          .filter((r) => brandKey.split('|').includes(str(r.Brand)) && num(r.Ppkg) != null && num(r.CatPpkg))
          .map((r) => [str(r.Brand), str(r.Retailer), ((num(r.Ppkg) as number) / (num(r.CatPpkg) as number)) * 100])
      ),
    [br.rows, brandKey]
  );
  return (
    <Region loading={br.isLoading} error={br.error} empty={!data.rows.length} h="h-[300px]">
      <VegaVisual
        spec={groupedBarSpec(brands, 'Cenu indekss (100 = kategorija)', '0', 100)}
        data={data}
        theme={theme}
        header={{ title: 'Cenu indekss pret kategoriju', subtitle: 'Zīmola €/kg ÷ kategorijas €/kg × 100 · Barbora vienības cena ietver akcijas cenu' }}
        style={{ height: 280 }}
        containerRootClassName="xl:col-span-2"
        containerClassName="rounded-2xl border border-border bg-card p-400"
      />
    </Region>
  );
}

function PpkgTrend() {
  const f = useFilters();
  const theme = useCssTheme();
  const q = useShelf('trend');
  const data = useMemo(() => {
    const weeks = [...new Set(q.rows.map((r) => str(r['Week Start'])))].sort();
    const label = (w: string) => weekShort(str(q.rows.find((r) => str(r['Week Start']) === w)?.['Week Label']));
    const rows: (string | number | null)[][] = q.rows.map((r) => [weeks.indexOf(str(r['Week Start'])), label(str(r['Week Start'])), str(r.Brand), num(r.Ppkg)]);
    for (const w of weeks) rows.push([weeks.indexOf(w), label(w), CATEGORY_SERIES, num(q.rows.find((r) => str(r['Week Start']) === w)?.CatPpkg)]);
    return table(
      [
        { name: 'idx', displayName: 'Indekss' },
        { name: 'week', displayName: 'Nedēļa' },
        { name: 'series', displayName: 'Zīmols' },
        { name: 'value', displayName: '€/kg', format: '€#,0.00' },
      ],
      rows
    );
  }, [q.rows]);
  return (
    <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[300px]">
      <VegaVisual
        spec={weeklyLineSpec(f.myBrand, f.competitors, 'Regulārā €/kg', '.2f', false)}
        data={data}
        theme={theme}
        header={{ title: 'Regulārā cena par kg', subtitle: `Pēdējās 13 nedēļas · ${f.country}` }}
        style={{ height: 300 }}
        containerRootClassName="xl:col-span-2"
        containerClassName="rounded-2xl border border-border bg-card p-400"
      />
    </Region>
  );
}

function PriceChanges() {
  const f = useFilters();
  const q = useShelf('priceChanges');
  return (
    <Panel title="Regulārās cenas izmaiņas šonedēļ" subtitle="Visa kategorija pret iepriekšējo nedēļu · ⚑ = regulārā cena paaugstināta un akcija sākta tajā pašā nedēļā" className="xl:col-span-3">
      <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[260px]">
        <div className="max-h-[340px] overflow-auto">
          <table className="w-full border-collapse text-300">
            <thead className="sticky top-0 bg-card">
              <tr className="text-left text-100 uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="py-200 font-semibold">Produkts</th>
                <th scope="col" className="py-200 font-semibold">Tīkls</th>
                <th scope="col" className="py-200 text-right font-semibold">Bija</th>
                <th scope="col" className="py-200 text-right font-semibold">Tagad</th>
                <th scope="col" className="py-200 text-right font-semibold">Izmaiņa</th>
                <th scope="col" className="py-200 pl-300 font-semibold">Akcija tagad</th>
              </tr>
            </thead>
            <tbody>
              {q.rows.map((r) => {
                const chg = num(r.Chg);
                const flag = (chg ?? 0) > 0 && (num(r.Start) ?? 0) > 0;
                return (
                  <tr key={str(r['Product SK'])} className={cn('border-t border-border', str(r.Brand) === f.myBrand && 'bg-mine-tint')}>
                    <td className="py-200">
                      <button type="button" onClick={() => f.openProduct(Number(r['Product SK']))} className="text-left hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                        <b>{str(r.Brand)}</b> · {str(r.Product)}
                      </button>
                    </td>
                    <td className="py-200 text-muted-foreground">{str(r.Retailer)}</td>
                    <td className="py-200 text-right text-muted-foreground">{fmtEur(num(r.Prev))}</td>
                    <td className="py-200 text-right font-bold">{fmtEur(num(r.Now))}</td>
                    <td className="py-200 text-right">
                      <span className={cn('rounded-md px-200 py-100 text-200 font-bold', (chg ?? 0) > 0 ? 'bg-sev-high-bg text-sev-high' : 'bg-sev-info-bg text-sev-info')}>{fmtSignedPct(chg)}</span>
                    </td>
                    <td className="py-200 pl-300 text-200">{num(r.Promo) != null ? `${flag ? '⚑ ' : ''}${fmtEur(num(r.Promo))}` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Region>
    </Panel>
  );
}

export function PricePage() {
  return (
    <div className="flex flex-col gap-500">
      <PriceKpis />
      <div className="grid gap-500 xl:grid-cols-5">
        <Ladder />
        <IndexBars />
      </div>
      <div className="grid gap-500 xl:grid-cols-5">
        <PpkgTrend />
        <PriceChanges />
      </div>
    </div>
  );
}
