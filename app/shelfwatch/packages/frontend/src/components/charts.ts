import type { VisualizationSpec } from '@microsoft/fabric-visuals';
import type { DataTable } from '@microsoft/fabric-visuals-core';

/** Series colours mirror the --color-mine / --color-comp-* tokens (Vega cannot read CSS variables). */
export const CATEGORY_SERIES = 'Kategorijas vidējā';

export function seriesScale(mine: string, comps: string[], withCategory = true) {
  const domain = [mine, ...comps, ...(withCategory ? [CATEGORY_SERIES] : [])];
  const pal = ['#1f4e79', '#5b8db8', '#9db4cc', '#3a6f9c'];
  const range = [ '#e8590c', ...comps.map((_, i) => pal[i % pal.length]), ...(withCategory ? ['#7b8794'] : [])];
  return { domain, range };
}

export function table(columns: { name: string; displayName: string; format?: string }[], rows: (string | number | null)[][]): DataTable {
  return { columns, rows } as DataTable;
}

/** Multi-series line over weeks. Data columns: idx, week, series, value. */
export function weeklyLineSpec(mine: string, comps: string[], yTitle: string, yFormat: string, zeroBased = true): VisualizationSpec {
  const sc = seriesScale(mine, comps);
  return {
    mark: { type: 'line', point: true },
    encoding: {
      x: { field: 'week', type: 'ordinal', sort: { field: 'idx' }, title: null, axis: { labelAngle: 0 } },
      y: { field: 'value', type: 'quantitative', title: yTitle, axis: { format: yFormat }, scale: { zero: zeroBased } },
      color: { field: 'series', type: 'nominal', title: null, scale: { domain: sc.domain, range: sc.range }, legend: { orient: 'top' } },
      strokeDash: { condition: { test: `datum.series === '${CATEGORY_SERIES}'`, value: [5, 4] }, value: [1, 0] },
      strokeWidth: { condition: { test: `datum.series === ${JSON.stringify(mine)}`, value: 3.5 }, value: 2 },
      tooltip: [
        { field: 'week', type: 'ordinal', title: 'Nedēļa' },
        { field: 'series', type: 'nominal', title: 'Sērija' },
        { field: 'value', type: 'quantitative', title: yTitle, format: yFormat },
      ],
    },
  } as VisualizationSpec;
}

/** Brand × week heatmap. Data columns: idx, week, series, value (0..1), label. */
export function heatmapSpec(rowOrder: string[]): VisualizationSpec {
  return {
    layer: [
      {
        mark: { type: 'rect', cornerRadius: 4 },
        encoding: {
          x: { field: 'week', type: 'ordinal', sort: { field: 'idx' }, title: null, axis: { labelAngle: 0, orient: 'top' } },
          y: { field: 'series', type: 'nominal', sort: rowOrder, title: null },
          color: { field: 'value', type: 'quantitative', title: '% SKU akcijā', scale: { domain: [0, 1], range: ['#f1f5f9', '#1f4e79'] }, legend: { format: '0%' } },
          tooltip: [
            { field: 'series', type: 'nominal', title: 'Zīmols' },
            { field: 'week', type: 'ordinal', title: 'Nedēļa' },
            { field: 'value', type: 'quantitative', title: 'Akciju īpatsvars', format: '.0%' },
          ],
        },
      },
      {
        mark: { type: 'text', fontSize: 12, fontWeight: 600 },
        encoding: {
          x: { field: 'week', type: 'ordinal', sort: { field: 'idx' } },
          y: { field: 'series', type: 'nominal', sort: rowOrder },
          text: { field: 'label', type: 'nominal' },
          color: { condition: { test: 'datum.value > 0.5', value: '#ffffff' }, value: '#14202b' },
        },
      },
    ],
  } as VisualizationSpec;
}

