import { useCallback, useEffect, useMemo, useState } from 'react';
import { StaffUser, initials, useAuth } from './auth/auth';
import { LoginScreen } from './components/LoginScreen';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Activity, ArrowLeftRight, Bell, Building2, ClipboardCheck, House, LogOut, Package, RefreshCw, RotateCcw, Users, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { OutbreakScreen } from './components/OutbreakScreen';
import { detectOutbreaks, OutbreakSignal, SYNDROMES, signalSentence } from './engine/outbreak';
import { InstallButton } from './components/InstallButton';
import { AlertRecord, DispensedItem, StockBatch, TriageInput, TriageRecord, VoiceCommandIntent } from './types';
import { useKwaraCareStore } from './store/useKwaraCareStore';
import { newDraft, nextStep, answerStep, isCancel, toTriageInput, TriageDraft } from './voice/triageDialogue';
import { useVoiceAgent, VoiceActionOutcome } from './hooks/useVoiceAgent';
import { evaluateTriage, getStockStatus } from './engine/triageEngine';
import { findMatchingClinic, findMatchingInventoryItem } from './voice/intentParser';
import { ReferralNoteModal } from './components/ReferralNoteModal';
import { VoiceAssistant } from './components/VoiceAssistant';
import { TriageFlow } from './components/TriageFlow';
import { PatientSheet } from './components/patients';
import { HomeScreen, PatientsScreen, StockScreen } from './components/screens';
import { OIC_ACTOR, ShareStockScreen, StateAlertsScreen, StateClinicsScreen } from './components/stateScreens';
import { ReviewScreen } from './components/ReviewScreen';
import { TransferSuggestion } from './engine/stock';
import { Screen, Sheet, Toast, ToastTone } from './components/ui';

