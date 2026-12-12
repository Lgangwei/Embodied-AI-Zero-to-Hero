"""Small, static illustrations for the worked examples on the learning map."""

from __future__ import annotations

from html import escape
from math import sqrt

BLUE = "#315bcc"
TEAL = "#0c9087"
CORAL = "#dc6851"


def _label(x: int, y: int, text: str, anchor: str = "middle") -> str:
    return (
        f'<text x="{x}" y="{y}" text-anchor="{anchor}" fill="currentColor" '
        f'stroke="none" font-size="14" font-weight="500">{escape(text)}</text>'
    )


def _line(path: str, color: str = BLUE, width: int = 2, *, dotted: bool = False) -> str:
    pattern = ' stroke-dasharray="3 5"' if dotted else ""
    return f'<path d="{path}" stroke="{color}" stroke-width="{width}"{pattern}/>'


def _dot(x: int, y: int, color: str = TEAL) -> str:
    return f'<circle cx="{x}" cy="{y}" r="4.5" fill="{color}"/>'


def _interval(trials: int, y: int, color: str) -> str:
    """Plot the same 95% Wilson interval as the lab, mapping [40%, 100%] to [84, 294]."""
    p, z = 0.8, 1.96
    denominator = 1 + z * z / trials
    center = (p + z * z / (2 * trials)) / denominator
    radius = z * sqrt((p * (1 - p) + z * z / (4 * trials)) / trials) / denominator
    left, right = (round(84 + (v - 0.4) * 350, 1) for v in (center - radius, center + radius))
    return (
        _line(f"M{left} {y}H{right}", color, 3)
        + _line(f"M{left} {y-6}v12M{right} {y-6}v12", color)
        + _dot(224, y, color)
    )


