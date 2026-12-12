# Handing off VLA action chunks

[Paper guide and exercise · RTC and the handoff between action chunks](paper-guide-en.md#papers-lab-34-vla-chunk-handoff)

2026-12-04 · [中文版](34-vla-chunk-handoff.md)

The [action generation lesson](33-il-action-generation.md) explains how policies predict a sequence. Here we hold the action interface fixed. **If the next chunk is ready 200 ms after capture, what does the robot do in the meantime, and which action starts the new chunk?**

<a id="learn-observation-to-slot"></a>

## From observation to a control slot

```text
Planner    capture + timestamp → generate chunk → decode and check → offer timestamped chunk
                                                                              ↓
Executor   read live state → consume old queue on schedule → accept aligned chunk → send command
                ↑                                                                      │
                └────────────────────── robot and sensor feedback ────────────────────┘
```

The horizon `H` counts predicted actions, and `Δt` is the interval at which the executor consumes targets. Count **the `B` remaining usable targets in the old queue** to measure its current coverage `BΔt`. The original horizon of that old chunk cannot give you this count. Record the action interval, request cadence, denoising steps, and low-level servo rate separately.

Let `L` be wall-clock time from observation capture to a **checked result ready for the queue**. On this lab's fixed control grid, the first usable slot has offset:

```text
d = ceil(L / Δt)
```

This lab assumes an **observation-indexed** chunk where `a[0]` is due at capture. At arrival, `a[0], …, a[d-1]` are stale. If `d<H`, start at `a[d]` with `H-d` targets left. If `d ≥ H`, the candidate has expired. Some policies index the first target at the next tick or predict a relative sequence from a planned handoff. Read the policy's timing contract before applying a slice.

<a id="learn-handoff-experiment"></a>

## Compare two handoffs

<div data-chunk-handoff-lab data-lang="en"></div>

Each square is **50 ms**. Scrub the time slider, or play the two execution lanes. Both use the same horizon, delay and indexing contract. The serial lane requests a new plan only after the old queue runs out. The overlapped lane requests it in the first slot and keeps serving the old queue while waiting. An eligible replacement takes over at its aligned action index. This lab tracks one transition without producing joint commands, simulating physics, or implementing an RTC policy.

| Settings | Serial | Overlapped |
| --- | --- | --- |
| `H=12`, `B=6`, `L=200` ms | Capture at 300 ms. Four slots from 300 to 450 ms are empty. At 500 ms apply new action `a[4]`. | Capture at 0 ms. Apply `a[4]` at 200 ms while the old queue can still cover the wait. |
| Keep `L=200` ms and set `B=4` | Still waits four slots. | The result is ready at the first slot after the old queue. There is no gap. |
| `H=12`, `B=3`, `L=250` ms | Capture at 150 ms and wait five slots. | Wait at 150 and 200 ms. At 250 ms apply `a[5]`. |
| `H=8`, `B=10`, `L=400` ms | The result has no usable targets when it arrives. | The result also has no usable targets. The old queue covers 400 and 450 ms before running out. |

In the default case **both first new actions use a 200 ms old observation**. Overlap removes empty slots without shortening the inference path. With variable latency, track when the result became usable, when each action was applied, and its observation age. A buffer sized to the mean can run out on a slow request.

<a id="learn-continuity"></a>

## Timing and continuity

Index alignment puts each proposed action in its intended slot. A proposed target can still jump away from the executed trajectory or current robot state even with no gap.

[Original RTC](https://arxiv.org/html/2506.07339v1#S4) conditions generation of the incoming chunk on old actions already committed for execution, with soft constraints on later overlap. Timing is an execution concern. Prefix conditioning changes what the generator proposes. For a real deployment, check the specific implementation's action interval, request threshold, latency and stale-action handling. [LeRobot RTC documentation](https://huggingface.co/docs/lerobot/rtc).

<a id="learn-tactile-replay"></a>

## Reading example: carrying tactile feedback across chunks

[RT²C, 2026-11-27 preprint, Figures 2–3](https://arxiv.org/html/2611.38170v1#S3) adds a faster tactile module (RTM) alongside a frozen planner. The planner generates clean chunks asynchronously. RTM denoises upcoming actions with cached vision-language context and live tactile and proprioceptive feedback. While the planner runs, the current sequence accumulates corrections that the incoming plan could not see at request time. **Feedback Replay** processes logged observations in order to update the incoming sequence before takeover. A live update then generates the first command for execution. Replay outputs stay inside the computation.

Table 3 measures transitions in five selected successful rollouts each for Blueberry and Card. Compared with **the same RTM without replay**, replay reduces the reported jump ratio by 10.9% and 5.4%, respectively. The separate RTC async baseline has a lower jump ratio on these samples. This ablation measures how replay changes transitions within RTM on those tasks. [RT²C §4.4, Table 3](https://arxiv.org/html/2611.38170v1#S4.SS4).

<a id="learn-run-log"></a>

## Compare the same fields in a run log

| Record | Check |
| --- | --- |
| Observation ID, plan ID, task version, capture and ready timestamps | Did a late response from an older request replace the current plan? Are the clocks comparable? |
| First scheduled target, next usable index, queue depth and dropped actions | Did the replacement start on the intended slot? Were there gaps or fully expired chunks? |
| Applied commands and timestamps, robot state, handoff and protection events | Did a target jump affect measured motion? How old were the observations on slow cycles? |

Keep the simulated task, action semantics and inference settings fixed while changing the scheduling policy. Inject delay to cover `d=B`, `d>B` and `d ≥ H`, and retain both successful and failed runs. On hardware, only validated control and protection logic should handle an empty queue.

Continue with the [deployment guide (Chinese)](20-vla-deployment-guide.md) and [evaluation fundamentals](foundations/14-evaluation-and-reproducibility.md).
