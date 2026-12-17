import { Clinic, SymptomId, TriageRecord } from '../types';

/*
  Outbreak early warning.
  Counts cases by symptom group, per LGA, per day, and compares the last 3 days
  with the 11 days before (the usual level). A sharp rise is flagged, the way
  disease surveillance officers look for clusters.

  There is no server, so the 13 days before today are generated demo history.
  Today's numbers are the live triage records. The screen labels this.
*/

export type Syndrome = 'diarrhoea' | 'fever' | 'breathing' | 'rash';
export type SignalLevel = 'alert' | 'watch' | 'normal';

export const SYNDROMES: Record<Syndrome, { label: string; disease: string; advice: string }> = {
  diarrhoea: {
    label: 'Watery diarrhoea',
    disease: 'possible cholera',
    advice:
      'Test with a cholera rapid test and collect stool samples. Give ORS and zinc early. Report to the LGA disease surveillance officer within 24 hours and check local water sources.',
  },
  fever: {
    label: 'Fever',
    disease: 'possible malaria surge or Lassa fever',
    advice:
      'Test every fever with a malaria rapid test. If the test is negative and the patient is bleeding or not improving, isolate them and report suspected Lassa fever at once.',
  },
  breathing: {
    label: 'Breathing problems',
    disease: 'possible pneumonia cluster',
    advice: 'Check oxygen levels where possible, give amoxicillin by protocol, and refer anyone with low oxygen or chest indrawing.',
  },
  rash: {
    label: 'Fever with rash',
    disease: 'possible measles',
    advice: 'Isolate the patient, take a blood sample, report the same day, and check measles vaccination for children in the area.',
  },
};

export const SYNDROME_ORDER: Syndrome[] = ['diarrhoea', 'fever', 'breathing', 'rash'];

export function syndromesOf(symptoms: SymptomId[]): Syndrome[] {
  const s = new Set(symptoms);
  const out: Syndrome[] = [];
  if (s.has('persistent_vomiting_diarrhea') || s.has('severe_dehydration')) out.push('diarrhoea');
  if (s.has('high_fever') && s.has('skin_rash')) out.push('rash');
  else if (s.has('high_fever')) out.push('fever');
  if (s.has('difficulty_breathing')) out.push('breathing');
  return out;
}

/* All 16 LGAs of Kwara State on a schematic grid (rough north-to-south, west-to-east). */
export const KWARA_LGAS: { name: string; col: number; row: number }[] = [
  { name: 'Baruten', col: 0, row: 0 },
  { name: 'Kaiama', col: 1, row: 0 },
  { name: 'Edu', col: 3, row: 0 },
  { name: 'Patigi', col: 4, row: 0 },
  { name: 'Moro', col: 1, row: 1 },
  { name: 'Ilorin East', col: 2, row: 1 },
  { name: 'Ifelodun', col: 3, row: 1 },
  { name: 'Asa', col: 0, row: 2 },
  { name: 'Ilorin West', col: 1, row: 2 },
  { name: 'Ilorin South', col: 2, row: 2 },
  { name: 'Isin', col: 3, row: 2 },
  { name: 'Ekiti', col: 4, row: 2 },
  { name: 'Oyun', col: 1, row: 3 },
  { name: 'Offa', col: 2, row: 3 },
  { name: 'Irepodun', col: 3, row: 3 },
  { name: 'Oke Ero', col: 4, row: 3 },
];

export const DAYS = 14;
const RECENT = 3;

/** Usual cases per clinic per day, for the demo history. */
const BASE: Record<Syndrome, number> = { fever: 3, diarrhoea: 1, breathing: 1, rash: 0.15 };

/** Planted demo signals: extra cases per LGA by day (index 0 = 13 days ago). */
const PLANTED: { lga: string; syndrome: Syndrome; extra: Partial<Record<number, number>> }[] = [
  { lga: 'Baruten', syndrome: 'diarrhoea', extra: { 11: 4, 12: 7 } },
  { lga: 'Edu', syndrome: 'breathing', extra: { 11: 3, 12: 3 } },
];

function rand(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** A small, stable random count around the mean. */
function noisyCount(mean: number, seed: string) {
  const r = rand(seed);
  const jitter = r < 0.2 ? -1 : r > 0.8 ? 1 : 0;
  const v = Math.round(mean + jitter * Math.max(1, Math.sqrt(mean)));
  return Math.max(0, mean < 1 ? (r < mean ? 1 : 0) : v);
}

function dayKey(offset: number, now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export interface OutbreakSignal {
  lga: string;
  syndrome: Syndrome;
  level: SignalLevel;
  /** Cases per day, oldest first; the last entry is today (live). */
  daily: number[];
  dates: string[];
  recent: number;
  expected: number;
  ratio: number;
  clinics: Clinic[];
}

export function detectOutbreaks(clinics: Clinic[], records: TriageRecord[], now = new Date()): OutbreakSignal[] {
  const lgas = [...new Set(clinics.map((c) => c.lga))];
  const dates = Array.from({ length: DAYS }, (_, i) => dayKey(i - (DAYS - 1), now));
  const today = dates[DAYS - 1]!;
  const signals: OutbreakSignal[] = [];

  for (const lga of lgas) {
    const lgaClinics = clinics.filter((c) => c.lga === lga);
    const ids = new Set(lgaClinics.map((c) => c.id));
    const todays = records.filter((r) => ids.has(r.clinicId) && r.createdAt.slice(0, 10) === today);

    for (const syndrome of SYNDROME_ORDER) {
      const daily = dates.map((_date, i) => {
        if (i === DAYS - 1) return todays.filter((r) => syndromesOf(r.symptoms).includes(syndrome)).length;
        const history = lgaClinics.reduce((n, c) => n + noisyCount(BASE[syndrome], `${c.id}|${syndrome}|${i}`), 0);
        const planted = PLANTED.filter((p) => p.lga === lga && p.syndrome === syndrome).reduce((n, p) => n + (p.extra[i] ?? 0), 0);
        return history + planted;
      });

      const usual = daily.slice(0, DAYS - RECENT);
      const perDay = usual.reduce((a, b) => a + b, 0) / usual.length;
      const expected = Math.max(1, Math.round(perDay * RECENT));
      const recent = daily.slice(DAYS - RECENT).reduce((a, b) => a + b, 0);
      const ratio = recent / expected;
      const excess = recent - expected;
      const level: SignalLevel = ratio >= 2 && excess >= 5 ? 'alert' : ratio >= 1.5 && excess >= 3 ? 'watch' : 'normal';

      signals.push({ lga, syndrome, level, daily, dates, recent, expected, ratio, clinics: lgaClinics });
    }
  }

  const rank = { alert: 0, watch: 1, normal: 2 };
  return signals.sort((a, b) => rank[a.level] - rank[b.level] || b.ratio - a.ratio);
}

export function worstLevel(signals: OutbreakSignal[], lga: string): SignalLevel | null {
  const mine = signals.filter((s) => s.lga === lga);
  if (mine.length === 0) return null;
  return mine.some((s) => s.level === 'alert') ? 'alert' : mine.some((s) => s.level === 'watch') ? 'watch' : 'normal';
}

export function signalSentence(s: OutbreakSignal) {
  const S = SYNDROMES[s.syndrome];
  return `${S.label} in ${s.lga}: ${s.recent} cases in the last 3 days, about ${s.expected} expected. ${S.disease[0]!.toUpperCase()}${S.disease.slice(1)}.`;
}
