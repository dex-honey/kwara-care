import {
  AlertRecord,
  Clinic,
  InventoryItem,
  KwaraCareState,
  TriageRecord,
} from '../types';
import { evaluateTriage } from '../engine/triageEngine';

function minutesAgo(mins: number): string {
  return new Date(Date.now() - mins * 60_000).toISOString();
}

export const SEED_CLINICS: Clinic[] = [
  {
    id: 'phc-okelele',
    name: 'Okelele PHC',
    lga: 'Ilorin East',
    ward: 'Okelele Ward',
    referralHospital: 'General Hospital Ilorin',
    distanceToReferralKm: 6,
    leadNurse: 'Nurse Aishat Yusuf (CHEW)',
    phone: '+234 803 412 8801',
  },
  {
    id: 'phc-kosubosu',
    name: 'Kosubosu PHC',
    lga: 'Baruten',
    ward: 'Kosubosu Central',
    referralHospital: 'General Hospital Okuta',
    distanceToReferralKm: 38,
    leadNurse: 'Mallam Ibrahim Bio (CHO)',
    phone: '+234 806 219 4410',
  },
  {
    id: 'phc-share',
    name: 'Share PHC',
    lga: 'Ifelodun',
    ward: 'Share I Ward',
    referralHospital: 'General Hospital Share',
    distanceToReferralKm: 4,
    leadNurse: 'Nurse Funmilayo Adeyemi',
    phone: '+234 805 771 3022',
  },
  {
    id: 'phc-lafiagi',
    name: 'Lafiagi PHC',
    lga: 'Edu',
    ward: 'Lafiagi I Ward',
    referralHospital: 'General Hospital Lafiagi',
    distanceToReferralKm: 5,
    leadNurse: 'Mallam Ndagi Mohammed',
    phone: '+234 803 918 5520',
  },
  {
    id: 'phc-offa',
    name: 'Offa Model PHC',
    lga: 'Offa',
    ward: 'Shawo Central',
    referralHospital: 'General Hospital Offa',
    distanceToReferralKm: 3,
    leadNurse: 'Nurse Bukola Olanrewaju',
    phone: '+234 809 301 6644',
  },
  // Second clinics in three LGAs, so stock can be shared within an LGA
  {
    id: 'phc-okeoyi',
    name: 'Oke-Oyi PHC',
    lga: 'Ilorin East',
    ward: 'Oke-Oyi Ward',
    referralHospital: 'General Hospital Ilorin',
    distanceToReferralKm: 18,
    leadNurse: 'Nurse Halimat Salman',
    phone: '+234 803 555 0141',
  },
  {
    id: 'phc-gwanara',
    name: 'Gwanara PHC',
    lga: 'Baruten',
    ward: 'Gwanara Ward',
    referralHospital: 'General Hospital Okuta',
    distanceToReferralKm: 45,
    leadNurse: 'Mallam Sule Gani',
    phone: '+234 806 555 0172',
  },
  {
    id: 'phc-tsaragi',
    name: 'Tsaragi PHC',
    lga: 'Edu',
    ward: 'Tsaragi Ward',
    referralHospital: 'General Hospital Lafiagi',
    distanceToReferralKm: 22,
    leadNurse: 'Nurse Rakiya Usman',
    phone: '+234 805 555 0193',
  },
];

interface StockTemplate {
  key: string;
  name: string;
  aliases: string[];
  category: InventoryItem['category'];
  unit: string;
  reorderThreshold: number;
  maxStock: number;
  expiryDate: string;
}

