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
import ShareDetails from "./ShareDetails";
import { TapSelect } from "./fields";
import { EXAMPLE } from "./exampleMessage";
import { EXAMPLE_REPORT } from "./exampleReport";
import { track } from "@/lib/track";

/** Best guess at the channel from the paste itself, so nobody has to answer
 * a question before scanning. The user's own pick always wins. */
export function guessSource(text: string): ContactSource | "" {
  const t = text.toLowerCase();
  if (!t.trim()) return "";
  if (/wa\.me\/|whatsapp|t\.me\/|telegram|signal\.me/.test(t)) return "whatsapp";
  if (/linkedin|inmail|connection request/.test(t)) return "linkedin";
  if (/marketplace|vinted|ebay|gumtree|craigslist|depop|etsy|offerup|facebook seller|your listing|your item/.test(t))
    return "marketplace";
  if (/^(from|subject|to|date):/m.test(t) || /\bdear (sir|madam|candidate|customer)\b/.test(t)) return "email";
  if (t.length < 400 && /(parcel|package|delivery|redeliver|toll|customs|hi mum|hi dad|new number|txt stop)/.test(t))
    return "sms";
  return "";
}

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
    title: "About this WhatsApp / chat",
    hint: "Don't tap links — paste the chat and we'll pick them up when we can.",
  },
  sms: {
    title: "About this text message",
    hint: "Don't tap the link — paste the text and we'll check the link for you.",
  },
  marketplace: {
    title: "About this buyer or seller",
    hint: "Paste their messages, including any payment or courier link — don't open it.",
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

/** Phone numbers written in the message (for the report text only). */
function findPhones(text: string): string[] {
  const found = text.match(/\+?\d[\d\s().-]{7,}\d/g) ?? [];
  return [...new Set(found.map((p) => p.replace(/\s+/g, " ").trim()))]
    .filter((p) => p.replace(/\D/g, "").length >= 8 && p.replace(/\D/g, "").length <= 15)
    .slice(0, 3);
}

const SOURCE_LABEL: Record<ContactSource, string> = {
  linkedin: "LinkedIn",
  email: "email",
  whatsapp: "WhatsApp / chat",
  sms: "a text message",
  marketplace: "a marketplace",
  other: "other",
};

const RISK_SHORT: Record<Report["risk_level"], string> = {
  insufficient_evidence: "Not enough to go on",
  low_apparent_risk: "Low apparent risk",
  some_concerns: "Some concerns",
  high_risk: "High risk",
  critical_risk: "Critical risk",
};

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
  /** The instant pre-computed demo is showing (no scan was run). */
  const [isExample, setIsExample] = useState(false);
  /** Verdicts from earlier checks of this same conversation (follow-ups). */
  const [history, setHistory] = useState<Report["risk_level"][]>([]);
  const [reply, setReply] = useState("");
  const [pasteNote, setPasteNote] = useState<string | null>(null);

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
    // Screenshots shared into the installed app: the service worker parks
    // them in a cache and redirects here with ?shared=1.
    const sharedImages = qs.has("shared");
    if (sharedImages) void takeSharedImages();
    if (parts.length === 0) {
      if (sharedImages) window.history.replaceState(null, "", window.location.pathname);
      return;
    }
    const sharedText = [...new Set(parts)].join("\n");
    track("share_in");
    setMessage((prev) => prev || sharedText);
    setDeeper((d) => syncExtractedIntoDeeper(sharedText, d));
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function takeSharedImages() {
    if (!("caches" in window)) return;
    if (!new URLSearchParams(window.location.search).get("text")) track("share_in");
    try {
      const cache = await caches.open("scamscan-share-inbox");
      const files: File[] = [];
      for (const k of await cache.keys()) {
        const res = await cache.match(k);
        if (res) {
          const blob = await res.blob();
          files.push(new File([blob], "shared", { type: blob.type || "image/jpeg" }));
        }
        await cache.delete(k);
      }
      if (files.length) await attachImages(files);
    } catch {
      /* nothing shared, or caches unavailable */
    }
  }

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
      track("attach_image", { once: true });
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
    // Fill empty fields, and keep following a value we filled earlier while the
    // user is still typing it (otherwise "https://r" sticks as the link).
    const grows = (cur: string, f?: string) => Boolean(f && cur && f !== cur && f.startsWith(cur));
    const link = next.applicationLink.trim(), email = next.email.trim();
    if (found.links[0] && (!link || grows(link, found.links[0]))) next.applicationLink = found.links[0];
    if (found.emails[0] && (!email || grows(email, found.emails[0]))) next.email = found.emails[0];
    return next;
  }

  async function scan(opts: { messageOverride?: string; followUp?: boolean } = {}) {
    const text = opts.messageOverride ?? message;
    if (!text.trim() && images.length === 0) {
      setFormError("Paste the message, or attach a screenshot, to continue.");
      messageRef.current?.focus();
      return;
    }
    setFormError(null);
    track(opts.followUp ? "follow_up_scan" : "scan_clicked");
    if (!opts.followUp) setHistory([]);
    else if (report) setHistory((h) => [...h, report.risk_level]);
    setIsExample(false);

    const source = contactSource || guessSource(text);
    const payload: UserInput & { images?: Array<{ media_type: string; data: string }> } =
      buildPayload(text, source, claimedCompany, deeper, linkedin, leftPlatform, harmDone);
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
        track("rate_limited");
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
      track("scan_error");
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

  /** Shows a real, pre-computed result for the sample message instantly —
   * no scan is run, so it costs nothing and needs no waiting. */
  function loadExample() {
    track("example_opened");
    setMessage(EXAMPLE.message);
    setClaimedCompany(EXAMPLE.claimedCompany);
    setContactSource(EXAMPLE.contactSource);
    setDeeper(syncExtractedIntoDeeper(EXAMPLE.message, EMPTY_DEEPER));
    setImages([]);
    setImageError(null);
    setError(null);
    setFormError(null);
    setHistory([]);
    setShareToken(null);
    setThinSubmission(false);
    setReport(EXAMPLE_REPORT);
    setIsExample(true);
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function pasteFromClipboard() {
    track("paste_button");
    setPasteNote(null);
    try {
      // Images first (a screenshot copied from a chat), then plain text.
      if (navigator.clipboard && "read" in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        const files: File[] = [];
        let text = "";
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith("image/"));
          if (imgType) {
            const blob = await item.getType(imgType);
            files.push(new File([blob], "pasted", { type: imgType }));
          } else if (item.types.includes("text/plain")) {
            text += await (await item.getType("text/plain")).text();
          }
        }
        if (files.length) await attachImages(files);
        if (text.trim()) applyPastedText(text);
        if (files.length || text.trim()) return;
      }
      const text = await navigator.clipboard.readText();
      if (text.trim()) applyPastedText(text);
      else setPasteNote("Your clipboard is empty — copy the message first.");
    } catch {
      setPasteNote("Your browser blocked clipboard access — tap in the box and paste instead.");
      messageRef.current?.focus();
    }
  }

  function applyPastedText(text: string) {
    const next = message.trim() ? `${message.trim()}\n\n${text.trim()}` : text.trim();
    setMessage(next);
    setDeeper((d) => syncExtractedIntoDeeper(next, d));
    track("start_typing", { once: true });
    if (isExample) {
      setIsExample(false);
      setReport(null);
    }
  }

  function addReplyAndRescan() {
    const r = reply.trim();
    if (!r) return;
    const combined = `${message.trim()}\n\n--- Their next message ---\n${r}`;
    setMessage(combined);
    setDeeper((d) => syncExtractedIntoDeeper(combined, d));
    setReply("");
    scan({ messageOverride: combined, followUp: true });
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
    setIsExample(false);
    setHistory([]);
    setReply("");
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

  const guessedSource = contactSource ? "" : guessSource(message);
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
              See an example result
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
              if (next.trim()) track("start_typing", { once: true });
              if (isExample) {
                setIsExample(false);
                setReport(null);
              }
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
            placeholder="Paste the message — the whole conversation works best. Or just a link, email address or phone number to check it."
            className="mt-1.5 w-full resize-y rounded-[var(--radius-input)] border border-line bg-bg px-3 py-2.5 text-base leading-relaxed text-ink placeholder:text-muted sm:text-[15px]"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={pasteFromClipboard}
              className="min-h-9 rounded-[var(--radius-pill)] border border-accent/40 bg-accent/5 px-3 py-1.5 text-xs font-medium text-accent-ink transition-colors hover:border-accent"
            >
              Paste from clipboard
            </button>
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
                ? "up to 3 — a whole chat across a few screenshots is fine"
                : `${images.length}/${MAX_IMAGES} attached`}
            </span>
          </div>
          {pasteNote && <p className="mt-2 text-sm text-muted">{pasteNote}</p>}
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
            hint={
              guessedSource
                ? `optional — looks like ${SOURCE_LABEL[guessedSource]}`
                : "optional — helps us ask the right follow-ups"
            }
            value={contactSource}
            onChange={(v) => {
              setContactSource(v);
              if (formError) setFormError(null);
            }}
            options={[
              { value: "linkedin", label: "LinkedIn" },
              { value: "email", label: "Email" },
              { value: "whatsapp", label: "WhatsApp / chat" },
              { value: "sms", label: "Text / SMS" },
              { value: "marketplace", label: "Marketplace" },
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

        <div className="sticky bottom-3 z-10 mt-5 sm:static">
          <button
            type="submit"
            disabled={loading || (!message.trim() && images.length === 0)}
            className="w-full rounded-[var(--radius-input)] bg-accent px-4 py-3.5 text-[15px] font-medium text-white shadow-[0_6px_20px_rgba(12,107,88,0.25)] transition-colors hover:bg-accent-ink disabled:cursor-not-allowed disabled:opacity-60 sm:py-3 sm:shadow-none"
          >
            {loading ? "Scanning\u2026" : "Scan this message"}
          </button>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          Don&rsquo;t paste bank details, IDs or passwords. Your text goes once to Anthropic
          (Claude) to be checked and isn’t saved.{" "}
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
            onClick={() => scan()}
            className="mt-3 min-h-10 rounded-[var(--radius-input)] border border-line px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent-ink"
          >
            Try again
          </button>
        </div>
      )}

      {report && (
        <div ref={resultRef} tabIndex={-1} className="space-y-3 outline-none">
          {isExample && (
            <div className="rounded-[var(--radius-card)] border border-accent/30 bg-accent/5 px-4 py-3 text-sm leading-relaxed text-ink">
              <span className="font-medium">Example result</span> for the sample message above.
              Paste your own message to check it.
            </div>
          )}
          {history.length > 0 && (
            <p className="text-sm text-muted">
              Earlier in this conversation:{" "}
              {history.map((h) => RISK_SHORT[h]).join(" → ")} → now{" "}
              <span className="font-medium text-ink">{RISK_SHORT[report.risk_level]}</span>
            </p>
          )}
          <ResultCard
            report={report}
            shareToken={shareToken ?? undefined}
            contacts={{
              emails: [deeper.email, ...extracted.emails].filter(Boolean) as string[],
              links: [deeper.applicationLink, ...extracted.links].filter(Boolean) as string[],
              phones: findPhones(message),
            }}
          />
          {!isExample && (
            <ShareDetails
              key={shareToken ?? "none"}
              report={report}
              shareToken={shareToken ?? undefined}
              emails={[deeper.email, ...extracted.emails].filter(Boolean) as string[]}
              links={[deeper.applicationLink, ...extracted.links].filter(Boolean) as string[]}
              phones={findPhones(message)}
              company={claimedCompany}
            />
          )}
          {!isExample && (
            <div className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-4">
              <label htmlFor="followup" className="text-sm font-medium text-ink">
                Did they reply? Add their next message and check again
              </label>
              <p className="mt-1 text-sm text-muted">
                Scams often change tack after the first message. We&rsquo;ll check the whole
                conversation together.
              </p>
              <textarea
                id="followup"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                rows={3}
                placeholder="Paste their reply"
                className="mt-2 w-full resize-y rounded-[var(--radius-input)] border border-line bg-bg px-3 py-2.5 text-base leading-relaxed text-ink placeholder:text-muted sm:text-[15px]"
              />
              <button
                type="button"
                onClick={addReplyAndRescan}
                disabled={!reply.trim() || loading}
                className="mt-2 min-h-10 rounded-[var(--radius-input)] border border-accent px-4 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent/5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Re-check with their reply
              </button>
            </div>
          )}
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
