import {
  AgeGroup,
  Clinic,
  InventoryItem,
  StockStatus,
  SymptomId,
  SymptomOption,
  TriageInput,
  TriageResult,
} from '../types';

export const AGE_GROUP_META: Record<
  AgeGroup,
  { label: string; shortLabel: string; spoken: string; defaultSex?: 'Female' | 'Male' }
> = {
  infant: {
    label: 'Infant (<1 yr)',
    shortLabel: 'Infant (<1yr)',
    spoken: 'Infant under 1 year',
  },
  child_1_5: {
    label: 'Child (1–5 yrs)',
    shortLabel: 'Child 1–5yr',
    spoken: 'Child aged 1 to 5 years',
  },
  youth_6_17: {
    label: 'Child / Youth (6–17 yrs)',
    shortLabel: 'Youth 6–17yr',
    spoken: 'Child or youth aged 6 to 17 years',
  },
  adult: {
    label: 'Adult (18+ yrs)',
    shortLabel: 'Adult',
    spoken: 'Adult patient',
  },
  pregnant: {
    label: 'Pregnant Woman',
    shortLabel: 'Pregnant Woman',
    spoken: 'Pregnant woman',
    defaultSex: 'Female',
  },
};

export const SYMPTOM_OPTIONS: SymptomOption[] = [
  {
    id: 'difficulty_breathing',
    label: 'Difficulty Breathing / Fast Breathing',
    shortLabel: 'Difficulty Breathing',
    redFlag: true,
    category: 'danger',
  },
  {
    id: 'convulsions_lethargy',
    label: 'Convulsions / Unconscious / Lethargy',
    shortLabel: 'Convulsions / Lethargy',
    redFlag: true,
    category: 'danger',
  },
  {
    id: 'vaginal_bleeding_pregnancy',
    label: 'Vaginal Bleeding in Pregnancy',
    shortLabel: 'Vaginal Bleeding (Pregnancy)',
    redFlag: true,
    category: 'danger',
  },
  {
    id: 'severe_headache_blurred_vision',
    label: 'Severe Headache / Blurred Vision',
    shortLabel: 'Severe Headache / Blurred Vision',
    redFlag: true,
    category: 'danger',
  },
  {
    id: 'high_fever',
    label: 'High Fever (≥ 38.5°C / Hot Body)',
    shortLabel: 'High Fever',
    category: 'priority',
  },
  {
    id: 'persistent_vomiting_diarrhea',
    label: 'Persistent Vomiting / Diarrhea',
    shortLabel: 'Vomiting / Diarrhea',
    category: 'priority',
  },
  {
    id: 'severe_dehydration',
    label: 'Sunken Eyes / Unable to Drink / Dehydration',
    shortLabel: 'Severe Dehydration',
    redFlag: true,
    category: 'danger',
  },
  {
    id: 'chest_pain',
    label: 'Chest Pain / Tightness',
    shortLabel: 'Chest Pain',
    category: 'priority',
  },
  {
    id: 'mild_cough_cold',
    label: 'Mild Cough / Catarrh / Cold',
    shortLabel: 'Mild Cough / Cold',
    category: 'routine',
  },
  {
    id: 'minor_wound',
    label: 'Minor Wound / Laceration',
    shortLabel: 'Minor Wound',
    category: 'routine',
  },
  {
    id: 'skin_rash',
    label: 'Skin Rash / Itching',
    shortLabel: 'Skin Rash',
    category: 'routine',
  },
  {
    id: 'general_fatigue',
    label: 'Body Ache / General Fatigue',
    shortLabel: 'Body Ache / Fatigue',
    category: 'routine',
  },
];

export const SYMPTOM_LABEL_MAP: Record<SymptomId, string> = SYMPTOM_OPTIONS.reduce(
  (acc, s) => {
    acc[s.id] = s.shortLabel;
    return acc;
  },
  {} as Record<SymptomId, string>
);

export function getStockStatus(item: Pick<InventoryItem, 'currentStock' | 'reorderThreshold'>): StockStatus {
  if (item.currentStock <= 0) return 'CRITICAL';
  if (item.currentStock <= item.reorderThreshold) return 'LOW';
  return 'HEALTHY';
}

