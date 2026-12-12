"""Cross-check authored notes, worked examples and the public lesson paths."""
from html import escape

from scripts import build_knowledge_atlas as atlas, reading_guide, teaching_steps as steps


def test_explanations_align_with_every_step_and_chapter():
    _, atoms, _ = atlas.load_atoms()
    notes = steps.records("example-notes")
    papers = {p["url"] for ch in reading_guide.readings().values() for p in ch["papers"]}
    papers.update(p["url"] for p in reading_guide.applied().values())
    steps.validate(atoms, papers)
    assert len(papers) == reading_guide.paper_count()
    chapter_guides = {
        path: path.read_text(encoding="utf-8")
        for path in (atlas.ROOT / "docs/github-map").glob("stage-*-cn.md")
    }
    combined = "\n".join(chapter_guides.values())
    for a in atoms:
        source = atlas.atom_path(a).read_text(encoding="utf-8")
        assert steps.example(a) in source
        assert steps.example(a, assets="../assets", interactive=False) in combined
        assert source.count('class="step-why"') == len(a["worked_example"])
        assert len(set(notes[a["id"]])) == len(a["worked_example"])
        paper, _ = reading_guide.reference(a)
        for lang in (0, 1):
            assert steps.method(paper, lang) in source
    for lang, name in enumerate(("paper-guide.md", "paper-guide-en.md")):
        guide = (atlas.ROOT / "docs" / name).read_text(encoding="utf-8")
        for path in steps.records("paper-steps").values():
            assert all(escape(pair[lang]) in guide for pair in path)


def test_animation_tracks_cover_the_curriculum_in_both_languages():
    graph, atoms, _ = atlas.load_atoms()
    chapter = {x["id"]: x["domain"] for x in graph["nodes"]}
    animated = {x["id"]: x for x in atoms if x["id"] in steps.SCENE_IDS}
    assert {chapter[x["node_id"]] for x in animated.values()} == {d["id"] for d in graph["domains"]}
    for zh, name in ((True, "step-lab.md"), (False, "step-lab-en.md")):
        guide = (atlas.ROOT / "docs" / name).read_text(encoding="utf-8")
        assert guide == steps.classroom(graph, atoms, zh)
        for key, atom in animated.items():
            assert guide.count(f'data-scene="{key}"') == 1
            assert f'{key}/index.md#lesson-example' in guide
            assert f'{key}.gif' in steps.example(atom)
            gif = atlas.ROOT / "docs/assets/step-scenes" / (key + ".gif")
            assert b"NETSCAPE2.0" in gif.read_bytes()[:1024]
