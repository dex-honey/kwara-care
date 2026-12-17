import { useState } from 'react';
import { motion } from 'motion/react';
import { Mic, Radio, Send, Square, X } from 'lucide-react';
import type { VoiceFollowUp } from '../hooks/useVoiceAgent';
import { UserRole, VoiceLogEntry } from '../types';
import { formatTimeClock } from '../utils/formatters';
import { Sheet } from './ui';

interface VoiceAssistantProps {
  role: UserRole;
  isSupported: boolean;
  ttsSupported: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  speechRate: number;
  transcript: string;
  interimTranscript: string;
  lastResponse: string;
  lastSeverity: 'info' | 'warning' | 'critical' | 'success';
  error: string | null;
  commandLog: VoiceLogEntry[];
  onToggleListen: () => void;
  onStopSpeaking: () => void;
  onRateChange: (rate: number) => void;
  onSpeakBriefing: () => void;
  onSubmitCommand: (text: string) => void;
  onClearError: () => void;
  followUp: VoiceFollowUp | null;
  onCancelFollowUp: () => void;
}

const WORKER_SAMPLES = [
  'New patient',
  'Pregnant woman with fever',
  'Child with diarrhoea',
  'Triage pregnant woman with severe headache and blurred vision',
  'Log infant with difficulty breathing and high fever',
  'Dispense 5 packs of Artemether-Lumefantrine',
  'Check Oxytocin stock',
  'Restock 20 units of ORS',
];

const STATE_SAMPLES = ['Read active alerts', 'Which clinics have stock-outs?', 'Approve dispatch for Kosubosu PHC', 'Give me a clinic update'];

