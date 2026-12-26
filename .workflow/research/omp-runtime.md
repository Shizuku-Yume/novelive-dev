# Research: 从 oh-my-pi 借什么给制作组

比较 [oh-my-pi `af39403`](https://github.com/can1357/oh-my-pi/tree/af39403e89fc21250eee47f11e692aab788a7b06) 与 Novelive `d591ab87`。目的不是复刻终端助手，而是让制作组在长任务里听得进修改、少做无用功。对应[制作组计划](../specs/crew-runtime.md)。

## Settled & ruled out

### 1. 工具实际做什么，由最终参数决定

上游 [prepareToolCallDispatch](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/agent-loop.ts#L3486-L3506) 对钩子改过的参数再次校验，历史和执行用同一版。[同批调用](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/agent-loop.ts#L3777-L3797) 可以一起开始，工具按效果选择要等的前项；并非框架能自动判明所有依赖。[完成事件](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/agent-loop.ts#L3892-L3935) 可先到，回给模型的结果按调用顺序排列。

Novelive 的 `crew/roles/boundaries.ts` 规定谁能用什么工具，不能仅凭职务判断两次调用是否互相影响。尝试在现有工具入口按最终参数解析读写对象、外部请求和确认范围。比较「读两场互不相干的戏」与「改完这场再读它」；跨场继承、共用造型、出图额度都不等同于文件路径。不要把每个会话都改成并行执行。

### 2. 插话不是中止，收到也不等于生效

上游 [LiveSteeringChannel](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/live-steering.ts) 区分供应商已接收和推迟到边界的输入；前条推迟，后条不能越过它。[执行循环](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/agent-loop.ts#L3699-L3721) 可以打断等待，不用插话强杀已经在写的工具。它[允许已列入批次的非等待工具继续执行](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/agent-loop.ts#L3940-L3951)，假设调用工具本身很便宜。画图不符合这个前提。

本地已有 `agent-runtime/runtime.ts` 的 `steer`、`followUp`、`modelInputIds` 和 `continuation-transcript.ts` 的未消费输入恢复。`deliveredLive` 表明运行中的 Agent 接到了输入，不能据此告诉用户正在生成的图片已经按新要求改了。先保证工具边界接收，别把某家供应商的流内插话当作前提。制作队列与用户会话分开，改变整项制作要走既有流程控制，不能把发给某位成员的消息冒充全局停止。

### 3. 保留执行事实，分开提供模型和人需要的内容

上游[合成结果](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/agent-loop.ts#L4354-L4393) 区分未执行和执行中断；[重放策略](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/replay-policy.ts) 让界面保留原始错误，下一轮模型拿到精确的执行事实。[异步结果](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/coding-agent/src/session/async-job-delivery.ts#L1-L58) 归属发起会话，区分会话代次，大结果附预览与取回入口。

本地 `domain/execution/requests.ts` 已能区分请求状态和结果，`agent-runtime/text-recovery-plan.ts` 已保留完成的工具。工具执行与供应商是否接单是两件事。用现有执行、请求和候选记录核对，不能根据模型说「完成了」或会话已切换决定是否重画。迟到的已付费图片应保留在原作品，不照搬丢弃过期消息的做法去删成果。

### 4. 根据用途精简上下文

上游[裁剪配置](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/compaction/pruning.ts#L36-L85) 支持优先清除被完整取代的结果、保护缓存前缀；[保护规则](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/packages/agent/src/compaction/tool-protection.ts) 可以同时看工具参数和结果。不要照搬阈值。

本地 `agent-runtime/hooks.ts` 在归档旧长结果时留下工具名和长度。应优先试验保留「哪部作品、哪场、哪一版、读过哪一段、怎样取回」，保护正在返工的依据。新读的三行不能取代先前读过的整场。对比实际发送内容、重复读取和缓存读量，不能只比较摘要长度。

### 5. 用工具实验决定是否改提示词

上游[工具提示词试验](https://github.com/can1357/oh-my-pi/blob/af39403e89fc21250eee47f11e692aab788a7b06/.omp/skills/tool-prompt-optimization/SKILL.md) 用实际发给模型的参数定义探测冗余，多模型可猜出只代表值得试删。Novelive 应再看真实创作结果：拿同一组「别改台词」「只补缺图」「保留反应镜头」请求，对比只改提示、只改工具入参、维持现状。逐项检查第一次有效交付、越界修改、调用量与人工纠正。不能因示例和参数重复就删掉防止旧错复发的约束。
