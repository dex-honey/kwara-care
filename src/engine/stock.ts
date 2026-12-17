import { Clinic, InventoryItem, StockBatch, SymptomId, TriageRecord } from '../types';
import { getStockStatus } from './triageEngine';

const DAY = 86_400_000;

export function itemKey(item: Pick<InventoryItem, 'id' | 'clinicId'>) {
  return item.id.slice(item.clinicId.length + 1);
}

export function daysUntil(date: string, now = Date.now()) {
  return Math.ceil((new Date(date).getTime() - now) / DAY);
}

export function addDays(days: number, from = Date.now()) {
  return new Date(from + days * DAY).toISOString().slice(0, 10);
}

/** Expiry warning band, per PRD 5.3: within 30, 60 or 90 days. */
export type ExpiryBand = 'expired' | 30 | 60 | 90 | null;

export function expiryBand(date: string): ExpiryBand {
  const d = daysUntil(date);
  if (d < 0) return 'expired';
  if (d <= 30) return 30;
  if (d <= 60) return 60;
  if (d <= 90) return 90;
  return null;
}

export function sortBatches(batches: StockBatch[]) {
  return [...batches].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}

export function earliestExpiry(batches: StockBatch[], fallback: string) {
  const live = sortBatches(batches.filter((b) => b.quantity > 0));
  return live[0]?.expiryDate ?? fallback;
}

/** Take stock out first-expiry-first-out. Returns the remaining batches and what was taken. */
export function takeFefo(batches: StockBatch[], qty: number) {
  let left = qty;
  const taken: StockBatch[] = [];
  const remaining = sortBatches(batches).map((b) => {
    if (left <= 0 || b.quantity <= 0) return b;
    const use = Math.min(b.quantity, left);
    left -= use;
    taken.push({ ...b, quantity: use });
    return { ...b, quantity: b.quantity - use };
  });
  return { remaining: remaining.filter((b) => b.quantity > 0), taken };
}

export function mergeBatches(batches: StockBatch[], incoming: StockBatch[]) {
  const out = [...batches];
  for (const inc of incoming) {
    const i = out.findIndex((b) => b.batchNo === inc.batchNo && b.expiryDate === inc.expiryDate);
    if (i >= 0) out[i] = { ...out[i], quantity: out[i].quantity + inc.quantity };
    else out.push({ ...inc });
  }
  return sortBatches(out);
}

/** Batches at a set of items that expire within the given number of days. */
export function expiringBatches(items: InventoryItem[], withinDays = 90) {
  return items
    .flatMap((item) => item.batches.filter((b) => b.quantity > 0).map((b) => ({ item, batch: b, days: daysUntil(b.expiryDate) })))
    .filter((x) => x.days <= withinDays)
    .sort((a, b) => a.days - b.days);
}

/* ───────── Redistribution (PRD 5.3, LGA view) ───────── */

export interface TransferSuggestion {
  key: string;
  from: { clinic: Clinic; item: InventoryItem };
  to: { clinic: Clinic; item: InventoryItem };
  quantity: number;
  sameLga: boolean;
  /** Days until the earliest batch at the source expires: moving it gets it used in time. */
  sourceExpiresInDays: number;
}

/** Stock a clinic can spare without dropping below 1.5x its reorder line. */
export function spareStock(item: InventoryItem) {
  return Math.max(0, Math.floor(item.currentStock - item.reorderThreshold * 1.5));
}

/** Stock a clinic needs to get back to 2x its reorder line. */
export function neededStock(item: InventoryItem) {
  return Math.max(0, item.reorderThreshold * 2 - item.currentStock);
}

export function transferSuggestions(clinics: Clinic[], inventory: InventoryItem[]): TransferSuggestion[] {
  const byId = new Map(clinics.map((c) => [c.id, c]));
  const short = inventory.filter((i) => getStockStatus(i) !== 'HEALTHY');
  const out: TransferSuggestion[] = [];

  for (const need of short) {
    const toClinic = byId.get(need.clinicId);
    if (!toClinic) continue;
    const key = itemKey(need);
    const sources = inventory
      .filter((i) => i.clinicId !== need.clinicId && itemKey(i) === key && spareStock(i) > 0)
      .map((i) => ({ item: i, clinic: byId.get(i.clinicId)! }))
      .filter((s) => s.clinic)
      .sort((a, b) => {
        const lga = Number(b.clinic.lga === toClinic.lga) - Number(a.clinic.lga === toClinic.lga);
        return lga || spareStock(b.item) - spareStock(a.item);
      });
    const best = sources[0];
    if (!best) continue;
    out.push({
      key: `${best.item.id}->${need.id}`,
      from: best,
      to: { clinic: toClinic, item: need },
      quantity: Math.min(spareStock(best.item), Math.max(1, neededStock(need))),
      sameLga: best.clinic.lga === toClinic.lga,
      sourceExpiresInDays: daysUntil(best.item.expiryDate),
    });
  }

  return out.sort((a, b) => {
    const out0 = Number(b.to.item.currentStock === 0) - Number(a.to.item.currentStock === 0);
    return out0 || Number(b.sameLga) - Number(a.sameLga);
  });
}

/* ───────── Medicines likely needed for a visit ───────── */

const SYMPTOM_ITEMS: Partial<Record<SymptomId, string[]>> = {
  high_fever: ['rdt', 'act', 'pcm'],
  persistent_vomiting_diarrhea: ['ors'],
  severe_dehydration: ['ors'],
  difficulty_breathing: ['amox'],
  mild_cough_cold: ['pcm'],
  vaginal_bleeding_pregnancy: ['oxy'],
  minor_wound: ['tt'],
  general_fatigue: ['pcm'],
  severe_headache_blurred_vision: ['pcm'],
};

export function suggestedItemKeys(record: Pick<TriageRecord, 'symptoms' | 'vitals'>) {
  const keys = new Set<string>();
  for (const s of record.symptoms) for (const k of SYMPTOM_ITEMS[s] ?? []) keys.add(k);
  if (record.vitals.tempC !== undefined && record.vitals.tempC >= 38) ['rdt', 'act', 'pcm'].forEach((k) => keys.add(k));
  return [...keys];
}
