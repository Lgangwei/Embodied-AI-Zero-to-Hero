"""Regression checks for the course map, its Markdown equivalent, and the geometry lesson."""
import html
import json
import re
from collections import Counter

import pytest

from examples import point_cloud_mesh as cube
from scripts import build_knowledge_atlas as atlas, reading_guide as reader


def read(path):
    return (reader.ROOT / "docs" / path).read_text(encoding="utf-8")


def test_every_lesson_has_an_example_figure_and_a_paper():
    graph, atoms, _ = atlas.load_atoms()
    reader.verify_coverage(graph, atoms)
    for atom in atoms:
        page = atlas.atom_path(atom).read_text(encoding="utf-8")
        paper, task = reader.reference(atom)
        assert 'id="lesson-paper"' in page
        assert reader.primary(paper) in page
        assert all(html.escape(s) in page for s in task)
        assert all(step in page for step in atom["worked_example"])
        player = re.findall(r'class="figure-player" data-visual="([^"]+)"', page)
        assert len(player) == 1
        assert json.loads(html.unescape(player[0])) == atom["visual"]


@pytest.mark.parametrize("zh", [False, True])
def test_maps_and_guide_match_authored_sources(zh):
    lang = int(not zh)
    start = read("index_cn.md" if zh else "index.md")
    paper_guide = read("paper-guide.md" if zh else "paper-guide-en.md")
    catalog = json.loads(html.unescape(re.search('data-catalog="([^"]+)"', start)[1]))
    chapters = reader.readings()
    subjects = set(map(reader.short_key, reader.applied()))
    assert len(subjects) == len(reader.applied())
    assert set(catalog) == subjects | set(chapters)
    _, atoms, _ = atlas.load_atoms()
    expected = set(catalog) | {a["id"] for a in atoms}
    assert Counter(re.findall('data-reading="([^"]+)"', start)) == Counter(expected)
    for key in catalog:
        assert paper_guide.count(f'id="papers-{key}"') == 1
        for paper in catalog[key]["papers"]:
            assert paper["focus"] and paper["boundary"]
            assert reader.primary(paper) in paper_guide
    for atom in atoms:
        parent = catalog[atom["node_id"]]
        (_, _, idx, task), = [row for row in parent["topics"] if row[0] == atom["id"]]
        paper, exercise = reader.reference(atom)
        assert task == exercise[lang]
        assert parent["papers"][idx] == reader.localize(paper, lang)
        assert html.escape(task) in paper_guide
    guides = "\n".join(read(f"github-map/stage-{i}{'-cn' if zh else ''}.md") for i in range(6))
    for atom in atoms:
        assert f'](../assets/knowledge-atlas/{atom["id"]}.svg)' in guides
        if zh:
            assert all(step in guides for step in atom["worked_example"])


def test_cube_is_closed_and_consistently_oriented():
    assert cube.unproject(270, 190, .5) == cube.VERTICES[0]
    with pytest.raises(ValueError):
        cube.unproject(320, 240, 0)
    assert len(cube.VERTICES) == 8 and len(cube.FACES) == 12
    directed = Counter((i, j) for face in cube.FACES for i, j in zip(face, face[1:] + face[:1]))
    assert len(directed) == 36
    assert all(directed[j, i] == n == 1 for (i, j), n in directed.items())
    for n in (2, 3, 5, 21):
        assert len(set(cube.samples(n))) == n ** 2
        assert len(set(cube.samples(n, True))) == n ** 3 - (n - 2) ** 3


def test_cube_example_exports_samples_and_face_indices(tmp_path):
    dest = tmp_path / "cube"
    cube.export(dest, list(cube.samples(5)), list(cube.samples(5, True)), cube.FACES[1:])
    assert "element vertex 25\n" in (dest / "near.ply").read_text()
    assert "element vertex 98\n" in (dest / "surface.ply").read_text()
    obj = (dest / "cube.obj").read_text().splitlines()
    assert sum(line.startswith("v ") for line in obj) == 8
    assert sum(line.startswith("f ") for line in obj) == 11
    assert obj[8] == "f 1 4 3"  # OBJ numbering begins at one.
