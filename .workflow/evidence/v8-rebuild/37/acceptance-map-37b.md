# 37b｜原段边界、独立表情交错补测

仅在 `b8801f61ccefeda9c215aa9bf5c66c705518789e` + 原 `37.patch` 上追加。先应用 37，再应用 37b。只动测试及进场夹具，未改产品代码、creator、图像或标记契约；未跑真实模型、未推仓。原 37 三件附件保持不变。

## 两条独立用例

| 项目 | 37 原实现 | 37b 断言及实际读回 |
|---|---|---|
| 第 13 项，跨原段拖动边界 | `packages/ui/src/features/script/SceneSource.tsx:165,242`；`Script.tsx:321,490` | `tests/e2e-v8/script-source.spec.ts:208,235–280`：公开目录合章取得四个真实原段，走 K4 生成两场。第 321、330 行用指针先拖第一场终点，再拖第二场起点。每次各自确认应用；第 284–313 行核对暂存和应用前正式稿分离、章修订只加一、原段含锚点与场次身份顺序不变、原段分配 2+2 → 1+3 → 3+1、NVS 范围一致。第 335–343 行分别从两场跳到原文，逐段比较前三段和第四段高亮全文。 |
| B10，独立表情异步交错 | `packages/ui/src/features/script/Rows.tsx:630,658`；`Drafts.ts:99,140,147` | `tests/e2e-v8/script.spec.ts:301,332–375`：真实 W4 立绘，第一句与第二句同为中央图层，交换微笑和常态。第 378–406 行用 Promise 控制另一份已落盘表情稿何时进入真实影响预览和提交；UI 的第一行修改与该稿同基版、分开暂存，正式稿尚未变。第 407–426 行分别让外稿先、本稿先，断言两次真实修订、中间 NVS 和最终 NVS。后一轮同时改第二句文字，迟到的第二句表情不得覆盖新字。第 427–441 行离开再进剧本并重新 `editor.open`，对比整场 NVS 和场次身份。非文字竞争用例复用，未改写 IPC、未插数据库。 |

附带夹具：`tests/e2e-v8/support/project.ts:37–53` 接受测试标题，`tests/e2e-v8/support/studio.ts:29,46–64` 让共用 dev-bridge 书库避开已有同名作品，且验证所选标题只对应本次的 workId。两例指定“雾港分场”“雨夜神情”，原测试默认书名和独立 Electron 档案不变。

## 实跑与复现

Node 24.22.3 / pnpm 12.21.0。沿用 37 的 headless Chromium + Vite + 真实 dev-bridge / creator、仓库本地 W4 离线服务。两条命令各自用一座独立桥，命令内所有用例共用该桥及其同一书库，1 worker、0 自动重试。环境已有 `NL_CHROMIUM` 指向可执行文件。这里只补行为，不重新出图。真机 Electron 仍留本机核验；37 原启动限制为 `process_singleton_posix.cc:319 ... socket() failed: Operation not permitted (1)`，进程 SIGTRAP。本轮没有重跑 Electron、完整 Vitest 或产品构建，不引用上轮结果代替。

```text
$ NL_STUDIO_WEB=http://127.0.0.1:5387/ pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script-source.spec.ts tests/e2e-v8/script.spec.ts
  ✓  1 tests/e2e-v8/script-source.spec.ts:6:1 › S14 / R618–619：原文分界、舞台、讨论、待选改写 (1.1m)
  ✓  2 tests/e2e-v8/script-source.spec.ts:208:1 › 第 13 项：跨原段拖动相邻两场的终点和起点，重读暂存及正式稿 (6.1s)
  ✓  3 tests/e2e-v8/script.spec.ts:6:1 › C16 / B10 / R617：文档编辑、独立字段合并、应用与可玩发布 (13.2s)
  ✓  4 tests/e2e-v8/script.spec.ts:301:1 › B10：两行独立表情异步交错，分别先提交另一稿和当前稿 (7.4s)
  4 passed (1.6m)
exit 0
```

