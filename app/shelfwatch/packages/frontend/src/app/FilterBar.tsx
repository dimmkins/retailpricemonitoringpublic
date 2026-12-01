import { useEffect, useMemo } from 'react';

import { useSemanticModelQuery } from '@/hooks/use-semantic-model-query';
import { cn } from '@/lib/utils';
import { optionsQueries } from '@/queries/options';

import { MODEL } from './model';
import { useFilters } from './filters';
import { weekLong } from '@/components/ui';

type Row = Record<string, unknown>;

/** Rows as objects keyed by the raw DAX column names (e.g. 'Week[Week Start]'). */
function rowsOf(data: ReturnType<typeof useSemanticModelQuery>['data']): Row[] {
  if (data?.status !== 'success') return [];
  const names = data.table.columns.map((c) => c.name);
  return (data.table.rows as unknown[][]).map((r) => Object.fromEntries(names.map((n, i) => [n, r[i]])));
}

function Field({ label, children, mine }: { label: string; children: React.ReactNode; mine?: boolean }) {
  return (
    <label
      className={cn(
        'flex h-[44px] flex-col justify-center rounded-xl border px-300',
        mine ? 'border-mine-border bg-mine-tint' : 'border-input bg-card'
      )}
    >
      <span className={cn('text-100 font-semibold uppercase tracking-wider', mine ? 'text-mine-foreground' : 'text-muted-foreground')}>{label}</span>
      {children}
    </label>
  );
}

const selectCls = 'bg-transparent text-300 font-semibold outline-none focus-visible:underline';

export function FilterBar() {
  const f = useFilters();
  const weeks = useSemanticModelQuery({ connection: MODEL, query: optionsQueries.weeks });
  const cats = useSemanticModelQuery({ connection: MODEL, query: optionsQueries.categories(f.country) });
  const brands = useSemanticModelQuery({ connection: MODEL, query: optionsQueries.brands(f.country, f.category) });

  const weekRows = useMemo(() => rowsOf(weeks.data).filter((r) => r['Week[Week Start]'] != null), [weeks.data]);
  const catRows = useMemo(() => rowsOf(cats.data), [cats.data]);
  const brandRows = useMemo(() => rowsOf(brands.data), [brands.data]);

  // default to the latest week once weeks load
  useEffect(() => {
    if (!f.week && weekRows.length) f.set({ week: String(weekRows[0]['Week[Week Start]']).slice(0, 10) });
  }, [weekRows, f]);

  const brandNames = brandRows.map((r) => String(r['Product[Brand]']));
  const error = weeks.error ?? cats.error ?? brands.error;

  return (
    <div className="flex flex-wrap items-center gap-200" role="group" aria-label="Filtri">
      <Field label="Nedēļa">
        <select className={selectCls} value={f.week} onChange={(e) => f.set({ week: e.target.value })} aria-label="Nedēļa">
          {!weekRows.length && <option value="">Ielādē…</option>}
          {weekRows.map((r) => {
            const v = String(r['Week[Week Start]']).slice(0, 10);
            return (
              <option key={v} value={v}>
                {weekLong(String(r['Week[Week Label]']))} · {v}
              </option>
            );
          })}
        </select>
      </Field>
      <Field label="Valsts">
        <select className={selectCls} value={f.country} onChange={(e) => f.set({ country: e.target.value as 'LV' | 'LT' })} aria-label="Valsts">
          <option value="LV">Latvija</option>
          <option value="LT">Lietuva</option>
        </select>
      </Field>
      <Field label="Kategorija">
        <select className={selectCls} value={f.category} onChange={(e) => f.set({ category: e.target.value })} aria-label="Kategorija">
          {!catRows.some((r) => r['Product[Category]'] === f.category) && <option value={f.category}>{f.category}</option>}
          {catRows.map((r) => (
            <option key={String(r['Product[Category]'])} value={String(r['Product[Category]'])}>
              {String(r['Product[Category]'])}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Mans zīmols" mine>
        <select className={cn(selectCls, 'text-mine-foreground')} value={f.myBrand} onChange={(e) => f.set({ myBrand: e.target.value, competitors: f.competitors.filter((c) => c !== e.target.value) })} aria-label="Mans zīmols">
          {!brandNames.includes(f.myBrand) && <option value={f.myBrand}>{f.myBrand}</option>}
          {brandNames.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Konkurenti">
        <select
          className={selectCls}
          value=""
          onChange={(e) => {
            const b = e.target.value;
            if (!b) return;
            const has = f.competitors.includes(b);
            f.set({ competitors: has ? f.competitors.filter((c) => c !== b) : [...f.competitors, b].slice(-4) });
          }}
          aria-label="Pievienot vai noņemt konkurentu"
        >
          <option value="">{f.competitors.join(', ') || 'Izvēlieties…'}</option>
          {brandNames
            .filter((b) => b !== f.myBrand)
            .map((b) => (
              <option key={b} value={b}>
                {f.competitors.includes(b) ? '✓ ' : ''}
                {b}
              </option>
            ))}
        </select>
      </Field>
      {error && (
        <span role="alert" className="text-200 text-destructive">
          Filtrus neizdevās ielādēt: {error.message}
        </span>
      )}
    </div>
  );
}
