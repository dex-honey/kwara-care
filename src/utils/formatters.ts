import { AlertStatus, Severity, StockStatus } from '../types';

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}

export function formatTimeClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-NG', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function severityBadgeClasses(severity: Severity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-red-100 text-red-800 border-red-300';
    case 'MODERATE':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'ROUTINE':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
}

export function stockBadgeClasses(status: StockStatus): string {
  switch (status) {
    case 'CRITICAL':
      return 'bg-red-100 text-red-800 border-red-300';
    case 'LOW':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'HEALTHY':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
}

export function alertStatusClasses(status: AlertStatus): string {
  switch (status) {
    case 'Active':
      return 'bg-red-100 text-red-800 border-red-300';
    case 'Acknowledged':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'Restock Dispatched':
      return 'bg-sky-100 text-sky-800 border-sky-300';
    case 'Resolved':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
}
