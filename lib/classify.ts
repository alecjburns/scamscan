import Anthropic from "@anthropic-ai/sdk";
import { CLASSIFIER_SYSTEM, parseSignals, sanitizeSignals } from "./prompt";
import { Signals } from "./types";

export type ScanImage = { media_type: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; data: string };

/** One classifier call (plus one retry on transient errors). Shared by the
 * scan route and scripts/eval.ts so the eval measures what the site runs. */
export async function classifyMessage(
  client: Anthropic,
  model: string,
  message: string,
  images: ScanImage[] = []
): Promise<{ signals: Signals; error: string | null }> {
  const content: Anthropic.ContentBlockParam[] = images.map((img) => ({
    type: "image" as const,
    source: { type: "base64" as const, media_type: img.media_type, data: img.data },
  }));
  content.push({
    type: "text",
    // Fenced, with any copy of the fence removed, so text in the message can't
    // pose as instructions to the classifier.
    text: message
      ? `<received_message>\n${message.replace(/<\/?\s*received_message\s*>/gi, "")}\n</received_message>`
      : "(no typed text — read the conversation from the screenshots)",
  });

  const attempt = async () => {
    const msg = await client.messages.create(
      {
        model,
        max_tokens: 600,
        system: [{ type: "text", text: CLASSIFIER_SYSTEM, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content }],
      },
      { timeout: 18_000, maxRetries: 0 }
    );
    const text = msg.content
      .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
      .map((b) => b.text)
      .join("");
    return sanitizeSignals(parseSignals(text));
  };

  let error: string | null = null;
  // One retry only for transient overload/timeouts — never on auth/bad-request.
  for (let i = 0; i < 2; i++) {
    try {
      return { signals: await attempt(), error: null };
    } catch (err) {
      const e = err as {
        status?: number;
        message?: string;
        error?: { type?: string; error?: { type?: string } };
        name?: string;
      };
      const msg = (e.message || "").toLowerCase();
      const transient =
        [429, 500, 503, 529].includes(e.status ?? 0) ||
        e.name === "APIConnectionTimeoutError" ||
        msg.includes("timeout") ||
        msg.includes("overloaded");
      error = [
        e.status ? `status=${e.status}` : null,
        e.error?.error?.type || e.error?.type || null,
        (e.message || "classifier_error").slice(0, 160),
      ]
        .filter(Boolean)
        .join(" ");
      if (i === 0 && transient) await new Promise((r) => setTimeout(r, 400));
      else break;
    }
  }
  return { signals: { classifierFailed: true }, error };
}
