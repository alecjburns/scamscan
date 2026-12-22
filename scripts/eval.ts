/** Measures the real pipeline (extraction → AI classifier → verdict) on the
 * labelled messages. Calls the Anthropic API: roughly half a US cent a message.
 *   npx tsx --env-file=.env.local scripts/eval.ts dev|holdout|unseen [runs]
 * holdout and unseen print totals only. Link and domain lookups are stubbed out. */
import Anthropic from "@anthropic-ai/sdk";
import { assess } from "../lib/analyze";
import { classifyMessage } from "../lib/classify";
import { applyExtractedContacts, mergeContacts } from "../lib/extract";
import { detectQuickCheck } from "../lib/quick";
import { Report, Signals, UserInput } from "../lib/types";
import { DEV, EvalCase, HOLDOUT } from "./eval-cases";
import UNSEEN from "./eval-unseen.json";

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (new URL(url).hostname === "api.anthropic.com") return realFetch(input, init);
  throw new Error("lookups are stubbed in the eval");
}) as typeof fetch;

const which = ["holdout", "unseen"].includes(process.argv[2]) ? process.argv[2] : "dev";
const runs = Number(process.argv[3] ?? 1);
const cases = which === "holdout" ? HOLDOUT : which === "unseen" ? (UNSEEN as EvalCase[]) : DEV;
const client = new Anthropic();
const model = process.env.SCAMSCAN_MODEL ?? "claude-haiku-4-5";

async function scan(c: EvalCase): Promise<{ report: Report; signals: Signals }> {
  let input: UserInput = applyExtractedContacts<UserInput>({ message: c.text });
  const quick = detectQuickCheck(c.text);
  let signals: Signals = { quickCheck: true };
  if (quick) input = mergeContacts(input, quick.emails, quick.links);
  else {
    const r = await classifyMessage(client, model, c.text);
    if (r.error) throw new Error(`${c.id}: ${r.error}`);
    signals = r.signals;
  }
  return { report: await assess(input, signals), signals };
}

async function main() {
  const jobs = Array.from({ length: runs }, () => cases).flat();
  const out: Array<{ c: EvalCase; report: Report }> = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (next < jobs.length) {
        const c = jobs[next++];
        out.push({ c, report: (await scan(c)).report });
      }
    })
  );
  const high = (r: Report) => r.risk_level === "high_risk" || r.risk_level === "critical_risk";
  const some = (r: Report) => r.risk_level === "some_concerns";
  const scams = out.filter((o) => o.c.want === "scam"), oks = out.filter((o) => o.c.want === "ok");
  const n = (xs: typeof out, f: (r: Report) => boolean) => xs.filter((x) => f(x.report)).length;
  console.log(`${which} x${runs} (${model})`);
  console.log(`scams  : ${n(scams, high)} dangerous, ${n(scams, some)} caution, ${n(scams, (r) => !high(r) && !some(r))} MISSED of ${scams.length}`);
  console.log(`genuine: ${n(oks, (r) => !high(r) && !some(r))} clear, ${n(oks, some)} caution, ${n(oks, high)} FALSE ALARM of ${oks.length}`);
  if (which === "dev")
    for (const c of cases) {
      const rs = out.filter((o) => o.c.id === c.id).map((o) => o.report);
      const bad = rs.find((r) => (c.want === "scam" ? !high(r) : high(r) || some(r)));
      if (process.argv.includes("--all")) console.log(`  ${c.want.padEnd(4)} ${c.id}: ${rs[0].risk_level} (${rs[0].scenario}) [${rs[0].findings.concerning.map((f) => f.id).join(", ")}]`);
      else if (bad) console.log(`  ${c.want.padEnd(4)} ${c.id}: ${rs.map((r) => r.risk_level).join("/")} [${bad.findings.concerning.map((f) => f.id).join(", ")}]`);
    }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