/** Floating mic button plus the panel it opens. */
export function VoiceAssistant(props: VoiceAssistantProps) {
  const {
    role,
    isSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    speechRate,
    transcript,
    interimTranscript,
    lastResponse,
    lastSeverity,
    error,
    commandLog,
    onToggleListen,
    onStopSpeaking,
    onRateChange,
    onSpeakBriefing,
    onSubmitCommand,
    onClearError,
    followUp,
    onCancelFollowUp,
  } = props;
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const samples = role === 'health_worker' ? WORKER_SAMPLES : STATE_SAMPLES;

  const openAndListen = () => {
    setOpen(true);
    if (isSupported && !isListening) onToggleListen();
  };

  const close = () => {
    if (isListening) onToggleListen();
    if (followUp) onCancelFollowUp();
    setOpen(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    onSubmitCommand(typed.trim());
    setTyped('');
  };

  const tone =
    lastSeverity === 'critical'
      ? 'bg-crit-soft text-crit-ink'
      : lastSeverity === 'warning'
        ? 'bg-mod-soft text-mod-ink'
        : lastSeverity === 'success'
          ? 'bg-ok-soft text-ok-ink'
          : 'bg-sunk text-ink';

  return (
    <>
      <motion.button
        type="button"
        onClick={openAndListen}
        aria-label="Speak to the assistant"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', delay: 0.3, damping: 14 }}
        whileTap={{ scale: 0.92 }}
        className={`fixed bottom-24 right-4 z-40 flex h-16 w-16 items-center justify-center rounded-full text-white shadow-[var(--shadow-float)] no-print md:right-[max(1rem,calc(50%-22rem))] ${
          isListening ? 'bg-crit' : 'bg-brand hover:bg-brand-hover'
        }`}
      >
        {(isListening || isSpeaking) && (
          <span className={`mic-ring absolute inset-0 rounded-full ${isListening ? 'bg-crit' : 'bg-brand'}`} aria-hidden="true" />
        )}
        <Mic className="relative h-7 w-7" />
      </motion.button>

      <Sheet open={open} onClose={close} title={<h2 className="text-xl font-extrabold">Voice assistant</h2>}>
        <div className="space-y-6">
          <div className="flex flex-col items-center pt-2 text-center">
            <button
              type="button"
              onClick={onToggleListen}
              disabled={!isSupported}
              aria-pressed={isListening}
              aria-label={isListening ? 'Stop listening' : 'Start listening'}
              className={`relative flex h-24 w-24 items-center justify-center rounded-full text-white transition active:scale-95 disabled:bg-rule-strong ${
                isListening ? 'bg-crit' : 'bg-brand hover:bg-brand-hover'
              }`}
            >
              {isListening && (
                <>
                  <span className="mic-ring absolute inset-0 rounded-full bg-crit" aria-hidden="true" />
                  <span className="mic-ring absolute inset-0 rounded-full bg-crit [animation-delay:0.7s]" aria-hidden="true" />
                </>
              )}
              <Mic className="relative h-10 w-10" />
            </button>
            <p className="mt-4 text-lg font-extrabold" aria-live="polite">
              {!isSupported
                ? 'Type or tap a command below'
                : isListening
                  ? interimTranscript
                    ? `“${interimTranscript}”`
                    : 'Listening…'
                  : isSpeaking
                    ? 'Speaking…'
                    : followUp
                      ? 'Tap the mic to answer'
                      : 'Tap the mic and speak'}
            </p>
            {!isSupported && <p className="text-sm text-muted">This browser can’t listen. Chrome or Edge can.</p>}
          </div>

          {error && (
            <div role="alert" className="flex items-start justify-between gap-3 rounded-2xl bg-mod-soft p-3 text-sm text-mod-ink">
              <span>{error}</span>
              <button type="button" onClick={onClearError} className="shrink-0 font-bold underline">
                Dismiss
              </button>
            </div>
          )}

          {commandLog.length > 1 && (
            <div className="space-y-2 opacity-60" aria-label="Earlier in this conversation">
              {commandLog
                .slice(1, followUp ? 4 : 2)
                .reverse()
                .map((e) => (
                  <div key={e.id} className="space-y-2">
                    <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand/80 px-4 py-2 text-sm text-white">{e.command}</p>
                    <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-sunk px-4 py-2 text-sm">{e.response}</p>
                  </div>
                ))}
            </div>
          )}

          {commandLog.length > 0 && (
            <motion.div key={lastResponse} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
              {transcript && (
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm text-white">{transcript}</p>
              )}
              <div className={`w-fit max-w-[90%] rounded-2xl rounded-bl-md px-4 py-2.5 text-sm ${tone}`}>
                {lastResponse}
                {isSpeaking && (
                  <button type="button" onClick={onStopSpeaking} className="mt-2 flex items-center gap-1.5 text-xs font-bold underline">
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    Stop speaking
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {followUp && (
            <motion.div
              key={followUp.label + lastResponse}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border-2 border-brand/30 bg-brand-soft p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-extrabold text-brand">{followUp.label}: say or tap your answer</p>
                <button
                  type="button"
                  onClick={onCancelFollowUp}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-muted transition hover:bg-surface hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Stop
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {followUp.options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => onSubmitCommand(o)}
                    className="min-h-[48px] rounded-xl bg-surface px-3 text-base font-bold shadow-[var(--shadow-card)] transition hover:bg-brand hover:text-white active:scale-[0.97]"
                  >
                    {o}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          <div className={followUp ? 'hidden' : ''}>
            <p className="mb-2 text-sm font-bold text-muted">Try saying</p>
            <div className="flex flex-wrap gap-2">
              {samples.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSubmitCommand(s)}
                  className="rounded-full bg-brand-soft px-3.5 py-2 text-left text-sm font-bold text-brand transition hover:bg-brand-mid active:scale-[0.97]"
                >
                  {s}
                </button>
              ))}
              <button
                type="button"
                onClick={onSpeakBriefing}
                className="inline-flex items-center gap-1.5 rounded-full bg-sunk px-3.5 py-2 text-sm font-bold transition hover:bg-rule active:scale-[0.97]"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                Read me today’s summary
              </button>
            </div>
          </div>

          <form onSubmit={submit} className="flex gap-2">
            <label className="sr-only" htmlFor="voice-typed">
              Type a command
            </label>
            <input
              id="voice-typed"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={followUp ? 'Or type your answer' : 'Or type a command'}
              className="min-h-[52px] flex-1 rounded-2xl border-2 border-rule bg-surface px-4 text-base placeholder:text-faint focus:border-brand focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Run command"
              className="flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-brand text-white transition hover:bg-brand-hover active:scale-95"
            >
              <Send className="h-5 w-5" />
            </button>
          </form>

          {ttsSupported && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted">Speaking speed</span>
              <div className="flex rounded-xl bg-sunk p-1">
                {(
                  [
                    [0.9, 'Slow'],
                    [1.0, 'Normal'],
                    [1.15, 'Fast'],
                  ] as const
                ).map(([r, l]) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={speechRate === r}
                    onClick={() => onRateChange(r)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${
                      speechRate === r ? 'bg-surface shadow-[var(--shadow-card)]' : 'text-muted'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          )}

          {commandLog.length > 1 && !followUp && (
            <details>
              <summary className="cursor-pointer text-sm font-bold text-muted">Earlier commands</summary>
              <ol className="mt-2 space-y-2">
                {commandLog.slice(1, 6).map((e) => (
                  <li key={e.id} className="rounded-xl bg-sunk p-3 text-xs">
                    <p>
                      <span className="text-muted">{formatTimeClock(e.timestamp)}</span> <strong>{e.command}</strong>
                    </p>
                    <p className="mt-0.5 text-muted">{e.response}</p>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>
      </Sheet>
    </>
  );
}
