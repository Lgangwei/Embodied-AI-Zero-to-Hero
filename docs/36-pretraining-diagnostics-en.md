# Pre-training lab · Which change actually helped?

[Back to lesson 36](36-vla-pretraining-en.md) · [简体中文](36-pretraining-diagnostics.md) · [Watch the 4D arm deploy](35-vla-training-action-en.md)

The gripper moves left when asked for teal. Did it understand the instruction, or was teal always on the left? Both policies can score the same on a validation set. **Choose a test that separates the explanations before adding another training run.**

| Symptom | First experiment |
| --- | --- |
| Validation looks excellent, a new room fails | [Leakage](#split) · [Sampling](#mix) |
| Wrong sign, wrong distance, or one frame behind | [Clocks and labels](#clock) · [Action encoding](#action) |
| Covering the block or changing the instruction has no effect | [Vision](#vision) · [Fusion](#fusion) |
| Loss stalls or weights stay fixed | [Mask and loss](#mask) · [Gradients and AdamW](#update) |
| Multi-GPU results change, throughput falls or memory runs out | [Batch and synchronization](#batch) · [Precision and memory](#scale) |
| Two runs trade wins. Which checkpoint should stay? | [Acceptance and restoration](#select) · [Runnable counterexample](#exercise) |

Lesson 36 trains a single-step classifier in the browser using AdamW. The timestamp, action chunk, multi-GPU and performance exercises extend the reasoning to larger projects. Calculations use illustrative values given in each example.

## Isolate one error before changing the model

Positive X points right. Blocks sit at −50 and +30 mm. The tool starts at −10 mm. Each move is limited to 40 mm. Class order is left, hold, right.

| Hold fixed | Change only | Expected response | First place to check |
| --- | --- | --- | --- |
| Teal left, orange right, tool centred | Request orange instead of teal | −40 to +40 mm | Text input, target word, fusion mask |
| Teal request, tool centred | Swap the block colours | −40 to +40 mm | Pixels, patch positions, visual features |
| Teal right, teal request | Move the tool above the right block | +40 to 0 mm | State vector, units, hold class |
| Blocks, tool and request | Replace the background | Same label | Background shortcuts, split overlap |

Save the inputs, correct labels, three probabilities and decoded millimetres. If two cases that need different answers have identical processed inputs, fix preprocessing first. A larger network cannot recover the missing distinction.

<a id="split"></a>

## 1 · Find duplicates before making windows

An episode runs from reset to success, failure or timeout. Assign identifiers to source recordings, demonstrators, scenes, robots and episodes. Neighbouring windows can share most frames. Randomly splitting frames can put near-identical examples on both sides.

1. Hash original files to catch exact copies. Retrieve near neighbours using perceptual hashes or image features from the start, middle and end. Check the time interval and action trace before merging re-encoded or cropped candidates.
2. Keep clips from one recording in one group. Split groups into training, validation and test, then construct windows independently. To measure transfer to a new kitchen, group by kitchen. An episode split alone can reuse the background. See [group isolation with GroupKFold](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupKFold.html).
3. Fit state means, variances and action quantiles on the training split alone. Save the manifest and statistics version. Check for overlapping groups and inspect the closest cross-split neighbours.

Two nearly identical images may ask for opposite colours. Retain that language contrast within the same split. If removing leakage lowers validation scores, re-establish the baseline on the corrected split.

<a id="mix"></a>

## 2 · Why can more data hurt a rare action?

Two sources contain 900 and 100 usable windows. Uniform window sampling draws 90 and 10 examples in expectation per 100 draws. If the second source contains rare releases, first count how many reach the optimizer.

**Change only the sampler.** Choose a source with probability `pᵢ ∝ nᵢ^α`, then sample a window uniformly with replacement inside it. At α = 1 the expected mix is 90∶10. At 0.5 the weights become 30∶10, giving 75∶25. At 0 the mix is 50∶50. Here nᵢ counts windows. Counting episodes would change the influence of long demonstrations.

Fix the number of draws, augmentations and model. Report unique episodes covered, repeated draws, release recall and common-action errors per source. If rare training examples improve but held-out episodes deteriorate, check repetition before raising the rare source weight. Try less oversampling or collect a wider variety of releases.

<details markdown="block">
<summary>What if two robots both log an action called x?</summary>

Robot A logs a +0.04 m base-frame displacement. Robot B logs a +0.20 m/s tool-frame velocity. At constant velocity and orientation over 0.1 s, B moves 20 mm. If the tool axis points directly opposite the base axis, the base-frame increment is −20 mm.

Distinguish commands from measured motion. Align units, intervals, frames, signs and gripper conventions. Rotate a displacement vector. A point also needs translation. Joint targets require robot-specific kinematics. Where conversion is ambiguous, preserve an embodiment identifier, separate heads or valid-channel masks. A missing gripper signal must not become a valid zero command.

See [Open X-Embodiment](https://arxiv.org/abs/2310.08864) and [OpenVLA section 3.3 and Appendix A](https://arxiv.org/html/2406.09246v1#S3.SS3) for empirical choices. The sampling ratios above are an exercise.

</details>

<a id="clock"></a>

## 3 · Align capture, arrival and command time

Map camera and control clocks to one reference. Reconstruct what the policy could read at the 100 ms decision.

| Frame | Captured | Arrived | Available at 100 ms? |
| --- | --- | --- | --- |
| A | 90 ms | 105 ms | No |
| B | 80 ms | 95 ms | Yes |

Remove frames that had not arrived, then choose the most recently captured remaining frame, B. Its age is `100 − 80 = 20 ms`. Using capture time alone leaks A. Align the label to the command or future window specified by the task. A delayed position measurement does not necessarily represent the issued command.

Plot commands, action timestamps, observation ages and joint responses together. Measure missing frames and median and 95th-percentile age per camera. On training data only, test a one-frame shift in either direction. If failures cluster at rapid turns, inspect synchronization, queues and exposure times. A gain from a future frame is a leakage warning.

[Scrub through frames A and B](step-lab-en.md#episode-causal-alignment) · [Trajectory and window construction in Chinese](21-vla-dataset-organization.md)

<a id="vision"></a>

## 4 · What survived visual encoding?

Lesson 36 divides an 8×8 RGB image into four 4×4 patches. Each patch contains 48 numbers. A biased linear map to width 8 uses `48 × 8 + 8 = 392` shared parameters for all four patches. See [ViT patch encoding](https://arxiv.org/abs/2010.11929).

1. **Inspect actual inputs.** Undo normalization on a batch and draw patch boundaries. Check for swapped colour channels, missing targets after cropping, and horizontal flips with unchanged action labels.
2. **Train a frozen-feature probe.** Hold the visual network fixed. Fit a small linear classifier on training features to predict whether teal is on the left. Evaluate on independent scenes against a majority-class baseline. If average pooling hides location, try concatenating features in patch order. This tests whether pooling discarded the signal.
3. **Change one factor.** If small targets dominate errors, compare crops first. Then test finer patches alone. With 2×2 patches the 8×8 image has 16 positions. A visual attention head's score matrix grows from 4×4 to 16×16, a 16-fold increase in entries. Measure actual memory and runtime separately.

A good probe with poor actions points toward fusion or readout. A weak probe may simply fail to read a nonlinear signal. Try another readout before unfreezing visual layers.

<a id="fusion"></a>

## 5 · Does fusion use the instruction?

The projector matches visual features to the language backbone's input width. Even an 8-to-8 biased layer has 72 parameters that can remix features. Compatible shapes alone give no evidence of semantic alignment.

**Trace a controlled instruction swap.** Hold image and gripper state fixed. Record token IDs, word vectors, the hidden vector at the action readout and the three raw scores. If IDs coincide, check tokenization and truncation. If embeddings differ but the readout is identical, draw the visibility mask and check whether the readout can see the instruction. If the vector changes but the class stays fixed, examine probability margins and the head.

<details markdown="block">
<summary>Head only, projector, LoRA or visual layers?</summary>

- **Read out existing features.** From the same pretrained checkpoint, compare head-only training with also training the projector. An 8-to-3 head has `8 × 3 + 3 = 27` parameters. Freezing a random backbone provides a negative control for transfer.
- **Test limited adaptation.** Rank-2 LoRA on one 8×8 weight adds two trainable matrices with `8 × 2 + 2 × 8 = 32` parameters while freezing the original matrix. Verify target layers, rank, scaling and gradients. [LoRA](https://arxiv.org/abs/2106.09685)
- **Decide whether to adapt vision.** With the same data and amount of valid supervision, unfreeze the last visual block, then compare a wider scope. Check position probing, paired instruction accuracy and previous tasks. If old tasks regress, revert to a smaller scope and separately test a lower backbone learning rate. See the model-specific [vision encoder ablation in OpenVLA section 3.4](https://arxiv.org/html/2406.09246v1#S3.SS4).

An attention map suggests hypotheses. Swap words under a fixed image and check whether the action changes in the required direction.

</details>

<a id="action"></a>

## 6 · Discrete or continuous actions?

| Candidate | When to try it | Measure first | Failure and next test |
| --- | --- | --- | --- |
| Classes or bins with cross-entropy | Few distinct actions or a token prediction interface | Round-trip error, clipping rate, class recall | Adjacent-bin misses may be physically small. Check tolerances. |
| Continuous L1, squared error or Huber | One dominant route per condition | Per-axis errors, tail errors, endpoint bias | Squared loss may average incompatible routes through an obstacle. |
| Diffusion or flow-based action chunks | Multiple feasible trajectories | Feasibility and success across repeated samples, inference latency | More iterations may miss a deadline. Compare under equal time budgets. |

Divide [−40, +40] mm into eight equal bins. Each is 10 mm wide. Bin-centre decoding produces at most 5 mm error inside the interval. A true zero may decode to ±5 mm. Add a hold class or make zero a reconstruction value if exact stopping matters. Lesson 36 uses three exact commands, so this eight-bin bound does not describe its outputs.

Round-trip validation labels before running a model. If encoding alone exceeds tolerance, redesign the representation. When using quantile bounds, report clipping frequency and tail error separately. The 5 mm bound excludes out-of-range samples. [OpenVLA action tokenization](https://arxiv.org/html/2406.09246v1#S3.SS2) · [Diffusion Policy](https://arxiv.org/abs/2303.04137) · [Action generation lesson in Chinese](33-il-action-generation.md)

<a id="mask"></a>

## 7 · Which outputs receive supervision?

Attention masks control what each position can read. Loss masks select outputs to score. For next-token prediction, align one input row with targets shifted by one and check for a shift already applied inside the model. A classifier reading the last position takes the class for that example.

- **One target.** Three zero scores give probabilities of 1/3. For a right move the loss is `−ln(1/3) ≈ 1.099`. The gradient with respect to left, hold and right scores is `[1/3, 1/3, −2/3]`. A small descent step directly on the scores should raise the right score.
- **One padded chunk.** With losses `[0.2, 0.6, 8, 9]` and mask `[1, 1, 0, 0]`, the valid average is `0.8 / 2 = 0.4`. Replacing either padded loss with another finite value must leave the result unchanged. No class weighting is applied.
- **No valid targets.** If the entire update has none, skip the optimizer and update-based scheduler and debug window construction. In a distributed run, count valid positions globally before deciding to skip.

For joint language and action objectives, log each numerator, denominator, weight and gradient norm on shared layers. If only text improves, check that action supervision survives masking before comparing loss weights on fixed samples. [PyTorch cross-entropy and ignored indices](https://docs.pytorch.org/docs/stable/generated/torch.nn.CrossEntropyLoss.html)

<a id="update"></a>

## 8 · Trace a gradient into a weight

Take a tiny batch without conflicting labels. Turn off random augmentation and repeat it in fixed order. For vision, projection, language and action layers, record the trainable parameter count, gradient norm and actual weight change. Memorizing this batch can rule out some wiring errors. Transfer still requires independent evaluation.

In lesson 36, start two runs from the same random initialization. Train the full network in one and the head alone in the other. The former allows 1,859 parameters to change and the latter only 27. In head-only mode the browser can still compute backbone gradients, but the backbone weight changes should be zero. This is why we log gradients and actual updates separately.

| Observation | Likely places to look | Next check |
| --- | --- | --- |
| An expected gradient is `None` | Frozen layer, unused branch or disconnected graph | Trace back from the loss and inspect accidental `detach` calls |
| Gradients exist but weights stay fixed | Optimizer group omitted, zero learning rate, skipped step | Log parameter groups, actual learning rates and successful updates |
| Gradients remain zero | No valid labels, saturation or constant input | Reproduce the known head gradient above, then trace toward earlier layers |
| A value becomes non-finite | Overflow, division by zero or invalid data | Save the batch and replay in full precision before changing the learning rate |

<details markdown="block">
<summary>Trace one parameter through AdamW, warmup and gradient clipping</summary>

Start with parameter θ = 1, gradient g = 0.2 and both moment estimates at zero. For easy arithmetic use β₁ = 0.9, β₂ = 0.999, learning rate η = 0.01, weight decay λ = 0.1 and ε = 10⁻⁸.

1. The first moment smooths the direction, `m = 0.9 × 0 + 0.1 × 0.2 = 0.02`. The second tracks squared gradients, `v = 0.999 × 0 + 0.001 × 0.2² = 0.00004`.
2. Correct the initial bias on the first step, `m̂ = m / (1 − β₁) = 0.2` and `v̂ = v / (1 − β₂) = 0.04`.
3. Apply weight decay independently, then subtract the adaptive update. This gives `θ_new = (1 − ηλ)θ − ηm̂ / (√v̂ + ε) ≈ 0.989`. Decay stays out of the moment estimates. [AdamW paper](https://arxiv.org/abs/1711.05101) · [PyTorch update equations](https://docs.pytorch.org/docs/stable/generated/torch.optim.AdamW.html)

**Warmup experiment.** If early updates are unstable, rule out bad samples first. Compare starting at peak learning rate with ramping over the first 100 successful updates using `ηₖ = η_peak × k / 100` for k from 1 to 100. Keep the subsequent decay identical. Log each layer's `update norm / (weight norm + ε)`, skipped steps and fixed validation results. If both runs are stable and warmup consistently delays improvement, omit it. Reconsider its duration whenever the update budget changes. [Large-batch warmup experiments](https://arxiv.org/abs/1706.02677)

**Clipping experiment.** With global gradient norm 5 and an illustrative limit of 2, scale every gradient by 2/5. Record norms before clipping and how often it triggers. If almost every step clips, check normalization and loss scales first. The final AdamW parameter change need not shrink by 2/5.

</details>

<a id="batch"></a>

## 9 · When can multi-GPU averaging change the objective?

With synchronous data parallelism, four examples per device, two devices and three rounds of accumulation give `4 × 2 × 3 = 24` examples per full update. Also count valid action positions in those examples.

**Work through a counterexample.** Device A has one valid position with total loss 1. Device B has three with total loss 9. Averaging local means gives `(1 + 3) / 2 = 2`. Equal weight per valid position instead gives `(1 + 9) / 4 = 2.5`.

<details markdown="block">
<summary>How should standard DDP normalize this loss?</summary>

DistributedDataParallel (DDP) averages gradients across processes by default. Compute the global count N of valid positions over all processes and accumulation rounds for this update. Let R be the process count. Multiply each local loss **sum** by `R / N` before backpropagation. DDP averaging cancels R. Dividing again by the number of accumulation rounds would shrink the gradient twice.

Here the two processes backpropagate losses of `1 × 2 / 4` and `9 × 2 / 4`, averaging to 2.5. Compare gradients against one device processing the same batch with stochastic layers disabled. Allow for floating-point reduction differences. Derive the denominator again if episodes should contribute equally or the trainer already applies another reduction.

If one process has no labels but global N is positive, it must still participate in synchronization. A zero loss connected to the graph can do this. During accumulation, wrap both forward and backward passes of earlier rounds in `no_sync()` and synchronize the final round. See [PyTorch DDP averaging and no_sync](https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html).

</details>

<a id="scale"></a>

## 10 · Where do time and memory go?

Warm up on a fixed data segment. Time the input wait, forward pass, backward pass, synchronization and optimizer for a full update. CUDA runs asynchronously, so use GPU events or synchronization at timing boundaries. Report peak memory and valid action positions per second. Samples per second can hide lost labels. [PyTorch performance guide](https://docs.pytorch.org/tutorials/recipes/recipes/tuning_guide.html)

| Bottleneck | Change one variable | Decide what to keep |
| --- | --- | --- |
| GPU waits for data | Vary DataLoader worker count, then test prefetching separately | Check wait time, host memory and duplicate samples |
| Long sequences consume activation memory | Reduce microbatch size while increasing accumulation, or test activation checkpointing separately | Compare peak memory, recomputation time and gradient agreement |
| Parameters, gradients and optimizer states dominate | Try Fully Sharded Data Parallel (FSDP) | Record per-device peaks, communication cost and recovery success |
| Low precision is faster but occasionally overflows | Compare FP32 with automatic mixed precision (AMP) on one batch | Find the first non-finite value, skipped steps and validation changes |

One million trainable parameters with FP32 weights, gradients and two Adam moments use `1,000,000 × 4 × 4 = 16 MB`, about 15.26 MiB. Activations, temporary buffers and extra copies are separate. Activation checkpointing saves intermediate storage by recomputing values. FSDP distributes model states. Choose based on what caused the peak. [Activation checkpointing](https://docs.pytorch.org/docs/stable/checkpoint.html) · [FSDP2 tutorial](https://docs.pytorch.org/tutorials/intermediate/FSDP_tutorial.html)

**FP16 accumulation order.** When using gradient scaling, hold the scale constant for the effective batch. Finish all microbatch backward passes. Unscale once for the optimizer, inspect and clip gradients, then call the scaler's step and update. If overflow skips the optimizer step, a learning-rate schedule based on successful updates must wait too. [PyTorch AMP examples](https://docs.pytorch.org/docs/stable/notes/amp_examples.html)

<a id="select"></a>

## 11 · Which checkpoint should stay?

1. **Choose criteria in advance.** For example, maximize paired instruction accuracy on unseen backgrounds while protecting hold recall, prior-task success and latency. Define tolerable regressions from task requirements. Fix initial states, splits and evaluation budgets.
2. **Check independent validation data.** Break down results by robot, speed, scene and class. Report counts and denominators. Compare models on paired scenes and repeat with multiple training seeds. For a bootstrap interval on the difference, resample whole independent scenes or episodes with the same indices for both models. Treating adjacent frames as independent exaggerates evidence. [Paired bootstrap](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html)
3. **Test closed-loop behaviour.** Start both policies from the same state and move the block mid-trial. Record endpoint error, task success, timeouts, interventions and inference latency. Offline evaluation follows expert states. A deployed policy visits states caused by its own actions. If small deviations prevent recovery, inspect state coverage and recovery demonstrations. [Motivation for DAgger](https://proceedings.mlr.press/v15/ross11a.html)
4. **Select on validation results.** Keep a change when the main metric improves and constraints pass. If evidence is inconclusive, add independent scenes or retain the simpler baseline. Open the held-out test set for final reporting only after selection. Repeated tuning on it compromises independence.

<details markdown="block">
<summary>What does a restart need, and how can you verify it?</summary>

At an update boundary save model, optimizer, scheduler, mixed-precision scaler, successful update count, random states, sampling progress, dataset version and split manifest. Include tokenizer, image transforms, class order, normalization statistics, units, code version and configuration. Use matching preprocessing and decoding at inference.

Run an interruption test. A trains for two steps continuously. B saves after step one, restarts and takes the next step. Under the same software and hardware, compare second-batch IDs, augmentations, learning rate, loss and parameter changes in that order. If IDs diverge, inspect sampling and prefetching. Matching IDs with different learning rates point to scheduler state. Loading the model alone tests just one part. [PyTorch saving and loading](https://docs.pytorch.org/tutorials/beginner/saving_loading_models.html)

</details>

<a id="exercise"></a>

## Exercise · Same accuracy, different use of language

Run this in Python 3 with the standard library. The gripper starts centred in each of four scenes. Each row contains the horizontal moves for the teal and orange requests. These predictions are constructed to test the scoring method.

```python
from math import isclose, log

# Each row is one scene. Columns are the teal and orange requests.
truth = [(-40, 40), (40, -40), (-40, 40), (40, -40)]
model_a = [(-40, -40), (40, 40), (-40, -40), (40, 40)]
model_b = [(-40, 40), (40, -40), (40, -40), (-40, 40)]

def scores(pred):
    assert len(pred) == len(truth) and all(len(p) == 2 for p in pred)
    errors = [abs(a - b) for p, y in zip(pred, truth) for a, b in zip(p, y)]
    acc = errors.count(0) / len(errors)
    both = sum(p == y for p, y in zip(pred, truth)) / len(truth)
    changed = sum(a != b for a, b in pred) / len(truth)
    return acc, both, changed, sum(errors) / len(errors)

assert scores(model_a) == (0.5, 0.0, 0.0, 40.0)
assert scores(model_b) == (0.5, 0.5, 1.0, 40.0)
assert isclose(-log(1 / 3), 1.0986122886681098)
assert isclose((0.2 + 0.6) / 2, 0.4)
assert isclose((1 - 0.01 * 0.1) - 0.01 * 0.2 / (0.2 + 1e-8), 0.989, abs_tol=1e-8)
print("accuracy, paired success, change rate, MAE (mm)")
print("A", scores(model_a))
print("B", scores(model_b))
```

<details markdown="block">
<summary>Predict the result before opening</summary>

A and B each score 4/8 on individual requests with mean absolute error 40 mm. A never changes its action with the instruction and gets 0/4 pairs right. B always changes actions but gets only 2/4 pairs right. Score **whether the action changes** separately from **whether it changes correctly**.

These four pairs only test opposite movements. Add cases requiring a hold when already aligned and cases where changing the background should preserve the command. For hold recall, divide correct holds by all true hold cases.

</details>

[Return to lesson 36](36-vla-pretraining-en.md) · [Compare weights and feedback in 4D](35-vla-training-action-en.md)
