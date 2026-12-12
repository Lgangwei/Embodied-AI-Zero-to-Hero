# Seven Research Routes

Before selecting a route, use the [45-node Knowledge System](../knowledge-system/README.md) if you need to resolve exact prerequisites. A route defines the research outcome; the knowledge graph defines the concept-level order and assessment.

**English** · [简体中文](README_CN.md)

This layer turns a broad interest into an executable research brief. Each route connects a question to prerequisite lessons, registered Pipelines, a concrete deliverable, metrics, a promotion gate, and an explicit evidence boundary.

> A route organizes work; it does not upgrade the evidence level of any Pipeline. Check each linked Pipeline's status before making a claim.

## Pick by research outcome

| Direction | Build this | Core Pipelines |
|:---|:---|:---|
| [Foundation Models & VLA](#foundation-models-vla) | Language-conditioned policy + adapter + ablation | Data → VLA → RFM |
| [Manipulation & Imitation](#manipulation-imitation) | Closed-loop manipulation baseline + failure taxonomy | Data → VLA → RL |
| [Dexterity & Teleoperation](#dexterity-teleoperation) | Retargeted motion + contact-aware grasp experiment | Retargeting → State → Grasping → Sim-to-Real |
| [Navigation & Embodied Agents](#navigation-embodied-agents) | State-aware agent loop + recovery report | State → Navigation → Reasoning |
| [Humanoids & Locomotion](#humanoids-locomotion) | Motion protocol + safety and transfer gates | Locomotion → RL → Sim-to-Real |
| [Perception & World Models](#perception-world-models) | Uncertain state stream + predictive rollout | State → World model |
| [Simulation, Data & Evaluation](#simulation-data-evaluation) | Dataset datasheet + benchmark + promotion decision | Data → World model → Sim-to-Real |

Inspect the machine-readable route contract:

```bash
python scripts/run_learning_path.py --list
python scripts/run_learning_path.py --show foundation-models-vla
python scripts/run_learning_path.py --validate
```

<a id="foundation-models-vla"></a>
## 1. Foundation Models and VLA

[Paper guide and exercise · From vision to the action expert in π₀](../paper-guide-en.md#papers-lab-foundation-models-vla)

**Research question.** How can language, vision, and robot state produce useful closed-loop actions?

- <a id="learn-foundation-models-vla-courses" data-tree-en="Prerequisite lessons" data-tree-zh="基础课程"></a> **Prerequisites:** [deep learning](../foundations/03-deep-learning-basics.md), [Transformers](../foundations/04-transformer-basics.md), [datasets and training](../foundations/10-dataset-and-training.md), [evaluation](../foundations/14-evaluation-and-reproducibility.md)
- <a id="learn-foundation-models-vla-pipelines" data-tree-en="Pipeline progression" data-tree-zh="管线顺序"></a> **Pipeline sequence:** [Simulation and Data](../pipelines/01-simulation-data.md) → [VLA Policy](../pipelines/02-vla-policy.md) → [RFM and Cross-embodiment](../pipelines/05-rfm-cross-embodiment.md)
- <a id="learn-foundation-models-vla-deliverables" data-tree-en="Deliverables" data-tree-zh="实验交付物"></a> **Deliverable:** a language-conditioned closed-loop policy, an adapter contract, and an ablation report
- <a id="learn-foundation-models-vla-metrics" data-tree-en="Metrics" data-tree-zh="核心实验指标"></a> **Measure:** `task_success_rate`, `language_condition_gap`, `inference_latency_ms`, `adapter_coverage`
- <a id="learn-foundation-models-vla-gate" data-tree-en="Acceptance gate" data-tree-zh="验收门槛"></a> **Promotion gate:** beat the declared baseline under the same data and protocol, then pass action-schema and safety checks
- <a id="learn-foundation-models-vla-evidence" data-tree-en="Evidence boundary" data-tree-zh="证据边界"></a> **Evidence boundary:** the RFM path is interface-tested; no competitive large-scale model reproduction is claimed

<a id="manipulation-imitation"></a>
## 2. Manipulation and Imitation Learning

[Paper guide and exercise · Demonstrator proficiency in robomimic](../paper-guide-en.md#papers-lab-manipulation-imitation)

**Research question.** How can demonstrations become a robust manipulation policy?

- <a id="learn-manipulation-imitation-courses" data-tree-en="Prerequisite lessons" data-tree-zh="基础课程"></a> **Prerequisites:** [kinematics and IK](../foundations/07-fk-jacobian-ik.md), [control](../foundations/08-control-basics.md), [datasets and training](../foundations/10-dataset-and-training.md), [evaluation](../foundations/14-evaluation-and-reproducibility.md)
- <a id="learn-manipulation-imitation-pipelines" data-tree-en="Pipeline progression" data-tree-zh="管线顺序"></a> **Pipeline sequence:** [Simulation and Data](../pipelines/01-simulation-data.md) → [VLA Policy](../pipelines/02-vla-policy.md) → [RL Post-training](../pipelines/04-rl-post-training.md)
- <a id="learn-manipulation-imitation-deliverables" data-tree-en="Deliverables" data-tree-zh="实验交付物"></a> **Deliverable:** a manipulation baseline with dataset diagnostics, closed-loop evaluation, and a failure taxonomy
- <a id="learn-manipulation-imitation-metrics" data-tree-en="Metrics" data-tree-zh="核心实验指标"></a> **Measure:** `task_success_rate`, `selection_accuracy`, `collision_rate`, `inference_latency_ms`
- <a id="learn-manipulation-imitation-gate" data-tree-en="Acceptance gate" data-tree-zh="验收门槛"></a> **Promotion gate:** show a repeatable task gain across fixed seeds without increasing safety violations
- <a id="learn-manipulation-imitation-evidence" data-tree-en="Evidence boundary" data-tree-zh="证据边界"></a> **Evidence boundary:** PushCube is a teaching-scale task, not evidence of general real-world manipulation

<a id="dexterity-teleoperation"></a>
## 3. Dexterity, Retargeting, and Teleoperation

[Paper guide and exercise · Virtual contact guidance in SPIDER](../paper-guide-en.md#papers-lab-dexterity-teleoperation)

**Research question.** How can human motion be transferred to a robot hand without confusing geometry, contact, and task evidence?

- <a id="learn-dexterity-teleoperation-courses" data-tree-en="Prerequisite lessons" data-tree-zh="基础课程"></a> **Prerequisites:** [SE(3)](../foundations/06-se3-and-rotation.md), [kinematics and IK](../foundations/07-fk-jacobian-ik.md), [optimization](../foundations/11-probability-and-optimization.md), [perception and sensors](../foundations/12-perception-and-sensors.md)
- <a id="learn-dexterity-teleoperation-pipelines" data-tree-en="Pipeline progression" data-tree-zh="管线顺序"></a> **Pipeline sequence:** [Dexterous Retargeting](../pipelines/08-dexterous-retargeting.md) → [Perception and State](../pipelines/09-perception-state-estimation.md) → [Dexterous Grasping and Fine Manipulation](../pipelines/11-dexterous-manipulation.md) → [Sim-to-Real](../pipelines/07-sim-to-real.md)
- <a id="learn-dexterity-teleoperation-deliverables" data-tree-en="Deliverables" data-tree-zh="实验交付物"></a> **Deliverable:** a retargeted joint sequence plus a contact-aware grasping experiment, with geometry, temporal, collision, retention, task, and hardware evidence reported separately
- <a id="learn-dexterity-teleoperation-metrics" data-tree-en="Metrics" data-tree-zh="核心实验指标"></a> **Measure:** `retargeting_error`, `joint_limit_violation_rate`, `latency_ms`, `grasp_success_rate`, `mean_lift_height_m`, `max_lateral_slip_m`
- <a id="learn-dexterity-teleoperation-gate" data-tree-en="Acceptance gate" data-tree-zh="验收门槛"></a> **Promotion gate:** pass geometry and temporal checks, then contact establishment, lift, retention, slip, and robustness gates; require a separate gate before hardware execution
- <a id="learn-dexterity-teleoperation-evidence" data-tree-en="Evidence boundary" data-tree-zh="证据边界"></a> **Evidence boundary:** the committed contact-dynamics smoke validates one abstract MuJoCo grasp task; it does not establish in-hand reorientation, learned-policy quality, transfer to a production hand, or real hardware

<a id="navigation-embodied-agents"></a>
## 4. Navigation and Embodied Agents

[Paper guide and exercise · Global goals and local policies in Active Neural SLAM](../paper-guide-en.md#papers-lab-navigation-embodied-agents)

**Research question.** How should an agent estimate state, plan, act, recover, and replan over long horizons?

- <a id="learn-navigation-embodied-agents-courses" data-tree-en="Prerequisite lessons" data-tree-zh="基础课程"></a> **Prerequisites:** [frames](../foundations/05-coordinate-transform.md), [control](../foundations/08-control-basics.md), [sensing](../foundations/12-perception-and-sensors.md), [systems and safety](../foundations/13-robot-systems-and-safety.md), [evaluation](../foundations/14-evaluation-and-reproducibility.md)
- <a id="learn-navigation-embodied-agents-pipelines" data-tree-en="Pipeline progression" data-tree-zh="管线顺序"></a> **Pipeline sequence:** [Perception and State](../pipelines/09-perception-state-estimation.md) → [Navigation and Locomotion](../pipelines/10-navigation-locomotion.md) → [Embodied Reasoning](../pipelines/06-embodied-reasoning.md)
- <a id="learn-navigation-embodied-agents-deliverables" data-tree-en="Deliverables" data-tree-zh="实验交付物"></a> **Deliverable:** a state-aware navigation loop with typed plans, safety events, recovery behavior, and a scenario report
- <a id="learn-navigation-embodied-agents-metrics" data-tree-en="Metrics" data-tree-zh="核心实验指标"></a> **Measure:** `localization_or_state_error`, `goal_success_rate`, `collision_or_fall_rate`, `recovery_success_rate`, `replan_count`
- <a id="learn-navigation-embodied-agents-gate" data-tree-en="Acceptance gate" data-tree-zh="验收门槛"></a> **Promotion gate:** meet scenario-level success, collision, and recovery thresholds under fixed maps and perturbations
- <a id="learn-navigation-embodied-agents-evidence" data-tree-en="Evidence boundary" data-tree-zh="证据边界"></a> **Evidence boundary:** the runnable path is synthetic grid navigation, not a SLAM, mobile-manipulation, or legged benchmark reproduction

<a id="humanoids-locomotion"></a>
## 5. Humanoids and Locomotion

[Paper guide and exercise · Velocity tracking and fall recovery in ANYmal](../paper-guide-en.md#papers-lab-humanoids-locomotion)

**Research question.** How can motion policies track commands, recover, and remain inside safety envelopes?

- <a id="learn-humanoids-locomotion-courses" data-tree-en="Prerequisite lessons" data-tree-zh="基础课程"></a> **Prerequisites:** [SE(3)](../foundations/06-se3-and-rotation.md), [kinematics](../foundations/07-fk-jacobian-ik.md), [control](../foundations/08-control-basics.md), [MuJoCo](../foundations/09-mujoco-basics.md), [systems and safety](../foundations/13-robot-systems-and-safety.md), [evaluation](../foundations/14-evaluation-and-reproducibility.md)
- <a id="learn-humanoids-locomotion-pipelines" data-tree-en="Pipeline progression" data-tree-zh="管线顺序"></a> **Pipeline sequence:** [Navigation and Locomotion](../pipelines/10-navigation-locomotion.md) → [RL Post-training](../pipelines/04-rl-post-training.md) → [Sim-to-Real](../pipelines/07-sim-to-real.md)
- <a id="learn-humanoids-locomotion-deliverables" data-tree-en="Deliverables" data-tree-zh="实验交付物"></a> **Deliverable:** a locomotion protocol with tracking, perturbation, recovery, safety, and transfer gates
- <a id="learn-humanoids-locomotion-metrics" data-tree-en="Metrics" data-tree-zh="核心实验指标"></a> **Measure:** `path_or_velocity_tracking_error`, `collision_or_fall_rate`, `recovery_success_rate`, `sim_real_gap`
- <a id="learn-humanoids-locomotion-gate" data-tree-en="Acceptance gate" data-tree-zh="验收门槛"></a> **Promotion gate:** pass motion-only simulation and safety regression before hardware-in-the-loop or robot trials
- <a id="learn-humanoids-locomotion-evidence" data-tree-en="Evidence boundary" data-tree-zh="证据边界"></a> **Evidence boundary:** no reproduced humanoid policy or locally validated humanoid hardware result is claimed

<a id="perception-world-models"></a>
## 6. Perception and World Models

[Paper guide and exercise · Two sources of predictive uncertainty in PETS](../paper-guide-en.md#papers-lab-perception-world-models)

**Research question.** How can uncertain observations become state estimates and useful predictive rollouts?

- <a id="learn-perception-world-models-courses" data-tree-en="Prerequisite lessons" data-tree-zh="基础课程"></a> **Prerequisites:** [frames](../foundations/05-coordinate-transform.md), [probability](../foundations/11-probability-and-optimization.md), [perception and sensors](../foundations/12-perception-and-sensors.md), [evaluation](../foundations/14-evaluation-and-reproducibility.md)
- <a id="learn-perception-world-models-pipelines" data-tree-en="Pipeline progression" data-tree-zh="管线顺序"></a> **Pipeline sequence:** [Perception and State](../pipelines/09-perception-state-estimation.md) → [World Model and Planning](../pipelines/03-world-model-planning.md)
- <a id="learn-perception-world-models-deliverables" data-tree-en="Deliverables" data-tree-zh="实验交付物"></a> **Deliverable:** an uncertainty-aware state stream, a predictive rollout model, and calibration-to-planning error analysis
- <a id="learn-perception-world-models-metrics" data-tree-en="Metrics" data-tree-zh="核心实验指标"></a> **Measure:** `calibration_reprojection_error_px`, `sensor_sync_skew_ms`, `uncertainty_calibration_error`, `multi_step_rollout_error`, `planned_task_success_rate`
- <a id="learn-perception-world-models-gate" data-tree-en="Acceptance gate" data-tree-zh="验收门槛"></a> **Promotion gate:** demonstrate calibrated uncertainty and improved downstream planning under the same observation protocol
- <a id="learn-perception-world-models-evidence" data-tree-en="Evidence boundary" data-tree-zh="证据边界"></a> **Evidence boundary:** synthetic state and teaching-scale dynamics do not establish open-world visual prediction or real-sensor robustness

<a id="simulation-data-evaluation"></a>
## 7. Simulation, Data, and Evaluation

[Paper guide and exercise · Policy rankings in simulation and on real robots with SIMPLER](../paper-guide-en.md#papers-lab-simulation-data-evaluation)

**Research question.** How can experiments produce traceable data and evidence that survives comparison?

- <a id="learn-simulation-data-evaluation-courses" data-tree-en="Prerequisite lessons" data-tree-zh="基础课程"></a> **Prerequisites:** [MuJoCo](../foundations/09-mujoco-basics.md), [datasets and training](../foundations/10-dataset-and-training.md), [systems and safety](../foundations/13-robot-systems-and-safety.md), [evaluation](../foundations/14-evaluation-and-reproducibility.md)
- <a id="learn-simulation-data-evaluation-pipelines" data-tree-en="Pipeline progression" data-tree-zh="管线顺序"></a> **Pipeline sequence:** [Simulation and Data](../pipelines/01-simulation-data.md) → [World Model and Planning](../pipelines/03-world-model-planning.md) → [Sim-to-Real](../pipelines/07-sim-to-real.md)
- <a id="learn-simulation-data-evaluation-deliverables" data-tree-en="Deliverables" data-tree-zh="实验交付物"></a> **Deliverable:** a versioned dataset datasheet, benchmark report, raw metrics, and an explicit deployment-promotion decision
- <a id="learn-simulation-data-evaluation-metrics" data-tree-en="Metrics" data-tree-zh="核心实验指标"></a> **Measure:** `dataset_coverage`, `data_integrity_rate`, `task_success_rate`, `robustness_gap`, `sim_real_gap`
- <a id="learn-simulation-data-evaluation-gate" data-tree-en="Acceptance gate" data-tree-zh="验收门槛"></a> **Promotion gate:** retain protocol, seeds, data version, artifacts, negative results, and safety evidence before promotion
- <a id="learn-simulation-data-evaluation-evidence" data-tree-en="Evidence boundary" data-tree-zh="证据边界"></a> **Evidence boundary:** repository audits verify committed contracts and artifacts, not external datasets or hardware deployment

## Research loop

For every route: freeze the question → choose one baseline → run the minimum path → retain raw artifacts → analyze failures → change one variable → rerun fixed evaluation → promote only when the declared gate passes.

The canonical route data lives in [`curriculum/research-routes/manifest.json`](../../curriculum/research-routes/manifest.json). Pipeline evidence status lives separately in [`curriculum/pipelines/manifest.json`](../../curriculum/pipelines/manifest.json).
