"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ContactSource, Report, UserInput } from "@/lib/types";
import { extractContactsFromMessage } from "@/lib/extract";
import ChannelDetails, { DeeperState, EMPTY_DEEPER } from "./DeeperCheck";
import LinkedInCheck, {
  EMPTY_LINKEDIN,
  LinkedInState,
  linkedInTouched,
} from "./LinkedInCheck";
import ResultCard from "./ResultCard";
import { TapSelect } from "./fields";

const EXAMPLE = {
  message:
    "Hello! I'm a senior talent partner at Novatech Solutions. Your profile stood out and we'd love to offer you a remote Data Annotation role at $42/hr — no interview needed, you can start this week. To secure your spot, message me on WhatsApp at +1 (555) 013-4477 within 24 hours: https://bit.ly/novatech-start — or email anna@novatech-jobs.com.",
  claimedCompany: "Novatech Solutions",
  contactSource: "linkedin" as const,
};

const CHANNEL_META: Record<ContactSource, { title: string; hint: string }> = {
  linkedin: {
    title: "About this LinkedIn approach",
    hint: "Quick profile glances only — skip anything you're unsure of.",
  },
  email: {
    title: "About this email",
    hint: "Sender address helps most. Links in the paste are picked up automatically.",
  },
  whatsapp: {
    title: "About this WhatsApp / text",
    hint: "Don't tap links — paste the chat and we'll pick them up when we can.",
  },
  other: {
    title: "A few more details",
    hint: "Add whatever you have — skip the rest.",
  },
};

const SCAN_STEPS = [
  "Checking wording patterns",
  "Checking domains from the message",
  "Applying profile answers",
] as const;

const SCAN_STEPS_IMAGE = [
  "Reading the screenshots",
  "Checking wording patterns",
  "Checking domains and links",
] as const;

type AttachedImage = { dataUrl: string; b64: string };

const MAX_IMAGES = 3;
// Mirrors the server's combined budget (stays under the request body cap).
const MAX_TOTAL_B64 = 3_300_000;

/** Downscale + re-encode to JPEG client-side: keeps uploads small, bounds the
 * vision-token cost per scan, and strips metadata from the original file. */
async function prepareImage(file: File): Promise<AttachedImage | null> {
  if (!file.type.startsWith("image/")) return null;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("bad image"));
    el.src = dataUrl;
  });
  const MAX_EDGE = 1600;
  const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const jpeg = canvas.toDataURL("image/jpeg", 0.8);
  const b64 = jpeg.split(",")[1] ?? "";
  if (!b64 || b64.length > 2_600_000) return null;
  return { dataUrl: jpeg, b64 };
}

function buildPayload(
  message: string,
  contactSource: ContactSource | "",
  claimedCompany: string,
  deeper: DeeperState,
  li: LinkedInState,
  leftPlatform: "" | "yes" | "no" | "unknown",
  harmDone: "" | "none" | "money" | "id" | "both"
): UserInput {
  const payload: UserInput = { message: message.trim() };
  if (contactSource) payload.contactSource = contactSource;
  if (claimedCompany.trim()) payload.claimedCompany = claimedCompany.trim();
  if (deeper.email.trim()) payload.email = deeper.email.trim();
  if (deeper.applicationLink.trim()) payload.applicationLink = deeper.applicationLink.trim();
  if (deeper.companyWebsite.trim()) payload.companyWebsite = deeper.companyWebsite.trim();
  if (leftPlatform) payload.leftPlatform = leftPlatform;
  if (harmDone) payload.harmDone = harmDone;

  if (linkedInTouched(li)) {
    payload.linkedin = {};
    if (li.verification) payload.linkedin.verification = li.verification;
    if (li.profileEmployer.trim()) payload.linkedin.profileEmployer = li.profileEmployer.trim();
    if (li.hasPosts) payload.linkedin.hasPosts = li.hasPosts;
    if (li.hasPosts === "yes" && li.postEngagement)
      payload.linkedin.postEngagement = li.postEngagement;
    if (li.mutualConnections) payload.linkedin.mutualConnections = li.mutualConnections;
  }
  return payload;
}

