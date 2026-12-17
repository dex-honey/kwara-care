import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Baby, Check, FileText, HeartPulse, PersonStanding, Smile, User, X } from 'lucide-react';
import { AgeGroup, InventoryItem, Sex, SymptomId, TriageInput, TriageRecord } from '../types';
import { AGE_GROUP_META, SYMPTOM_OPTIONS } from '../engine/triageEngine';
import { SEVERITY_STYLE, SEVERITY_TEXT } from './ui';
import { DispensePanel, TriageGuidance } from './patients';

interface TriageFlowProps {
  open: boolean;
  records: TriageRecord[];
  inventory: InventoryItem[];
  onDispense: (recordId: string, items: { itemId: string; quantity: number }[]) => void;
  onClose: () => void;
  onSubmit: (input: TriageInput) => TriageRecord;
  onOpenReferral: (r: TriageRecord) => void;
  onSpeak: (r: TriageRecord) => void;
}

const AGE_ICONS: Record<AgeGroup, typeof Baby> = {
  infant: Baby,
  child_1_5: Smile,
  youth_6_17: PersonStanding,
  adult: User,
  pregnant: HeartPulse,
};

const AGE_HINT: Record<AgeGroup, string> = {
  infant: 'Under 1 year',
  child_1_5: '1 to 5 years',
  youth_6_17: '6 to 17 years',
  adult: '18 and over',
  pregnant: 'Any age',
};

const AGE_TITLE: Record<AgeGroup, string> = {
  infant: 'Infant',
  child_1_5: 'Young child',
  youth_6_17: 'Child or teen',
  adult: 'Adult',
  pregnant: 'Pregnant woman',
};

const DANGER = SYMPTOM_OPTIONS.filter((s) => s.category === 'danger');
const OTHER = SYMPTOM_OPTIONS.filter((s) => s.category !== 'danger');

const STEPS = ['Patient', 'Danger signs', 'Symptoms', 'Vital signs'] as const;

