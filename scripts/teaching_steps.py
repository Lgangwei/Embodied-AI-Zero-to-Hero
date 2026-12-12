"""Shared worked examples, optional paper walkthroughs and the nine-direction classroom."""
from __future__ import annotations

import json
from functools import lru_cache
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "curriculum/knowledge"
SCENES = (
    ("numpy-axis-semantics", "三行两列的关节记录，沿哪一轴求平均？", "Which axis averages over time?",
     "固定一列，累加三个时刻，最后检查剩下的维度。", "Hold one column fixed, sum three timestamps and check the output shape."),
    ("optimization-gradient-step", "为什么梯度下降的步子越来越小？", "Why do gradient steps shrink here?",
     "看位置和目标之间的距离每次缩短多少。", "Track how the remaining distance changes after each update."),
    ("kinematics-planar-fk", "只转肩关节，手腕为什么也会动？", "How does shoulder rotation move the wrist?",
     "先找肘关节，再把两段连杆的方向都写在基坐标系中。", "Locate the elbow, then express both links in the base frame."),
    ("estimate-kalman-gain", "预测和测量不一致，听谁的？", "How much should a measurement change the estimate?",
     "先量出预测偏差，再用增益决定补回多少。", "Measure the innovation and apply only the fraction selected by the gain."),
    ("episode-causal-alignment", "最新拍到的帧，当时就能用吗？", "Was the newest frame available at decision time?",
     "比较采集、到达和决策三种时刻。", "Compare capture time, arrival time and the decision deadline."),
    ("nn-chain-rule", "损失怎样沿网络传回权重？", "How does a loss gradient reach a weight?",
     "先向前算数值，再反向连乘局部导数，最后用小扰动核对。", "Compute forward, multiply derivatives backward and check with a perturbation."),
    ("transformer-scaled-softmax", "注意力分数怎样变成输出？", "How do attention scores become an output?",
     "把分数缩放、归一化，然后用权重混合值向量。", "Scale scores, normalize them and weight the values."),
    ("rl-bellman-bootstrap", "拿到一次奖励，为什么还要估计下一步？", "Why look ahead after a reward?",
     "区分当前估值、学习目标和更新后的估值。", "Separate the current value, target and updated prediction."),
    ("action-chunk-horizon", "预测八步，为什么只执行两步？", "Why execute two out of eight predicted steps?",
     "区分计算等待、执行周期和再次观察的时刻。", "Separate inference delay, execution and the next observation."),
    ("vla-action-decoding-contract", "VLA 输出的 0.5 到底要移动多远？", "How far should a VLA output of 0.5 move?",
     "比较两套反归一化范围，看看尺度怎样放大位移。", "Decode the same number with two ranges and compare the displacement."),
    ("world-one-step-rollout", "世界模型的一步小误差会累积吗？", "How does a rollout accumulate errors?",
     "从同一起点出发，把上一步预测当下一步输入。", "Start at the same point and feed predictions back into the model."),
    ("world-mpc", "规划了两步，为什么只走第一步？", "Why replan after the first action?",
     "比较候选代价，执行一步后用实测位置替换预测位置。", "Score the candidates, take one action and replace the prediction with a measurement."),
    ("dex-filter-lag", "灵巧手的轨迹平滑了，为什么还跟不上？", "Why does a smoother hand trajectory lag?",
     "看每次补回剩余误差的五分之一后，还差多少。", "Track what remains after closing one fifth of the gap per update."),
    ("locomotion-capture-point", "重心还在脚内，为什么可能需要迈步？", "Why step when the centre of mass is still over the foot?",
     "把速度换成一段距离，再对照支撑边界。", "Convert velocity to a distance and compare the capture point with the support boundary."),
    ("metric-success-efficiency", "两次都成功，导航得分为什么只有 0.75？", "Two successes, so why is SPL only 0.75?",
     "先给两条路径分别计分，再对回合求平均。", "Score each route separately before averaging across episodes."),
)
SCENE_IDS = {row[0] for row in SCENES}


