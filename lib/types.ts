export type RiskLevel = "insufficient_evidence"|"low_apparent_risk"|"some_concerns"|"high_risk"|"critical_risk";
export type Confidence = "low"|"medium"|"high";
export type ContactSource = "linkedin"|"email"|"whatsapp"|"sms"|"marketplace"|"other";
/** What kind of approach this is — set by the classifier (never by the user). */
export type Scenario =
  | "job" | "rental" | "marketplace" | "delivery_toll" | "family_impersonation"
  | "romance_investment" | "business_payment"
  | "account_alert" | "blackmail" | "advance_fee" | "other";
export type Finding = { id: string; explanation: string };
export type ActionGuidance = {
  do: string[];
  dont: string[];
};
export type Report = {
  risk_level: RiskLevel; confidence: Confidence;
  findings: { concerning: Finding[]; positive: Finding[]; unverified: Finding[] };
  /** One-line summary of what to do next. */
  recommended_action: string;
  /** Short, scannable next steps. */
  guidance: ActionGuidance;
  is_linkedin: boolean;
  /** Plain-language list of what was examined — shown when findings are sparse. */
  checks_run: string[];
  /** True when the Anthropic wording classifier was skipped or failed. */
  classifier_failed?: boolean;
  /** Likely next step of the matched scam script — shown for some_concerns and up. */
  predicted_next?: string;
  /** Copy-paste reply matched to the verdict (or a firm exit script when the
   * best reply is none). */
  suggested_reply?: SuggestedReply;
  /** Specific inputs that would firm up the verdict — set when evidence is thin. */
  missing_info?: string[];
  /** Kind of approach the message looks like (job, rental, marketplace…). */
  scenario?: Scenario;
  /** True when the paste was only a link / email address / phone number and
   * was checked with lookups alone (no wording classifier call). */
  quick_check?: boolean;
};
export type SuggestedReply = {
  /** dont_reply: safest is silence, text is an exit script for those already engaged. */
  mode: "dont_reply" | "verify";
  /** Why this is the right reply. */
  note: string;
  /** The copy-paste text itself. */
  text: string;
};
export type Signals = {
  paymentOrEquipmentRequest?: boolean; cryptoDeposit?: boolean; taskJobMoneyTransfer?: boolean;
  credentialOrSoftwareRequest?: boolean; platformSwitchPressure?: boolean; offerWithoutInterview?: boolean;
  sensitiveInfoRequest?: boolean; vagueRoleHighPay?: boolean; genericMassMessage?: boolean;
  urgencyOrSecrecy?: boolean; claimsSeniorRole?: boolean;
  fakeCheckOrOverpayment?: boolean; reshippingOrPackageHandling?: boolean; moneyMuleProcessing?: boolean;
  // Rental
  upfrontDepositBeforeViewing?: boolean; landlordCannotShow?: boolean; bankTransferPressure?: boolean;
  // Marketplace
  fakePaymentConfirmation?: boolean; courierChosenByBuyer?: boolean; cardOrCodeToReceivePayment?: boolean;
  offPlatformPayment?: boolean;
  // Delivery / toll / parcel texts
  smallFeeViaLink?: boolean; fineOrPenaltyThreat?: boolean;
  // Family impersonation
  relativeNewNumber?: boolean; urgentMoneyRequest?: boolean; cannotCallOrVerify?: boolean;
  // Romance / investment
  investmentPlatformSteering?: boolean; guaranteedReturns?: boolean; withdrawalFeeToRelease?: boolean;
  // Business payment
  changedBankDetails?: boolean; executiveImpersonation?: boolean; giftCardPurchase?: boolean;
  // Bank / account / subscription impersonation
  safeAccountTransfer?: boolean; accountProblemLink?: boolean; unexpectedChargeCallback?: boolean;
  verificationCodeRequest?: boolean;
  // Blackmail, prizes, "recovery", strangers and upfront private sales
  blackmailThreat?: boolean; prizeOrWindfall?: boolean; moneyRecoveryOffer?: boolean;
  onlineContactMoneyRequest?: boolean; wrongNumberOpener?: boolean; payBeforeReceiving?: boolean;
  /** The message contains text addressed to an AI or automated checker. */
  checkerManipulation?: boolean;
  /** Kind of approach, as classified (sanitised to the Scenario enum). */
  scenario?: Scenario;
  /** Company the sender says they represent, as written in the message (not verified). */
  companyNamed?: string;
  evidence?: Record<string,string>; couldNotDetermine?: string[];
  /** Contacts the classifier read out of an attached screenshot (validated server-side). */
  extractedEmails?: string[]; extractedLinks?: string[];
  /** Set by the route when the message classifier was skipped or failed —
   * the message text is then unanalysed, so nothing can be cleared as low risk. */
  classifierFailed?: boolean;
  /** Set by the route for link/email/phone-only pastes: no classifier call was
   * made by design, so the verdict rests on lookups alone. */
  quickCheck?: boolean;
};
export type LinkedInAnswers = {
  /** What people can usually see at a glance on the profile. */
  verification?: "none"|"premium"|"verified"|"unknown";
  profileEmployer?: string;
  hasPosts?: "yes"|"no"|"unknown";
  /** Only meaningful when hasPosts is yes — likes/comments on recent posts. */
  postEngagement?: "none"|"few"|"some"|"many"|"unknown";
  mutualConnections?: "yes"|"no"|"unknown";
};
export type UserInput = {
  message: string; contactSource?: ContactSource;
  claimedCompany?: string; email?: string; applicationLink?: string; companyWebsite?: string;
  linkedin?: LinkedInAnswers;
  /** User says they were pushed off LinkedIn / email onto chat. */
  leftPlatform?: "yes"|"no"|"unknown";
  /** Already sent money or ID — changes guidance toward report/freeze steps. */
  harmDone?: "none"|"money"|"id"|"both";
  /** A screenshot was attached — message text alone may be empty/short. */
  hasImage?: boolean;
  /** Every other email/link found in the message or screenshots, beyond the
   * primary email/applicationLink — each gets domain and link checks too. */
  extraEmails?: string[]; extraLinks?: string[];
  /** Phone numbers pasted on their own (quick checks). Never looked up. */
  phones?: string[];
};
