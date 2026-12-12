"""One worked route per stage, shared by the site and the GitHub learning map."""

from __future__ import annotations

import json
from pathlib import Path

_MANIFEST = Path(__file__).resolve().parents[1] / "curriculum/knowledge/manifest.json"


def learning_routes(zh: bool) -> list[dict]:
    """Return localized examples, with links relative to docs/ and canonical stage titles."""

    def label(chinese: str, english: str) -> str:
        return chinese if zh else english

    lab = label("learning-lab-cn.md", "learning-lab.md")
    axes = "knowledge-atlas/computing-python-numpy/numpy-axis-semantics/index.md"
    examples = {
        0: {
            "question": label(
                "三行两列的关节记录，哪一维是时间？",
                "Which axis in a 3 × 2 joint log represents time?",
            ),
            "prerequisite": label("会按行和列读表格。", "Read a table by row and column."),
            "goal": label(
                "先标出时间轴、关节轴和单位，再求每个关节的平均角度。",
                "Label the time and joint axes and units, then average each joint over time.",
            ),
            "lesson_title": label("张量的轴与形状", "Tensor axes and shape (Chinese)"),
            "lesson_path": axes,
            "practice_title": label("从表格取出关节轨迹", "Extract a joint trajectory (Chinese)"),
            "practice_path": f"{axes}#lesson-self-check",
            "check": label(
                "写出第一个关节的 3 个读数，再核对两个关节的均值是否为 1 和 2 rad。",
                "List the three readings of joint 1. Check that the joint means are 1 and 2 rad.",
            ),
        },
        1: {
            "question": label(
                "相机看到的点，在世界坐标系里在哪儿？",
                "Where is a camera point in the world frame?",
            ),
            "prerequisite": label("会做二维向量加法。", "Add two planar vectors."),
            "goal": label(
                "把传感器坐标变到世界坐标，再用逆变换检验方向。",
                "Map sensor coordinates into the world frame and verify the inverse.",
            ),
            "lesson_title": label("坐标变换的方向", "Transform direction (Chinese)"),
            "lesson_path": "knowledge-atlas/robot-coordinate-frames/frames-direction-contract/index.md",
            "practice_title": label("旋转与平移", "Rotate and translate"),
            "practice_path": f"{lab}#frames",
            "check": label(
                "用默认的 90° 旋转和平移算出世界坐标，再还原局部点 (1, 0) m。",
                "Use the default 90° rotation and translation. Compute the world point, then recover (1, 0) m.",
            ),
        },
        2: {
            "question": label(
                "控制器请求 16 N，为什么只施加了 10 N？",
                "Why does a 16 N command deliver only 10 N?",
            ),
            "prerequisite": label(
                "理解目标位置与实测位置之差。",
                "Find the difference between target and measured position.",
            ),
            "goal": label(
                "从位置误差算出请求力，区分执行器限幅和反馈延迟的影响。",
                "Compute the force request from position error. Separate clipping from feedback delay.",
            ),
            "lesson_title": label("执行器饱和", "Actuator saturation (Chinese)"),
            "lesson_path": "knowledge-atlas/system-feedback-control/control-actuator-saturation/index.md",
            "practice_title": label("调整增益与延迟", "Adjust gain and delay"),
            "practice_path": f"{lab}#control",
            "check": label(
                "在实验默认值下算出初始请求力和实际力，只将延迟改为 100 ms，再比较超调量。",
                "Calculate both initial forces at the lab defaults. Change only the delay to 100 ms and compare overshoot.",
            ),
        },
        3: {
            "question": label(
                "生成一段抓杯动作，机器人就动了吗？",
                "Does the robot move while a grasp is being generated?",
            ),
            "prerequisite": label(
                "能从一条示范中分辨观测和动作。",
                "Identify observations and actions in a demonstration.",
            ),
            "goal": label(
                "区分 ACT 的分块预测、扩散策略的去噪和流匹配的向量场积分。",
                "Compare ACT chunk prediction, diffusion denoising and integration of a learned flow field.",
            ),
            "lesson_title": label("动作分块与执行长度", "Action chunks and execution (Chinese)"),
            "lesson_path": "knowledge-atlas/learning-action-representations/action-chunk-horizon/index.md",
            "practice_title": label("ACT、DP 与流匹配", "ACT, DP and flow matching (Chinese)"),
            "practice_path": "33-il-action-generation.md#learn-action-practice-animation",
            "check": label(
                "用三种方法各生成一次，记录按下执行前的已执行步数，再标出第一个执行动作。",
                "Run each generator once. Record how many steps ran during generation, then identify the first executed action.",
            ),
        },
        4: {
            "question": label(
                "灵巧手指尖对齐了，杯子为什么还会滑？",
                "Why can a cup slip even when the fingertips line up?",
            ),
            "prerequisite": label(
                "知道关节角怎样影响指尖位置，理解静摩擦上限。",
                "Relate joint angles to fingertip positions and recall the static friction limit.",
            ),
            "goal": label(
                "把重定向的几何误差与抓持时每根手指的摩擦余量分开检查。",
                "Check the retargeting error and each finger’s friction margin separately.",
            ),
            "lesson_title": label("灵巧手重定向目标", "Hand retargeting objectives (Chinese)"),
            "lesson_path": "knowledge-atlas/task-dexterity-teleoperation/dex-retarget-objective/index.md",
            "practice_title": label("偏心抓持实验", "Test an off-center grasp"),
            "practice_path": f"{lab}#learn-contact-off-center",
            "check": label(
                "保持默认夹力，将质心偏移设为 0、+20、−20 mm，记录两指的余量，指出哪一指超限。",
                "Keep the default grip force. Record both margins at offsets of 0, +20 and −20 mm and flag any overload.",
            ),
        },
        5: {
            "question": label(
                "同样是 80% 成功率，证据有多强？",
                "How much evidence is behind an 80% success rate?",
            ),
            "prerequisite": label(
                "能定义一次独立试验及其成功条件。",
                "Define one independent trial and its success criterion.",
            ),
            "goal": label(
                "用置信区间表达抽样误差，另查测试场景能否代表部署环境。",
                "Quantify sampling uncertainty and check whether the trials cover deployment conditions.",
            ),
            "lesson_title": label("成功率与 Wilson 区间", "Wilson intervals (Chinese)"),
            "lesson_path": "knowledge-atlas/eval-statistics-ablations/statistics-wilson-interval/index.md",
            "practice_title": label("比较两组试验", "Compare two trial sets"),
            "practice_path": f"{lab}#evaluation",
            "check": label(
                "比较 8/10 和 80/100 的 95% Wilson 区间宽度，举出一个还需实测的场景。",
                "Compare the 95% Wilson interval widths for 8/10 and 80/100. Name one more scenario to test.",
            ),
        },
    }
    stages = json.loads(_MANIFEST.read_text(encoding="utf-8"))["stages"]
    return [
        {
            "id": f"stage-{stage['id']}",
            "title": f"L{stage['id']} {label(stage['title_zh'], stage['title'])}",
            **examples[stage["id"]],
        }
        for stage in stages
    ]
