import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertRecord,
  DispensedItem,
  InventoryItem,
  StockBatch,
  KwaraCareState,
  OutbreakNotice,
  TriageInput,
  TriageRecord,
  TriageStatus,
  UserRole,
} from '../types';
import { createSeedState } from '../data/seedData';
import { evaluateTriage, getStockStatus } from '../engine/triageEngine';
import { addDays, earliestExpiry, mergeBatches, takeFefo } from '../engine/stock';

// v2 adds stock batches, extra clinics and dispensed items
const STORAGE_KEY = 'kwaracare_triage_stock_v2';
const SYNC_KEY = 'kwaracare_pending_sync';

function loadInitialState(): KwaraCareState {
  if (typeof window === 'undefined') return createSeedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as KwaraCareState;
    if (
      parsed &&
      Array.isArray(parsed.clinics) &&
      parsed.clinics.length > 0 &&
      Array.isArray(parsed.inventory) &&
      Array.isArray(parsed.triageRecords) &&
      Array.isArray(parsed.alerts)
    ) {
      return parsed;
    }
  } catch {
    // corrupted storage -> fall back to clean seed
  }
  return createSeedState();
}

export interface StockAdjustmentOutcome {
  item: InventoryItem;
  previousStock: number;
  newStock: number;
  triggeredAlert: AlertRecord | null;
}

