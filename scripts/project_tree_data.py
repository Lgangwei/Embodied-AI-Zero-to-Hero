"""Assemble the learning map from the repository's canonical course records."""

from __future__ import annotations

import json
from collections import defaultdict

if __package__:
    from .build_knowledge_atlas import LESSON_PARTS, ROOT, load_atoms
    from .project_tree_practice import expand_sections
else:
    from build_knowledge_atlas import LESSON_PARTS, ROOT, load_atoms
    from project_tree_practice import expand_sections

BRIDGE_LESSONS = (
    ("机器学习与数据", "Machine learning and data", "01-machine-learning"),
    ("梯度与反传", "Gradients and backpropagation", "02-gradients"),
    ("训练工程", "Training engineering", "03-training"),
    ("表征与模型", "Representations and models", "04-representations"),
    ("模仿学习", "Imitation learning", "05-imitation"),
    ("生成式策略", "Generative policies", "06-generative-policies"),
    ("强化学习与评估", "Reinforcement learning and evaluation", "07-rl-evaluation"),
    ("接触、重定向与残差", "Contact, retargeting, and residuals", "08-contact-retargeting"),
    ("VLA 系统与评测", "VLA systems and evaluation", "09-vla-systems"),
)

LAB_EXPERIMENTS = (
    ("坐标系", "Coordinate frames", "frames"),
    ("机械臂运动学", "Arm kinematics", "kinematics"),
    ("反馈控制", "Feedback control", "control"),
    ("动作时序", "Action timing", "timing"),
    ("统计评估", "Statistical evaluation", "evaluation"),
    ("接触与残差修正", "Contact and residual correction", "contact"),
    ("VLA 动作合同与时序", "VLA action contract and timing", "vla"),
)

PIPELINE_TITLES_ZH = {
    "simulation-data": "仿真与数据",
    "vla-policy": "VLA 策略",
    "world-model-planning": "世界模型与规划",
    "rl-post-training": "强化学习与后训练",
    "rfm-cross-embodiment": "机器人基础模型与跨本体适配",
    "embodied-reasoning": "具身推理与任务规划",
    "sim-to-real": "仿真到现实部署",
    "dexterous-retargeting": "灵巧手重定向",
    "perception-state-estimation": "感知与状态估计",
    "navigation-locomotion": "导航与运动控制",
    "dexterous-manipulation": "灵巧抓取与精细操作",
}

VLA_LESSONS = (
    ("VLA 知识框架图", "VLA concept map", "31-vla-concept-map.md"),
    ("动作表示与 Tokenization", "Action representation and tokenization", "24-action-representation-and-tokenization.md"),
    ("VLA 数据组织", "VLA dataset organization", "21-vla-dataset-organization.md"),
    ("SmolVLA 微调", "Fine-tuning SmolVLA", "28-smolvla-gpu-finetuning-runbook.md"),
    ("机器人基础模型接口", "Robot foundation model interfaces", "23-robot-foundation-models.md"),
    ("VLA 部署与时延", "VLA deployment and latency", "20-vla-deployment-guide.md"),
    ("VLA 研究导读", "VLA research reading guide", "30-vla-research-guide.md"),
)


