import { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, FileText, Mic, Minus, Pill, Plus, Volume2 } from 'lucide-react';
import { InventoryItem, TriageRecord, TriageStatus } from '../types';
import { itemKey, suggestedItemKeys } from '../engine/stock';
import { AGE_GROUP_META, SYMPTOM_LABEL_MAP } from '../engine/triageEngine';
import { formatRelativeTime } from '../utils/formatters';
import { SEVERITY_STYLE, SeverityPill, Sheet } from './ui';

export const isDone = (r: TriageRecord) => r.status === 'Treated' || r.status === 'Referred';

const SEV_RANK = { CRITICAL: 0, MODERATE: 1, ROUTINE: 2 } as const;

export function sortByUrgency(records: TriageRecord[]) {
  return [...records].sort((a, b) => {
    const d = Number(isDone(a)) - Number(isDone(b));
    if (d) return d;
    const s = SEV_RANK[a.result.severity] - SEV_RANK[b.result.severity];
    if (s) return s;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

const STATUS_TEXT: Record<TriageStatus, string> = {
  Waiting: 'Waiting',
  Stabilized: 'Stabilised',
  Referred: 'Referred',
  Treated: 'Treated',
};

export function PatientCard({ record, onOpen, index = 0 }: { record: TriageRecord; onOpen: () => void; index?: number }) {
  const s = SEVERITY_STYLE[record.result.severity];
  const done = isDone(record);
  const symptoms = record.symptoms.map((x) => SYMPTOM_LABEL_MAP[x]).join(', ') || 'Assessed on vital signs';

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 6) * 0.04, duration: 0.25 }}
      whileTap={{ scale: 0.985 }}
      className={`group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl bg-surface py-4 pl-5 pr-3 text-left shadow-[var(--shadow-card)] transition-shadow hover:shadow-[0_8px_24px_-8px_rgb(20_35_29/0.18)] ${
        done ? 'opacity-70' : ''
      }`}
    >
      <span className={`absolute inset-y-0 left-0 w-1.5 ${s.bar}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <SeverityPill severity={record.result.severity} />
          <span className="text-xs text-muted">{formatRelativeTime(record.createdAt)}</span>
          {record.loggedVia === 'voice' && <Mic className="h-3.5 w-3.5 text-faint" aria-label="Logged by voice" />}
        </span>
        <span className="mt-1.5 block truncate text-base font-bold text-ink">{record.patientLabel}</span>
        <span className="block truncate text-sm text-muted">
          {AGE_GROUP_META[record.ageGroup].shortLabel} · {symptoms}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-bold ${
            record.status === 'Waiting' ? 'bg-ink text-white' : 'bg-sunk text-muted'
          }`}
        >
          {STATUS_TEXT[record.status]}
        </span>
        <ChevronRight className="h-5 w-5 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </motion.button>
  );
}

