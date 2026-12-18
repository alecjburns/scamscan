// Scan UI shared by popup.html (toolbar) and result.html (context-menu fallback window).
(function () {
  "use strict";

  const MODE = document.body.dataset.mode; // "popup" | "window"
  const PENDING_MAX_AGE_MS = 5 * 60 * 1000;
  const REQUEST_TIMEOUT_MS = 45000;

  // Product rule: describe "this interaction", never call anyone a scammer, never say "safe".
  const VERDICTS = {
    insufficient_evidence: "Insufficient evidence",
    low_apparent_risk: "Looks clearer — not proof the role is real",
    some_concerns: "Some concerns",
    high_risk: "High risk",
    critical_risk: "Critical risk",
  };

  const $ = (id) => document.getElementById(id);
  const form = $("scan-form");
  const messageEl = $("message");
  const sourceEl = $("source");
  const countEl = $("count");
  const scanBtn = $("scan-btn");
  const statusEl = $("status");
  const resultEl = $("result");

  function updateCount() {
    countEl.textContent = `${messageEl.value.length} / ${SCAMSCAN_MAX_CHARS}`;
  }

  function setSource(value) {
    sourceEl.value = SCAMSCAN_SOURCES.includes(value) ? value : "other";
  }

  function showStatus(text, isError) {
    statusEl.textContent = text;
    statusEl.classList.toggle("error", !!isError);
    statusEl.hidden = false;
  }

  function clearStatus() {
    statusEl.hidden = true;
    statusEl.textContent = "";
    statusEl.classList.remove("error");
  }

  // ---- Prefill ------------------------------------------------------------

  async function takePendingScan() {
    try {
      const { pendingScan } = await chrome.storage.session.get("pendingScan");
      if (!pendingScan) return null;
      await chrome.storage.session.remove("pendingScan");
      if (!pendingScan.text || Date.now() - (pendingScan.ts || 0) > PENDING_MAX_AGE_MS) return null;
      return pendingScan;
    } catch (_) {
      return null;
    }
  }

  async function readSelection(tabId) {
    const grab = () => (window.getSelection ? String(window.getSelection()) : "");
    const pick = (results) =>
      (results || []).map((r) => (r && typeof r.result === "string" ? r.result.trim() : ""))
        .find((t) => t) || "";
    try {
      // Webmail often renders messages in frames, so try all frames first.
      return pick(await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: grab }));
    } catch (_) {
      try {
        return pick(await chrome.scripting.executeScript({ target: { tabId }, func: grab }));
      } catch (_) {
        return ""; // chrome:// pages, Web Store, PDFs, etc.
      }
    }
  }

  async function prefill() {
    const pending = await takePendingScan();
    if (pending) {
      messageEl.value = pending.text.slice(0, SCAMSCAN_MAX_CHARS);
      setSource(pending.contactSource);
      updateCount();
      runScan();
      return;
    }
    if (MODE !== "popup") { setSource("other"); return; }

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      setSource(guessContactSource(tab && tab.url));
      if (tab && tab.id != null) {
        const text = await readSelection(tab.id);
        if (text) messageEl.value = text.slice(0, SCAMSCAN_MAX_CHARS);
      }
    } catch (_) {
      setSource("other");
    }
    updateCount();
    messageEl.focus();
  }

  // ---- Scan ---------------------------------------------------------------

  async function runScan() {
    const message = messageEl.value.trim().slice(0, SCAMSCAN_MAX_CHARS);
    if (!message) {
      showStatus("Paste or select the recruiter's message first.", true);
      return;
    }
    resultEl.hidden = true;
    scanBtn.disabled = true;
    scanBtn.textContent = "Scanning…";
    showStatus("Checking this interaction…");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${SCAMSCAN_SITE}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, contactSource: sourceEl.value }),
        signal: controller.signal,
      });
      let data = null;
      try { data = await res.json(); } catch (_) { /* non-JSON body */ }

      if (!res.ok) {
        const fallback = res.status === 429
          ? "ScamScan is busy right now — please try again in a minute."
          : "ScamScan couldn't check this message right now. Please try again.";
        showStatus((data && typeof data.error === "string" && data.error) || fallback, true);
        return;
      }
      if (!data || !data.risk_level) {
        showStatus("ScamScan returned an unexpected response. Please try again.", true);
        return;
      }
      clearStatus();
      render(data);
    } catch (err) {
      showStatus(
        err && err.name === "AbortError"
          ? "The check took too long. Please try again."
          : "Couldn't reach ScamScan. Check your connection and try again.",
        true
      );
    } finally {
      clearTimeout(timer);
      scanBtn.disabled = false;
      scanBtn.textContent = "Scan";
    }
  }

  // ---- Render (textContent only; never innerHTML with server data) --------

  function render(data) {
    const level = VERDICTS[data.risk_level] ? data.risk_level : "insufficient_evidence";
    const verdict = $("verdict");
    verdict.className = `verdict ${level}`;
    verdict.textContent = VERDICTS[level];

    const note = $("verdict-note");
    note.hidden = level !== "low_apparent_risk";
    note.textContent = "Keep verifying the company and recruiter through official channels.";

    $("confidence").textContent = data.confidence ? `Confidence: ${data.confidence}` : "";
    $("action").textContent = data.recommended_action || "";

    const concerning = (data.findings && Array.isArray(data.findings.concerning))
      ? data.findings.concerning.filter((f) => f && f.explanation).slice(0, 4)
      : [];
    const list = $("concerns");
    list.replaceChildren(...concerning.map((f) => {
      const li = document.createElement("li");
      li.textContent = f.explanation;
      return li;
    }));
    $("concerns-wrap").hidden = concerning.length === 0;

    const reply = data.suggested_reply;
    const hasReply = !!(reply && typeof reply.text === "string" && reply.text.trim());
    $("reply-wrap").hidden = !hasReply;
    if (hasReply) {
      $("reply-text").textContent = reply.text;
      const replyNote = $("reply-note");
      replyNote.textContent = reply.note || "";
      replyNote.hidden = !reply.note;
      $("copy-btn").textContent = "Copy reply";
    }

    const link = $("full-link");
    if (typeof data.share_token === "string" && data.share_token) {
      link.href = `${SCAMSCAN_SITE}/r/${encodeURIComponent(data.share_token)}`;
      link.hidden = false;
    } else {
      link.hidden = true;
      link.removeAttribute("href");
    }

    resultEl.hidden = false;
    resultEl.scrollIntoView({ block: "nearest" });
  }

  async function copyReply() {
    const text = $("reply-text").textContent;
    const btn = $("copy-btn");
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    btn.textContent = "Copied";
    setTimeout(() => { btn.textContent = "Copy reply"; }, 1500);
  }

  // ---- Wire up ------------------------------------------------------------

  form.addEventListener("submit", (e) => { e.preventDefault(); runScan(); });
  messageEl.addEventListener("input", updateCount);
  messageEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); runScan(); }
  });
  $("copy-btn").addEventListener("click", copyReply);
  $("full-link").addEventListener("click", (e) => {
    // Popups close on navigation focus changes; open explicitly via tabs API.
    const href = e.currentTarget.href;
    if (!href) return;
    e.preventDefault();
    chrome.tabs.create({ url: href });
  });

  // If the context menu fires while this UI is already open, pick up the new text.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "session" && changes.pendingScan && changes.pendingScan.newValue) prefill();
  });

  updateCount();
  prefill();
})();