@lru_cache(maxsize=2)
def records(folder):
    merged = {}
    for f in sorted((DATA / folder).glob("*.json")):
        for key, rows in json.loads(f.read_text(encoding="utf-8")).items():
            if key in merged:
                raise ValueError(f"Duplicate teaching record in {f.name}: {key}")
            merged[key] = rows
    return merged


def validate(atoms, urls):
    notes = records("example-notes")
    methods = records("paper-steps")
    if set(notes) != {a["id"] for a in atoms} or not SCENE_IDS <= set(notes):
        raise ValueError("Worked examples no longer match the teaching notes")
    if set(methods) != set(urls):
        raise ValueError(f"Paper walkthrough mismatch: {set(methods) ^ set(urls)}")
    for a in atoms:
        rows = notes[a["id"]]
        if len(rows) != len(a["worked_example"]) or any(not isinstance(s, str) or not s.strip() for s in rows):
            raise ValueError(f"Each step needs its own explanation: {a['id']}")
        if a["id"] in SCENE_IDS and len(rows) != 3:
            raise ValueError(f"Scene requires three key frames: {a['id']}")
    for url, steps in methods.items():
        if len(steps) != 4 or any(len(pair) != 2 or not all(t.strip() for t in pair) for pair in steps):
            raise ValueError(f"Incomplete paper walkthrough: {url}")


def example(atom, *, assets="../../../assets", interactive=True):
    key = atom["id"]
    scene = key if key in SCENE_IDS else ""
    rows = []
    if interactive:
        rows.append(f'<div class="worked-path" data-scene="{scene}" markdown="block">')
    if scene:
        rows.append(f'![{atom["title"]} · 分步示意]({assets}/step-scenes/{scene}.gif)')
    items = zip(atom["worked_example"], records("example-notes")[key], strict=True)
    rows.append("\n".join(f'{i}. {step}<br><span class="step-why">{escape(note)}</span>'
                          for i, (step, note) in enumerate(items, 1)))
    if interactive:
        rows.append("</div>")
    return "\n\n".join(rows)


def method(paper, lang):
    labels = (("问题与输入", "表示与假设", "方法如何运作", "动手验证"),
              ("Question and input", "Representation", "Method", "Check it"))
    title = ("分四步读懂方法", "Trace the method in four steps")[lang]
    steps = records("paper-steps")[paper["url"]]
    return "\n\n".join([
        '<details class="method-steps" markdown="block">\n<summary>' + title + '</summary>',
        "\n".join(f"{i}. **{label}**　{escape(step[lang])}"
                  for i, (label, step) in enumerate(zip(labels[lang], steps, strict=True), 1)),
        "</details>",
    ])