/** Grouped horizontal bars: brand rows, retailer colour. Data columns: brand, retailer, value. */
export function groupedBarSpec(brands: string[], xTitle: string, xFormat: string, rule?: number): VisualizationSpec {
  const bars = {
    mark: { type: 'bar', cornerRadiusEnd: 3 },
    encoding: {
      y: { field: 'brand', type: 'nominal', sort: brands, title: null },
      yOffset: { field: 'retailer', type: 'nominal' },
      x: { field: 'value', type: 'quantitative', title: xTitle, axis: { format: xFormat } },
      color: { field: 'retailer', type: 'nominal', title: null, scale: { range: ['#12263a', '#8ea1b5', '#5b8db8'] }, legend: { orient: 'top' } },
      tooltip: [
        { field: 'brand', type: 'nominal', title: 'Zīmols' },
        { field: 'retailer', type: 'nominal', title: 'Tīkls' },
        { field: 'value', type: 'quantitative', title: xTitle, format: xFormat },
      ],
    },
  };
  if (rule == null) return bars as VisualizationSpec;
  return {
    layer: [
      bars,
      { mark: { type: 'rule', strokeDash: [5, 4], color: '#7b8794' }, encoding: { x: { datum: rule } } },
    ],
  } as VisualizationSpec;
}

/** Price ladder: one row per retailer, brands as dots at €/kg; category average tick. Columns: retailer, brand, value, kind ('Brand'|'Category'), isMine. */
export function ladderSpec(): VisualizationSpec {
  return {
    layer: [
      {
        transform: [{ filter: "datum.kind === 'Brand'" }],
        mark: { type: 'circle', opacity: 0.95, stroke: '#ffffff', strokeWidth: 1.5 },
        encoding: {
          y: { field: 'retailer', type: 'nominal', title: null },
          x: { field: 'value', type: 'quantitative', title: 'Vidējā regulārā cena par kg (€)', scale: { zero: false } },
          size: { condition: { test: 'datum.isMine', value: 420 }, value: 160 },
          color: { condition: { test: 'datum.isMine', value: '#e8590c' }, value: '#5b8db8' },
          tooltip: [
            { field: 'brand', type: 'nominal', title: 'Zīmols' },
            { field: 'retailer', type: 'nominal', title: 'Tīkls' },
            { field: 'value', type: 'quantitative', title: '€/kg', format: '.2f' },
            { field: 'listed', type: 'quantitative', title: 'SKU sarakstā' },
          ],
        },
      },
      {
        transform: [{ filter: "datum.kind === 'Brand' && datum.isMine" }],
        mark: { type: 'text', dy: -18, fontSize: 12, fontWeight: 700, color: '#a63e06' },
        encoding: {
          y: { field: 'retailer', type: 'nominal' },
          x: { field: 'value', type: 'quantitative', title: null },
          text: { field: 'brand', type: 'nominal' },
        },
      },
      {
        transform: [{ filter: "datum.kind === 'Brand' && datum.label && !datum.isMine" }],
        mark: { type: 'text', dy: 20, fontSize: 11, fontWeight: 600, color: '#4a5866' },
        encoding: {
          y: { field: 'retailer', type: 'nominal' },
          x: { field: 'value', type: 'quantitative', title: null },
          text: { field: 'brand', type: 'nominal' },
        },
      },
      {
        transform: [{ filter: "datum.kind === 'Category'" }],
        mark: { type: 'tick', thickness: 3, size: 46, color: '#14202b' },
        encoding: {
          y: { field: 'retailer', type: 'nominal' },
          x: { field: 'value', type: 'quantitative', title: null },
          tooltip: [{ field: 'value', type: 'quantitative', title: 'Kategorijas vidējā €/kg', format: '.2f' }],
        },
      },
    ],
  } as VisualizationSpec;
}

/** LV vs LT scatter with diagonal. Columns: lt, lv, brand, product, isMine. */
export function scatterSpec(max: number): VisualizationSpec {
  return {
    layer: [
      {
        data: { values: [{ v: 0 }, { v: max }] },
        mark: { type: 'line', strokeDash: [6, 4], color: '#7b8794' },
        encoding: { x: { field: 'v', type: 'quantitative' }, y: { field: 'v', type: 'quantitative' } },
      },
      {
        mark: { type: 'circle', stroke: '#ffffff', strokeWidth: 1 },
        encoding: {
          x: { field: 'lt', type: 'quantitative', title: 'Rimi LT cena (€)', scale: { domain: [0, max] } },
          y: { field: 'lv', type: 'quantitative', title: 'Rimi LV cena (€)', scale: { domain: [0, max] } },
          size: { condition: { test: 'datum.isMine', value: 140 }, value: 50 },
          color: { condition: { test: 'datum.isMine', value: '#e8590c' }, value: '#8eb3d6' },
          opacity: { condition: { test: 'datum.isMine', value: 1 }, value: 0.6 },
          order: { field: 'isMine', type: 'quantitative' },
          tooltip: [
            { field: 'product', type: 'nominal', title: 'Produkts' },
            { field: 'brand', type: 'nominal', title: 'Zīmols' },
            { field: 'lv', type: 'quantitative', title: 'LV €', format: '.2f' },
            { field: 'lt', type: 'quantitative', title: 'LT €', format: '.2f' },
          ],
        },
      },
    ],
  } as VisualizationSpec;
}

