import { useCallback, useEffect, useRef, useState } from 'react';
import { VoiceCommandIntent, VoiceLogEntry } from '../types';
import { parseVoiceCommand } from '../voice/intentParser';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export interface VoiceFollowUp {
  /** Shown above the quick replies, e.g. "Question 2". */
  label: string;
  options: string[];
  onAnswer: (answer: string) => VoiceActionOutcome;
  onCancel: () => VoiceActionOutcome;
}

export interface VoiceActionOutcome {
  spokenResponse: string;
  severity?: 'info' | 'warning' | 'critical' | 'success';
  /** When set, the assistant waits for a reply instead of a new command. */
  followUp?: VoiceFollowUp;
}

interface UseVoiceAgentOptions {
  onIntent: (intent: VoiceCommandIntent) => VoiceActionOutcome;
}

export function useVoiceAgent({ onIntent }: UseVoiceAgentOptions) {
  const [isSupported, setIsSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastResponse, setLastResponse] = useState(
    'Ready. Tap the mic or a quick voice command below to triage patients, update stock, or query alerts.'
  );
  const [lastSeverity, setLastSeverity] = useState<'info' | 'warning' | 'critical' | 'success'>('info');
  const [error, setError] = useState<string | null>(null);
  const [commandLog, setCommandLog] = useState<VoiceLogEntry[]>([]);

  const [followUp, setFollowUp] = useState<VoiceFollowUp | null>(null);
  const followUpRef = useRef<VoiceFollowUp | null>(null);
  /** True when the last reply came through the mic, so the next question listens by itself. */
  const handsFreeRef = useRef(false);
  const startListeningRef = useRef<() => void>(() => {});

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onIntentRef = useRef(onIntent);
  const mutedRef = useRef(muted);
  const rateRef = useRef(speechRate);
  const voiceUriRef = useRef(selectedVoiceURI);
  const voicesRef = useRef(availableVoices);

  useEffect(() => {
    onIntentRef.current = onIntent;
  }, [onIntent]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    rateRef.current = speechRate;
  }, [speechRate]);

  useEffect(() => {
    voiceUriRef.current = selectedVoiceURI;
  }, [selectedVoiceURI]);

  useEffect(() => {
    voicesRef.current = availableVoices;
  }, [availableVoices]);

  // Detect browser capabilities & load TTS voices
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const RecClass = window.SpeechRecognition || window.webkitSpeechRecognition;
    setIsSupported(Boolean(RecClass));

    const hasTts = 'speechSynthesis' in window;
    setTtsSupported(hasTts);

    if (hasTts) {
      const loadVoices = () => {
        const list = window.speechSynthesis.getVoices();
        if (list.length > 0) {
          const english = list.filter((v) => v.lang.toLowerCase().startsWith('en'));
          const usable = english.length > 0 ? english : list;
          setAvailableVoices(usable);
          setSelectedVoiceURI((prev) => {
            if (prev && usable.some((v) => v.voiceURI === prev)) return prev;
            const preferred =
              usable.find((v) => /en-ng|en-gb|google|natural|aria|zira/i.test(v.name + v.lang)) ??
              usable[0];
            return preferred?.voiceURI ?? '';
          });
        }
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
      return () => {
        window.speechSynthesis.onvoiceschanged = null;
      };
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback((text: string, opts?: { force?: boolean; severity?: 'info' | 'warning' | 'critical' | 'success'; onDone?: () => void }) => {
    if (!text) return;
    setLastResponse(text);
    if (opts?.severity) setLastSeverity(opts.severity);

    if ((mutedRef.current && !opts?.force) || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      opts?.onDone?.();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rateRef.current;
      utterance.pitch = 1.0;
      utterance.lang = 'en-GB';

      const chosen = voicesRef.current.find((v) => v.voiceURI === voiceUriRef.current);
      if (chosen) utterance.voice = chosen;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        opts?.onDone?.();
      };
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  }, []);

  const executeCommand = useCallback(
    (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      setTranscript(cleaned);
      setInterimTranscript('');
      setError(null);

      // A reply to a follow-up question goes to that question, not the command parser
      const pending = followUpRef.current;
      const intent = pending ? null : parseVoiceCommand(cleaned);
      const outcome = pending ? pending.onAnswer(cleaned) : onIntentRef.current(intent!);
      const severity = outcome.severity ?? 'info';
      followUpRef.current = outcome.followUp ?? null;
      setFollowUp(outcome.followUp ?? null);

      setLastResponse(outcome.spokenResponse);
      setLastSeverity(severity);
      setCommandLog((prev) => [
        {
          id: `vlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          command: cleaned,
          intentType: intent?.type ?? 'FOLLOW_UP',
          response: outcome.spokenResponse,
          severity,
        },
        ...prev.slice(0, 14),
      ]);

      const listenAgain = outcome.followUp && handsFreeRef.current;
      speak(outcome.spokenResponse, {
        severity,
        // Hands-free: after asking, open the mic for the answer
        onDone: listenAgain ? () => window.setTimeout(() => followUpRef.current && startListeningRef.current(), 250) : undefined,
      });
    },
    [speak]
  );

  const cancelFollowUp = useCallback(() => {
    const pending = followUpRef.current;
    if (!pending) return;
    followUpRef.current = null;
    setFollowUp(null);
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    const outcome = pending.onCancel();
    speak(outcome.spokenResponse, { severity: outcome.severity ?? 'info' });
  }, [speak]);

  /** Typed commands and button taps: the next question will not open the mic by itself. */
  const submitTyped = useCallback(
    (text: string) => {
      handsFreeRef.current = false;
      executeCommand(text);
    },
    [executeCommand]
  );

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors when already idle
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback(() => {
    if (typeof window === 'undefined') return;
    const RecClass = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!RecClass) {
      setError(
        'Voice input is unavailable in this browser. Use the quick voice command chips or type a command below.'
      );
      return;
    }

    stopSpeaking();
    setError(null);
    setInterimTranscript('');

    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      const recognition = new RecClass();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-NG';

      let finalCaptured = '';

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalCaptured += piece + ' ';
          } else {
            interim += piece;
          }
        }
        if (interim) setInterimTranscript(interim.trim());
        if (finalCaptured.trim()) {
          setTranscript(finalCaptured.trim());
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError(
            'Microphone access was blocked. Allow microphone permission or use the clickable command chips / text bar.'
          );
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Tap Push-to-Talk and speak clearly, or tap a sample command.');
        } else if (event.error !== 'aborted') {
          setError(`Voice capture error (${event.error}). Try again or use the text command bar.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        if (finalCaptured.trim()) {
          handsFreeRef.current = true;
          executeCommand(finalCaptured.trim());
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setError('Could not start microphone capture. Use the quick command chips or text box instead.');
    }
  }, [executeCommand, stopSpeaking]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup error
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    isSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    muted,
    speechRate,
    availableVoices,
    selectedVoiceURI,
    transcript,
    interimTranscript,
    lastResponse,
    lastSeverity,
    error,
    commandLog,
    startListening,
    stopListening,
    toggleListening,
    speak,
    stopSpeaking,
    toggleMute,
    setSpeechRate,
    setSelectedVoiceURI,
    submitTextCommand: submitTyped,
    followUp,
    cancelFollowUp,
    clearError: () => setError(null),
  };
}
