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
        "# " + select("九个方向的动画课", "Animated lessons across nine domains"),
        select("[← 知识地图](index_cn.md)　[English](step-lab-en.md)", "[← Learning map](index.md)　[简体中文](step-lab.md)"),
        select("先预测结果，再逐步播放。用同一组数字回到正文，跟着推导检查自己的判断。图中运动用于解释数值变化，未采集实机数据。",
               "Predict the result, step through the animation and use the worked lesson to check it. These are teaching models, not hardware recordings."),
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
                '<section class="scene-lesson" markdown="block">',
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