export function TriageFlow({ open, records, inventory, onDispense, onClose, onSubmit, onOpenReferral, onSpeak }: TriageFlowProps) {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(null);
  const [sex, setSex] = useState<Sex>('Female');
  const [label, setLabel] = useState('');
  const [symptoms, setSymptoms] = useState<SymptomId[]>([]);
  const [tempC, setTempC] = useState('');
  const [sys, setSys] = useState('');
  const [dia, setDia] = useState('');
  const [pulse, setPulse] = useState('');
  const [spo2, setSpo2] = useState('');
  const [weight, setWeight] = useState('');
  const [muac, setMuac] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TriageRecord | null>(null);

  const reset = () => {
    setStep(0);
    setDir(1);
    setAgeGroup(null);
    setSex('Female');
    setLabel('');
    setSymptoms([]);
    setTempC('');
    setSys('');
    setDia('');
    setPulse('');
    setSpo2('');
    setWeight('');
    setMuac('');
    setNotes('');
    setError(null);
    setResult(null);
  };

  useEffect(() => {
    if (open) reset();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const go = (next: number) => {
    setDir(next > step ? 1 : -1);
    setError(null);
    setStep(next);
  };

  const toggle = (id: SymptomId) =>
    setSymptoms((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const num = (v: string, f: (s: string) => number) => {
    if (!v.trim()) return undefined;
    const n = f(v);
    return Number.isNaN(n) ? undefined : n;
  };

  const finish = () => {
    const vitals = {
      tempC: num(tempC, parseFloat),
      bpSystolic: num(sys, (s) => parseInt(s, 10)),
      bpDiastolic: num(dia, (s) => parseInt(s, 10)),
      pulse: num(pulse, (s) => parseInt(s, 10)),
      spo2: num(spo2, (s) => parseInt(s, 10)),
      weightKg: num(weight, parseFloat),
      muacCm: isChild ? num(muac, parseFloat) : undefined,
    };
    const anyVital = Object.values(vitals).some((v) => v !== undefined);
    if (!symptoms.length && !anyVital) {
      setError('Add at least one symptom or one vital sign so the patient can be classified.');
      return;
    }
    const created = onSubmit({ patientLabel: label, ageGroup: ageGroup ?? 'adult', sex, symptoms, vitals, notes });
    setDir(1);
    setResult(created);
  };

  const isChild = ageGroup === 'infant' || ageGroup === 'child_1_5';
  const canNext = step === 0 ? ageGroup !== null : true;
  const dangerCount = symptoms.filter((id) => DANGER.some((d) => d.id === id)).length;

  const tile = (on: boolean, danger = false) =>
    `relative flex min-h-[64px] w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-base transition active:scale-[0.98] ${
      on
        ? danger
          ? 'border-crit bg-crit-soft font-bold text-crit-ink'
          : 'border-brand bg-brand-soft font-bold text-brand'
        : 'border-rule bg-surface hover:border-rule-strong'
    }`;

  const check = (on: boolean, danger = false) => (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
        on ? (danger ? 'border-crit bg-crit text-white' : 'border-brand bg-brand text-white') : 'border-rule-strong'
      }`}
      aria-hidden="true"
    >
      {on && <Check className="h-4 w-4" strokeWidth={3} />}
    </span>
  );

  const input =
    'min-h-[56px] w-full rounded-2xl border-2 border-rule bg-surface px-4 text-xl font-bold text-ink placeholder:font-normal placeholder:text-faint transition focus:border-brand focus:outline-none';

  const variants = {
    enter: (d: number) => ({ x: d * 40, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d * -40, opacity: 0 }),
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex flex-col bg-bg"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label="New patient"
        >
          {result ? (
            <ResultView
              record={records.find((r) => r.id === result.id) ?? result}
              inventory={inventory}
              onDispense={onDispense}
              onDone={onClose}
              onAnother={reset}
              onReferral={() => onOpenReferral(result)}
              onSpeak={() => onSpeak(result)}
            />
          ) : (
            <>
              {/* Header with progress */}
              <header className="bg-surface shadow-[var(--shadow-card)]">
                <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => (step === 0 ? onClose() : go(step - 1))}
                    aria-label={step === 0 ? 'Cancel' : 'Back'}
                    className="rounded-full p-2 text-ink transition hover:bg-sunk"
                  >
                    {step === 0 ? <X className="h-6 w-6" /> : <ArrowLeft className="h-6 w-6" />}
                  </button>
                  <div className="flex-1">
                    <p className="text-xs font-bold text-muted">
                      Step {step + 1} of {STEPS.length}
                    </p>
                    <p className="text-base font-extrabold">{STEPS[step]}</p>
                  </div>
                </div>
                <div className="mx-auto flex max-w-2xl gap-1.5 px-4 pb-3">
                  {STEPS.map((s, i) => (
                    <div key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-rule">
                      <motion.div
                        className="h-full rounded-full bg-brand"
                        initial={false}
                        animate={{ width: i <= step ? '100%' : '0%' }}
                        transition={{ duration: 0.35 }}
                      />
                    </div>
                  ))}
                </div>
              </header>

              {/* Step content */}
              <div className="flex-1 overflow-y-auto">
                <div className="mx-auto max-w-2xl px-4 py-6">
                  <AnimatePresence mode="wait" custom={dir}>
                    <motion.div
                      key={step}
                      custom={dir}
                      variants={variants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                    >
                      {step === 0 && (
                        <div className="space-y-6">
                          <h2 className="text-2xl font-extrabold">Who is the patient?</h2>
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {(Object.keys(AGE_GROUP_META) as AgeGroup[]).map((g) => {
                              const Icon = AGE_ICONS[g];
                              const on = ageGroup === g;
                              return (
                                <button
                                  key={g}
                                  type="button"
                                  aria-pressed={on}
                                  onClick={() => {
                                    setAgeGroup(g);
                                    if (g === 'pregnant') setSex('Female');
                                  }}
                                  className={`flex flex-col items-start gap-3 rounded-2xl border-2 p-4 text-left transition active:scale-[0.97] ${
                                    on ? 'border-brand bg-brand-soft' : 'border-rule bg-surface hover:border-rule-strong'
                                  }`}
                                >
                                  <span
                                    className={`flex h-11 w-11 items-center justify-center rounded-xl transition ${
                                      on ? 'bg-brand text-white' : 'bg-sunk text-brand'
                                    }`}
                                  >
                                    <Icon className="h-6 w-6" aria-hidden="true" />
                                  </span>
                                  <span>
                                    <span className={`block text-base font-extrabold ${on ? 'text-brand' : ''}`}>{AGE_TITLE[g]}</span>
                                    <span className="text-sm text-muted">{AGE_HINT[g]}</span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <p className="mb-2 text-sm font-bold text-muted">Sex</p>
                              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface p-1.5 shadow-[var(--shadow-card)]">
                                {(['Female', 'Male'] as Sex[]).map((o) => (
                                  <button
                                    key={o}
                                    type="button"
                                    aria-pressed={sex === o}
                                    disabled={ageGroup === 'pregnant' && o === 'Male'}
                                    onClick={() => setSex(o)}
                                    className={`min-h-[44px] rounded-xl text-base font-bold transition disabled:cursor-not-allowed disabled:opacity-30 ${
                                      sex === o ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                                    }`}
                                  >
                                    {o}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <label className="block">
                              <span className="mb-2 block text-sm font-bold text-muted">Name or card number (optional)</span>
                              <input
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                                placeholder="e.g. Mrs A.B."
                                className="min-h-[56px] w-full rounded-2xl border-2 border-rule bg-surface px-4 text-base text-ink placeholder:text-faint focus:border-brand focus:outline-none"
                              />
                            </label>
                          </div>
                        </div>
                      )}

                      {step === 1 && (
                        <div className="space-y-5">
                          <div>
                            <h2 className="text-2xl font-extrabold">Any danger signs?</h2>
                            <p className="mt-1 text-base text-muted">Tap all you see. Any one of these needs urgent care.</p>
                          </div>
                          <div className="space-y-2.5">
                            {DANGER.filter((d) => d.id !== 'vaginal_bleeding_pregnancy' || ageGroup === 'pregnant').map((d) => {
                              const on = symptoms.includes(d.id);
                              return (
                                <button key={d.id} type="button" aria-pressed={on} onClick={() => toggle(d.id)} className={tile(on, true)}>
                                  {check(on, true)}
                                  {d.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {step === 2 && (
                        <div className="space-y-5">
                          <div>
                            <h2 className="text-2xl font-extrabold">Other symptoms</h2>
                            <p className="mt-1 text-base text-muted">Tap any that apply, or continue.</p>
                          </div>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {OTHER.map((d) => {
                              const on = symptoms.includes(d.id);
                              return (
                                <button key={d.id} type="button" aria-pressed={on} onClick={() => toggle(d.id)} className={tile(on)}>
                                  {check(on)}
                                  {d.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {step === 3 && (
                        <div className="space-y-5">
                          <div>
                            <h2 className="text-2xl font-extrabold">Vital signs</h2>
                            <p className="mt-1 text-base text-muted">Only fill in what you measured.</p>
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block">
                              <span className="mb-2 block text-sm font-bold text-muted">Temperature (°C)</span>
                              <input type="number" inputMode="decimal" step="0.1" value={tempC} onChange={(e) => setTempC(e.target.value)} placeholder="37.0" className={input} />
                            </label>
                            <label className="block">
                              <span className="mb-2 block text-sm font-bold text-muted">Pulse (beats per minute)</span>
                              <input type="number" inputMode="numeric" value={pulse} onChange={(e) => setPulse(e.target.value)} placeholder="80" className={input} />
                            </label>
                            <div className="sm:col-span-2">
                              <span className="mb-2 block text-sm font-bold text-muted" id="bp">
                                Blood pressure
                              </span>
                              <div className="flex items-center gap-3" role="group" aria-labelledby="bp">
                                <input type="number" inputMode="numeric" aria-label="Top number" value={sys} onChange={(e) => setSys(e.target.value)} placeholder="120" className={input} />
                                <span className="text-3xl text-faint" aria-hidden="true">/</span>
                                <input type="number" inputMode="numeric" aria-label="Bottom number" value={dia} onChange={(e) => setDia(e.target.value)} placeholder="80" className={input} />
                              </div>
                            </div>
                            <label className="block">
                              <span className="mb-2 block text-sm font-bold text-muted">Oxygen, SpO2 (%)</span>
                              <input type="number" inputMode="numeric" value={spo2} onChange={(e) => setSpo2(e.target.value)} placeholder="98" className={input} />
                            </label>
                            <label className="block">
                              <span className="mb-2 block text-sm font-bold text-muted">Weight (kg)</span>
                              <input type="number" inputMode="decimal" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={isChild ? '9.5' : '60'} className={input} />
                            </label>
                            {isChild && (
                              <label className="block sm:col-span-2">
                                <span className="mb-2 block text-sm font-bold text-muted">MUAC, arm circumference (cm)</span>
                                <input type="number" inputMode="decimal" step="0.1" value={muac} onChange={(e) => setMuac(e.target.value)} placeholder="13.0" className={input} />
                                <span className="mt-1.5 block text-xs text-muted">For children 6 to 59 months. Under 11.5 cm is severe malnutrition.</span>
                              </label>
                            )}
                            <label className="block sm:col-span-2">
                              <span className="mb-2 block text-sm font-bold text-muted">Notes (optional)</span>
                              <textarea
                                rows={2}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Weeks pregnant, days of fever, test result"
                                className="w-full rounded-2xl border-2 border-rule bg-surface px-4 py-3 text-base placeholder:text-faint focus:border-brand focus:outline-none"
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              {/* Footer action */}
              <footer className="bg-surface shadow-[var(--shadow-sheet)]">
                <div className="mx-auto max-w-2xl px-4 py-4">
                  <AnimatePresence>
                    {error && (
                      <motion.p
                        role="alert"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mb-3 rounded-xl bg-crit-soft px-4 py-2.5 text-sm font-bold text-crit-ink"
                      >
                        {error}
                      </motion.p>
                    )}
                  </AnimatePresence>
                  <button
                    type="button"
                    disabled={!canNext}
                    onClick={() => (step < STEPS.length - 1 ? go(step + 1) : finish())}
                    className="flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.98] disabled:bg-rule-strong disabled:shadow-none"
                  >
                    {step === 0 && (ageGroup ? 'Continue' : 'Choose who the patient is')}
                    {step === 1 && (dangerCount ? `Continue with ${dangerCount} danger sign${dangerCount > 1 ? 's' : ''}` : 'None of these, continue')}
                    {step === 2 && 'Continue'}
                    {step === 3 && 'See result'}
                  </button>
                </div>
              </footer>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ResultView({
  record,
  inventory,
  onDispense,
  onDone,
  onAnother,
  onReferral,
  onSpeak,
}: {
  record: TriageRecord;
  inventory: InventoryItem[];
  onDispense: (recordId: string, items: { itemId: string; quantity: number }[]) => void;
  onDone: () => void;
  onAnother: () => void;
  onReferral: () => void;
  onSpeak: () => void;
}) {
  const sev = record.result.severity;
  const s = SEVERITY_STYLE[sev];
  const Icon = s.icon;
  const headline =
    sev === 'CRITICAL' ? 'Emergency: refer now' : sev === 'MODERATE' ? 'Priority: see soon' : 'Routine care';

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <motion.div
        className={`${s.solid} relative shrink-0 overflow-hidden`}
        initial={{ clipPath: 'circle(0% at 50% 40%)' }}
        animate={{ clipPath: 'circle(150% at 50% 40%)' }}
        transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <div className="mx-auto max-w-2xl px-5 pb-10 pt-8 text-center">
          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.25, type: 'spring', damping: 12, stiffness: 200 }}
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/20 ring-8 ring-white/10"
          >
            <Icon className="h-10 w-10" aria-hidden="true" />
          </motion.div>
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mt-4 text-sm font-bold opacity-90">
            {SEVERITY_TEXT[sev]} · {record.patientLabel}
          </motion.p>
          <motion.h2 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="mt-1 text-4xl font-extrabold tracking-tight">
            {headline}
          </motion.h2>
          {record.result.referralRecommended && record.result.referralTarget && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55 }} className="mt-1 text-base opacity-90">
              to {record.result.referralTarget}
            </motion.p>
          )}
        </div>
      </motion.div>

      <motion.div
        className="relative mx-auto -mt-5 w-full max-w-2xl shrink-0 grow rounded-t-3xl bg-surface px-5 pb-6 pt-6"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.35 }}
      >
        <TriageGuidance record={record} onSpeak={onSpeak} />
        <div className="mt-5">
          <DispensePanel record={record} inventory={inventory} onDispense={onDispense} />
        </div>
        <div className="mt-6 space-y-2.5">
          {record.result.referralRecommended && (
            <button
              type="button"
              onClick={onReferral}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-lg font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.98]"
            >
              <FileText className="h-5 w-5" aria-hidden="true" />
              Write referral note
            </button>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onAnother}
              className="min-h-[52px] rounded-2xl bg-brand-soft text-base font-bold text-brand transition hover:bg-brand-mid active:scale-[0.98]"
            >
              Next patient
            </button>
            <button
              type="button"
              onClick={onDone}
              className="min-h-[52px] rounded-2xl bg-sunk text-base font-bold text-ink transition hover:bg-rule active:scale-[0.98]"
            >
              Done
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
