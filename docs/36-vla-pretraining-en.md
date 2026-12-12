---
hide:
  - navigation
  - toc
---

# Inside VLA pre-training

<div class="pt-intro" markdown="block">

**Same picture, one word changed. Will the gripper reverse direction?** Choose **Orange** and click **Try a move**. Then click **Train to 150** and try the same instruction again. [Methods](36-pretraining-methods-en.md) · [Lab manual](36-pretraining-diagnostics-en.md) · [简体中文](36-vla-pretraining.md)

</div>

<div class="pt-lab" data-pretraining lang="en"></div>

<div class="pt-poster" markdown="block">

[![Follow ten steps from training to executing a predicted action](assets/vla-pretraining.gif)](https://lgangwei.github.io/Embodied-AI-Zero-to-Hero/36-vla-pretraining-en/)

[Open the 4D lab to rotate the network, train the model and inspect 45 parameter tensors →](https://lgangwei.github.io/Embodied-AI-Zero-to-Hero/36-vla-pretraining-en/)

</div>

**Where does the model store what it learns during pre-training?** In the weights that remain after training. Replace the action head, attach a new one to the rest of the network and train it on a few new demonstrations. If it learns more effectively than a model starting from random weights, you have evidence that the features transfer. [Jump to the transfer experiment](#transfer)

VLA stands for vision, language and action. Your browser starts with random weights and computes the forward pass, backpropagation and AdamW updates. The task uses the blocks and gripper from [lesson 35](35-vla-training-action-en.md) and teaches horizontal positioning only. The fourth dimension of the 3D scene is your progress through the computation. Drag the slider to explore it. **Play** advances the display. **Train 1** updates the weights. **Try a move** sends the prediction to an idealized robot arm. Selecting another example changes only the current observation. Reloading the page clears your training run.

<details markdown="block">
<summary>How do I read the scene? Why do the blue bars grow?</summary>

Drag the canvas or use the arrow keys to rotate the view. Press Home to reset it. The input image keeps its original colours. In feature matrices, blue means positive and orange means negative. Bar depth is scaled by the largest absolute value in that panel. H1 and H2 are attention heads. Brighter, deeper cells mean the row gives that column more weight. The dark upper triangle in the fusion block marks masked positions.

Steps 9 and 10 use the six parameter groups in the table below. Only groups enabled for updates contribute. Bar heights are scaled by the largest group norm at that step. Read the numbers to compare magnitudes across steps. Action probabilities describe the selected example. The curves cover the full datasets, with blue for training and green for validation.

</details>

## What is the network learning?

Pre-training prepares reusable parameters for later tasks. Start by asking **what provides the answer at this stage?** With photos alone, the network can predict a hidden region or align different views of the same object. With image–text pairs, it can match sentences to images. Robot trajectories supply examples of the next action. Researchers can train these skills separately or mix several kinds of data in one run.

| Available data | Training signal | A test you can run |
| --- | --- | --- |
| Images and crops | MAE reconstructs masked regions. DINOv2 learns from teacher features. | Move a small block. Can you still locate it using frozen features? |
| Images and captions | CLIP finds a match among candidates. SigLIP judges each pair independently. | Keep the background fixed and swap colour words. Does the correct match score higher? |
| Images, questions and answers | A projector connects the visual encoder to a language model that predicts the next answer token. | Cover the object in the question. Does the answer change? |
| Images, instructions, states and actions | This lab predicts three horizontal moves. The original OpenVLA predicts discrete action tokens. | Does the policy get both instructions right when you swap them? How large is the decoding error in millimetres? |

The [methods guide](36-pretraining-methods-en.md) covers objectives, positive and negative examples, freezing choices and original papers. Here we train on the last row as the source task, then switch controllers to measure what transfers. The browser skips the first three training setups and starts without a large pretrained model. A real system can start from a vision–language model and then train on a large collection of robot data, as in [OpenVLA §3](https://arxiv.org/abs/2406.09246).

<a id="weights"></a>

## Count all 1,859 parameters

A **tensor** is an array of numbers with a particular shape. A weight matrix `W` and bias `b` are learnable parameters. For a given input `X`, the layer computes the activation `XW + b`. Changing the image can change activations immediately. You choose the learning rate, number of heads and number of layers. These are hyperparameters. The optimizer also keeps running estimates of past gradients for each parameter to determine its next update.

| Step | Component and shapes | Parameter calculation | Total |
| --- | --- | --- | ---: |
| 03 | Patch embedding and visual positions, 4 × 48 → 4 × 8 | 48 × 8 + 8 + 4 × 8 | 424 |
| 04 | Vision Transformer, 4 × 8 → 4 × 8 | Two normalizations 32 + attention 288 + feed-forward 280 | 600 |
| 05 | Visual projector, 4 × 8 → 4 × 8 | 8 × 8 + 8 | 72 |
| 06 | State, vocabulary and fusion positions | 2 × 8 + 8 + 4 × 8 + 8 × 8 | 120 |
| 07 | Fusion Transformer, 8 × 8 → 8 × 8 | An independent set of 32 + 288 + 280 | 600 |
| 08 | Final-row normalization and action head, 1 × 8 → 1 × 3 | 16 + 8 × 3 + 3 | 43 |

These numbers are stored in 45 tensors. A linear layer shares its weights across rows, so count them once regardless of the number of patches or examples. **Head only** updates just `head.W` and `head.b`, a total of 27 numbers. It also freezes the final normalization layer. Splitting the image, concatenation, softmax and residual addition have no trainable parameters of their own.

## 01–03 · How does a picture become numbers?

**01 Prepare an example.** Start with the defaults for the calculations below. Use seed 41 at step zero, pick teal with teal on the right, set the gripper to −10 mm and use the upper row with the training colours. The block centres are at −50 and +30 mm. The target offset is `30 − (−10) = +40 mm`. The label specifies the next direction. A positive offset means move 40 mm right, a negative offset means move 40 mm left, and zero means hold. With an 80 mm gap the first move only covers half the distance. The network sees the image, instruction and state. The target coordinate supplies the label and guides the illustration.

Two left–right arrangements, two rows, two instructions and three starting positions give `2 × 2 × 2 × 3 = 24` combinations. Validation uses those same combinations with different block and background colours. This tests that particular colour change. New objects or cameras would need separate tests. With real data, group tasks, scenes and complete trajectories before cutting windows. See [data and timing diagnostics](36-pretraining-diagnostics-en.md).

**02 Split into patches.** Each pixel of an 8 × 8 colour image has red, green and blue channels. The orange pixel at the top left is `[1, 0.55, 0.08]`. Split the image into four 4 × 4 patches in this order — top left, top right, bottom left, bottom right. Flatten each patch row by row to get 48 numbers. The total stays at `4 × 48 = 192`. Smaller patches can preserve finer detail, but halving the side length quadruples the patch count and produces 16 times as many pairwise scores in dense attention. Record small-object localization error and peak GPU memory before changing patch size. [ViT §3](https://arxiv.org/abs/2010.11929)

**03 Embed each patch.** Compress the 48 numbers to 8 channels. Take the first row, which represents the top-left patch. Multiply its entries by the corresponding entries in the first column of `patch.W` and add all 48 products. The initial sum is 0.117574. The bias is 0 and the first entry of `vision.pos` is 0.043438. Adding these rounded values gives `0.161012 ≈ 0.161`. Repeat for all eight columns to get the first row in the scene. Swap two patches. Their contents change places while each position keeps its own position vector.

## 04 · What happens inside a Transformer block?

Think of each patch as an observer. Attention gathers information from other positions. The feed-forward network processes what each position receives. This block uses [Pre-LN](https://arxiv.org/abs/2002.04745). Each of its two branches normalizes the input first, transforms it and adds the result back to that branch's input.

1. **Normalize.** Compute the mean μ and variance σ² of the 8 entries in one row. For each entry, calculate `(x − μ) / √(σ² + 0.00001)`, multiply by the channel's gain and add its bias. Each [LayerNorm](https://arxiv.org/abs/1607.06450) has 8 gains initialized to 1 and 8 biases initialized to 0. If the vision or state branch produces unexpected values, check the raw units and the distributions before and after normalization.
2. **Form queries, keys and values.** Pass the same normalized input through three separate matrices with biases. Q describes what a position seeks, K describes how each position can be matched, and V contains what it contributes when selected. Split each 8-dimensional row into two heads of width 4. Each head combines values using `softmax(QKᵀ / √4) V`. All four positions can attend to one another in the vision block. [Attention §3.2](https://arxiv.org/abs/1706.03762)
3. **Merge heads and add the residual.** Concatenate the two 4-number outputs to get 8 numbers and mix them with the output projection O. Together Q, K, V and O have `4 × (8 × 8 + 8) = 288` parameters. Add the result to the original input to obtain `U`. This direct connection gives gradients another path back to the input.
4. **Apply the feed-forward network.** Use a second, independent normalization on `U`. A linear layer expands it to 16 dimensions. GELU applies a nonlinear transformation, then a second linear layer returns to 8 dimensions. Add the result back to `U`. GELU lets different amounts of the input through depending on its value. This lab uses the tanh approximation. The two linear layers have `(8 × 16 + 16) + (16 × 8 + 8) = 280` parameters. If widening the network helps only on training data, check for overfitting and review the validation split.

## 05–07 · Where do vision, language and gripper position meet?

**05 Project the visual features.** The first channel of the first vision output row is 1.30594. The projector recombines all eight entries in that row and the first channel becomes −1.43113. A projection can change the representation even when the width stays the same. To test whether it helps, compare an identity mapping, one linear layer and a two-layer MLP under the same budget. Count the fraction of instruction pairs for which both answers are correct.

**06 Assemble the sequence.** The gripper state is `[(x + 10) / 40, opening / 90]`, which gives `[0, 1]` here. The opening stays at 90 mm, so the model has no examples of closing the gripper. Project the state to one row and look up the vocabulary entries `pick=0, teal=1, orange=2, ACT=3`. Here ACT marks where to read out the action. It shares its name with the action-chunking algorithm ACT. Arrange the four patch rows, state, pick, colour and ACT into eight rows and add a fusion position vector to each. Changing only the colour word changes just that word's embedding at the input.

**07 Fuse the inputs.** This block has the same architecture as the vision block with a separate set of weights. A causal mask allows row i to attend only to itself and earlier rows. The final action query can read every input. Each attention head has an 8 × 8 map. Patches have already exchanged information in both directions inside the vision block.

<details markdown="block">
<summary>Why is one attention weight in the first head 0.119?</summary>

The first four entries of the last row's query are `[−0.67101, −0.57890, 0.73003, 0.05254]`. Those of the first row's key are `[1.06870, −2.06215, 0.16271, −0.89773]`. Multiply corresponding entries and add them to obtain about 0.54828. Divide by 2, the square root of the head width, to get 0.27414.

After scoring all eight keys, the first weight is `exp(0.27414) / sum of exponentials of all eight scores ≈ 0.11908`. The full row is `[0.119, 0.091, 0.071, 0.083, 0.257, 0.051, 0.143, 0.185]`. Multiply the first V vector by the first weight and add the other seven weighted vectors. To change the matrices one at a time, open the [attention lab in Chinese](32-vla-attention-lab.md).

Attention weights describe how this pass mixes the V vectors. To test whether the model uses colour, hold other inputs fixed and either swap the colour word or cover the target. Then compare action probabilities.

</details>

## 08–10 · Which error changed the weights?

**08 Read the action head.** Normalize the last row, multiply it by an `8 × 3` matrix and add three biases. The scores are `[0.44592, 1.42759, 1.91953]`. Exponentiate each score and divide by the sum of all three exponentials. The probabilities for left, hold and right are `[0.12447, 0.33221, 0.54332]`. Right wins and decodes to +40 mm. Click **Swap prompt**. The orange target is on the left. A ✓ marks a correct move, and × marks an error. The untrained model still moves right, so this time it makes a mistake.

**09 Backpropagate the error.** For the teal example the correct class is right. The cross-entropy for this example is `L = −ln(0.54332) ≈ 0.61006`. To get the score gradients, subtract the target vector `[0, 0, 1]` from the probabilities. This gives `[0.12447, 0.33221, −0.45668]`. For this example alone, a step along the negative score gradient would raise the rightward score.

For `Y = XW + b`, let the incoming gradient be `G = ∂L/∂Y`. Then `∂L/∂W = XᵀG`, `∂L/∂b` is the sum of G over examples or positions, and `∂L/∂X = GWᵀ`. Repeat toward the input, adding both contributions where a residual path branches. Training uses the **mean** of all 24 losses. This teal example gives the leftward bias a derivative of +0.12447, yet the full batch gives −0.21448. The actual update will increase that bias.

**10 Apply the optimizer.** Expand the parameter table and select `head.b`, row 0, column 0. Its first entry starts at 0 with a proposed increase of 0.003. Click **Train 1**. The value becomes 0.003 and the proposed change now refers to the second step. The display gives the weight, gradient and proposed change separately.

<details markdown="block">
<summary>Why does a gradient of −0.21448 produce a change of +0.003?</summary>

[Adam](https://arxiv.org/abs/1412.6980) maintains a first moment m and a raw second moment v. Both start at 0. Let g be the current batch gradient and count training steps t from 1.

1. Smooth the direction with `m ← 0.9m + 0.1g` and the squared gradient with `v ← 0.999v + 0.001g²`.
2. Correct the bias from starting at zero using `m̂ = m / (1 − 0.9ᵗ)` and `v̂ = v / (1 − 0.999ᵗ)`. On the first step these equal g and g².
3. The learning rate η is 0.003. The bias has no weight decay, so `Δb = −0.003 × (−0.21448) / (0.21448 + 10⁻⁸) ≈ +0.003`. On later steps the two moments include past gradients.
4. For matrices with names ending in `.W`, [AdamW](https://arxiv.org/abs/1711.05101) adds `−η × 0.01 × W` to the adaptive update. For example, the first entry of `patch.W` starts at −0.162382 and has gradient +0.023778. Its net change is about −0.002995. This lab excludes vocabulary and position tables, biases and normalization parameters from decay.

The lab computes derivatives even for frozen tensors so you can see which layers the signal reaches. Freezing skips both updates and decay. The table's `‖g‖₂` is the square root of the sum of all squared derivatives in that tensor. A norm has no sign. Inspect individual entries to see the direction of change.

</details>

## How can you tell whether a change helped?

Choose seed 41. All weight matrices and lookup vectors use the same pseudorandom sequence, with entries drawn uniformly over the range `±√(6 / (rows + columns))`. Linear biases start at zero. Each step processes all 24 examples once using a constant learning rate. When you change the learning rate, update scope or seed, the lab starts over and reruns training to the same step count.

| Update | Steps | Learning rate | Train loss | Validation loss | Correct on validation |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full model | 0 | 0.003 | 1.2655 | 1.2656 | 8 / 24 |
| Full model | 1 | 0.003 | 1.1452 | 1.1489 | 7 / 24 |
| Full model | 150 | 0.001 | 0.0468 | 1.0308 | 15 / 24 |
| Full model | 150 | 0.003 | 0.0129 | 0.0687 | 24 / 24 |
| Full model | 150 | 0.010 | 0.6943 | 0.6943 | 13 / 24 |
| Head only | 150 | 0.003 | 1.0756 | 1.0749 | 9 / 24 |

After one step the mean loss fell, yet the model got one fewer example right. Loss measures how much probability goes to the correct answer. Accuracy checks only whether that answer ranks first. With a learning rate of 0.001, the model gets every training example right but only 15 examples with the validation colours. It gets 8 left, 4 hold and 3 right examples correct. Next, keep the instruction fixed while changing the colours. Find which class is most sensitive, then design a colour augmentation experiment.

<a id="transfer"></a>

## What did pre-training leave behind? Test a different controller

Imagine a controller with a new sign convention. Positive used to mean right. Now it means left. The goal and world coordinates stay the same. **The correct physical move stays the same while the left and right command codes trade places.** Can the model reuse what it learned about colour, layout and relative position?

1. At step zero click **Compare for 100 steps**. The two backbones are identical, so their results should match. This checks that the comparison starts on equal terms.
2. Train the source model to step 150 using **Full model** and a learning rate of 0.003. Click the comparison button again. The left column copies the current backbone. The right column keeps the random backbone initialized with the same seed. Both discard the old action head and freeze the backbone and final readout normalization.
3. The two new linear heads start with identical random weights using the original seed plus 1. Reset the optimizer history. Train each for 100 updates at a learning rate of 0.01 on just the 12 upper-row demonstrations. This is **linear probing**. A small readout tests how much useful information can be recovered directly from existing features.
4. Use the validation colours for both rows. Count correct predictions separately for the lower row. The source task included that row, but the new controller's 12 demonstrations did not. Neither probe changes the source model above.

| Source seed | Current backbone · validation | Random backbone · validation | Current · lower row | Random · lower row |
| --- | ---: | ---: | ---: | ---: |
| 41 | 23 / 24 | 8 / 24 | 11 / 12 | 4 / 12 |
| 7 | 21 / 24 | 9 / 24 | 11 / 12 | 4 / 12 |
| 42 | 12 / 24 | 11 / 24 | 6 / 12 | 6 / 12 |
| 1 | 23 / 24 | 9 / 24 | 12 / 12 | 4 / 12 |

Seed 41 makes the difference easy to see. At seed 42 the lower-row results are tied. First check how well the model learned the source task. This transfer test changes only the action encoding, uses very few examples and reuses the validation set for repeated comparisons. A real project needs an independent held-out test set and a report of variation across runs. Also measure closed-loop task success, contact error and latency.

**Next**　[Diagnose each layer and choose a checkpoint](36-pretraining-diagnostics-en.md#select) · [Compare objectives and action representations in the original papers](36-pretraining-methods-en.md#policy) · [Continue to mid-training, post-training and closed-loop grasping](35-vla-training-action-en.md)

[Browser model source](https://github.com/Lgangwei/Embodied-AI-Zero-to-Hero/blob/master/docs/javascripts/spatial/pretrain-model.js) · [Verify parameters, masks, numerical gradients and transfer results](https://github.com/Lgangwei/Embodied-AI-Zero-to-Hero/blob/master/tests/interactive/pretraining.test.cjs)
