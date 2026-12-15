# 35b｜补充提交与回读断言

**这是 35.patch 之后的增量。** 先在 `5896274a3bc08f1781f170d9361d0e182948d18b` 套用原 35.patch，再 `git apply --check 35b.patch && git apply 35b.patch`。原 35.patch、报告和截图无改写。增量不含 creator、kit、画风/造型/插图的 JSON 草稿读写，也不改元数据契约。未推仓。

**验证结果：** Chromium 的 review 3/3（45.3 秒）、assets 4/4（1.6 分钟），strict check 131 个文件、1774 项通过；build、boundaries、stylelint 退出 0。7 项浏览器用例包含以下两处失败状态的实测，不能理解为全部功能通过。

**两处功能仍缺，不能用通过的复现断言代替验收：**

1. **插图不能凭一句“确认”批准。** 传入真实会话和决定引用调用 `session.send`，回传 started；等该轮 done 且新增助手消息后，事项仍 open，取舍逐项未变，确认取舍仍可点。另行提交包含全部原图的 `session.proposal.resolve`，才变为 resolved，并在原页显示“回看插图”。前者和后者在测试中分开核验。见 `packages/creator/src/domain/decisions/oral.ts:129–139`（口头批准类型不含 screen_illustrations），`validate.ts:108–118`（需完整逐图选择）。
2. **从造型回看确实提交了范围重画，但收到的批次直接过期，未出候选。** 真实点击后只读监听 `crew.reworkChanged`，用其 batchId 调 `crew.rework.get`。只派生一张微笑表情；新基准图已写入且批次的 baseRef 与新图一致，子图冻结版本 2、实际版本 3。终态 stale，原文“依据已变更，请重新预览。”，候选为 0，子图内容没变。初次按 success 验证时真实失败，复跑定位到版本错位；最终规格明确核验这次拒绝，**不是**把重画当成功。
   依据：`packages/creator/src/domain/impact/index.ts:375–396` 的 onRecord 生成计划并入队；`domain/assets/store.ts:550,561–571,199–201` 先回调再标记依赖过期并加版本；`domain/rework/index.ts:371–376` 比对版本，`crew/workflow/rework/index.ts:285–287` 拒绝旧依据。后续 creator 修复时需把这两处现状断言改为正向验收。本次没有绕过、补发、伪造选择或改写 IPC。

## 更新后的对账行

行号均指叠完 35b 的工作树。实现列相对 `packages/ui/src/features/`，测试列相对 `tests/e2e-v8/`。本轮只补断言，不重复打包 35 截图；旧图不冒充新增分支证据。

