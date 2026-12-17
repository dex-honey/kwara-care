import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileText,
  Mic,
  PlusCircle,
  Volume2,
} from 'lucide-react';
import {
  AgeGroup,
  Clinic,
  Sex,
  Severity,
  SymptomId,
  TriageInput,
  TriageRecord,
  TriageStatus,
} from '../types';
import {
  AGE_GROUP_META,
  SYMPTOM_LABEL_MAP,
  SYMPTOM_OPTIONS,
} from '../engine/triageEngine';
import { formatRelativeTime, severityBadgeClasses } from '../utils/formatters';

interface TriageModuleProps {
  clinic: Clinic;
  records: TriageRecord[];
  highlightedRecordId: string | null;
  onSubmitTriage: (input: TriageInput) => TriageRecord;
  onUpdateStatus: (recordId: string, status: TriageStatus) => void;
  onOpenReferral: (record: TriageRecord) => void;
  onSpeakText: (text: string, severity?: 'info' | 'warning' | 'critical' | 'success') => void;
}

const SEVERITY_ORDER: Record<Severity, number> = {
  CRITICAL: 0,
  MODERATE: 1,
  ROUTINE: 2,
};

const STATUS_ORDER: Record<TriageStatus, number> = {
  Waiting: 0,
  Stabilized: 1,
  Referred: 2,
  Treated: 3,
};

