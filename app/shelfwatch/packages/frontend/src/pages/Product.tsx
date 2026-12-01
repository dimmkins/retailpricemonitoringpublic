import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import { ExternalLink, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useFilters } from '@/app/filters';
import { historySpec, table } from '@/components/charts';
import { AiMark, Kpi, Panel, Region, SevChip, TYPE_LABEL, fmtEur, fmtSignedPct } from '@/components/ui';
import { num, str, useShelf } from '@/queries/shelf';

function ProductPicker() {
  const f = useFilters();
  const q = useShelf('productList');
  useEffect(() => {
    if (f.productSk == null && q.rows.length) f.set({ productSk: Number(q.rows[0]['Product SK']) });
  }, [q.rows, f]);
  return (
    <label className="flex h-[44px] min-w-[320px] flex-col justify-center rounded-xl border border-mine-border bg-mine-tint px-300">
      <span className="text-100 font-semibold uppercase tracking-wider text-mine-foreground">Produkts ({f.myBrand}, {f.category})</span>
      <select
        className="bg-transparent text-300 font-semibold outline-none"
        value={f.productSk ?? ''}
        onChange={(e) => f.set({ productSk: Number(e.target.value) })}
        aria-label="Produkts"
      >
        {f.productSk != null && !q.rows.some((r) => Number(r['Product SK']) === f.productSk) && <option value={f.productSk}>Izvēlētais produkts</option>}
        {q.rows.map((r) => (
          <option key={str(r['Product SK'])} value={str(r['Product SK'])}>
            {str(r.Product)} · {str(r.Retailer)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ProductPage() {
  const f = useFilters();
  const theme = useCssTheme();
  const info = useShelf('productInfo');
  const now = useShelf('productNow');
  const hist = useShelf('productHistory');
  const ins = useShelf('insights', { insightCategory: 'all' });
  const [badImg, setBadImg] = useState<string | null>(null);
  const p = info.rows[0] ?? {};

  const sks = new Set(now.rows.map((r) => Number(r['Product SK'])));
  const productInsights = ins.rows.filter((r) => r.ProductSK != null && (sks.has(Number(r.ProductSK)) || Number(r.ProductSK) === f.productSk));
  const prices = now.rows.map((r) => num(r.Reg)).filter((v): v is number => v != null);
  const spread = prices.length > 1 ? Math.max(...prices) / Math.min(...prices) - 1 : null;

  const data = useMemo(
    () =>
      table(
        [{ name: 'date', displayName: 'Nedēļa' }, { name: 'retailer', displayName: 'Tīkls' }, { name: 'regular', displayName: 'Regulārā €', format: '#,0.00' }, { name: 'promo', displayName: 'Akcijas €', format: '#,0.00' }],
        hist.rows.map((r) => [str(r['Week Start']).slice(0, 10), str(r.Retailer), num(r.Reg), num(r.Promo)])
      ),
    [hist.rows]
  );

  return (
    <div className="flex flex-col gap-500">
      <div className="flex flex-wrap items-center gap-300">
        <ProductPicker />
        <span className="text-200 text-muted-foreground">Jebkuru produktu var atvērt arī no citām lapām.</span>
      </div>
      <div className="grid gap-500 xl:grid-cols-5">
        <Panel title="Produkts" className="xl:col-span-3">
          <Region loading={info.isLoading} error={info.error} empty={!info.rows.length} h="h-[140px]">
            <div className="flex flex-wrap items-center gap-500">
              {str(p.Image) && str(p.Image) !== badImg ? (
                <img src={str(p.Image)} alt="" onError={() => setBadImg(str(p.Image))} className="size-[112px] rounded-xl bg-white object-contain" />
              ) : (
                <div className="flex size-[112px] items-center justify-center rounded-xl bg-muted text-200 text-muted-foreground">Nav attēla</div>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-200">
                <div className="flex flex-wrap items-center gap-200">
                  {str(p.Brand) === f.myBrand && <span className="rounded-md border border-mine-border bg-mine-tint px-200 py-100 text-100 font-bold text-mine-foreground">MANS ZĪMOLS · {str(p.Brand)}</span>}
                  <span className="text-200 text-muted-foreground">{str(p.Category)} · {str(p.Native)}</span>
                </div>
                <h2 className="text-600 font-bold leading-600">{str(p.Name)}</h2>
                <div className="flex flex-wrap gap-x-500 gap-y-100 text-300 text-muted-foreground">
                  <span>Zīmols <b className="text-foreground">{str(p.Brand)}</b></span>
                  {str(p.Manufacturer) && <span>Ražotājs <b className="text-foreground">{str(p.Manufacturer)}</b></span>}
                  {str(p.Origin) && <span>Izcelsme <b className="text-foreground">{str(p.Origin)}</b></span>}
                  {str(p.Weight) && <span>Izmērs <b className="text-foreground">{str(p.Weight)}</b></span>}
                  <span>ID <b className="text-foreground">{str(p.ID)}</b></span>
                  {str(p.Url) && (
                    <a href={str(p.Url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-100 text-primary hover:underline">
                      e-veikala lapa <ExternalLink className="icon-size-100" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </Region>
        </Panel>
        <Panel title="AI secinājums" subtitle="Par šo produktu" className="xl:col-span-2" actions={<Sparkles className="icon-size-200 text-mine" aria-hidden="true" />}>
          <Region loading={ins.isLoading} error={ins.error} h="h-[120px]">
            {productInsights.length ? (
              <ul className="flex flex-col gap-300">
                {productInsights.slice(0, 2).map((r) => (
                  <li key={str(r.Id)} className="flex flex-col gap-100">
                    <div className="flex items-center gap-200"><SevChip sev={str(r.Severity)} /><span className="text-100 font-semibold uppercase text-muted-foreground">{TYPE_LABEL[str(r.Type)] ?? str(r.Type)}</span><span className="ml-auto"><AiMark by={str(r.By)} /></span></div>
                    <b className="text-300">{str(r.Title)}</b>
                    <span className="text-300">{str(r.Text)}</span>
                    {str(r.Action) && <span className="text-200 text-muted-foreground"><b>Ieteicamā rīcība:</b> {str(r.Action)}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-300 text-muted-foreground">Šonedēļ šim produktam būtisku izmaiņu nav.</p>
            )}
          </Region>
        </Panel>
      </div>
      <Region loading={now.isLoading} error={now.error} empty={!now.rows.length} h="h-[128px]">
        <section aria-label="Produkta rādītāji" className="grid grid-cols-2 gap-400 xl:grid-cols-4">
          {now.rows.map((r) => (
            <Kpi
              key={str(r.Retailer)}
              mine={Number(r['Product SK']) === f.productSk}
              label={`${str(r.Retailer)} · plaukta cena`}
              value={fmtEur(num(r.Reg))}
              sub={`${num(r.Promo) != null ? `akcija ${fmtEur(num(r.Promo))}` : 'nav akcijas'} · ${fmtEur(num(r.Ppkg))}/kg · 30 d. zemākā ${fmtEur(num(r.Low30))} · akcijā ${num(r.PW12) ?? 0}/12 ned.${num(r.OOS) ? ' · NAV PIEEJAMS' : ''}`}
            />
          ))}
          {spread != null && <Kpi label="Starpība starp tīkliem" value={fmtSignedPct(spread, 0)} sub="augstākā pret zemāko regulāro cenu" />}
        </section>
      </Region>
      <Region loading={hist.isLoading} error={hist.error} empty={!hist.rows.length} h="h-[360px]">
        <VegaVisual
          spec={historySpec()}
          data={data}
          theme={theme}
          header={{ title: 'Cenu vēsture', subtitle: 'Pēdējās 54 nedēļas · līnija = regulārā cena · punkti = akcijas cena · tā pati prece dažādos tīklos' }}
          style={{ height: 340 }}
          containerClassName="rounded-2xl border border-border bg-card p-400"
        />
      </Region>
    </div>
  );
}
