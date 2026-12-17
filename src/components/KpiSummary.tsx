import { AlertOctagon, AlertTriangle, PackageX, Users } from 'lucide-react';

interface KpiSummaryProps {
  scopeLabel: string;
  triagedToday: number;
  highRiskReferrals: number;
  lowStockItems: number;
  criticalStockOuts: number;
  onCardClick?: (section: 'triage' | 'stock' | 'alerts') => void;
}

export function KpiSummary({
  scopeLabel,
  triagedToday,
  highRiskReferrals,
  lowStockItems,
  criticalStockOuts,
  onCardClick,
}: KpiSummaryProps) {
  const cards = [
    {
      label: 'Patients Triaged Today',
      value: triagedToday,
      sub: scopeLabel,
      icon: Users,
      accent: 'text-teal-700 bg-teal-50 border-teal-200',
      valueColor: 'text-slate-900',
      target: 'triage' as const,
    },
    {
      label: 'High-Risk / Urgent Referrals',
      value: highRiskReferrals,
      sub: highRiskReferrals > 0 ? 'Immediate clinical escalation' : 'No critical escalations',
      icon: AlertOctagon,
      accent:
        highRiskReferrals > 0
          ? 'text-red-700 bg-red-50 border-red-200'
          : 'text-emerald-700 bg-emerald-50 border-emerald-200',
      valueColor: highRiskReferrals > 0 ? 'text-red-700' : 'text-emerald-700',
      target: 'triage' as const,
    },
    {
      label: 'Low-Stock Items',
      value: lowStockItems,
      sub: 'At or below reorder threshold',
      icon: AlertTriangle,
      accent:
        lowStockItems > 0
          ? 'text-amber-700 bg-amber-50 border-amber-200'
          : 'text-emerald-700 bg-emerald-50 border-emerald-200',
      valueColor: lowStockItems > 0 ? 'text-amber-700' : 'text-emerald-700',
      target: 'stock' as const,
    },
    {
      label: 'Critical Stock-Outs',
      value: criticalStockOuts,
      sub: criticalStockOuts > 0 ? 'Zero units remaining' : 'All essential items in stock',
      icon: PackageX,
      accent:
        criticalStockOuts > 0
          ? 'text-red-700 bg-red-50 border-red-200'
          : 'text-emerald-700 bg-emerald-50 border-emerald-200',
      valueColor: criticalStockOuts > 0 ? 'text-red-700' : 'text-emerald-700',
      target: 'alerts' as const,
    },
  ];

  return (
    <section aria-label="Key Performance Metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.label}
            type="button"
            onClick={() => onCardClick?.(card.target)}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-teal-300 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 sm:text-sm">
                {card.label}
              </span>
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${card.accent}`}
              >
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
            </div>
            <div className="mt-3">
              <p className={`text-2xl font-extrabold tabular-nums sm:text-3xl ${card.valueColor}`}>
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500 sm:text-xs">
                {card.sub}
              </p>
            </div>
          </button>
        );
      })}
    </section>
  );
}
