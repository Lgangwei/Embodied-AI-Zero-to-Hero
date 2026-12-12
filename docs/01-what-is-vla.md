# VLA 核心概念：从一张图到下一步动作

[论文导读与练习 · RT-1 如何根据指令生成动作](paper-guide.md#papers-lab-01-what-is-vla)

VLA（视觉、语言、动作）把图像和指令等条件变成机器人动作。以“把红杯放到左侧托盘”为例，视觉用于区分杯子和位置，语言指定要移动哪一个，本体状态描述机械臂当前构型。历史、深度和触觉是否参与，要查模型的实际输入。VLM 可以生成描述，也可以像 CLIP、SigLIP 一样提供图文表征或相似度。VLA 的输出还需按具体控制器规定的单位、坐标和时序执行。

<a id="1" name="1-先看一个杯子任务"></a>

**第一次学 VLA**：从[第 09 课的红蓝杯算例](learning-core/09-vla-systems.md)顺着观测、动作、训练与闭环评测走一遍。还没学过张量与模仿学习，可先读[九章桥梁课](learning-core/README.md)的第 01–06 课。

<a id="learn-choose-next" data-tree-en="Choose a VLA learning route"></a>

## 按当前问题继续

| 我想弄清 | 直接读 | 读完做什么 |
| --- | --- | --- |
| <a id="2" name="2-每一种输入提供什么"></a><a id="3" name="3-不要把所有模型画成同一个结构"></a> 图像、文字和状态怎样进入模型 | [VLA 十维知识框架图](31-vla-concept-map.md) · [Token 与 Attention 数值实验](32-vla-attention-lab.md) | 在论文图中指出编码器、主干和动作头，标上各自处理的信息。 |
| <a id="4" name="4-动作是数字但数字还没有物理含义"></a> 模型给出的 `0.5` 是什么 | [动作表示与 Tokenization](24-action-representation-and-tokenization.md) · [动作合同实验](learning-lab-cn.md#vla) | 先检查动作单位与坐标，再用训练统计量把归一化值还原为物理量。 |
| <a id="5" name="5-四种动作生成方法分别在学什么"></a> ACT、扩散与 Flow Matching 从哪里得到动作 | [动作生成图解与动画](33-il-action-generation.md) · [桥梁课 06：采样与控制时序](learning-core/06-generative-policies.md) | 写下训练目标、推理输入，并区分生成步数和机器人控制步数。 |
| 预训练、中训练和后训练怎样改变动作 | [4D 机械臂实验](35-vla-training-action.md) · [训练小型 VLA](36-vla-pretraining.md) | 固定方块位置，分别切换权重和反馈，记录第二步的位移。 |
| <a id="7" name="7-从监督学习到可评估策略"></a> 示范怎样变成训练样本，微调后怎样评估 | [数据组织](21-vla-dataset-organization.md) · [SmolVLA 微调手册](28-smolvla-gpu-finetuning-runbook.md) · [第 09 课语言对照](learning-core/09-vla-systems.md) | 按 episode 切分数据，在同一初态交换指令检验行为变化。 |
| <a id="6" name="6-三种时间尺度亲手算一次"></a> 推理返回前执行哪一步 | [动作块交接实验](34-vla-chunk-handoff.md) · [部署与时延测量](20-vla-deployment-guide.md) | 区分预测步数和实际执行步数，用时间戳找出过期动作与空队列。 |
| <a id="8" name="8-下一步做什么"></a> 想搭一个项目或选论文对照 | [VLA 专项项目手册](specializations/vla-zero-to-one-cn.md) · [一手来源研究导读](30-vla-research-guide.md) | 先做匹配预算的简单策略，再用训练与部署证据解释选型。 |

<a id="learn-model-comparison" data-tree-en="Compare real VLA action heads"></a>

## 对照一个真实模型

按动作输出对照[原始 OpenVLA](https://arxiv.org/abs/2406.09246)的离散动作 token、[OpenVLA-OFT](https://openvla-oft.github.io/)的连续并行动作块、[Octo](https://arxiv.org/abs/2405.12213)的扩散动作头，以及[π₀](https://arxiv.org/abs/2410.24164)与 [SmolVLA](https://arxiv.org/abs/2506.01844)的流匹配动作头。OFT 的实验协议见[论文](https://arxiv.org/abs/2502.19645)。一次比较至少写清模型实际使用的观测、动作表示、训练目标和执行时序。

想直接做数值练习，从仓库根目录运行 `python examples/vla_contract_lab.py --json`。这份[练习](../examples/vla_contract_lab.py)只需 NumPy，检查单位变换、动作 mask 和语言对照的教学设定。
