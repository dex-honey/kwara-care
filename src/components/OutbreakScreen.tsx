import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Eye, Megaphone, Siren } from 'lucide-react';
import { Clinic, OutbreakNotice, TriageRecord } from '../types';
import {
  DAYS,
  KWARA_LGAS,
  OutbreakSignal,
  SignalLevel,
  SYNDROME_ORDER,
  SYNDROMES,
  detectOutbreaks,
  worstLevel,
} from '../engine/outbreak';
import { formatTimeClock } from '../utils/formatters';

const LEVEL: Record<SignalLevel, { text: string; pill: string; tile: string; bar: string; icon: typeof Siren }> = {
  alert: { text: 'Outbreak alert', pill: 'bg-crit text-white', tile: 'bg-crit-soft text-crit-ink ring-2 ring-crit', bar: 'bg-crit', icon: Siren },
  watch: { text: 'Watch', pill: 'bg-mod text-ink', tile: 'bg-mod-soft text-mod-ink ring-2 ring-mod', bar: 'bg-mod', icon: Eye },
  normal: { text: 'Usual level', pill: 'bg-ok-soft text-ok-ink', tile: 'bg-surface text-ink shadow-[var(--shadow-card)]', bar: 'bg-brand', icon: CheckCircle2 },
};

function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}

