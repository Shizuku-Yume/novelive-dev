# 55 · G1 B1/B2 返工对账

基线：07af8627b2eecb84d33c0563c82bbdcc56990a48。55.patch 来自该提交的 git diff --binary。已用独立干净索引核对可应用；与发出的 56 补丁分别以两个顺序核对，不需要相互叠加修正。只动 creator 源码及关联单测，不改 UI、desktop、player、format 或 .workflow；没有推仓、解密、调用真实模型或提前做 09。

## B1 · contract 回到叶子

| 项目 | 实现 | 断言 |
|---|---|---|
| 运行时异常分类、清洗及 DTO 转换由 app 承担 | packages/creator/src/app/command-errors.ts:92,232,385；app/runtime.ts:299、entry.ts:245 | tests/unit/agent-crew-contract.test.ts:435,470 保留清洗断言、验证应用层映射和 IPC 校验；tests/unit/creator-contract.test.ts:61–114 验证原错误码行为 |
| 导入异常的运行时分类同样移出 contract；旧调用方直接换导入 | packages/creator/src/app/import-errors.ts:18,30；contract/errors.ts:124 保留 DTO | tests/unit/creator-contract.test.ts:138 保持有类型导入错误与格式回退的原断言 |
| 编剧输出替换只在配置能力执行，契约留规则及校验；可选配置 schema 不变 | packages/creator/src/infra/config/index.ts:15；config/index.ts:18；contract/config-replacements.ts:29；contract/config-schema.ts:210 | tests/unit/agent-crew-contract.test.ts:451 断言配置字段、非法正则、禁用规则、匹配组及执行顺序；tests/unit/agent-crew-roles.test.ts:2496 保留实际编剧角色配置链断言 |
| 没有在 contract 留旧运行时出口或增加兜底 | packages/creator/src/contract/errors.ts；contract/transport.ts | 精确 rg 检查无输出，旧出口调用方由 tsc 校验。独立对照基线和补丁的两个异常转换出口，15 组输入返回的错误码和文案逐一相同 |

## B2 · 七组公共枚举

下表路径以 packages/creator/src 为根。每组均由 tests/unit/agent-crew-contract.test.ts:384–426 断言：领域数组和契约数组是同一对象，IPC 校验接受列出的值、拒绝未知值，SQLite 建表语句取同一数组。

| 枚举 | contract 定义 | domain 引用 | SQLite 引用 |
|---|---|---|---|
| 七个职务 | contract/refs.ts:59 | domain/project/types.ts:1–6,14–18 | domain/project/schema/sessions.ts:14；usage.ts:13 |
| 锚点 | contract/refs.ts:75 | domain/project/types.ts:1–6,14–18 | domain/project/schema/sessions.ts:15 |
| 作品状态 | contract/refs.ts:90 | domain/project/types.ts:1–6,14–18 | domain/project/schema/work.ts:14 |
| 会话来源 | contract/sessions.ts:37 | domain/project/types.ts:7–12,19–24 | domain/project/schema/sessions.ts:20 |
| 会话状态 | contract/sessions.ts:26 | domain/project/types.ts:7–12,19–24 | domain/project/schema/sessions.ts:19 |
| 提案分级 | contract/sessions.ts:41 | domain/project/types.ts:7–12,19–24 | domain/project/schema/proposals.ts:16 |
| 提案状态 | contract/sessions.ts:45 | domain/project/types.ts:7–12,19–24 | domain/project/schema/proposals.ts:17 |

独立比对基线与补丁：全部 SQLite 建表语句（含 CHECK）及辅助语句逐字相同，10 个配置 schema 相同；另验证七组枚举内容、顺序与对象身份，以及三组实际输出正则替换结果。角色规则的“全体角色”仍只在规则约束中允许，使用 tests/unit/agent-crew-contract.test.ts:428 断言。

## 命令和尾段

- NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries → 退出 0。Vitest 尾段：Test Files 113 passed (113)；Tests 1613 passed (1613)。构建 main/preload/renderer 尾段依次为 ✓ built in 18.74s、✓ built in 381ms、✓ built in 5.67s。边界计数逐项与基线一致：层级 10、私引 37、全图环边 21、环涉及文件 12，其他 0。使用三个测试 worker 与 lavapipe 软件 Vulkan；未改测试超时。
- rg -n 'instanceof|AgentRuntimeError|DomainProjectError|DomainScriptError' packages/creator/src/contract → 无输出，rg 退出 1（没有匹配）。git diff --check → 退出 0。
- NL_REPLAY=strict pnpm exec vitest run tests/unit/{agent-crew-contract,creator-contract,agent-crew-project-dir,style-library,agent-crew-roles}.test.ts → 退出 0，5 文件、143 项。
- 额外用真实 startCreator、临时档案和 MessageChannel 运行三个错误出口，校验了 creatorFrame、requestId、generation 和 ready → drained：不存在的作品返回 not_found「找不到作品对应的本地工程目录」；非法参数返回 invalid_config「命令参数无效」；未知命令返回 unsupported「命令未注册」。
- 按接单须知额外跑 xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts → 退出 1，尾段 4 failed、15 did not run。四次都没启动到界面断言，原始错误：

      Error: electron.launch: Process failed to launch!
      FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)

55.patch SHA-256：d9642299d1dfa561c884bd85c7b9bb24f75c50c7e7d190ce4a3c770af11628a9。
