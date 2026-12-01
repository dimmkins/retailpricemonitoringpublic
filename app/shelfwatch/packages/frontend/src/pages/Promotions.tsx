import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useFilters } from '@/app/filters';
import { groupedBarSpec, heatmapSpec, promoMixSpec, table } from '@/components/charts';
import { AiMark, Kpi, Panel, Region, SevChip, deltaText, fmtPct, weekShort } from '@/components/ui';
import { cn } from '@/lib/utils';
import { RETAILERS_BY_COUNTRY, RETAILER_LABEL, num, str, useShelf } from '@/queries/shelf';

import { useBrandRetailer } from './Price';

function PromoKpis({ weeksHigh, weeksTotal }: { weeksHigh: number; weeksTotal: number }) {
  const f = useFilters();
  const q = useShelf('kpiMine');
  const m = q.rows[0] ?? {};
  return (
    <Region loading={q.isLoading} error={q.error} h="h-[128px]">
      <section aria-label="Akciju rādītāji" className="grid grid-cols-2 gap-400 xl:grid-cols-4">
        <Kpi mine label={`Akciju īpatsvars · ${f.myBrand}`} value={fmtPct(num(m.Promo) ?? 0)} delta={deltaText(num(m.Promo) ?? 0, num(m.PromoPW) ?? 0, 'pp')} sub={`Kategorijā ${fmtPct(num(m.CatPromo))}`} />
        <Kpi label="Daļa no kategorijas akcijām" value={fmtPct(num(m.SoV) ?? 0)} delta={deltaText(num(m.SoV) ?? 0, num(m.SoVPW) ?? 0, 'pp')} sub={`jūsu SKU no ${num(m.CatPromoSKUs) ?? 0} akcijas SKU kategorijā`} />
        <Kpi label="Vid. atlaides dziļums" value={fmtPct(num(m.Disc))} delta={deltaText(num(m.Disc), num(m.DiscPW), 'pp')} sub={`Kategorijā ${fmtPct(num(m.CatDisc))}`} />
        <Kpi label="Nedēļas ar ≥50 % akcijā" value={`${weeksHigh} / ${weeksTotal}`} sub="jūsu zīmols · pēdējās 13 nedēļas" />
      </section>
    </Region>
  );
}

function Calendar({ retailer, onRetailer, onStats }: { retailer: string; onRetailer: (r: string) => void; onStats?: (h: number, t: number) => void }) {
  const f = useFilters();
  const theme = useCssTheme();
  const keys = RETAILERS_BY_COUNTRY[f.country];
  const q = useShelf('trend', { retailers: retailer === 'ALL' ? undefined : [retailer] });
  const order = [f.myBrand, ...f.competitors, 'Kategorija'];
  const data = useMemo(() => {
    const weeks = [...new Set(q.rows.map((r) => str(r['Week Start'])))].sort();
    const label = (w: string) => weekShort(str(q.rows.find((r) => str(r['Week Start']) === w)?.['Week Label']));
    const rows: (string | number | null)[][] = q.rows.map((r) => {
      const v = num(r.Promo) ?? 0;
      return [weeks.indexOf(str(r['Week Start'])), label(str(r['Week Start'])), str(r.Brand), v, `${Math.round(v * 100)}%`];
    });
    for (const w of weeks) {
      const v = num(q.rows.find((r) => str(r['Week Start']) === w)?.CatPromo) ?? 0;
      rows.push([weeks.indexOf(w), label(w), 'Kategorija', v, `${Math.round(v * 100)}%`]);
    }
    return table(
      [
        { name: 'idx', displayName: 'Indekss' },
        { name: 'week', displayName: 'Nedēļa' },
        { name: 'series', displayName: 'Zīmols' },
        { name: 'value', displayName: 'Akciju īpatsvars', format: '0%' },
        { name: 'label', displayName: 'Etiķete' },
      ],
      rows
    );
  }, [q.rows]);
  useEffect(() => {
    if (!onStats || !q.rows.length) return;
    const weeks = new Set(q.rows.map((r) => str(r['Week Start']))).size;
    const high = q.rows.filter((r) => str(r.Brand) === f.myBrand && (num(r.Promo) ?? 0) >= 0.5).length;
    onStats(high, weeks);
  }, [q.rows, f.myBrand, onStats]);
  return (
    <Panel
      title="Akciju kalendārs"
      subtitle={`% zīmola SKU akcijā pa nedēļām · ${f.category}`}
      actions={
        <div role="group" aria-label="Tīkls" className="flex flex-wrap gap-200">
          {['ALL', ...keys].map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={retailer === k}
              onClick={() => onRetailer(k)}
              className={cn('h-[36px] rounded-full border px-400 text-300 font-semibold focus-visible:outline-2 focus-visible:outline-ring', retailer === k ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card hover:bg-hover')}
            >
              {k === 'ALL' ? `Visi ${f.country}` : RETAILER_LABEL[k]}
            </button>
          ))}
        </div>
      }
    >
      <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[260px]">
        <VegaVisual spec={heatmapSpec(order)} data={data} theme={theme} style={{ height: 250 }} chromeless />
      </Region>
    </Panel>
  );
}

