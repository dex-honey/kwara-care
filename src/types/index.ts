export type UserRole = 'health_worker' | 'coordinator';

export type AgeGroup = 'infant' | 'child_1_5' | 'youth_6_17' | 'adult' | 'pregnant';

export type Sex = 'Female' | 'Male';

export type Severity = 'CRITICAL' | 'MODERATE' | 'ROUTINE';

export type TriageStatus = 'Waiting' | 'Stabilized' | 'Referred' | 'Treated';

export type SymptomId =
  | 'high_fever'
  | 'difficulty_breathing'
  | 'persistent_vomiting_diarrhea'
  | 'severe_headache_blurred_vision'
  | 'vaginal_bleeding_pregnancy'
  | 'convulsions_lethargy'
  | 'severe_dehydration'
  | 'chest_pain'
  | 'mild_cough_cold'
  | 'minor_wound'
  | 'skin_rash'
  | 'general_fatigue';

export interface SymptomOption {
  id: SymptomId;
  label: string;
  shortLabel: string;
  redFlag?: boolean;
  category: 'danger' | 'priority' | 'routine';
}

export interface Vitals {
  tempC?: number;
  bpSystolic?: number;
  bpDiastolic?: number;
  pulse?: number;
  /** Oxygen saturation, % */
  spo2?: number;
  weightKg?: number;
  /** Mid-upper arm circumference, cm (children 6–59 months) */
  muacCm?: number;
}

export interface DispensedItem {
  itemId: string;
  name: string;
  quantity: number;
  unit: string;
  at: string;
}

export interface StockBatch {
  batchNo: string;
  quantity: number;
  expiryDate: string;
}

export interface TriageInput {
  patientLabel?: string;
  ageGroup: AgeGroup;
  sex: Sex;
  symptoms: SymptomId[];
  vitals: Vitals;
  notes: string;
}

export interface TriageResult {
  severity: Severity;
  title: string;
  summary: string;
  reasons: string[];
  stabilizationSteps: string[];
  referralRecommended: boolean;
  referralTarget?: string;
  spokenAlert: string;
}

export interface TriageRecord {
  id: string;
  clinicId: string;
  patientLabel: string;
  ageGroup: AgeGroup;
  sex: Sex;
  symptoms: SymptomId[];
  vitals: Vitals;
  notes: string;
  result: TriageResult;
  status: TriageStatus;
  createdAt: string;
  loggedVia: 'touch' | 'voice';
  dispensed?: DispensedItem[];
}

export type InventoryCategory =
  | 'Essential Drug'
  | 'Vaccine'
  | 'Maternal Health'
  | 'Consumable';

export type StockStatus = 'HEALTHY' | 'LOW' | 'CRITICAL';

export interface InventoryItem {
  id: string;
  clinicId: string;
  name: string;
  aliases: string[];
  category: InventoryCategory;
  unit: string;
  currentStock: number;
  reorderThreshold: number;
  maxStock: number;
  /** Earliest expiry across batches that still hold stock */
  expiryDate: string;
  batches: StockBatch[];
  lastUpdated: string;
}

export type AlertType = 'STOCK_OUT' | 'LOW_STOCK' | 'REFERRAL_SPIKE' | 'CRITICAL_TRIAGE';

export type AlertStatus = 'Active' | 'Acknowledged' | 'Restock Dispatched' | 'Resolved';

export interface AlertTrailEntry {
  timestamp: string;
  actor: string;
  action: string;
}

export interface AlertRecord {
  id: string;
  clinicId: string;
  clinicName: string;
  lga: string;
  type: AlertType;
  severity: 'CRITICAL' | 'WARNING';
  title: string;
  message: string;
  itemId?: string;
  itemName?: string;
  triageId?: string;
  status: AlertStatus;
  createdAt: string;
  updatedAt: string;
  trail: AlertTrailEntry[];
}

export interface Clinic {
  id: string;
  name: string;
  lga: string;
  ward: string;
  referralHospital: string;
  distanceToReferralKm: number;
  leadNurse: string;
  phone: string;
}

export type VoiceCommandIntent =
  | {
      type: 'TRIAGE_PATIENT';
      ageGroup: AgeGroup;
      sex: Sex;
      /** False when age was not mentioned and adult is only a default. */
      ageStated: boolean;
      symptoms: SymptomId[];
      vitals: Vitals;
      notes: string;
      rawText: string;
    }
  | {
      type: 'DISPENSE_STOCK';
      itemQuery: string;
      quantity: number;
      rawText: string;
    }
  | {
      type: 'RESTOCK_ITEM';
      itemQuery: string;
      quantity: number;
      rawText: string;
    }
  | {
      type: 'CHECK_STOCK';
      itemQuery: string;
      rawText: string;
    }
  | {
      type: 'READ_ALERTS';
      rawText: string;
    }
  | {
      type: 'QUERY_STOCK_OUTS';
      rawText: string;
    }
  | {
      type: 'QUERY_OUTBREAKS';
      rawText: string;
    }
  | {
      type: 'APPROVE_DISPATCH';
      clinicQuery: string;
      itemQuery?: string;
      rawText: string;
    }
  | {
      type: 'CLINIC_BRIEFING';
      rawText: string;
    }
  | {
      type: 'SWITCH_ROLE';
      role: UserRole;
      rawText: string;
    }
  | {
      type: 'UNKNOWN';
      rawText: string;
    };

export interface VoiceLogEntry {
  id: string;
  timestamp: string;
  command: string;
  intentType: VoiceCommandIntent['type'] | 'FOLLOW_UP';
  response: string;
  severity?: 'info' | 'warning' | 'critical' | 'success';
}

export interface KwaraCareState {
  role: UserRole;
  selectedClinicId: string;
  clinics: Clinic[];
  triageRecords: TriageRecord[];
  inventory: InventoryItem[];
  alerts: AlertRecord[];
  /** Outbreak warnings the coordinator has sent to clinics in an LGA. */
  outbreakNotices?: OutbreakNotice[];
}

export interface OutbreakNotice {
  id: string;
  lga: string;
  syndrome: 'diarrhoea' | 'fever' | 'breathing' | 'rash';
  message: string;
  sentAt: string;
}
