import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  History,
  Mic,
  MicOff,
  Radio,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { UserRole, VoiceLogEntry } from '../types';
import { formatTimeClock } from '../utils/formatters';

interface VoiceAssistantBarProps {
  role: UserRole;
  isSupported: boolean;
  ttsSupported: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  muted: boolean;
  speechRate: number;
  transcript: string;
  interimTranscript: string;
  lastResponse: string;
  lastSeverity: 'info' | 'warning' | 'critical' | 'success';
  error: string | null;
  commandLog: VoiceLogEntry[];
  onToggleListen: () => void;
  onStopSpeaking: () => void;
  onToggleMute: () => void;
  onRateChange: (rate: number) => void;
  onSpeakBriefing: () => void;
  onSubmitCommand: (text: string) => void;
  onClearError: () => void;
}

const HEALTH_WORKER_SAMPLES = [
  'Triage pregnant woman with severe headache and blurred vision',
  'Log infant with difficulty breathing and high fever',
  'Dispense 5 packs of Artemether-Lumefantrine',
  'Check Oxytocin stock',
  'Restock 20 units of ORS',
];

const COORDINATOR_SAMPLES = [
  'Read active alerts',
  'Which clinics have stock-outs?',
  'Approve dispatch for Kosubosu PHC',
  'Give me a clinic update',
];

