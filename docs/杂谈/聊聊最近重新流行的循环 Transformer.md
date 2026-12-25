# 聊聊最近重新流行的循环 Transformer

**MiMiMo**：小米于 12 月 8 日发表论文，在约 700B 参数的 MoE 模型上验证了循环架构，相关技术计划用于 MiMo-V3。目前属于技术披露，而非正式模型发布。

> https://www.alphaxiv.org/abs/2612.13385

**Grok 4.8**：12 月 25 日的最新消息显示，马斯克决定用原计划作为 Grok 4.9 发布的 1.8T 循环模型，替代原先的 1.7T 非循环模型。目前已进入强化学习阶段，但具体架构尚未公开。

> https://www.kucoin.com/news/flash/elon-musk-adjusts-grok-4-8-release-plan-to-include-1-8-trillion-parameter-cyclic-model

最近关注大模型更新的时候，发现一个比较有意思的现象：循环 Transformer（Looped Transformer）开始频繁出现在大规模模型的技术路线中。

12 月初，小米发表了 MiMiMo 的相关论文，在 700B 规模的 MoE 模型上验证循环架构。最近又看到马斯克调整 Grok 4.8 的发布计划，准备直接采用原本留给 Grok 4.9 的 1.8T 循环模型。

相比模型发布时惯例式的 Benchmark 对比，我反而对这次架构上的变化更感兴趣。

## 01. 什么是循环 Transformer？