def project_branches(graph: dict, *, zh: bool) -> list[dict]:
    """Build localized tree nodes with paths relative to the docs directory."""
    def choose(chinese: str, english: str) -> str:
        return chinese if zh else english

    def title(record: dict) -> str:
        return record["title_zh" if zh else "title"]

    def link(chinese: str, english: str, path: str, english_path: str | None = None) -> dict:
        return {"title": choose(chinese, english), "path": choose(path, english_path or path)}

    _, atoms, _ = load_atoms()
    atoms_by_chapter = defaultdict(list)
    for atom in atoms:
        path = f"knowledge-atlas/{atom['node_id']}/{atom['id']}/index.md"
        atoms_by_chapter[atom["node_id"]].append({
            "title": atom["title" if zh else "english"],
            "alias": atom["english" if zh else "title"],
            "path": path,
            "children": [
                link(chinese, english, f"{path}#{fragment}")
                for fragment, (chinese, english) in LESSON_PARTS.items()
            ],
        })

    chapters_by_stage = defaultdict(list)
    for chapter in graph["nodes"]:
        chapters_by_stage[chapter["stage"]].append({
            "title": title(chapter),
            "path": f"knowledge-atlas/{chapter['id']}/index.md",
            "children": atoms_by_chapter[chapter["id"]],
        })

    stages = [
        {
            "title": f"L{stage['id']} {title(stage)}",
            "id": f"stage-{stage['id']}",
            "open": stage["id"] == 0,
            "children": chapters_by_stage[stage["id"]],
        }
        for stage in graph["stages"]
    ]

    bridge = {
        **link("九章桥梁课", "Nine-lesson bridge (Chinese)", "learning-core/README.md"),
        "children": [
            link(chinese, english, f"learning-core/{slug}.md")
            for chinese, english, slug in BRIDGE_LESSONS
        ],
    }
    lab_path = choose("learning-lab-cn.md", "learning-lab.md")
    lab = {
        "title": choose("交互实验", "Interactive experiments"),
        "path": lab_path,
        "children": [
            link(chinese, english, f"{lab_path}#{slug}-guide")
            for chinese, english, slug in LAB_EXPERIMENTS
        ] + [
            link("Token 与 Attention", "Token and attention (Chinese)", "32-vla-attention-lab.md"),
            link("ACT、扩散与 Flow Matching", "ACT, diffusion and flow matching (Chinese)", "33-il-action-generation.md"),
            link("VLA 动作块交接", "VLA chunk handoff", "34-vla-chunk-handoff.md", "34-vla-chunk-handoff-en.md"),
        ],
    }

    pipeline_data = json.loads((ROOT / "curriculum/pipelines/manifest.json").read_text(encoding="utf-8"))
    pipelines = {
        **link("工程管线", "Engineering pipelines", "pipelines/README_CN.md", "pipelines/README.md"),
        "children": [
            {
                "title": choose(PIPELINE_TITLES_ZH.get(item["id"], item["title"]), item["title"]),
                "path": item["document"].removeprefix("docs/"),
            }
            for item in pipeline_data["pipelines"]
        ],
    }

    vla = {
        **link("VLA 专项", "VLA specialization", "specializations/vla-zero-to-one-cn.md", "specializations/vla-zero-to-one.md"),
        "children": [
            link(chinese, english, path)
            for chinese, english, path in (
                ("VLA 入门", "VLA introduction", "01-what-is-vla.md"),
                *VLA_LESSONS,
            )
        ],
    }
    wam = link("WAM 专项", "WAM specialization", "specializations/wam-zero-to-one-cn.md", "specializations/wam-zero-to-one.md")

    route_data = json.loads((ROOT / "curriculum/research-routes/manifest.json").read_text(encoding="utf-8"))
    routes_path = choose("learning-paths/README_CN.md", "learning-paths/README.md")
    routes = {
        "title": choose("科研路线", "Research routes"),
        "path": routes_path,
        "children": [
            {"title": title(route), "path": f"{routes_path}#{route['id']}"}
            for route in route_data["routes"]
        ],
    }

    return [
        expand_sections({
            "id": "start",
            **link("从这里开始", "Start here", "start-here-cn.md", "start-here.md"),
            "children": [
                link("环境配置", "Environment setup", "setup/README_CN.md", "setup/README.md"),
            ],
        }, zh=zh),
        *stages,
        expand_sections({
            "id": "practice",
            "title": choose("实战与科研", "Practice and research"),
            "children": [bridge, lab, pipelines, vla, wam, routes],
        }, zh=zh),
        expand_sections({
            "id": "assessment",
            "title": choose("验收与资料", "Assessment and reference"),
            "children": [
                link("课程计划与验收", "Curriculum and checkpoints", "curriculum_cn.md", "curriculum.md"),
                link("学习验收标准", "Assessment standard", "assessment-cn.md", "assessment.md"),
                link("三级毕业项目", "Capstone projects", "capstone-cn.md", "capstone.md"),
                link("验证规范", "Validation policy", "VALIDATION.md"),
                link("基准实验记录", "Benchmark reports", "benchmark_report.md"),
                link("领域全景", "Field map", "field-map-cn.md", "field-map.md"),
                link("按主题浏览图解", "Illustrated atlas by topic (Chinese)", "knowledge-atlas/index.md"),
                link("前置知识图谱", "Knowledge prerequisites", "knowledge-system/README_CN.md", "knowledge-system/README.md"),
                link("课程一手来源", "Primary sources", "SOURCES.md"),
            ],
        }, zh=zh),
    ]
