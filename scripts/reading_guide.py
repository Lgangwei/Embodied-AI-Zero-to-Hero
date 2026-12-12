"""One curated source for the reading map, GitHub guides and lesson panels."""

from __future__ import annotations

import json
from functools import lru_cache
from html import escape
from pathlib import Path
from urllib.parse import quote, urlsplit

if __package__:
    from .teaching_steps import method
else:
    from teaching_steps import method

ROOT = Path(__file__).resolve().parents[1]
KNOWLEDGE = ROOT / "curriculum/knowledge"
YEAR_NOTE = (
    "年份按所链论文的出版年或 arXiv 首次提交年标注。预印本日期不代表会议录用。迁移练习由课程设计。",
    "Years refer to publication or first arXiv submission. A preprint date does not indicate acceptance. Exercises are course examples.",
)


def validate_text(pair):
    if not (isinstance(pair, list) and len(pair) == 2 and all(
        isinstance(t, str) and t.strip() and "\ufffd" not in t for t in pair
    )):
        raise ValueError(f"Missing bilingual prompt: {pair}")


def validate_paper(paper):
    dest = urlsplit(paper["url"])
    if (dest.scheme != "https" or not dest.hostname or not paper["title"].strip()
            or not 1800 <= paper["year"] <= 2100):
        raise ValueError(f"Invalid paper: {paper}")
    for k in ("focus", "boundary"):
        validate_text(paper[k])


@lru_cache(maxsize=1)
def readings():
    chapters = {}
    for source in sorted((KNOWLEDGE / "readings").glob("*.json")):
        for key, record in json.loads(source.read_text(encoding="utf-8")).items():
            if key in chapters:
                raise ValueError(f"Duplicate chapter: {key}")
            chapters[key] = record
            for paper in record["papers"]:
                validate_paper(paper)
            used = set()
            for atom, (idx, *task) in record["links"].items():
                validate_text(task)
                if type(idx) is not int or not 0 <= idx < len(record["papers"]):
                    raise ValueError(f"Invalid paper selection for {atom}")
                used.add(idx)
            if used != set(range(len(record["papers"]))):
                raise ValueError(f"Unused paper: {key}")
    return chapters


def verify_coverage(graph, atoms):
    chapters = readings()
    if set(chapters) != {node["id"] for node in graph["nodes"]}:
        raise ValueError("Reading map and curriculum disagree on chapter IDs")
    for key, record in chapters.items():
        ids = {a["id"] for a in atoms if a["node_id"] == key}
        if set(record["links"]) != ids:
            raise ValueError(f"Reading assignments missing or stale: {key}")


def primary(p):
    url = quote(p["url"], safe=":/%?=&+#@")
    title = escape(p["title"], quote=False).replace("[", r"\[").replace("]", r"\]")
    return f'[{title} ↗]({url})'


def reference(atom):
    record = readings()[atom["node_id"]]
    index, *task = record["links"][atom["id"]]
    return record["papers"][index], task


def card(atom, *, compact=False):
    p, task = reference(atom)
    if compact:
        return (f'**范式论文 · {p["year"]}**　{primary(p)}\n\n'
                f'{escape(task[0])} [查看导读与适用范围](../{atom["id"]}/index.md#lesson-paper)')
    return "\n\n".join([
        '<a id="lesson-paper"></a>',
        '<section class="field-paper" markdown="block">',
        f'<p class="field-code">PAPER　/　{p["year"]}</p>',
        "## 6 · 课后延伸，原理在论文里怎样用",
        primary(p),
        f'**原文看哪里**　{escape(p["focus"][0])}',
        method(p, 0),
        f'<div class="field-task"><b>迁移练习</b><p>{escape(task[0])}</p></div>',
        f'**结论边界**　{escape(p["boundary"][0])}',
        '<details class="paper-english" markdown="block">\n<summary>English reading guide</summary>',
        f'**Read**　{escape(p["focus"][1])}',
        method(p, 1),
        f'**Try**　{escape(task[1])}',
        f'**Scope**　{escape(p["boundary"][1])}',
        "</details>",
        f'[比较本章论文](../../../paper-guide.md#papers-{atom["node_id"]})',
        "</section>",
    ])


def chapter_list(node):
    return "\n".join(
        f'- {primary(p)} · {p["year"]}　{escape(p["focus"][0])}'
        for p in readings()[node["id"]]["papers"]
    )


@lru_cache(maxsize=1)
def applied():
    records = json.loads((KNOWLEDGE / "practice-readings.json").read_text(encoding="utf-8"))
    for path, paper in records.items():
        if not (ROOT / "docs" / path.partition("#")[0]).is_file():
            raise ValueError(f"Missing practical lesson: {path}")
        validate_paper(paper)
        validate_text(paper["task"])
    return records


def practice_key(path):
    aliases = {
        "34-vla-chunk-handoff-en.md": "34-vla-chunk-handoff.md",
        "specializations/vla-zero-to-one.md": "specializations/vla-zero-to-one-cn.md",
        "specializations/wam-zero-to-one.md": "specializations/wam-zero-to-one-cn.md",
    }
    document, sep, anchor = path.partition("#")
    aliases.update({"learning-lab.md": "learning-lab-cn.md", "learning-paths/README.md": "learning-paths/README_CN.md"})
    return aliases.get(document, document) + sep + anchor


def short_key(path):
    document, _, anchor = practice_key(path).partition("#")
    return "lab-" + (anchor or Path(document).stem)


def localize(p, lang):
    return dict(title=p["title"], url=p["url"], year=p["year"],
                focus=p["focus"][lang], boundary=p["boundary"][lang])