def classroom(graph, atoms, zh):
    """A route per curriculum domain. Each puzzle links straight to the worked lesson."""
    select = lambda cn, en: cn if zh else en
    captions = json.loads((DATA / "scene-captions.json").read_text(encoding="utf-8"))
    if set(captions) != SCENE_IDS or any(len(c) != 3 for c in captions.values()):
        raise ValueError("Expected one explanation per key frame")
    by_id = {a["id"]: a for a in atoms}
    chapters = {n["id"]: n for n in graph["nodes"]}
    domains = {d["id"]: d["title_zh" if zh else "title"] for d in graph["domains"]}
    rows = [
        "---\nhide:\n  - navigation\n  - toc\n---",
        "<!-- Generated by scripts/build_learning_home.py -->",
        "# " + select("4D 动画课", "4D lessons"),
        select("[← 知识地图](index_cn.md)　[English](step-lab-en.md)", "[← Learning map](index.md)　[简体中文](step-lab.md)"),
        select("拖动模型换视角，拖动时间轴看变化。进度条表示讲解进度，采样时刻和物理量在图中单独标出。",
               "Drag the model to orbit. Scrub the timeline to explore a change. The percentage tracks lesson progress. Physical quantities and sampling times are labelled separately."),
        select("[训练与动作 · 4D 机械臂](35-vla-training-action.md)　[预训练拆解](36-vla-pretraining.md)　[抓取](#scan-grasp)　[机械臂](#kinematics-planar-fk)　[灵巧手](#dex-filter-lag)　[VLA](#vla-action-decoding-contract)　[全部方向 ↓](#domains)",
               "[Training to action · 4D arm](35-vla-training-action-en.md)　[Pre-training lab](36-vla-pretraining-en.md)　[Grasp](#scan-grasp)　[Arm](#kinematics-planar-fk)　[Hand](#dex-filter-lag)　[VLA](#vla-action-decoding-contract)　[All domains ↓](#domains)"),
        '<section id="scan-grasp" class="scene-lesson featured" markdown="block">',
        "### " + select("从点云到抓取，夹爪何时闭合？", "From points to grasp. When do the jaws close?"),
        select("边长 100 mm 的方块放在桌面上。先转到侧面，看看相机能测到几个面。", "A 100 mm cube rests on the table. Rotate the view to see how many faces the camera observes."),
        '<div class="scene-caption" markdown="block">',
        select("1. 正对相机的一面取 5 × 5 = 25 个点。已知方块形状，才能补出这个例子中的其余表面点。共 5³ − 3³ = 98 个点。\n"
               "2. 用 8 个角点和 12 个三角面表示方块。夹爪下降后，开度从 180 mm 缩到 100 mm。拖到 75%，两侧刚好接触。\n"
               "3. 假设接触后不打滑，夹爪和方块一起上升 60 mm。这里只演示几何关系，未计算夹持力或验证抓取稳定性。",
               "1. We sample 5 × 5 = 25 points on the face in view. The known cube supplies the hidden surfaces, giving 5³ − 3³ = 98 points in total.\n"
               "2. Eight corners and 12 triangles define the mesh. After descending, the jaws close from 180 to 100 mm. At 75%, both pads touch.\n"
               "3. Assuming no slip, the pads and cube rise 60 mm together. This geometric demonstration does not estimate grip force or verify stability."),
        '</div>',
        f'<div class="spatial-hero" data-scene="scan-grasp" data-lang="{select("zh","en")}" markdown="block">',
        f'![{select("点云、网格与夹爪接触", "Point cloud, mesh and grasp")}](assets/grasp-preview.gif)',
        '</div>',
        f'[{select("认识点云", "Point cloud")}](knowledge-atlas/system-sensor-models/sensor-point-cloud/index.md#geometry-cloud)　'
        f'[{select("拆开三角网格", "Inspect the mesh")}](knowledge-atlas/system-sensor-models/sensor-triangle-mesh/index.md#geometry-mesh)',
        '</section>',
        '<a id="domains"></a>',
        "## " + select("九个方向的分步演示", "Walkthroughs in nine domains"),
        select("每个算例都能切换到二维图对照数字。动画在相邻步骤之间插值，用来帮助观察，画面来自教学模型。",
               "Switch to the 2D diagram to compare the numbers. In-between poses illustrate transitions in teaching models."),
        '<nav class="lesson-domains" markdown="block">',
        "　".join(f'[{i:02d} {name}](#track-{key})' for i, (key, name) in enumerate(domains.items(), 1)),
        '</nav>',
    ]
    for i, (domain, name) in enumerate(domains.items(), 1):
        rows += [f'<a id="track-{domain}"></a>', f"## {i:02d}　{name}"]
        for key, question, question_en, hint, hint_en in SCENES:
            a = by_id[key]
            if chapters[a["node_id"]]["domain"] != domain:
                continue
            link = f'knowledge-atlas/{a["node_id"]}/{key}/index.md'
            rows.extend([
                f'<section id="{key}" class="scene-lesson" markdown="block">',
                f'### {select(question, question_en)}',
                select(hint, hint_en),
                '<div class="scene-caption" markdown="block">',
                "\n".join(f"{j}. {select(*pair)}" for j, pair in enumerate(captions[key], 1)),
                '</div>',
                f'<div class="motion-preview" data-scene="{key}" data-lang="{select("zh","en")}" markdown="block">',
                f'![{a["english"]}](assets/step-scenes/{key}.gif)', '</div>',
                f'[{select("逐步推导与自测", "Worked lesson (Chinese)")} →]({link}#lesson-example)　'
                f'[{select("课后论文", "Paper walkthrough")}]({link}#lesson-paper)',
                '</section>',
            ])
    return "\n\n".join(rows) + "\n"