export function TriageModule({
  clinic,
  records,
  highlightedRecordId,
  onSubmitTriage,
  onUpdateStatus,
  onOpenReferral,
  onSpeakText,
}: TriageModuleProps) {
  const [patientLabel, setPatientLabel] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('pregnant');
  const [sex, setSex] = useState<Sex>('Female');
  const [selectedSymptoms, setSelectedSymptoms] = useState<SymptomId[]>([]);
  const [tempC, setTempC] = useState('');
  const [bpSystolic, setBpSystolic] = useState('');
  const [bpDiastolic, setBpDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(highlightedRecordId);

  useEffect(() => {
    if (highlightedRecordId) {
      setActiveRecordId(highlightedRecordId);
    }
  }, [highlightedRecordId]);

  const displayedRecord = useMemo(() => {
    if (activeRecordId) {
      const found = records.find((r) => r.id === activeRecordId);
      if (found) return found;
    }
    return records[0] ?? null;
  }, [activeRecordId, records]);

  const sortedQueue = useMemo(() => {
    return [...records].sort((a, b) => {
      // Keep active unresolved cases above Treated/Referred, then sort by Severity
      const aDone = a.status === 'Treated' || a.status === 'Referred' ? 1 : 0;
      const bDone = b.status === 'Treated' || b.status === 'Referred' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const sevDiff = SEVERITY_ORDER[a.result.severity] - SEVERITY_ORDER[b.result.severity];
      if (sevDiff !== 0) return sevDiff;
      const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [records]);

  const handleAgeGroupChange = (group: AgeGroup) => {
    setAgeGroup(group);
    if (group === 'pregnant') setSex('Female');
  };

  const toggleSymptom = (id: SymptomId) => {
    setFormError(null);
    setSelectedSymptoms((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTemp = tempC.trim() ? parseFloat(tempC) : undefined;
    const parsedSys = bpSystolic.trim() ? parseInt(bpSystolic, 10) : undefined;
    const parsedDia = bpDiastolic.trim() ? parseInt(bpDiastolic, 10) : undefined;
    const parsedPulse = pulse.trim() ? parseInt(pulse, 10) : undefined;

    if (
      selectedSymptoms.length === 0 &&
      parsedTemp === undefined &&
      parsedSys === undefined &&
      parsedPulse === undefined
    ) {
      setFormError('Select at least one symptom or enter patient vitals to classify triage risk.');
      return;
    }

    const created = onSubmitTriage({
      patientLabel,
      ageGroup,
      sex,
      symptoms: selectedSymptoms,
      vitals: {
        tempC: parsedTemp && !Number.isNaN(parsedTemp) ? parsedTemp : undefined,
        bpSystolic: parsedSys && !Number.isNaN(parsedSys) ? parsedSys : undefined,
        bpDiastolic: parsedDia && !Number.isNaN(parsedDia) ? parsedDia : undefined,
        pulse: parsedPulse && !Number.isNaN(parsedPulse) ? parsedPulse : undefined,
      },
      notes,
    });

    setActiveRecordId(created.id);
    setPatientLabel('');
    setSelectedSymptoms([]);
    setTempC('');
    setBpSystolic('');
    setBpDiastolic('');
    setPulse('');
    setNotes('');
    setFormError(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* LEFT: Fast Triage Intake Form */}
      <section className="lg:col-span-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                Rapid Patient Triage Intake
              </h2>
              <p className="text-xs text-slate-500">
                {clinic.name} ({clinic.lga} LGA) &bull; Tap below or speak a triage command hands-free
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200">
              <Mic className="h-3 w-3" />
              Voice-Enabled
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {/* Patient Label & Sex */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="patient-label"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-600"
                >
                  Patient Initials / Folder No. (Optional)
                </label>
                <input
                  id="patient-label"
                  type="text"
                  value={patientLabel}
                  onChange={(e) => setPatientLabel(e.target.value)}
                  placeholder="e.g. Mrs. A.B. or Card #204"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
              <div>
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Sex
                </span>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {(['Female', 'Male'] as Sex[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      disabled={ageGroup === 'pregnant' && option === 'Male'}
                      onClick={() => setSex(option)}
                      className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                        sex === option
                          ? 'border-teal-600 bg-teal-700 text-white shadow-xs'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Age Group */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                Patient Age / Risk Group
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(Object.keys(AGE_GROUP_META) as AgeGroup[]).map((group) => {
                  const active = ageGroup === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() => handleAgeGroupChange(group)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                        active
                          ? 'border-teal-600 bg-teal-50 text-teal-900 ring-2 ring-teal-500/20'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      {AGE_GROUP_META[group].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Symptoms Quick-Select */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Presenting Symptoms (Tap All That Apply)
                </span>
                {selectedSymptoms.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSymptoms([])}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Clear ({selectedSymptoms.length})
                  </button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SYMPTOM_OPTIONS.map((symptom) => {
                  const checked = selectedSymptoms.includes(symptom.id);
                  return (
                    <button
                      key={symptom.id}
                      type="button"
                      onClick={() => toggleSymptom(symptom.id)}
                      aria-pressed={checked}
                      className={`flex min-h-[46px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        checked
                          ? symptom.redFlag
                            ? 'border-red-500 bg-red-50 text-red-900 ring-2 ring-red-500/20'
                            : 'border-teal-600 bg-teal-50 text-teal-900 ring-2 ring-teal-500/20'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="leading-snug">{symptom.label}</span>
                      {symptom.redFlag && (
                        <span className="shrink-0 rounded-md bg-red-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-red-700">
                          Red Flag
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Basic Vitals */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                Optional Vitals
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div>
                  <label htmlFor="vital-temp" className="text-[11px] font-semibold text-slate-500">
                    Temp (°C)
                  </label>
                  <input
                    id="vital-temp"
                    type="number"
                    step="0.1"
                    min="34"
                    max="43"
                    value={tempC}
                    onChange={(e) => setTempC(e.target.value)}
                    placeholder="38.5"
                    className="mt-0.5 min-h-[42px] w-full rounded-xl border border-slate-300 px-2.5 text-sm font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="vital-sys" className="text-[11px] font-semibold text-slate-500">
                    BP Systolic
                  </label>
                  <input
                    id="vital-sys"
                    type="number"
                    min="50"
                    max="260"
                    value={bpSystolic}
                    onChange={(e) => setBpSystolic(e.target.value)}
                    placeholder="120"
                    className="mt-0.5 min-h-[42px] w-full rounded-xl border border-slate-300 px-2.5 text-sm font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="vital-dia" className="text-[11px] font-semibold text-slate-500">
                    BP Diastolic
                  </label>
                  <input
                    id="vital-dia"
                    type="number"
                    min="30"
                    max="180"
                    value={bpDiastolic}
                    onChange={(e) => setBpDiastolic(e.target.value)}
                    placeholder="80"
                    className="mt-0.5 min-h-[42px] w-full rounded-xl border border-slate-300 px-2.5 text-sm font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="vital-pulse" className="text-[11px] font-semibold text-slate-500">
                    Pulse (bpm)
                  </label>
                  <input
                    id="vital-pulse"
                    type="number"
                    min="30"
                    max="220"
                    value={pulse}
                    onChange={(e) => setPulse(e.target.value)}
                    placeholder="88"
                    className="mt-0.5 min-h-[42px] w-full rounded-xl border border-slate-300 px-2.5 text-sm font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Brief Clinical Notes */}
            <div>
              <label
                htmlFor="triage-notes"
                className="block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                Brief Notes (Optional)
              </label>
              <textarea
                id="triage-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Gestational age, duration of fever, malaria RDT result..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            {formError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.99]"
            >
              <PlusCircle className="h-5 w-5" />
              <span>Run Triage Classification &amp; Log Patient</span>
            </button>
          </form>
        </div>
      </section>

      {/* RIGHT: Clinical Decision Action Card + Live Triage Queue */}
      <section className="space-y-5 lg:col-span-6">
        {/* Active Triage Action Card */}
        {displayedRecord && (
          <div
            className={`rounded-2xl border-2 p-4 shadow-sm sm:p-5 ${
              displayedRecord.result.severity === 'CRITICAL'
                ? 'border-red-300 bg-red-50/70'
                : displayedRecord.result.severity === 'MODERATE'
                  ? 'border-amber-300 bg-amber-50/70'
                  : 'border-emerald-300 bg-emerald-50/70'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    displayedRecord.result.severity === 'CRITICAL'
                      ? 'bg-red-600 text-white'
                      : displayedRecord.result.severity === 'MODERATE'
                        ? 'bg-amber-500 text-white'
                        : 'bg-emerald-600 text-white'
                  }`}
                >
                  {displayedRecord.result.severity === 'CRITICAL' ? (
                    <AlertOctagon className="h-5 w-5" />
                  ) : displayedRecord.result.severity === 'MODERATE' ? (
                    <AlertTriangle className="h-5 w-5" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${severityBadgeClasses(
                        displayedRecord.result.severity
                      )}`}
                    >
                      {displayedRecord.result.severity} — {displayedRecord.result.title}
                    </span>
                    {displayedRecord.loggedVia === 'voice' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200">
                        <Mic className="h-3 w-3" /> Voice Logged
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 text-base font-extrabold text-slate-900">
                    {displayedRecord.patientLabel} &bull;{' '}
                    <span className="font-semibold text-slate-700">
                      {AGE_GROUP_META[displayedRecord.ageGroup].shortLabel} ({displayedRecord.sex})
                    </span>
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSpeakText(
                    displayedRecord.result.spokenAlert,
                    displayedRecord.result.severity === 'CRITICAL'
                      ? 'critical'
                      : displayedRecord.result.severity === 'MODERATE'
                        ? 'warning'
                        : 'success'
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50"
              >
                <Volume2 className="h-4 w-4 text-teal-700" />
                <span>Read Aloud</span>
              </button>
            </div>

            <div className="mt-3 rounded-xl bg-white/90 p-3.5 ring-1 ring-slate-200/80">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Why Flagged
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs font-medium text-slate-800 sm:text-sm">
                {displayedRecord.result.reasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>

              <p className="mt-3 text-xs font-bold uppercase tracking-wide text-slate-500">
                Recommended First-Aid &amp; Stabilization Steps
              </p>
              <ol className="mt-1 list-decimal space-y-1 pl-4 text-xs text-slate-800 sm:text-sm">
                {displayedRecord.result.stabilizationSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['Stabilized', 'Referred', 'Treated'] as TriageStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdateStatus(displayedRecord.id, st)}
                    className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-bold transition ${
                      displayedRecord.status === st
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onOpenReferral(displayedRecord)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold shadow-xs transition ${
                  displayedRecord.result.severity === 'CRITICAL'
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-teal-700 text-white hover:bg-teal-800'
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>Generate Referral Note</span>
              </button>
            </div>
          </div>
        )}

        {/* Live Severity-Sorted Triage Queue */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-teal-700" />
              <h2 className="text-base font-bold text-slate-900">
                Live Clinic Triage Queue ({sortedQueue.length})
              </h2>
            </div>
            <span className="text-xs font-medium text-slate-500">Sorted by severity</span>
          </div>

          {sortedQueue.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No patients logged at {clinic.name} yet today.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {sortedQueue.map((item) => {
                const isSelected = displayedRecord?.id === item.id;
                return (
                  <li
                    key={item.id}
                    className={`rounded-xl border p-3 transition ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/40 ring-1 ring-teal-500/30'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveRecordId(item.id)}
                        className="flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase ${severityBadgeClasses(
                              item.result.severity
                            )}`}
                          >
                            {item.result.severity}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {item.patientLabel}
                          </span>
                          <span className="text-xs text-slate-500">
                            &bull; {AGE_GROUP_META[item.ageGroup].shortLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-700">
                          {item.symptoms.map((s) => SYMPTOM_LABEL_MAP[s]).join(', ') ||
                            'Vitals-based review'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {formatRelativeTime(item.createdAt)}
                          {item.vitals.tempC ? ` • ${item.vitals.tempC}°C` : ''}
                          {item.vitals.bpSystolic
                            ? ` • BP ${item.vitals.bpSystolic}/${item.vitals.bpDiastolic}`
                            : ''}
                          {item.loggedVia === 'voice' ? ' • Voice logged' : ''}
                        </p>
                      </button>

                      <div className="flex flex-col items-end gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            item.status === 'Referred'
                              ? 'bg-red-100 text-red-800'
                              : item.status === 'Stabilized'
                                ? 'bg-amber-100 text-amber-900'
                                : item.status === 'Treated'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {item.status}
                        </span>
                        <div className="flex items-center gap-1">
                          {item.status !== 'Stabilized' && item.status !== 'Treated' && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(item.id, 'Stabilized')}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Stabilized
                            </button>
                          )}
                          {item.status !== 'Treated' && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(item.id, 'Treated')}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              Treated
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReferral(item)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
                            title="Open Referral Note"
                          >
                            Refer
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