| 对账 | 实现 / 入口 | 行为断言与结果 |
| --- | --- | --- |
| 03、R:599 删卷与批量删章 | `review/Outline.tsx:42,134,152,246–247`、`review/volumes.ts:8–46` | `review.spec.ts:672–721`。同一次首次目录核对：第 6 章拆作附录卷后删除该卷，另勾选第 4、5 章批删。确认前分别核对两项变更，确认后重新读取 `workflow.outline.get`，只剩原第 1–3 章，附录卷不在、草稿清空、original 不变。 |
| 03、R:599 跨卷移界与合卷 | `review/Outline.tsx:134,244–245`、`review/api.ts:229` | `review.spec.ts:722–781`。拆、移、合各自从回看页查看影响、应用后读回，三章归属依次为「左/右/右」→「左/左/右」→「左/左/左」，右卷消失；原章节身份、原始记录都保留。结构改变使核对失效时，真实重新核对后再回看。 |
| 06 造型范围重画 | `review/Visual.tsx:473`、`review/Impact.tsx:107–109`、`review/api.ts:229` | `assets.spec.ts:468,548–628`。从“回看主要角色”选择新图、查看影响 1 张，点“重画列出范围”后读回批次、目标、基准和错误。**提交已证实，缺本批次成功出图**，见上。 |
| 07 插图决定 | `review/Review.tsx:55`、`review/Illustrations.tsx:165` | `review.spec.ts:436–457,477–547`。**缺插图口头批准**。普通消息未通过；提交完整逐图选择后原页变回看并读回第二张已排除。 |
| 07 画风、造型口头批准 | `review/Review.tsx:55`、`review/Visual.tsx:61,311` | `review.spec.ts:550–556,604–627`。画风“选第二张”后事项 resolved、原页变回看；两次造型“选第一张”，第一件后仍为审阅，第二件后均 accepted、事项 resolved、原页变回看。 |
| C15 多套造型待审 | `review/Visual.tsx:61,160–176` | `review.spec.ts:558–622`。同一角色 casual / rain 两个部件同时 ready；两处左栏选项可来回切换，每套只有自己的候选；第一项通过后，同一事项换到另一部件和目标。不是两条独立事项。 |
| C24 / S40 必需插图缺件 | `assets/Assets.tsx:235,258,290–291`、`tests/e2e-v8/support/pictures.ts:153–181` | `assets.spec.ts:383–458`。仅改变离线 W4 导演输出，第二章真实使用指定 CG，绘图服务返回错误。核对场次引用及缺件，再点“跳过这张”。页面“仍缺 1 张，暂不可发布”，事项为 missing/open，第二章不可播、未发布；第一章仍可播。 |
| R:610 非空过期筛选及续派生 | `assets/Assets.tsx:240`、`rework/Rework.tsx:149,293`、`rework/Compare.tsx:95` | `assets.spec.ts:638,672–729`。独立工程里采用失败立绘的候选后，“只看过期”恰好一张派生表情；人工发起新批次，只含该表情，成功后选择并应用，子图版本上升、恢复 drawn、过期标记消失，基图未被再次改写。**不是第 06 项自动完成**。 |
| R:601 / S13 未核对书库直达 | `library/BookCard.tsx:209–219`、`review/Outline.tsx:323` | `review.spec.ts:651–678`。新导入未核对作品，读回 reviewPending=true，从另一作品回书库，不预先选中，直接点目标卡的“继续核对”，核对当前作品、目录标题并进入可确认状态。 |

实际修复：原来初次拆卷后，新卷仍不在可操作的目录内。现在对已复制的章列表预览草稿卷界，后续按新卷操作，最终校验与写入仍归 creator。测试支持按标题隔离各工程，避免同名误选；仅在本地模型夹具调整所需 CG 引用。其他未列条目沿用原 35 报告。

## 环境与命令末尾

Node 24.22.3、pnpm 12.21.0、Chromium + 仓库 dev-bridge + 真实 creator。两条规格各自起全新临时数据目录，用回环地址 W4 离线文字/图片服务，无真实模型。strict 用于全套 check；浏览器的 bridge 单独关闭 replay 以使用本机离线服务。未在云端运行 Electron、原生文件协议、打包后资源解码、worker 或视觉复核，这些仍由本机确认。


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
exit 0
```

```text
$ NL_REPLAY=strict pnpm check
The number of diagnostics exceeds the limit allowed. Use --max-diagnostics to increase it.
Diagnostics not shown: 242.
Checked 1190 files in 504ms. No fixes applied.
Found 146 warnings.
Found 116 infos.
$ vitest run

 RUN  v5.1.1 novelive-dev


 Test Files  131 passed (131)
      Tests  1774 passed (1774)
   Start at  10:53:58
   Duration  93.51s (tests 78%, import 20%, transform 2%)
exit 0
```

```text
$ pnpm build
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-CrOJUN6c.css                                            233.37 kB
../../apps/desktop/out/renderer/assets/index-jMpsTAWr.js                                           2,113.00 kB
✓ built in 3.67s
exit 0
```

每条 E2E 均新启一次 `NL_REPLAY= node --import tsx tests/e2e-v8/support/studio-web.ts`，等待 `http://127.0.0.1:5333/` 就绪；设置 `NL_CHROMIUM` 指向本机 Chromium。

