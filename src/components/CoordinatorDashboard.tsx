import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Filter,
  Truck,
} from 'lucide-react';
import {
  AlertRecord,
  AlertStatus,
  AlertType,
  Clinic,
  InventoryItem,
  TriageRecord,
} from '../types';
import { getStockStatus } from '../engine/triageEngine';
import { alertStatusClasses, formatRelativeTime } from '../utils/formatters';

interface CoordinatorDashboardProps {
  clinics: Clinic[];
  alerts: AlertRecord[];
  inventory: InventoryItem[];
  triageRecords: TriageRecord[];
  onApproveDispatch: (alert: AlertRecord) => void;
  onAcknowledgeAlert: (alert: AlertRecord) => void;
  onResolveAlert: (alert: AlertRecord) => void;
}

export function CoordinatorDashboard({
  clinics,
  alerts,
  inventory,
  triageRecords,
  onApproveDispatch,
  onAcknowledgeAlert,
  onResolveAlert,
}: CoordinatorDashboardProps) {
  const [lgaFilter, setLgaFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'STOCK' | 'REFERRAL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AlertStatus>('ALL');
  const [expandedTrailId, setExpandedTrailId] = useState<string | null>(null);

  const lgas = useMemo(
    () => Array.from(new Set(clinics.map((c) => c.lga))).sort(),
    [clinics]
  );

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      if (lgaFilter !== 'ALL' && alert.lga !== lgaFilter) return false;
      if (
        typeFilter === 'STOCK' &&
        alert.type !== 'STOCK_OUT' &&
        alert.type !== 'LOW_STOCK'
      ) {
        return false;
      }
      if (
        typeFilter === 'REFERRAL' &&
        alert.type !== 'CRITICAL_TRIAGE' &&
        alert.type !== 'REFERRAL_SPIKE'
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && alert.status !== statusFilter) return false;
      return true;
    });
  }, [alerts, lgaFilter, statusFilter, typeFilter]);

  // Visual breakdown 1: Stock health per clinic
  const clinicStockStats = useMemo(() => {
    return clinics.map((clinic) => {
      const items = inventory.filter((i) => i.clinicId === clinic.id);
      const total = items.length || 1;
      const healthy = items.filter((i) => getStockStatus(i) === 'HEALTHY').length;
      const low = items.filter((i) => getStockStatus(i) === 'LOW').length;
      const critical = items.filter((i) => getStockStatus(i) === 'CRITICAL').length;
      return {
        clinic,
        total,
        healthy,
        low,
        critical,
        healthyPct: Math.round((healthy / total) * 100),
        lowPct: Math.round((low / total) * 100),
        criticalPct: Math.round((critical / total) * 100),
      };
    });
  }, [clinics, inventory]);

  // Visual breakdown 2: Triage severity distribution across state
  const triageBreakdown = useMemo(() => {
    const total = triageRecords.length || 1;
    const critical = triageRecords.filter((t) => t.result.severity === 'CRITICAL').length;
    const moderate = triageRecords.filter((t) => t.result.severity === 'MODERATE').length;
    const routine = triageRecords.filter((t) => t.result.severity === 'ROUTINE').length;
    return {
      total: triageRecords.length,
      items: [
        {
          label: 'CRITICAL (Immediate Referral)',
          count: critical,
          pct: Math.round((critical / total) * 100),
          barClass: 'bg-red-600',
          textClass: 'text-red-700',
        },
        {
          label: 'MODERATE (Priority Review)',
          count: moderate,
          pct: Math.round((moderate / total) * 100),
          barClass: 'bg-amber-500',
          textClass: 'text-amber-700',
        },
        {
          label: 'ROUTINE (Outpatient Care)',
          count: routine,
          pct: Math.round((routine / total) * 100),
          barClass: 'bg-emerald-600',
          textClass: 'text-emerald-700',
        },
      ],
    };
  }, [triageRecords]);

  const alertTypeLabel = (type: AlertType) => {
    switch (type) {
      case 'STOCK_OUT':
        return 'Stock-Out';
      case 'LOW_STOCK':
        return 'Low Stock';
      case 'CRITICAL_TRIAGE':
        return 'Critical Referral';
      case 'REFERRAL_SPIKE':
        return 'Referral Spike';
    }
  };

  return (
    <div className="space-y-6">
      {/* Visual Breakdowns Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Clinic Stock Health Bar Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-teal-700" />
              <h2 className="text-base font-bold text-slate-900">
                Essential Stock Health Across Kwara PHCs
              </h2>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Healthy
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Low
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Out
              </span>
            </div>
          </div>

          <div className="mt-4 space-y-3.5">
            {clinicStockStats.map((row) => (
              <div key={row.clinic.id}>
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-900">{row.clinic.name}</span>
                    <span className="ml-1.5 text-slate-500">({row.clinic.lga} LGA)</span>
                  </div>
                  <div className="font-mono text-[11px] font-semibold text-slate-600">
                    <span className="text-emerald-700">{row.healthy} OK</span>
                    {' · '}
                    <span className="text-amber-700">{row.low} Low</span>
                    {' · '}
                    <span className={row.critical > 0 ? 'font-bold text-red-700' : 'text-slate-400'}>
                      {row.critical} Out
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  {row.healthy > 0 && (
                    <div
                      className="bg-emerald-500 transition-all"
                      style={{ width: `${row.healthyPct}%` }}
                      title={`${row.healthy} Healthy`}
                    />
                  )}
                  {row.low > 0 && (
                    <div
                      className="bg-amber-400 transition-all"
                      style={{ width: `${row.lowPct}%` }}
                      title={`${row.low} Low Stock`}
                    />
                  )}
                  {row.critical > 0 && (
                    <div
                      className="bg-red-600 transition-all"
                      style={{ width: `${row.criticalPct}%` }}
                      title={`${row.critical} Stock-Outs`}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* State-Wide Triage Severity Distribution */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              State-Wide Triage Distribution
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {triageBreakdown.total} Cases Today
            </span>
          </div>

          <div className="mt-4 space-y-4">
            {triageBreakdown.items.map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700">{item.label}</span>
                  <span className={`font-mono font-bold ${item.textClass}`}>
                    {item.count} ({item.pct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${item.barClass}`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl border border-teal-100 bg-teal-50/70 p-3 text-xs text-teal-900">
            <strong>Voice Tip:</strong> Ask <em>&ldquo;Which clinics have stock-outs?&rdquo;</em> or{' '}
            <em>&ldquo;Approve dispatch for Kosubosu PHC&rdquo;</em> using the Voice Assistant below.
          </div>
        </section>
      </div>

      {/* Filterable Active Alerts Command Center */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Kwara State PHC Escalations &amp; Stock-Out Command Center
            </h2>
            <p className="text-xs text-slate-500">
              Approve emergency dispatches or acknowledge high-risk referrals across all monitored LGAs.
            </p>
          </div>

          {/* Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400" />
            <select
              aria-label="Filter alerts by LGA"
              value={lgaFilter}
              onChange={(e) => setLgaFilter(e.target.value)}
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="ALL">All Kwara LGAs</option>
              {lgas.map((lga) => (
                <option key={lga} value={lga}>
                  {lga} LGA
                </option>
              ))}
            </select>

            <select
              aria-label="Filter alerts by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'STOCK' | 'REFERRAL')}
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="ALL">All Alert Types</option>
              <option value="STOCK">Stock-Outs &amp; Low Stock</option>
              <option value="REFERRAL">High-Risk Referrals</option>
            </select>

            <select
              aria-label="Filter alerts by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AlertStatus)}
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Acknowledged">Acknowledged</option>
              <option value="Restock Dispatched">Restock Dispatched</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        </div>

        {filteredAlerts.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No alerts match the current filter selection.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredAlerts.map((alert) => {
              const isStockAlert = alert.type === 'STOCK_OUT' || alert.type === 'LOW_STOCK';
              const trailOpen = expandedTrailId === alert.id;
              return (
                <article
                  key={alert.id}
                  className={`rounded-xl border p-4 transition ${
                    alert.status === 'Resolved'
                      ? 'border-slate-200 bg-slate-50/70 opacity-85'
                      : alert.severity === 'CRITICAL'
                        ? 'border-red-200 bg-red-50/35'
                        : 'border-amber-200 bg-amber-50/35'
                  }`}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          alert.severity === 'CRITICAL'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {alert.severity === 'CRITICAL' ? (
                          <AlertOctagon className="h-5 w-5" />
                        ) : (
                          <AlertTriangle className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase ${alertStatusClasses(
                              alert.status
                            )}`}
                          >
                            {alert.status}
                          </span>
                          <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            {alert.lga} LGA
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200">
                            {alertTypeLabel(alert.type)}
                          </span>
                          <span className="text-xs font-semibold text-slate-600">
                            {alert.clinicName}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            &bull; {formatRelativeTime(alert.updatedAt)}
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-extrabold text-slate-900 sm:text-base">
                          {alert.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-700 sm:text-sm">{alert.message}</p>
                      </div>
                    </div>

                    {/* Coordinator Actions */}
                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      {isStockAlert &&
                        alert.status !== 'Restock Dispatched' &&
                        alert.status !== 'Resolved' && (
                          <button
                            type="button"
                            onClick={() => onApproveDispatch(alert)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-800"
                          >
                            <Truck className="h-4 w-4" />
                            <span>Approve Dispatch</span>
                          </button>
                        )}
                      {alert.status === 'Active' && (
                        <button
                          type="button"
                          onClick={() => onAcknowledgeAlert(alert)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
                        >
                          Acknowledge
                        </button>
                      )}
                      {alert.status !== 'Resolved' && (
                        <button
                          type="button"
                          onClick={() => onResolveAlert(alert)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Resolve</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedTrailId(trailOpen ? null : alert.id)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <span>Trail ({alert.trail.length})</span>
                        {trailOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expandable Activity Trail */}
                  {trailOpen && (
                    <div className="mt-3 border-t border-slate-200/80 pt-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Activity &amp; Audit Trail
                      </p>
                      <ul className="mt-1.5 space-y-1.5">
                        {alert.trail.map((entry, idx) => (
                          <li
                            key={idx}
                            className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-white/80 px-3 py-1.5 text-xs ring-1 ring-slate-200/70"
                          >
                            <span>
                              <strong className="font-bold text-slate-900">{entry.actor}:</strong>{' '}
                              <span className="text-slate-700">{entry.action}</span>
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {formatRelativeTime(entry.timestamp)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