function ClinicApp({ user, onSignOut }: { user: StaffUser; onSignOut: () => void }) {
  const {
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
    recordDispensed,
    transferStock,
    updateAlertStatus,
    approveDispatchForClinic,
    resetDemoData,
  } = useKwaraCareStore();

  // The signed-in account decides the view and, for nurses, the clinic
  useEffect(() => {
    setRole(user.role);
    if (user.clinicId) setSelectedClinicId(user.clinicId);
  }, [user, setRole, setSelectedClinicId]);

  const [profileOpen, setProfileOpen] = useState(false);
  const [workerTab, setWorkerTab] = useState<'home' | 'patients' | 'stock' | 'review'>('home');
  const [stateTab, setStateTab] = useState<'alerts' | 'outbreaks' | 'clinics' | 'share'>('alerts');
  const [openPatientId, setOpenPatientId] = useState<string | null>(null);
  const [triageOpen, setTriageOpen] = useState(false);
  const [referralRecord, setReferralRecord] = useState<TriageRecord | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  const notify = useCallback((text: string, tone: ToastTone = 'success') => setToast({ text, tone }), []);

  const activeAlerts = useMemo(
    () => state.alerts.filter((a) => a.status === 'Active' || a.status === 'Acknowledged'),
    [state.alerts]
  );

  // Build live spoken briefing text
  const buildBriefingText = useCallback((): string => {
    if (state.role === 'health_worker') {
      const critCount = clinicTriageRecords.filter((t) => t.result.severity === 'CRITICAL').length;
      const waitingCount = clinicTriageRecords.filter((t) => t.status === 'Waiting').length;
      const stockOuts = clinicInventory.filter((i) => getStockStatus(i) === 'CRITICAL');
      const lowItems = clinicInventory.filter((i) => getStockStatus(i) === 'LOW');

      const parts = [
        `Shift briefing for ${selectedClinic.name}, ${selectedClinic.lga} L G A.`,
        `${clinicTriageRecords.length} patients triaged today, including ${critCount} critical ${
          critCount === 1 ? 'case' : 'cases'
        } and ${waitingCount} currently waiting.`,
      ];

      if (stockOuts.length > 0) {
        parts.push(
          `Critical stock-outs: ${stockOuts.map((i) => i.name).join(', ')}.`
        );
      } else if (lowItems.length > 0) {
        parts.push(
          `Low stock items below threshold: ${lowItems
            .map((i) => `${i.name} at ${i.currentStock} ${i.unit}`)
            .join(', ')}.`
        );
      } else {
        parts.push('All essential medicines and vaccines are currently at healthy stock levels.');
      }
      return parts.join(' ');
    }

    // State Health Coordinator briefing
    const critAlerts = activeAlerts.filter((a) => a.severity === 'CRITICAL');
    const stockOutItems = state.inventory.filter((i) => getStockStatus(i) === 'CRITICAL');
    const affectedClinicIds = new Set(stockOutItems.map((i) => i.clinicId));
    const affectedClinics = state.clinics
      .filter((c) => affectedClinicIds.has(c.id))
      .map((c) => `${c.name} in ${c.lga}`);

    const parts = [
      `Kwara State Primary Healthcare status briefing.`,
      `${state.triageRecords.length} patients triaged today across ${state.clinics.length} monitored clinics, with ${
        state.triageRecords.filter((t) => t.result.severity === 'CRITICAL').length
      } critical referrals.`,
      `There are ${activeAlerts.length} open alerts, including ${critAlerts.length} critical escalations.`,
    ];
    if (affectedClinics.length > 0) {
      parts.push(
        `Clinics currently experiencing critical stock-outs are: ${affectedClinics.join(', ')}.`
      );
    } else {
      parts.push('No clinics currently have zero-stock emergencies.');
    }
    return parts.join(' ');
  }, [activeAlerts, clinicInventory, clinicTriageRecords, selectedClinic, state.clinics, state.inventory, state.role, state.triageRecords]);

  const outbreakSignals = useMemo(() => detectOutbreaks(state.clinics, state.triageRecords), [state.clinics, state.triageRecords]);
  const outbreakAlerts = outbreakSignals.filter((x) => x.level === 'alert').length;

  // Voice triage with follow-up questions: ask what is missing, then log the patient
  const runVoiceTriage = useCallback(
    (draft: TriageDraft, prefix = ''): VoiceActionOutcome => {
      const step = nextStep(draft);
      if (!step) {
        const record = addTriageRecord(toTriageInput(draft), 'voice');
        setWorkerTab('patients');
        setOpenPatientId(record.id);
        const sev = record.result.severity;
        return {
          spokenResponse: `${prefix}${record.result.spokenAlert}`,
          severity: sev === 'CRITICAL' ? 'critical' : sev === 'MODERATE' ? 'warning' : 'success',
        };
      }
      setOpenPatientId(null); // keep the question in view
      return {
        spokenResponse: `${prefix}${step.question}`,
        severity: 'info',
        followUp: {
          label: `Question ${draft.log.length + 1}`,
          options: step.options,
          onAnswer: (answer) => {
            if (isCancel(answer)) return { spokenResponse: 'Okay, stopped. This patient was not logged.', severity: 'info' };
            const { draft: next, understood } = answerStep(step, answer, draft);
            if (!understood && !next.asked.includes(step.id)) {
              return runVoiceTriage(next, 'Sorry, I did not catch that. ');
            }
            const nowRed = next.symptoms.length > draft.symptoms.length && evaluateTriage(toTriageInput(next)).severity === 'CRITICAL';
            return runVoiceTriage(next, understood ? (nowRed ? 'That is a danger sign. ' : '') : 'I will skip that. ');
          },
          onCancel: () => ({ spokenResponse: 'Okay, stopped. This patient was not logged.', severity: 'info' }),
        },
      };
    },
    [addTriageRecord]
  );

  // Execute parsed voice command intents against live app state
  const handleVoiceIntent = useCallback(
    (intent: VoiceCommandIntent): VoiceActionOutcome => {
      const clinicOnly = ['TRIAGE_PATIENT', 'DISPENSE_STOCK', 'RESTOCK_ITEM', 'CHECK_STOCK'];
      const stateOnly = ['READ_ALERTS', 'QUERY_STOCK_OUTS', 'APPROVE_DISPATCH', 'QUERY_OUTBREAKS'];
      if (user.role === 'coordinator' && clinicOnly.includes(intent.type)) {
        return { spokenResponse: 'That command is for clinic staff. Sign in with a clinic account to log patients or stock.', severity: 'info' };
      }
      if (user.role === 'health_worker' && stateOnly.includes(intent.type)) {
        return { spokenResponse: 'That command is for the state coordinator.', severity: 'info' };
      }

      switch (intent.type) {
        case 'SWITCH_ROLE': {
          return {
            spokenResponse: `You are signed in as ${user.name}. Sign out to use a different account.`,
            severity: 'info',
          };
        }

        case 'CLINIC_BRIEFING': {
          return {
            spokenResponse: buildBriefingText(),
            severity: 'info',
          };
        }

        case 'TRIAGE_PATIENT': {
          const draft = newDraft({
            ageGroup: intent.ageGroup,
            sex: intent.sex,
            ageStated: intent.ageStated,
            symptoms: intent.symptoms,
            vitals: intent.vitals,
            intake: intent.rawText,
          });
          return runVoiceTriage(draft, nextStep(draft) ? 'Okay. ' : '');
        }

        case 'DISPENSE_STOCK': {
          setRole('health_worker');
          setWorkerTab('stock');
          const match = findMatchingInventoryItem(intent.itemQuery, clinicInventory);
          if (!match) {
            return {
              spokenResponse: `I could not match a medicine or vaccine in ${selectedClinic.name} from "${intent.rawText}". Try saying Artemether-Lumefantrine, Amoxicillin, O R S, Paracetamol, Oxytocin, Tetanus, or Pentavalent.`,
              severity: 'warning',
            };
          }
          if (match.currentStock === 0) {
            return {
              spokenResponse: `${match.name} is already out of stock at ${selectedClinic.name} with 0 ${match.unit} remaining. An alert is active for the State Coordinator.`,
              severity: 'critical',
            };
          }
          const outcome = adjustStock(
            match.id,
            -intent.quantity,
            `${selectedClinic.leadNurse} (Voice AI)`
          );
          if (!outcome) {
            return { spokenResponse: 'Unable to update stock right now.', severity: 'warning' };
          }
          const actualDispensed = outcome.previousStock - outcome.newStock;
          const status = getStockStatus(outcome.item);

          if (status === 'CRITICAL') {
            return {
              spokenResponse: `Logged ${actualDispensed} ${match.unit} of ${match.name} dispensed. Critical stock-out warning: stock is now at 0 ${match.unit}. Urgent alert sent to State Coordinator.`,
              severity: 'critical',
            };
          }
          if (status === 'LOW') {
            return {
              spokenResponse: `Logged ${actualDispensed} ${match.unit} of ${match.name} dispensed. Warning: stock is now at ${outcome.newStock} ${match.unit}, below reorder threshold of ${match.reorderThreshold}. Alert sent to State Coordinator.`,
              severity: 'warning',
            };
          }
          return {
            spokenResponse: `Logged ${actualDispensed} ${match.unit} of ${match.name} dispensed. Remaining balance is ${outcome.newStock} ${match.unit}.`,
            severity: 'success',
          };
        }

        case 'RESTOCK_ITEM': {
          setRole('health_worker');
          setWorkerTab('stock');
          const match = findMatchingInventoryItem(intent.itemQuery, clinicInventory);
          if (!match) {
            return {
              spokenResponse: `I could not identify which item to restock from "${intent.rawText}". Please include the drug or vaccine name.`,
              severity: 'warning',
            };
          }
          const outcome = adjustStock(
            match.id,
            intent.quantity,
            `${selectedClinic.leadNurse} (Voice AI)`
          );
          if (!outcome) {
            return { spokenResponse: 'Unable to log restock right now.', severity: 'warning' };
          }
          return {
            spokenResponse: `Restocked ${intent.quantity} ${match.unit} of ${match.name} at ${selectedClinic.name}. New balance is ${outcome.newStock} ${match.unit}.`,
            severity: 'success',
          };
        }

        case 'CHECK_STOCK': {
          const match = findMatchingInventoryItem(intent.itemQuery, clinicInventory);
          if (!match) {
            const lowCount = clinicInventory.filter((i) => getStockStatus(i) !== 'HEALTHY').length;
            return {
              spokenResponse: `At ${selectedClinic.name}, ${lowCount} items are currently low or out of stock. Say a specific item like Check Oxytocin stock for exact counts.`,
              severity: 'info',
            };
          }
          setRole('health_worker');
          setWorkerTab('stock');
          const status = getStockStatus(match);
          const statusWord =
            status === 'CRITICAL'
              ? 'critical stock-out'
              : status === 'LOW'
                ? 'below reorder threshold'
                : 'healthy';
          return {
            spokenResponse: `${match.name} at ${selectedClinic.name} has ${match.currentStock} ${match.unit} remaining, with a reorder threshold of ${match.reorderThreshold}. Status is ${statusWord}.`,
            severity:
              status === 'CRITICAL' ? 'critical' : status === 'LOW' ? 'warning' : 'success',
          };
        }

        case 'READ_ALERTS': {
          setRole('coordinator');
          if (activeAlerts.length === 0) {
            return {
              spokenResponse: 'There are currently no active alerts across monitored Kwara State clinics.',
              severity: 'success',
            };
          }
          const topAlerts = activeAlerts.slice(0, 4);
          const summary = topAlerts
            .map((a, idx) => `${idx + 1}: ${a.clinicName} in ${a.lga}, ${a.title}.`)
            .join(' ');
          return {
            spokenResponse: `There are ${activeAlerts.length} active alerts across Kwara State. Top escalations: ${summary}`,
            severity: activeAlerts.some((a) => a.severity === 'CRITICAL') ? 'critical' : 'warning',
          };
        }

        case 'QUERY_OUTBREAKS': {
          setStateTab('outbreaks');
          const flagged = outbreakSignals.filter((x) => x.level !== 'normal');
          if (flagged.length === 0) return { spokenResponse: 'No LGA shows an unusual rise in cases.', severity: 'success' };
          return {
            spokenResponse: `${flagged.length === 1 ? 'One warning' : `${flagged.length} warnings`}. ${flagged.map(signalSentence).join(' ')}`,
            severity: flagged.some((x) => x.level === 'alert') ? 'critical' : 'warning',
          };
        }

        case 'QUERY_STOCK_OUTS': {
          setRole('coordinator');
          const zeroItems = state.inventory.filter((i) => i.currentStock <= 0);
          if (zeroItems.length === 0) {
            return {
              spokenResponse: 'Good news: no Kwara clinics currently have a zero-unit stock-out.',
              severity: 'success',
            };
          }
          const grouped = new Map<string, string[]>();
          for (const item of zeroItems) {
            const clinic = state.clinics.find((c) => c.id === item.clinicId);
            const label = clinic ? `${clinic.name} in ${clinic.lga} L G A` : item.clinicId;
            grouped.set(label, [...(grouped.get(label) ?? []), item.name]);
          }
          const spokenList = Array.from(grouped.entries())
            .map(([clinicLabel, names]) => `${clinicLabel} is out of ${names.join(' and ')}`)
            .join('. ');
          return {
            spokenResponse: `${grouped.size} ${
              grouped.size === 1 ? 'clinic has' : 'clinics have'
            } critical stock-outs. ${spokenList}.`,
            severity: 'critical',
          };
        }

        case 'APPROVE_DISPATCH': {
          setRole('coordinator');
          const clinicMatch = findMatchingClinic(intent.clinicQuery, state.clinics);
          if (!clinicMatch) {
            return {
              spokenResponse:
                'Please name the clinic or L G A to approve dispatch for, such as Kosubosu P H C, Lafiagi P H C, or Okelele P H C.',
              severity: 'warning',
            };
          }
          const updated = approveDispatchForClinic(
            clinicMatch.id,
            'State Health Coordinator (Voice AI)'
          );
          if (updated.length === 0) {
            return {
              spokenResponse: `There are no pending stock alerts awaiting dispatch approval for ${clinicMatch.name} in ${clinicMatch.lga} L G A.`,
              severity: 'info',
            };
          }
          const itemNames = updated.map((u) => u.itemName ?? u.title).join(', ');
          return {
            spokenResponse: `Restock dispatch approved for ${clinicMatch.name} in ${clinicMatch.lga} L G A. ${updated.length} stock ${
              updated.length === 1 ? 'alert' : 'alerts'
            } updated to Restock Dispatched: ${itemNames}.`,
            severity: 'success',
          };
        }

        default: {
          return {
            spokenResponse: `I heard "${intent.rawText}", but didn't recognize a clinic action. Try saying "Triage pregnant woman with severe headache and blurred vision", "Dispense 5 packs of Artemether-Lumefantrine", or "Read active alerts".`,
            severity: 'info',
          };
        }
      }
    },
    [
      activeAlerts,
      addTriageRecord,
      adjustStock,
      approveDispatchForClinic,
      buildBriefingText,
      user,
      clinicInventory,
      selectedClinic,
      setRole,
      state.clinics,
      state.inventory,
      outbreakSignals,
      runVoiceTriage,
    ]
  );

  const voice = useVoiceAgent({ onIntent: handleVoiceIntent });

  // Touch actions: spoken feedback plus an on-screen confirmation
  const toneFor = (sev: TriageRecord['result']['severity']): ToastTone =>
    sev === 'CRITICAL' ? 'critical' : sev === 'MODERATE' ? 'warning' : 'success';

  const handleTriageSubmit = (input: TriageInput): TriageRecord => {
    const created = addTriageRecord(input, 'touch');
    voice.speak(created.result.spokenAlert, { severity: toneFor(created.result.severity) });
    return created;
  };

  const handleDispense = (itemId: string, quantity: number) => {
    const outcome = adjustStock(itemId, -quantity, selectedClinic.leadNurse);
    if (!outcome) return;
    const given = outcome.previousStock - outcome.newStock;
    const { item } = outcome;
    const status = getStockStatus(item);
    if (status === 'CRITICAL') {
      notify(`${item.name} is now out of stock. The coordinator has been alerted.`, 'critical');
      voice.speak(`Warning: ${item.name} at ${selectedClinic.name} has reached 0 ${item.unit}. Critical stock-out alert sent to State Coordinator.`, {
        severity: 'critical',
      });
    } else if (status === 'LOW') {
      notify(`Gave ${given} ${item.unit}. Only ${outcome.newStock} left, coordinator alerted.`, 'warning');
      voice.speak(`Logged ${given} ${item.unit} of ${item.name} dispensed. Stock is now ${outcome.newStock}, below reorder threshold.`, {
        severity: 'warning',
      });
    } else {
      notify(`Gave ${given} ${item.unit}. ${outcome.newStock} left.`);
    }
  };

  const handleVisitDispense = (recordId: string, items: { itemId: string; quantity: number }[]) => {
    const given: DispensedItem[] = [];
    const warnings: string[] = [];
    const at = new Date().toISOString();
    for (const { itemId, quantity } of items) {
      const outcome = adjustStock(itemId, -quantity, user.name);
      if (!outcome) continue;
      const qty = outcome.previousStock - outcome.newStock;
      if (qty <= 0) continue;
      given.push({ itemId, name: outcome.item.name, quantity: qty, unit: outcome.item.unit, at });
      const status = getStockStatus(outcome.item);
      if (status !== 'HEALTHY') warnings.push(status === 'CRITICAL' ? `${outcome.item.name} is now out of stock` : `${outcome.item.name} is low`);
    }
    if (given.length === 0) return;
    recordDispensed(recordId, given);
    if (warnings.length) {
      notify(`Recorded. ${warnings.join('. ')}. The coordinator has been alerted.`, 'warning');
    } else {
      notify(`Recorded ${given.length === 1 ? '1 medicine' : `${given.length} medicines`} and took them from stock.`);
    }
  };

  const handleRestock = (itemId: string, quantity: number, batch?: StockBatch) => {
    const outcome = adjustStock(itemId, quantity, user.name, batch ? [batch] : undefined);
    if (!outcome) return;
    notify(`Added ${quantity} ${outcome.item.unit}. Now ${outcome.newStock} on hand.`);
    voice.speak(`Restocked ${quantity} ${outcome.item.unit} of ${outcome.item.name}. Balance is now ${outcome.newStock}.`, {
      severity: 'success',
    });
  };

  const handleDispatch = (alert: AlertRecord) => {
    updateAlertStatus(alert.id, 'Restock Dispatched', 'State Health Coordinator', 'Approved restock dispatch from Kwara Central Medical Store.');
    notify(`Restock sent to ${alert.clinicName}.`);
    voice.speak(`Restock dispatch approved for ${alert.clinicName}.`, { severity: 'success' });
  };

  const handleAcknowledge = (alert: AlertRecord) => {
    updateAlertStatus(alert.id, 'Acknowledged', 'State Health Coordinator', 'Acknowledged escalation and contacted facility lead.');
    notify(`Marked as seen: ${alert.clinicName}.`, 'info');
  };

  const handleResolve = (alert: AlertRecord) => {
    updateAlertStatus(alert.id, 'Resolved', 'State Health Coordinator', 'Marked escalation resolved after clinic confirmation.');
    notify(`Resolved: ${alert.clinicName}.`);
  };

  const handleApproveRequest = (alert: AlertRecord) => {
    updateAlertStatus(alert.id, 'Acknowledged', `${OIC_ACTOR}, ${user.name}`, 'Restock request approved by facility officer-in-charge.');
    notify(`Approved. The state coordinator will see it.`);
  };

  const handleWarn = (sig: OutbreakSignal) => {
    sendOutbreakNotice({ lga: sig.lga, syndrome: sig.syndrome, message: `${signalSentence(sig)} ${SYNDROMES[sig.syndrome].advice}` });
    notify(`Warning sent to ${sig.clinics.length === 1 ? '1 clinic' : `${sig.clinics.length} clinics`} in ${sig.lga}.`);
  };

  // Tell the user when changes made offline have synced
  useEffect(() => {
    if (lastSynced) notify(`Back online. ${lastSynced.count === 1 ? '1 change' : `${lastSynced.count} changes`} synced.`, 'info');
  }, [lastSynced, notify]);

  const handleTransfer = (s: TransferSuggestion) => {
    const done = transferStock(s.from.item.id, s.to.item.id, s.quantity, 'State Health Coordinator');
    if (!done) {
      notify('Could not move stock. The source clinic no longer has enough.', 'warning');
      return;
    }
    notify(`Moving ${done.quantity} ${s.to.item.unit} from ${s.from.clinic.name} to ${s.to.clinic.name}.`);
  };

  const handleResetDemo = () => {
    resetDemoData();
    setOpenPatientId(null);
    notify('Demo data restored.', 'info');
  };

  const speakRecord = (r: TriageRecord) => voice.speak(r.result.spokenAlert, { force: true, severity: toneFor(r.result.severity) });

  const openPatient = clinicTriageRecords.find((r) => r.id === openPatientId) ?? null;
  const isWorker = state.role === 'health_worker';
  const isOic = user.access === 'oic';
  const pendingApprovals = state.alerts.filter(
    (a) => a.clinicId === selectedClinic.id && (a.type === 'STOCK_OUT' || a.type === 'LOW_STOCK') && a.status === 'Active' && !a.trail.some((e) => e.actor.startsWith(OIC_ACTOR))
  ).length;
  const lowOrOut = clinicInventory.filter((i) => getStockStatus(i) !== 'HEALTHY').length;

  const tabs = isWorker
    ? ([
        ['home', 'Home', House, 0],
        ['patients', 'Patients', Users, clinicTriageRecords.filter((r) => r.status === 'Waiting').length],
        ['stock', 'Stock', Package, lowOrOut],
        ...(isOic ? ([['review', 'Review', ClipboardCheck, pendingApprovals]] as const) : []),
      ] as const)
    : ([
        ['alerts', 'Alerts', Bell, activeAlerts.length],
        ['outbreaks', 'Outbreaks', Activity, outbreakAlerts],
        ['clinics', 'Clinics', Building2, 0],
        ['share', 'Share stock', ArrowLeftRight, 0],
      ] as const);
  const currentTab = isWorker ? workerTab : stateTab;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh pb-28">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-bg/85 backdrop-blur-md no-print">
          <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-sm font-extrabold text-white" aria-hidden="true">
              K
            </span>
            <p className="flex-1 text-lg font-extrabold tracking-tight">
              Kwara<span className="text-brand">Care</span>
            </p>

            <InstallButton onInstalled={() => notify('KwaraCare is installed. It works without internet.')} />
            {!isOnline ? (
              <span role="status" className="inline-flex items-center gap-1 rounded-full bg-mod-soft px-2.5 py-1 text-xs font-bold text-mod-ink">
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                Offline{pendingSync > 0 && ` · ${pendingSync} to sync`}
              </span>
            ) : (
              syncing && (
                <span role="status" className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Syncing
                </span>
              )
            )}

            <button
              type="button"
              onClick={voice.toggleMute}
              aria-label={voice.muted ? 'Turn sound on' : 'Turn sound off'}
              className="rounded-full p-2.5 text-muted transition hover:bg-surface hover:text-ink"
            >
              {voice.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label={`Account: ${user.name}`}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-sm font-extrabold text-brand ring-2 ring-surface transition hover:bg-brand-mid active:scale-95"
            >
              {initials(user.name)}
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-2xl px-4 pt-3">
          <AnimatePresence mode="wait">
            {isWorker && workerTab === 'home' && (
              <Screen id="home">
                <HomeScreen
                  clinic={selectedClinic}
                  records={clinicTriageRecords}
                  inventory={clinicInventory}
                  userName={user.name}
                  notices={(state.outbreakNotices ?? []).filter((n) => n.lga === selectedClinic.lga)}
                  onNewPatient={() => setTriageOpen(true)}
                  onOpenPatient={(r) => setOpenPatientId(r.id)}
                  onGoPatients={() => setWorkerTab('patients')}
                  onGoStock={() => setWorkerTab('stock')}
                />
              </Screen>
            )}
            {isWorker && workerTab === 'patients' && (
              <Screen id="patients">
                <PatientsScreen records={clinicTriageRecords} onOpenPatient={(r) => setOpenPatientId(r.id)} onNewPatient={() => setTriageOpen(true)} />
              </Screen>
            )}
            {isWorker && workerTab === 'stock' && (
              <Screen id="stock">
                <StockScreen items={clinicInventory} onDispense={handleDispense} onRestock={handleRestock} />
              </Screen>
            )}
            {isWorker && isOic && workerTab === 'review' && (
              <Screen id="review">
                <ReviewScreen
                  clinic={selectedClinic}
                  records={clinicTriageRecords}
                  inventory={clinicInventory}
                  alerts={state.alerts}
                  onOpenPatient={(r) => setOpenPatientId(r.id)}
                  onApprove={handleApproveRequest}
                />
              </Screen>
            )}
            {!isWorker && stateTab === 'outbreaks' && (
              <Screen id="outbreaks">
                <OutbreakScreen clinics={state.clinics} records={state.triageRecords} notices={state.outbreakNotices ?? []} onWarn={handleWarn} />
              </Screen>
            )}
            {!isWorker && stateTab === 'share' && (
              <Screen id="share">
                <ShareStockScreen clinics={state.clinics} inventory={state.inventory} onTransfer={handleTransfer} />
              </Screen>
            )}
            {!isWorker && stateTab === 'alerts' && (
              <Screen id="alerts">
                <StateAlertsScreen
                  alerts={state.alerts}
                  triageRecords={state.triageRecords}
                  inventory={state.inventory}
                  onDispatch={handleDispatch}
                  onAcknowledge={handleAcknowledge}
                  onResolve={handleResolve}
                />
              </Screen>
            )}
            {!isWorker && stateTab === 'clinics' && (
              <Screen id="clinics">
                <StateClinicsScreen clinics={state.clinics} inventory={state.inventory} triageRecords={state.triageRecords} alerts={state.alerts} />
              </Screen>
            )}
          </AnimatePresence>

          <footer className="mt-12 space-y-3 pb-4 text-center text-xs text-muted no-print">
            <p>Decision support for trained health workers. It does not replace clinical judgement.</p>
          </footer>
        </main>

        {/* Bottom tab bar */}
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md no-print">
          <div className="mx-auto flex max-w-2xl">
            {tabs.map(([key, label, Icon, badge]) => {
              const active = currentTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => (isWorker ? setWorkerTab(key as typeof workerTab) : setStateTab(key as typeof stateTab))}
                  className={`relative flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-bold transition-colors ${
                    active ? 'text-brand' : 'text-faint hover:text-muted'
                  }`}
                >
                  {active && (
                    <motion.span layoutId="tab-indicator" className="absolute top-0 h-[3px] w-10 rounded-b-full bg-brand" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />
                  )}
                  <span className="relative">
                    <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
                    {badge > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-crit px-1 text-[10px] font-extrabold text-white ring-2 ring-surface">
                        {badge}
                      </span>
                    )}
                  </span>
                  {label}
                </button>
              );
            })}
          </div>
        </nav>

        <VoiceAssistant
          role={state.role}
          isSupported={voice.isSupported}
          ttsSupported={voice.ttsSupported}
          isListening={voice.isListening}
          isSpeaking={voice.isSpeaking}
          speechRate={voice.speechRate}
          transcript={voice.transcript}
          interimTranscript={voice.interimTranscript}
          lastResponse={voice.lastResponse}
          lastSeverity={voice.lastSeverity}
          error={voice.error}
          commandLog={voice.commandLog}
          onToggleListen={voice.toggleListening}
          onStopSpeaking={voice.stopSpeaking}
          onRateChange={voice.setSpeechRate}
          onSpeakBriefing={() => voice.speak(buildBriefingText(), { severity: 'info' })}
          onSubmitCommand={voice.submitTextCommand}
          onClearError={voice.clearError}
          followUp={voice.followUp}
          onCancelFollowUp={voice.cancelFollowUp}
        />

        <TriageFlow
          open={triageOpen}
          records={clinicTriageRecords}
          inventory={clinicInventory}
          onDispense={handleVisitDispense}
          onClose={() => setTriageOpen(false)}
          onSubmit={handleTriageSubmit}
          onOpenReferral={(r) => setReferralRecord(r)}
          onSpeak={speakRecord}
        />

        <PatientSheet
          record={openPatient}
          inventory={clinicInventory}
          onDispense={handleVisitDispense}
          onClose={() => setOpenPatientId(null)}
          onUpdateStatus={(id, st) => {
            updateTriageStatus(id, st);
            notify(`Marked as ${st === 'Stabilized' ? 'stabilised' : st.toLowerCase()}.`);
          }}
          onOpenReferral={(r) => setReferralRecord(r)}
          onSpeak={speakRecord}
        />

        <ReferralNoteModal
          record={referralRecord}
          clinic={selectedClinic}
          onClose={() => setReferralRecord(null)}
          onMarkReferred={(id) => {
            updateTriageStatus(id, 'Referred');
            notify(`Marked as referred to ${selectedClinic.referralHospital}.`);
          }}
        />

        <Sheet open={profileOpen} onClose={() => setProfileOpen(false)} title={<h2 className="text-xl font-extrabold">Account</h2>}>
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-2xl bg-sunk p-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-extrabold text-white">
                {initials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold">{user.name}</p>
                <p className="truncate text-sm text-muted">{user.title}</p>
                <p className="text-xs text-faint">Staff ID {user.staffId}</p>
              </div>
            </div>
            {isWorker && (
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Clinic</dt>
                  <dd className="text-right font-bold">{selectedClinic.name}, {selectedClinic.lga}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Refers to</dt>
                  <dd className="text-right font-bold">{selectedClinic.referralHospital}</dd>
                </div>
              </dl>
            )}
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-sunk text-base font-bold transition hover:bg-rule active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset demo data
            </button>
            <button
              type="button"
              onClick={() => {
                voice.stopSpeaking();
                setProfileOpen(false);
                onSignOut();
              }}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-crit-soft text-base font-bold text-crit-ink transition hover:bg-crit/15 active:scale-[0.98]"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </Sheet>

        <Toast message={toast?.text ?? null} tone={toast?.tone ?? 'info'} onDone={() => setToast(null)} />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  const { user, signIn, signOut } = useAuth();
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {user ? (
          <motion.div key={user.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <ClinicApp user={user} onSignOut={signOut} />
          </motion.div>
        ) : (
          <motion.div key="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.25 }}>
            <LoginScreen onSignIn={signIn} />
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
