import { ReactNode, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertOctagon, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { Severity } from '../types';

/** PRD tiers: Red (emergency), Yellow (priority), Green (routine). */
export const SEVERITY_TEXT: Record<Severity, string> = {
  CRITICAL: 'Red',
  MODERATE: 'Yellow',
  ROUTINE: 'Green',
};

export const SEVERITY_MEANING: Record<Severity, string> = {
  CRITICAL: 'Emergency',
  MODERATE: 'Priority',
  ROUTINE: 'Routine',
};

export const SEVERITY_STYLE: Record<
  Severity,
  { solid: string; soft: string; bar: string; icon: typeof AlertOctagon; ring: string }
> = {
  CRITICAL: { solid: 'bg-crit text-white', soft: 'bg-crit-soft text-crit-ink', bar: 'bg-crit', icon: AlertOctagon, ring: 'ring-crit/30' },
  MODERATE: { solid: 'bg-mod text-ink', soft: 'bg-mod-soft text-mod-ink', bar: 'bg-mod', icon: AlertTriangle, ring: 'ring-mod/30' },
  ROUTINE: { solid: 'bg-ok text-white', soft: 'bg-ok-soft text-ok-ink', bar: 'bg-ok', icon: CheckCircle2, ring: 'ring-ok/30' },
};

export function SeverityPill({ severity, size = 'sm' }: { severity: Severity; size?: 'sm' | 'md' }) {
  const s = SEVERITY_STYLE[severity];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold ${s.soft} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.bar}`} aria-hidden="true" />
      {SEVERITY_TEXT[severity]} · {SEVERITY_MEANING[severity]}
    </span>
  );
}

/** Slides up from the bottom on phones, appears centred on wide screens. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
          <motion.div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className={`relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-surface shadow-[var(--shadow-sheet)] sm:rounded-3xl ${
              wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'
            }`}
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 32, stiffness: 340 }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-rule-strong sm:hidden" aria-hidden="true" />
            {title !== undefined && (
              <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-3 sm:pt-5">
                <div className="min-w-0 flex-1">{title}</div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="-mr-1 rounded-full p-2 text-muted transition hover:bg-sunk hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>
            {footer && <div className="border-t border-rule bg-surface px-5 py-4">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export type ToastTone = 'info' | 'warning' | 'critical' | 'success';

export function Toast({ message, tone, onDone }: { message: string | null; tone: ToastTone; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 4200);
    return () => clearTimeout(t);
  }, [message, onDone]);

  const dot =
    tone === 'critical' ? 'bg-crit' : tone === 'warning' ? 'bg-mod' : tone === 'success' ? 'bg-ok' : 'bg-brand-mid';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-4" aria-live="polite">
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ y: -24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -24, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-[var(--shadow-sheet)]"
          >
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
            <span>{message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Wraps a screen so switching tabs fades and lifts gently. */
export function Screen({ id, children }: { id: string; children: ReactNode }) {
  return (
    <motion.div
      key={id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}
