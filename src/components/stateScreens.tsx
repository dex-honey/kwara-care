import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, BadgeCheck, CheckCircle2, ChevronDown, MapPin, PackageX, Siren, Truck, TriangleAlert, Users } from 'lucide-react';
import { AlertRecord, AlertType, Clinic, InventoryItem, TriageRecord } from '../types';
import { getStockStatus } from '../engine/triageEngine';
import { formatRelativeTime } from '../utils/formatters';
import { Segmented } from './screens';
import { expiringBatches, transferSuggestions, TransferSuggestion } from '../engine/stock';

export const OIC_ACTOR = 'Officer-in-charge';
export const isApprovedByFacility = (a: AlertRecord) => a.trail.some((e) => e.actor.startsWith(OIC_ACTOR));

const TYPE: Record<AlertType, { label: string; icon: typeof Siren }> = {
  STOCK_OUT: { label: 'Out of stock', icon: PackageX },
  LOW_STOCK: { label: 'Running low', icon: TriangleAlert },
  CRITICAL_TRIAGE: { label: 'Red-flag patient', icon: Siren },
  REFERRAL_SPIKE: { label: 'Many red-flag patients', icon: Users },
};

const STATUS_TEXT: Record<AlertRecord['status'], string> = {
  Active: 'New',
  Acknowledged: 'Seen',
  'Restock Dispatched': 'Restock sent',
  Resolved: 'Resolved',
};

