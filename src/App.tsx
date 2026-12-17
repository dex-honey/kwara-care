import { useCallback, useMemo, useState } from 'react';
import {
  ClipboardPlus,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AlertRecord, TriageInput, TriageRecord, VoiceCommandIntent } from './types';
import { useKwaraCareStore } from './store/useKwaraCareStore';
import { useVoiceAgent, VoiceActionOutcome } from './hooks/useVoiceAgent';
import { getStockStatus } from './engine/triageEngine';
import { findMatchingClinic, findMatchingInventoryItem } from './voice/intentParser';
import { TopNav } from './components/TopNav';
import { KpiSummary } from './components/KpiSummary';
import { TriageModule } from './components/TriageModule';
import { InventoryModule } from './components/InventoryModule';
import { CoordinatorDashboard } from './components/CoordinatorDashboard';
import { ReferralNoteModal } from './components/ReferralNoteModal';
import { VoiceAssistantBar } from './components/VoiceAssistantBar';

export default function App() {
  const {
    state,
    isOnline,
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
    resetDemoData,
  } = useKwaraCareStore();

  const [workerTab, setWorkerTab] = useState<'triage' | 'inventory'>('triage');
  const [highlightedTriageId, setHighlightedTriageId] = useState<string | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [referralRecord, setReferralRecord] = useState<TriageRecord | null>(null);
  const [resetNotice, setResetNotice] = useState(false);

  const activeAlerts = useMemo(
    () => state.alerts.filter((a) => a.status === 'Active' || a.status === 'Acknowledged'),
    [state.alerts]
  );

  // KPI metrics adapt cleanly to active role scope (clinic vs state-wide)
  const kpis = useMemo(() => {
    const triageScope =
      state.role === 'health_worker' ? clinicTriageRecords : state.triageRecords;
    const stockScope =
      state.role === 'health_worker' ? clinicInventory : state.inventory;

    return {
      scopeLabel:
        state.role === 'health_worker'
          ? `${selectedClinic.name} (${selectedClinic.lga} LGA)`
          : `All ${state.clinics.length} Monitored Kwara PHCs`,
      triagedToday: triageScope.length,
      highRiskReferrals: triageScope.filter((t) => t.result.severity === 'CRITICAL').length,
      lowStockItems: stockScope.filter((i) => getStockStatus(i) === 'LOW').length,
      criticalStockOuts: stockScope.filter((i) => getStockStatus(i) === 'CRITICAL').length,
    };
  }, [clinicInventory, clinicTriageRecords, selectedClinic, state.clinics.length, state.inventory, state.role, state.triageRecords]);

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

  // Execute parsed voice command intents against live app state
  const handleVoiceIntent = useCallback(
    (intent: VoiceCommandIntent): VoiceActionOutcome => {
      switch (intent.type) {
        case 'SWITCH_ROLE': {
          setRole(intent.role);
          return {
            spokenResponse:
              intent.role === 'coordinator'
                ? 'Switched to State Health Coordinator Command Center.'
                : `Switched to Clinic Health Worker view for ${selectedClinic.name}.`,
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
          setRole('health_worker');
          setWorkerTab('triage');
          const record = addTriageRecord(
            {
              ageGroup: intent.ageGroup,
              sex: intent.sex,
              symptoms: intent.symptoms,
              vitals: intent.vitals,
              notes: intent.notes,
            },
            'voice'
          );
          setHighlightedTriageId(record.id);
          return {
            spokenResponse: record.result.spokenAlert,
            severity:
              record.result.severity === 'CRITICAL'
                ? 'critical'
                : record.result.severity === 'MODERATE'
                  ? 'warning'
                  : 'success',
          };
        }

        case 'DISPENSE_STOCK': {
          setRole('health_worker');
          setWorkerTab('inventory');
          const match = findMatchingInventoryItem(intent.itemQuery, clinicInventory);
          if (!match) {
            return {
              spokenResponse: `I could not match a medicine or vaccine in ${selectedClinic.name} from "${intent.rawText}". Try saying Artemether-Lumefantrine, Amoxicillin, O R S, Paracetamol, Oxytocin, Tetanus, or Pentavalent.`,
              severity: 'warning',
            };
          }
          if (match.currentStock === 0) {
            setHighlightedItemId(match.id);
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
          setHighlightedItemId(match.id);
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
          setWorkerTab('inventory');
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
          setHighlightedItemId(match.id);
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
          setWorkerTab('inventory');
          setHighlightedItemId(match.id);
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
      clinicInventory,
      selectedClinic,
      setRole,
      state.clinics,
      state.inventory,
    ]
  );

  const voice = useVoiceAgent({ onIntent: handleVoiceIntent });

  // Touch UI handlers that also trigger proactive spoken guidance/alerts
  const handleTouchTriageSubmit = (input: TriageInput): TriageRecord => {
    const created = addTriageRecord(input, 'touch');
    setHighlightedTriageId(created.id);
    if (created.result.severity === 'CRITICAL') {
      voice.speak(created.result.spokenAlert, { severity: 'critical' });
    } else if (created.result.severity === 'MODERATE') {
      voice.speak(created.result.spokenAlert, { severity: 'warning' });
    } else {
      voice.speak(created.result.spokenAlert, { severity: 'success' });
    }
    return created;
  };

  const handleTouchDispense = (itemId: string, quantity: number) => {
    const outcome = adjustStock(itemId, -quantity, selectedClinic.leadNurse);
    if (!outcome) return;
    setHighlightedItemId(itemId);
    const actual = outcome.previousStock - outcome.newStock;
    const status = getStockStatus(outcome.item);

    if (status === 'CRITICAL') {
      voice.speak(
        `Warning: ${outcome.item.name} at ${selectedClinic.name} has reached 0 ${outcome.item.unit}. Critical stock-out alert sent to State Coordinator.`,
        { severity: 'critical' }
      );
    } else if (status === 'LOW') {
      voice.speak(
        `Logged ${actual} ${outcome.item.unit} of ${outcome.item.name} dispensed. Warning: stock is now at ${outcome.newStock} ${outcome.item.unit}, below reorder threshold. Alert sent to State Coordinator.`,
        { severity: 'warning' }
      );
    }
  };

  const handleTouchRestock = (itemId: string, quantity: number) => {
    const outcome = adjustStock(itemId, quantity, selectedClinic.leadNurse);
    if (!outcome) return;
    setHighlightedItemId(itemId);
    voice.speak(
      `Restocked ${quantity} ${outcome.item.unit} of ${outcome.item.name}. Current balance is now ${outcome.newStock} ${outcome.item.unit}.`,
      { severity: 'success' }
    );
  };

  const handleCoordinatorDispatch = (alert: AlertRecord) => {
    updateAlertStatus(
      alert.id,
      'Restock Dispatched',
      'State Health Coordinator',
      'Approved restock dispatch from Kwara Central Medical Store.'
    );
    voice.speak(
      `Restock dispatch approved for ${alert.clinicName} in ${alert.lga} L G A for ${
        alert.itemName ?? alert.title
      }.`,
      { severity: 'success' }
    );
  };

  const handleCoordinatorAcknowledge = (alert: AlertRecord) => {
    updateAlertStatus(
      alert.id,
      'Acknowledged',
      'State Health Coordinator',
      'Acknowledged escalation and contacted facility lead.'
    );
    voice.speak(`Alert acknowledged for ${alert.clinicName}.`, { severity: 'info' });
  };

  const handleCoordinatorResolve = (alert: AlertRecord) => {
    updateAlertStatus(
      alert.id,
      'Resolved',
      'State Health Coordinator',
      'Marked escalation resolved after clinic confirmation.'
    );
    voice.speak(`Alert marked resolved for ${alert.clinicName}.`, { severity: 'success' });
  };

  const handleSpeakBriefing = () => {
    voice.speak(buildBriefingText(), { force: false, severity: 'info' });
  };

  const handleResetDemo = () => {
    resetDemoData();
    setHighlightedTriageId(null);
    setHighlightedItemId(null);
    setResetNotice(true);
    setTimeout(() => setResetNotice(false), 3000);
    voice.speak('Demo data has been reset to initial Kwara State P H C records.', {
      severity: 'info',
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-48 sm:pb-44">
      <TopNav
        role={state.role}
        onRoleChange={setRole}
        clinics={state.clinics}
        selectedClinicId={state.selectedClinicId}
        onClinicChange={(id) => {
          setSelectedClinicId(id);
          setHighlightedTriageId(null);
          setHighlightedItemId(null);
        }}
        muted={voice.muted}
        onToggleMute={voice.toggleMute}
        isOnline={isOnline}
        activeAlertCount={activeAlerts.length}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-3 pt-4 sm:px-6 sm:pt-6">
        {/* Facility Context Banner (Health Worker) or State Overview Banner (Coordinator) */}
        {state.role === 'health_worker' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-800 to-teal-700 px-4 py-3.5 text-white shadow-xs sm:px-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-teal-100">
                  Active Facility
                </span>
                <span className="text-sm font-extrabold sm:text-base">
                  {selectedClinic.name}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-teal-100">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {selectedClinic.lga} LGA &bull; {selectedClinic.ward}
                </span>
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5" />
                  {selectedClinic.leadNurse}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" />
                  Referral: {selectedClinic.referralHospital} ({selectedClinic.distanceToReferralKm} km)
                </span>
              </div>
            </div>

            {/* Module Sub-tabs for Health Worker */}
            <div className="flex rounded-xl bg-teal-900/50 p-1 ring-1 ring-white/15">
              <button
                type="button"
                onClick={() => setWorkerTab('triage')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition sm:text-sm ${
                  workerTab === 'triage'
                    ? 'bg-white text-teal-900 shadow-xs'
                    : 'text-teal-100 hover:bg-white/10'
                }`}
              >
                <ClipboardPlus className="h-4 w-4" />
                <span>Patient Triage</span>
              </button>
              <button
                type="button"
                onClick={() => setWorkerTab('inventory')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition sm:text-sm ${
                  workerTab === 'inventory'
                    ? 'bg-white text-teal-900 shadow-xs'
                    : 'text-teal-100 hover:bg-white/10'
                }`}
              >
                <Package className="h-4 w-4" />
                <span>Drugs &amp; Vaccines</span>
                {kpis.criticalStockOuts + kpis.lowStockItems > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      kpis.criticalStockOuts > 0
                        ? 'bg-red-600 text-white'
                        : 'bg-amber-400 text-amber-950'
                    }`}
                  >
                    {kpis.criticalStockOuts + kpis.lowStockItems}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3.5 text-white shadow-xs sm:px-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-teal-300 ring-1 ring-teal-400/30">
                  KWSPHCDA Command View
                </span>
                <span className="text-sm font-extrabold sm:text-base">
                  State / LGA Health Coordinator Overview
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Monitoring {state.clinics.length} Primary Healthcare Centres across Ilorin East, Baruten, Ifelodun, Edu &amp; Offa LGAs.
              </p>
            </div>
            <span className="rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-200">
              {activeAlerts.length} Open Escalations
            </span>
          </div>
        )}

        {/* KPI Summary Cards */}
        <KpiSummary
          scopeLabel={kpis.scopeLabel}
          triagedToday={kpis.triagedToday}
          highRiskReferrals={kpis.highRiskReferrals}
          lowStockItems={kpis.lowStockItems}
          criticalStockOuts={kpis.criticalStockOuts}
          onCardClick={(section) => {
            if (state.role === 'health_worker') {
              if (section === 'stock') setWorkerTab('inventory');
              else if (section === 'triage') setWorkerTab('triage');
              else if (section === 'alerts') setRole('coordinator');
            }
          }}
        />

        {/* Active Role View */}
        {state.role === 'health_worker' ? (
          workerTab === 'triage' ? (
            <TriageModule
              clinic={selectedClinic}
              records={clinicTriageRecords}
              highlightedRecordId={highlightedTriageId}
              onSubmitTriage={handleTouchTriageSubmit}
              onUpdateStatus={updateTriageStatus}
              onOpenReferral={(rec) => setReferralRecord(rec)}
              onSpeakText={(text, sev) => voice.speak(text, { force: true, severity: sev })}
            />
          ) : (
            <InventoryModule
              clinic={selectedClinic}
              items={clinicInventory}
              highlightedItemId={highlightedItemId}
              onDispense={handleTouchDispense}
              onRestock={handleTouchRestock}
            />
          )
        ) : (
          <CoordinatorDashboard
            clinics={state.clinics}
            alerts={state.alerts}
            inventory={state.inventory}
            triageRecords={state.triageRecords}
            onApproveDispatch={handleCoordinatorDispatch}
            onAcknowledgeAlert={handleCoordinatorAcknowledge}
            onResolveAlert={handleCoordinatorResolve}
          />
        )}

        {/* Safety Disclaimer & Demo Reset Footer */}
        <footer className="mt-8 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-5 no-print">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <div>
              <p className="font-bold text-slate-800">
                Decision-support prototype for trained health workers; does not replace clinical judgment.
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Offline-capable storage active — all triage records, stock adjustments, and dispatch approvals persist automatically in your browser.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            {resetNotice && (
              <span className="text-xs font-bold text-emerald-700">Demo data restored!</span>
            )}
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo Data</span>
            </button>
          </div>
        </footer>
      </main>

      {/* Referral Note Modal */}
      <ReferralNoteModal
        record={referralRecord}
        clinic={selectedClinic}
        onClose={() => setReferralRecord(null)}
        onMarkReferred={(recordId) => {
          updateTriageStatus(recordId, 'Referred');
          voice.speak(`Patient marked as referred to ${selectedClinic.referralHospital}.`, {
            severity: 'info',
          });
        }}
      />

      {/* Persistent Docked Two-Way Voice AI Assistant Bar */}
      <VoiceAssistantBar
        role={state.role}
        isSupported={voice.isSupported}
        ttsSupported={voice.ttsSupported}
        isListening={voice.isListening}
        isSpeaking={voice.isSpeaking}
        muted={voice.muted}
        speechRate={voice.speechRate}
        transcript={voice.transcript}
        interimTranscript={voice.interimTranscript}
        lastResponse={voice.lastResponse}
        lastSeverity={voice.lastSeverity}
        error={voice.error}
        commandLog={voice.commandLog}
        onToggleListen={voice.toggleListening}
        onStopSpeaking={voice.stopSpeaking}
        onToggleMute={voice.toggleMute}
        onRateChange={voice.setSpeechRate}
        onSpeakBriefing={handleSpeakBriefing}
        onSubmitCommand={voice.submitTextCommand}
        onClearError={voice.clearError}
      />
    </div>
  );
}
