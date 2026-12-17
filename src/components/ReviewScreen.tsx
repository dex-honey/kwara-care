import { motion } from 'motion/react';
import { BadgeCheck, CalendarClock, CheckCircle2, PackageX, TriangleAlert } from 'lucide-react';
import { AlertRecord, Clinic, InventoryItem, TriageRecord } from '../types';
import { expiringBatches } from '../engine/stock';
import { formatRelativeTime } from '../utils/formatters';
import { PatientCard } from './patients';
import { isApprovedByFacility } from './stateScreens';

/** Officer-in-charge view: today's emergencies, restock requests to approve, stock to use first. */
export function ReviewScreen({
  clinic,
  records,
  inventory,
  alerts,
  onOpenPatient,
  onApprove,
}: {
  clinic: Clinic;
  records: TriageRecord[];
  inventory: InventoryItem[];
  alerts: AlertRecord[];
  onOpenPatient: (r: TriageRecord) => void;
  onApprove: (a: AlertRecord) => void;
}) {
  const red = records
    .filter((r) => r.result.severity === 'CRITICAL')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const requests = alerts
    .filter((a) => a.clinicId === clinic.id && (a.type === 'STOCK_OUT' || a.type === 'LOW_STOCK') && a.status !== 'Resolved')
    .sort((a, b) => Number(isApprovedByFacility(a)) - Number(isApprovedByFacility(b)) || b.updatedAt.localeCompare(a.updatedAt));
  const expiring = expiringBatches(inventory, 90);
  const waitingApproval = requests.filter((a) => !isApprovedByFacility(a) && a.status === 'Active').length;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-base text-muted">{clinic.name}</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Review</h1>
        <p className="mt-1 text-sm text-muted">
          {waitingApproval === 0
            ? 'No restock requests are waiting for you.'
            : waitingApproval === 1
              ? '1 restock request is waiting for your approval.'
              : `${waitingApproval} restock requests are waiting for your approval.`}
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-extrabold">Restock requests</h2>
        {requests.length === 0 ? (
          <Empty text="Nothing is out of stock or running low." />
        ) : (
          <div className="space-y-3">
            {requests.map((a, i) => {
              const approved = isApprovedByFacility(a);
              const sent = a.status === 'Restock Dispatched';
              const out = a.type === 'STOCK_OUT';
              return (
                <motion.article
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 6) * 0.04 }}
                  className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]"
                >
                  <div className="flex gap-3">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${out ? 'bg-crit-soft text-crit' : 'bg-mod-soft text-mod-ink'}`}>
                      {out ? <PackageX className="h-5 w-5" aria-hidden="true" /> : <TriangleAlert className="h-5 w-5" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold">{a.itemName ?? a.title}</p>
                      <p className="text-sm text-muted">
                        {out ? 'Out of stock' : 'Running low'} · {formatRelativeTime(a.createdAt)}
                      </p>
                    </div>
                  </div>
                  {sent ? (
                    <p className="mt-3 rounded-xl bg-brand-soft px-3 py-2 text-sm font-bold text-brand">The state has sent a restock.</p>
                  ) : approved ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-ok-soft px-3 py-2 text-sm font-bold text-ok-ink">
                      <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                      Approved. Waiting for the state to send it.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onApprove(a)}
                      className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.98]"
                    >
                      <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                      Approve request
                    </button>
                  )}
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-extrabold">Red cases today</h2>
        {red.length === 0 ? (
          <Empty text="No emergency cases so far today." />
        ) : (
          <div className="space-y-3">
            {red.map((r, i) => (
              <PatientCard key={r.id} record={r} index={i} onOpen={() => onOpenPatient(r)} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-extrabold">Use first</h2>
        {expiring.length === 0 ? (
          <Empty text="No batches expire in the next 90 days." />
        ) : (
          <ul className="divide-y divide-rule rounded-2xl bg-surface shadow-[var(--shadow-card)]">
            {expiring.map(({ item, batch, days }) => (
              <li key={`${item.id}-${batch.batchNo}`} className="flex items-center gap-3 px-4 py-3">
                <CalendarClock className={`h-5 w-5 shrink-0 ${days <= 30 ? 'text-crit' : days <= 60 ? 'text-mod-ink' : 'text-faint'}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{item.name}</span>
                  <span className="text-xs text-muted">
                    Batch {batch.batchNo}, {batch.quantity} {item.unit}
                  </span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${days <= 30 ? 'bg-crit-soft text-crit-ink' : days <= 60 ? 'bg-mod-soft text-mod-ink' : 'bg-sunk text-muted'}`}>
                  {days < 0 ? 'Expired' : `${days} days`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 rounded-2xl border-2 border-dashed border-rule-strong p-5 text-sm text-muted">
      <CheckCircle2 className="h-5 w-5 shrink-0 text-ok" aria-hidden="true" />
      {text}
    </p>
  );
}