def route_figure(index: int, zh: bool) -> str:
    """Return a self-contained SVG. No document IDs are shared between cards."""

    def t(cn: str, en: str) -> str:
        return cn if zh else en

    if index == 0:
        title = t(
            "三行是时间，两列是关节。沿时间轴取均值，得到 1 和 2 弧度。",
            "Three time rows and two joint columns. The time averages are 1 and 2 radians.",
        )
        marks = [
            _label(28, 19, t("时间", "Time")),
            _line("M28 29V78m-5-6 5 6 5-6", TEAL),
            _line("M68 13H60V83H68M145 13H153V83H145"),
            f'<rect x="72" y="13" width="30" height="70" rx="6" fill="{TEAL}" opacity=".15"/>',
            *(_label(87 + 39 * j, 31 + 22 * i, str(i + j)) for i in range(3) for j in range(2)),
            _label(192, 39, t("均值", "Mean")),
            _line("M169 51H215m-6-5 6 5-6 5"),
            _line("M235 34H229V68H235M301 34H307V68H301", TEAL),
            _label(249, 56, "1"),
            _label(286, 56, "2"),
            _label(268, 87, "rad"),
        ]
    elif index == 1:
        title = t(
            "局部点 (1, 0) m 逆时针旋转 90°，再平移 (0.5, 0.5) m，得到世界坐标 (0.5, 1.5) m。",
            "Rotate (1, 0) m by 90° counterclockwise, then add (0.5, 0.5) m to obtain (0.5, 1.5) m.",
        )
        marks = [
            _line("M21 13V69H94m-5-4 5 4-5 4M17 18l4-5 4 5"),
            _dot(53, 69),
            _label(60, 55, "(1, 0)"),
            _label(53, 89, t("相机", "Camera")),
            _label(147, 32, "+90°"),
            _line("M111 44H183m-6-5 6 5-6 5", TEAL),
            _label(147, 65, "+ (0.5, 0.5)"),
            _line("M211 9V69H300m-5-4 5 4-5 4M207 14l4-5 4 5"),
            _line("M211 69L227 53", TEAL, dotted=True),
            _line("M227 53V21", TEAL, 3),
            _dot(227, 21),
            _label(272, 26, "(0.5, 1.5)"),
            _label(254, 89, t("世界", "World")),
        ]
    elif index == 2:
        title = t(
            "反馈控制实验中，执行器把 16 N 的初始请求力限制为 10 N。",
            "The controller requests 16 N at the start. The actuator caps the force at 10 N.",
        )
        marks = [
            _label(68, 39, t("请求力", "Request"), "end"),
            _label(68, 77, t("实际力", "Applied"), "end"),
            _line("M85 34H245", BLUE, 10),
            _line("M85 72H185", TEAL, 10),
            _line("M185 22V88", CORAL, dotted=True),
            _label(185, 16, t("上限 10 N", "Limit 10 N")),
            _label(280, 39, "16 N"),
            _label(280, 77, "10 N"),
        ]
    elif index == 3:
        title = t(
            "教学演示中，ACT、DP 或流匹配生成 6 步动作块。单独启动执行前，已执行步数为零。",
            "In the demo, ACT, DP or flow matching generates a six-step chunk. Zero steps run before execution starts.",
        )
        marks = [
            _label(33, 23, "ACT"),
            _label(33, 53, "DP"),
            _label(33, 83, "FM"),
            _line("M58 18H67Q74 18 74 25V71Q74 78 67 78H58M58 48H95m-6-5 6 5-6 5"),
            _label(161, 24, t("生成动作块", "Action chunk")),
            *(
                f'<rect x="{104 + 20 * i}" y="35" width="15" height="26" rx="3" '
                f'fill="{BLUE}" fill-opacity=".13" stroke="{BLUE}" stroke-width="1.5"/>'
                for i in range(6)
            ),
            _label(161, 83, t("6 步", "6 steps")),
            _line("M233 13V84", TEAL, dotted=True),
            _label(275, 24, t("已执行", "Executed")),
            _line("M269 40V56M281 40V56", TEAL, 5),
            _label(275, 83, t("0 步", "0 steps")),
        ]
    elif index == 4:
        title = t(
            "质心右移 20 mm，左指需承担 25% 的重量，右指需承担 75%，超过右指的摩擦上限。",
            "With the center of mass 20 mm to the right, the fingers must support 25% and 75% of the weight. The right finger exceeds its friction limit.",
        )
        marks = [
            f'<rect x="88" y="30" width="144" height="40" rx="5" stroke="{BLUE}" '
            f'stroke-width="2" fill="{BLUE}" fill-opacity=".08"/>',
            _line("M160 26V74", BLUE, dotted=True),
            _line("M160 20H196m-5-4 5 4-5 4", TEAL),
            _label(178, 13, "+20 mm"),
            _dot(196, 50),
            _line("M196 50V88m-5-6 5 6 5-6", TEAL, 3),
            _line("M76 55H88M232 55H244", BLUE, 5),
            _line("M76 55V40m-5 6 5-6 5 6", TEAL, 3),
            _line("M244 55V10m-5 6 5-6 5 6", CORAL, 3),
            _label(36, 60, "25%"),
            _label(282, 60, "75%"),
            _label(282, 80, t("超限", "Over")),
        ]
    elif index == 5:
        title = t(
            "8/10 与 80/100 的成功率都是 80%，后者的 95% Wilson 区间更窄。",
            "Both 8/10 and 80/100 give 80% success. The latter has a narrower 95% Wilson interval.",
        )
        marks = [
            _label(66, 28, "8/10", "end"),
            _label(66, 55, "80/100", "end"),
            _line("M224 7V70", TEAL, dotted=True),
            _interval(10, 23, BLUE),
            _interval(100, 50, TEAL),
            _line("M84 69H294M84 66V72M154 66V72M224 66V72M294 66V72", "currentColor", 1),
            *(_label(84 + 70 * i, 89, f"{40 + 20 * i}%") for i in range(4)),
        ]
    else:
        raise ValueError(f"Unknown learning stage {index}")

    return (
        '<svg class="route-figure" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 96" '
        'width="100%" role="img" focusable="false" fill="none" '
        f'stroke-linecap="round" stroke-linejoin="round" aria-label="{escape(title)}">'
        + "".join(marks)
        + "</svg>"
    )
