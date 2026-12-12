"""Validate the portable inline diagrams used by both route selectors."""

from xml.etree import ElementTree as ET

import pytest

from scripts.route_figures import route_figure


def test_stage_diagrams_are_localized_and_standalone():
    labels = set()
    for index in range(6):
        for zh in (True, False):
            svg = route_figure(index, zh)
            root = ET.fromstring(svg)
            assert root.get("role") == "img"
            assert root.get("viewBox") == "0 0 320 96"
            assert root.get("aria-label")
            labels.add(root.get("aria-label"))
            assert not any("id" in node.attrib or "href" in node.attrib for node in root.iter())
            assert all(int(el.get("font-size")) >= 13 for el in root.findall("{*}text"))
    assert len(labels) == 12


def test_interval_ranges_track_success_counts():
    svg = ET.fromstring(route_figure(5, False))
    intervals = [p.get("d") for p in svg.findall("{*}path") if p.get("stroke-width") == "3"]
    assert intervals == ["M115.6 23H274.2", "M192.9 50H247.3"]


def test_unknown_stage_does_not_silently_reuse_a_diagram():
    with pytest.raises(ValueError):
        route_figure(-1, False)