/** Price history: regular price lines per retailer + promo price dots. Columns: date, retailer, regular, promo. */
export function historySpec(): VisualizationSpec {
  return {
    encoding: {
      x: { field: 'date', type: 'temporal', title: null, axis: { format: '%m.%Y' } },
      color: { field: 'retailer', type: 'nominal', title: null, scale: { range: ['#12263a', '#5b8db8', '#e8590c', '#9db4cc', '#3a6f9c'] }, legend: { orient: 'top' } },
    },
    layer: [
      {
        mark: { type: 'line', interpolate: 'step-after', strokeWidth: 3 },
        encoding: {
          y: { field: 'regular', type: 'quantitative', title: 'Cena (€)', scale: { zero: false }, axis: { format: '.2f' } },
          tooltip: [
            { field: 'date', type: 'temporal', title: 'Nedēļa', format: '%d.%m.%Y' },
            { field: 'retailer', type: 'nominal', title: 'Tīkls' },
            { field: 'regular', type: 'quantitative', title: 'Regulārā €', format: '.2f' },
          ],
        },
      },
      {
        transform: [{ filter: 'isValid(datum.promo)' }],
        mark: { type: 'circle', size: 70, stroke: '#ffffff', strokeWidth: 1.5 },
        encoding: {
          y: { field: 'promo', type: 'quantitative' },
          tooltip: [
            { field: 'date', type: 'temporal', title: 'Nedēļa', format: '%d.%m.%Y' },
            { field: 'retailer', type: 'nominal', title: 'Tīkls' },
            { field: 'promo', type: 'quantitative', title: 'Akcijas €', format: '.2f' },
          ],
        },
      },
    ],
  } as VisualizationSpec;
}

/** 100% stacked promo type mix. Columns: retailer, type, n, share. */
export function promoMixSpec(retailers: string[]): VisualizationSpec {
  return {
    mark: { type: 'bar' },
    encoding: {
      y: { field: 'retailer', type: 'nominal', sort: retailers, title: null },
      x: { field: 'share', type: 'quantitative', stack: true, title: 'Daļa no akcijas SKU', axis: { format: '%' }, scale: { domain: [0, 1] } },
      color: { field: 'type', type: 'nominal', title: null, scale: { domain: ['Lojalitātes karte', 'Standarta atlaide', 'Vairāku preču akcija'], range: ['#1f4e79', '#8eb3d6', '#e8590c'] }, legend: { orient: 'top' } },
      tooltip: [
        { field: 'retailer', type: 'nominal', title: 'Tīkls' },
        { field: 'type', type: 'nominal', title: 'Akcijas veids' },
        { field: 'n', type: 'quantitative', title: 'SKU akcijā' },
        { field: 'share', type: 'quantitative', title: 'Daļa', format: '.0%' },
      ],
    },
  } as VisualizationSpec;
}

/** Diverging horizontal bars (LV vs LT gap by brand). Columns: brand, gap, isMine. */
export function divergingSpec(order: string[]): VisualizationSpec {
  return {
    layer: [
      {
        mark: { type: 'bar', cornerRadiusEnd: 3 },
        encoding: {
          y: { field: 'brand', type: 'nominal', sort: order, title: null },
          x: { field: 'gap', type: 'quantitative', title: 'Vidējā LV cenu starpība pret LT', axis: { format: '+.0%' } },
          color: { condition: { test: 'datum.isMine', value: '#e8590c' }, value: '#1f4e79' },
          tooltip: [
            { field: 'brand', type: 'nominal', title: 'Zīmols' },
            { field: 'gap', type: 'quantitative', title: 'Starpība', format: '+.1%' },
            { field: 'shared', type: 'quantitative', title: 'Kopīgi SKU' },
          ],
        },
      },
      { mark: { type: 'rule', color: '#7b8794' }, encoding: { x: { datum: 0 } } },
    ],
  } as VisualizationSpec;
}