export default function ScanForm() {
  const [message, setMessage] = useState("");
  const [contactSource, setContactSource] = useState<ContactSource | "">("");
  const [claimedCompany, setClaimedCompany] = useState("");
  const [deeper, setDeeper] = useState<DeeperState>(EMPTY_DEEPER);
  const [linkedin, setLinkedin] = useState<LinkedInState>(EMPTY_LINKEDIN);
  const [leftPlatform, setLeftPlatform] = useState<"" | "yes" | "no" | "unknown">("");
  const [harmDone, setHarmDone] = useState<"" | "none" | "money" | "id" | "both">("");
  const [images, setImages] = useState<AttachedImage[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [thinSubmission, setThinSubmission] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // PWA share target / shared links land here as ?text=&title=&url=.
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const parts = [qs.get("title"), qs.get("text"), qs.get("url")]
      .map((s) => s?.trim())
      .filter((s): s is string => Boolean(s));
    if (parts.length === 0) return;
    const sharedText = [...new Set(parts)].join("\n");
    setMessage((prev) => prev || sharedText);
    setDeeper((d) => syncExtractedIntoDeeper(sharedText, d));
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function attachImages(files: Array<File | null | undefined>) {
    setImageError(null);
    for (const file of files) {
      if (!file) continue;
      let nextError: string | null = null;
      let prepared: AttachedImage | null = null;
      try {
        prepared = await prepareImage(file);
        if (!prepared)
          nextError = "Couldn't read that image — try a JPG, PNG, or screenshot under ~8 MB.";
      } catch {
        nextError = "Couldn't read that image — try a JPG, PNG, or screenshot under ~8 MB.";
      }
      if (!prepared) {
        setImageError(nextError);
        continue;
      }
      const image = prepared;
      setImages((prev) => {
        if (prev.length >= MAX_IMAGES) {
          setImageError(`Up to ${MAX_IMAGES} screenshots per scan — remove one to add another.`);
          return prev;
        }
        const total = prev.reduce((n, i) => n + i.b64.length, 0) + image.b64.length;
        if (total > MAX_TOTAL_B64) {
          setImageError("Those screenshots are too large together — try removing one.");
          return prev;
        }
        return [...prev, image];
      });
    }
    if (formError) setFormError(null);
  }

  const extracted = useMemo(() => extractContactsFromMessage(message), [message]);
  const extractedChips = useMemo(
    () => ({
      email: extracted.emails[0],
      link: extracted.links[0],
    }),
    [extracted]
  );

  useEffect(() => {
    if (!loading) {
      setScanStep(0);
      return;
    }
    setScanStep(0);
    const t1 = window.setTimeout(() => setScanStep(1), 700);
    const t2 = window.setTimeout(() => setScanStep(2), 1600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [loading]);

  function syncExtractedIntoDeeper(nextMessage: string, current: DeeperState): DeeperState {
    const found = extractContactsFromMessage(nextMessage);
    const next = { ...current };
    if (!next.applicationLink.trim() && found.links[0]) next.applicationLink = found.links[0];
    if (!next.email.trim() && found.emails[0]) next.email = found.emails[0];
    return next;
  }

  async function scan() {
    if (!message.trim() && images.length === 0) {
      setFormError("Paste the recruiter's message or attach a screenshot to continue.");
      messageRef.current?.focus();
      return;
    }
    if (!contactSource) {
      setFormError("Choose where they contacted you.");
      return;
    }
    setFormError(null);

    const payload: UserInput & { images?: Array<{ media_type: string; data: string }> } =
      buildPayload(message, contactSource, claimedCompany, deeper, linkedin, leftPlatform, harmDone);
    if (images.length)
      payload.images = images.map((i) => ({ media_type: "image/jpeg", data: i.b64 }));
    setLoading(true);
    setError(null);
    setReport(null);
    setShareToken(null);
    setThinSubmission(
      !payload.email &&
        !payload.applicationLink &&
        !payload.companyWebsite &&
        !payload.linkedin &&
        !payload.leftPlatform
    );
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(45_000),
      });
      if (res.status === 429) {
        const data = await res.json().catch(() => null);
        setError(
          data?.error ?? "Too many scans from your connection — please wait a minute and try again."
        );
        return;
      }
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = (await res.json()) as Report & { share_token?: string };
      setReport(data);
      setShareToken(data.share_token ?? null);
      requestAnimationFrame(() => {
        resultRef.current?.focus({ preventScroll: true });
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    } catch {
      setError(
        "Something went wrong on our side — we don't keep what you pasted. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function focusDetails() {
    requestAnimationFrame(() => {
      detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      if (contactSource === "whatsapp") linkRef.current?.focus();
      else if (contactSource === "email") emailRef.current?.focus();
      else (emailRef.current ?? linkRef.current)?.focus();
    });
  }

  function loadExample() {
    setMessage(EXAMPLE.message);
    setClaimedCompany(EXAMPLE.claimedCompany);
    setContactSource(EXAMPLE.contactSource);
    setDeeper(syncExtractedIntoDeeper(EXAMPLE.message, EMPTY_DEEPER));
    setImages([]);
    setImageError(null);
    setReport(null);
    setError(null);
    setFormError(null);
    requestAnimationFrame(() => messageRef.current?.focus());
  }

  function reset() {
    setMessage("");
    setContactSource("");
    setClaimedCompany("");
    setDeeper(EMPTY_DEEPER);
    setLinkedin(EMPTY_LINKEDIN);
    setLeftPlatform("");
    setHarmDone("");
    setImages([]);
    setImageError(null);
    setReport(null);
    setShareToken(null);
    setError(null);
    setFormError(null);
    requestAnimationFrame(() => {
      messageRef.current?.focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // The report says exactly which inputs would firm up the verdict; the
  // channel-generic list is only a fallback for older cached responses.
  const checklistItems =
    report?.missing_info ??
    (contactSource === "email"
      ? [
          "Add the sender's From: email address",
          "Confirm any link in the paste is selected",
          "Add the company website if you know it",
        ]
      : contactSource === "whatsapp"
        ? [
            "Answer whether they asked you to leave LinkedIn/email",
            "Keep any link from the chat in the paste",
            "Add the company name they claim",
          ]
        : contactSource === "linkedin"
          ? [
              "Answer verification / posts / mutuals if you can see them",
              "Add employer shown on their profile",
              "Add the company they claim to hire for",
            ]
          : [
              "Add a sender email or link",
              "Add the company name",
              "Scan again with the fuller message",
            ]);

  const showChecklist =
    report &&
    (report.missing_info?.length
      ? report.risk_level === "insufficient_evidence" || report.confidence === "low"
      : report.risk_level === "insufficient_evidence" ||
        (report.confidence === "low" && thinSubmission));

  const channelMeta = contactSource ? CHANNEL_META[contactSource] : null;

  return (
    <div className="space-y-5 sm:space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          scan();
        }}
        className="rounded-[var(--radius-card)] border border-line bg-surface/95 p-4 backdrop-blur-[2px] sm:p-7"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="message" className="text-sm font-medium text-ink">
              Paste the message or whole conversation — or attach screenshots
              <span className="ml-0.5 text-accent" aria-hidden="true">
                *
              </span>
            </label>
            <button
              type="button"
              onClick={loadExample}
              className="text-xs text-muted underline decoration-line underline-offset-2 transition-colors hover:text-accent-ink"
            >
              Try an example
            </button>
          </div>
          <textarea
            id="message"
            ref={messageRef}
            required={images.length === 0}
            value={message}
            onChange={(e) => {
              const next = e.target.value;
              setMessage(next);
              setDeeper((d) => syncExtractedIntoDeeper(next, d));
              if (formError) setFormError(null);
            }}
            onPaste={(e) => {
              const items = Array.from(e.clipboardData.items).filter((i) =>
                i.type.startsWith("image/")
              );
              if (items.length) {
                e.preventDefault();
                attachImages(items.map((i) => i.getAsFile()));
              }
            }}
            rows={5}
            placeholder="The full conversation works best — every message, in order. Or attach up to 3 screenshots below."
            className="mt-1.5 w-full resize-y rounded-[var(--radius-input)] border border-line bg-bg px-3 py-2.5 text-base leading-relaxed text-ink placeholder:text-muted sm:text-[15px]"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                attachImages(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
            {images.map((img, idx) => (
              <span
                key={img.b64.slice(0, 24) + idx}
                className="inline-flex items-center gap-2 rounded-[var(--radius-pill)] border border-accent/30 bg-accent/5 px-2.5 py-1 text-xs text-accent-ink"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.dataUrl}
                  alt={`Attached screenshot ${idx + 1} preview`}
                  className="h-6 w-6 rounded-[3px] object-cover"
                />
                Screenshot {images.length > 1 ? idx + 1 : "attached"}
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Remove screenshot ${idx + 1}`}
                  className="text-muted transition-colors hover:text-ink"
                >
                  ✕
                </button>
              </span>
            ))}
            {images.length < MAX_IMAGES && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-9 rounded-[var(--radius-pill)] border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-accent-ink"
              >
                {images.length === 0 ? "+ Attach screenshots" : "+ Add another"}
              </button>
            )}
            <span className="text-xs text-muted">
              {images.length === 0
                ? "or paste images straight into the box — a whole chat across a few screenshots is fine"
                : `${images.length}/${MAX_IMAGES} attached`}
            </span>
          </div>
          {imageError && (
            <p className="mt-2 text-sm text-[var(--r-high)]" role="alert">
              {imageError}
            </p>
          )}
          {(extractedChips.email || extractedChips.link) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {extractedChips.email && (
                <span className="rounded-[var(--radius-pill)] border border-accent/30 bg-accent/5 px-2.5 py-1 text-xs text-accent-ink">
                  Email in paste: {extractedChips.email}
                </span>
              )}
              {extractedChips.link && (
                <span className="max-w-full truncate rounded-[var(--radius-pill)] border border-accent/30 bg-accent/5 px-2.5 py-1 text-xs text-accent-ink">
                  Link in paste: {extractedChips.link}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-5">
          <TapSelect
            label="Where did they contact you?"
            required
            value={contactSource}
            onChange={(v) => {
              setContactSource(v);
              if (formError) setFormError(null);
            }}
            options={[
              { value: "linkedin", label: "LinkedIn" },
              { value: "email", label: "Email" },
              { value: "whatsapp", label: "WhatsApp / text" },
              { value: "other", label: "Other" },
            ]}
          />
        </div>

        {contactSource && channelMeta && (
          <div ref={detailsRef} className="mt-6 space-y-4 border-t border-line pt-5">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-sm font-medium text-ink">
                {channelMeta.title}
              </h2>
              <p className="mt-1 text-sm text-muted">{channelMeta.hint}</p>
            </div>

            {contactSource === "linkedin" ? (
              <>
                <ChannelDetails
                  source={contactSource}
                  value={deeper}
                  onChange={setDeeper}
                  claimedCompany={claimedCompany}
                  onClaimedCompanyChange={setClaimedCompany}
                  emailRef={emailRef}
                  linkRef={linkRef}
                  extractedChips={extractedChips}
                />
                <LinkedInCheck value={linkedin} onChange={setLinkedin} />
              </>
            ) : (
              <ChannelDetails
                source={contactSource}
                value={deeper}
                onChange={setDeeper}
                claimedCompany={claimedCompany}
                onClaimedCompanyChange={setClaimedCompany}
                emailRef={emailRef}
                linkRef={linkRef}
                extractedChips={extractedChips}
                leftPlatform={leftPlatform}
                onLeftPlatformChange={
                  contactSource === "whatsapp" ? setLeftPlatform : undefined
                }
              />
            )}

            <TapSelect
              label="Have you already sent money or ID?"
              value={harmDone}
              onChange={setHarmDone}
              options={[
                { value: "none", label: "No" },
                { value: "money", label: "Money" },
                { value: "id", label: "ID / docs" },
                { value: "both", label: "Both" },
              ]}
            />
          </div>
        )}

        {formError && (
          <p className="mt-4 text-sm text-[var(--r-high)]" role="alert">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || (!message.trim() && images.length === 0)}
          className="mt-5 w-full rounded-[var(--radius-input)] bg-accent px-4 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-accent-ink disabled:cursor-not-allowed disabled:opacity-50 sm:py-3"
        >
          {loading ? "Scanning\u2026" : "Scan this approach"}
        </button>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          Message text and any screenshots go once to Anthropic (Claude). Nothing is stored.{" "}
          <a href="/privacy" className="text-accent-ink underline decoration-line underline-offset-2">
            Privacy
          </a>
        </p>
      </form>

      {loading && (
        <div
          className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-4"
          role="status"
          aria-live="polite"
        >
          <p className="text-sm font-medium text-ink">Scanning…</p>
          <ol className="mt-3 space-y-1.5">
            {(images.length ? SCAN_STEPS_IMAGE : SCAN_STEPS).map((step, i) => (
              <li
                key={step}
                className={`text-sm ${i <= scanStep ? "text-ink" : "text-muted"}`}
              >
                <span className="mr-2 text-accent" aria-hidden="true">
                  {i < scanStep ? "✓" : i === scanStep ? "·" : "○"}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      )}

      {error && (
        <div
          className="rounded-[var(--radius-card)] border border-line bg-surface p-5 text-center"
          role="alert"
        >
          <p className="text-[15px] text-ink">{error}</p>
          <button
            type="button"
            onClick={scan}
            className="mt-3 min-h-10 rounded-[var(--radius-input)] border border-line px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent-ink"
          >
            Try again
          </button>
        </div>
      )}

      {report && (
        <div ref={resultRef} tabIndex={-1} className="space-y-3 outline-none">
          <ResultCard report={report} shareToken={shareToken ?? undefined} />
          {showChecklist && (
            <div className="rounded-[var(--radius-card)] border border-dashed border-line bg-surface px-4 py-4">
              <p className="text-sm font-medium text-ink">
                {report.missing_info?.length
                  ? "What would firm this verdict up"
                  : "Raise confidence — then scan again"}
              </p>
              <ul className="mt-2 space-y-1.5 text-sm text-muted">
                {checklistItems.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="text-accent" aria-hidden="true">
                      →
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={focusDetails}
                className="mt-3 text-sm font-medium text-accent-ink underline decoration-line underline-offset-2"
              >
                Add these details &amp; re-scan
              </button>
            </div>
          )}
          <div className="text-center">
            <button
              type="button"
              onClick={reset}
              className="min-h-10 text-sm text-muted underline decoration-line underline-offset-2 transition-colors hover:text-accent-ink"
            >
              Scan another message
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