循环 Transformer 并不是什么新鲜概念。早在 2018 年，Google 就提出过 [Universal Transformer](https://arxiv.org/abs/1807.03819) 的设计，但当时堆参数的方法非常简单粗暴，因此无人在意，但是现在因为堆参数有瓶颈了，这项技术才被人翻了出来。



<img src="https://cdn.jsdelivr.net/gh/01Petard/imageURL@main/img/202612251214954.svg" alt="download" style="zoom:100%;" />

传统 Transformer 由多个具有独立权重的 Block 堆叠而成，输入依次经过各层，最终得到输出。

```
Input
  ↓
Block 1
  ↓
Block 2
  ↓
Block 3
  ↓
Block 4
  ↓
Output
```

循环 Transformer 则允许其中一部分网络被重复执行，并在不同轮次之间共享全部或部分权重。

```
Input
  ↓
Prelude
  ↓
┌──────────────────┐
│  Recurrent Block │ ←─┐
│                  │   │
│  Block 1         │   │
│  Block 2         │   │
│  Block 3         │   │
└────────┬─────────┘   │
         ├─────────────┘
         ↓
       Coda
         ↓
       Output
```

从程序员的视角来看，传统 Transformer 更像是将不同的处理逻辑依次展开，而循环 Transformer 则更接近一个带有状态传递的 for 循环。

用 PyTorch 风格的伪代码表示：

```
# Standard Transformer
for layer in layers:
    x = layer(x)

# Looped Transformer
x = prelude(x)

for _ in range(num_loops):
    for layer in shared_layers:
        x = layer(x)

x = coda(x)
```

假设一个循环模块包含 20 层，重复执行 3 次，就可以获得 60 层的逻辑计算深度，而循环模块本身仍然只有 20 层对应的独立参数。

这里需要区分两个概念：

- Physical Depth：实际存储的网络层数。
- Logical Depth：一次前向传播实际执行的网络层数。

传统 Transformer 中，两者基本一致；循环架构则将两者解耦。

当然，参数复用不意味着计算免费。重复执行网络层仍然需要消耗算力。

## 02. 小米 MiMiMo 的做法

小米这次的论文叫作**《Scaling Looped Language Models: Regularization and Efficiency in Depth》**。

相比此前一些停留在较小参数规模上的循环模型研究，这篇论文比较有价值的地方，是将实验规模推进到了 700B 级别的 MoE 模型。

其基础模型采用 HySparse2 架构，原本具有 47 层网络，单 Token 激活参数约为 24B。

MiMiMo 将 Self-Decoder 中第 2 至第 23 层组成一个循环模块，再执行一遍，使模型的逻辑深度从 47 层增加至 69 层。

不过，小米没有简单地让两轮计算共享所有参数，而是选择了一种更有针对性的方案：Expert-Tied Loop。

在 MoE 架构中，专家网络占据了大量模型参数。MiMiMo 让两轮计算共享路由专家的权重，但保留各轮独立的 Attention、Router、Normalization 等组件。

这样做的好处是，第一轮和第二轮可以使用不同的注意力机制和专家路由策略，同时复用体积庞大的专家权重。

论文中的几个数字值得关注：

| 指标         | 原始模型 | MiMiMo |
| ------------ | -------- | ------ |
| 逻辑计算深度 | 47 层    | 69 层  |
| 参数量增幅   | —        | 0.74%  |
| 额外逻辑层数 | —        | 22 层  |

作为对照，如果直接复制这 22 层并赋予其独立权重，参数量将增加约 38%。

而 MiMiMo 在论文的三项 Agentic Benchmark 中，达到了与这种独立权重扩深方案相当的表现。

这才是我认为循环架构真正有吸引力的地方：它未必能够减少计算量，但能够显著降低增加计算深度所需要的额外参数量。

## 03. 循环 Transformer 与 CoT 有什么区别？

过去两年，推理模型提升能力的一个主要方式是 **Chain-of-Thought（CoT）**：模型先生成一系列推理 Token，再根据这些 Token 得到最终答案。对于复杂的数学、编程任务，增加推理预算通常能够带来一定的收益。

但这种方式也有成本。每生成一个新的推理 Token，模型都需要执行一次自回归解码，并将相应的 KV 写入 Cache。推理过程越长，延迟和显存开销通常也越大。

循环 Transformer 提供了另一种增加计算深度的途径：在生成下一个 Token 之前，对隐藏状态进行多轮计算。CoT 是沿着 Token 序列增加计算，循环 Transformer 则是沿着网络深度增加计算。前者在 Token 空间中展开，后者在隐空间中迭代。

不过，不能简单地认为循环计算就是隐藏起来的 CoT。网络层的重复执行是否形成了类似人类推理的过程，还需要具体实验来证明。

两种机制也不冲突。一个模型完全可以在内部执行多轮循环计算，同时在外部生成较长的推理序列。

如果未来模型能够根据任务难度动态决定循环次数，那么 Test-Time Scaling 就不必完全依赖增加推理 Token 数量了。

## 04. 为什么是现在？

循环 Transformer 已经被研究了很多年，但直到最近才开始在超大规模模型中受到更多关注。我认为这与 MoE 的普及，以及大模型部署过程中逐渐显现的硬件瓶颈有关。以一个 700B 的 MoE 模型为例，即使每个 Token 只激活几十 B 参数，部署时通常仍然需要为全部专家权重安排存储空间。继续增加专家数量和独立网络层数，会带来额外的显存占用、权重加载以及分布式部署成本。

循环架构则提供了一种不同的扩展方式：尽可能复用已经部署的权重，在这些权重上投入更多计算。从工程角度看，这是一个典型的空间与时间之间的权衡。显存容量不够，就尽可能提高已有权重的利用率；参数规模难以继续扩张，就尝试增加有效计算深度。尤其是在 MoE 架构下，专家参数量和单 Token 激活参数量之间本身就存在较大的差距。如何复用这些专家，同时让不同轮次具有足够的表达能力，是一个值得继续探索的问题。

## 05. 循环架构也不是免费的午餐

循环 Transformer 最大的限制仍然是计算成本。一个执行两轮的网络，不会因为共享了权重，就只需要一轮的计算量。重复的 Attention、FFN、专家路由和跨卡通信都是真实存在的开销。而且，循环之间具有数据依赖关系，后一次计算需要等待前一次的输出，这也会给推理延迟和流水线并行带来新的挑战。

此外，还有几个比较实际的问题：

- 循环次数增加后，模型能力是否能够持续提升，还是很快出现边际收益递减？
- 训练时只执行两轮，推理时能否直接扩展到三轮甚至更多？
- 如何设计不同循环轮次的 KV Cache，以及如何避免缓存占用过大？
- 如果采用动态循环次数，推理引擎如何处理不同请求之间的计算量差异？
- 共享权重带来的表达能力限制，能否通过独立 Router、Attention 等组件弥补？

这些问题决定了循环 Transformer 最终能否从论文中的有效设计，变成适合大规模生产环境的模型架构。

## 06. 大模型的 Scaling 正在变得更加复杂

回顾过去几年的模型架构演进，其实可以看到几条相互交织的路线：

- Dense Transformer：增加参数量和网络规模。
- MoE：将总参数量与单 Token 激活参数量解耦。
- CoT：通过增加推理 Token 扩展测试时计算量。
- Looped Transformer：将独立参数规模与有效计算深度解耦。

这些路线并不是相互替代的关系。一个未来的模型完全可能同时采用 MoE、混合注意力、循环网络以及动态推理预算。因此，仅仅用多少 B、多少 T 来衡量模型能力，可能会越来越没有意义。一个模型有多少参数、每个 Token 激活多少参数、每次前向传播执行多少层、完成一个任务需要生成多少 Token，这些都是不同的指标。相比单纯追求更大的参数规模，我更期待未来的模型能够根据任务难度分配计算资源。简单的问题少算几轮，复杂的代码分析、数学证明和 Agent 规划任务多算几轮，而不是所有请求都经过完全相同的计算路径。

目前 MiMiMo 证明的是循环架构在超大规模 MoE 模型中的可行性，并没有证明动态计算深度已经成熟。Grok 4.8 的具体实现也还没有公开。不过，两家厂商在相近的时间节点选择探索这一方向，至少说明循环 Transformer 已经不再只是小规模的学术实验。接下来值得关注的，除了模型本身的能力，还有它们实际的推理速度、部署成本，以及完成同一个任务所消耗的总计算量。

## 参考资料

> [**Universal Transformers**](https://arxiv.org/abs/1807.03819?utm_source=chatgpt.com)
>
> 2018 年 · 循环计算深度的早期代表性研究。

> [**Scaling Looped Language Models: Regularization and Efficiency in Depth**](https://www.alphaxiv.org/abs/2612.13385?utm_source=chatgpt.com)
>
> 2026 年 12 月 8 日 · 小米 MiMiMo，700B 规模循环 MoE 实验，本文最核心的参考资料。

> [**Towards Looped Models Done Right, Part I**](https://borowiecki.dev/pdf/2610.23036?utm_source=chatgpt.com#page=1)
>
> 2026 年 · 循环拓扑、输入注入与隐状态设计，适合进一步研究架构细节。

> [**Grok 4.8 调整为 1.8T 循环模型**](https://www.kucoin.com/news/flash/elon-musk-adjusts-grok-4-8-release-plan-to-include-1-8-trillion-parameter-cyclic-model?utm_source=chatgpt.com)
>
> 2026 年 12 月 25 日 · 最新发布计划，属于媒体转述，尚非正式技术报告。