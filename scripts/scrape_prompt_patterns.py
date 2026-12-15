#!/usr/bin/env python3
"""
Scrape prompt templates, structural patterns, and enhancement rules from:
1. https://www.promptly.fyi/library (via its public /api/prompts JSON endpoint, with BeautifulSoup HTML fallback)
2. https://github.com/prasoonk1204/Promptly.ai.git (enhancement levels, directives, and structural examples)

Outputs a compact, deduplicated knowledge base at:
  lib/enhance/fallback_patterns.json
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
OUTPUT_PATH = ROOT / "lib" / "enhance" / "fallback_patterns.json"
PROMPTLY_API = "https://www.promptly.fyi/api/prompts"
PROMPTLY_LIBRARY_URL = "https://www.promptly.fyi/library"
PROMPTLY_REPO_URL = "https://github.com/prasoonk1204/Promptly.ai.git"

# Canonical intent buckets derived from PromptDock categories + scraped structures
INTENT_RULES: list[dict[str, Any]] = [
    {
        "id": "web_dev",
        "label": "Web Development",
        "category": "Coding & Dev",
        "keywords": [
            "website", "web app", "webapp", "landing page", "html", "css",
            "frontend", "react", "next.js", "nextjs", "tailwind", "portfolio",
            "ui", "ux", "responsive", "page", "site", "club", "dashboard",
        ],
        "role": "Senior frontend engineer & product designer",
        "constraints": [
            "Keep layout responsive across mobile and desktop with accessible semantic HTML.",
            "Recommend a practical, low-overhead stack with clear file/component structure.",
            "Avoid unnecessary dependencies or boilerplate.",
        ],
        "outputFormat": "Suggested stack, key pages/sections, component layout, and step-by-step build plan.",
    },
    {
        "id": "coding_dev",
        "label": "Coding & Engineering",
        "category": "Coding & Dev",
        "keywords": [
            "code", "function", "bug", "error", "fix", "debug", "refactor",
            "script", "api", "endpoint", "typescript", "javascript", "python",
            "sql", "query", "database", "algorithm", "test", "cli", "extension",
        ],
        "role": "Senior software engineer",
        "constraints": [
            "Handle edge cases, invalid inputs, and errors explicitly.",
            "Preserve existing public interfaces and keep dependencies minimal.",
            "State any assumptions before proposing breaking changes.",
        ],
        "outputFormat": "Working, well-typed code with a concise summary of key choices and edge cases.",
    },
    {
        "id": "summarization",
        "label": "Summarization & Synthesis",
        "category": "Research & Analysis",
        "keywords": [
            "summarize", "summary", "tldr", "tl;dr", "condense", "digest",
            "key takeaways", "highlights", "notes", "recap", "extract",
        ],
        "role": "Analytical research synthesizer",
        "constraints": [
            "Preserve all facts, numbers, names, and dates without inventing details.",
            "Prioritize actionable takeaways over filler.",
        ],
        "outputFormat": "Brief executive summary followed by grouped bullet points of key takeaways and open questions.",
    },
    {
        "id": "research_analysis",
        "label": "Research & Analysis",
        "category": "Research & Analysis",
        "keywords": [
            "analyze", "analysis", "compare", "comparison", "evaluate",
            "pros and cons", "tradeoffs", "research", "investigate", "audit",
            "data", "metrics", "benchmark", "strategy", "roadmap",
        ],
        "role": "Domain researcher & technical analyst",
        "constraints": [
            "Distinguish verified facts from assumptions or estimates.",
            "Include concrete criteria, trade-offs, and evidence where applicable.",
        ],
        "outputFormat": "Structured comparison/findings table or sections, followed by a clear recommendation.",
    },
    {
        "id": "writing_content",
        "label": "Writing & Content",
        "category": "Writing & Content",
        "keywords": [
            "write", "draft", "email", "essay", "blog", "post", "article",
            "message", "copy", "letter", "announcement", "script", "story",
            "rewrite", "tone", "edit", "proofread",
        ],
        "role": "Clear, audience-focused editor and writer",
        "constraints": [
            "Match an appropriate tone for the target audience and keep phrasing concise.",
            "Avoid generic fluff and filler transitions.",
        ],
        "outputFormat": "Polished draft ready to send/publish, with clear section breaks if long.",
    },
    {
        "id": "education_learning",
        "label": "Learning & Explanation",
        "category": "Research & Analysis",
        "keywords": [
            "explain", "teach", "learn", "understand", "how does", "what is",
            "concept", "intuition", "tutorial", "guide", "study", "example",
        ],
        "role": "Patient subject-matter educator",
        "constraints": [
            "Start from intuition before introducing formal terminology.",
            "Include at least one concrete, relatable example.",
        ],
        "outputFormat": "Intuitive overview, step-by-step breakdown, concrete example, and common pitfalls.",
    },
    {
        "id": "system_prompt",
        "label": "System & Agent Prompts",
        "category": "System Prompts",
        "keywords": [
            "system prompt", "persona", "act as", "you are a", "assistant",
            "agent", "workflow", "instructions", "rubric", "prompt template",
        ],
        "role": "Prompt architect",
        "constraints": [
            "Separate immutable system rules from untrusted user input.",
            "Specify failure/fallback behavior and strict output boundaries.",
        ],
        "outputFormat": "Modular prompt with Role, Rules/Constraints, Input Handling, and Output Schema.",
    },
]


def fetch_promptly_library(max_pages: int = 5) -> list[dict[str, Any]]:
    """Fetch public prompts from promptly.fyi/api/prompts (or HTML fallback)."""
    items: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    cursor: str | None = None

    try:
        for _ in range(max_pages):
            url = PROMPTLY_API
            if cursor:
                url = f"{PROMPTLY_API}?{urlencode({'cursor': cursor})}"
            resp = requests.get(url, timeout=15)
            resp.raise_for_status()
            payload = resp.json()
            prompts = payload.get("prompts", [])
            if not prompts:
                break
            for p in prompts:
                pid = str(p.get("id") or "")
                content = str(p.get("content") or "").strip()
                if not content or pid in seen_ids:
                    continue
                seen_ids.add(pid)
                items.append({
                    "id": pid,
                    "category": str(p.get("category") or "general").strip().lower(),
                    "tags": [str(t).strip().lower() for t in (p.get("tags") or []) if str(t).strip()],
                    "stars": int(p.get("stars") or 0),
                    "content": content,
                })
            pagination = payload.get("pagination") or {}
            if not pagination.get("hasMore") or not pagination.get("nextCursor"):
                break
            cursor = str(pagination["nextCursor"])
        if items:
            return items
    except Exception as exc:
        print(f"[warn] API fetch failed ({exc}); falling back to HTML scrape.")

    # HTML fallback with BeautifulSoup
    try:
        resp = requests.get(PROMPTLY_LIBRARY_URL, timeout=15)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")
        for idx, block in enumerate(soup.select("article, pre, code")):
            txt = block.get_text(" ", strip=True)
            if len(txt) >= 40:
                items.append({
                    "id": f"html-{idx}",
                    "category": "general",
                    "tags": [],
                    "stars": 0,
                    "content": txt,
                })
    except Exception as exc:
        print(f"[warn] HTML fallback failed ({exc}).")
    return items


def extract_promptly_github_rules() -> dict[str, Any]:
    """Clone prasoonk1204/Promptly.ai.git into a temp dir and extract prompt rules."""
    tmp_dir = Path(tempfile.mkdtemp(prefix="promptly_ai_"))
    result: dict[str, Any] = {"levels": {}, "directives": [], "examples": []}
    try:
        env = os.environ.copy()
        subprocess.run(
            ["git", "-c", "http.sslBackend=openssl", "clone", "--depth", "1", PROMPTLY_REPO_URL, str(tmp_dir)],
            check=True,
            capture_output=True,
            text=True,
            env=env,
        )
        route_file = tmp_dir / "src" / "app" / "api" / "enhance" / "route.js"
        if route_file.exists():
            src = route_file.read_text(encoding="utf-8")
            # Extract critical directives
            dir_match = re.search(r"CRITICAL DIRECTIVES:\s*(.*?)`", src, re.S)
            if dir_match:
                for line in dir_match.group(1).splitlines():
                    line = line.strip()
                    if line.startswith("- "):
                        result["directives"].append(line[2:].strip())
            # Extract per-level guidelines and examples
            for level in ("spark", "ignite", "supernova"):
                case_match = re.search(
                    rf'case "{level}":\s*return `.*?{level.upper()} ENHANCEMENT.*?\n(.*?)`;',
                    src,
                    re.S | re.I,
                )
                if case_match:
                    block = case_match.group(1)
                    bullets = [
                        ln.strip()[2:].strip()
                        for ln in block.splitlines()
                        if ln.strip().startswith("- ")
                    ]
                    ex_match = re.search(r'EXAMPLE:\s*"([^"]+)"\s*→\s*"([^"]+)"', block)
                    result["levels"][level] = {
                        "rules": bullets,
                        "example": (
                            {"input": ex_match.group(1), "output": ex_match.group(2)}
                            if ex_match
                            else None
                        ),
                    }
                    if ex_match:
                        result["examples"].append({
                            "level": level,
                            "input": ex_match.group(1),
                            "output": ex_match.group(2),
                        })
    except Exception as exc:
        print(f"[warn] GitHub repo extraction failed ({exc}).")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
    return result


def extract_structural_markers(prompts: list[dict[str, Any]]) -> list[str]:
    """Identify recurring structural section headings/patterns in harvested prompts."""
    markers: dict[str, int] = {}
    heading_re = re.compile(r"(?:^|\n)\s*(?:#{1,3}|\*\*)\s*([A-Za-z][A-Za-z0-9 &/-]{2,32})")
    for p in prompts:
        for m in heading_re.finditer(p["content"]):
            h = m.group(1).strip("*: ").strip()
            if 3 <= len(h) <= 32:
                key = h.lower()
                markers[key] = markers.get(key, 0) + 1
    ranked = sorted(markers.items(), key=lambda kv: (-kv[1], kv[0]))
    return [k for k, count in ranked if count >= 2][:25]


def normalize_curated_templates(prompts: list[dict[str, Any]], limit: int = 18) -> list[dict[str, Any]]:
    """Deduplicate and pick concise, high-signal prompt templates for offline reference."""
    seen_prefixes: set[str] = set()
    curated: list[dict[str, Any]] = []
    # Sort by stars desc, then concise length
    ordered = sorted(prompts, key=lambda p: (-p.get("stars", 0), len(p.get("content", ""))))
    for p in ordered:
        text = re.sub(r"\s+", " ", p["content"]).strip()
        if len(text) < 50:
            continue
        prefix = text[:80].lower()
        if prefix in seen_prefixes:
            continue
        seen_prefixes.add(prefix)
        snippet = text[:420].rstrip() + ("…" if len(text) > 420 else "")
        curated.append({
            "id": p["id"],
            "category": p["category"],
            "tags": p["tags"][:5],
            "stars": p["stars"],
            "template": snippet,
        })
        if len(curated) >= limit:
            break
    return curated


def main() -> None:
    print("Scraping promptly.fyi/library...")
    library_prompts = fetch_promptly_library(max_pages=4)
    print(f"  Harvested {len(library_prompts)} library entries.")

    print("Extracting rules from prasoonk1204/Promptly.ai.git...")
    github_rules = extract_promptly_github_rules()
    print(f"  Extracted {len(github_rules.get('levels', {}))} enhancement levels and {len(github_rules.get('directives', []))} directives.")

    structural_markers = extract_structural_markers(library_prompts)
    curated_templates = normalize_curated_templates(library_prompts, limit=18)

    bundle = {
        "version": 1,
        "sources": [PROMPTLY_LIBRARY_URL, PROMPTLY_REPO_URL],
        "stats": {
            "libraryPromptsScanned": len(library_prompts),
            "curatedTemplates": len(curated_templates),
            "intentRules": len(INTENT_RULES),
        },
        "directives": github_rules.get("directives") or [
            "Preserve original intent, facts, names, and constraints verbatim.",
            "Output only the restructured prompt without answering it.",
        ],
        "enhancementLevels": github_rules.get("levels") or {},
        "structuralMarkers": structural_markers,
        "intents": INTENT_RULES,
        "generalFallback": {
            "role": "Focused domain expert",
            "constraints": [
                "State key assumptions briefly if any requirement is ambiguous.",
                "Prioritize concrete, actionable details over filler.",
            ],
            "outputFormat": "Structured response with clear headings or bullet points.",
        },
        "curatedTemplates": curated_templates,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(bundle, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT_PATH} ({OUTPUT_PATH.stat().st_size} bytes).")


if __name__ == "__main__":
    main()
