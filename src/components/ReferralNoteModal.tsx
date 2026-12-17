import { useState } from 'react';
import { Check, Copy, FileText, Printer, X } from 'lucide-react';
import { Clinic, TriageRecord } from '../types';
import { AGE_GROUP_META, SYMPTOM_LABEL_MAP } from '../engine/triageEngine';
import { formatTimeClock, severityBadgeClasses } from '../utils/formatters';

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
  const vitalsSummary = vitalsParts.length > 0 ? vitalsParts.join(' | ') : 'Not recorded at intake';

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="referral-note-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-teal-800 px-5 py-4 text-white no-print">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-teal-200" />
            <div>
              <h2 id="referral-note-title" className="text-base font-bold">
                General Hospital Referral Note
              </h2>
              <p className="text-xs text-teal-100">
                Ready to print, copy to WhatsApp/SMS, or hand to escort
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-teal-100 transition hover:bg-teal-700 hover:text-white"
            aria-label="Close Referral Note"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Printable Document Body */}
        <div className="overflow-y-auto p-5 sm:p-6">
          <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                  Kwara State Primary Health Care Development Agency
                </p>
                <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
                  PHC Clinical Referral Summary
                </h3>
                <p className="text-xs text-slate-600">
                  Logged at {formatTimeClock(record.createdAt)} &bull; Ref ID:{' '}
                  <span className="font-mono font-semibold">{record.id.toUpperCase()}</span>
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-extrabold uppercase ${severityBadgeClasses(
                  record.result.severity
                )}`}
              >
                {record.result.severity} PRIORITY
              </span>
            </div>

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-500">From (Referring PHC)</p>
                <p className="mt-0.5 font-bold text-slate-900">{clinic.name}</p>
                <p className="text-xs text-slate-600">
                  {clinic.lga} LGA &bull; {clinic.ward}
                </p>
                <p className="mt-1 text-xs text-slate-700">
                  Officer: {clinic.leadNurse} ({clinic.phone})
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-500">To (Receiving Facility)</p>
                <p className="mt-0.5 font-bold text-red-700">
                  {record.result.referralTarget ?? clinic.referralHospital}
                </p>
                <p className="text-xs text-slate-600">
                  Approx. {clinic.distanceToReferralKm} km from {clinic.name}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  Department: Emergency / Maternity / Pediatric Unit
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-lg bg-white p-3.5 ring-1 ring-slate-200">
              <div className="grid gap-2 text-sm sm:grid-cols-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-500">Patient</span>
                  <p className="font-bold text-slate-900">{record.patientLabel}</p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-500">Group / Sex</span>
                  <p className="font-semibold text-slate-800">
                    {AGE_GROUP_META[record.ageGroup].label} ({record.sex})
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-500">Vitals</span>
                  <p className="font-mono text-xs font-semibold text-slate-800">{vitalsSummary}</p>
                </div>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-2.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">
                  Presenting Symptoms
                </span>
                <p className="mt-0.5 text-sm font-medium text-slate-900">{symptomText}</p>
                {record.notes && (
                  <p className="mt-1.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Notes:</span> {record.notes}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Clinical Red Flags &amp; Reason for Referral
                </h4>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-800 sm:text-sm">
                  {record.result.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Pre-Referral Stabilization Checklist
                </h4>
                <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs text-slate-800 sm:text-sm">
                  {record.result.stabilizationSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 no-print">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied Summary!' : 'Copy for SMS / WhatsApp'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
            >
              <Printer className="h-4 w-4" />
              <span>Print Note</span>
            </button>
          </div>
          {onMarkReferred && record.status !== 'Referred' && (
            <button
              type="button"
              onClick={() => {
                onMarkReferred(record.id);
                onClose();
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-red-700"
            >
              Confirm &amp; Mark Referred
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
