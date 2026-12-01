import { KpiCard, useCssTheme } from '@microsoft/fabric-visuals';
import { AlertTriangle, ArrowLeftRight, ListChecks, Percent, Sparkles, Tag, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/* ---------- formatēšana (lv-LV: decimālkomats, atstarpe pirms % un €) ---------- */
const nf = (d: number) => new Intl.NumberFormat('lv-LV', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtPct = (v: number | null | undefined, d = 1) => (v == null ? '—' : `${nf(d).format(v * 100)} %`);
export const fmtEur = (v: number | null | undefined) => (v == null ? '—' : `${nf(2).format(v)} €`);
export const fmtInt = (v: number | null | undefined) => (v == null ? '—' : nf(0).format(Math.round(v)));
export const fmtNum = (v: number | null | undefined, d = 1) => (v == null ? '—' : nf(d).format(v));
export const fmtSignedPct = (v: number | null | undefined, d = 1) => (v == null ? '—' : `${v > 0 ? '+' : ''}${nf(d).format(v * 100)} %`);

/** 'W48 2026' -> '48. ned.' */
export const weekShort = (label: string) => label.replace(/^W0?(\d+).*$/, '$1. ned.');
/** 'W48 2026' -> '2026. g. 48. nedēļa' */
export const weekLong = (label: string) => label.replace(/^W0?(\d+)\s+(\d{4})$/, '$2. g. $1. nedēļa');

/** Izmaiņa pret iepriekšējo nedēļu ar bultu; procentpunktos, ja `pp`. */
export function deltaText(now: number | null, prev: number | null, kind: 'pp' | 'int' | 'idx'): string | null {
  if (now == null || prev == null) return null;
  const d = kind === 'pp' ? (now - prev) * 100 : now - prev;
  if (Math.abs(d) < (kind === 'pp' ? 0.05 : 0.5)) return kind === 'pp' ? '± 0,0 pp' : '± 0';
  const arrow = d > 0 ? '▲' : '▼';
  return kind === 'pp' ? `${arrow} ${nf(1).format(Math.abs(d))} pp` : `${arrow} ${nf(kind === 'idx' ? 1 : 0).format(Math.abs(d))}`;
}

/* ---------- stāvokļi ---------- */
export function Loading({ h = 'h-[160px]' }: { h?: string }) {
  return <div className={cn('w-full animate-pulse rounded-xl bg-muted', h)} aria-busy="true" aria-label="Ielādē" />;
}
export function Empty({ text = 'Šai atlasei datu nav' }: { text?: string }) {
  return <p className="flex min-h-[80px] items-center justify-center text-300 text-muted-foreground">{text}</p>;
}
export function ErrorNote({ error }: { error: Error }) {
  return (
    <p role="alert" className="flex items-center gap-200 rounded-xl bg-sev-high-bg p-300 text-300 text-sev-high">
      <AlertTriangle className="icon-size-200 shrink-0" aria-hidden="true" />
      Datus neizdevās ielādēt: {error.message}
    </p>
  );
}

/** Asinhronā reģiona palīgs. */
export function Region({ loading, error, empty, h, children }: { loading: boolean; error?: Error; empty?: boolean; h?: string; children: ReactNode }) {
  if (error) return <ErrorNote error={error} />;
  if (loading) return <Loading h={h} />;
  if (empty) return <Empty />;
  return <>{children}</>;
}

/* ---------- paneļi ---------- */
export function Panel({ title, subtitle, children, className, actions }: { title: string; subtitle?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section aria-label={title} className={cn('flex min-w-0 flex-col gap-300 rounded-2xl border border-border bg-card p-500', className)}>
      <div className="flex flex-wrap items-baseline gap-x-300 gap-y-100">
        <h2 className="text-400 font-bold">{title}</h2>
        {subtitle && <span className="text-200 text-muted-foreground">{subtitle}</span>}
        {actions && <div className="ml-auto">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/* ---------- KPI ---------- */
export type Tone = 'good' | 'bad' | 'neutral';
export function Kpi({ label, value, delta, tone = 'neutral', sub, mine }: { label: string; value: string | number | null; delta?: string | null; tone?: Tone; sub?: string; mine?: boolean }) {
  const theme = useCssTheme();
  const color = tone === 'good' ? 'var(--color-good)' : tone === 'bad' ? 'var(--color-bad)' : 'var(--color-muted-foreground)';
  return (
    <KpiCard
      theme={theme}
      header={{ title: label }}
      callout={{
        metric: { value },
        metricSubtext: sub,
        ...(delta ? { change: { value: delta, color, subtext: 'pret iepriekšējo nedēļu' } } : {}),
      }}
      visualContainerCapabilities={{ allowCopyVisual: false }}
      containerClassName={cn('rounded-2xl border', mine ? 'border-mine-border bg-mine-tint' : 'border-border bg-card')}
    />
  );
}

/** Vai pieaugums ir labs klienta zīmolam? */
export function toneOf(now: number | null, prev: number | null, higherIsGood: boolean | null): Tone {
  if (now == null || prev == null || higherIsGood == null || Math.abs(now - prev) < 1e-9) return 'neutral';
  return (now > prev) === higherIsGood ? 'good' : 'bad';
}

/* ---------- secinājumi ---------- */
export const SEV_LABEL: Record<string, string> = { High: 'Augsta', Medium: 'Vidēja', Info: 'Info' };
export const TYPE_LABEL: Record<string, string> = { Promotion: 'Akcijas', Price: 'Cena', Assortment: 'Sortiments', Availability: 'Pieejamība', 'Cross-market': 'LV/LT' };
export const LEVEL_LABEL: Record<string, string> = { Category: 'Kategorija', Brand: 'Zīmols', Product: 'Produkts' };
export const SEV_CLASS: Record<string, string> = {
  High: 'bg-sev-high-bg text-sev-high',
  Medium: 'bg-sev-medium-bg text-sev-medium',
  Info: 'bg-sev-info-bg text-sev-info',
};
export const TYPE_ICON: Record<string, LucideIcon> = {
  Promotion: Percent,
  Price: Tag,
  Assortment: ListChecks,
  Availability: AlertTriangle,
  'Cross-market': ArrowLeftRight,
};
export function SevChip({ sev }: { sev: string }) {
  return <span className={cn('rounded-md px-200 py-100 text-100 font-bold uppercase tracking-wide', SEV_CLASS[sev] ?? SEV_CLASS.Info)}>{SEV_LABEL[sev] ?? sev}</span>;
}
export function AiMark({ by }: { by: string }) {
  return (
    <span className="inline-flex items-center gap-100 text-100 text-muted-foreground" title={by === 'ai' ? 'Formulējis Fabric AI' : 'Noteikumu teksts (AI rezerves variants)'}>
      <Sparkles className="icon-size-100" aria-hidden="true" />
      {by === 'ai' ? 'AI' : 'Noteikumi'}
    </span>
  );
}

/** Zīmola krāsa: mans zīmols oranžs, konkurenti zili, citi pelēki. */
export function brandColor(brand: string, mine: string, competitors: string[]): string {
  if (brand === mine) return '#e8590c';
  const pal = ['#1f4e79', '#5b8db8', '#9db4cc', '#3a6f9c'];
  const i = competitors.indexOf(brand);
  return i >= 0 ? pal[i % pal.length] : '#b7c1cc';
}
