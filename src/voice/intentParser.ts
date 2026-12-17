import {
  AgeGroup,
  Clinic,
  InventoryItem,
  Sex,
  SymptomId,
  Vitals,
  VoiceCommandIntent,
} from '../types';

const WORD_NUMBERS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  twentyfive: 25,
  thirty: 30,
  forty: 40,
  fifty: 50,
  hundred: 100,
};

function extractQuantity(text: string): number {
  const digitMatch = text.match(/\b(\d{1,3})\b/);
  if (digitMatch) {
    const parsed = parseInt(digitMatch[1], 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  const tokens = text.toLowerCase().split(/\s+/);
  for (const token of tokens) {
    const clean = token.replace(/[^a-z]/g, '');
    if (WORD_NUMBERS[clean]) return WORD_NUMBERS[clean];
  }
  return 1;
}

/** True when the words say anything about the patient's age group. */
export function mentionsAge(lower: string) {
  return /(pregnant|expectant|antenatal|\banc\b|maternal|expecting|gestation|infant|baby|newborn|neonate|months?\s*old|under\s*(1|one|5|five)|toddler|\bchild\b|\bkid\b|\b\d{1,2}\s*(year|yr)s?\s*old|teen|youth|adolescent|school\s*child|\b(adult|man|woman|elderly)\b)/.test(lower);
}

export function extractAgeGroupAndSex(lower: string): { ageGroup: AgeGroup; sex: Sex } {
  if (/(pregnant|expectant|antenatal|anc|maternal|expecting|gestation)/.test(lower)) {
    return { ageGroup: 'pregnant', sex: 'Female' };
  }
  if (/(infant|baby|newborn|neonate|months?\s*old|under\s*(1|one))/.test(lower)) {
    const sex: Sex = /\b(girl|female|daughter)\b/.test(lower) ? 'Female' : 'Male';
    return { ageGroup: 'infant', sex };
  }
  if (/(toddler|under\s*(5|five)|\b[1-5]\s*(year|yr)s?\s*old|\bchild\b)/.test(lower)) {
    const sex: Sex = /\b(girl|female|daughter)\b/.test(lower) ? 'Female' : 'Male';
    return { ageGroup: 'child_1_5', sex };
  }
  if (/(teen|youth|adolescent|school\s*child|\b(6|7|8|9|1[0-7])\s*(year|yr)s?\s*old)/.test(lower)) {
    const sex: Sex = /\b(girl|female|woman)\b/.test(lower) ? 'Female' : 'Male';
    return { ageGroup: 'youth_6_17', sex };
  }
  const sex: Sex = /\b(woman|female|mother|lady|she|her)\b/.test(lower) ? 'Female' : 'Male';
  return { ageGroup: 'adult', sex };
}

export function extractSymptoms(lower: string): SymptomId[] {
  const matched = new Set<SymptomId>();

  if (/(difficulty\s*breathing|shortness\s*of\s*breath|fast\s*breathing|can'?t\s*breathe|trouble\s*breathing|breathing\s*difficulty|chest\s*indrawing|dyspnea|gasping)/.test(lower)) {
    matched.add('difficulty_breathing');
  }
  if (/(convulsion|seizure|fitting|fits|unconscious|letharg|unresponsive|fainted|coma)/.test(lower)) {
    matched.add('convulsions_lethargy');
  }
  if (/(vaginal\s*bleeding|bleeding\s*in\s*pregnancy|bleeding\s*heavily|spotting|hemorrhage|haemorrhage)/.test(lower)) {
    matched.add('vaginal_bleeding_pregnancy');
  }
  if (/(severe\s*headache|blurred\s*vision|blurry\s*vision|blinding\s*headache|seeing\s*spots|pre-?eclampsia|headache\s*and\s*blurred)/.test(lower)) {
    matched.add('severe_headache_blurred_vision');
  }
  if (/(high\s*fever|very\s*hot|hot\s*body|pyrexia|fever|malaria\s*fever)/.test(lower)) {
    matched.add('high_fever');
  }
  if (/(vomit|diarrhea|diarrhoea|running\s*stomach|watery\s*stool|loose\s*stool)/.test(lower)) {
    matched.add('persistent_vomiting_diarrhea');
  }
  if (/(dehydrat|sunken\s*eyes|unable\s*to\s*drink|not\s*drinking|dry\s*mouth)/.test(lower)) {
    matched.add('severe_dehydration');
  }
  if (/(chest\s*pain|tight\s*chest|chest\s*tightness)/.test(lower)) {
    matched.add('chest_pain');
  }
  if (/(mild\s*cough|cough|catarrh|cold|runny\s*nose|sore\s*throat)/.test(lower)) {
    matched.add('mild_cough_cold');
  }
  if (/(wound|cut|laceration|abrasion|injury|bruise)/.test(lower)) {
    matched.add('minor_wound');
  }
  if (/(rash|itching|itchy|spots\s*on\s*skin)/.test(lower)) {
    matched.add('skin_rash');
  }
  if (/(fatigue|weakness|tired|body\s*ache|body\s*pain)/.test(lower)) {
    matched.add('general_fatigue');
  }

  return Array.from(matched);
}

function extractVitals(lower: string): Vitals {
  const vitals: Vitals = {};

  const tempMatch = lower.match(/(?:temp(?:erature)?|fever)\s*(?:of|is|at)?\s*(\d{2}(?:\.\d)?)/);
  if (tempMatch) {
    const val = parseFloat(tempMatch[1]);
    if (val >= 34 && val <= 43) vitals.tempC = val;
  }

  const bpMatch = lower.match(/(?:bp|blood\s*pressure)\s*(?:of|is|at)?\s*(\d{2,3})\s*(?:\/|over|by)\s*(\d{2,3})/);
  if (bpMatch) {
    vitals.bpSystolic = parseInt(bpMatch[1], 10);
    vitals.bpDiastolic = parseInt(bpMatch[2], 10);
  }

  const pulseMatch = lower.match(/(?:pulse|heart\s*rate)\s*(?:of|is|at)?\s*(\d{2,3})/);
  if (pulseMatch) {
    vitals.pulse = parseInt(pulseMatch[1], 10);
  }

  return vitals;
}

export function findMatchingInventoryItem(
  query: string,
  items: InventoryItem[]
): InventoryItem | undefined {
  const q = query.toLowerCase().trim();
  if (!q) return undefined;

  // Direct alias or substring match, prioritizing longest alias hit
  let bestMatch: InventoryItem | undefined;
  let bestScore = 0;

  for (const item of items) {
    const nameLower = item.name.toLowerCase();
    if (q.includes(nameLower) || nameLower.includes(q)) {
      const score = nameLower.length + 10;
      if (score > bestScore) {
        bestScore = score;
        bestMatch = item;
      }
    }
    for (const alias of item.aliases) {
      const a = alias.toLowerCase();
      if (q.includes(a)) {
        const score = a.length + 5;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = item;
        }
      }
    }
  }

  return bestMatch;
}

export function findMatchingClinic(query: string, clinics: Clinic[]): Clinic | undefined {
  const q = query.toLowerCase();
  for (const clinic of clinics) {
    const baseName = clinic.name.toLowerCase().replace(/\s*phc\b/, '').replace(/\s*model\b/, '').trim();
    if (q.includes(clinic.name.toLowerCase()) || q.includes(baseName) || q.includes(clinic.lga.toLowerCase())) {
      return clinic;
    }
  }
  return undefined;
}

export function parseVoiceCommand(rawText: string): VoiceCommandIntent {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  if (!text) return { type: 'UNKNOWN', rawText };

  // 1. Switch Role
  if (/(switch\s*to|open|show)\s*(state\s*)?(coordinator|admin)/.test(lower)) {
    return { type: 'SWITCH_ROLE', role: 'coordinator', rawText: text };
  }
  if (/(switch\s*to|open|show)\s*(clinic|health\s*worker|nurse)/.test(lower)) {
    return { type: 'SWITCH_ROLE', role: 'health_worker', rawText: text };
  }

  // 2. Approve Dispatch / Acknowledge Alert (Coordinator)
  if (/(approve|confirm|send|authorize|authorise|dispatch|acknowledge)\b.*(dispatch|restock|alert|supply|drugs?|oxytocin|vaccine|phc|baruten|ilorin|share|lafiagi|offa|kosubosu|okelele|edu|ifelodun)/.test(lower)) {
    return {
      type: 'APPROVE_DISPATCH',
      clinicQuery: text,
      itemQuery: text,
      rawText: text,
    };
  }

  // Outbreak watch
  if (/\b(outbreaks?|clusters?|epidemics?|surveillance|cholera|lassa|measles)\b/.test(lower)) {
    return { type: 'QUERY_OUTBREAKS', rawText: text };
  }

  // 3. Query Stock-Outs across Clinics
  if (/(which\s*clinics?|what\s*clinics?|where|list|show).*(stock[\s-]*out|out\s*of\s*stock|empty|critical\s*stock|low\s*stock)/.test(lower) || /stock[\s-]*outs?\s*(across|report|summary)?/.test(lower)) {
    return { type: 'QUERY_STOCK_OUTS', rawText: text };
  }

  // 4. Read Active Alerts
  if (/(read|list|what\s*are|show|tell\s*me).*(active\s*)?(alerts?|escalations?|warnings?|emergencies)/.test(lower)) {
    return { type: 'READ_ALERTS', rawText: text };
  }

  // 5. Clinic Update / Briefing
  if (/(briefing|clinic\s*update|status\s*update|shift\s*update|summary|overview|how\s*is\s*the\s*clinic|read\s*briefing)/.test(lower)) {
    return { type: 'CLINIC_BRIEFING', rawText: text };
  }

  // 6. Dispense Stock
  if (/\b(dispense|dispensed|give|gave|issue|issued|deduct|use|used|remove)\b/.test(lower)) {
    return {
      type: 'DISPENSE_STOCK',
      itemQuery: text,
      quantity: extractQuantity(lower),
      rawText: text,
    };
  }

  // 7. Restock Item
  if (/\b(restock|restocked|add|received|receive|replenish|top\s*up|stock\s*in)\b/.test(lower)) {
    return {
      type: 'RESTOCK_ITEM',
      itemQuery: text,
      quantity: extractQuantity(lower),
      rawText: text,
    };
  }

  // 8. Check Specific Drug / Vaccine Stock
  if (/\b(check|how\s*much|how\s*many|stock\s*level|balance|remaining|count)\b/.test(lower)) {
    return {
      type: 'CHECK_STOCK',
      itemQuery: text,
      rawText: text,
    };
  }

  // 9. Triage Patient (explicit trigger OR clear clinical symptom/patient mention)
  const symptoms = extractSymptoms(lower);
  const vitals = extractVitals(lower);
  const explicitTriage = /\b(triage|log|assess|admit|patient|pregnant|infant|baby|child|woman|man)\b/.test(lower);

  if (explicitTriage && (symptoms.length > 0 || Object.keys(vitals).length > 0)) {
    const { ageGroup, sex } = extractAgeGroupAndSex(lower);
    return {
      type: 'TRIAGE_PATIENT',
      ageGroup,
      sex,
      ageStated: mentionsAge(lower),
      symptoms,
      vitals,
      notes: `Voice intake: "${text}"`,
      rawText: text,
    };
  }

  if (symptoms.length > 0) {
    const { ageGroup, sex } = extractAgeGroupAndSex(lower);
    return {
      type: 'TRIAGE_PATIENT',
      ageGroup,
      sex,
      ageStated: mentionsAge(lower),
      symptoms,
      vitals,
      notes: `Voice intake: "${text}"`,
      rawText: text,
    };
  }

  // "New patient" with no details yet: the assistant asks for them
  if (/\b(new\s*patient|start\s*triage|triage\s*(a\s*)?patient|register\s*(a\s*)?patient|next\s*patient)\b/.test(lower) || /\b(triage|patient|pregnant|infant|baby|child|woman)\b/.test(lower)) {
    const { ageGroup, sex } = extractAgeGroupAndSex(lower);
    return {
      type: 'TRIAGE_PATIENT',
      ageGroup,
      sex,
      ageStated: mentionsAge(lower),
      symptoms: [],
      vitals,
      notes: `Voice intake: "${text}"`,
      rawText: text,
    };
  }

  return { type: 'UNKNOWN', rawText: text };
}
