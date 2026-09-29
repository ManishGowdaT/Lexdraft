"""Create a line-level inventory of color values used by LexDraft's UI source."""

from __future__ import annotations

import csv
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "UI_COLOR_OCCURRENCES.csv"
CSS_FILES = {".css"}
SOURCE_EXTENSIONS = {".tsx", ".ts", ".css", ".html"}

PALETTES = (
    "slate", "gray", "zinc", "stone", "neutral", "red", "rose", "pink",
    "fuchsia", "purple", "violet", "indigo", "blue", "sky", "cyan", "teal",
    "emerald", "green", "lime", "yellow", "amber", "orange", "white", "black",
)
APP_COLOR_NAMES = (
    "canvas-white", "paper-mist", "ash", "smoke", "pebble", "midnight-ink",
    "charcoal", "graphite", "steel", "fog", "silver", "electric-blue",
    "deep-sapphire", "soft-mint", "vivid-green", "tangerine", "lavender",
    "primary-action-fill", "stone-canvas", "pure-white", "stone-border",
    "stone-muted", "ash-gray", "warm-gray", "ink-black", "soot", "sky-wash",
    "cyan-signal", "cyan-edge",
)
UTILITY_PREFIX = r"(?:bg|text|border|ring|outline|fill|stroke|shadow|from|via|to|divide|decoration|accent|caret|placeholder)"
UTILITY_RE = re.compile(
    rf"(?<![\w-])((?:[\w-]+:)*{UTILITY_PREFIX}-[^\s\"'`<>{{}}]+)"
)
HEX_RE = re.compile(r"#[0-9a-fA-F]{3,8}\b")
FUNCTION_RE = re.compile(r"\b(?:rgba?|hsla?)\([^)]*\)", re.I)
VAR_RE = re.compile(r"var\(\s*(--[\w-]+)(?:\s*,\s*[^)]*)?\)")
WORD_COLOR_RE = re.compile(r"\b(?:transparent|currentColor|black|white)\b", re.I)
CSS_PROPERTY_RE = re.compile(
    r"\b(color|background(?:-color)?|border(?:-[\w-]+)?|outline(?:-color)?|"
    r"box-shadow|text-shadow|fill|stroke|caret-color|accent-color|filter)\s*[:=]",
    re.I,
)


def owner(path: Path) -> str:
    p = path.as_posix()
    if p.endswith("src/index.css") or p.endswith("src/App.tsx") or p.endswith("src/context/AppContext.tsx"):
        return "Global shell and theme"
    if "/components/common/" in p:
        return "Shared controls and navigation"
    for folder, label in (
        ("dashboard", "Dashboards"), ("workflow", "Workflow"), ("documents", "Documents"),
        ("generation", "Document generation"), ("delivery", "Payments and delivery"),
        ("templates", "Templates"), ("editor", "Document editor"),
        ("signatures", "Signatures and signing"), ("agreements", "Agreement wizards"),
        ("activity", "Activity log"), ("analytics", "Analytics"), ("settings", "Settings"),
        ("auth", "Landing and authentication"),
    ):
        if f"/components/{folder}/" in p:
            return label
    if "/pages/" in p:
        return "Standalone account/signing page"
    if p.startswith("src/templates/") or "/templates/" in p:
        return "Generated legal-document output"
    if "/utils/" in p or "/config/agreements/" in p:
        return "Document compiler or agreement configuration"
    if p.endswith("src/App.css"):
        return "Inactive stylesheet; not imported by the app"
    return "Other source"


def scope(path: Path) -> str:
    p = path.as_posix()
    if p.startswith(("src/templates/", "src/utils/", "src/config/agreements/")):
        return "Export/document formatting; review separately"
    if "/src/components/editor/" in p or "/src/components/generation/" in p:
        return "Application UI; includes document preview surface"
    if p.endswith("src/App.css"):
        return "Inactive stylesheet; not imported by the app"
    return "Application UI"


def state_variant(token: str, line: str) -> str:
    variants = token.split(":")[:-1]
    states = [v for v in variants if v in {
        "hover", "focus", "focus-visible", "active", "disabled", "checked",
        "visited", "group-hover", "group-focus", "peer-checked",
    } or v.startswith(("aria-", "data-"))]
    lower = line.lower()
    for name, keys in (
        ("empty", ("empty", "no documents", "no items", "nothing here")),
        ("loading", ("loading", "spinner", "isloading")),
        ("validation/error", ("error", "invalid", "required", "danger", "rose-", "red-")),
        ("success", ("success", "approved", "signed", "completed", "green-", "emerald-")),
        ("warning/review", ("warning", "pending", "review", "amber-", "yellow-", "orange-")),
    ):
        if any(k in lower for k in keys):
            states.append(name)
    return ",".join(dict.fromkeys(states)) or "default/unspecified"


