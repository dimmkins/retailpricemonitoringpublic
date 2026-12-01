import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import { useMemo } from 'react';

import { useFilters } from '@/app/filters';
import { divergingSpec, scatterSpec, table } from '@/components/charts';
import { Kpi, Panel, Region, fmtEur, fmtInt, fmtPct, fmtSignedPct } from '@/components/ui';
import { cn } from '@/lib/utils';
import { num, str, useShelf } from '@/queries/shelf';

export function LvLtPage() {
  const f = useFilters();
  const theme = useCssTheme();
  const k = useShelf('lvltKpi');
  const b = useShelf('lvltBrands');
  const p = useShelf('lvltProducts');
  const r = k.rows[0] ?? {};

  const brands = useMemo(() => {
    const rows = [...b.rows].sort((x, y) => (num(y.Gap) ?? 0) - (num(x.Gap) ?? 0)).slice(0, 16);
    return { order: rows.map((x) => str(x.Brand)), data: table([{ name: 'brand', displayName: 'Zīmols' }, { name: 'gap', displayName: 'Starpība', format: '+0.0%' }, { name: 'shared', displayName: 'Kopīgi SKU' }, { name: 'isMine', displayName: 'Mans zīmols' }], rows.map((x) => [str(x.Brand), num(x.Gap), num(x.Shared), str(x.Brand) === f.myBrand ? 1 : 0])) };
  }, [b.rows, f.myBrand]);

  const scatter = useMemo(() => {
    const rows = p.rows.filter((x) => (num(x.LV) ?? 0) > 0 && (num(x.LT) ?? 0) > 0 && (num(x.LV) as number) <= 12 && (num(x.LT) as number) <= 12);
    return table(
      [{ name: 'lt', displayName: 'LT €' }, { name: 'lv', displayName: 'LV €' }, { name: 'brand', displayName: 'Zīmols' }, { name: 'product', displayName: 'Produkts' }, { name: 'isMine', displayName: 'Mans zīmols' }],
      rows.map((x) => [num(x.LT), num(x.LV), str(x.Brand), str(x.Product), (str(x.Brand) === f.myBrand ? 1 : 0)])
    );
  }, [p.rows, f.myBrand]);

  const mine = p.rows
    .filter((x) => str(x.Brand) === f.myBrand)
    .map((x) => ({ sk: Number(x['Product SK']), product: str(x.Product), lv: num(x.LV), lt: num(x.LT), gap: (num(x.LV) ?? 0) / (num(x.LT) || 1) - 1 }))
    .sort((a, z) => z.gap - a.gap);

  return (
    <div className="flex flex-col gap-500">
      <Region loading={k.isLoading} error={k.error} h="h-[128px]">
        <section aria-label="Starpvalstu rādītāji" className="grid grid-cols-2 gap-400 xl:grid-cols-4">
          <Kpi label="Kopīgi SKU" value={fmtInt(num(r.Shared))} sub="tas pats Rimi produkta ID LV un LT" />
          <Kpi label="Vidējā LV cenu starpība" value={fmtSignedPct(num(r.Gap))} sub="LV regulārā cena ÷ LT regulārā cena − 1" />
          <Kpi label="Dārgāk LV / LT" value={`${fmtInt(num(r.LVd))} / ${fmtInt(num(r.LTd))}`} sub={`${fmtInt(num(r.Same))} ar vienādu cenu · akcijā LV ${fmtPct(num(r.LVp))} pret LT ${fmtPct(num(r.LTp))}`} />
          <Kpi mine label={`${f.myBrand} starpība`} value={fmtSignedPct(num(r.MineGap))} sub={`${fmtInt(num(r.MineShared))} kopīgi SKU`} />
        </section>
      </Region>
      <div className="grid gap-500 xl:grid-cols-2">
        <Region loading={p.isLoading} error={p.error} empty={!p.rows.length} h="h-[420px]">
          <VegaVisual
            spec={scatterSpec(12)}
            data={scatter}
            theme={theme}
            header={{ title: 'Plaukta cena: Rimi LV pret Rimi LT', subtitle: 'Katrs punkts = viens produkts (≤ 12 €) · virs raustītās līnijas = dārgāk LV' }}
            style={{ height: 400 }}
            containerClassName="rounded-2xl border border-border bg-card p-400"
          />
        </Region>
        <Region loading={b.isLoading} error={b.error} empty={!b.rows.length} h="h-[420px]">
          <VegaVisual
            spec={divergingSpec(brands.order)}
            data={brands.data}
            theme={theme}
            header={{ title: 'Vidējā LV cenu starpība pa zīmoliem', subtitle: 'Zīmoli ar ≥ 8 kopīgiem SKU un jūsu izvēlētie zīmoli' }}
            style={{ height: 400 }}
            containerClassName="rounded-2xl border border-border bg-card p-400"
          />
        </Region>
      </div>
      <Panel title={`${f.myBrand} produkti abās valstīs`} subtitle={`${mine.length} kopīgi SKU · klikšķiniet, lai atvērtu produktu`}>
        <Region loading={p.isLoading} error={p.error} empty={!mine.length} h="h-[160px]">
          <div className="grid gap-300 md:grid-cols-2 2xl:grid-cols-3">
            {mine.map((x) => (
              <button
                key={x.sk}
                type="button"
                onClick={() => f.openProduct(x.sk)}
                className="flex items-center gap-300 rounded-xl border border-border bg-secondary p-300 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 flex-1 truncate text-300 font-semibold">{x.product}</span>
                <span className="text-200 text-muted-foreground">LV <b className="text-foreground">{fmtEur(x.lv)}</b></span>
                <span className="text-200 text-muted-foreground">LT <b className="text-foreground">{fmtEur(x.lt)}</b></span>
                <span className={cn('min-w-[60px] rounded-md px-200 py-100 text-center text-200 font-bold', x.gap > 0.005 ? 'bg-sev-high-bg text-sev-high' : x.gap < -0.005 ? 'bg-sev-info-bg text-sev-info' : 'bg-muted text-muted-foreground')}>{fmtSignedPct(x.gap)}</span>
              </button>
            ))}
          </div>
        </Region>
      </Panel>
    </div>
  );
}