export function PatientSheet({
  record,
  onClose,
  onUpdateStatus,
  onOpenReferral,
  onSpeak,
  inventory,
  onDispense,
}: {
  record: TriageRecord | null;
  inventory: InventoryItem[];
  onDispense: (recordId: string, items: { itemId: string; quantity: number }[]) => void;
  onClose: () => void;
  onUpdateStatus: (id: string, status: TriageStatus) => void;
  onOpenReferral: (r: TriageRecord) => void;
  onSpeak: (r: TriageRecord) => void;
}) {
  return (
    <Sheet
      open={!!record}
      onClose={onClose}
      wide
      title={
        record && (
          <div>
            <SeverityPill severity={record.result.severity} size="md" />
            <h2 className="mt-2 text-2xl font-extrabold leading-tight">{record.patientLabel}</h2>
            <p className="text-sm text-muted">
              {AGE_GROUP_META[record.ageGroup].label}, {record.sex.toLowerCase()} · {formatRelativeTime(record.createdAt)}
            </p>
          </div>
        )
      }
      footer={
        record && (
          <div className="space-y-3">
            <div>
              <p className="mb-1.5 text-xs font-bold text-muted">Update status</p>
              <div className="grid grid-cols-3 gap-2">
                {(['Stabilized', 'Treated', 'Referred'] as TriageStatus[]).map((st) => {
                  const on = record.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onUpdateStatus(record.id, st)}
                      className={`min-h-[44px] rounded-xl text-sm font-bold transition active:scale-[0.97] ${
                        on ? 'bg-ink text-white' : 'bg-sunk text-ink hover:bg-rule'
                      }`}
                    >
                      {STATUS_TEXT[st]}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenReferral(record)}
              className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl text-base font-bold transition active:scale-[0.98] ${
                record.result.referralRecommended
                  ? 'bg-brand text-white shadow-[var(--shadow-float)] hover:bg-brand-hover'
                  : 'bg-brand-soft text-brand hover:bg-brand-mid'
              }`}
            >
              <FileText className="h-5 w-5" aria-hidden="true" />
              Write referral note
            </button>
          </div>
        )
      }
    >
      {record && (
        <div className="space-y-5">
          <TriageGuidance record={record} onSpeak={() => onSpeak(record)} />
          <DispensePanel record={record} inventory={inventory} onDispense={onDispense} />
        </div>
      )}
    </Sheet>
  );
}

/** The "why" and "what to do" for a triaged patient. Shared by the sheet and the triage result. */
export function TriageGuidance({ record, onSpeak }: { record: TriageRecord; onSpeak: () => void }) {
  const s = SEVERITY_STYLE[record.result.severity];
  const vitals = [
    record.vitals.tempC !== undefined && `${record.vitals.tempC} °C`,
    record.vitals.bpSystolic !== undefined && `BP ${record.vitals.bpSystolic}/${record.vitals.bpDiastolic ?? '–'}`,
    record.vitals.pulse !== undefined && `Pulse ${record.vitals.pulse}`,
    record.vitals.spo2 !== undefined && `SpO2 ${record.vitals.spo2}%`,
    record.vitals.weightKg !== undefined && `${record.vitals.weightKg} kg`,
    record.vitals.muacCm !== undefined && `MUAC ${record.vitals.muacCm} cm`,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl p-4 ${s.soft}`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-base font-extrabold">{record.result.title}</p>
          <button
            type="button"
            onClick={onSpeak}
            className="-mr-1 -mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-xs font-bold transition hover:bg-white"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            Read aloud
          </button>
        </div>
        <ul className="mt-2 space-y-1.5 text-sm">
          {record.result.reasons.map((r, i) => (
            <li key={i} className="flex gap-2">
              <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${s.bar}`} aria-hidden="true" />
              {r}
            </li>
          ))}
        </ul>
      </div>

      {record.result.stabilizationSteps.length > 0 && (
        <div>
          <h3 className="text-base font-extrabold">What to do now</h3>
          <ol className="mt-2 space-y-2">
            {record.result.stabilizationSteps.map((step, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.08 + i * 0.05 }}
                className="flex gap-3 text-sm leading-relaxed"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-extrabold text-brand">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </motion.li>
            ))}
          </ol>
        </div>
      )}

      <div className="grid gap-3 rounded-2xl bg-sunk p-4 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs font-bold text-muted">Symptoms</p>
          <p className="mt-0.5">{record.symptoms.map((x) => SYMPTOM_LABEL_MAP[x]).join(', ') || 'None recorded'}</p>
        </div>
        <div>
          <p className="text-xs font-bold text-muted">Vital signs</p>
          <p className="mt-0.5">{vitals.length ? vitals.join(', ') : 'Not taken'}</p>
        </div>
        {record.notes && (
          <div className="sm:col-span-2">
            <p className="text-xs font-bold text-muted">Notes</p>
            <p className="mt-0.5">{record.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── Medicines given during a visit (PRD 5.3: auto-deduction) ───────── */

export function DispensePanel({
  record,
  inventory,
  onDispense,
}: {
  record: TriageRecord;
  inventory: InventoryItem[];
  onDispense: (recordId: string, items: { itemId: string; quantity: number }[]) => void;
}) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [showAll, setShowAll] = useState(false);
  const suggestedKeys = suggestedItemKeys(record);
  const suggested = inventory.filter((i) => suggestedKeys.includes(itemKey(i)));
  const others = inventory.filter((i) => !suggestedKeys.includes(itemKey(i)));
  const chosen = Object.entries(qty).filter(([, q]) => q > 0);

  const row = (item: InventoryItem) => {
    const q = qty[item.id] ?? 0;
    const set = (n: number) => setQty((p) => ({ ...p, [item.id]: Math.max(0, Math.min(item.currentStock, n)) }));
    return (
      <li key={item.id} className="flex items-center gap-3 py-2.5">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{shortStockName(item.name)}</span>
          <span className={`text-xs ${item.currentStock === 0 ? 'font-bold text-crit' : 'text-muted'}`}>
            {item.currentStock === 0 ? 'Out of stock' : `${item.currentStock} ${item.unit} on hand`}
          </span>
        </span>
        <span className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`One less ${item.name}`}
            disabled={q === 0}
            onClick={() => set(q - 1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-sunk transition hover:bg-rule disabled:opacity-30"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-8 text-center text-base font-extrabold" aria-live="polite">
            {q}
          </span>
          <button
            type="button"
            aria-label={`One more ${item.name}`}
            disabled={q >= item.currentStock}
            onClick={() => set(q + 1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-sunk transition hover:bg-rule disabled:opacity-30"
          >
            <Plus className="h-4 w-4" />
          </button>
        </span>
      </li>
    );
  };

  return (
    <div className="rounded-2xl border-2 border-rule p-4">
      <div className="flex items-center gap-2">
        <Pill className="h-5 w-5 text-brand" aria-hidden="true" />
        <h3 className="text-base font-extrabold">Medicines given</h3>
      </div>

      {record.dispensed && record.dispensed.length > 0 && (
        <ul className="mt-2 space-y-1">
          {record.dispensed.map((d, i) => (
            <li key={i} className="flex items-center justify-between rounded-xl bg-ok-soft px-3 py-2 text-sm text-ok-ink">
              <span className="font-bold">{shortStockName(d.name)}</span>
              <span>
                {d.quantity} {d.quantity === 1 ? d.unit.replace(/s$/, '') : d.unit}
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-xs font-bold text-muted">{suggested.length ? 'Suggested for these symptoms' : 'Choose what you gave'}</p>
      <ul className="divide-y divide-rule">{(suggested.length ? suggested : others).map(row)}</ul>

      {suggested.length > 0 && others.length > 0 && (
        <>
          <button type="button" onClick={() => setShowAll((s) => !s)} className="mt-1 text-sm font-bold text-brand hover:underline">
            {showAll ? 'Hide other medicines' : 'Other medicines'}
          </button>
          {showAll && <ul className="divide-y divide-rule">{others.map(row)}</ul>}
        </>
      )}

      <button
        type="button"
        disabled={chosen.length === 0}
        onClick={() => {
          onDispense(
            record.id,
            chosen.map(([itemId, quantity]) => ({ itemId, quantity }))
          );
          setQty({});
        }}
        className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-brand text-sm font-bold text-white transition hover:bg-brand-hover active:scale-[0.98] disabled:bg-rule-strong"
      >
        {chosen.length === 0 ? 'Choose medicines above' : `Record ${chosen.reduce((n, [, q]) => n + q, 0)} given`}
      </button>
    </div>
  );
}

function shortStockName(name: string) {
  return name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+\d.*$/, '').trim();
}