/** 14 daily bars: the usual days in grey, the last 3 days in the signal's colour, and a dashed usual-level line. */
function TrendBars({ signal, height = 72 }: { signal: OutbreakSignal; height?: number }) {
  const max = Math.max(...signal.daily, signal.expected / 3, 1);
  const usualPerDay = signal.expected / 3;
  return (
    <figure className="mt-3">
      <div className="relative flex items-end gap-[2px]" style={{ height }}>
        <div
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted/60"
          style={{ bottom: `${(usualPerDay / max) * 100}%` }}
          aria-hidden="true"
        >
          <span className="absolute -top-4 left-0 text-[10px] text-muted">usual</span>
        </div>
        {signal.daily.map((n, i) => {
          const recent = i >= DAYS - 3;
          const today = i === DAYS - 1;
          return (
            <div key={signal.dates[i]} className="group relative flex h-full flex-1 items-end" title={`${today ? 'Today' : shortDate(signal.dates[i]!)}: ${n} cases`}>
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(n ? 4 : 0, (n / max) * 100)}%` }}
                transition={{ duration: 0.5, delay: i * 0.02, ease: [0.2, 0.8, 0.2, 1] }}
                className={`w-full rounded-t-[4px] ${recent ? LEVEL[signal.level].bar : 'bg-rule-strong'} group-hover:opacity-80`}
              />
              <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white group-hover:block">
                {n}
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{shortDate(signal.dates[0]!)}</span>
        <span>Last 3 days in colour</span>
        <span>Today so far</span>
      </figcaption>
    </figure>
  );
}

export function OutbreakScreen({
  clinics,
  records,
  notices,
  onWarn,
}: {
  clinics: Clinic[];
  records: TriageRecord[];
  notices: OutbreakNotice[];
  onWarn: (s: OutbreakSignal) => void;
}) {
  const signals = useMemo(() => detectOutbreaks(clinics, records), [clinics, records]);
  const flagged = signals.filter((s) => s.level !== 'normal');
  const [selected, setSelected] = useState<string>(() => flagged[0]?.lga ?? clinics[0]?.lga ?? '');
  const reporting = new Set(clinics.map((c) => c.lga));
  const lgaSignals = signals.filter((s) => s.lga === selected);

  return (
    <div className="space-y-7">
      <div>
        <p className="text-base text-muted">Kwara State</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Outbreak watch</h1>
        <p className="mt-1 text-sm text-muted">
          Compares each LGA's last 3 days of cases with the 11 days before. A sharp rise can be the first sign of an outbreak.
        </p>
      </div>

      {/* Signals */}
      <section className="space-y-3">
        {flagged.length === 0 ? (
          <p className="flex items-center gap-2 rounded-2xl bg-ok-soft p-4 font-bold text-ok-ink">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            No unusual rise in any LGA.
          </p>
        ) : (
          flagged.map((s, i) => {
            const L = LEVEL[s.level];
            const S = SYNDROMES[s.syndrome];
            const sent = notices.find((n) => n.lga === s.lga && n.syndrome === s.syndrome);
            return (
              <motion.article
                key={`${s.lga}-${s.syndrome}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${L.pill}`}>
                    <L.icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {L.text}
                  </span>
                  <span className="text-sm text-muted">{s.clinics.length === 1 ? '1 clinic reporting' : `${s.clinics.length} clinics reporting`}</span>
                </div>
                <h2 className="mt-2 text-xl font-extrabold leading-tight">
                  {S.label} in {s.lga}
                </h2>
                <p className="text-sm text-muted">{S.disease[0]!.toUpperCase() + S.disease.slice(1)}</p>
                <p className="mt-2 text-base">
                  <strong className="text-2xl font-extrabold">{s.recent}</strong> cases in 3 days, about {s.expected} usual
                  <span className="ml-1 font-bold">({s.ratio.toFixed(1)}×)</span>
                </p>
                <TrendBars signal={s} />
                <p className="mt-3 rounded-xl bg-sunk p-3 text-sm leading-relaxed">{S.advice}</p>
                {sent ? (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-ok-ink">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Clinics in {s.lga} warned at {formatTimeClock(sent.sentAt)}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => onWarn(s)}
                    className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.98]"
                  >
                    <Megaphone className="h-4 w-4" aria-hidden="true" />
                    Warn clinics in {s.lga}
                  </button>
                )}
              </motion.article>
            );
          })
        )}
      </section>

      {/* Tile map */}
      <section>
        <h2 className="text-xl font-extrabold">All 16 LGAs</h2>
        <p className="mb-3 text-sm text-muted">Schematic map: tiles sit in roughly the right place, not on real borders. Tap one for details.</p>
        <div className="grid grid-cols-5 gap-1.5" role="list">
          {KWARA_LGAS.map((l) => {
            const level = worstLevel(signals, l.name);
            const has = reporting.has(l.name);
            const L = level ? LEVEL[level] : null;
            const isSel = selected === l.name;
            return (
              <button
                key={l.name}
                type="button"
                role="listitem"
                disabled={!has}
                onClick={() => setSelected(l.name)}
                aria-pressed={isSel}
                aria-label={`${l.name}: ${has && L ? L.text : 'no reporting clinic'}`}
                style={{ gridColumnStart: l.col + 1, gridRowStart: l.row + 1 }}
                className={`relative flex min-h-[64px] flex-col justify-between rounded-xl p-1.5 text-left transition active:scale-95 ${
                  has && L ? L.tile : 'border border-dashed border-rule-strong text-faint'
                } ${isSel ? 'outline outline-2 outline-offset-2 outline-ink' : ''}`}
              >
                <span className="text-[11px] font-bold leading-tight">{l.name}</span>
                {has && L ? <L.icon className="h-4 w-4" aria-hidden="true" /> : <span className="text-[10px]">No clinic</span>}
              </button>
            );
          })}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <li className="flex items-center gap-1"><Siren className="h-3.5 w-3.5 text-crit" aria-hidden="true" /> Outbreak alert</li>
          <li className="flex items-center gap-1"><Eye className="h-3.5 w-3.5 text-mod-ink" aria-hidden="true" /> Watch</li>
          <li className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Usual level</li>
          <li>Dashed: no reporting clinic yet</li>
        </ul>
      </section>

      {/* Selected LGA */}
      {lgaSignals.length > 0 && (
        <section className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]">
          <h2 className="text-xl font-extrabold">{selected}</h2>
          <p className="text-sm text-muted">{lgaSignals[0]!.clinics.map((c) => c.name).join(', ')}</p>
          <div className="mt-2 divide-y divide-rule">
            {SYNDROME_ORDER.map((syn) => {
              const s = lgaSignals.find((x) => x.syndrome === syn)!;
              const L = LEVEL[s.level];
              return (
                <div key={syn} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{SYNDROMES[syn].label}</span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${L.pill}`}>
                      <L.icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {L.text}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {s.recent} in last 3 days, about {s.expected} usual
                  </p>
                  <TrendBars signal={s} height={48} />
                </div>
              );
            })}
          </div>
          <details className="mt-2">
            <summary className="cursor-pointer text-sm font-bold text-brand">Show the numbers</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted">
                    <th scope="col" className="py-1 pr-2 font-bold">Day</th>
                    {SYNDROME_ORDER.map((syn) => (
                      <th key={syn} scope="col" className="px-1 py-1 text-right font-bold">{SYNDROMES[syn].label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {lgaSignals[0]!.dates.map((d, i) => (
                    <tr key={d}>
                      <th scope="row" className="py-1 pr-2 text-left font-normal">{i === DAYS - 1 ? 'Today' : shortDate(d)}</th>
                      {SYNDROME_ORDER.map((syn) => (
                        <td key={syn} className="px-1 py-1 text-right">{lgaSignals.find((x) => x.syndrome === syn)!.daily[i]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      <p className="text-xs text-muted">
        Today's counts come from live triage. Earlier days are demo history until clinics report to a shared server.
      </p>
    </div>
  );
}
