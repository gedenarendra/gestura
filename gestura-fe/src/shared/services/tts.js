export function speakTTS(text, enabled) {
  if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "id-ID";
    utterance.rate = 0.98;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore TTS errors in unsupported environments
  }
}