export function evaluateTriage(input: TriageInput, clinic?: Clinic): TriageResult {
  const { ageGroup, symptoms, vitals } = input;
  const has = (id: SymptomId) => symptoms.includes(id);
  const referralHospital = clinic?.referralHospital ?? 'Nearest General Hospital';

  const criticalReasons: string[] = [];
  const moderateReasons: string[] = [];
  const steps: string[] = [];

  const isPregnant = ageGroup === 'pregnant';
  const isInfant = ageGroup === 'infant';
  const isYoungChild = ageGroup === 'child_1_5';

  const highBpCritical =
    (vitals.bpSystolic !== undefined && vitals.bpSystolic >= 160) ||
    (vitals.bpDiastolic !== undefined && vitals.bpDiastolic >= 110);
  const elevatedBpPregnancy =
    isPregnant &&
    ((vitals.bpSystolic !== undefined && vitals.bpSystolic >= 140) ||
      (vitals.bpDiastolic !== undefined && vitals.bpDiastolic >= 90));
  const hyperpyrexia = vitals.tempC !== undefined && vitals.tempC >= 39.5;
  const highTemp = vitals.tempC !== undefined && vitals.tempC >= 38.5;
  const infantFever = isInfant && (has('high_fever') || (vitals.tempC !== undefined && vitals.tempC >= 38.0));
  const criticalPulse =
    vitals.pulse !== undefined &&
    ((isInfant && (vitals.pulse > 160 || vitals.pulse < 90)) ||
      (!isInfant && (vitals.pulse > 130 || vitals.pulse < 50)));

  // --- OBSTETRIC DANGER SIGNS ---
  if (isPregnant && (has('severe_headache_blurred_vision') || elevatedBpPregnancy)) {
    criticalReasons.push(
      'Suspected severe pre-eclampsia / eclampsia risk (pregnant woman with severe headache, blurred vision, or elevated blood pressure).'
    );
    steps.push('Check blood pressure immediately and repeat in 15 minutes; check urine dipstick for protein if available.');
    steps.push('Position patient in left lateral position in a quiet, shaded observation bay.');
    steps.push('Prepare Magnesium Sulfate (MgSO4) loading protocol per National Standing Orders and establish IV access.');
    steps.push(`Initiate urgent emergency referral to ${referralHospital} with skilled birth attendant escort.`);
  }

  if (has('vaginal_bleeding_pregnancy')) {
    criticalReasons.push(
      'Obstetric hemorrhage warning: vaginal bleeding in pregnancy requires immediate emergency obstetric care.'
    );
    steps.push('Do NOT perform vaginal examination; assess pulse, blood pressure, and estimated blood loss immediately.');
    steps.push('Establish large-bore IV line and begin Ringers Lactate / Normal Saline infusion to prevent shock.');
    steps.push('Keep patient warm, legs slightly elevated, and arrange emergency transport to ' + referralHospital + '.');
  }

  // --- RESPIRATORY & NEUROLOGICAL DANGER SIGNS ---
  if (has('convulsions_lethargy')) {
    criticalReasons.push(
      'Neurological emergency: active convulsions, lethargy, or altered consciousness (rule out cerebral malaria, meningitis, or eclampsia).'
    );
    steps.push('Place patient in recovery position, clear airway, and protect from injury without restraining.');
    steps.push('Check blood glucose / give pre-referral rectal artesunate or IV/IM dextrose per standing orders.');
    steps.push(`Arrange immediate emergency referral to ${referralHospital}.`);
  }

  if (has('difficulty_breathing')) {
    criticalReasons.push(
      isInfant || isYoungChild
        ? 'IMCI danger sign: respiratory distress / fast breathing or chest indrawing in a young child.'
        : 'Acute respiratory distress: difficulty breathing requires immediate airway and oxygen assessment.'
    );
    steps.push('Position upright, clear nasal/airway secretions, and count respiratory rate for 1 full minute.');
    steps.push('Administer supplemental oxygen if available and check SpO2.');
    if (isInfant || isYoungChild) {
      steps.push('Give first pre-referral dose of appropriate antibiotic (Amoxicillin/Gentamicin per IMCI) and keep child warm.');
    }
    steps.push(`Refer urgently to ${referralHospital} for emergency respiratory support.`);
  }

  // --- INFANT & DEHYDRATION DANGER SIGNS ---
  if (infantFever) {
    criticalReasons.push(
      'Young infant (<1 yr) with high fever: high risk of serious bacterial infection or severe malaria.'
    );
    steps.push('Perform rapid Malaria RDT immediately and check infant responsiveness and feeding ability.');
    steps.push('Keep infant warm (skin-to-skin if chilled) or tepid sponge if temp ≥ 39°C; give weight-based antipyretic.');
    steps.push(`Give first pre-referral antibiotic dose per IMCI and refer promptly to ${referralHospital}.`);
  }

  if (has('severe_dehydration') || ((isInfant || isYoungChild) && has('persistent_vomiting_diarrhea') && has('high_fever'))) {
    criticalReasons.push(
      'Severe dehydration / inability to tolerate oral fluids: risk of hypovolemic shock.'
    );
    steps.push('Begin Plan C IV fluid rehydration (Ringers Lactate) or supervised frequent ORS sips if IV unavailable.');
    steps.push('Monitor capillary refill, urine output, and mental alertness every 15 minutes.');
    steps.push(`Escalate for emergency transfer to ${referralHospital} if unable to drink or lethargic.`);
  }

  // --- CRITICAL VITALS ---
  if (highBpCritical) {
    criticalReasons.push(
      `Hypertensive crisis detected (BP ${vitals.bpSystolic ?? '?'} / ${vitals.bpDiastolic ?? '?'} mmHg).`
    );
    steps.push('Keep patient resting calmly; recheck BP in 10 minutes using correct cuff size.');
    steps.push(`Prepare emergency referral to ${referralHospital} for parenteral antihypertensive evaluation.`);
  }

  if (hyperpyrexia) {
    criticalReasons.push(`Dangerously high temperature recorded (${vitals.tempC?.toFixed(1)}°C).`);
    steps.push('Perform immediate tepid sponging, administer Paracetamol, and run Malaria RDT.');
  }

  if (criticalPulse) {
    criticalReasons.push(`Abnormal critical pulse rate (${vitals.pulse} bpm) indicating hemodynamic stress.`);
    steps.push('Reassess airway, breathing, circulation (ABC), and prepare for urgent referral.');
  }

  // Oxygen saturation (pulse oximeter)
  if (vitals.spo2 !== undefined && vitals.spo2 < 90) {
    criticalReasons.push(`Low oxygen saturation (SpO2 ${vitals.spo2}%): hypoxaemia needs oxygen and urgent referral.`);
    steps.push('Give oxygen if available, keep the patient upright, and recheck SpO2 after 5 minutes.');
    steps.push(`Refer urgently to ${referralHospital} with oxygen during transfer if possible.`);
  }

  // Severe acute malnutrition in children 6–59 months (MUAC)
  if (vitals.muacCm !== undefined && (isInfant || isYoungChild) && vitals.muacCm < 11.5) {
    criticalReasons.push(`Severe acute malnutrition (MUAC ${vitals.muacCm} cm, below 11.5 cm).`);
    steps.push('Check for oedema of both feet, appetite (RUTF test) and medical complications.');
    steps.push('Keep the child warm, give sugar water or feeds to prevent low blood sugar.');
    steps.push(`Refer to the stabilisation centre at ${referralHospital} if complicated; otherwise enrol in outpatient therapeutic care (OTP).`);
  }

  // Return CRITICAL if any red flag matched
  if (criticalReasons.length > 0) {
    const uniqueSteps = Array.from(new Set(steps));
    const symptomNames = symptoms.map((s) => SYMPTOM_LABEL_MAP[s]).join(', ') || 'critical vitals';
    const ageSpoken = AGE_GROUP_META[ageGroup].spoken;

    let spokenAlert = `Critical referral alert: ${ageSpoken} with ${symptomNames}. `;
    if (isPregnant && (has('severe_headache_blurred_vision') || elevatedBpPregnancy)) {
      spokenAlert += `Check blood pressure immediately, prepare magnesium sulfate protocol, and generate referral note for ${referralHospital}.`;
    } else if (has('vaginal_bleeding_pregnancy')) {
      spokenAlert += `Start I V fluids immediately, do not perform vaginal exam, and arrange emergency transfer to ${referralHospital}.`;
    } else if (has('difficulty_breathing')) {
      spokenAlert += `Assess airway and breathing immediately, position upright, and arrange urgent referral to ${referralHospital}.`;
    } else if (has('convulsions_lethargy')) {
      spokenAlert += `Place in recovery position, secure airway, give pre-referral treatment, and transfer immediately to ${referralHospital}.`;
    } else {
      spokenAlert += `${uniqueSteps[0] ?? 'Stabilize patient immediately.'} Generate referral note for ${referralHospital}.`;
    }

    return {
      severity: 'CRITICAL',
      title: 'Immediate Referral Required',
      summary: `${AGE_GROUP_META[ageGroup].label} flagged with red-flag clinical signs requiring stabilization and emergency referral.`,
      reasons: criticalReasons,
      stabilizationSteps: uniqueSteps,
      referralRecommended: true,
      referralTarget: referralHospital,
      spokenAlert,
    };
  }

  // --- MODERATE / PRIORITY EVALUATION ---
  if (has('high_fever') || highTemp) {
    moderateReasons.push(
      `Acute febrile illness${vitals.tempC ? ` (${vitals.tempC.toFixed(1)}°C)` : ''}: requires prompt Malaria RDT and clinical assessment.`
    );
    steps.push('Perform Malaria Rapid Diagnostic Test (mRDT) before dispensing antimalarials.');
    steps.push('Administer weight/age-appropriate Paracetamol and dispense Artemether-Lumefantrine (ACT) if RDT positive.');
    steps.push('Counsel caregiver on danger signs (convulsions, persistent vomiting, difficulty breathing) and 48-hour follow-up.');
  }

  if (has('persistent_vomiting_diarrhea')) {
    moderateReasons.push('Persistent vomiting or diarrhea: moderate dehydration risk requiring supervised oral rehydration.');
    steps.push('Initiate ORS (Oral Rehydration Salts) in clinic under observation using small frequent sips.');
    if (isInfant || isYoungChild) {
      steps.push('Dispense Zinc 20mg daily for 10 days alongside ORS co-pack and advise continued breastfeeding/feeding.');
    }
  }

  if (has('chest_pain')) {
    moderateReasons.push('Chest pain reported: requires priority clinician/CHEW review and vital signs monitoring.');
    steps.push('Record blood pressure, pulse, respiratory rate, and temperature; keep patient seated and calm.');
    steps.push(`Refer to ${referralHospital} immediately if pain radiates, worsens, or causes shortness of breath.`);
  }

  if (has('severe_headache_blurred_vision') && !isPregnant) {
    moderateReasons.push('Severe headache with visual disturbance: check blood pressure and evaluate for hypertension or severe malaria.');
    steps.push('Measure blood pressure immediately and perform Malaria RDT.');
    steps.push('Observe in clinic; escalate to General Hospital if BP ≥ 160/110 or neurological signs develop.');
  }

  if (vitals.spo2 !== undefined && vitals.spo2 >= 90 && vitals.spo2 < 94) {
    moderateReasons.push(`Borderline oxygen saturation (SpO2 ${vitals.spo2}%).`);
    steps.push('Recheck SpO2 at rest; refer if it falls below 90% or breathing worsens.');
  }

  if (vitals.muacCm !== undefined && (isInfant || isYoungChild) && vitals.muacCm >= 11.5 && vitals.muacCm < 12.5) {
    moderateReasons.push(`Moderate acute malnutrition (MUAC ${vitals.muacCm} cm).`);
    steps.push('Enrol in supplementary feeding, counsel the caregiver on feeding, and review in 2 weeks.');
  }

  if (isPregnant && symptoms.length > 0) {
    moderateReasons.push('Antenatal patient presenting with acute symptoms: prioritize obstetric screening.');
    steps.push('Check maternal blood pressure, temperature, and fetal movement/heart rate if gestational age permits.');
  }

  if (moderateReasons.length > 0) {
    const uniqueSteps = Array.from(new Set(steps));
    const symptomNames = symptoms.map((s) => SYMPTOM_LABEL_MAP[s]).join(', ') || 'elevated vitals';
    return {
      severity: 'MODERATE',
      title: 'Priority Clinic Review',
      summary: `${AGE_GROUP_META[ageGroup].label} requires priority nurse/CHEW assessment and targeted clinic treatment.`,
      reasons: moderateReasons,
      stabilizationSteps: uniqueSteps,
      referralRecommended: false,
      referralTarget: referralHospital,
      spokenAlert: `Moderate priority triage logged for ${AGE_GROUP_META[ageGroup].spoken} with ${symptomNames}. ${uniqueSteps[0] ?? 'Prioritize clinic review and monitor vitals.'}`,
    };
  }

  // --- ROUTINE / OUTPATIENT ---
  const routineSteps = [
    'Complete standard outpatient consultation and record full vitals in the PHC register.',
  ];
  if (has('minor_wound')) {
    routineSteps.push('Clean wound with normal saline/antiseptic, apply sterile dressing, and verify Tetanus Toxoid (TT) status.');
  }
  if (has('mild_cough_cold')) {
    routineSteps.push('Provide supportive hydration advice, soothing home remedies, and return precautions if breathing worsens.');
  }
  if (has('skin_rash')) {
    routineSteps.push('Inspect rash distribution, rule out measles/varicella, and provide soothing topical care if uncomplicated.');
  }
  if (routineSteps.length === 1) {
    routineSteps.push('Provide symptomatic relief, health education, and advise returning promptly if fever or danger signs appear.');
  }

  const symptomNames = symptoms.map((s) => SYMPTOM_LABEL_MAP[s]).join(', ') || 'routine consultation';

  return {
    severity: 'ROUTINE',
    title: 'Standard Outpatient Care',
    summary: `No immediate clinical danger signs detected for ${AGE_GROUP_META[ageGroup].label.toLowerCase()}.`,
    reasons: ['Stable presentation with no IMCI or maternal red-flag signs identified.'],
    stabilizationSteps: routineSteps,
    referralRecommended: false,
    spokenAlert: `Routine triage logged for ${AGE_GROUP_META[ageGroup].spoken} with ${symptomNames}. No danger signs detected; proceed with standard outpatient care.`,
  };
}
