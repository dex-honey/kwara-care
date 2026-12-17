import { useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import { Clinic, TriageRecord } from '../types';
import { AGE_GROUP_META, SYMPTOM_LABEL_MAP } from '../engine/triageEngine';
import { SEVERITY_LABEL, formatTimeClock, severityBlockClasses } from '../utils/formatters';

interface ReferralNoteModalProps {
  record: TriageRecord | null;
  clinic: Clinic;
  onClose: () => void;
  onMarkReferred?: (recordId: string) => void;
}

export function ReferralNoteModal({
  record,
  clinic,
  onClose,
  onMarkReferred,
}: ReferralNoteModalProps) {
  const [copied, setCopied] = useState(false);

  if (!record) return null;

  const symptomText =
    record.symptoms.map((s) => SYMPTOM_LABEL_MAP[s]).join(', ') || 'See clinical notes';

  const vitalsParts: string[] = [];
  if (record.vitals.tempC !== undefined) vitalsParts.push(`Temp: ${record.vitals.tempC}°C`);
  if (record.vitals.bpSystolic !== undefined && record.vitals.bpDiastolic !== undefined) {
    vitalsParts.push(`BP: ${record.vitals.bpSystolic}/${record.vitals.bpDiastolic} mmHg`);
  }
  if (record.vitals.pulse !== undefined) vitalsParts.push(`Pulse: ${record.vitals.pulse} bpm`);
  if (record.vitals.spo2 !== undefined) vitalsParts.push(`SpO2: ${record.vitals.spo2}%`);
  if (record.vitals.weightKg !== undefined) vitalsParts.push(`Weight: ${record.vitals.weightKg} kg`);
  if (record.vitals.muacCm !== undefined) vitalsParts.push(`MUAC: ${record.vitals.muacCm} cm`);
  const vitalsSummary = vitalsParts.length > 0 ? vitalsParts.join(', ') : 'Not taken';

  const plainTextSummary = [
    'KWARA STATE PRIMARY HEALTH CARE DEVELOPMENT AGENCY (KWSPHCDA)',
    'EMERGENCY / PRIORITY CLINICAL REFERRAL NOTE',
    '------------------------------------------------------------',
    `Date/Time: ${new Date(record.createdAt).toLocaleString('en-NG')}`,
    `Referring Facility: ${clinic.name} (${clinic.lga} LGA, ${clinic.ward})`,
    `Referring Officer: ${clinic.leadNurse} (${clinic.phone})`,
    `Destination Facility: ${record.result.referralTarget ?? clinic.referralHospital} (~${clinic.distanceToReferralKm} km)`,
    '',
    `Patient: ${record.patientLabel}`,
    `Category / Sex: ${AGE_GROUP_META[record.ageGroup].label} | ${record.sex}`,
    `Triage Risk Level: ${record.result.severity} — ${record.result.title}`,
    `Presenting Symptoms: ${symptomText}`,
    `Recorded Vitals: ${vitalsSummary}`,
    `Clinical Notes: ${record.notes || 'None'}`,
    `Medicines Given: ${record.dispensed?.length ? record.dispensed.map((d) => `${d.name} x${d.quantity} ${d.unit}`).join('; ') : 'None'}`,
    '',
    'Reasons for Urgent Escalation:',
    ...record.result.reasons.map((r, i) => `  ${i + 1}. ${r}`),
    '',
    'Pre-Referral Stabilization Protocol Initiated:',
    ...record.result.stabilizationSteps.map((s, i) => `  ${i + 1}. ${s}`),
    '------------------------------------------------------------',
    'Generated via KwaraCare Triage & Stock (Decision-support aid for trained health workers).',
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainTextSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // fallback: ignore clipboard failure
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const field = (label: string, value: React.ReactNode, extra = '') => (
    <div className={extra}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-base font-bold text-ink">{value}</dd>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/50 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="referral-note-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-lg bg-surface sm:rounded-lg">
        <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3 no-print">
          <p className="text-sm text-muted">Print it, copy it into WhatsApp or SMS, or hand it to the escort.</p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-muted hover:bg-sunk hover:text-ink"
            aria-label="Close referral note"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* The note itself */}
        <article className="overflow-y-auto px-6 py-6 sm:px-8">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-ink pb-4">
            <div>
              <p className="text-sm text-muted">Kwara State Primary Health Care Development Agency</p>
              <h2 id="referral-note-title" className="mt-0.5 text-2xl font-extrabold">
                Referral note
              </h2>
              <p className="text-sm text-muted">
                {new Date(record.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })},{' '}
                {formatTimeClock(record.createdAt)}. Ref {record.id.toUpperCase()}
              </p>
            </div>
            <span className={`rounded-sm px-2.5 py-1 text-base font-extrabold ${severityBlockClasses(record.result.severity)}`}>
              {SEVERITY_LABEL[record.result.severity]}
            </span>
          </header>

          <dl className="grid gap-x-6 gap-y-4 border-b border-rule py-4 sm:grid-cols-2">
            {field(
              'From',
              <>
                {clinic.name}
                <span className="block text-sm font-normal text-muted">
                  {clinic.lga} LGA, {clinic.ward}. {clinic.leadNurse}, {clinic.phone}
                </span>
              </>
            )}
            {field(
              'To',
              <>
                {record.result.referralTarget ?? clinic.referralHospital}
                <span className="block text-sm font-normal text-muted">
                  About {clinic.distanceToReferralKm} km away. Emergency, maternity or paediatric unit
                </span>
              </>
            )}
          </dl>

          <dl className="grid gap-x-6 gap-y-4 border-b border-rule py-4 sm:grid-cols-3">
            {field('Patient', record.patientLabel)}
            {field('Group and sex', `${AGE_GROUP_META[record.ageGroup].label}, ${record.sex.toLowerCase()}`)}
            {field('Vital signs', vitalsSummary)}
            {field('Symptoms', symptomText, 'sm:col-span-3')}
            {record.notes && field('Notes', <span className="font-normal">{record.notes}</span>, 'sm:col-span-3')}
            {record.dispensed && record.dispensed.length > 0 &&
              field(
                'Medicines given',
                <span className="font-normal">{record.dispensed.map((d) => `${d.name} × ${d.quantity} ${d.unit}`).join('; ')}</span>,
                'sm:col-span-3'
              )}
          </dl>

          <section className="py-4">
            <h3 className="text-base font-bold">Reason for referral</h3>
            <ul className="mt-1.5 space-y-1 text-base">
              {record.result.reasons.map((r, i) => (
                <li key={i} className="border-l-2 border-rule-strong pl-2.5">
                  {r}
                </li>
              ))}
            </ul>
          </section>

          <section className="pb-2">
            <h3 className="text-base font-bold">Done before transfer</h3>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-base marker:font-bold marker:text-muted">
              {record.result.stabilizationSteps.map((step, i) => (
                <li key={i} className="pl-1">
                  {step}
                </li>
              ))}
            </ol>
          </section>
        </article>

        <div className="flex flex-wrap items-center gap-2 border-t border-rule bg-sunk px-5 py-3 no-print">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-rule-strong bg-surface px-3.5 text-sm font-bold hover:border-ink"
          >
            {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy text'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-rule-strong bg-surface px-3.5 text-sm font-bold hover:border-ink"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
          {onMarkReferred && record.status !== 'Referred' && (
            <button
              type="button"
              onClick={() => {
                onMarkReferred(record.id);
                onClose();
              }}
              className="ml-auto min-h-[44px] rounded-md bg-act px-4 text-sm font-bold text-white hover:bg-act-hover"
            >
              Mark as referred
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