function PromoMix() {
  const f = useFilters();
  const theme = useCssTheme();
  const q = useShelf('promoMix');
  const data = useMemo(() => {
    const tot = new Map<string, number>();
    for (const r of q.rows) tot.set(str(r.Retailer), (tot.get(str(r.Retailer)) ?? 0) + (num(r.N) ?? 0));
    return table(
      [{ name: 'retailer', displayName: 'Tīkls' }, { name: 'type', displayName: 'Akcijas veids' }, { name: 'n', displayName: 'SKU akcijā', format: '#,0' }, { name: 'share', displayName: 'Daļa', format: '0%' }],
      q.rows.map((r) => [str(r.Retailer), str(r['Promo Type']), num(r.N), (num(r.N) ?? 0) / (tot.get(str(r.Retailer)) || 1)])
    );
  }, [q.rows]);
  return (
    <Region loading={q.isLoading} error={q.error} empty={!q.rows.length} h="h-[260px]">
      <VegaVisual
        spec={promoMixSpec(['Rimi LV', 'Barbora LV', 'Rimi LT', 'Barbora LT', 'IKI LT'])}
        data={data}
        theme={theme}
        header={{ title: 'Akciju veidi', subtitle: `${f.category} · visi tīkli · daļa no akcijas SKU` }}
        style={{ height: 240 }}
        containerClassName="rounded-2xl border border-border bg-card p-400"
      />
    </Region>
  );
}

function DiscountDepth() {
  const f = useFilters();
  const theme = useCssTheme();
  const br = useBrandRetailer();
  const brandKey = [f.myBrand, ...f.competitors].join('|');
  const brands = brandKey.split('|');
  const data = useMemo(
    () =>
      table(
        [{ name: 'brand', displayName: 'Zīmols' }, { name: 'retailer', displayName: 'Tīkls' }, { name: 'value', displayName: 'Vid. atlaide', format: '0%' }],
        br.rows.filter((r) => brandKey.split('|').includes(str(r.Brand)) && num(r.Disc) != null).map((r) => [str(r.Brand), str(r.Retailer), num(r.Disc)])
      ),
    [br.rows, brandKey]
  );
  return (
    <Region loading={br.isLoading} error={br.error} h="h-[260px]">
      <VegaVisual
        spec={groupedBarSpec(brands, 'Vid. atlaides dziļums', '.0%')}
        data={data}
        theme={theme}
        header={{ title: 'Vidējais atlaides dziļums', subtitle: 'Akcijas SKU ar akcijas cenu · zīmoli bez akcijām nav attēloti' }}
        style={{ height: 240 }}
        containerClassName="rounded-2xl border border-border bg-card p-400"
      />
    </Region>
  );
}

function Alerts() {
  const q = useShelf('insights');
  const rows = q.rows.filter((r) => str(r.Type) === 'Promotion').slice(0, 5);
  return (
    <Panel title="Konkurentu akciju brīdinājumi" subtitle="Noteikumi + AI · šonedēļ">
      <Region loading={q.isLoading} error={q.error} empty={!rows.length} h="h-[240px]">
        <ul className="flex flex-col gap-300">
          {rows.map((r) => (
            <li key={str(r.Id)} className="flex flex-col gap-100 rounded-xl bg-secondary p-300">
              <div className="flex items-center gap-200">
                <SevChip sev={str(r.Severity)} />
                <b className="text-200">{str(r.Brand)}{r.Retailer ? ` · ${RETAILER_LABEL[str(r.Retailer)] ?? str(r.Retailer)}` : ''}</b>
                <span className="ml-auto"><AiMark by={str(r.By)} /></span>
              </div>
              <span className="text-300 font-semibold">{str(r.Title)}</span>
              <span className="text-200 text-muted-foreground">{str(r.Text)}</span>
            </li>
          ))}
        </ul>
      </Region>
    </Panel>
  );
}

export function PromotionsPage() {
  const [retailer, setRetailer] = useState('ALL');
  const [stats, setStats] = useState<[number, number]>([0, 0]);
  const onStats = useCallback((h: number, t: number) => setStats((s) => (s[0] === h && s[1] === t ? s : [h, t])), []);
  return (
    <div className="flex flex-col gap-500">
      <PromoKpis weeksHigh={stats[0]} weeksTotal={stats[1]} />
      <Calendar retailer={retailer} onRetailer={setRetailer} onStats={retailer === 'ALL' ? onStats : undefined} />
      <div className="grid gap-500 xl:grid-cols-3">
        <PromoMix />
        <DiscountDepth />
        <Alerts />
      </div>
    </div>
  );
}
