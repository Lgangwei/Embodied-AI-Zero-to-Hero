/* Every displayed numeric readout is recomputed from the current example.
   The two loss populations are kept separate: per-example and batch mean. */
const n=v=>Number(v).toFixed(3);
const vector=v=>"["+v.map(n).join(", ")+"]";
export function lessons(t) {
  return [
    {
      name:t("样本","Example"), shape:"8 × 8 × 3",
      goal:t("指令选中哪一块？","Which block does the instruction select?"),
      body:t("每格是一个 RGB 像素。两种颜色各占 9 格。用文字指定目标，用夹爪位置决定向左、保持或向右。训练标签只用来算损失。",
        "Each cell is one RGB pixel. Each colour covers nine cells. The instruction selects a block. Its position relative to the tool determines the label, which is reserved for the loss."),
      read:f=>"X = "+f.x+" mm   →   "+f.goal+" mm",
      check:t("只换颜色指令。保持图像和夹爪不变，预测也应该随目标改变。","Flip the instruction alone. A grounded model should change its choice on the same scene.")
    },{
      name:t("切块","Patches"), shape:"4 × 48",
      goal:t("如何把画面排成四行？","How do pixels become rows?"),
      body:t("按左上、右上、左下、右下取四个 4 × 4 图块。每块逐行读出红绿蓝三个值，得到 48 个数。这里只重排数据。",
        "Read four 4 × 4 patches in row-major order. Each pixel supplies three channels, giving 48 values per patch. This operation rearranges the data."),
      read:f=>"RGB[0,0] = "+vector(f.image.slice(0,3)),
      check:t("把块边长减半，位置数变为 4 倍。对照小目标召回率与显存开销。","Halving patch width quadruples the token count. Measure small-object recall and memory together.")
    },{
      name:t("嵌入","Embed"), shape:"4 × 8",
      goal:t("相同颜色怎样区分左右？","How can identical colours carry location?"),
      body:t("四个位置共享一个 48 × 8 矩阵和 8 个偏置。每行再加自己的 8 维位置向量。读数是左上图块的前三个通道。",
        "All four patches share a 48 × 8 matrix and eight biases. Each row adds its own positional vector. Read the first three channels of the top-left patch."),
      read:f=>"E₀[:3] = "+vector(f.patches[0].slice(0,3)),
      check:t("互换两块的位置。若输出始终不变，检查位置索引和图像翻转时的标签变换。","Swap the two blocks. If predictions never change, check position indices and flipped labels.")
    },{
      name:t("视觉块","Vision"), shape:"2 × 4 × 4",
      goal:t("每个图块从哪里读取信息？","Where does a patch read from?"),
      body:t("每个头有 4 个通道。每一行用 Query 与四个 Key 打分，除以 2 后做 softmax，再加权汇总 Value。四个位置可以互相读取。",
        "Each head uses four channels. A query scores all four keys. Divide by two, apply softmax and use the weights to mix values. Vision attention is bidirectional."),
      read:f=>"A₀[3] = "+vector(f.visualAttn[0][3]),
      check:t("核对每行之和为 1。注意力大小不能证明因果关系，可遮掉一块再测预测变化。","Check that each row sums to one. Mask a patch and measure the effect before attributing importance.")
    },{
      name:t("投影","Bridge"), shape:"4 × 8 → 4 × 8",
      goal:t("宽度没变，为什么还需要投影？","Why project when the width is unchanged?"),
      body:t("视觉编码器与融合网络使用不同的特征坐标。一个共享线性层重新组合 8 个通道。这里保留四个位置。",
        "The encoders may use different feature bases. A shared linear layer remixes eight channels while keeping all four positions."),
      read:f=>"V₀[0]  "+n(f.vision[0][0])+" → "+n(f.projected[0][0]),
      check:t("将投影替换成恒等映射，在相同训练预算下比较指令互换测试。","Compare against an identity bridge under the same budget and run paired instruction swaps.")
    },{
      name:t("拼接","Sequence"), shape:"8 × 8",
      goal:t("文字和夹爪状态在哪里进入？","Where do language and state enter?"),
      body:t("四个视觉位置之后放一个状态向量，再放 pick、颜色、ACT 查询三个词元。最后加融合位置表。ACT 在这里是读出标记。",
        "Append one state vector and three text tokens to the four visual tokens. Add fusion positions. ACT here is a readout marker after pick and the colour."),
      read:f=>"s = "+vector(f.state)+"   IDs = ["+f.prompt.join(", ")+"]",
      check:t("固定图片，把夹爪移到目标正上方。正确标签应从移动变为保持。","Move the tool directly above the target without changing the image. Its correct label becomes hold.")
    },{
      name:t("融合块","Fusion"), shape:"2 × 8 × 8",
      goal:t("动作查询能看到哪些位置？","What can the action query see?"),
      body:t("因果遮罩屏蔽右上角。末行能看到所有八个输入。两头分别读出信息，拼接后经过输出投影、残差和前馈层。",
        "The causal mask excludes future positions. The last query can see all eight inputs. Both heads feed a projection, residual paths and the feed-forward layer."),
      read:f=>"A₀[7, :4] = "+vector(f.attention[0].slice(0,4)),
      check:t("检查右上三角严格为零，且输入里没有未来专家动作。","Check the upper triangle for zeros and the inputs for any future expert actions.")
    },{
      name:t("动作头","Action"), shape:"1 × 8 → 3",
      goal:t("哪一个数字会送给控制器？","Which output reaches the controller?"),
      body:t("读出最后一行并归一化，用 8 × 3 的矩阵与 3 个偏置得到分数。softmax 产生概率，最大概率对应一条位移命令。",
        "Normalize the last row. A matrix of size 8 × 3 and three biases produce logits. Softmax turns them into probabilities. The largest selects a displacement."),
      read:f=>"logits = "+vector(f.logits),
      check:t("点「试走一步」看实际选择。预测错误时也按模型输出移动，不用正确标签代替。","Try a move. Even a wrong prediction drives the arm. The label never replaces it.")
    },{
      name:t("反传","Backward"), shape:"−ln P(y)",
      goal:t("错误从哪里传回去？","Where do gradients start?"),
      body:t("单条样本的分数梯度等于概率减去正确类别的独热向量。沿计算图反向传播，经过残差分叉时将两个梯度相加。",
        "The per-example logit gradient is probability minus the one-hot label. Follow the graph backwards, adding contributions at residual branches."),
      read:f=>"∂L/∂z = "+vector(f.probs.map((v,i)=>v-Number(i===f.label))),
      check:t("图中按模块显示 24 条样本平均损失的梯度。冻结参数仍可算出导数，优化器会跳过它们。","Module gradients come from the mean over 24 examples. Derivatives can exist even when the optimizer skips frozen weights.")
    },{
      name:t("更新","Update"), shape:"AdamW",
      goal:t("这一步会改变哪些参数？","Which weights would change?"),
      body:t("优化器基于批量平均梯度、历史一阶矩和二阶矩计算改变量。这里只预览。点击「训练 1 步」才会把更新写入模型。",
        "The optimizer uses the batch gradient and two running moments. This frame previews the next change. Use Train 1 to apply it."),
      read:f=>"‖g‖₂ = "+n(f.gradNorm)+"   ‖Δθ‖₂ = "+n(f.updateNorm),
      check:t("展开下方参数表，比较权重、梯度和拟更新量。冻结行的拟更新量必须为零。","Inspect the weight table. A frozen tensor must have zero proposed movement.")
    }
  ];
}
