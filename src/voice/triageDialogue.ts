import { AgeGroup, Sex, SymptomId, TriageInput, Vitals } from '../types';
import { evaluateTriage } from '../engine/triageEngine';
import { extractAgeGroupAndSex, extractSymptoms, mentionsAge } from './intentParser';

/*
  Voice follow-up questions (PRD 5.1).
  After a spoken intake, the assistant asks for what is missing, one short question
  at a time: age, then danger signs that fit the patient, then key readings.
  It stops asking the moment a danger sign makes the case Red, so an emergency is
  never held up by questions.
*/

export interface TriageDraft {
  ageGroup: AgeGroup;
  sex: Sex;
  ageStated: boolean;
  symptoms: SymptomId[];
  vitals: Vitals;
  intake: string;
  /** Questions already asked, so none repeats. */
  asked: string[];
  /** How many times each question was not understood. */
  misses: Record<string, number>;
  /** Question and answer pairs, kept for the patient record. */
  log: { q: string; a: string }[];
}

export type Answer = 'yes' | 'no' | 'skip' | 'unclear';

export interface DialogueStep {
  id: string;
  question: string;
  /** Short label for the patient record, e.g. "Vaginal bleeding". */
  note: string;
  /** Quick replies shown as buttons, for typing or noisy rooms. */
  options: string[];
  apply: (answer: string, draft: TriageDraft) => TriageDraft | null; // null = not understood
}

export const MAX_QUESTIONS = 5;

export function newDraft(init: { ageGroup: AgeGroup; sex: Sex; ageStated: boolean; symptoms: SymptomId[]; vitals: Vitals; intake: string }): TriageDraft {
  return { ...init, asked: [], misses: {}, log: [] };
}

export function toTriageInput(d: TriageDraft): TriageInput {
  const followUp = d.log.length ? ` Follow-up: ${d.log.map((x) => `${x.q}: ${x.a}`).join('; ')}.` : '';
  return {
    ageGroup: d.ageGroup,
    sex: d.sex,
    symptoms: d.symptoms,
    vitals: d.vitals,
    notes: `Voice intake: "${d.intake}".${followUp}`,
  };
}

export function isCancel(text: string) {
  return /^\s*(cancel|stop|never ?mind|forget it|abort)\b/i.test(text);
}

