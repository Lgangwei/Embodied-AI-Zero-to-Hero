"""Source-level learning-layout checks; no claim of browser or usability acceptance."""

import json
import re
from pathlib import Path

import numpy as np
import yaml

from scripts import build_learning_home
from scripts.build_knowledge_atlas import LESSON_PARTS, load_atoms

ROOT = Path(__file__).resolve().parents[1]


def test_generated_trees_cover_all_course_chapters_and_lessons():
    graph = json.loads((ROOT / "curriculum/knowledge/manifest.json").read_text(encoding="utf-8"))
    _, atoms, _ = load_atoms()
    chapter_paths = [f"knowledge-atlas/{node['id']}/index.md" for node in graph["nodes"]]
    lesson_paths = [f"knowledge-atlas/{atom['node_id']}/{atom['id']}/index.md" for atom in atoms]
    lesson_sections = [f"{path}#{section}" for path in lesson_paths for section in LESSON_PARTS]
    atlas = (ROOT / "docs/knowledge-atlas/index.md").read_text(encoding="utf-8")
    assert all(f"]({node['id']}/index.md)" in atlas for node in graph["nodes"])

    for zh, home_name, readme_name in (
        (True, "index_cn.md", "README_CN.md"),
        (False, "index.md", "README.md"),
    ):
        source = (ROOT / "docs" / home_name).read_text(encoding="utf-8")
        readme = (ROOT / readme_name).read_text(encoding="utf-8")
        github_tree = build_learning_home.readme_tree(graph, zh)
        github_guides = build_learning_home.github_guides(graph, zh)
        assert len(github_guides) == 9
        assert source == build_learning_home.home(graph, zh)
        assert github_tree in readme
        assert readme.count(build_learning_home.README_START) == 1
        assert build_learning_home.pages_url(zh) in github_tree
        for path, guide in github_guides.items():
            assert (ROOT / path).read_text(encoding="utf-8") == guide
            ids = re.findall(r'<a id="(section-[^"]+)"></a>', guide)
            assert len(ids) == len(set(ids))
            for section_id in ids:
                assert f"]({path.as_posix()}#{section_id})" in github_tree
        assert 'class="study-resume" hidden' in source
        for stage in graph["stages"]:
            assert f'id="stage-{stage["id"]}"' in source
        site_tree = source.split('class="project-tree"', maxsplit=1)[1]
        # Stage exercises link back to a small set of lessons outside the actual tree.
        site_tree, end, guide_panel = site_tree.partition("</section>")
        assert end and 'class="stage-guide"' in guide_panel
        assert guide_panel.count('class="stage-card"') == len(graph["stages"])
        for route in build_learning_home.learning_routes(zh):
            assert f'data-stage="{route["id"]}"' in guide_panel
            assert f']({route["lesson_path"]})' in guide_panel
            assert f']({route["practice_path"]})' in guide_panel
            assert route["question"] in github_tree and route["check"] in github_tree
        github_parts = "\n".join(github_guides.values())
        for path in chapter_paths + lesson_paths + lesson_sections:
            assert site_tree.count(f"]({path})") == 1
            assert github_parts.count(f"](../{path})") == 1
        for path in ("knowledge-atlas/index.md", "VALIDATION.md"):
            assert site_tree.count(f"]({path})") == 1


def test_navigation_is_six_stable_learning_areas():
    config = yaml.safe_load((ROOT / "mkdocs.yml").read_text(encoding="utf-8"))
    assert len(config["nav"]) == 6
    assert [next(iter(group)) for group in config["nav"]] == [
        "学习中心",
        "基础与图解",
        "交互实验",
        "工程实践",
        "专项与科研",
        "评估与资料",
    ]
    assert config["theme"]["custom_dir"] == "docs/overrides"
    assert config["site_url"] == build_learning_home.PAGES_URL
    assert "stylesheets/project-tree.css" in config["extra_css"]
    assert config["extra_css"][-1] == "stylesheets/learning-shell.css"
    assert config["extra_javascript"][-1] == "javascripts/learning-shell.js"


def test_reading_controls_are_progressive_and_do_not_submit_progress():
    template = (ROOT / "docs/overrides/main.html").read_text(encoding="utf-8")
    js = (ROOT / "docs/javascripts/learning-shell.js").read_text(encoding="utf-8")
    css = (ROOT / "docs/stylesheets/learning-shell.css").read_text(encoding="utf-8")
    assert 'class="study-toolbar" hidden' in template
    assert 'aria-pressed="false"' in template and 'role="status"' in template
    assert "localStorage" in js and "document$.subscribe(init)" in js
    for forbidden in ("fetch(", "XMLHttpRequest", "sendBeacon", "eval(", "new Function("):
        assert forbidden not in js
    assert "prefers-reduced-motion" in css and "@media print" in css
    assert "study-focus" in css and "study-font" in css
    assert ".md-typeset :is(details, .atlas-answer, .atlas-data) { font-size: inherit; }" in css
    assert "[dir] .md-main .md-main__inner .md-content > .md-content__inner" in css
    assert 'querySelector(".study-domain-nav")' in js


def test_numpy_views_example_does_not_teach_python_list_slicing_as_shared_storage():
    atoms = json.loads((ROOT / "curriculum/knowledge/atlas/foundations.json").read_text(encoding="utf-8"))[
        "atoms"
    ]
    atom = next(a for a in atoms if a["id"] == "numpy-copy-aliasing")
    assert "a=np.array([1,2,3])" in atom["worked_example"][0]
    a = np.array([1, 2, 3])
    v, c = a[:2], a[:2].copy()
    v[0] = 9
    c[1] = 8
    assert a.tolist() == [9, 2, 3] and c.tolist() == [1, 8]
    original = [1, 2, 3]
    sliced = original[:2]
    sliced[0] = 9
    assert original == [1, 2, 3]


def test_built_reading_contract_rejects_empty_or_incomplete_sites(tmp_path):
    from scripts.check_site_learning_shell import audit_site

    errors, count = audit_site(tmp_path)
    assert count == 2
    assert any("missing learning page" in error for error in errors)
    assert any("search index missing" in error for error in errors)


def test_learning_html_parser_limits_links_to_content():
    from scripts.check_site_learning_shell import ReadingHTML

    parsed = ReadingHTML()
    parsed.feed(
        '<nav><a href="outside">Sidebar</a></nav><article class="md-typeset">'
        '<div class="study-toolbar" hidden></div><h1 id="lesson">Title</h1>'
        '<a href="next/">Next</a></article><script src="learning-shell.js"></script>'
    )
    assert parsed.links == ["next/"]
    assert "hidden" in parsed.classes["study-toolbar"][0]
    assert "lesson" in parsed.ids
    assert parsed.scripts == ["learning-shell.js"]


def test_labs_keep_deep_links_and_worked_examples_without_javascript():
    for name in ("learning-lab.md", "learning-lab-cn.md"):
        text = (ROOT / "docs" / name).read_text(encoding="utf-8")
        for name in ("frames", "kinematics", "control", "timing", "evaluation"):
            assert f'id="{name}"' in text
            assert f'href="#{name}-guide"' in text