export function VoiceAssistantBar({
  role,
  isSupported,
  ttsSupported,
  isListening,
  isSpeaking,
  muted,
  speechRate,
  transcript,
  interimTranscript,
  lastResponse,
  lastSeverity,
  error,
  commandLog,
  onToggleListen,
  onStopSpeaking,
  onToggleMute,
  onRateChange,
  onSpeakBriefing,
  onSubmitCommand,
  onClearError,
}: VoiceAssistantBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [typedCommand, setTypedCommand] = useState('');

  const samples = role === 'health_worker' ? HEALTH_WORKER_SAMPLES : COORDINATOR_SAMPLES;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedCommand.trim()) return;
    onSubmitCommand(typedCommand.trim());
    setTypedCommand('');
  };

  const responseAccent =
    lastSeverity === 'critical'
      ? 'border-red-300 bg-red-50 text-red-950'
      : lastSeverity === 'warning'
        ? 'border-amber-300 bg-amber-50 text-amber-950'
        : lastSeverity === 'success'
          ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
          : 'border-slate-200 bg-slate-50 text-slate-800';

  return (
    <aside
      aria-label="KwaraCare Two-Way Voice AI Assistant"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] backdrop-blur no-print"
    >
      <div className="mx-auto max-w-7xl px-3 py-2.5 sm:px-6">
        {/* Expandable Drawer: Fallback Text Command Input, Rate Settings, and Voice Log */}
        {expanded && (
          <div className="mb-3 space-y-3 border-b border-slate-200 pb-3">
            {/* Fallback text command input + speech rate */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <form onSubmit={handleManualSubmit} className="flex flex-1 gap-2">
                <input
                  type="text"
                  value={typedCommand}
                  onChange={(e) => setTypedCommand(e.target.value)}
                  placeholder={
                    role === 'health_worker'
                      ? 'Type or speak a command (e.g., "Dispense 5 packs of Artemether-Lumefantrine")...'
                      : 'Type or speak a command (e.g., "Approve dispatch for Kosubosu PHC")...'
                  }
                  className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white transition hover:bg-teal-800"
                >
                  <Send className="h-4 w-4" />
                  <span>Run</span>
                </button>
              </form>

              {ttsSupported && (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                  <span className="font-semibold text-slate-600">Voice Speed:</span>
                  {[0.9, 1.0, 1.15].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onRateChange(r)}
                      className={`rounded-md px-2 py-1 font-mono font-bold transition ${
                        speechRate === r
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Browser capability hint */}
            {!isSupported && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
                Web Speech Recognition is unavailable in this browser. All two-way voice flows still
                work via the quick-command chips or command box above
                {ttsSupported ? ' with full spoken Text-to-Speech responses.' : '.'}
              </p>
            )}

            {/* Recent Voice Command History */}
            {commandLog.length > 0 && (
              <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <History className="h-3.5 w-3.5" />
                  <span>Recent Voice Interactions</span>
                </div>
                <ul className="space-y-1.5">
                  {commandLog.slice(0, 6).map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-slate-200/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">&ldquo;{entry.command}&rdquo;</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {formatTimeClock(entry.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{entry.response}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Error Toast if Mic Blocked / Unavailable */}
        {error && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            <span>{error}</span>
            <button
              type="button"
              onClick={onClearError}
              className="shrink-0 font-bold text-amber-800 underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main Dock Row */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Mic Button + Live Status + Transcript & AI Response */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {/* Prominent Push-to-Talk Button */}
            <button
              type="button"
              onClick={onToggleListen}
              className={`relative flex h-12 shrink-0 items-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-white shadow-md transition active:scale-[0.98] ${
                isListening
                  ? 'bg-red-600 hover:bg-red-700 ring-4 ring-red-500/25'
                  : 'bg-teal-700 hover:bg-teal-800'
              }`}
              aria-label={isListening ? 'Stop listening' : 'Push to talk to KwaraCare Voice Assistant'}
            >
              {isListening ? (
                <>
                  <MicOff className="h-5 w-5" />
                  <span>Listening…</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" />
                  <span className="hidden sm:inline">Push-to-Talk</span>
                  <span className="sm:hidden">Speak</span>
                </>
              )}
            </button>

            {/* Live Animated Waveform + Transcript / AI Spoken Bubble */}
            <div className={`min-w-0 flex-1 rounded-xl border px-3 py-2 ${responseAccent}`}>
              <div className="flex items-center gap-2">
                {isListening || isSpeaking ? (
                  <div className="flex h-4 items-center gap-0.5" aria-hidden="true">
                    <span
                      className={`h-3.5 w-1 rounded-full animate-voice-bar-1 ${
                        isListening ? 'bg-red-600' : 'bg-teal-600'
                      }`}
                    />
                    <span
                      className={`h-4 w-1 rounded-full animate-voice-bar-2 ${
                        isListening ? 'bg-red-600' : 'bg-teal-600'
                      }`}
                    />
                    <span
                      className={`h-3 w-1 rounded-full animate-voice-bar-3 ${
                        isListening ? 'bg-red-600' : 'bg-teal-600'
                      }`}
                    />
                    <span
                      className={`h-4 w-1 rounded-full animate-voice-bar-4 ${
                        isListening ? 'bg-red-600' : 'bg-teal-600'
                      }`}
                    />
                    <span
                      className={`h-2.5 w-1 rounded-full animate-voice-bar-5 ${
                        isListening ? 'bg-red-600' : 'bg-teal-600'
                      }`}
                    />
                  </div>
                ) : (
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                )}

                <span className="truncate text-[11px] font-bold uppercase tracking-wide opacity-75">
                  {isListening
                    ? interimTranscript
                      ? `Hearing: "${interimTranscript}"`
                      : 'Listening for clinic command…'
                    : isSpeaking
                      ? 'KwaraCare Voice Speaking…'
                      : transcript
                        ? `Last heard: "${transcript}"`
                        : 'KwaraCare Voice Assistant'}
                </span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug sm:text-sm">
                {lastResponse}
              </p>
            </div>
          </div>

          {/* Right: Speak Briefing, Stop/Mute, Expand Console */}
          <div className="flex items-center justify-between gap-2 lg:shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSpeakBriefing}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 text-xs font-bold text-teal-900 transition hover:bg-teal-100"
              >
                <Radio className="h-4 w-4 text-teal-700" />
                <span>Speak Briefing</span>
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 text-xs font-bold text-red-700 hover:bg-red-100"
                  title="Stop speaking"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-700 transition hover:bg-slate-100"
                title={muted ? 'Unmute Voice Assistant' : 'Mute Voice Assistant'}
                aria-label={muted ? 'Unmute Voice Assistant' : 'Mute Voice Assistant'}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-teal-700" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <span>{expanded ? 'Hide Console' : 'Type / Log'}</span>
              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* One-Click Demo Voice Command Chips */}
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Try saying:
          </span>
          {samples.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => onSubmitCommand(cmd)}
              className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-900"
            >
              &ldquo;{cmd}&rdquo;
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
