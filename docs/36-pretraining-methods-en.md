# Pretraining methods · Where do the targets come from?

[← Lesson 36 lab](36-vla-pretraining-en.md) · [简体中文](36-pretraining-methods.md) · [4D robot arm](35-vla-training-action-en.md)

Put a teal block to the right of the gripper and an orange one to its left. Ask the robot to pick up the teal block. Suppose the model can say “the teal block is on the right.” What data would tell it how far the gripper should move next?

Start with the **supervision signal**, the answer available for checking a prediction during training. The same photo of the table can support four different questions.

| Available data | Question | Start here | What else will the robot need? |
| --- | --- | --- | --- |
| Images only | What was behind a hidden patch? | [MAE and DINOv2](#vision) | A link between pixels and the word “teal” |
| Images and captions | Which caption fits this image? | [CLIP and SigLIP](#pairs) | Precise positions and motion magnitudes |
| Images, questions and answers | Which side of the gripper is the teal block on? | [LLaVA](#vlm) | Motion units and a control interface |
| Observations, commands and demonstrated actions | What should happen next given what we know now? | [OpenVLA, FAST, π₀.₅ and MR0](#policy) | Closed-loop tests and platform adaptation |

These are options. You can reuse a trained image encoder or combine several objectives in one run. Numerical examples below are for practice. Settings from the papers are identified separately. All logarithms use base e.

<a id="vision"></a>

## 1 · What can a network learn about space from images alone?

### MAE · Recover missing pixels

Split a tabletop image into 16 non-overlapping patches. Hide 12 at random, a mask ratio of 75%. Could you use the edges and colors in the four remaining patches to fill in the gaps?

1. The **vision encoder** processes only the four visible patches. A shared projection maps the pixels of each patch to a vector. Positional embeddings preserve where the patches sit in the image.
2. A **lightweight decoder** receives the visible features, fills the gaps with a learned mask vector, adds positional information and predicts pixel values.
3. **Score only the hidden patches.** The original image supplies the targets without human-drawn boxes. The loss sends gradients through the decoder to the encoder.
4. For **transfer**, usually keep the encoder and discard the reconstruction decoder. The downstream task still needs a prediction head. [MAE §3, Fig. 1 and Table 1d](https://arxiv.org/pdf/2111.06377#page=3)

<details markdown="block">
<summary>Calculate a loss and gradient, then choose a mask ratio</summary>

Represent one hidden patch by two brightness values. The target is `[0.2, 0.8]` and the prediction is `[0.4, 0.5]`. Here we use brightness directly. The paper also studies within-patch normalization.

- The errors are `+0.2` and `−0.3`. Mean squared error is `(0.2² + 0.3²) / 2 = 0.065`.
- The derivative with respect to each prediction is `2 × error / 2`, giving an output gradient of `[+0.2, −0.3]`. Gradient descent favors lowering the first prediction and raising the second. The chain rule carries these gradients back to the weights.
- Compare 50% and 75% masking under the same training budget. Evaluate reconstruction with the same mask distribution. Then freeze both encoders and train equal-sized linear probes on the same small labeled set to predict the block center. If reconstruction improves while center error rises, check how many hidden pixels belong to small objects versus the background.

</details>

### DINOv2 · Let another network supply feature targets

To encourage similar representations across different crop sizes, compare different crops of the same image. A **prototype** here is a learned reference point in feature space. Its index has no preset color meaning.

| Objective | Student input or output | Teacher target | Comparison |
| --- | --- | --- | --- |
| Image-level DINO | Summary vector from one crop | Distribution from the teacher head on a different crop | Cross-entropy between prototype distributions |
| Patch-level iBOT | Outputs at masked positions | Teacher distributions for corresponding visible patches | Cross-entropy at matching positions |

During self-supervised training of the large model, the student encoder and its projection heads receive gradients. Gradients stop at the teacher targets. An exponential moving average of the student weights updates the teacher. The paper also uses distribution balancing and feature regularization. When distilling the trained large model into a smaller student, the large teacher can stay fixed. [DINOv2 §§4–5 and appendix on teacher updates](https://arxiv.org/pdf/2304.07193#page=5)

<details markdown="block">
<summary>How can the teacher change without backpropagation?</summary>

Suppose the teacher assigns two prototypes probabilities `[0.8, 0.2]` and the student predicts `[0.5, 0.5]`. Cross-entropy is `−0.8 ln(0.5) − 0.2 ln(0.5) ≈ 0.693`. Even a perfect match gives about 0.500 because the teacher distribution itself carries uncertainty.

Let one teacher weight start at 2. After a student update the matching student weight is 3. With a moving-average coefficient of 0.9, the new teacher weight is `0.9 × 2 + 0.1 × 3 = 2.1`. This numerical average requires no teacher gradient.

Try images of several different objects. Nearly identical features for all of them suggest possible representation collapse, even if teacher and student agree. Measure correspondence errors across views and check how often crops remove the whole target.

</details>

<a id="pairs"></a>

## 2 · How does “teal” become associated with an image?

In [CLIP, Fig. 3](https://arxiv.org/pdf/2103.00020#page=5), separate image and text encoders produce vectors. Each branch applies a linear projection and normalizes its vector to unit length. A learned scale multiplies their dot product to give a pair score. With two encoders, candidate text vectors can be computed in advance.

Take two crops showing one block each and two descriptions. Suppose the model gives these **scaled scores**. Rows represent images, columns represent text and the diagonal contains the correct pairs.

| Image | “Teal block” | “Orange block” |
| --- | ---: | ---: |
| Teal crop | 2 | 0 |
| Orange crop | 1 | 3 |

**CLIP chooses a match among candidates.** A softmax over row one gives the correct caption probability `exp(2) / (exp(2) + exp(0)) ≈ 0.881`. In the other direction, compare the two images in column one. The correct image probability is `exp(2) / (exp(2) + exp(1)) ≈ 0.731`. Training uses both directions.

**SigLIP judges each pair independently.** Each score goes through a sigmoid. Both scores in the first row can be high because the probabilities need not sum to one. Negative pairs still matter. The model learns a scale and a bias. Pair losses can be accumulated in blocks. [SigLIP §§3.2–3.3, Algorithm 1](https://arxiv.org/pdf/2303.15343#page=3)

<details markdown="block">
<summary>Compute both losses from the same scores and inspect a hard negative</summary>

- **CLIP** gives correct-match probabilities of about 0.881 and 0.953 for row two and column two. Average the negative logarithms of the four correct probabilities to get about 0.154.
- **SigLIP** treats this table as the final scores including bias. Use `y = +1` for a match and `y = −1` for a mismatch. The loss per pair is `ln(1 + exp(−y × score))`. In row order the terms are 0.127, 0.693, 1.313 and 0.049. Divide their sum by the number of images, 2, as in the paper. The result is about 1.091.
- The orange crop paired with “teal block” scores 1 despite being wrong, giving the largest pair penalty. The normalization differs between objectives, so the raw losses 0.154 and 1.091 cannot rank the methods.

</details>

**What should you change and measure?** In joint training, both encoders, their projections and the relevant logit parameters can receive gradients. If you freeze a reused vision encoder, you can still train the text side and the projections. To compare losses, hold the freezing policy, batch size and data fixed. When both colors appear in the full image, “an orange block is present” may also be true. Audit negatives first. Then measure top-one retrieval separately on pairs that differ only in color or only in left–right position.

<a id="vlm"></a>

## 3 · How can a language model read positions in an image?

Ask “Which side of the gripper is the teal block on?” Answering “right” requires spatial information. The original [LLaVA §§4.1–4.2, Eq. 3 and Table 2](https://arxiv.org/pdf/2304.08485#page=4) offers a compact example.

```text
Image    → vision encoder → patch vectors → projection W ─┐
Question → tokenizer      → text embeddings ──────────────┴→ language model → answer tokens
```

The projector maps visual features to the language model's input width. Suppose four visual positions each have three features. Projecting to width five takes a `3 × 5` matrix shared across positions. Ignoring bias, that gives 15 parameters and `4 × 5 = 20` activation values per example.

| Original LLaVA stage | Vision encoder | Projector | Language model | Supervision |
| --- | --- | --- | --- | --- |
| Image–text feature alignment | Frozen | Updated | Frozen | Generate a caption |
| Visual instruction tuning | Frozen | Updated | Updated | Assistant replies and end positions |

<details markdown="block">
<summary>How does the loss reach the projector through a frozen language model?</summary>

Simplify one channel to `h = 2w`, a frozen layer `s = 3h` and a loss `L = (s − 1)² / 2`. At w = 0, s = 0. The gradient with respect to w is `(0 − 1) × 3 × 2 = −6`. The coefficient 3 stays fixed while the input derivative still passes through it. Detaching the graph after the projector would block this update to w.

Record gradients and weight changes across one step. Frozen weights should stay unchanged. If the projector also has no gradient, check for a detached graph or a loss mask that excludes every answer token. If it has gradients but stays unchanged, check its optimizer group.

</details>

**How do you spot a language shortcut?** Keep the question fixed and swap the blocks. Then keep the image fixed and change “teal” to “orange.” Measure the fraction of pairs where both answers are correct. If a new image never changes the answer, inspect the image input and projection path before unfreezing more layers.

<a id="policy"></a>

## 4 · From answering questions to issuing actions

### OpenVLA · Predict a displacement as a token

At each decision point, keep the image and instruction available then and use the demonstrated action as the label. The original [OpenVLA, Fig. 2 and §§3.1–3.4](https://arxiv.org/html/2406.09246v1#S3) concatenates corresponding DINOv2 and SigLIP patch features along the channel dimension. A two-layer MLP projects them into Llama 2. VLA training also tunes the vision encoder. Cross-entropy is applied directly to action tokens and gradients can travel back into the vision branch.

The paper uses 256 bins per action dimension over the range between its first and 99th training percentiles. Start with four bins for a hand calculation.

<details markdown="block">
<summary>Encode +12 mm and calculate the decoding error</summary>

Choose a teaching range of `[−40, +40] mm`. Four equal-width bins have centers at `−30, −10, +10, +30 mm`. The displacement +12 mm falls in `[0, 20)`, index 2 when counting from zero. Decoding to the center gives a target of +10 mm, 2 mm short.

Suppose the four probabilities are `[0.1, 0.1, 0.6, 0.2]`. Cross-entropy for the correct bin is `−ln(0.6) ≈ 0.511`. Even the correct bin leaves quantization error.

First encode and decode the true labels directly. Measure error in millimeters and the fraction outside the range. If this round trip already loses too much precision, change the range, bin count or representation before training a policy. Calculate percentiles on training data alone and reuse the same statistics for validation and deployment.

</details>

### FAST · How can high-frequency commands fit into shorter sequences?

[FAST, Fig. 4 and §V-B](https://arxiv.org/html/2501.09747v1#S5) applies a discrete cosine transform (DCT) along time for each action channel, quantizes and orders the coefficients, then merges frequent sequences using byte-pair encoding (BPE). A normalized chunk `[0.2, 0.2, 0.2, 0.2]` has only a nonzero constant component. Sudden gripper closure needs more information to describe the change.

The DCT is fixed. Counts of recurring symbol pairs guide BPE vocabulary learning. Quantization loses information. BPE can recover the quantized sequence exactly. Compare tokens per chunk, gripper closure timing error and reconstructed trajectory error. If compression shifts contact timing, try finer coefficient quantization and recheck inference latency.

### π₀.₅ and MR0 · When does training for continuous actions start?

| Paper | During pretraining | How continuous control enters |
| --- | --- | --- |
| [π₀.₅, Fig. 3 and §§IV-C–D](https://arxiv.org/html/2504.16054v1#S4) | Start from a vision–language model and train with image–text, subtask and discrete action targets | Post-training adds a randomly initialized action expert and jointly optimizes token prediction and flow matching |
| [MR0 §3.2, Eqs. 5–6](https://arxiv.org/html/2611.08577v1#S3.SS2) | Jointly learn FAST actions and visual question answering, updating the backbone and expanded token embeddings | Mid-training keeps the backbone trainable and adds a continuous action head. It predicts clean actions, converts them to velocities for the loss and masks invalid channels |

<details markdown="block">
<summary>How do sampling, loss weights and gradient contributions differ?</summary>

Each MR0 pretraining step takes one robot batch and one image–text batch. Equation 5 weights action loss by 1 and image–text loss by 0.1. For batch losses of 0.8 and 2, the total is `0.8 + 0.1 × 2 = 1.0`.

Suppose one shared weight receives raw gradients of +0.3 and −2. The weighted sum is `0.3 − 0.2 = 0.1`. The image–text term accounts for 20% of the loss yet cancels two thirds of the action gradient. To check for interference, record both gradient norms and the angle between them on the same shared parameters. Validate instruction understanding and action error separately.

</details>

## 5 · Exercise · Locate the failure before choosing an algorithm

On held-out scenes, the model answers color and left–right questions correctly and scores high on action tokens. Yet the gripper always moves the wrong way. Should you add training data, deepen the model or inspect the action interface first?

<details markdown="block">
<summary>Trace where the direction changes</summary>

1. Take a rightward expert command. Encode and decode it without the model. Check signs, millimeters versus meters, and absolute positions versus increments.
2. Compare decoded predictions and expert values in the same frame. If the signs agree, inspect the camera-to-base transform and controller convention.
3. If the model already predicts the wrong sign, score left and right motions separately. Many hold commands can inflate overall accuracy. Check that horizontal image flips also transform action labels correctly.
4. Fix the scenes, initial states and execution budget. Compare direction error rate, position error and closed-loop success before and after each change. Change one thing at a time and save failures.

</details>

[Explore the network layer by layer](36-vla-pretraining-en.md) · [Open the experiment guide](36-pretraining-diagnostics-en.md) · [Compare three action generators (Chinese)](33-il-action-generation.md) · [Check feedback in the 4D scene](35-vla-training-action-en.md)
