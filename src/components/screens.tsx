import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CalendarClock, ChevronRight, Siren, Minus, PackageX, Plus, Search, Stethoscope, TriangleAlert } from 'lucide-react';
import { Clinic, InventoryCategory, InventoryItem, OutbreakNotice, StockBatch, StockStatus, TriageRecord } from '../types';
import { addDays, daysUntil, expiringBatches, expiryBand, sortBatches } from '../engine/stock';
import { getStockStatus } from '../engine/triageEngine';
import { PatientCard, isDone, sortByUrgency } from './patients';
import { Sheet } from './ui';

/* ───────────── Home ───────────── */

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function HomeScreen({
  clinic,
  userName,
  records,
  inventory,
  onNewPatient,
  onOpenPatient,
  onGoPatients,
  onGoStock,
  notices = [],
}: {
  notices?: OutbreakNotice[];
  clinic: Clinic;
  userName: string;
  records: TriageRecord[];
  inventory: InventoryItem[];
  onNewPatient: () => void;
  onOpenPatient: (r: TriageRecord) => void;
  onGoPatients: () => void;
  onGoStock: () => void;
}) {
  const waiting = sortByUrgency(records).filter((r) => !isDone(r));
  const critical = records.filter((r) => r.result.severity === 'CRITICAL').length;
  const out = inventory.filter((i) => getStockStatus(i) === 'CRITICAL');
  const low = inventory.filter((i) => getStockStatus(i) === 'LOW');
  const expiring = expiringBatches(inventory, 30);
  const firstName = userName.split(' ')[0];

  return (
    <div className="space-y-7">
      <div>
        <p className="text-base text-muted">{greeting()}, {firstName}</p>
        <h1 className="text-3xl font-extrabold tracking-tight">{clinic.name}</h1>
        <p className="text-sm text-muted">
          {clinic.lga} LGA · refers to {clinic.referralHospital}, {clinic.distanceToReferralKm} km
        </p>
      </div>

      {notices.map((n) => (
        <motion.div
          key={n.id}
          role="alert"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl border-2 border-crit bg-crit-soft p-4 text-crit-ink"
        >
          <p className="flex items-center gap-2 font-extrabold">
            <Siren className="h-5 w-5 shrink-0" aria-hidden="true" />
            Outbreak warning for {n.lga} LGA
          </p>
          <p className="mt-1 text-sm leading-relaxed">{n.message}</p>
          <p className="mt-2 text-xs opacity-80">From the State Health Coordinator · {new Date(n.sentAt).toLocaleString('en-NG', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</p>
        </motion.div>
      ))}

      <motion.button
        type="button"
        onClick={onNewPatient}
        whileTap={{ scale: 0.98 }}
        className="group relative flex w-full items-center gap-4 overflow-hidden rounded-3xl bg-brand p-5 text-left text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover"
      >
        <span className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
        <span className="absolute -bottom-16 right-10 h-32 w-32 rounded-full bg-white/5" aria-hidden="true" />
        <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-brand transition-transform group-hover:rotate-90">
          <Plus className="h-8 w-8" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <span className="relative">
          <span className="block text-xl font-extrabold">New patient</span>
          <span className="block text-sm text-white/80">Check danger signs and get next steps</span>
        </span>
      </motion.button>

      {/* Today at a glance */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { n: records.length, l: 'Seen today', tone: 'text-ink' },
          { n: waiting.length, l: 'Waiting', tone: 'text-ink' },
          { n: critical, l: 'Red (emergency)', tone: critical ? 'text-crit' : 'text-ink' },
        ].map((s) => (
          <div key={s.l} className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)]">
            <p className={`text-3xl font-extrabold ${s.tone}`}>{s.n}</p>
            <p className="text-sm text-muted">{s.l}</p>
          </div>
        ))}
      </div>

      {(out.length > 0 || low.length > 0) && (
        <button
          type="button"
          onClick={onGoStock}
          className={`flex w-full items-center gap-3 rounded-2xl p-4 text-left transition active:scale-[0.99] ${
            out.length ? 'bg-crit-soft text-crit-ink' : 'bg-mod-soft text-mod-ink'
          }`}
        >
          {out.length ? <PackageX className="h-6 w-6 shrink-0" aria-hidden="true" /> : <TriangleAlert className="h-6 w-6 shrink-0" aria-hidden="true" />}
          <span className="flex-1">
            <span className="block font-extrabold">
              {out.length ? `${out.length} out of stock` : `${low.length} running low`}
              {out.length > 0 && low.length > 0 && `, ${low.length} running low`}
            </span>
            <span className="block text-sm opacity-80">{[...out, ...low].map((i) => shortName(i.name)).join(', ')}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      )}

      {expiring.length > 0 && (
        <button
          type="button"
          onClick={onGoStock}
          className="flex w-full items-center gap-3 rounded-2xl bg-mod-soft p-4 text-left text-mod-ink transition active:scale-[0.99]"
        >
          <CalendarClock className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            <span className="block font-extrabold">
              {expiring.length === 1 ? '1 batch expires' : `${expiring.length} batches expire`} within 30 days
            </span>
            <span className="block text-sm opacity-80">Use these first: {[...new Set(expiring.map((x) => shortName(x.item.name)))].join(', ')}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      )}

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xl font-extrabold">Needs attention</h2>
          <button type="button" onClick={onGoPatients} className="text-sm font-bold text-brand hover:underline">
            All patients
          </button>
        </div>
        {waiting.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-rule-strong p-8 text-center">
            <Stethoscope className="mx-auto h-8 w-8 text-faint" aria-hidden="true" />
            <p className="mt-2 font-bold">No one is waiting</p>
            <p className="text-sm text-muted">Tap New patient when someone arrives.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {waiting.slice(0, 4).map((r, i) => (
              <PatientCard key={r.id} record={r} index={i} onOpen={() => onOpenPatient(r)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ───────────── Patients ───────────── */

export function PatientsScreen({
  records,
  onOpenPatient,
  onNewPatient,
}: {
  records: TriageRecord[];
  onOpenPatient: (r: TriageRecord) => void;
  onNewPatient: () => void;
}) {
  const [tab, setTab] = useState<'in' | 'done'>('in');
  const sorted = sortByUrgency(records);
  const inClinic = sorted.filter((r) => !isDone(r));
  const done = sorted.filter(isDone);
  const list = tab === 'in' ? inClinic : done;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Patients</h1>
        <button
          type="button"
          onClick={onNewPatient}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.97]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New
        </button>
      </div>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          ['in', `In clinic (${inClinic.length})`],
          ['done', `Finished (${done.length})`],
        ]}
      />

      {list.length === 0 ? (
        <p className="rounded-2xl bg-surface p-8 text-center text-muted shadow-[var(--shadow-card)]">
          {tab === 'in' ? 'No one is waiting right now.' : 'No patients finished yet today.'}
        </p>
      ) : (
        <div className="space-y-3">
          {list.map((r, i) => (
            <PatientCard key={r.id} record={r} index={i} onOpen={() => onOpenPatient(r)} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────────── Stock ───────────── */

const CATS: ('All' | InventoryCategory)[] = ['All', 'Essential Drug', 'Maternal Health', 'Vaccine', 'Consumable'];
const CAT_LABEL: Record<string, string> = {
  All: 'All',
  'Essential Drug': 'Drugs',
  'Maternal Health': 'Maternal',
  Vaccine: 'Vaccines',
  Consumable: 'Tests',
};
const RANK: Record<StockStatus, number> = { CRITICAL: 0, LOW: 1, HEALTHY: 2 };

const unitFor = (n: number, unit: string) => (n === 1 ? unit.replace(/s$/, '') : unit);

export function shortName(name: string) {
  return name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+\d.*$/, '').trim();
}

const LEVEL: Record<StockStatus, { text: string; pill: string; bar: string; num: string }> = {
  CRITICAL: { text: 'Out of stock', pill: 'bg-crit-soft text-crit-ink', bar: 'bg-crit', num: 'text-crit' },
  LOW: { text: 'Running low', pill: 'bg-mod-soft text-mod-ink', bar: 'bg-mod', num: 'text-mod-ink' },
  HEALTHY: { text: 'Good', pill: 'bg-ok-soft text-ok-ink', bar: 'bg-ok', num: 'text-ink' },
};

export function StockScreen({
  items,
  onDispense,
  onRestock,
}: {
  items: InventoryItem[];
  onDispense: (id: string, qty: number) => void;
  onRestock: (id: string, qty: number, batch?: StockBatch) => void;
}) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'All' | InventoryCategory>('All');
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find((i) => i.id === openId) ?? null;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items
      .filter((i) => (cat === 'All' || i.category === cat) && (!s || i.name.toLowerCase().includes(s) || i.aliases.some((a) => a.includes(s))))
      .sort((a, b) => RANK[getStockStatus(a)] - RANK[getStockStatus(b)] || a.name.localeCompare(b.name));
  }, [items, q, cat]);

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold tracking-tight">Stock</h1>

      <label className="relative block">
        <span className="sr-only">Search medicines</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-faint" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search medicines and vaccines"
          className="min-h-[52px] w-full rounded-2xl bg-surface pl-12 pr-4 text-base shadow-[var(--shadow-card)] placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-brand"
        />
      </label>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={cat === c}
            onClick={() => setCat(c)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${
              cat === c ? 'bg-ink text-white' : 'bg-surface text-muted shadow-[var(--shadow-card)] hover:text-ink'
            }`}
          >
            {CAT_LABEL[c]}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="rounded-2xl bg-surface p-8 text-center text-muted shadow-[var(--shadow-card)]">
          Nothing found. Try a shorter name, like “ORS”.
        </p>
      ) : (
        <div className="space-y-3">
          {list.map((item, i) => {
            const st = getStockStatus(item);
            const L = LEVEL[st];
            const pct = Math.min(100, (item.currentStock / item.maxStock) * 100);
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => setOpenId(item.id)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 8) * 0.03 }}
                whileTap={{ scale: 0.985 }}
                className="flex w-full items-center gap-4 rounded-2xl bg-surface p-4 text-left shadow-[var(--shadow-card)] transition-shadow hover:shadow-[0_8px_24px_-8px_rgb(20_35_29/0.18)]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-bold">{shortName(item.name)}</span>
                  <span className="mt-2 block h-2 overflow-hidden rounded-full bg-sunk">
                    <motion.span
                      className={`block h-full rounded-full ${L.bar}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
                    />
                  </span>
                  <span className="mt-1.5 flex items-center gap-2 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-bold ${L.pill}`}>{L.text}</span>
                    <ExpiryTag item={item} />
                    <span className="text-muted">Reorder at {item.reorderThreshold}</span>
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={`block text-3xl font-extrabold leading-none ${L.num}`}>{item.currentStock}</span>
                  <span className="text-xs text-muted">{item.unit}</span>
                </span>
              </motion.button>
            );
          })}
        </div>
      )}

      <StockSheet item={open} onClose={() => setOpenId(null)} onDispense={onDispense} onRestock={onRestock} />
    </div>
  );
}