def classify(token: str, line: str, kind: str) -> tuple[str, str, str]:
    low = token.lower()
    status_markers = ("error", "invalid", "danger", "success", "approved", "reject", "warning", "pending", "review")
    status_families = ("red-", "rose-", "green-", "emerald-", "yellow-", "amber-", "orange-")
    if any(marker in low for marker in status_markers) or any(f in low for f in status_families):
        role = "semantic status"
    elif kind == "tailwind utility":
        utility = low.split(":")[-1].split("-")[0]
        if utility in ("ring", "outline", "accent", "caret") or any(
            s in low for s in ("hover:", "focus:", "focus-visible:", "active:", "selected")
        ):
            role = "interactive/selected"
        elif utility in ("text", "fill", "stroke", "placeholder"):
            role = "foreground/icon"
        else:
            role = "canvas/surface"
    else:
        prop = " ".join(CSS_PROPERTY_RE.findall(line)).lower()
        name = low.lstrip("-")
        if any(s in name for s in ("status", "success", "error", "warning", "danger", "approved", "rejected")):
            role = "semantic status"
        elif any(x in prop for x in ("color", "fill", "stroke", "text-shadow")) or re.search(r"\bcolor\s*[:=]", line, re.I):
            role = "foreground/icon"
        elif any(x in low for x in ("focus", "active", "selected", "hover")):
            role = "interactive/selected"
        else:
            role = "canvas/surface"
    if "dark:" in low or re.search(r"\.dark\b|dark theme", line, re.I):
        theme = "dark-specific"
    elif re.search(r"\blight:", low) or re.search(r"light theme", line, re.I):
        theme = "light/conditional"
    elif kind == "CSS variable definition" and re.search(r"\.dark\b", line, re.I):
        theme = "dark-specific"
    else:
        theme = "shared or context-dependent"
    confidence = "inferred; inspect rendered pair" if any(x in low for x in ("var(", "#", "rgb", "hsl")) else "inferred from utility/property"
    return role, theme, confidence


def color_utility(token: str) -> bool:
    utility = token.split(":")[-1]
    prefix, sep, value = utility.partition("-")
    if not sep:
        return False
    if "[" in value and "]" in value:
        return bool(re.search(r"(?:#|rgb|hsl|var\(|color:|--)", value, re.I))
    if value in {"transparent", "black", "white", "current", "inherit"}:
        return True
    if any(value.startswith(name + "-") for name in APP_COLOR_NAMES):
        return True
    return any(re.match(rf"^{name}-(?:\d{{2,3}})(?:/\d+)?$", value) for name in PALETTES)


def main() -> None:
    records: list[dict[str, object]] = []
    files = [p for p in (ROOT / "src").rglob("*") if p.is_file() and p.suffix in SOURCE_EXTENSIONS]
    for path in sorted(files):
        rel = path.relative_to(ROOT)
        text = path.read_text(encoding="utf-8-sig")
        for line_no, line in enumerate(text.splitlines(), 1):
            occupied: list[tuple[int, int]] = []

            def add(start: int, end: int, token: str, kind: str) -> None:
                if any(start < b and end > a for a, b in occupied):
                    return
                occupied.append((start, end))
                role, theme, confidence = classify(token, line, kind)
                records.append({
                    "scope": scope(rel), "owner": owner(rel), "source": rel.as_posix(),
                    "line": line_no, "kind": kind, "role": role, "theme": theme,
                    "state": state_variant(token, line), "token": token,
                    "confidence": confidence, "context": line.strip()[:260],
                })

            for match in UTILITY_RE.finditer(line):
                token = match.group(1).rstrip(",;")
                if color_utility(token):
                    add(match.start(1), match.start(1) + len(token), token, "tailwind utility")

            for match in HEX_RE.finditer(line):
                add(match.start(), match.end(), match.group(), "hex literal")
            for match in FUNCTION_RE.finditer(line):
                add(match.start(), match.end(), match.group(), "RGB/HSL literal")
            for match in VAR_RE.finditer(line):
                name = match.group(1)
                if "color" in name or name.startswith("--bg-") or name.startswith("--status-") or CSS_PROPERTY_RE.search(line):
                    add(match.start(), match.end(), match.group(), "CSS variable reference")

            if path.suffix == ".css":
                definition = re.search(r"(--[\w-]+)\s*:\s*([^;]+)", line)
                if definition:
                    name, value = definition.group(1), definition.group(2).strip()
                    is_color_var = (
                        "color" in name or name.startswith(("--bg-", "--status-", "--shadow"))
                        or bool(HEX_RE.search(value) or FUNCTION_RE.search(value))
                        or bool(re.search(r"\b(?:white|black|transparent)\b", value, re.I))
                    )
                    if is_color_var:
                        add(definition.start(1), definition.end(2), f"{name}: {value}", "CSS variable definition")

            for match in WORD_COLOR_RE.finditer(line):
                if CSS_PROPERTY_RE.search(line) or "style={{" in line or "color:" in line.lower() or "background:" in line.lower():
                    add(match.start(), match.end(), match.group(), "named color")

    fields = ["scope", "owner", "source", "line", "kind", "role", "theme", "state", "token", "confidence", "context"]
    with OUT.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows(records)

    kinds: dict[str, int] = {}
    roles: dict[str, int] = {}
    owners: dict[str, int] = {}
    manual = 0
    for row in records:
        kinds[str(row["kind"])] = kinds.get(str(row["kind"]), 0) + 1
        roles[str(row["role"])] = roles.get(str(row["role"]), 0) + 1
        owners[str(row["owner"])] = owners.get(str(row["owner"]), 0) + 1
        manual += str(row["confidence"]).startswith("manual")
    print(f"Files scanned: {len(files)}")
    print(f"Occurrences recorded: {len(records)}")
    print(f"Manual role checks flagged: {manual}")
    print("Kinds:", kinds)
    print("Roles:", roles)
    print("Owners:", owners)
    print(f"CSV: {OUT.name}")


if __name__ == "__main__":
    main()
