"""Render the learning map as a native, keyboard-accessible disclosure tree."""

from __future__ import annotations

from html import escape
from urllib.parse import quote


def _link(label: str, path: str) -> str:
    # Let MkDocs resolve the Markdown destination and validate its anchor.
    label = escape(label, quote=False)
    for character in "\\`*_[]":
        label = label.replace(character, "\\" + character)
    destination = quote(path, safe="/#:%?&=+@-._~")
    return (
        '<div class="project-tree__link" markdown="block">\n\n'
        f"[{label}]({destination})\n\n"
        "</div>"
    )


def _render_node(node: dict, *, zh: bool) -> str:
    title = node["title"]
    path = node.get("path")
    children = node.get("children") or []
    anchor = f' id="{escape(node["id"])}"' if node.get("id") else ""
    if node.get("reading"):
        anchor += f' id="read-{escape(node["reading"])}" data-reading="{escape(node["reading"])}"'
    if node.get("alias"):
        anchor += f' data-alias="{escape(node["alias"])}"'
    opening = f'<li class="project-tree__node"{anchor} markdown="block">'
    if not children:
        content = (
            _link(title, path)
            if path
            else f'<span class="project-tree__label">{escape(title)}</span>'
        )
        return f"{opening}\n{content}\n</li>"

    disclosure = " open" if node.get("open") else ""
    child_rows = []
    if path:
        overview = "阅读本节" if zh else "Read this section"
        child_rows.append(_render_node({"title": overview, "path": path}, zh=zh))
    child_rows.extend(_render_node(child, zh=zh) for child in children)
    return "\n".join(
        [
            opening,
            f'<details class="project-tree__branch"{disclosure} markdown="block">',
            '<summary class="project-tree__summary">',
            f'<span class="project-tree__title">{escape(title)}</span>',
            '<span class="project-tree__toggle" aria-hidden="true"></span>',
            '</summary>',
            '<ul class="project-tree__children" markdown="block">',
            *child_rows,
            '</ul>',
            '</details>',
            '</li>',
        ]
    )


def render_site_tree(root_title: str, branches: list[dict], *, zh: bool) -> str:
    """Return MkDocs Markdown for a tree whose paths are relative to docs/.

    Each node has a title and can also have a path, children, an anchor ID,
    and an optional open flag for a branch to start expanded.
    A branch with a path exposes the lesson link inside its open descendants.
    """
    if not branches:
        return ""

    instruction = (
        "点击「＋」展开下一级并查看对应论文。手机上可左右滑动。"
        if zh
        else "Select + to explore a branch and its papers. Swipe across on mobile."
    )
    region_label = "可展开的课程地图" if zh else "Expandable curriculum map"
    return "\n".join(
        [
            f'<p class="project-tree__instructions">{instruction}</p>',
            # The search parser matches enclosing tags by name. A section
            # keeps its exclusion active through the nested divs.
            '<section class="project-tree" role="region" tabindex="0" '
            f'aria-label="{region_label}" data-search-exclude="true" markdown="block">',
            '<div class="project-tree__canvas" markdown="block">',
            f'<div class="project-tree__root">{escape(root_title)}</div>',
            '<ul class="project-tree__branches" markdown="block">',
            *(_render_node(branch, zh=zh) for branch in branches),
            '</ul>',
            '</div>',
            '</section>',
        ]
    )