export function useKwaraCareStore() {
  const [state, setState] = useState<KwaraCareState>(loadInitialState);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Persist to localStorage on every state update
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Offline queue. There is no server yet, so "sync" is simulated: changes made
  // while offline are counted, and cleared a moment after the connection returns.
  const [pendingSync, setPendingSync] = useState<number>(() => Number(localStorage.getItem(SYNC_KEY) ?? 0) || 0);
  const [syncing, setSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<{ count: number; at: number } | null>(null);
  const lastChangeAt = useRef(0);
  // Only real data changes count, not which clinic or role is on screen
  const dataKey = JSON.stringify([state.triageRecords, state.inventory, state.alerts, state.outbreakNotices ?? []]);
  const lastDataKey = useRef(dataKey);

  useEffect(() => {
    if (dataKey === lastDataKey.current) return;
    lastDataKey.current = dataKey;
    if (!navigator.onLine) {
      // One action can touch stock and alerts in quick succession: count it once
      const now = Date.now();
      if (now - lastChangeAt.current > 500) setPendingSync((n) => n + 1);
      lastChangeAt.current = now;
    }
  }, [dataKey]);

  useEffect(() => {
    localStorage.setItem(SYNC_KEY, String(pendingSync));
  }, [pendingSync]);

  useEffect(() => {
    if (!isOnline || pendingSync === 0) return;
    setSyncing(true);
    const t = window.setTimeout(() => {
      setLastSynced({ count: pendingSync, at: Date.now() });
      setPendingSync(0);
      setSyncing(false);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [isOnline, pendingSync]);

  // Monitor browser online/offline state
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const selectedClinic = useMemo(
    () => state.clinics.find((c) => c.id === state.selectedClinicId) ?? state.clinics[0],
    [state.clinics, state.selectedClinicId]
  );

  const clinicTriageRecords = useMemo(
    () => state.triageRecords.filter((t) => t.clinicId === state.selectedClinicId),
    [state.triageRecords, state.selectedClinicId]
  );

  const clinicInventory = useMemo(
    () => state.inventory.filter((i) => i.clinicId === state.selectedClinicId),
    [state.inventory, state.selectedClinicId]
  );

  const setRole = useCallback((role: UserRole) => {
    setState((prev) => ({ ...prev, role }));
  }, []);

  const setSelectedClinicId = useCallback((clinicId: string) => {
    setState((prev) => ({ ...prev, selectedClinicId: clinicId }));
  }, []);

  const addTriageRecord = useCallback(
    (input: TriageInput, loggedVia: 'touch' | 'voice' = 'touch'): TriageRecord => {
      const clinic = state.clinics.find((c) => c.id === state.selectedClinicId) ?? state.clinics[0];
      const result = evaluateTriage(input, clinic);
      const now = new Date().toISOString();
      const countForClinic = state.triageRecords.filter((t) => t.clinicId === clinic.id).length + 1;

      const record: TriageRecord = {
        id: `tri-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        clinicId: clinic.id,
        patientLabel: input.patientLabel?.trim() || `Patient #${100 + countForClinic}`,
        ageGroup: input.ageGroup,
        sex: input.sex,
        symptoms: input.symptoms,
        vitals: input.vitals,
        notes: input.notes.trim(),
        result,
        status: 'Waiting',
        createdAt: now,
        loggedVia,
      };

      setState((prev) => {
        const nextTriage = [record, ...prev.triageRecords];
        let nextAlerts = prev.alerts;

        if (result.severity === 'CRITICAL') {
          const criticalAlert: AlertRecord = {
            id: `alt-tri-${Date.now()}`,
            clinicId: clinic.id,
            clinicName: clinic.name,
            lga: clinic.lga,
            type: 'CRITICAL_TRIAGE',
            severity: 'CRITICAL',
            title: `Critical Referral: ${record.patientLabel}`,
            message: `${result.summary} Recommended transfer to ${clinic.referralHospital}.`,
            triageId: record.id,
            status: 'Active',
            createdAt: now,
            updatedAt: now,
            trail: [
              {
                timestamp: now,
                actor: loggedVia === 'voice' ? `${clinic.leadNurse} (Voice AI)` : clinic.leadNurse,
                action: 'Logged CRITICAL triage case and escalated to State Coordinator.',
              },
            ],
          };
          nextAlerts = [criticalAlert, ...nextAlerts];

          // Also check if clinic now has >= 2 critical cases today and doesn't already have an active spike alert
          const clinicCriticalCount = nextTriage.filter(
            (t) => t.clinicId === clinic.id && t.result.severity === 'CRITICAL'
          ).length;
          const hasActiveSpike = nextAlerts.some(
            (a) => a.clinicId === clinic.id && a.type === 'REFERRAL_SPIKE' && a.status !== 'Resolved'
          );
          if (clinicCriticalCount >= 2 && !hasActiveSpike) {
            nextAlerts = [
              {
                id: `alt-spike-${Date.now()}`,
                clinicId: clinic.id,
                clinicName: clinic.name,
                lga: clinic.lga,
                type: 'REFERRAL_SPIKE',
                severity: 'CRITICAL',
                title: `High-Risk Referral Spike at ${clinic.name}`,
                message: `${clinicCriticalCount} CRITICAL cases logged today at ${clinic.name} (${clinic.lga} LGA). Coordinate emergency ambulance/referral capacity at ${clinic.referralHospital}.`,
                status: 'Active',
                createdAt: now,
                updatedAt: now,
                trail: [
                  {
                    timestamp: now,
                    actor: 'KwaraCare Triage Monitor',
                    action: `Auto-flagged referral spike (${clinicCriticalCount} critical patients today).`,
                  },
                ],
              },
              ...nextAlerts,
            ];
          }
        }

        return {
          ...prev,
          triageRecords: nextTriage,
          alerts: nextAlerts,
        };
      });

      return record;
    },
    [state.clinics, state.selectedClinicId, state.triageRecords]
  );

  const updateTriageStatus = useCallback((recordId: string, status: TriageStatus) => {
    setState((prev) => ({
      ...prev,
      triageRecords: prev.triageRecords.map((r) => (r.id === recordId ? { ...r, status } : r)),
    }));
  }, []);

  const adjustStock = useCallback(
    (itemId: string, delta: number, actorLabel?: string, incoming?: StockBatch[]): StockAdjustmentOutcome | null => {
      const target = state.inventory.find((i) => i.id === itemId);
      if (!target) return null;

      const clinic = state.clinics.find((c) => c.id === target.clinicId);
      const previousStock = target.currentStock;
      const newStock = Math.max(0, previousStock + delta);
      const now = new Date().toISOString();

      // Batches: give out first-expiry-first-out; deliveries arrive as new batches
      const batches =
        delta < 0
          ? takeFefo(target.batches ?? [], previousStock - newStock).remaining
          : mergeBatches(
              target.batches ?? [],
              incoming ?? [{ batchNo: `RCV-${now.slice(2, 10).replace(/-/g, '')}`, quantity: delta, expiryDate: addDays(365) }]
            );

      const updatedItem: InventoryItem = {
        ...target,
        currentStock: newStock,
        batches,
        expiryDate: earliestExpiry(batches, target.expiryDate),
        lastUpdated: now,
      };

      const nextStatus = getStockStatus(updatedItem);
      let triggeredAlert: AlertRecord | null = null;

      if (delta < 0 && (nextStatus === 'LOW' || nextStatus === 'CRITICAL') && clinic) {
        triggeredAlert = {
          id: `alt-stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          clinicId: clinic.id,
          clinicName: clinic.name,
          lga: clinic.lga,
          type: nextStatus === 'CRITICAL' ? 'STOCK_OUT' : 'LOW_STOCK',
          severity: nextStatus === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
          title:
            nextStatus === 'CRITICAL'
              ? `Critical Stock-Out: ${target.name}`
              : `Low Stock: ${target.name}`,
          message:
            nextStatus === 'CRITICAL'
              ? `${target.name} has hit 0 ${target.unit} at ${clinic.name} (reorder threshold: ${target.reorderThreshold}). Immediate resupply needed.`
              : `${target.name} dropped to ${newStock} ${target.unit} at ${clinic.name} (below reorder threshold of ${target.reorderThreshold}).`,
          itemId: target.id,
          itemName: target.name,
          status: 'Active',
          createdAt: now,
          updatedAt: now,
          trail: [
            {
              timestamp: now,
              actor: actorLabel ?? clinic.leadNurse,
              action: `Dispensed ${Math.abs(delta)} ${target.unit}; remaining stock: ${newStock} ${target.unit}.`,
            },
          ],
        };
      }

      setState((prev) => {
        const nextInventory = prev.inventory.map((item) =>
          item.id === itemId ? updatedItem : item
        );

        let nextAlerts = prev.alerts;

        if (triggeredAlert) {
          // Update existing open alert for this same item or insert new one
          const existingIdx = nextAlerts.findIndex(
            (a) =>
              a.itemId === itemId &&
              (a.type === 'LOW_STOCK' || a.type === 'STOCK_OUT') &&
              a.status !== 'Resolved'
          );
          if (existingIdx >= 0) {
            const existing = nextAlerts[existingIdx];
            const merged: AlertRecord = {
              ...existing,
              type: triggeredAlert.type,
              severity: triggeredAlert.severity,
              title: triggeredAlert.title,
              message: triggeredAlert.message,
              status: existing.status === 'Restock Dispatched' ? 'Restock Dispatched' : 'Active',
              updatedAt: now,
              trail: [triggeredAlert.trail[0], ...existing.trail],
            };
            nextAlerts = [
              merged,
              ...nextAlerts.filter((_, idx) => idx !== existingIdx),
            ];
          } else {
            nextAlerts = [triggeredAlert, ...nextAlerts];
          }
        } else if (delta > 0 && nextStatus === 'HEALTHY') {
          // Resolve any open stock alerts for this item when restocked above threshold
          nextAlerts = nextAlerts.map((a) => {
            if (
              a.itemId === itemId &&
              (a.type === 'LOW_STOCK' || a.type === 'STOCK_OUT') &&
              a.status !== 'Resolved'
            ) {
              return {
                ...a,
                status: 'Resolved',
                updatedAt: now,
                trail: [
                  {
                    timestamp: now,
                    actor: actorLabel ?? clinic?.leadNurse ?? 'Clinic Staff',
                    action: `Restocked +${delta} ${target.unit} (now ${newStock} ${target.unit}). Alert auto-resolved.`,
                  },
                  ...a.trail,
                ],
              };
            }
            return a;
          });
        }

        return {
          ...prev,
          inventory: nextInventory,
          alerts: nextAlerts,
        };
      });

      return {
        item: updatedItem,
        previousStock,
        newStock,
        triggeredAlert,
      };
    },
    [state.clinics, state.inventory]
  );

  const updateAlertStatus = useCallback(
    (
      alertId: string,
      status: AlertRecord['status'],
      actor: string,
      actionNote: string
    ) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) =>
          a.id === alertId
            ? {
                ...a,
                status,
                updatedAt: now,
                trail: [{ timestamp: now, actor, action: actionNote }, ...a.trail],
              }
            : a
        ),
      }));
    },
    []
  );

  const approveDispatchForClinic = useCallback(
    (clinicId: string, actor = 'State Health Coordinator'): AlertRecord[] => {
      const now = new Date().toISOString();
      const matching = state.alerts.filter(
        (a) =>
          a.clinicId === clinicId &&
          (a.type === 'STOCK_OUT' || a.type === 'LOW_STOCK') &&
          (a.status === 'Active' || a.status === 'Acknowledged')
      );
      if (matching.length === 0) return [];

      const matchingIds = new Set(matching.map((m) => m.id));
      setState((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) =>
          matchingIds.has(a.id)
            ? {
                ...a,
                status: 'Restock Dispatched',
                updatedAt: now,
                trail: [
                  {
                    timestamp: now,
                    actor,
                    action: 'Approved emergency restock dispatch from Kwara State Central Medical Store.',
                  },
                  ...a.trail,
                ],
              }
            : a
        ),
      }));
      return matching;
    },
    [state.alerts]
  );

  /** Record medicines given during a visit (stock is deducted separately with adjustStock). */
  const recordDispensed = useCallback((recordId: string, items: DispensedItem[]) => {
    setState((prev) => ({
      ...prev,
      triageRecords: prev.triageRecords.map((r) =>
        r.id === recordId ? { ...r, dispensed: [...(r.dispensed ?? []), ...items] } : r
      ),
    }));
  }, []);

  const sendOutbreakNotice = useCallback((notice: Omit<OutbreakNotice, 'id' | 'sentAt'>) => {
    setState((prev) => ({
      ...prev,
      outbreakNotices: [
        { ...notice, id: `ob-${Date.now()}`, sentAt: new Date().toISOString() },
        ...(prev.outbreakNotices ?? []).filter((n) => !(n.lga === notice.lga && n.syndrome === notice.syndrome)),
      ],
    }));
  }, []);

  /** Move stock between clinics, keeping the batches (oldest first) with it. */
  const transferStock = useCallback(
    (fromItemId: string, toItemId: string, quantity: number, actor: string) => {
      const source = state.inventory.find((i) => i.id === fromItemId);
      if (!source || quantity <= 0) return null;
      const qty = Math.min(quantity, source.currentStock);
      const { taken } = takeFefo(source.batches ?? [], qty);
      const out = adjustStock(fromItemId, -qty, actor);
      const into = adjustStock(toItemId, qty, actor, taken);
      return out && into ? { quantity: qty, from: out, to: into } : null;
    },
    [state.inventory, adjustStock]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  return {
    state,
    isOnline,
    pendingSync,
    syncing,
    lastSynced,
    sendOutbreakNotice,
    selectedClinic,
    clinicTriageRecords,
    clinicInventory,
    setRole,
    setSelectedClinicId,
    addTriageRecord,
    updateTriageStatus,
    adjustStock,
    updateAlertStatus,
    approveDispatchForClinic,
    recordDispensed,
    transferStock,
    resetDemoData,
  };
}