const ITEM_TEMPLATES: StockTemplate[] = [
  {
    key: 'act',
    name: 'Artemether-Lumefantrine (ACT 20/120mg)',
    aliases: ['artemether', 'lumefantrine', 'act', 'coartem', 'malaria drug', 'antimalarial', 'malaria'],
    category: 'Essential Drug',
    unit: 'packs',
    reorderThreshold: 8,
    maxStock: 50,
    expiryDate: '2027-08-30',
  },
  {
    key: 'amox',
    name: 'Amoxicillin Dispersible 250mg',
    aliases: ['amoxicillin', 'amoxil', 'amox', 'antibiotic'],
    category: 'Essential Drug',
    unit: 'packs',
    reorderThreshold: 10,
    maxStock: 60,
    expiryDate: '2027-06-15',
  },
  {
    key: 'ors',
    name: 'Oral Rehydration Salts (ORS) + Zinc',
    aliases: ['ors', 'oral rehydration', 'rehydration', 'zinc', 'sachets'],
    category: 'Essential Drug',
    unit: 'co-packs',
    reorderThreshold: 12,
    maxStock: 80,
    expiryDate: '2028-01-20',
  },
  {
    key: 'pcm',
    name: 'Paracetamol 500mg / Syrup',
    aliases: ['paracetamol', 'pcm', 'acetaminophen', 'panadol', 'fever drug'],
    category: 'Essential Drug',
    unit: 'bottles',
    reorderThreshold: 10,
    maxStock: 50,
    expiryDate: '2027-11-10',
  },
  {
    key: 'oxy',
    name: 'Oxytocin Injection 10 IU',
    aliases: ['oxytocin', 'pitocin', 'maternal injection', 'labor drug'],
    category: 'Maternal Health',
    unit: 'ampoules',
    reorderThreshold: 10,
    maxStock: 40,
    expiryDate: '2027-04-30',
  },
  {
    key: 'tt',
    name: 'Tetanus Toxoid (TT) Vaccine',
    aliases: ['tetanus', 'tetanus toxoid', 'tt', 'tt vaccine'],
    category: 'Vaccine',
    unit: 'vials',
    reorderThreshold: 6,
    maxStock: 30,
    expiryDate: '2027-05-18',
  },
  {
    key: 'penta',
    name: 'Pentavalent Vaccine (DTP-HepB-Hib)',
    aliases: ['pentavalent', 'penta', 'pentavalent vaccine', 'child vaccine'],
    category: 'Vaccine',
    unit: 'vials',
    reorderThreshold: 8,
    maxStock: 35,
    expiryDate: '2027-07-01',
  },
  {
    key: 'rdt',
    name: 'Malaria Rapid Diagnostic Test (mRDT)',
    aliases: ['rdt', 'mrdt', 'malaria test', 'test kit', 'rapid test'],
    category: 'Consumable',
    unit: 'kits',
    reorderThreshold: 15,
    maxStock: 100,
    expiryDate: '2027-09-15',
  },
];

// Stock levels carefully chosen so demo flows shine:
// - Okelele PHC: ACT is at 9 packs (threshold 8) -> dispensing 5 drops it to 4 packs (triggers live low-stock spoken warning!)
// - Kosubosu PHC (Baruten): Oxytocin is at 0 (Stock-Out!), ACT is at 3 (Low Stock), Pentavalent is at 0 (Stock-Out!)
// - Share PHC (Ifelodun): ORS at 5 (Low Stock), TT Vaccine at 4 (Low Stock)
// - Lafiagi PHC (Edu): mRDT at 0 (Stock-Out!), Amoxicillin at 7 (Low Stock)
// - Offa Model PHC: Mostly healthy, Oxytocin at 8 (Low Stock)
const CLINIC_STOCK_LEVELS: Record<string, Record<string, number>> = {
  'phc-okelele': { act: 9, amox: 24, ors: 18, pcm: 28, oxy: 14, tt: 11, penta: 15, rdt: 34 },
  'phc-kosubosu': { act: 3, amox: 14, ors: 9, pcm: 19, oxy: 0, tt: 7, penta: 0, rdt: 20 },
  'phc-share': { act: 16, amox: 22, ors: 5, pcm: 30, oxy: 12, tt: 4, penta: 13, rdt: 40 },
  'phc-lafiagi': { act: 15, amox: 7, ors: 25, pcm: 21, oxy: 11, tt: 9, penta: 10, rdt: 0 },
  'phc-offa': { act: 31, amox: 35, ors: 42, pcm: 40, oxy: 8, tt: 16, penta: 21, rdt: 55 },
  // Surpluses that match shortages at the neighbouring clinic in the same LGA
  'phc-okeoyi': { act: 5, amox: 30, ors: 40, pcm: 35, oxy: 18, tt: 14, penta: 20, rdt: 45 },
  'phc-gwanara': { act: 30, amox: 20, ors: 26, pcm: 30, oxy: 28, tt: 15, penta: 32, rdt: 38 },
  'phc-tsaragi': { act: 20, amox: 42, ors: 30, pcm: 28, oxy: 14, tt: 12, penta: 16, rdt: 62 },
};

