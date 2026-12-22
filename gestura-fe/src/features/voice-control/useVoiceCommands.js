import { useEffect, useRef } from "react";
import { parseVoiceTranscript } from "./voiceIntentParser";

export function useVoiceCommands({ enabled, onIntent, onToast }) {
  const callbacksRef = useRef({ onIntent, onToast });
  callbacksRef.current = { onIntent, onToast };

  useEffect(() => {
    const SpeechRec =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      if (enabled) {
        console.warn("[Gestura Voice] Browser tidak mendukung Web Speech API.");
      }
      return;
    }
    if (!enabled) return;

    let stoppedByEffect = false;
    let restartTimer = null;
    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      if (!last?.isFinal) return;
      const intent = parseVoiceTranscript(last[0]?.transcript);
      if (intent) {
        callbacksRef.current.onIntent?.(intent);
      }
    };

    recognition.onerror = (err) => {
      if (err?.error === "not-allowed") {
        callbacksRef.current.onToast?.(
          "Izin mikrofon browser ditolak. Izinkan mikrofon di ikon gembok URL."
        );
        stoppedByEffect = true;
      } else if (err?.error === "network") {
        callbacksRef.current.onToast?.(
          "Web Speech browser butuh Google Chrome resmi (bukan Chromium/Firefox)."
        );
        stoppedByEffect = true;
      }
    };

    recognition.onend = () => {
      if (!stoppedByEffect) {
        restartTimer = setTimeout(() => {
          try {
            if (!stoppedByEffect) recognition.start();
          } catch {
            // ignore
          }
        }, 400);
      }
    };

    try {
      recognition.start();
    } catch {
      // ignore
    }

    return () => {
      stoppedByEffect = true;
      if (restartTimer) clearTimeout(restartTimer);
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    };
  }, [enabled]);
}
