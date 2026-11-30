#!/usr/bin/env python3
"""
Static site builder for the Legal Aspects of Business study material.

Usage:
    pip install markdown pymdown-extensions
    python3 build.py

Reads every Markdown file in src/ (sorted by filename), converts it to HTML
using templates/page.html, and writes the result to the repository root so
GitHub Pages can serve it directly from the main branch.
"""
import html
import json
import re
from pathlib import Path

import markdown

ROOT = Path(__file__).parent
SRC = ROOT / "src"
TEMPLATE = (ROOT / "templates" / "page.html").read_text(encoding="utf-8")

EXTENSIONS = [
    "tables",
    "attr_list",
    "md_in_html",
    "admonition",
    "def_list",
    "footnotes",
    "sane_lists",
    "toc",
    "pymdownx.details",
    "pymdownx.superfences",
    "pymdownx.tilde",
    "pymdownx.mark",
    "pymdownx.tasklist",
]
EXT_CONFIG = {
    "toc": {"permalink": "#", "toc_depth": "2-3", "permalink_title": "Link to this section"},
}


def parse_front_matter(text):
    meta = {}
    if text.startswith("---"):
        _, fm, body = text.split("---", 2)
        for line in fm.strip().splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
        return meta, body
    return meta, text


def strip_tags(s):
    s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


def build_search_entries(page_html, slug, page_title):
    """Split a rendered page into sections at h2/h3 for the search index."""
    entries = []
    parts = re.split(r'(<h[23][^>]*id="[^"]+"[^>]*>.*?</h[23]>)', page_html, flags=re.S)
    current = {"title": page_title, "anchor": "", "text": ""}
    for part in parts:
        m = re.match(r'<h[23][^>]*id="([^"]+)"[^>]*>(.*?)</h[23]>', part, flags=re.S)
        if m:
            if current["text"].strip():
                entries.append(current)
            heading = strip_tags(m.group(2)).rstrip("#").strip()
            current = {"title": heading, "anchor": m.group(1), "text": ""}
        else:
            current["text"] += " " + strip_tags(part)
    if current["text"].strip():
        entries.append(current)
    out = []
    for e in entries:
        out.append({
            "page": page_title,
            "url": f"{slug}.html" + (f"#{e['anchor']}" if e["anchor"] else ""),
            "title": e["title"],
            "text": e["text"][:1800],
        })
    return out


def main():
    files = sorted(SRC.glob("*.md"))
    pages = []
    for f in files:
        meta, body = parse_front_matter(f.read_text(encoding="utf-8"))
        pages.append({"file": f, "meta": meta, "body": body})

    # Sidebar navigation
    chain = [p for p in pages if p["meta"].get("standalone") != "yes"]

    def mode_tabs(slug, cls):
        tabs = [("notes", "index.html", "📘", "Detailed Notes"), ("easy", "easy.html", "✨", "Simple Notes"),
                ("progress", "progress.html", "📊", "My Progress")]
        cur = "easy" if slug == "easy" else "progress" if slug == "progress" else "notes"
        return f'<nav class="mode-tabs {cls}" aria-label="Study modes">' + "".join(
            f'<a href="{h}" class="{"on" if k == cur else ""}"' + (' aria-current="page"' if k == cur else "") +
            f'><span aria-hidden="true">{i}</span>{t}</a>' for k, h, i, t in tabs) + "</nav>"

    def nav_html(active_slug):
        items = []
        for p in chain:
            m = p["meta"]
            cls = "active" if m["slug"] == active_slug else ""
            label = m.get("nav", m["title"])
            num = m.get("unit", "")
            badge = f'<span class="nav-num">{num}</span>' if num else '<span class="nav-num nav-icon">' + m.get("icon", "•") + "</span>"
            tick = f'<span class="nav-pct" data-pct="{m["slug"]}"></span>' if num else ""
            items.append(f'<li><a class="{cls}" href="{m["slug"]}.html">{badge}<span class="nav-label">{label}</span>{tick}</a></li>')
        return "\n".join(items)

    search_index = []
    manifest = []
    for i, p in enumerate(pages):
        m = p["meta"]
        md = markdown.Markdown(extensions=EXTENSIONS, extension_configs=EXT_CONFIG)
        content = md.convert(p["body"])
        toc = md.toc if getattr(md, "toc_tokens", None) else ""
        prev_link = next_link = ""
        ci = chain.index(p) if p in chain else -1
        if ci > 0:
            pm = chain[ci - 1]["meta"]
            prev_link = f'<a class="pager prev" href="{pm["slug"]}.html"><small>Previous</small><span>← {pm.get("nav", pm["title"])}</span></a>'
        if 0 <= ci < len(chain) - 1:
            nm = chain[ci + 1]["meta"]
            next_link = f'<a class="pager next" href="{nm["slug"]}.html"><small>Next</small><span>{nm.get("nav", nm["title"])} →</span></a>'

        unit = m.get("unit", "")
        kicker = f"Unit {unit}" if unit else m.get("kicker", "Study Material")
        hours = m.get("hours", "")
        meta_line = ""
        if unit:
            meta_line = f'<div class="unit-meta"><span>{kicker}</span>' + (f'<span>{hours} teaching hours</span>' if hours else "") + f'<span class="read-time" data-read-time></span></div>'
        done_btn = ""
        if unit:
            done_btn = f'<div class="done-wrap"><button class="done-btn" data-mark="{m["slug"]}">Mark all sections as studied</button></div>'

        out = TEMPLATE
        replacements = {
            "{{title}}": html.escape(m["title"]),
            "{{description}}": html.escape(m.get("description", "")),
            "{{nav}}": nav_html(m["slug"]),
            "{{content}}": content,
            "{{toc}}": toc,
            "{{prev}}": prev_link,
            "{{next}}": next_link,
            "{{meta_line}}": meta_line,
            "{{done_btn}}": done_btn,
            "{{slug}}": m["slug"],
            "{{h1}}": m.get("h1", m["title"]),
            "{{subtitle}}": m.get("subtitle", ""),
            "{{mode_tabs}}": mode_tabs(m["slug"], "in-header"),
            "{{mode_bar}}": mode_tabs(m["slug"], "modebar"),
            "{{body_class}}": "page-" + m["slug"] + (" standalone" if m.get("standalone") == "yes" else ""),
        }
        for k, v in replacements.items():
            out = out.replace(k, v)
        (ROOT / f'{m["slug"]}.html').write_text(out, encoding="utf-8")
        search_index.extend(build_search_entries(content, m["slug"], m.get("nav", m["title"])))
        if unit:
            secs = [{"id": sid, "title": strip_tags(t).rstrip("#").strip()}
                    for sid, t in re.findall(r'<h2 id="([^"]+)"[^>]*>(.*?)</h2>', content, flags=re.S)]
            manifest.append({"slug": m["slug"], "unit": int(unit), "title": m.get("nav", m["title"]),
                             "hours": hours, "sections": secs,
                             "questions": content.count('<details class="question"')})
        print(f"built {m['slug']}.html  ({len(out)//1024} KB)")

    (ROOT / "assets" / "search-index.js").write_text(
        "window.SEARCH_INDEX = " + json.dumps(search_index, ensure_ascii=False) + ";\n", encoding="utf-8"
    )
    print(f"search index: {len(search_index)} sections")
    (ROOT / "assets" / "manifest.js").write_text(
        "window.LAB_MANIFEST = " + json.dumps(manifest, ensure_ascii=False) + ";\n", encoding="utf-8"
    )
    print(f"manifest: {len(manifest)} units, {sum(len(u['sections']) for u in manifest)} sections")


if __name__ == "__main__":
    main()
