# Embodied AI: Zero to Hero

**English · [简体中文](README_CN.md)**

A bilingual curriculum for learning, building, and evaluating robot systems, from mathematical prerequisites to closed-loop experiments.

[![Tests](https://img.shields.io/github/actions/workflow/status/Lgangwei/Embodied-AI-Zero-to-Hero/tests.yml?branch=master&label=tests)](https://github.com/Lgangwei/Embodied-AI-Zero-to-Hero/actions/workflows/tests.yml)
[![License](https://img.shields.io/badge/original%20content-MIT-64748b)](LICENSE)
[![Third-party assets](https://img.shields.io/badge/third--party%20assets-mixed%20licenses-94a3b8)](THIRD_PARTY_NOTICES.md)

<a id="start"></a>
## Start from your goal

| I want to… | Open | Start with |
|---|---|---|
| Get through my first hour | [Start here](docs/start-here.md) | Run a small experiment, change one input, and write an experiment card. |
| Study in order | [Staged curriculum](docs/curriculum.md) | Pick a starting stage and check the work it requires. |
| Look up a concept | [Illustrated atlas (Chinese-led)](docs/knowledge-atlas/index.md) | Find the chapter and work through one short lesson. |
| Try an interaction | [Learning lab](docs/learning-lab.md) | Predict a change before adjusting a parameter. |
| Build a system | [Pipeline catalog](docs/pipelines/README.md) | Follow one chain from inputs to metrics and failure logs. |
| Specialize in VLA or WAM | [Specialization guide](docs/specializations/README.md) | Choose a bounded project and baseline. |
| Plan a research comparison | [Research routes](docs/learning-paths/README.md) | Specify a question, a fair comparison, and the evidence you need. |

Run the document site locally with `python -m pip install -r tools/requirements/docs.txt` and `python -m mkdocs serve`. The GitHub lab pages include static worked examples.

<a id="knowledge"></a>
## Knowledge before recipes

The [knowledge system](docs/knowledge-system/README.md) records prerequisites and learning goals. `python scripts/run_knowledge_map.py --path-to learning-vla` traces the prerequisites for VLA. The [nine-lesson bridge (Chinese-led)](docs/learning-core/README.md) teaches machine learning, imitation, contact, and VLA in sequence.

## VLA and WAM from zero to research

Use the [VLA entry guide (Chinese-led)](docs/01-what-is-vla.md) to choose between terminology, a worked example, action generation, and deployment. The [bilingual action chunk handoff lesson](docs/34-vla-chunk-handoff-en.md) uses a playback timeline to compare serial and asynchronous execution. For a project, pick the [VLA plan](docs/specializations/vla-zero-to-one.md) or the [WAM plan](docs/specializations/wam-zero-to-one.md).

<a id="system"></a>
## The system is a closed loop

![Closed-loop embodied AI system from observation to evaluated action](docs/assets/system_architecture.svg)

Trace an observation through the policy and controller to an evaluated robot action. The [field map](docs/field-map.md) places each area in that loop.

<a id="pipelines"></a>
## Eleven engineering Pipelines

Use the [environment guide](docs/setup/README.md) for real simulation or hardware dependencies. From a local checkout, the synthetic simulation-data example only needs NumPy.

```bash
python -m pip install numpy
python scripts/run_pipeline.py --run simulation-data
```

## Seven research routes

Use `python scripts/run_learning_path.py --list` to browse research routes. Use `python scripts/run_curriculum.py --diagnose` to check prerequisites before committing to a project.

<a id="evidence"></a>
## Evidence before claims

Use the [assessment criteria](docs/assessment.md) and [validation policy](docs/VALIDATION.md) to record what was measured and under which conditions. Report failed or partial runs with the protocol and underlying logs. The [PushCube benchmark record](docs/benchmark-protocol.md) includes teaching results at different training and evaluation budgets.

<a id="docs"></a>
## Documentation map

[Documentation home](docs/index.md) · [Legacy file-by-file index](docs/README.md) · [Primary sources](docs/SOURCES.md) · [Capstone projects](docs/capstone.md)

Course data lives in [`curriculum/`](curriculum/), runnable material and robot models in [`examples/`](examples/), committed experiment records in [`benchmarks/`](benchmarks/), and environment profiles in [`tools/requirements/`](tools/requirements/).

## Contributing and license

See the [contribution and verification guide](.github/CONTRIBUTING.md). Original content is [MIT licensed](LICENSE). Upstream assets retain their [own licenses](THIRD_PARTY_NOTICES.md).