def map_data(branches, zh, atoms=None):
    """Enrich only the matching nodes. No client requests for individual lesson pages."""
    lang, chapters = int(not zh), readings()
    catalog = {}

    def walk(node):
        path = node.get("path", "")
        if path.startswith("knowledge-atlas/") and path.endswith("/index.md") and path.count("/") == 2:
            key = path.split("/")[1]
            chapter = chapters[key]
            node["reading"] = key
            entry = catalog[key] = dict(
                name=node["title"], papers=[localize(p, lang) for p in chapter["papers"]], topics=[]
            )
            if atoms and zh:
                entry["introductions"] = {key: atoms[key]["intuition"] for key in chapter["links"]}
            for child in node["children"]:
                atom = child["path"].split("/")[2]
                index, *task = chapter["links"][atom]
                child["reading"] = atom
                entry["topics"].append([atom, child["title"], index, task[lang]])
            return
        if practice_key(path) in applied():
            key = short_key(path)
            p = applied()[practice_key(path)]
            node["reading"] = key
            catalog[key] = dict(name=node["title"], papers=[localize(p, lang)],
                                topics=[[key, node["title"], 0, p["task"][lang]]])
        for child in node.get("children", []):
            walk(child)

    for b in branches:
        walk(b)
    content = json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
    return f'<div id="map-readings" hidden data-search-exclude data-catalog="{escape(content, quote=True)}"></div>'


def paper_count():
    titles = {p["title"].casefold() for ch in readings().values() for p in ch["papers"]}
    return len(titles.union(p["title"].casefold() for p in applied().values()))


def guide(branches, zh):
    """Readable on GitHub and as a filtered course reader on the hosted site."""
    lang = int(not zh)
    def t(cn, en):
        return cn if zh else en

    chapters = readings()
    count = paper_count()
    total = sum(len(c["links"]) for c in chapters.values())
    rows = [
        "---\nhide:\n  - navigation\n  - toc\n---",
        "<!-- Generated by scripts/build_learning_home.py from curriculum/knowledge/readings and practice-readings.json. -->",
        "# " + t("范式论文导读", "Papers by concept"),
        t("[← 知识地图](index_cn.md)　[English](paper-guide-en.md)",
          "[← Learning map](index.md)　[简体中文](paper-guide.md)"),
        t(f"覆盖 {len(chapters)} 章、{total} 个知识点与 {len(applied())} 个实战专题。按题名去重共 {count} 篇。先选问题，再看原文如何设计方法、检验结果。",
          f"{count} papers by distinct title across {len(chapters)} chapters, {total} concepts and {len(applied())} practical topics. Start with a question and follow the method and its evidence."),
        YEAR_NOTE[lang],
        t("[检索更多论文 ↗](https://github.com/Lgangwei/Embodied-AI-Paper-Analysis/blob/main/README.zh-CN.md)",
          "[Explore the paper library ↗](https://github.com/Lgangwei/Embodied-AI-Paper-Analysis)"),
        f'<div class="paper-search" hidden data-locale="{t("zh","en")}">'
        f'<input type="search" aria-label="{t("筛选论文","Filter papers")}" placeholder="{t("搜知识点或论文，如 SPIDER、接触、OpenVLA","Find a concept or paper, e.g. SPIDER or OpenVLA")}">'
        f'<button type="button">{t("清空","Clear")}</button><span role="status"></span></div>',
    ]
    groups = [b for b in branches if b["id"].startswith("stage-") or b["id"] == "practice"]
    rows.append("　".join(f'[{b["title"]}](#papers-{b["id"]})' for b in groups))

    def write_paper(p, exercises):
        rows.extend([
            '<div class="paper-entry" markdown="block">',
            f'**{p["year"]}** · {primary(p)}',
            escape(p["focus"][lang]),
            method(p, lang),
            f'**{t("结论边界","Scope")}**　{escape(p["boundary"][lang])}',
            '<details class="paper-prompts" markdown="block">\n<summary>'
            + t(f"按知识点练习 · {len(exercises)}", f"Concept exercises · {len(exercises)}") + "</summary>",
            *exercises, "</details>", "</div>",
        ])

    def write_applied(node):
        path = node.get("path", "")
        if practice_key(path) in applied():
            p = applied()[practice_key(path)]
            rows.extend(['<div class="paper-chapter" markdown="block">',
                         f'<a id="papers-{short_key(path)}"></a>', f'### {node["title"]}'])
            write_paper(p, [f'[{node["title"]}]({path})　{escape(p["task"][lang])}'])
            rows.append("</div>")
        for child in node.get("children", []):
            write_applied(child)

    for branch in groups:
        rows.extend(['<section class="paper-group" markdown="block">',
                     f'<a id="papers-{branch["id"]}"></a>', f'## {branch["title"]}'])
        if branch["id"] == "practice":
            write_applied(branch)
        else:
            for node in branch["children"]:
                key = node["path"].split("/")[1]
                chapter = chapters[key]
                rows.extend(['<div class="paper-chapter" markdown="block">',
                             f'<a id="papers-{key}"></a>', f'### [{node["title"]}]({node["path"]})'])
                for i, p in enumerate(chapter["papers"]):
                    exercises = []
                    for child in node["children"]:
                        index, *task = chapter["links"][child["path"].split("/")[2]]
                        if index == i:
                            exercises.append(f'[{child["title"]}]({child["path"]}#lesson-paper)　{escape(task[lang])}')
                    write_paper(p, exercises)
                rows.append("</div>")
        rows.append("</section>")
    return "\n\n".join(rows) + "\n"
