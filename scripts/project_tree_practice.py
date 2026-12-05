"""Read stable section links from the documents that teach each applied topic.

A section opts in with a `learn-*` anchor before its heading. Hand-translated
labels on the anchor keep the map bilingual when the source lesson is Chinese.
Lab and research-route fragments include only the sections in that experiment or
route, identified by its existing anchor followed by a hyphen.
"""

from __future__ import annotations

import re
from html import unescape
from pathlib import Path


DOCS = Path(__file__).resolve().parents[1] / "docs"
SECTION = re.compile(
    r'^(?P<inline>- |\| )?<a id="(learn-[a-z0-9-]+)"([^>]*)></a>'
    r'(?:\n\n?(?:(#{2,4}) ([^\n]+))?)?',
    re.MULTILINE,
)
SHARED_DOCUMENTS = {
    "learning-lab.md",
    "learning-lab-cn.md",
    "learning-paths/README.md",
    "learning-paths/README_CN.md",
}


def _section_nodes(path: str, *, zh: bool) -> list[dict]:
    document, _, fragment = path.partition("#")
    if document in SHARED_DOCUMENTS and not fragment:
        return []

    source = (DOCS / document).read_text(encoding="utf-8")
    prefix = f"learn-{fragment.removesuffix('-guide')}-" if fragment else "learn-"
    label_name = "data-tree-zh" if zh else "data-tree-en"
    nodes: list[dict] = []
    parents: list[tuple[int, dict]] = []
    if document in {"learning-lab.md", "learning-lab-cn.md"} and fragment:
        nodes.append({
            "title": "运行交互实验" if zh else "Open interactive experiment",
            "path": f"{document}#{fragment.removesuffix('-guide')}",
        })
    for match in SECTION.finditer(source):
        inline, anchor, metadata, marks, heading = match.groups()
        if not anchor.startswith(prefix):
            continue
        override = re.search(rf' {label_name}="([^"]+)"', metadata)
        label = override[1] if override else heading
        if not label:
            raise ValueError(f"Missing learning map label: {document}#{anchor}")
        title = re.sub(r"^(?:\d+(?:\.\d+)*[.·]?\s+|[①-⑩]\s*)", "", unescape(label))
        level = len(marks) if marks else 3 if inline == "| " else 2
        node = {"title": title, "path": f"{document}#{anchor}"}
        while parents and parents[-1][0] >= level:
            parents.pop()
        if parents:
            parents[-1][1].setdefault("children", []).append(node)
        else:
            nodes.append(node)
        parents.append((level, node))
    if document == "33-il-action-generation.md":
        return _action_generation(nodes, zh=zh)
    return nodes


_ACTION_GROUPS = (
    ("setup", "概念与算例", "Setup and worked example"),
    ("act", "ACT", "ACT"),
    ("dp", "Diffusion Policy", "Diffusion Policy"),
    ("fm", "Flow Matching", "Flow Matching"),
    ("compare", "方法对照与部署", "Method comparison and execution"),
    ("practice", "演示与自测", "Interactive practice and self-check"),
)


def _action_generation(nodes: list[dict], *, zh: bool) -> list[dict]:
    return [
        {
            "title": chinese if zh else english,
            "children": [
                node for node in nodes if f"#learn-action-{group}-" in node["path"]
            ],
        }
        for group, chinese, english in _ACTION_GROUPS
    ]


def expand_sections(node: dict, *, zh: bool) -> dict:
    """Add the teaching sections marked in each linked practice or reference document."""
    children = [expand_sections(child, zh=zh) for child in node.get("children", [])]
    sections = _section_nodes(node["path"], zh=zh) if node.get("path") else []
    if children and sections:
        children.append({
            "title": "分节阅读" if zh else "Section-by-section reading",
            "children": sections,
        })
    else:
        children.extend(sections)
    return {**node, "children": children} if children else node
