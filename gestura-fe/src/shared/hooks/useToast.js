import { useCallback, useEffect, useRef, useState } from "react";
import { speakTTS } from "../services/tts";

export function useToast(ttsEnabled = false, durationMs = 3200) {
  const [toastMessage, setToastMessage] = useState("");
  const timerRef = useRef(null);
  const ttsRef = useRef(ttsEnabled);
  ttsRef.current = ttsEnabled;

  const showToast = useCallback(
    (msg) => {
      setToastMessage(msg);
      speakTTS(msg, ttsRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setToastMessage("");
      }, durationMs);
    },
    [durationMs]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { toastMessage, showToast };
}
