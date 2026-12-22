export function parseVoiceTranscript(rawTranscript) {
  const text = (rawTranscript || "").trim().toLowerCase();
  if (!text) return null;

  const acMatch = text.match(/(?:set\s+ac\s+to|ac\s+to|ac|temperature)\s+(\d{2})/);

  if (["go back", "back", "main menu", "home", "return", "kembali"].some((k) => text.includes(k))) {
    return { action: "go_back" };
  }
  if (text.includes("emergency") || text.includes("help me")) {
    return { action: "emergency" };
  }
  if (text.includes("sleep mode") || text.includes("good night") || text.includes("mode tidur")) {
    return { action: "sleep_mode" };
  }
  if (acMatch) {
    return { action: "set_ac", value: Number(acMatch[1]) };
  }
  if ((text.includes("turn off") && text.includes("light")) || text.includes("lights off")) {
    return { action: "lights_off" };
  }
  if ((text.includes("turn on") && text.includes("light")) || text.includes("lights on")) {
    return { action: "lights_on" };
  }
  if (text.includes("open") && text.includes("curtain")) {
    return { action: "curtains_open" };
  }
  if (text.includes("close") && text.includes("curtain")) {
    return { action: "curtains_close" };
  }
  if (["disable gesture", "turn off gesture", "gesture off"].some((k) => text.includes(k))) {
    return { action: "set_touchless", value: false };
  }
  if (["enable gesture", "turn on gesture", "gesture on"].some((k) => text.includes(k))) {
    return { action: "set_touchless", value: true };
  }
  if (["mute mic", "sound off", "turn off sound"].some((k) => text.includes(k))) {
    return { action: "set_sound", value: false };
  }
  if (text.includes("room service") || text.includes("dining") || text.includes("housekeeping")) {
    return { action: "open_screen", screen: "room" };
  }
  if (text.includes("spa") || text.includes("massage")) {
    return { action: "open_screen", screen: "spa-booking" };
  }
  if (text.includes("climate") || text.includes("air conditioner")) {
    return { action: "open_screen", screen: "climate" };
  }
  if (text.includes("lighting") || text.includes("lights")) {
    return { action: "open_screen", screen: "lighting" };
  }
  if (text.includes("curtain")) {
    return { action: "open_screen", screen: "curtains" };
  }
  if (text.includes("privacy") || text.includes("settings") || text.includes("accessibility")) {
    return { action: "open_screen", screen: "privacy" };
  }
  if (text.includes("receptionist") || text.includes("front desk") || text.includes("resepsionis")) {
    return { action: "open_screen", screen: "receptionist" };
  }
  return null;
}
