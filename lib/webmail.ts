/** Free personal email services. A recruiter writing from one of these while
 * claiming to represent a company is a known scam pattern — real company
 * recruiters normally use their work address. */
export const WEBMAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "hotmail.co.uk",
  "live.com", "live.co.uk", "msn.com", "yahoo.com", "yahoo.co.uk", "ymail.com",
  "aol.com", "icloud.com", "me.com", "mac.com", "proton.me", "protonmail.com",
  "gmx.com", "gmx.de", "gmx.net", "mail.com", "zoho.com", "zohomail.com",
  "yandex.com", "yandex.ru", "mail.ru", "qq.com", "163.com", "126.com",
  "tutanota.com", "fastmail.com", "inbox.com", "rediffmail.com",
]);

/** Sites that show up in normal recruiting messages (scheduling, video calls,
 * profiles) — not evidence about who the sender is either way. */
export const NEUTRAL_PLATFORMS = new Set([
  "calendly.com", "zoom.us", "microsoft.com", "google.com", "linkedin.com",
  "glassdoor.com", "indeed.com", "youtube.com", "twitter.com", "x.com",
  "facebook.com", "instagram.com", "github.com", "wikipedia.org", "apple.com",
  "office.com", "live.com", "teams.live.com",
]);

/** Chat-app links. A recruiter link straight into WhatsApp/Telegram is the
 * off-platform move scams rely on. */
export const CHAT_APP_DOMAINS = new Set([
  "wa.me", "whatsapp.com", "t.me", "telegram.me", "telegram.org", "signal.me",
  "line.me", "wechat.com",
]);