```text
$ NL_STUDIO_WEB=http://127.0.0.1:5333 pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts
Running 3 tests using 1 worker

(node:114) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 tests/e2e-v8/review.spec.ts:7:1 › 审阅与回看：目录、插图、画风、造型 (27.2s)
session.send screen_illustrations started open
screen_illustrations: ordinary turn complete, item open, selection unchanged; still on 筛选插图
session.send choose_style started resolved
session.send choose_outfit started open
session.send choose_outfit started resolved
  ✓  2 tests/e2e-v8/review.spec.ts:395:1 › 35b · 逐对象口头决定与同时待审的两套造型 (9.5s)
  ✓  3 tests/e2e-v8/review.spec.ts:637:1 › 35b · 从书库直达未核对作品，提交删卷、批量删除、移界与合卷 (7.6s)

  3 passed (45.3s)
exit 0
```

```text
$ NL_STUDIO_WEB=http://127.0.0.1:5333 pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/assets.spec.ts
Running 4 tests using 1 worker

(node:486) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 tests/e2e-v8/assets.spec.ts:6:1 › C21–C24、R610/613、S38–40、S42：同类失败、六种处理、真实重画批次 (51.1s)
  ✓  2 tests/e2e-v8/assets.spec.ts:383:1 › 35b · 必需插图出错并跳过后，缺件仍阻止发布 (13.8s)
造型范围重画已提交： 1 张，冻结/当前版本 2 3 stale 依据已变更，请重新预览。 候选数 0
  ✓  3 tests/e2e-v8/assets.spec.ts:468:1 › 35b · 回看造型提交真实派生范围重画，验证过期拒绝 (18.1s)
  ✓  4 tests/e2e-v8/assets.spec.ts:638:1 › 35b · 采用出错立绘候选，过期筛选只续画派生表情 (12.2s)

  4 passed (1.6m)
exit 0
```

## 增量验证

在独立临时索引以原提交为起点，先用 git apply --cached 套原 35，核对 git write-tree，按下列顺序检查并应用 35b，退出均为 0。另在 62 合入点 `83e3f0d1b64f4374c56c0c098dbb878bf586bdc3` 的临时索引机械叠加两补丁；不是在 62 上重跑全部测试。

```text
$ git diff --check "$base"
$ git diff --binary "$base" > 35b.patch
$ git apply --cached --binary --check 35b.patch
$ git apply --cached --binary 35b.patch
$ git diff --cached --binary "$base" | cmp - 35b.patch
Source: 5896274a3bc08f1781f170d9361d0e182948d18b
59e994308e1edeeab7900c76514e9d1c386ac99063e3d44829a69672015ac0c1  35.patch
3a9d7cf0090b047b59b50a83b0fd8c544a2d6877c667dc909bb882d941dbe83a  35b.patch
35-only tree=595e24b489351b730ac26b713ed7c538ea830af7
35+35b tree=1914e80b5b196f5162875bea22fe1a3f9841e86a; git diff --binary = patch byte for byte.
62+35+35b tree=2e345762abce418a5bbe9a11c08f41722a03d475; mechanical check only.
packages/ui/src/features/review/Outline.tsx |   3 +-
 packages/ui/src/features/review/volumes.ts  |  46 ++++
 tests/e2e-v8/assets.spec.ts                 | 355 +++++++++++++++++++++++++
 tests/e2e-v8/review.spec.ts                 | 396 ++++++++++++++++++++++++++++
 tests/e2e-v8/support/pictures.ts            |  30 +++
 tests/e2e-v8/support/project.ts             |   3 +-
 tests/e2e-v8/support/studio.ts              |   7 +-
 7 files changed, 834 insertions(+), 6 deletions(-)
exit 0
```
