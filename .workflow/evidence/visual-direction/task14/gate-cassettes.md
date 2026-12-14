# Task 14 磁带重录门禁报告

日期：2026-12-07。方法：在 `/tmp/vd-14/cassettes/wt`（`git archive HEAD` + 复制 node_modules + 复制 `apps/desktop/out` 预构建产物与 electron dist，`git init` 单提交基线）内运行各磁带 README 列出的全部重录/录制命令，随后 `git diff` 检查受控 fixture 是否漂移。全程 `HOME=/tmp/vd-14/cassettes/home` 一次性隔离，未触碰真实 worktree，未访问任何真实供应商端点。diff 文件保存在 `/tmp/vd-14/cassettes/<cassette>.diff`（运行日志在 `/tmp/vd-14/cassettes/logs/`）。

## 总评

**11 个重录命令全部 exit 0，且全部磁带的 diff 均为纯噪声**：逐行比对证明每盘磁带重录后与已提交版本**逐行内容完全一致（除每行 `recordedAt` 时间戳）**——key、reqHash、body、status、headers、行数、行序（多重集）全部相同。visual-workbench README 明确记载 `recordedAt` 漂移是预期噪声（polish-journey 同一约定）。**没有发现任何任务改了提示词/请求体却忘记重录的情况。**

**唯一实质问题（grade: major）**：`m2-gate` 的 Electron 全链路重录脚本 `record.mjs` + `relay.mjs` 已**腐烂不可用**——见下。

## 实质发现：m2-gate `record.mjs`/`relay.mjs` 已腐烂（major）

README 中 `NL_REPLAY=strict xvfb-run -a pnpm exec tsx tests/fixtures/cassettes/m2-gate/record.mjs` 这条重录命令在当前代码下**必然失败**（exit 1，23 秒）：

- 现在编辑器/审批的场景重写写走的是 kernel 化 `scene.write`（`packages/creator/src/pipeline/writing/scene-write.ts`，finish tool 为 `submit_scene`，自 48b1f2b6 / ea0d842e 起就是如此）。
- 但 `tests/fixtures/cassettes/m2-gate/relay.mjs` 的 `dispatchChat` 只认识 `submit_summary`/`submit_title`/`submit_rule_drafts` 三个 finish tool，其后硬断言 system prompt 必须是 `You are Novelive Agent`；`submit_scene` 请求落到该断言直接 500（日志中 3 次 `relay dispatch error: unexpected system prompt: <role> You are the writer of a fiction adaptation pipeline…`），重写差异卡片永不出现，Playwright 在 `not.toHaveCount(0)` 超时爆炸。
- 对比：同目录的进程内 `author.ts` 已正确处理 `submit_scene`（grep 计数：author.ts=2，relay.mjs=0）——**当年把 scene.write 迁到 kernel 的任务更新了 author.ts 与磁带本体，却漏掉了 relay.mjs 这条 Electron 重录路径**。
- git 考古：relay.mjs 自 4175be28（2026-11-28）起从未认识 `submit_scene`；scene-write kernel 自 48b1f2b6（2026-11-29）起就带 `submit_scene`。即这条 record.mjs 路径**自 kernel 化以来从未能跑通过**，README 的命令是死命令。
- 缓冲证据：已提交的磁带本身仍然健康——`NL_REPLAY=strict xvfb-run -a pnpm exec playwright test tests/e2e/m2-gate.spec.ts`（真实 Electron 严格回放）**1 passed (26.1s)**，进程内 author 重录内容逐字节一致。也就是说 strict 回放链没断，断的只是"将来需要重录时的再生能力"。任何未来改动 scene.write 请求字节的任务都将无法按 README 重新录制 m2-gate。

## 分磁带明细

