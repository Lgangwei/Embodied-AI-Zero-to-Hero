---
hide:
  - navigation
  - toc
---

# From training to robot actions

<div class="train-intro" markdown="block">

**Pick up the teal block.** Watch the policy select a target and learn a displacement. When the block moves, will the next command change? [简体中文](35-vla-training-action.md) · [4D lessons](step-lab-en.md) · [Pre-training lab](36-vla-pretraining-en.md)

</div>

<div class="train-lab" data-training-action lang="en"></div>

<div class="train-poster" markdown="block">

[![From a paired image and instruction to a closed-loop grasp](assets/vla-training-action.gif)](https://lgangwei.github.io/Embodied-AI-Zero-to-Hero/35-vla-training-action-en/)

[Open the interactive 4D lesson](https://lgangwei.github.io/Embodied-AI-Zero-to-Hero/35-vla-training-action-en/)

</div>

Drag the scene to orbit. The timeline is a teaching sequence. Training updates, generation iterations and control intervals have separate clocks. This exercise computes two scalar weights and ideal arm kinematics from known object coordinates. It uses no trained VLA checkpoint, force model or physical hardware.

## Try the three outcomes

Set the shift to +30 mm. Select an outcome, then choose **Replay deployment**. The blue dot is the tool centre point (TCP) between the pads. The amber ring marks the planned horizontal endpoint and the teal outline identifies the object.

| Loaded checkpoint | Observe again? | Two horizontal moves | Final gap |
| --- | --- | --- | --- |
| Mid-trained | Yes | 30 + 60 mm | 40 mm, hold |
| Post-trained | No | 50 + 50 mm | 30 mm, hold |
| Post-trained | Yes | 50 + 80 mm | 0 mm, descend |

Rows one and three change only the checkpoint. Rows two and three change only feedback. The training sequence always shows all updates. The checkpoint selector determines which saved weight is used at deployment.

## 1 · Where does the ability come from?

Weights persist when the observation changes. Features encode a particular input. An action represents a command to be decoded under a specific convention. A new observation can change the next action even when all weights stay fixed.

| Stage | Data and signal | What to check |
| --- | --- | --- |
| Pre-training | Broad image–text pairs and sometimes robot trajectories. Predict text, pairings or action tokens. | Can it select the right object with different wording or backgrounds? |
| Mid-training | Optional bridge to the target domain. Examples include multi-robot demonstrations with continuous actions or spatial supervision. | What transfers to held-out tasks or embodiments? |
| Post-training | Task demonstrations, human corrections, preferences or rewards | Under matched initial conditions, do closed-loop error, interventions and task success change? |

Authors divide these stages differently. Continued pre-training describes learning further from an existing checkpoint. Fine-tuning describes adapting existing weights. LoRA describes a parameter-efficient way to do so. Post-training can include supervised imitation or reinforcement learning.

### Pre-training · select a candidate

[Trace ten operations, then update 1,859 parameters →](36-vla-pretraining-en.md)

The toy task supplies two object candidates. For the instruction “teal block”, assign logit φ to teal and 0 to orange. With φ = 0, both have probability 0.5.

1. Compute `P = 1 / (1 + exp(−φ))`. Teal is the labelled match.
2. Its cross-entropy loss is `−ln(P)` and the derivative is `P − 1 = −0.5`.
3. At learning rate 1, the new φ is 0.5. The probability rises to 0.622 and loss falls from 0.693 to 0.474.

The higher score now selects teal. The orange block sits at a different depth. Only the chosen block’s horizontal position enters the planner. A real vision-language model has to extract features from pixels and text. Here the matching example has no robot action head.

### Mid-training · learn a displacement

The target is at +30 mm and the TCP at −70 mm. The horizontal gap is 100 mm. Normalize the gap by 100 mm to get `r = 1`. A single weight w predicts total normalized motion `u = w × r`.

1. Two demonstrations in the same prediction window move 40 and 80 mm. Their labels are 0.4 and 0.8. At w = 0, the mean half-squared error is `(0.08 + 0.32) / 2 = 0.20`.
2. Each gradient is `(u − label) × r`. Their mean is −0.6.
3. Update `w = 0 − (−0.6) = 0.6`. The prediction becomes 60 mm and mean loss drops to 0.02. Save this checkpoint.

The example hides the reason the demonstrations differ. Squared loss fits the mean. Averaging two paths around opposite sides of an obstacle could send the robot straight into it.

### Post-training · adapt to this task

Keep φ fixed. The target demonstration covers all 100 mm, giving label 1. From w = 0.6 the new example has loss `(0.6 − 1)² / 2 = 0.08` and gradient −0.4. One update gives `w = 0.6 − (−0.4) = 1`. The predicted travel is now 100 mm.

Exact fit in one update is specific to this scalar example. The two datasets differ, so comparing their raw losses would confound the change in weights with the change in examples. Check real performance on held-out rollouts.

## 2 · What happens inside an action generator?

The training stage determines which experience updates which weights. A generator turns a new observation and those weights into a candidate action array. Select a generator and pause at **Sampling**.

The planner splits predicted travel into two increments. At w = 1 its conditional estimate is `μ = [0.5, 0.5]`. All three illustrations share this estimate to isolate the generation process. Real models can disagree.

| Method | Training signal | What this lesson shows |
| --- | --- | --- |
| [ACT](https://arxiv.org/html/2304.13705v1#S4) | Action reconstruction and latent regularization | Direct chunk output. The teaching head omits the original CVAE and temporal ensemble. |
| [Diffusion Policy](https://arxiv.org/pdf/2303.04137#page=3) | A common objective predicts added noise | Recover a noise estimate, then recombine the array at the next noise level. |
| [Flow Matching](https://arxiv.org/abs/2210.02747) | Learn an action-space vector field | Integrate an illustrative field with four Euler steps. |

For Flow, start from `[−0.8, 0.6]`. At progress τ below 1 use `v = (μ − sample) / (1 − τ)`. The first velocity is `[1.3, −0.1]`. With step size 0.25, the first component becomes `−0.8 + 0.25 × 1.3 = −0.475`.

| Iteration | Flow | Diffusion | TCP X |
| --- | --- | --- | --- |
| 0 | [−0.800, 0.600] | [−0.800, 0.600] | −70 mm |
| 1 | [−0.475, 0.575] | [−0.545, 0.692] | −70 mm |
| 2 | [−0.150, 0.550] | [−0.306, 0.714] | −70 mm |
| 3 | [0.175, 0.525] | [0.050, 0.672] | −70 mm |
| 4 | [0.500, 0.500] | [0.500, 0.500] | −70 mm |

<details markdown="block">
<summary>Reproduce the diffusion numbers</summary>

Use a [deterministic DDIM-style update](https://arxiv.org/abs/2010.02502) with cumulative signal coefficients 0.04, 0.25, 0.49, 0.81 and 1. For the current and next coefficients a and b, compute `ε̂ = (sample − √a × μ) / √(1 − a)`, then `next = √b × μ + √(1 − b) × ε̂`. For the first component, ε̂ is approximately −0.919, producing −0.545.

The illustrated predictor derives its estimate from the policy. A real noise predictor learns from noisy actions, noise levels and observations. In straight-path flow training a pair defines `Aτ = (1 − τ)ε + τA*` and velocity target `A* − ε`. The demonstration A* is unavailable at inference. Learned trajectories can curve and the four iterations here are arbitrary.

</details>

## 3 · From a number to joint motion

1. Decode 0.5 as a table-frame increment of `0.5 × 100 mm = +50 mm`. A velocity or absolute joint command would require a different interface.
2. The TCP moves from (−70, 115) to (−20, 115) mm. Y is height.
3. Inverse kinematics converts the desired position to shoulder, elbow and wrist angles. The display changes from about (105.4°, −111.3°, 6.0°) to (86.5°, −94.2°, 7.8°).
4. Real servos use feedback to track references. Here we assume perfect tracking and evaluate inverse kinematics at every interpolated tool pose.

<details markdown="block">
<summary>Reconstruct the joint angles</summary>

The shoulder is at (−196, 75) mm. The links are 155 and 168 mm. The wrist is 92 mm above the TCP. At (−20, 115) mm, the vector from the shoulder to the wrist is (176, 132) mm.

1. `cos(q₂) = (176² + 132² − 155² − 168²) / (2 × 155 × 168)`. Choose the elbow-up branch, about −94.2°.
2. `q₁ = atan2(132, 176) − atan2(168 sin(q₂), 155 + 168 cos(q₂))`.
3. `q₃ = −q₁ − q₂` keeps the jaws vertical. Only displayed values are rounded.

</details>

The block moves to +60 mm while the TCP holds at −20 mm. With feedback the new gap is 80 mm. The fixed weight w = 1 predicts a single remaining increment of 0.8. Only the observation changed. No backpropagation occurred.

The example policy handles horizontal placement. The feedback switch only governs horizontal replanning. A separate program reads the simulated positions to check alignment, descends, closes the gap from 90 to 50 mm and lifts 85 mm assuming no slip. Real grasping would also require contact, friction and collision validation.

## 4 · How do papers name these stages?

- [MR0, Figure 5 and §3.2](https://arxiv.org/html/2611.08577v1#S3.SS2) pre-trains on language and discrete actions. Mid-training adds a continuous action head across embodiments. It predicts clean chunks and converts them to velocities for the loss. Successful demonstrations and alternative correction strategies follow.
- [π₀.₅, Figure 3 and §IV](https://arxiv.org/html/2504.16054v1#S4) describes two stages. Pre-training already includes robot actions. Post-training adds an action expert and combines next-token and flow objectives.

For each paper, identify the initial checkpoint, data, loss and trainable parameters before comparing stage names.

## Predict before replaying

Choose a −30 mm shift and the post-trained checkpoint. Does the second command still travel 80 mm?

<details markdown="block">
<summary>Check your answer</summary>

The block moves to 0 mm. The first action ends at −20 mm, so the new increment is +20 mm, encoded as 0.2. With feedback disabled the old +50 mm command overshoots by 30 mm.

</details>

[Next · Action chunk handoff](34-vla-chunk-handoff-en.md) · [Back to 4D lessons](step-lab-en.md)