export function StateAlertsScreen({
  alerts,
  triageRecords,
  inventory,
  onDispatch,
  onAcknowledge,
  onResolve,
}: {
  alerts: AlertRecord[];
  triageRecords: TriageRecord[];
  inventory: InventoryItem[];
  onDispatch: (a: AlertRecord) => void;
  onAcknowledge: (a: AlertRecord) => void;
  onResolve: (a: AlertRecord) => void;
}) {
  const [tab, setTab] = useState<'open' | 'done'>('open');
  const open = alerts.filter((a) => a.status !== 'Resolved');
  const done = alerts.filter((a) => a.status === 'Resolved');
  const list = tab === 'open' ? open : done;
  const critical = triageRecords.filter((t) => t.result.severity === 'CRITICAL').length;
  const outCount = inventory.filter((i) => getStockStatus(i) === 'CRITICAL').length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-base text-muted">Kwara State</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Alerts</h1>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { n: open.length, l: 'Open alerts', tone: open.length ? 'text-crit' : 'text-ink' },
          { n: critical, l: 'Red-flag patients', tone: critical ? 'text-crit' : 'text-ink' },
          { n: outCount, l: 'Stock-outs', tone: outCount ? 'text-crit' : 'text-ink' },
        ].map((s) => (
          <div key={s.l} className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]">
            <p className={`text-3xl font-extrabold ${s.tone}`}>{s.n}</p>
            <p className="text-sm text-muted">{s.l}</p>
          </div>
        ))}
      </div>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          ['open', `To do (${open.length})`],
          ['done', `Resolved (${done.length})`],
        ]}
      />

      {list.length === 0 ? (
        <div className="rounded-2xl bg-surface p-10 text-center shadow-[var(--shadow-card)]">
          <CheckCircle2 className="mx-auto h-10 w-10 text-ok" aria-hidden="true" />
          <p className="mt-2 font-bold">{tab === 'open' ? 'All clear' : 'Nothing resolved yet'}</p>
          <p className="text-sm text-muted">{tab === 'open' ? 'No clinic needs help right now.' : 'Resolved alerts will appear here.'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {list.map((a) => (
              <AlertCard key={a.id} alert={a} onDispatch={onDispatch} onAcknowledge={onAcknowledge} onResolve={onResolve} />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

function AlertCard({
  alert,
  onDispatch,
  onAcknowledge,
  onResolve,
}: {
  alert: AlertRecord;
  onDispatch: (a: AlertRecord) => void;
  onAcknowledge: (a: AlertRecord) => void;
  onResolve: (a: AlertRecord) => void;
}) {
  const [history, setHistory] = useState(false);
  const T = TYPE[alert.type];
  const Icon = T.icon;
  const isStock = alert.type === 'STOCK_OUT' || alert.type === 'LOW_STOCK';
  const resolved = alert.status === 'Resolved';
  const tone = resolved
    ? 'bg-sunk text-muted'
    : alert.severity === 'CRITICAL'
      ? 'bg-crit-soft text-crit'
      : 'bg-mod-soft text-mod-ink';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
      className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]"
    >
      <div className="flex gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-base font-extrabold">{T.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                alert.status === 'Active'
                  ? 'bg-crit text-white'
                  : alert.status === 'Restock Dispatched'
                    ? 'bg-brand-soft text-brand'
                    : 'bg-sunk text-muted'
              }`}
            >
              {STATUS_TEXT[alert.status]}
            </span>
            {isApprovedByFacility(alert) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ok-soft px-2 py-0.5 text-xs font-bold text-ok-ink">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Approved by facility
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {alert.clinicName}, {alert.lga} · {formatRelativeTime(alert.updatedAt)}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{alert.message}</p>
        </div>
      </div>

      {!resolved && (
        <div className="mt-4 flex flex-wrap gap-2">
          {isStock && alert.status !== 'Restock Dispatched' && (
            <button
              type="button"
              onClick={() => onDispatch(alert)}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.98]"
            >
              <Truck className="h-4 w-4" aria-hidden="true" />
              Send restock
            </button>
          )}
          {alert.status === 'Active' && (
            <button
              type="button"
              onClick={() => onAcknowledge(alert)}
              className="min-h-[44px] flex-1 rounded-xl bg-sunk px-4 text-sm font-bold transition hover:bg-rule active:scale-[0.98]"
            >
              Mark as seen
            </button>
          )}
          <button
            type="button"
            onClick={() => onResolve(alert)}
            className="min-h-[44px] flex-1 rounded-xl bg-sunk px-4 text-sm font-bold transition hover:bg-rule active:scale-[0.98]"
          >
            Resolve
          </button>
        </div>
      )}

      <button
        type="button"
        aria-expanded={history}
        onClick={() => setHistory((h) => !h)}
        className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-muted hover:text-ink"
      >
        History ({alert.trail.length})
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${history ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>
        {history && (
          <motion.ol
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {alert.trail.map((e, i) => (
              <li key={i} className="mt-2 border-l-2 border-rule pl-3 text-xs">
                <span className="text-muted">{formatRelativeTime(e.timestamp)} · </span>
                <span className="font-bold">{e.actor}</span>: {e.action}
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

/* ───────────── Clinics ───────────── */

const ITEM_SHORT: Record<string, string> = {
  act: 'ACT',
  amox: 'Amoxicillin',
  ors: 'ORS',
  pcm: 'Paracetamol',
  oxy: 'Oxytocin',
  tt: 'Tetanus',
  penta: 'Penta',
  rdt: 'Malaria test',
};

export function StateClinicsScreen({
  clinics,
  inventory,
  triageRecords,
  alerts,
}: {
  alerts: AlertRecord[];
  clinics: Clinic[];
  inventory: InventoryItem[];
  triageRecords: TriageRecord[];
}) {
  const rows = useMemo(
    () =>
      clinics.map((c) => {
        const items = inventory.filter((i) => i.clinicId === c.id);
        const out = items.filter((i) => getStockStatus(i) === 'CRITICAL');
        const low = items.filter((i) => getStockStatus(i) === 'LOW');
        const pts = triageRecords.filter((t) => t.clinicId === c.id);
        return {
          clinic: c,
          items,
          out,
          low,
          patients: pts.length,
          critical: pts.filter((t) => t.result.severity === 'CRITICAL').length,
        };
      }).sort((a, b) => b.out.length - a.out.length || b.critical - a.critical || b.low.length - a.low.length),
    [clinics, inventory, triageRecords]
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-base text-muted">Kwara State</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Clinics</h1>
        <p className="mt-1 text-sm text-muted">Clinics with problems are listed first.</p>
      </div>

      <LgaSummary clinics={clinics} inventory={inventory} triageRecords={triageRecords} alerts={alerts} />

      <div className="space-y-3">
        {rows.map((r, idx) => {
          const status = r.out.length ? 'crit' : r.low.length || r.critical ? 'mod' : 'ok';
          const badge =
            status === 'crit'
              ? { cls: 'bg-crit text-white', text: `${r.out.length} out of stock` }
              : status === 'mod'
                ? { cls: 'bg-mod-soft text-mod-ink', text: r.low.length ? `${r.low.length} running low` : 'Busy' }
                : { cls: 'bg-ok-soft text-ok-ink', text: 'All good' };
          return (
            <motion.div
              key={r.clinic.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-extrabold leading-tight">{r.clinic.name}</p>
                  <p className="text-sm text-muted">{r.clinic.lga} LGA · {r.clinic.leadNurse}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${badge.cls}`}>{badge.text}</span>
              </div>

              <p className="mt-3 text-sm">
                <strong>{r.patients}</strong> {r.patients === 1 ? 'patient' : 'patients'} today
                {r.critical > 0 && (
                  <>
                    , <strong className="text-crit">{r.critical} red flag</strong>
                  </>
                )}
              </p>

              {/* One dot per medicine */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.items.map((i) => {
                  const st = getStockStatus(i);
                  const key = i.id.slice(i.clinicId.length + 1);
                  return (
                    <span
                      key={i.id}
                      title={`${i.name}: ${i.currentStock} ${i.unit}`}
                      className={`rounded-lg px-2 py-1 text-xs font-bold ${
                        st === 'CRITICAL' ? 'bg-crit text-white' : st === 'LOW' ? 'bg-mod-soft text-mod-ink' : 'bg-sunk text-muted'
                      }`}
                    >
                      {ITEM_SHORT[key] ?? i.name} {i.currentStock}
                    </span>
                  );
                })}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── LGA summary (PRD 5.3) ───────────── */

function LgaSummary({
  clinics,
  inventory,
  triageRecords,
  alerts,
}: {
  clinics: Clinic[];
  inventory: InventoryItem[];
  triageRecords: TriageRecord[];
  alerts: AlertRecord[];
}) {
  const rows = useMemo(() => {
    const lgas = [...new Set(clinics.map((c) => c.lga))].sort();
    return lgas
      .map((lga) => {
        const ids = new Set(clinics.filter((c) => c.lga === lga).map((c) => c.id));
        const pts = triageRecords.filter((t) => ids.has(t.clinicId));
        return {
          lga,
          clinics: ids.size,
          visits: pts.length,
          red: pts.filter((t) => t.result.severity === 'CRITICAL').length,
          stockOuts: alerts.filter((a) => ids.has(a.clinicId) && a.type === 'STOCK_OUT' && a.status !== 'Resolved').length,
          expiring: expiringBatches(inventory.filter((i) => ids.has(i.clinicId)), 30).length,
        };
      })
      .sort((a, b) => b.stockOuts - a.stockOuts || b.red - a.red || a.lga.localeCompare(b.lga));
  }, [clinics, inventory, triageRecords, alerts]);

  return (
    <section>
      <h2 className="text-xl font-extrabold">By LGA</h2>
      <p className="mb-3 text-sm text-muted">Today's visits and red cases, open stock-outs, and batches expiring within 30 days.</p>
      <div className="overflow-x-auto rounded-2xl bg-surface shadow-[var(--shadow-card)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule text-left text-xs text-muted">
              <th scope="col" className="px-4 py-3 font-bold">LGA</th>
              <th scope="col" className="px-2 py-3 text-right font-bold">Visits</th>
              <th scope="col" className="px-2 py-3 text-right font-bold">Red</th>
              <th scope="col" className="px-2 py-3 text-right font-bold">Stock-outs</th>
              <th scope="col" className="px-4 py-3 text-right font-bold">Expiring</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {rows.map((r) => (
              <tr key={r.lga}>
                <th scope="row" className="px-4 py-3 text-left">
                  <span className="block font-bold">{r.lga}</span>
                  <span className="text-xs font-normal text-muted">{r.clinics === 1 ? '1 clinic' : `${r.clinics} clinics`}</span>
                </th>
                <td className="px-2 py-3 text-right font-bold">{r.visits}</td>
                <td className={`px-2 py-3 text-right font-bold ${r.red ? 'text-crit' : 'text-faint'}`}>{r.red}</td>
                <td className={`px-2 py-3 text-right font-bold ${r.stockOuts ? 'text-crit' : 'text-faint'}`}>{r.stockOuts}</td>
                <td className={`px-4 py-3 text-right font-bold ${r.expiring ? 'text-mod-ink' : 'text-faint'}`}>{r.expiring}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ───────────── Share stock between clinics (PRD 5.3) ───────────── */

export function ShareStockScreen({
  clinics,
  inventory,
  onTransfer,
}: {
  clinics: Clinic[];
  inventory: InventoryItem[];
  onTransfer: (s: TransferSuggestion) => void;
}) {
  const suggestions = useMemo(() => transferSuggestions(clinics, inventory), [clinics, inventory]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-base text-muted">Kwara State</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Share stock</h1>
        <p className="mt-1 text-sm text-muted">
          Clinics with spare stock can cover a neighbour that has run short, before the next delivery from the central store.
        </p>
      </div>

      {suggestions.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-rule-strong p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-ok" aria-hidden="true" />
          <p className="mt-2 font-bold">No transfers needed</p>
          <p className="text-sm text-muted">Every clinic that is short has a restock on the way, or no other clinic has spare stock.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {suggestions.map((s) => {
              const name = ITEM_SHORT[s.to.item.id.slice(s.to.item.clinicId.length + 1)] ?? s.to.item.name;
              const isOut = s.to.item.currentStock === 0;
              return (
                <motion.article
                  key={s.key}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
                  className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-extrabold">{name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${isOut ? 'bg-crit text-white' : 'bg-mod-soft text-mod-ink'}`}>
                      {isOut ? 'Out of stock' : 'Running low'}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${s.sameLga ? 'bg-brand-soft text-brand' : 'bg-sunk text-muted'}`}>
                      {s.sameLga ? 'Same LGA' : 'Different LGA'}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl bg-sunk p-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted">From</p>
                      <p className="truncate font-bold">{s.from.clinic.name}</p>
                      <p className="text-xs text-muted">
                        {s.from.item.currentStock} {s.from.item.unit} on hand
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-brand" aria-hidden="true" />
                    <div className="min-w-0 text-right">
                      <p className="text-xs text-muted">To</p>
                      <p className="truncate font-bold">{s.to.clinic.name}</p>
                      <p className={`text-xs ${isOut ? 'font-bold text-crit' : 'text-muted'}`}>
                        {s.to.item.currentStock} {s.to.item.unit} on hand
                      </p>
                    </div>
                  </div>

                  {s.sourceExpiresInDays <= 90 && (
                    <p className="mt-2 text-xs text-muted">
                      The oldest batch at {s.from.clinic.name} expires in {s.sourceExpiresInDays} days, so moving it gets it used in time.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => onTransfer(s)}
                    className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.98]"
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    Move {s.quantity} {s.to.item.unit}
                  </button>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