```text
$ NL_STUDIO_WEB=http://127.0.0.1:5397/ pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script-source.spec.ts tests/e2e-v8/script.spec.ts -g '第 13 项|两行独立表情' --repeat-each=2 --timeout=60000
  ✓  1 tests/e2e-v8/script-source.spec.ts:208:1 › 第 13 项：跨原段拖动相邻两场的终点和起点，重读暂存及正式稿 (6.6s)
  ✓  2 tests/e2e-v8/script.spec.ts:301:1 › B10：两行独立表情异步交错，分别先提交另一稿和当前稿 (7.6s)
  ✓  3 tests/e2e-v8/script-source.spec.ts:208:1 › 第 13 项：跨原段拖动相邻两场的终点和起点，重读暂存及正式稿 (3.7s)
  ✓  4 tests/e2e-v8/script.spec.ts:301:1 › B10：两行独立表情异步交错，分别先提交另一稿和当前稿 (6.8s)
  4 passed (25.8s)
exit 0
```

开发中发现：同名旧作品会让界面进错工程。早期共用书库时，第 13 项超时（退出 1）；只为新增用例命名后，两个原用例仍可同名，出现 `script.spec.ts:46 Received: null`（退出 1）。故共用桥的每次进场都按现有标题避重，原断言未删改。多套 Chromium 同时运行时还出现原 `script.spec.ts:162` 等待“应用修改”禁用超时和一次 B10 第 2 轮 60 秒超时（各退出 1）；最终分开运行，保持原断言与时间限制。

```text
$ pnpm typecheck
$ tsc --noEmit
exit 0
```

```text
$ pnpm lint

The number of diagnostics exceeds the limit allowed. Use --max-diagnostics to increase it.
Diagnostics not shown: 281.
Checked 1198 files in 629ms. No fixes applied.
Found 168 warnings.
Found 133 infos.
exit 0
```

```text
$ pnpm exec biome check tests/e2e-v8/script{,-source}.spec.ts tests/e2e-v8/support/{project,studio}.ts
Checked 4 files in 58ms. No fixes applied.
Found 4 infos.
exit 0
```

```text
$ pnpm check:boundaries
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
exit 0
```

```text
$ pnpm exec stylelint 'packages/ui/src/**/*.css'
（无输出）
exit 0
```

## 增量校验

以临时 Git 索引从指定基线载入原 37，逐一校验并应用两份补丁；第二次应用后对照实际工作树和重新导出的二进制差异，均无差异。两个 tree 是 Git 树，不是提交。

```text
$ export GIT_INDEX_FILE="$PWD/../results37b/verify-index"
git read-tree b8801f61ccefeda9c215aa9bf5c66c705518789e
git apply --cached --check ../results37/37.patch
git apply --cached ../results37/37.patch
POST37=$(git write-tree)
git diff --check
git diff --binary > ../results37b/37b.patch
git apply --cached --check ../results37b/37b.patch
git apply --cached ../results37b/37b.patch
git diff --exit-code
git diff --cached --check b8801f61ccefeda9c215aa9bf5c66c705518789e
git diff --cached --numstat "$POST37"
git diff --cached --binary "$POST37" | cmp - ../results37b/37b.patch
sha256sum ../results37/{37.patch,37-report.md,37-shots.zip} ../results37b/37b.patch
141	0	tests/e2e-v8/script-source.spec.ts
148	0	tests/e2e-v8/script.spec.ts
7	3	tests/e2e-v8/support/project.ts
14	5	tests/e2e-v8/support/studio.ts
post-37 tree: 84d4b43de283987e626bf646bf774a13b35b91cb
post-37b tree: cb43b6df72d7af31145fcccc7b81925410d16b92
eaa43c2d914bba9217169b249e0d250b4c5c5b4a65d9d255d66191ba22ca8d73  ../results37/37.patch
1cadefdf47f41f9013ea3ec48650bc21a2c34b8a7993bda0dc9aba89e85c4c2e  ../results37/37-report.md
64c291b6d27f1c79ae8e4bc71823b47702629cce90990ac3869147e9dbd50f58  ../results37/37-shots.zip
206cfdc1663a979f6b3ef98da502e861cff24fba1a258f3aa2c6f5812b8f63f4  ../results37b/37b.patch
exit 0
```
