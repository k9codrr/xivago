"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Voice input through the browser's Web Speech API. Hidden where the browser
 * has none (Firefox, most in-app webviews), so typing always works.
 * Audio goes to the browser's own speech service, never to our server.
 */

interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  isFinal: boolean;
  0: SpeechAlternative;
}
interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
}
interface SpeechErrorEvent {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type VoiceLang = "en-IN" | "hi-IN";

/** False on the server and in browsers without speech recognition. */
export function useSpeechSupported(): boolean {
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(getRecognition() !== null), []);
  return supported;
}

export function MicButton({
  lang,
  onTranscript,
  onError,
  disabled,
}: {
  lang: VoiceLang;
  /** Called with the running transcript; `final` once speech has ended. */
  onTranscript: (text: string, final: boolean) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}) {
  const supported = useSpeechSupported();
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => () => recRef.current?.abort(), []);

  if (!supported) return null;

  const start = () => {
    const Ctor = getRecognition();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    let text = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (!r) continue;
        if (r.isFinal) text += r[0].transcript;
        else interim += r[0].transcript;
      }
      onTranscript((text + interim).trim(), false);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") onError("Microphone access is blocked. Allow it in your browser settings, or type instead.");
      else if (e.error === "no-speech") onError("Didn't catch that. Try again, or type instead.");
      else if (e.error !== "aborted") onError("Voice input isn't working right now. Please type instead.");
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (text.trim()) onTranscript(text.trim(), true);
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      onError("Voice input isn't working right now. Please type instead.");
    }
  };

  const stop = () => recRef.current?.stop();

  return (
    <button
      type="button"
      onClick={listening ? stop : start}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? "Stop voice input" : `Speak your message (${lang === "hi-IN" ? "Hindi" : "English"})`}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50",
        listening ? "bg-red-500 text-white" : "text-neutral-200 hover:bg-white/10 light:text-neutral-800 light:hover:bg-black/[0.06]",
      )}
    >
      {listening ? <Square className="size-4 fill-current" aria-hidden /> : <Mic className="size-5" aria-hidden />}
    </button>
  );
}
