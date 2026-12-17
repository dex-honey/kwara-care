import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Minus,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Clinic, InventoryCategory, InventoryItem } from '../types';
import { getStockStatus } from '../engine/triageEngine';
import { stockBadgeClasses } from '../utils/formatters';

interface InventoryModuleProps {
  clinic: Clinic;
  items: InventoryItem[];
  highlightedItemId: string | null;
  onDispense: (itemId: string, quantity: number) => void;
  onRestock: (itemId: string, quantity: number) => void;
}

const CATEGORIES: ('All' | InventoryCategory)[] = [
  'All',
  'Essential Drug',
  'Maternal Health',
  'Vaccine',
  'Consumable',
];

export function InventoryModule({
  clinic,
  items,
  highlightedItemId,
  onDispense,
  onRestock,
}: InventoryModuleProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | InventoryCategory>('All');
  const [restockModalItem, setRestockModalItem] = useState<InventoryItem | null>(null);
  const [restockAmount, setRestockAmount] = useState('20');

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (category !== 'All' && item.category !== category) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.aliases.some((a) => a.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const rank = { CRITICAL: 0, LOW: 1, HEALTHY: 2 };
        const diff = rank[getStockStatus(a)] - rank[getStockStatus(b)];
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name);
      });
  }, [category, items, search]);

  const handleConfirmRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockModalItem) return;
    const qty = parseInt(restockAmount, 10);
    if (!Number.isNaN(qty) && qty > 0) {
      onRestock(restockModalItem.id, qty);
      setRestockModalItem(null);
      setRestockAmount('20');
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      {/* Header & Filters */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Essential Drugs &amp; Vaccine Stock — {clinic.name}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Dropping at or below reorder threshold auto-triggers a State Coordinator alert &amp; spoken warning.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter medicine or vaccine..."
              className="min-h-[40px] w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none sm:w-56"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition ${
                  category === cat
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="mt-4 hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-500">
              <th className="py-3 pr-4">Item &amp; Category</th>
              <th className="px-3 py-3">Current Stock</th>
              <th className="px-3 py-3">Threshold</th>
              <th className="px-3 py-3">Expiry</th>
              <th className="px-3 py-3">Status</th>
              <th className="py-3 pl-3 text-right">Quick Dispense / Restock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredItems.map((item) => {
              const status = getStockStatus(item);
              const pct = Math.min(100, Math.round((item.currentStock / item.maxStock) * 100));
              const isHighlighted = highlightedItemId === item.id;
              return (
                <tr
                  key={item.id}
                  className={`transition ${
                    isHighlighted
                      ? 'bg-teal-50/80'
                      : status === 'CRITICAL'
                        ? 'bg-red-50/40'
                        : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="py-3.5 pr-4">
                    <p className="font-bold text-slate-900">{item.name}</p>
                    <span className="text-xs font-medium text-slate-500">{item.category}</span>
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`text-base font-extrabold tabular-nums ${
                          status === 'CRITICAL'
                            ? 'text-red-700'
                            : status === 'LOW'
                              ? 'text-amber-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {item.currentStock}
                      </span>
                      <span className="text-xs text-slate-500">{item.unit}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${
                          status === 'CRITICAL'
                            ? 'bg-red-600'
                            : status === 'LOW'
                              ? 'bg-amber-500'
                              : 'bg-emerald-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3.5 font-mono text-xs font-semibold text-slate-600">
                    {item.reorderThreshold} {item.unit}
                  </td>
                  <td className="px-3 py-3.5 font-mono text-xs text-slate-600">
                    {item.expiryDate}
                  </td>
                  <td className="px-3 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${stockBadgeClasses(
                        status
                      )}`}
                    >
                      {status === 'CRITICAL' && <AlertTriangle className="h-3 w-3" />}
                      {status === 'CRITICAL'
                        ? 'Critical / Stock-Out'
                        : status === 'LOW'
                          ? 'Low Stock'
                          : 'Healthy'}
                    </span>
                  </td>
                  <td className="py-3.5 pl-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={item.currentStock === 0}
                        onClick={() => onDispense(item.id, 1)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />1
                      </button>
                      <button
                        type="button"
                        disabled={item.currentStock === 0}
                        onClick={() => onDispense(item.id, 5)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />5
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRestockModalItem(item);
                          setRestockAmount('20');
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-teal-700 px-3 text-xs font-bold text-white transition hover:bg-teal-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Restock
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="mt-4 space-y-3 md:hidden">
        {filteredItems.map((item) => {
          const status = getStockStatus(item);
          const pct = Math.min(100, Math.round((item.currentStock / item.maxStock) * 100));
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3.5 ${
                highlightedItemId === item.id
                  ? 'border-teal-500 bg-teal-50/60'
                  : status === 'CRITICAL'
                    ? 'border-red-300 bg-red-50/40'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {item.category} &bull; Exp {item.expiryDate}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold ${stockBadgeClasses(
                    status
                  )}`}
                >
                  {status === 'CRITICAL' ? 'Stock-Out' : status === 'LOW' ? 'Low' : 'Healthy'}
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  {item.currentStock} {item.unit}{' '}
                  <span className="font-normal text-slate-500">
                    (threshold: {item.reorderThreshold})
                  </span>
                </span>
                <span className="font-mono text-slate-500">{pct}%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full ${
                    status === 'CRITICAL'
                      ? 'bg-red-600'
                      : status === 'LOW'
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={item.currentStock === 0}
                  onClick={() => onDispense(item.id, 1)}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 disabled:opacity-40"
                >
                  -1 Dispense
                </button>
                <button
                  type="button"
                  disabled={item.currentStock === 0}
                  onClick={() => onDispense(item.id, 5)}
                  className="min-h-[42px] rounded-xl border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900 disabled:opacity-40"
                >
                  -5 Dispense
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRestockModalItem(item);
                    setRestockAmount('20');
                  }}
                  className="min-h-[42px] rounded-xl bg-teal-700 text-xs font-bold text-white"
                >
                  + Restock
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Restock Modal */}
      {restockModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restock-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="restock-modal-title" className="text-base font-bold text-slate-900">
                  Log Incoming Restock
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">{restockModalItem.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setRestockModalItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRestock} className="mt-4 space-y-4">
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                Current Balance:{' '}
                <strong className="font-bold text-slate-900">
                  {restockModalItem.currentStock} {restockModalItem.unit}
                </strong>{' '}
                &bull; Reorder Threshold: {restockModalItem.reorderThreshold} {restockModalItem.unit}
              </div>

              <div>
                <label
                  htmlFor="restock-qty"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-600"
                >
                  Quantity Received ({restockModalItem.unit})
                </label>
                <input
                  id="restock-qty"
                  type="number"
                  min="1"
                  max="500"
                  required
                  value={restockAmount}
                  onChange={(e) => setRestockAmount(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-base font-bold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                <div className="mt-2 flex gap-2">
                  {[10, 20, 30, 50].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRestockAmount(String(preset))}
                      className="flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      +{preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRestockModalItem(null)}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800"
                >
                  Confirm Restock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
