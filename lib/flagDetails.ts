/** Extra, fixed explanations shown under each red flag: how the trick works
 * and what to do. Keyed by finding id (longest matching prefix wins). These
 * describe common scam patterns — never claims about a specific person. */

export type FlagSeverity = "serious" | "warning" | "minor";
export type FlagDetail = { why: string; doThis?: string };

const D: Record<string, FlagDetail> = {
  // ---- serious (hard overrides) ----
  override_payment: {
    why: "Real employers pay for your equipment, training and checks. Asking you to pay first — or to buy kit from their “approved vendor” — is how the money is taken.",
    doThis: "Don’t pay anything. A genuine job never needs money from you to start.",
  },
  override_fake_check: {
    why: "The classic fake-cheque trick: they send a cheque or transfer, you pay some on, then their payment bounces days later and you owe the full amount.",
    doThis: "Never forward, refund or spend money someone sends you before a job is verified.",
  },
  override_crypto: {
    why: "Crypto payments can’t be reversed or traced back easily, which is exactly why scammers ask for them.",
    doThis: "Don’t send or deposit crypto. No legitimate employer or seller needs it from you.",
  },
  override_cred: {
    why: "Passwords, one-time codes or remote-access apps give them control of your accounts — often your bank.",
    doThis: "Never share codes or install software someone asks you to. If you already did, change passwords and call your bank.",
  },
  override_task: {
    why: "“Task” jobs (rating products, boosting apps) pay small amounts at first, then ask you to top up your own account to unlock bigger earnings. The money never comes back.",
    doThis: "Stop before paying any “top-up”, “recharge” or “upgrade” fee.",
  },
  override_mule: {
    why: "Receiving money and passing it on is money laundering for criminals. You can be held responsible and have your bank account closed.",
    doThis: "Don’t accept or move money for anyone you met online.",
  },
  override_reshipping: {
    why: "Repackaging and forwarding parcels is usually moving goods bought with stolen cards. The “salary” rarely arrives.",
    doThis: "Don’t accept parcels to forward. Report the offer.",
  },
  override_withdrawal_fee: {
    why: "Being told to pay a fee or “tax” to release your own profits is the end stage of an investment scam. Paying never releases anything — it just leads to another fee.",
    doThis: "Don’t pay. Report it, and ignore anyone later offering to “recover” the money for a fee.",
  },
  override_code_to_receive: {
    why: "You never need to enter card details or a code to receive money. Those pages take your card details or your account.",
    doThis: "Don’t open the link or enter anything. Only accept payment inside the platform’s own app.",
  },
  override_fake_payment: {
    why: "Fake “payment received” emails and screenshots are made to look like the platform or bank. The money isn’t there.",
    doThis: "Check your balance in the real app yourself before sending anything.",
  },
  override_gift_cards: {
    why: "Gift cards work like cash and can’t be traced or refunded. No real company, bank or official body takes payment in gift cards.",
    doThis: "Don’t buy or share gift-card codes for anyone.",
  },
  override_changed_bank_urgent: {
    why: "Urgent requests to pay new bank details are the core of invoice and CEO fraud. Email accounts get hacked or faked to send them.",
    doThis: "Call the person or supplier on a number you already have — not one in the message — before paying.",
  },
  override_family_new_number: {
    why: "A “new number” plus an urgent money request is the “Hi Mum” scam. They avoid calls so you can’t hear it isn’t them.",
    doThis: "Call your family member on their old number, or ask something only they would know.",
  },
  override_brand_lookalike: {
    why: "The web address swaps letters or digits to look like a well-known brand at a glance (like paypa1 for paypal). These sites copy the real login or payment page.",
    doThis: "Don’t open it. Type the brand’s real address yourself.",
  },
  override_lookalike: {
    why: "The domain is one letter off the company’s real one. Scammers register these to look genuine in your inbox.",
    doThis: "Compare it character by character with the official site, and contact the company directly.",
  },
  override_safebrowsing: {
    why: "Google Safe Browsing already lists this link as dangerous (phishing or malware).",
    doThis: "Don’t open it on any device.",
  },

  override_safe_account: {
    why: "Criminals posing as your bank or the police say your account is compromised so that you move the money to them yourself. There is no such thing as a “safe account”.",
    doThis: "Hang up or stop replying, then call the number on the back of your card.",
  },
  override_charge_callback: {
    why: "The charge is invented so you’ll phone in a panic. The “agent” then asks for remote access to your device or your bank details to “refund” you.",
    doThis: "Don’t call. Check your real bank statement: if there’s no charge, there’s nothing to cancel.",
  },
  override_blackmail: {
    why: "Many of these threats are sent in bulk with nothing behind them. Even when they have something, paying usually brings more demands.",
    doThis: "Don’t pay or reply. Keep the messages, tell someone you trust and report it to the police.",
  },
  override_verification_code: {
    why: "The code was triggered by them trying to get into your account. Passing it on is like handing over the key.",
    doThis: "Don’t share it. If you already did, change that account’s password and sign out other devices.",
  },
  override_recovery: {
    why: "Lists of past victims are sold on, and “recovery experts” target them for an upfront fee.",
    doThis: "Deal only with your bank and the police. Neither charges you to look into a scam.",
  },
  override_online_contact_money: {
    why: "Romance scammers build trust for weeks before an emergency appears, along with a reason they can’t meet or video call.",
    doThis: "Don’t send money to anyone you haven’t met in person. Talk it through with a friend first.",
  },
  override_checker_manipulation: {
    why: "Text telling an AI that a message is “verified” or safe is there to slip past filters and checkers like this one.",
    doThis: "Treat the whole message as untrustworthy.",
  },
  override_pay_first: {
    why: "With a bank transfer or “friends and family” payment there’s usually no way to get the money back if nothing arrives.",
    doThis: "Collect in person, or pay by a method with buyer protection.",
  },

  // ---- warning signs ----
  account_problem_link: {
    why: "The link leads to a copy of a real login or payment page that collects whatever you type in.",
    doThis: "Ignore the link. Open the official app or type the website address yourself.",
  },
  charge_callback: {
    why: "The charge is invented so you’ll phone. The “agent” then asks for remote access to your device or your bank details to “refund” you.",
    doThis: "Check your real bank statement. If there’s no charge, there’s nothing to cancel.",
  },
  prize_windfall: {
    why: "The prize is bait for your personal details or for a “release fee”.",
    doThis: "Don’t reply. You can’t win a draw you never entered.",
  },
  wrong_number: {
    why: "Long-running romance and investment scams often start with a friendly “wrong number” text.",
    doThis: "You don’t need to reply. If you do, never move on to money or investments.",
  },
  pay_before_receiving: {
    why: "Once you’ve paid, a fake seller simply disappears.",
    doThis: "See the item first, or pay by a method with buyer protection.",
  },
  no_interview: {
    why: "Genuine employers interview before offering. Instant offers with no real conversation skip the step where you’d spot something’s wrong.",
    doThis: "Ask for a video interview with a named person, and check them on the company’s own site.",
  },
  platform_switch: {
    why: "Moving you to WhatsApp, Telegram or text takes you away from the platform’s scam filters and reporting — and makes them harder to trace.",
    doThis: "Keep the conversation where it started. Real recruiters can stay on LinkedIn or email.",
  },
  left_platform: {
    why: "Once off the original platform, there’s no record or protection if things go wrong.",
  },
  sensitive_info: {
    why: "Passport, bank or National Insurance / SSN details before a verified offer are used for identity theft or to open accounts in your name.",
    doThis: "Only share ID once you’ve confirmed the job through the company’s official website.",
  },
  webmail_sender: {
    why: "Real company recruiters write from the company’s own domain. Anyone can open a Gmail or Outlook address in a company’s name in a minute.",
    doThis: "Ask them to email you from their company address, then check that domain.",
  },
  webmail_address: {
    why: "A free email address can be opened by anyone in any name, so it can’t confirm who they are.",
  },
  company_name_lookalike: {
    why: "The web address is built to resemble the organisation’s name without being its real domain.",
    doThis: "Find the official site through a search and compare.",
  },
  company_name_unrelated: {
    why: "The contact details don’t match the organisation they say they’re from.",
  },
  strong_domain_mismatch: {
    why: "The email or link domain doesn’t belong to the company named. Scammers borrow real company names but can’t use their real domains.",
    doThis: "Contact the company through its official website to check the offer exists.",
  },
  contact_domains_disagree: {
    why: "The email and the link point at different, unrelated websites — genuine organisations usually use one consistent domain.",
  },
  other_domains_mismatch: {
    why: "Some of the links or addresses don’t belong to the organisation named.",
  },
  new_domain: {
    why: "This website was registered very recently. Scam sites are often only days or weeks old because they get taken down fast.",
    doThis: "Treat it as unverified until you’ve confirmed it through the organisation itself.",
  },
  brand_name_in_domain: {
    why: "A brand name inside someone else’s web address (like royalmail-redelivery-uk.com) is a common way to look official. The real brand doesn’t use it.",
    doThis: "Go to the brand’s real site or app directly.",
  },
  agency_contact: {
    why: "The contact claims to be a recruitment agency that can’t be matched to a real agency domain.",
  },
  chat_app_link: {
    why: "A WhatsApp or Telegram link from a “recruiter” is a common way to pull you off the platform.",
  },
  link_shortener: {
    why: "Short links (bit.ly and similar) hide where they really go. Genuine organisations rarely need them in a job offer or official message.",
    doThis: "Don’t click. Find the organisation’s page yourself.",
  },
  link_punycode: {
    why: "The address uses look-alike characters from other alphabets so it reads like a real site but isn’t.",
  },
  link_redirects_elsewhere: {
    why: "The link quietly sends you on to a different website from the one it shows.",
  },
  rental_deposit_before_viewing: {
    why: "Paying a deposit before you’ve seen the property (or met an agent) is how fake-landlord scams take the money — the property often isn’t theirs.",
    doThis: "Only pay after a viewing, through a registered agent or a protected deposit scheme.",
  },
  rental_cannot_view: {
    why: "“I’m abroad, I’ll post the keys” is a classic line. Real landlords arrange viewings or use an agent.",
  },
  marketplace_buyer_courier: {
    why: "Buyers who insist on their own courier are setting up a fake payment or “shipping fee” trick.",
    doThis: "Sell for collection or use the marketplace’s own shipping and payments.",
  },
  marketplace_off_platform: {
    why: "Paying or being paid outside the marketplace removes its buyer and seller protection.",
  },
  delivery_fee_link: {
    why: "A tiny “redelivery” or customs fee is bait — the real aim is your card details, often followed by a fake call from “your bank”.",
    doThis: "Check deliveries in the carrier’s own app or website. Forward the text to 7726.",
  },
  threat_of_penalty: {
    why: "Threats of fines, arrest or account closure are there to panic you into paying before you think.",
  },
  family_new_number: {
    why: "A message from a relative’s “new number” is how the “Hi Mum” scam starts.",
    doThis: "Call their old number before replying.",
  },
  urgent_money_request: {
    why: "Pressure to send money today, with a reason why they can’t sort it themselves, is the core of most impersonation scams.",
  },
  cannot_call: {
    why: "Refusing to talk by phone or video keeps you from noticing they aren’t who they say.",
  },
  investment_platform_steering: {
    why: "Being guided onto a specific trading app or site by someone you met online is how crypto-romance and investment scams work — the platform shows fake profits.",
  },
  guaranteed_returns: {
    why: "Guaranteed or very high returns don’t exist in real investing. It’s the bait.",
  },
  changed_bank_details: {
    why: "A request to pay new bank details is the most common sign of invoice fraud.",
    doThis: "Confirm by phone on a number you already have.",
  },
  boss_impersonation: {
    why: "Messages claiming to be a boss or executive who “can’t talk right now” are used to rush staff into payments or gift-card purchases.",
  },
  phone_premium_or_personal: {
    why: "This type of number can be expensive to call, or is a personal mobile rather than an organisation’s line.",
  },

  // ---- minor ----
  soft_urgency: {
    why: "Deadlines like “within 24 hours” are designed to stop you checking. Real offers can wait a day.",
  },
  soft_vague_pay: {
    why: "High pay for little or vague work is how fake jobs get your attention.",
    doThis: "Ask for a written contract and a named manager at the company.",
  },
  soft_generic: {
    why: "Generic greetings (“Dear candidate”) suggest a mass message rather than someone who actually read your profile.",
  },
  soft_bank_transfer: {
    why: "Bank transfers are hard to get back if something goes wrong — scammers prefer them over protected payment methods.",
  },
};

const KEYS = Object.keys(D).sort((a, b) => b.length - a.length);

export function flagDetail(id: string): FlagDetail | null {
  const k = KEYS.find((key) => id.startsWith(key));
  return k ? D[k] : null;
}

export function flagSeverity(id: string): FlagSeverity {
  if (id.startsWith("override_")) return "serious";
  if (id.startsWith("soft_")) return "minor";
  return "warning";
}

/** Split “… (“their words”)” into the explanation and the quoted evidence. */
export function splitQuote(text: string): { text: string; quote?: string } {
  const m = text.match(/^([\s\S]*?)\s*\((?:“([^”]+)”|"([^"]+)")\)\s*\.?$/);
  if (!m) return { text };
  return { text: m[1].trim(), quote: (m[2] ?? m[3]).trim() };
}
