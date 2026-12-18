// ScamScan service worker: context menu → stash selection → open the scan UI.
importScripts("config.js", "shared.js");

const MENU_ID = "scamscan-scan-selection";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Scan with ScamScan",
      contexts: ["selection"],
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  const text = (info.selectionText || "").trim();
  if (!text) return;

  await chrome.storage.session.set({
    pendingScan: {
      text: text.slice(0, SCAMSCAN_MAX_CHARS),
      contactSource: guessContactSource(tab && tab.url),
      ts: Date.now(),
    },
  });

  // Prefer the toolbar popup; fall back to a small standalone window.
  try {
    if (chrome.action.openPopup) {
      await chrome.action.openPopup();
      return;
    }
  } catch (_) {
    // openPopup unavailable or refused (e.g. no focused window) — fall through.
  }
  chrome.windows.create({
    url: chrome.runtime.getURL("result.html"),
    type: "popup",
    width: 420,
    height: 680,
  });
});