/**
 * Days until the older batch expires, for batches that should raise an expiry warning in the demo.
 * Everything else gets comfortable dates.
 */
const NEAR_EXPIRY: Record<string, number> = {
  'phc-okelele-amox': 21,
  'phc-okelele-pcm': 52,
  'phc-kosubosu-ors': 84,
  'phc-offa-act': 26,
  'phc-tsaragi-rdt': 40,
  'phc-share-penta': 70,
};

function isoInDays(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/** Split a stock count into two batches: an older one (expires first) and a newer one. */
function makeBatches(itemId: string, key: string, total: number, seed: number) {
  if (total <= 0) return [];
  const older = Math.max(1, Math.round(total * 0.4));
  const newer = total - older;
  const olderDays = NEAR_EXPIRY[itemId] ?? 150 + (seed % 7) * 25;
  const code = key.toUpperCase();
  const batches = [{ batchNo: `${code}-${2410 + (seed % 9)}`, quantity: older, expiryDate: isoInDays(olderDays) }];
  if (newer > 0) batches.push({ batchNo: `${code}-${2502 + (seed % 7)}`, quantity: newer, expiryDate: isoInDays(olderDays + 240) });
  return batches;
}

export function createSeedState(): KwaraCareState {
  const inventory: InventoryItem[] = [];

  SEED_CLINICS.forEach((clinic, ci) => {
    const levels = CLINIC_STOCK_LEVELS[clinic.id];
    ITEM_TEMPLATES.forEach((tpl, ti) => {
      const id = `${clinic.id}-${tpl.key}`;
      const stock = levels[tpl.key] ?? 15;
      const batches = makeBatches(id, tpl.key, stock, ci * 3 + ti);
      inventory.push({
        id,
        clinicId: clinic.id,
        name: tpl.name,
        aliases: tpl.aliases,
        category: tpl.category,
        unit: tpl.unit,
        currentStock: stock,
        reorderThreshold: tpl.reorderThreshold,
        maxStock: tpl.maxStock,
        expiryDate: batches[0]?.expiryDate ?? tpl.expiryDate,
        batches,
        lastUpdated: minutesAgo(35),
      });
    });
  });

  const getClinic = (id: string) => SEED_CLINICS.find((c) => c.id === id)!;

  const triageSeeds: Omit<TriageRecord, 'result'>[] = [
    {
      id: 'tri-101',
      clinicId: 'phc-okelele',
      patientLabel: 'Baby T.A. (8 mos)',
      ageGroup: 'infant',
      sex: 'Male',
      symptoms: ['difficulty_breathing', 'high_fever'],
      vitals: { tempC: 39.2, pulse: 156 },
      notes: 'Fast breathing with lower chest indrawing noticed since dawn; mother reports poor breastfeeding.',
      status: 'Stabilized',
      createdAt: minutesAgo(28),
      loggedVia: 'voice',
    },
    {
      id: 'tri-102',
      clinicId: 'phc-okelele',
      patientLabel: 'Hajiya M.S. (26 yrs)',
      ageGroup: 'pregnant',
      sex: 'Female',
      symptoms: ['high_fever'],
      vitals: { tempC: 38.6, bpSystolic: 118, bpDiastolic: 74, pulse: 96 },
      notes: '24 weeks gestation, malaria RDT positive, no headache or bleeding.',
      status: 'Waiting',
      createdAt: minutesAgo(52),
      loggedVia: 'touch',
    },
    {
      id: 'tri-103',
      clinicId: 'phc-okelele',
      patientLabel: 'Master K.O. (4 yrs)',
      ageGroup: 'child_1_5',
      sex: 'Male',
      symptoms: ['persistent_vomiting_diarrhea'],
      vitals: { tempC: 37.6, pulse: 112 },
      notes: 'Watery stool x4 since last night; alert and drinking ORS eagerly.',
      status: 'Treated',
      createdAt: minutesAgo(95),
      loggedVia: 'touch',
    },
    {
      id: 'tri-104',
      clinicId: 'phc-okelele',
      patientLabel: 'Mr. S.B. (34 yrs)',
      ageGroup: 'adult',
      sex: 'Male',
      symptoms: ['minor_wound'],
      vitals: { tempC: 36.8, bpSystolic: 122, bpDiastolic: 78, pulse: 76 },
      notes: 'Superficial farm cutlass abrasion on left forearm; cleaned and dressed.',
      status: 'Treated',
      createdAt: minutesAgo(140),
      loggedVia: 'touch',
    },
    {
      id: 'tri-201',
      clinicId: 'phc-kosubosu',
      patientLabel: 'Mrs. A.G. (29 yrs)',
      ageGroup: 'pregnant',
      sex: 'Female',
      symptoms: ['severe_headache_blurred_vision'],
      vitals: { tempC: 37.1, bpSystolic: 164, bpDiastolic: 108, pulse: 104 },
      notes: '36 weeks gestation, frontal headache + visual flashes. MgSO4 loading initiated.',
      status: 'Referred',
      createdAt: minutesAgo(42),
      loggedVia: 'voice',
    },
    {
      id: 'tri-202',
      clinicId: 'phc-kosubosu',
      patientLabel: 'Child Z.I. (3 yrs)',
      ageGroup: 'child_1_5',
      sex: 'Female',
      symptoms: ['convulsions_lethargy', 'high_fever'],
      vitals: { tempC: 39.8, pulse: 144 },
      notes: 'Brief generalized febrile convulsion en route to clinic; rectal artesunate given.',
      status: 'Referred',
      createdAt: minutesAgo(85),
      loggedVia: 'touch',
    },
    {
      id: 'tri-301',
      clinicId: 'phc-share',
      patientLabel: 'Mrs. R.A. (31 yrs)',
      ageGroup: 'pregnant',
      sex: 'Female',
      symptoms: ['vaginal_bleeding_pregnancy'],
      vitals: { tempC: 36.7, bpSystolic: 96, bpDiastolic: 62, pulse: 118 },
      notes: '32 weeks gestation, painless bright red bleeding. IV Ringers Lactate running.',
      status: 'Referred',
      createdAt: minutesAgo(18),
      loggedVia: 'voice',
    },
    {
      id: 'tri-302',
      clinicId: 'phc-share',
      patientLabel: 'Miss F.D. (14 yrs)',
      ageGroup: 'youth_6_17',
      sex: 'Female',
      symptoms: ['mild_cough_cold'],
      vitals: { tempC: 37.0, pulse: 82 },
      notes: 'Dry cough for 2 days, clear chest.',
      status: 'Treated',
      createdAt: minutesAgo(110),
      loggedVia: 'touch',
    },
    {
      id: 'tri-401',
      clinicId: 'phc-lafiagi',
      patientLabel: 'Alhaji M.N. (58 yrs)',
      ageGroup: 'adult',
      sex: 'Male',
      symptoms: ['chest_pain', 'severe_headache_blurred_vision'],
      vitals: { tempC: 36.9, bpSystolic: 168, bpDiastolic: 102, pulse: 98 },
      notes: 'Known hypertensive, ran out of medication last week.',
      status: 'Stabilized',
      createdAt: minutesAgo(64),
      loggedVia: 'touch',
    },
    {
      id: 'tri-501',
      clinicId: 'phc-offa',
      patientLabel: 'Master D.O. (2 yrs)',
      ageGroup: 'child_1_5',
      sex: 'Male',
      symptoms: ['high_fever', 'mild_cough_cold'],
      vitals: { tempC: 38.7, pulse: 122 },
      notes: 'Playful when fever subsides; mRDT positive, ACT + PCM dispensed.',
      status: 'Treated',
      createdAt: minutesAgo(75),
      loggedVia: 'touch',
    },
  ];

  const triageRecords: TriageRecord[] = triageSeeds.map((seed) => ({
    ...seed,
    result: evaluateTriage(
      {
        patientLabel: seed.patientLabel,
        ageGroup: seed.ageGroup,
        sex: seed.sex,
        symptoms: seed.symptoms,
        vitals: seed.vitals,
        notes: seed.notes,
      },
      getClinic(seed.clinicId)
    ),
  }));

  const alerts: AlertRecord[] = [
    {
      id: 'alt-kos-oxy',
      clinicId: 'phc-kosubosu',
      clinicName: 'Kosubosu PHC',
      lga: 'Baruten',
      type: 'STOCK_OUT',
      severity: 'CRITICAL',
      title: 'Critical Stock-Out: Oxytocin Injection 10 IU',
      message: 'Oxytocin Injection 10 IU is at 0 ampoules (reorder threshold: 10). High maternal delivery risk in Baruten LGA.',
      itemId: 'phc-kosubosu-oxy',
      itemName: 'Oxytocin Injection 10 IU',
      status: 'Active',
      createdAt: minutesAgo(50),
      updatedAt: minutesAgo(50),
      trail: [
        {
          timestamp: minutesAgo(50),
          actor: 'KwaraCare Auto-Monitor',
          action: 'Triggered CRITICAL Stock-Out alert after last ampoule dispensed.',
        },
      ],
    },
    {
      id: 'alt-kos-penta',
      clinicId: 'phc-kosubosu',
      clinicName: 'Kosubosu PHC',
      lga: 'Baruten',
      type: 'STOCK_OUT',
      severity: 'CRITICAL',
      title: 'Critical Stock-Out: Pentavalent Vaccine',
      message: 'Pentavalent Vaccine (DTP-HepB-Hib) reached 0 vials ahead of Thursday immunization clinic.',
      itemId: 'phc-kosubosu-penta',
      itemName: 'Pentavalent Vaccine (DTP-HepB-Hib)',
      status: 'Active',
      createdAt: minutesAgo(125),
      updatedAt: minutesAgo(125),
      trail: [
        {
          timestamp: minutesAgo(125),
          actor: 'Mallam Ibrahim Bio (CHO)',
          action: 'Logged end-of-session vaccine count (0 vials remaining).',
        },
      ],
    },
    {
      id: 'alt-laf-rdt',
      clinicId: 'phc-lafiagi',
      clinicName: 'Lafiagi PHC',
      lga: 'Edu',
      type: 'STOCK_OUT',
      severity: 'CRITICAL',
      title: 'Critical Stock-Out: Malaria RDT Kits',
      message: 'Malaria Rapid Diagnostic Test (mRDT) is at 0 kits (threshold: 15). Fever cases cannot be RDT-confirmed.',
      itemId: 'phc-lafiagi-rdt',
      itemName: 'Malaria Rapid Diagnostic Test (mRDT)',
      status: 'Active',
      createdAt: minutesAgo(70),
      updatedAt: minutesAgo(70),
      trail: [
        {
          timestamp: minutesAgo(70),
          actor: 'KwaraCare Auto-Monitor',
          action: 'Stock dropped to 0 kits during morning fever clinic.',
        },
      ],
    },
    {
      id: 'alt-sha-ref',
      clinicId: 'phc-share',
      clinicName: 'Share PHC',
      lga: 'Ifelodun',
      type: 'CRITICAL_TRIAGE',
      severity: 'CRITICAL',
      title: 'Emergency Maternal Referral: Vaginal Bleeding',
      message: 'Pregnant woman (32 wks) logged with vaginal bleeding and BP 96/62. Emergency referral initiated to General Hospital Share.',
      triageId: 'tri-301',
      status: 'Active',
      createdAt: minutesAgo(18),
      updatedAt: minutesAgo(18),
      trail: [
        {
          timestamp: minutesAgo(18),
          actor: 'Nurse Funmilayo Adeyemi',
          action: 'Logged CRITICAL triage via Voice Agent and generated referral note.',
        },
      ],
    },
    {
      id: 'alt-kos-act',
      clinicId: 'phc-kosubosu',
      clinicName: 'Kosubosu PHC',
      lga: 'Baruten',
      type: 'LOW_STOCK',
      severity: 'WARNING',
      title: 'Low Stock: Artemether-Lumefantrine (ACT)',
      message: 'ACT stock is at 3 packs (below reorder threshold of 8 packs).',
      itemId: 'phc-kosubosu-act',
      itemName: 'Artemether-Lumefantrine (ACT 20/120mg)',
      status: 'Active',
      createdAt: minutesAgo(90),
      updatedAt: minutesAgo(90),
      trail: [
        {
          timestamp: minutesAgo(90),
          actor: 'KwaraCare Auto-Monitor',
          action: 'Stock breached reorder threshold (3 / 8 packs).',
        },
      ],
    },
    {
      id: 'alt-sha-ors',
      clinicId: 'phc-share',
      clinicName: 'Share PHC',
      lga: 'Ifelodun',
      type: 'LOW_STOCK',
      severity: 'WARNING',
      title: 'Low Stock: ORS + Zinc Co-packs',
      message: 'Oral Rehydration Salts (ORS) + Zinc is at 5 co-packs (threshold: 12).',
      itemId: 'phc-share-ors',
      itemName: 'Oral Rehydration Salts (ORS) + Zinc',
      status: 'Acknowledged',
      createdAt: minutesAgo(160),
      updatedAt: minutesAgo(60),
      trail: [
        {
          timestamp: minutesAgo(160),
          actor: 'KwaraCare Auto-Monitor',
          action: 'Low-stock threshold breached (5 / 12 co-packs).',
        },
        {
          timestamp: minutesAgo(60),
          actor: 'LGA Cold-Chain & Essential Drugs Officer',
          action: 'Acknowledged alert; queued for afternoon Ifelodun van run.',
        },
      ],
    },
    {
      id: 'alt-kos-spike',
      clinicId: 'phc-kosubosu',
      clinicName: 'Kosubosu PHC',
      lga: 'Baruten',
      type: 'REFERRAL_SPIKE',
      severity: 'CRITICAL',
      title: 'High-Risk Referral Spike in Baruten LGA',
      message: '2 critical emergencies (pre-eclampsia & pediatric convulsions) escalated within 2 hours at Kosubosu PHC (38 km from General Hospital Okuta).',
      status: 'Active',
      createdAt: minutesAgo(40),
      updatedAt: minutesAgo(40),
      trail: [
        {
          timestamp: minutesAgo(40),
          actor: 'KwaraCare Triage Monitor',
          action: 'Detected ≥ 2 CRITICAL referrals in the same clinic shift.',
        },
      ],
    },
  ];

  return {
    role: 'health_worker',
    selectedClinicId: 'phc-okelele',
    clinics: SEED_CLINICS,
    triageRecords,
    inventory,
    alerts,
  };
}