| 磁带目录 | 运行的命令（严格按 README） | exit | diff | 实质内容 | 评级 |
| --- | --- | --- | --- | --- | --- |
| m1a-preview | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1a-preview/author.ts` | 0 | 有（38KB） | 18→18 行，仅 `recordedAt` 噪声 | 干净 |
| m1a-synthesis | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1a-synthesis/author.ts` | 0 | 有（75KB） | 28→28 行，仅 `recordedAt` | 干净 |
| m1b-art | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1b-art/author.ts` | 0 | 有（1.3MB） | 62→62 行，仅 `recordedAt` | 干净 |
| m1b-writer | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1b-writer/author.ts` | 0 | 有（22KB） | 11→11 行，仅 `recordedAt` | 干净 |
| m2-chat | `pnpm exec tsx tests/fixtures/cassettes/m2-chat/author.ts` | 0 | 有（51KB） | 31→31 行，仅 `recordedAt` | 干净 |
| m2-gate | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m2-gate/author.ts` | 0 | 有（233KB） | 15→15 行，仅 `recordedAt`，行序完全一致 | 干净 |
| m2-gate（Electron 重录） | `NL_REPLAY=strict xvfb-run -a pnpm exec tsx tests/fixtures/cassettes/m2-gate/record.mjs` | **1** | — | relay.mjs 不认识 kernel 化 `submit_scene` finish tool，重录流程在第一个场景重写即 500，全程无法完成 | **major（命令腐烂）** |
| m2-revisions | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m2-revisions/author.ts` | 0 | 有（227KB） | 12→12 行，仅 `recordedAt` | 干净 |
| m4-gate | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m4-gate/author.ts` | 0 | 有（316KB） | 76→76 行，仅 `recordedAt` | 干净 |
| m4-gate（EPUB 筛选册） | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m4-gate/author.ts --epub` | 0 | 有（352KB） | 27→27 行，仅 `recordedAt` | 干净 |
| polish-journey | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/polish-journey/author.ts` | 0 | 有（527KB） | 40→40 行，仅 `recordedAt` | 干净 |
| style-library | `pnpm exec tsx tests/fixtures/cassettes/style-library/author.ts` | 0 | 有（166KB） | 103→103 行，仅 `recordedAt` | 干净 |
| visual-workbench | `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/visual-workbench/author.ts` | 0 | 有（725KB） | 43→43 行，仅 `recordedAt`（README 明确此为预期噪声） | 干净 |

注：diff 文件体积大是因为 JSONL 每行是一整条长 JSON，哪怕只动 `recordedAt` 一个字段整行都会重写；内容级比对（剔除 `recordedAt` 后的多重集相等性）证明所有磁带零实质漂移。

### 跳过（含原因）

| 命令 | 原因 |
| --- | --- |
| `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m1b-art/provider.ts` | 需要私有磁带 `$HOME/.local/novelive-tools/m1b-art-provider/cassette`（不存在于本机/隔离 HOME），且其录制路径 `NL_REPLAY=record` 走真实中继付费调用——README 限定"只有指定的付费执行人"可用；属真实供应商链路，按门禁规则不运行。 |
| `NL_REPLAY=record pnpm --filter @novelive/desktop exec tsx ../../tests/fixtures/cassettes/m2-chat/record.ts` | README 明确这是"授权的协调员"用真实中继凭据做的供应商取证录制；真实供应商调用，跳过。 |
| `NL_REPLAY=strict pnpm dev`（根 cassette 目录 README 的 M0 W3 设置录制） | 交互式 `pnpm dev` 人工流程，非可执行的重录脚本；且目标是根级 `cassette.jsonl` 的设置烟测行。 |
| `art-review-style-items/` | README 明确**禁止重录**（真实供应商证据行，重录会使响应不再是 W5 证据），无任何重录命令。只跑了它的 strict 单测（见下，通过）。 |
| `m1a-offline/`、`m1b-gate/`、`cassette-files/`、根 `cassette.jsonl` | 这些目录**没有自己的 README**（任务说明要求按各目录 README 列出的命令执行），没有列出任何重录命令；其磁带在运行过程中保持干净（git status 无改动）。注意 m1b-gate 的 `author.ts`/`cassette.jsonl` 存在但被 polish-journey 等引用复用。 |

## strict 回放验证（README 指定/磁带消费的廉价单测，全部在副本内运行）

| 命令 | exit | 结果 |
| --- | --- | --- |
| `NL_REPLAY=strict pnpm exec vitest run tests/unit/m1a-preview.test.ts tests/unit/m1a-synthesis.test.ts` | 0 | 98/98 passed |
| `NL_REPLAY=strict pnpm exec vitest run tests/unit/m1b-art.test.ts tests/unit/m2-chat.test.ts tests/unit/style-library.test.ts tests/unit/art-review-style-items.test.ts` | 0 | 135/135 passed |
| `NL_REPLAY=strict pnpm exec vitest run tests/unit/m2-revisions.test.ts tests/unit/agrt-writer.test.ts` | 0 | 35/35 passed |
| `NL_REPLAY=strict pnpm exec vitest run tests/unit/visual-workbench{,-references,-scheduling,-state}.test.ts` | 0 | 51/51 passed |
| `pnpm exec tsx tests/fixtures/cassettes/visual-workbench/verify.ts`（README 的严格回放自检，合并 m1b-art 后逐键重放整条驱动序列） | 0 | "Strict replay self-check passed: every request hit the combined cassette." |
| `NL_REPLAY=strict xvfb-run -a pnpm exec playwright test tests/e2e/m2-gate.spec.ts`（README 的真实 Electron 门禁） | 0 | 1 passed (26.1s) |

## diff 文件位置

`/tmp/vd-14/cassettes/{m1a-preview,m1a-synthesis,m1b-art,m1b-writer,m2-chat,m2-gate,m2-revisions,m4-gate,m4-gate-epub,polish-journey,style-library,visual-workbench}.diff`；运行日志 `/tmp/vd-14/cassettes/logs/`（含 `m2-gate-record.log`——relay 腐烂的完整报错证据）。副本 `/tmp/vd-14/cassettes/wt` 已按要求删除。

## 结论

- 磁带本体：**全部健康**。没有任何任务改请求字节而漏重录；所有 diff 均为 README 记载的预期 `recordedAt` 噪声。
- 唯一 major：`m2-gate/record.mjs`+`relay.mjs` 重录链自 scene.write kernel 化起即腐烂（relay 不识别 `submit_scene`），README 中的该条命令不可执行；需要修复 relay.mjs 的 kernel 分发逻辑，否则下一次需要重录 m2-gate 时将无路可走。