function StockSheet({
  item,
  onClose,
  onDispense,
  onRestock,
}: {
  item: InventoryItem | null;
  onClose: () => void;
  onDispense: (id: string, qty: number) => void;
  onRestock: (id: string, qty: number, batch?: StockBatch) => void;
}) {
  const [mode, setMode] = useState<'give' | 'receive'>('give');
  const [qty, setQty] = useState(1);
  const [batchNo, setBatchNo] = useState('');
  const [expiry, setExpiry] = useState(() => addDays(365));
  const st = item ? getStockStatus(item) : 'HEALTHY';
  const max = mode === 'give' ? item?.currentStock ?? 0 : 500;
  const after = item ? (mode === 'give' ? item.currentStock - qty : item.currentStock + qty) : 0;

  const close = () => {
    setMode('give');
    setQty(1);
    setBatchNo('');
    setExpiry(addDays(365));
    onClose();
  };

  const confirm = () => {
    if (!item || qty < 1) return;
    if (mode === 'give') onDispense(item.id, Math.min(qty, item.currentStock));
    else
      onRestock(item.id, qty, {
        batchNo: batchNo.trim() || `RCV-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`,
        quantity: qty,
        expiryDate: expiry,
      });
    close();
  };

  const giveDisabled = mode === 'give' && (item?.currentStock ?? 0) === 0;
  const expiryBad = mode === 'receive' && (!expiry || daysUntil(expiry) < 0);

  return (
    <Sheet
      open={!!item}
      onClose={close}
      title={
        item && (
          <div>
            <h2 className="text-xl font-extrabold leading-tight">{shortName(item.name)}</h2>
            <p className="text-sm text-muted">{item.name}</p>
          </div>
        )
      }
      footer={
        item && (
          <button
            type="button"
            disabled={giveDisabled || qty < 1 || expiryBad}
            onClick={confirm}
            className="flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.98] disabled:bg-rule-strong disabled:shadow-none"
          >
            {giveDisabled ? 'Nothing left to give' : mode === 'give' ? `Give ${qty} ${unitFor(qty, item.unit)}` : `Add ${qty} ${unitFor(qty, item.unit)}`}
          </button>
        )
      }
    >
      {item && (
        <div className="space-y-6">
          <div className="flex items-end justify-between rounded-2xl bg-sunk p-4">
            <div>
              <p className="text-sm text-muted">On hand</p>
              <p className={`text-5xl font-extrabold leading-none ${LEVEL[st].num}`}>{item.currentStock}</p>
              <p className="mt-1 text-sm text-muted">{item.unit}</p>
            </div>
            <div className="text-right text-sm">
              <span className={`rounded-full px-2.5 py-1 font-bold ${LEVEL[st].pill}`}>{LEVEL[st].text}</span>
              <p className="mt-2 text-muted">Reorder at {item.reorderThreshold}</p>
            </div>
          </div>

          <BatchList item={item} />

          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              setQty(m === 'give' ? 1 : 20);
            }}
            options={[
              ['give', 'Give out'],
              ['receive', 'Receive delivery'],
            ]}
          />

          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              aria-label="Less"
              onClick={() => setQty((v) => Math.max(1, v - 1))}
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sunk transition hover:bg-rule active:scale-95"
            >
              <Minus className="h-6 w-6" />
            </button>
            <input
              type="number"
              inputMode="numeric"
              aria-label="Quantity"
              value={qty}
              min={1}
              max={max}
              onChange={(e) => setQty(Math.max(0, Math.min(max, parseInt(e.target.value, 10) || 0)))}
              className="w-full min-w-0 bg-transparent text-center text-5xl font-extrabold focus:outline-none"
            />
            <button
              type="button"
              aria-label="More"
              onClick={() => setQty((v) => Math.min(max, v + 1))}
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sunk transition hover:bg-rule active:scale-95"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {(mode === 'give' ? [1, 2, 5, 10] : [10, 20, 50, 100]).map((p) => (
              <button
                key={p}
                type="button"
                disabled={mode === 'give' && p > item.currentStock}
                onClick={() => setQty(p)}
                className={`min-h-[44px] rounded-xl text-base font-bold transition disabled:opacity-30 ${
                  qty === p ? 'bg-ink text-white' : 'bg-sunk hover:bg-rule'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {mode === 'receive' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-sm font-bold">Batch number</span>
                <input
                  value={batchNo}
                  onChange={(e) => setBatchNo(e.target.value)}
                  placeholder="On the box"
                  className="min-h-[48px] w-full rounded-xl border-2 border-rule bg-surface px-3 text-base focus:border-brand focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-bold">Expiry date</span>
                <input
                  type="date"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  aria-invalid={expiryBad}
                  className={`min-h-[48px] w-full rounded-xl border-2 bg-surface px-3 text-base focus:outline-none ${expiryBad ? 'border-crit' : 'border-rule focus:border-brand'}`}
                />
              </label>
              {expiryBad && <p className="col-span-2 text-sm font-bold text-crit">This date has passed. Do not accept expired stock.</p>}
            </div>
          )}

          {!giveDisabled && (
            <p className="text-center text-sm text-muted">
              After this: <strong className="text-ink">{Math.max(0, after)} {item.unit}</strong>
              {mode === 'give' && after <= item.reorderThreshold && (
                <span className="font-bold text-mod-ink"> · the coordinator will be alerted</span>
              )}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}

/* ───────────── Batches & expiry (PRD 5.3) ───────────── */

const BAND_STYLE = {
  expired: 'bg-crit text-white',
  30: 'bg-crit-soft text-crit-ink',
  60: 'bg-mod-soft text-mod-ink',
  90: 'bg-sunk text-muted',
} as const;

function expiryText(days: number) {
  if (days < 0) return 'Expired';
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires tomorrow';
  return `Expires in ${days} days`;
}

/** Shows the soonest expiry on an item when it falls inside 90 days. */
export function ExpiryTag({ item }: { item: InventoryItem }) {
  const first = sortBatches(item.batches ?? []).find((b) => b.quantity > 0);
  if (!first) return null;
  const band = expiryBand(first.expiryDate);
  if (band === null) return null;
  return <span className={`rounded-full px-2 py-0.5 font-bold ${BAND_STYLE[band]}`}>{expiryText(daysUntil(first.expiryDate))}</span>;
}

function BatchList({ item }: { item: InventoryItem }) {
  const batches = sortBatches(item.batches ?? []).filter((b) => b.quantity > 0);
  if (batches.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 text-sm font-bold text-muted">Batches, give out from the top first</h3>
      <ul className="divide-y divide-rule rounded-2xl border-2 border-rule">
        {batches.map((b) => {
          const band = expiryBand(b.expiryDate);
          const days = daysUntil(b.expiryDate);
          return (
            <li key={b.batchNo} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{b.batchNo}</span>
                <span className="text-xs text-muted">
                  Expires {new Date(b.expiryDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </span>
              {band !== null && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${BAND_STYLE[band]}`}>{days < 0 ? 'Expired' : `${days} days`}</span>}
              <span className="w-14 shrink-0 text-right text-base font-extrabold">{b.quantity}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────── Shared ───────────── */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
}) {
  return (
    <div className="relative grid rounded-2xl bg-surface p-1.5 shadow-[var(--shadow-card)]" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map(([v, label]) => {
        const on = value === v;
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(v)}
            className={`relative min-h-[44px] rounded-xl text-sm font-bold transition-colors ${on ? 'text-white' : 'text-muted hover:text-ink'}`}
          >
            {on && (
              <motion.span
                layoutId={`seg-${options.map((o) => o[0]).join('-')}`}
                className="absolute inset-0 rounded-xl bg-brand"
                transition={{ type: 'spring', damping: 30, stiffness: 400 }}
              />
            )}
            <span className="relative">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
