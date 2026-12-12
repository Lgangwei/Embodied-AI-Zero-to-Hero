"""Check that both route selectors lead to real lessons and runnable examples."""

import json
import re
from pathlib import Path

from scripts.learning_routes import learning_routes

ROOT = Path(__file__).resolve().parents[1]


def test_routes_cover_every_stage_with_a_lesson_from_that_stage():
    graph = json.loads((ROOT / "curriculum/knowledge/manifest.json").read_text(encoding="utf-8"))
    chapters = {node["id"]: node["stage"] for node in graph["nodes"]}
    fields = {
        "id", "title", "question", "prerequisite", "goal", "lesson_title", "lesson_path",
        "practice_title", "practice_path", "check",
    }
    for zh in (False, True):
        routes = learning_routes(zh)
        assert len(routes) == len(graph["stages"]) == 6
        for route, stage in zip(routes, graph["stages"], strict=True):
            assert fields == set(route)
            assert all(value.strip() for value in route.values())
            assert route["id"] == f"stage-{stage['id']}"
            title = stage["title_zh" if zh else "title"]
            assert route["title"] == f"L{stage['id']} {title}"
            assert chapters[Path(route["lesson_path"]).parts[1]] == stage["id"]
            lesson = (ROOT / "docs" / route["lesson_path"]).read_text(encoding="utf-8")
            assert 'class="study-lesson"' in lesson


def test_bilingual_practice_links_use_real_fragments_and_localized_labs():
    for zh in (False, True):
        routes = learning_routes(zh)
        for route in routes:
            path, _, anchor = route["practice_path"].partition("#")
            text = (ROOT / "docs" / path).read_text(encoding="utf-8")
            assert anchor and re.search(rf'<[^>]*\bid="{re.escape(anchor)}"', text)
            if path.startswith("learning-lab"):
                assert path == ("learning-lab-cn.md" if zh else "learning-lab.md")
        assert routes[3]["practice_path"].endswith("#learn-action-practice-animation")
        assert routes[4]["practice_path"].endswith("#learn-contact-off-center")


def test_routes_share_concepts_and_localize_instructions():
    for cn, en in zip(learning_routes(True), learning_routes(False), strict=True):
        assert cn["lesson_path"] == en["lesson_path"]
        assert cn["practice_path"].split("#")[1] == en["practice_path"].split("#")[1]
        for field in ("question", "prerequisite", "goal", "check", "lesson_title", "practice_title"):
            assert re.search(r"[一-鿿]", cn[field])
            assert not re.search(r"[一-鿿]", en[field])
