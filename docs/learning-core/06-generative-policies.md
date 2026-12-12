# 06 · 生成式策略：ACT、扩散、流匹配与动作时间尺度

[论文导读与练习 · Diffusion Policy 的动作生成与滚动执行](../paper-guide.md#papers-lab-06-generative-policies)

上一章：[模仿学习](05-imitation.md) · 下一章：[强化学习与评估](07-rl-evaluation.md)

先修：[行为克隆与多峰动作](05-imitation.md)。这一章要交付一份推理预算，写清预测多长、执行几步，以及一次模型生成需要多少内部计算。ACT、扩散和流匹配的训练推导、抓杯算例与动画集中在[动作生成图解](../33-il-action-generation.md)。

![观测条件进入策略，生成未来 H 个动作，仅执行前 K 个，再重新观察；扩散内部还有独立的 S 次去噪步骤](assets/06-generative-policies.svg)

<a id="learn-time-scales" data-tree-en="Three time scales"></a>

## 1. 三种时间尺度必须分开

| 符号 | 指什么 | 算例 |
| --- | --- | --- |
| H | 一次预测的动作个数 | 预测 20 个动作 |
| K | 下次重新规划前执行几个动作 | 只执行前 4 个 |
| S | 一次生成内部的去噪/求解步数 | 内部去噪 10 次 |

控制频率为 20 Hz 时，H = 20 覆盖 1 秒，K = 4 对应每 0.2 秒重新规划一次（假设同步执行且推理可及时完成）。S = 10 不是执行 10 个动作，也不是控制频率 10 Hz。必须另外测量推理延迟。

逐步重新查询并对重叠 chunk 做 temporal ensembling 时，动作分块不意味着查询频率下降。开放执行更长 K 可以减少查询，却也增加期间无法响应新观测的风险。

<a id="learn-act" data-tree-en="ACT and action chunks"></a>

## 2. ACT 不等于任意 Transformer 动作块

[动作生成图解第 3 节](../33-il-action-generation.md)把 ACT 的 CVAE 训练和部署分开。做预算时要另外问：每一控制步都查询策略并融合重叠预测，还是每执行 K 步才查询一次？同样是动作块输出，这两种做法的推理负担不同。[ACT 作者项目](https://tonyzhaozh.github.io/aloha/)。

<a id="learn-diffusion" data-tree-en="Diffusion Policy training target"></a>

## 3. 扩散策略在学习什么？

先在[动作生成图解第 4–5 节](../33-il-action-generation.md)手算一次加噪，再读反向采样。回到本课时，把噪声级、求解步数和实际动作时钟写在不同栏里。[Diffusion Policy 作者项目](https://diffusion-policy.cs.columbia.edu/)。

<a id="learn-variance" data-tree-en="Variance and deterministic sampling"></a>

## 4. 方差、确定性与实现边界

DDPM 常见反向均值采用预测噪声修正 x(t)。若选择前向过程的后验方差，其值为 β(t)×[1−ᾱ(t−1)]/[1−ᾱ(t)]，约定 ᾱ(0) = 1。固定为 β(t) 也是文献中的另一种方差选择，不能混称为同一个公式。

去掉反向步骤中的新噪声，并不消除初始噪声的随机性，也不会自动变成 DDIM。要重现同一次生成，需要控制初始噪声及后续随机源，并说明算法。训练与推理的调度、时间编号和参数化必须一致。

如果最后一步 ᾱ 仍很大，前向终点尚未接近标准高斯；不能只随意缩短训练噪声调度，再假定从标准高斯开始仍匹配训练。蒸馏或少步求解器需要自己的假设和验证。

原始资料：[DDPM](https://arxiv.org/abs/2006.11239)、[Diffusion Policy 作者项目](https://diffusion-policy.cs.columbia.edu/)。这里解释原理，不提供未经验证的机器人采样器。

![左右两个专家动作都在抽象可行区域，均值却位于中央障碍；表达多峰是动机而非安全保证](assets/multimodal-actions.svg)

<a id="learn-flow-token" data-tree-en="Flow Matching and action tokens"></a>

## 5. Flow 与 token 策略放在哪？

[动作生成图解第 6–7 节](../33-il-action-generation.md)用同一组数解释流匹配在哪里预测变化量，又怎样积分得到动作块。做预算时记录时间方向、求解器和实际网络调用次数。[Flow Matching 原论文](https://arxiv.org/abs/2210.02747)。

动作 token 将动作离散化后预测类别。它的量化分辨率、序列长度和解码开销需单独核对。连续输出仍需核对单位、范围与时序。[动作表示与解码](../24-action-representation-and-tokenization.md)。

<details>
<summary>H 从 10 增加到 50，就能更长时间稳定开环执行吗？</summary>

不能。更长预测范围可能增加不确定性、训练难度和误差；是否执行那么多步是 K 的选择。需要在扰动、接触和延迟下验证。

</details>

<details>
<summary>扩散策略能表示两条绕障路线，是否代表每个采样都安全？</summary>

不是。表达能力与训练质量、条件信息、约束满足是不同问题。必须评估生成动作及闭环行为，必要时采用独立的约束检查。

</details>

<a id="learn-practice" data-tree-en="Practice and acceptance"></a>

## 6. 实践验收

手算[图解第 4 节的前向加噪例子](../33-il-action-generation.md)，并为一个 20 Hz 系统列出 H、K、S、推理延迟的测量方法和失败处理。若想演算异步队列与过期索引，继续做[动作块交接实验](../34-vla-chunk-handoff.md)。运行 [多峰动作实验](README.md#一个不需要-gpu-的实验入口)，说明为什么它只解释均值问题，没有训练生成模型。
