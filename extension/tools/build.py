#!/usr/bin/env python3
"""Package the ScamScan extension for Chrome, Edge and Firefox.

    python3 extension/tools/build.py

Writes extension/dist/scamscan-{chrome,edge,firefox}.zip (Python stdlib only).

- Chrome and Edge get the source files byte-for-byte (same MV3 package).
- Firefox gets a transformed manifest (background.scripts instead of a service
  worker, a gecko id, a minimum version and the data-collection declaration)
  and a background.js without the service-worker-only importScripts() call —
  the Firefox manifest loads config.js and shared.js as background scripts
  instead. No other file changes.

Excluded from every zip, as before: tools/, dist/, README.md and dotfiles.
"""
from __future__ import annotations

import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent  # extension/
DIST = ROOT / "dist"

EXCLUDE_DIRS = {"tools", "dist"}
EXCLUDE_FILES = {"README.md"}

GECKO_ID = "scamscan@getscamscan.com"
# 140 is the first desktop release that understands
# browser_specific_settings.gecko.data_collection_permissions, which AMO now
# requires for new extensions. It is well above everything else used here
# (storage.session 115, scripting 102, MV3 host permissions granted at
# install 127, action.openPopup 127).
FIREFOX_MIN_VERSION = "140.0"
# What the extension sends to getscamscan.com: the message text the user
# selects or pastes (page content, usually an email or chat message).
FIREFOX_DATA_COLLECTION = ["websiteContent", "personalCommunications"]

IMPORT_RE = re.compile(r"^\s*importScripts\([^)]*\);\s*$", re.M)


def source_files() -> list[Path]:
    files = []
    for p in sorted(ROOT.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT)
        if rel.parts[0] in EXCLUDE_DIRS:
            continue
        if any(part.startswith(".") for part in rel.parts):
            continue
        if rel.as_posix() in EXCLUDE_FILES:
            continue
        files.append(p)
    return files


def firefox_manifest(manifest: dict) -> dict:
    m = json.loads(json.dumps(manifest))  # deep copy
    bg_imports = ["config.js", "shared.js"]
    m["background"] = {"scripts": [*bg_imports, "background.js"]}
    m["browser_specific_settings"] = {
        "gecko": {
            "id": GECKO_ID,
            "strict_min_version": FIREFOX_MIN_VERSION,
            "data_collection_permissions": {"required": FIREFOX_DATA_COLLECTION},
        }
    }
    return m


def firefox_background(src: str) -> str:
    out, n = IMPORT_RE.subn(
        "// config.js and shared.js are loaded by manifest background.scripts on Firefox.",
        src,
        count=1,
    )
    if n != 1:
        sys.exit("build: expected exactly one importScripts() line in background.js")
    return out


def write_zip(name: str, overrides: dict[str, bytes] | None = None) -> Path:
    overrides = overrides or {}
    DIST.mkdir(exist_ok=True)
    out = DIST / name
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for p in source_files():
            rel = p.relative_to(ROOT).as_posix()
            data = overrides.get(rel, p.read_bytes())
            info = zipfile.ZipInfo(rel, date_time=(2024, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data)
    return out


def main() -> None:
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    built = [write_zip("scamscan-chrome.zip"), write_zip("scamscan-edge.zip")]

    ff_manifest = json.dumps(firefox_manifest(manifest), indent=2, ensure_ascii=False) + "\n"
    ff_bg = firefox_background((ROOT / "background.js").read_text(encoding="utf-8"))
    built.append(
        write_zip(
            "scamscan-firefox.zip",
            {"manifest.json": ff_manifest.encode("utf-8"), "background.js": ff_bg.encode("utf-8")},
        )
    )

    print(f"ScamScan {manifest['version']}")
    for p in built:
        print(f"  {p.relative_to(ROOT.parent)}  ({p.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
