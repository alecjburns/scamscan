// Helpers shared by the service worker and the scan UI (no DOM here).
const SCAMSCAN_MAX_CHARS = 6000;
const SCAMSCAN_SOURCES = ["linkedin", "email", "whatsapp", "other"];

function guessContactSource(url) {
  let host = "";
  try { host = new URL(url).hostname.toLowerCase(); } catch (_) { return "other"; }
  const on = (d) => host === d || host.endsWith("." + d);
  if (on("linkedin.com")) return "linkedin";
  if (on("mail.google.com") || on("outlook.live.com") || on("outlook.office.com") ||
      on("outlook.office365.com") || on("outlook.com")) return "email";
  return "other";
}
