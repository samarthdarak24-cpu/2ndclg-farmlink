import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { SPEECH_LOCALE, t, type Lang } from '../i18n/index.ts';

// The browser Web Speech API is not in TypeScript's DOM lib for all engines,
// so describe the small surface we use locally. No npm dependency needed.
interface SpeechRecognitionAlternative { transcript: string }
interface SpeechRecognitionResult { isFinal: boolean; 0: SpeechRecognitionAlternative }
interface SpeechRecognitionEvent {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechRecognitionResult };
}
interface SpeechRecognitionErrorEvent { error: string }
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

/** Speak a reply in the locale matching the selected UI language. */
export function speakText(text: string, lang: Lang): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH_LOCALE[lang] || 'en-IN';
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

interface VoiceInputProps {
  lang: Lang;
  onTranscript: (text: string) => void;
  disabled?: boolean;
  label?: string;
}

/**
 * Push-to-talk input. When SpeechRecognition is unavailable the button stays
 * visible but disabled with an explanatory title — the text input beside it
 * remains fully usable.
 */
export const VoiceInput: React.FC<VoiceInputProps> = ({ lang, onTranscript, disabled = false, label }) => {
  const supported = useRef<RecognitionCtor | null>(getRecognitionCtor()).current;
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const toggle = useCallback(() => {
    if (!supported || disabled) return;
    if (listening) {
      stop();
      return;
    }
    setError(null);
    try {
      const recognition = new supported();
      recognition.lang = SPEECH_LOCALE[lang] || 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const result = event.results?.[event.resultIndex ?? 0];
        const transcript = result?.[0]?.transcript?.trim();
        if (transcript) onTranscript(transcript);
      };
      recognition.onerror = (event) => {
        setError(event.error === 'not-allowed'
          ? 'Microphone permission denied. Please type instead.'
          : `Speech input failed (${event.error}). Please type instead.`);
        setListening(false);
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      setError('Speech input could not start. Please type instead.');
      setListening(false);
    }
  }, [disabled, lang, listening, onTranscript, stop, supported]);

  useEffect(() => {
    if (!supported) return;
    return () => { recognitionRef.current?.stop(); };
  }, [supported]);

  const buttonLabel = listening ? t('voice.stop', lang) : t('voice.listen', lang);
  const title = !supported ? t('voice.unsupported', lang) : (label ?? buttonLabel);

  return (
    <span className="inline-flex flex-col items-center">
      <button
        type="button"
        onClick={toggle}
        disabled={!supported || disabled}
        aria-label={buttonLabel}
        aria-pressed={listening}
        title={title}
        className={`w-12 h-12 min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-fresh focus-visible:ring-offset-2 ${
          listening
            ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
            : 'bg-brand-fresh/25 hover:bg-brand-fresh/40 text-brand-deep'
        } disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
      </button>
      {!supported && (
        <span className="mt-1 max-w-[10rem] text-center text-[10px] leading-tight text-foreground-muted" role="status">
          {t('voice.unsupported', lang)}
        </span>
      )}
      {error && <span className="mt-1 max-w-[10rem] text-center text-[10px] text-red-600" role="alert">{error}</span>}
    </span>
  );
};

export default VoiceInput;
