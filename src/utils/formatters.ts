import { AlertStatus, Severity, StockStatus } from '../types';

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `at ${formatTimeClock(iso)}`;
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}

export function formatTimeClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-NG', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const SEVERITY_LABEL: Record<Severity, string> = {
  CRITICAL: 'Red: Emergency',
  MODERATE: 'Yellow: Priority',
  ROUTINE: 'Green: Routine',
};

/** Solid block used as the leading marker of a patient row. */
export function severityBlockClasses(severity: Severity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-crit text-white';
    case 'MODERATE':
      return 'bg-mod text-mod-ink';
    case 'ROUTINE':
      return 'bg-ok text-white';
  }
}

/** Quiet tinted tag, for places where a solid block would shout. */
export function severityBadgeClasses(severity: Severity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-crit-soft text-crit-ink';
    case 'MODERATE':
      return 'bg-mod-soft text-mod-ink';
    case 'ROUTINE':
      return 'bg-ok-soft text-ok-ink';
  }
}

export const STOCK_LABEL: Record<StockStatus, string> = {
  CRITICAL: 'Out of stock',
  LOW: 'Low',
  HEALTHY: 'In stock',
};

export function stockTextClasses(status: StockStatus): string {
  switch (status) {
    case 'CRITICAL':
      return 'text-crit-ink';
    case 'LOW':
      return 'text-mod-ink';
    case 'HEALTHY':
      return 'text-ink';
  }
}

export function stockBarClasses(status: StockStatus): string {
  switch (status) {
    case 'CRITICAL':
      return 'bg-crit';
    case 'LOW':
      return 'bg-mod';
    case 'HEALTHY':
      return 'bg-ok';
  }
}

export function stockBadgeClasses(status: StockStatus): string {
  switch (status) {
    case 'CRITICAL':
      return 'bg-crit-soft text-crit-ink';
    case 'LOW':
      return 'bg-mod-soft text-mod-ink';
    case 'HEALTHY':
      return 'bg-ok-soft text-ok-ink';
  }
}

export function alertStatusClasses(status: AlertStatus): string {
  switch (status) {
    case 'Active':
      return 'bg-crit-soft text-crit-ink';
    case 'Acknowledged':
      return 'bg-mod-soft text-mod-ink';
    case 'Restock Dispatched':
      return 'bg-act-soft text-act';
    case 'Resolved':
      return 'bg-ok-soft text-ok-ink';
  }
}
