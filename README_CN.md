# 具身智能：从入门到实践

**[English](README.md) · 简体中文**

从数学基础到闭环机器人实验的双语课程，带你学习原理、搭建系统并验证结果。

[![测试](https://img.shields.io/github/actions/workflow/status/Lgangwei/Embodied-AI-Zero-to-Hero/tests.yml?branch=master&label=tests)](https://github.com/Lgangwei/Embodied-AI-Zero-to-Hero/actions/workflows/tests.yml)
[![许可](https://img.shields.io/badge/original%20content-MIT-64748b)](LICENSE)
[![第三方资产](https://img.shields.io/badge/third--party%20assets-mixed%20licenses-94a3b8)](THIRD_PARTY_NOTICES.md)

<a id="start"></a>
## 从你的目标开始

| 我想…… | 打开 | 第一步 |
|---|---|---|
| 学会第一小时做什么 | [从这里开始](docs/start-here-cn.md) | 跑一个小实验，改变一项输入，写一张实验卡。 |
| 按顺序系统学习 | [六阶段课程](docs/curriculum_cn.md) | 选择自己的起点，查看该阶段应完成的练习。 |
| 查一个概念 | [逐点图解](docs/knowledge-atlas/index.md) | 找到对应章节，做完一个小节的算例。 |
| 试一次交互 | [交互实验室](docs/learning-lab-cn.md) | 先预测，再改变量，观察结果。 |
| 搭一套系统 | [工程管线目录](docs/pipelines/README_CN.md) | 选一条管线，从输入追到指标与失败记录。 |
| 专攻 VLA 或 WAM | [专项总览](docs/specializations/README_CN.md) | 确定一个有边界的项目和基线。 |
| 做科研对照 | [科研路线](docs/learning-paths/README_CN.md) | 写清研究问题、对照条件和需要收集的证据。 |

本地运行文档站可用 `python -m pip install -r tools/requirements/docs.txt` 和 `python -m mkdocs serve`。GitHub 上的实验页也包含静态算例。

<a id="knowledge"></a>
## 先建立知识，再执行配方

[知识体系](docs/knowledge-system/README_CN.md)记录前置依赖与学习目标。可运行 `python scripts/run_knowledge_map.py --path-to learning-vla --lang zh` 查看 VLA 的前置路线。[九章桥梁课程](docs/learning-core/README.md)把机器学习、模仿学习、接触与 VLA 串成连续课程。

## 从零进入 VLA 与 WAM 科研

遇到术语、完整算例、动作生成或执行部署的问题，先看 [VLA 学习入口](docs/01-what-is-vla.md)。[动作块交接课](docs/34-vla-chunk-handoff.md)用交互时间轴对照串行和异步执行。需要做专项项目时，选择 [VLA 实践路线](docs/specializations/vla-zero-to-one-cn.md) 或 [WAM 实践路线](docs/specializations/wam-zero-to-one-cn.md)。

<a id="system"></a>
## 系统必须形成闭环

![从观测到可评估行动的具身智能闭环](docs/assets/system_architecture-cn.svg)

用一条观测追踪策略、控制器和最后可评估的机器人动作。[领域地图](docs/field-map-cn.md)标出各方向在闭环中的位置。

<a id="pipelines"></a>
## 十一条工程 Pipeline

真实仿真或硬件依赖见[环境指南](docs/setup/README_CN.md)。在本地检出目录中，合成仿真数据示例只需 NumPy。

```bash
python -m pip install numpy
python scripts/run_pipeline.py --run simulation-data
```

## 七条科研路线

运行 `python scripts/run_learning_path.py --list --lang zh` 查看方向。做项目前可用 `python scripts/run_curriculum.py --diagnose --lang zh` 检查前置能力。

<a id="evidence"></a>
## 证据先于结论

按[评估标准](docs/assessment-cn.md)和[验证规范](docs/VALIDATION.md)记录测量条件、结果和原始日志。失败或仅完成部分步骤的实验也应保留。[PushCube 基准记录](docs/benchmark-protocol.md)收录不同训练和评估预算下的教学结果。

<a id="docs"></a>
## 文档地图

[学习首页](docs/index_cn.md) · [旧版文件索引](docs/README.md) · [一手来源](docs/SOURCES.md) · [三级毕业项目](docs/capstone-cn.md)

[`curriculum/`](curriculum/) 存课程清单和图谱源文件，[`examples/`](examples/) 存可运行示例及机器人模型，[`benchmarks/`](benchmarks/) 存已提交的实验记录，[`tools/requirements/`](tools/requirements/) 存分环境依赖。

## 贡献与许可

参见[贡献与验证指南](.github/CONTRIBUTING.md)。项目原创内容采用 [MIT 许可](LICENSE)。随仓库提供的上游资产遵循其[各自许可](THIRD_PARTY_NOTICES.md)。