export function readYesNo(text: string): Answer {
  const t = text.toLowerCase().trim();
  if (/\b(skip|don'?t know|not sure|unknown|no idea|pass)\b/.test(t)) return 'skip';
  if (/^(no|nope|nah|not|none|negative|never)\b|\b(no he|no she|is not|isn'?t|hasn'?t|has not|doesn'?t|did not|didn'?t)\b/.test(t)) return 'no';
  if (/^(yes|yeah|yep|yea|ya|correct|true|right|sure|affirmative|she is|he is|she has|he has|they are|it is)\b|\b(yes)\b/.test(t)) return 'yes';
  return 'unclear';
}

function readNumber(text: string): number | null {
  const m = text.replace(',', '.').match(/(\d{1,3}(?:\.\d)?)/);
  return m ? parseFloat(m[1]) : null;
}

const add = (d: TriageDraft, s: SymptomId): TriageDraft => (d.symptoms.includes(s) ? d : { ...d, symptoms: [...d.symptoms, s] });

/** A yes/no question that adds a symptom when the answer is yes. */
function signQuestion(id: string, note: string, question: string, symptom: SymptomId): DialogueStep {
  return {
    id,
    note,
    question,
    options: ['Yes', 'No', 'Not sure'],
    apply: (answer, d) => {
      const a = readYesNo(answer);
      if (a === 'unclear') return null;
      return a === 'yes' ? add(d, symptom) : d;
    },
  };
}

function patientWord(d: TriageDraft) {
  return d.ageGroup === 'infant' ? 'the baby' : d.ageGroup === 'child_1_5' ? 'the child' : d.ageGroup === 'pregnant' ? 'she' : 'the patient';
}

function candidates(d: TriageDraft): DialogueStep[] {
  const who = patientWord(d);
  const steps: DialogueStep[] = [];
  const has = (s: SymptomId) => d.symptoms.includes(s);
  const young = d.ageGroup === 'infant' || d.ageGroup === 'child_1_5';

  if (!d.ageStated) {
    steps.push({
      id: 'age',
      note: 'Age',
      question: 'How old is the patient? You can say a baby, a young child, a pregnant woman, or an adult.',
      options: ['Baby', 'Child under 5', 'Pregnant woman', 'Adult'],
      apply: (answer, draft) => {
        const lower = answer.toLowerCase();
        const years = lower.match(/(\d{1,2})[\s-]*(years?|yrs?)/);
        const months = lower.match(/(\d{1,2})[\s-]*months?/);
        let ageGroup: AgeGroup | null = null;
        if (months && parseInt(months[1], 10) < 12) ageGroup = 'infant';
        else if (years) {
          const y = parseInt(years[1], 10);
          ageGroup = y < 1 ? 'infant' : y <= 5 ? 'child_1_5' : y <= 17 ? 'youth_6_17' : 'adult';
        } else if (mentionsAge(lower)) ageGroup = extractAgeGroupAndSex(lower).ageGroup;
        else if (/\b(adult|grown|elderly|old (man|woman))\b/.test(lower)) ageGroup = 'adult';
        const symptoms = [...new Set([...draft.symptoms, ...extractSymptoms(lower)])];
        if (!ageGroup) return null;
        const sex: Sex = ageGroup === 'pregnant' || /\b(girl|female|woman|daughter|mother|lady)\b/.test(lower) ? 'Female' : draft.sex;
        return { ...draft, ageGroup, sex, ageStated: true, symptoms };
      },
    });
    return steps; // the other questions depend on the age, so ask it first
  }

  if (d.symptoms.length === 0) {
    steps.push({
      id: 'complaint',
      note: 'Main problem',
      question: 'What is the main problem? For example fever, cough, diarrhoea, bleeding or difficulty breathing.',
      options: ['Fever', 'Cough', 'Diarrhoea', 'Difficulty breathing'],
      apply: (answer, draft) => {
        const found = extractSymptoms(answer.toLowerCase());
        return found.length ? { ...draft, symptoms: [...new Set([...draft.symptoms, ...found])] } : null;
      },
    });
    return steps;
  }

  if (d.ageGroup === 'pregnant') {
    if (!has('vaginal_bleeding_pregnancy')) steps.push(signQuestion('bleeding', 'Vaginal bleeding', 'Is she bleeding from the vagina?', 'vaginal_bleeding_pregnancy'));
    if (!has('severe_headache_blurred_vision'))
      steps.push(signQuestion('headache', 'Severe headache or blurred vision', 'Does she have a severe headache or blurred vision?', 'severe_headache_blurred_vision'));
  }

  if (!has('convulsions_lethargy'))
    steps.push(signQuestion('convulsions', 'Fits or very sleepy', `Has ${who} had fits, or ${who === 'she' ? 'is she' : 'are they'} very sleepy and hard to wake?`, 'convulsions_lethargy'));

  if (!has('difficulty_breathing'))
    steps.push(signQuestion('breathing', 'Difficulty breathing', `Is ${who} struggling to breathe, or breathing very fast?`, 'difficulty_breathing'));

  if (young && (has('persistent_vomiting_diarrhea') || has('high_fever')) && !has('severe_dehydration')) {
    steps.push({
      id: 'drink',
      note: 'Able to drink or breastfeed',
      question: `Can ${who} drink or breastfeed?`,
      options: ['Yes', 'No', 'Not sure'],
      apply: (answer, draft) => {
        const a = readYesNo(answer);
        if (a === 'unclear') return null;
        return a === 'no' ? add(draft, 'severe_dehydration') : draft; // "No, cannot drink" is the danger sign
      },
    });
  }

  if ((d.ageGroup === 'adult' || d.ageGroup === 'youth_6_17') && !has('chest_pain') && has('difficulty_breathing'))
    steps.push(signQuestion('chest', 'Chest pain', `Does ${who} have chest pain?`, 'chest_pain'));

  if (has('high_fever') && d.vitals.tempC === undefined) {
    steps.push({
      id: 'temp',
      note: 'Temperature',
      question: 'What is the temperature? Say the number, or say skip.',
      options: ['37.5', '38.5', '39.5', 'Skip'],
      apply: (answer, draft) => {
        if (readYesNo(answer) === 'skip' || /^\s*no\b/i.test(answer)) return draft;
        const n = readNumber(answer);
        if (n === null || n < 34 || n > 43) return null;
        return { ...draft, vitals: { ...draft.vitals, tempC: n } };
      },
    });
  }

  if (has('difficulty_breathing') && d.vitals.spo2 === undefined) {
    steps.push({
      id: 'spo2',
      note: 'Oxygen level',
      question: 'If you have a pulse oximeter, what is the oxygen level? Say the number, or say skip.',
      options: ['98', '92', '88', 'Skip'],
      apply: (answer, draft) => {
        if (readYesNo(answer) === 'skip' || /^\s*no\b/i.test(answer)) return draft;
        const n = readNumber(answer);
        if (n === null || n < 50 || n > 100) return null;
        return { ...draft, vitals: { ...draft.vitals, spo2: Math.round(n) } };
      },
    });
  }

  if (young && d.vitals.muacCm === undefined && (has('persistent_vomiting_diarrhea') || has('general_fatigue') || has('high_fever'))) {
    steps.push({
      id: 'muac',
      note: 'MUAC (cm)',
      question: 'What is the arm measurement, the MUAC, in centimetres? Or say skip.',
      options: ['13', '12', '11', 'Skip'],
      apply: (answer, draft) => {
        if (readYesNo(answer) === 'skip' || /^\s*no\b/i.test(answer)) return draft;
        const n = readNumber(answer);
        if (n === null || n < 5 || n > 30) return null;
        return { ...draft, vitals: { ...draft.vitals, muacCm: n } };
      },
    });
  }

  return steps;
}

/** The next question to ask, or null when the patient can be logged. */
export function nextStep(d: TriageDraft): DialogueStep | null {
  const answered = d.log.length;
  if (answered >= MAX_QUESTIONS) return null;
  // Already Red: log it now. An emergency should not wait for questions.
  if (d.symptoms.length && d.ageStated && evaluateTriage(toTriageInput(d)).severity === 'CRITICAL') return null;
  return candidates(d).find((s) => !d.asked.includes(s.id)) ?? null;
}

/** Applies an answer. Returns the updated draft and whether it was understood. */
export function answerStep(step: DialogueStep, answer: string, d: TriageDraft): { draft: TriageDraft; understood: boolean } {
  const next = step.apply(answer, d);
  if (next) {
    return { draft: { ...next, asked: [...next.asked, step.id], log: [...next.log, { q: step.note, a: answer.trim() }] }, understood: true };
  }
  const misses = (d.misses[step.id] ?? 0) + 1;
  // Ask once more, then move on rather than trap the nurse in a loop
  const giveUp = misses >= 2;
  return {
    draft: { ...d, misses: { ...d.misses, [step.id]: misses }, asked: giveUp ? [...d.asked, step.id] : d.asked },
    understood: false,
  };
}
