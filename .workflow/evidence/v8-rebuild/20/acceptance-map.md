# v8-rebuild 20（K4）交付对账

**基线**：`Shizuku-Yume/novelive-dev` · `fcdd63b485a7d191cb8f189bb4261e5ac03488c5`。隔离检出，未推仓、未连接真实模型、未解密。补丁 `20.patch` 来自 `git diff --binary fcdd63b485a7d191cb8f189bb4261e5ac03488c5`，包含新文件。SHA-256：`915098cb167ce9bd9c08ebc778e9285c2529e83b245c1f777f6c396c7659d47e`。共 41 个路径。

**范围**：两条实作链都由 creator 的命令注册表发起。剧本、设置和回看沿用现有草稿表；预览不修改正式稿，实际提交时复核草稿、版本、影响清单及处置。重画以资产身份去重，优先保留当前正式图和可玩发布；执行使用现有生产队列、角色会话、K1 决定、K6 逐图尝试和候选写入。已开始的生产链有自己的章、基准与画风输入。只允许导演**本链交付**推进该链的章快照；用户后来提交的版本不会被旧链当成输入或被旧链发布覆盖。

## 复现与验收

Node 24.22.3，pnpm 12.21.0。以下输出仅将隔离工作目录替换为 `<repo>`。两个定向文件共用同一遍成功的 `pnpm check`，该命令包含 `check:boundaries → tsc --noEmit → lint → vitest run`，未筛选全量 Vitest。lint 仍有警告，非零错误不会被忽略。

### pnpm check · exit 0

```text
$ NL_REPLAY=strict pnpm check
Found 52 infos.
$ vitest run

 RUN  v5.1.1 <repo>


 Test Files  126 passed (126)
      Tests  1745 passed (1745)
   Start at  08:22:55
   Duration  69.88s (tests 79%, import 19%, transform 2%)
```

### pnpm exec vitest run tests/unit/v8/k4-drafts.test.ts · exit 0

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-drafts.test.ts


 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  08:24:05
   Duration  7.35s (tests 76%, import 18%, transform 6%)
```

### pnpm exec vitest run tests/unit/v8/k4-rework.test.ts · exit 0

```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-rework.test.ts


 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  08:24:13
   Duration  9.25s (tests 81%, import 12%, transform 5%, worker 2%)
```

### pnpm build · exit 0

```text
$ NL_REPLAY=strict pnpm build
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-1SzI_3pi.css                                            218.19 kB
../../apps/desktop/out/renderer/assets/index-B3eglgsQ.js                                           1,692.56 kB
✓ built in 2.96s
```

### pnpm check:boundaries · exit 0

```text
$ NL_REPLAY=strict pnpm check:boundaries
  ui-page-private-import                     0       0  OK
  ui-cross-page-private-import               0       0  OK
  ui-shell-private-import                    0       0  OK
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```

**修复中间失败**：初轮全量 1,743 通过、2 失败。W2 七角色流水线在导演成功写入后仍沿用其写入前的章修订，导致后继图判断过期。改为只让本链在同一文件事务内记录导演交付的更新快照（`domain/script/chain.ts:225`、`domain/script/store.ts:310`）。事件装配测试是完整枚举，新增 `crew.reworkChanged` 后补入唯一这一项（`tests/unit/v8/assembly.test.ts:360`），没有删断言、改匹配方式或跳过用例。三项定向复查（W2、S36、事件装配）3/3 通过，随后才重跑上面的最终全量。

**补丁验证**：`git diff --check <基线>` 退出 0；另用 `git worktree add --detach <新目录> <基线>`，在干净检出依次 `git apply --check 20.patch`、`git apply --index 20.patch`，均退出 0；将其 `git diff --cached --binary <基线>` 与交付补丁 `cmp`，逐字节相同。未改任务卡、基线或边界预算。

## 任务卡 10 项

行号指应用补丁后的文件。实现路径如未另注，均相对 `packages/creator/src/`。测试文件分别指 `tests/unit/v8/k4-drafts.test.ts` 和 `tests/unit/v8/k4-rework.test.ts`。列出的测试通过 `tests/fixtures/crew-decisions.ts:377–386,430–467` 创建实际运行时、注册并调用真实命令，再在独立工程严格回放。离线提供方只在 HTTP 边界给出录制输入；角色、工具、调度、SQLite、图片技术校验和正式文件写入都实际执行。未录制的严格回放请求不得落网（该夹具 :355–370 和 `tests/fixtures/v8-k6.ts:196–220`）。

| 任务卡条目 | 实现 文件:行 | 具体断言 文件:行 |
|---|---|---|
| 1. 合并原 20、21 两条交付链 | app/handlers/editor.ts:31–34；app/handlers/rework.ts:27–86；contract/crew.ts:187–189 | k4-drafts.test.ts:57–68、712–747；k4-rework.test.ts:48–64、95–123；上列两条独立 Check |
| 2. 12 的 remap 与出处；新增、移动场次保留身份 | domain/script/prepare.ts:39–97、130–157；domain/source/layout.ts:169–275；domain/project/schema/rework.ts:17 | k4-drafts.test.ts:142–166，边界错时不动正式章，换序后按原段锚点核对场 ID |
| 3. 15 草稿、剧本/审阅/设置、共用预览，无差异零写入零派工 | contract/drafts.ts:54–85；domain/drafts/index.ts:59–118；domain/impact/index.ts:69–115、178–243、300–314；app/handlers/editor.ts:9–34 | k4-drafts.test.ts:52–59、76–84、214–219、239–254、474–493、544 |
| 4. 复核影响和选择后按章原子提交；回看只换依据 / 重画范围 | domain/impact/index.ts:134–177、279–455；domain/script/prepare.ts:98–170；domain/script/hunks.ts:11–63；domain/assets/store.ts:689–730 | k4-drafts.test.ts:61–68、142–166、185–198、239–254、446–451、488–499、535–544、613–623 |
| 5. 在途 restart_new / finish_old，原章、基准、画风、发布保留 | domain/script/chain.ts:28–75、78–126、128–222、225–260；domain/impact/index.ts:269–273、317–384、443–454；crew/workflow/projection/index.ts:66–79；crew/workflow/asset-pool/attempts.ts:66；crew/tools/art/paint.ts:255–269、319–368、498–544 | k4-drafts.test.ts:302–346、356–387（旧/新执行 ID、只重启一张、另一张成功）、535–544（结构改变保留原发布）、712–747（导演开工后连续两次应用，画师仍收到最初快照）；k4-rework.test.ts:514–532（旧基准） |
| 6. 首章一次性来源规则、独立字段合并与冲突 | domain/script/prepare.ts:39–62、159–190；domain/script/editor.ts:21–62；domain/drafts/index.ts:87–115 | k4-drafts.test.ts:67–84、181–198、446–451。首章规则由实际改前/改后差异提炼为编剧示例，未额外调用模型。 |
| 7. scope / preview / propose / get / retryFailed / 事件、持久目标 | contract/rework.ts:21–149；domain/project/schema/rework.ts:6–17；domain/rework/index.ts:31–130、131–281、282–427；app/handlers/rework.ts:27–202；app/runtime.ts:308 | k4-rework.test.ts:48–64、170–209、238–253、358–387、426–446、514–532；tests/unit/v8/assembly.test.ts:343–368 |
| 8. 八类消费者；实际交付、共享图及仅重试失败项 | crew/workflow/rework/index.ts:33–141（batch_redraw、redraw_chapter_assets、redraw_character_sprites）、144–248（redo_chapter、resynthesize_volume、restage_chapter、re_review_chapter）、250–315（交付驱动状态）；app/handlers/rework.ts:86–136、domain/decisions/write.ts:97–146（art.desensitize） | k4-rework.test.ts:48–64、82–125（四角色写入及不派生产后续）、185–210（共享图与失败重试）、238–274（改画面审批与竞争认领）、374–387（角色造型） |
| 9. 选择候选、数量、停止；非批准连锁只列影响 | domain/rework/index.ts:137–251、465–495；crew/tools/art/paint.ts:423–459；crew/workflow/rework/index.ts:71–137；domain/decisions/validate.ts:153–171 | k4-rework.test.ts:48–64、110–117、298–326、376–387、426–478 |
| 10. 恢复清单 | 逐条见下表 | 逐条见下表 |

## 恢复清单逐条核对（K4 屏内）

| 标识 | 实现 文件:行 | 断言 文件:行 |
|---|---|---|
| C09 实际影响共用 | app/handlers/editor.ts:9–34；domain/impact/index.ts:69–273 | k4-drafts.test.ts:57–59、239–254、474–493 |
| C16 NVS 动作、表情与真实原段 | domain/script/prepare.ts:28–97、141–157；domain/script/editor.ts:21–62 | k4-drafts.test.ts:155–166、446–451、535–544 |
| C21 按作品/事项/失败尝试/组归属 | domain/rework/index.ts:38–58、111–124、282–311；app/handlers/rework.ts:86–135 | k4-rework.test.ts:238–274、438–446、464–469 |
| C22 稳定资产、类型、章场及使用处 | domain/rework/index.ts:31–130 | k4-rework.test.ts:170–186、358–374、514–522 |
| C23 真实候选、逐图采用、明确放弃 | crew/workflow/rework/index.ts:71–128；domain/impact/index.ts:387–405；domain/assets/candidates.ts:201–237 | k4-rework.test.ts:56、308–326、438–449；k4-drafts.test.ts:239–254 |
| B09 零差异 | domain/impact/index.ts:269–273、300–314 | k4-drafts.test.ts:76–84 |
| B10 同字段冲突、异字段合并 | domain/script/editor.ts:21–62；domain/script/prepare.ts:39–62 | k4-drafts.test.ts:181–198、446–451 |
| B11 旧链不能覆盖新版发布 | domain/script/chain.ts:78–126；crew/workflow/projection/index.ts:65–79；domain/impact/index.ts:443–455 | k4-drafts.test.ts:337–362、535–544、739–747 |
| k4-rework.test.ts:617 台词、显示名、独白、表情、标记、注音、变速与停顿 | domain/script/prepare.ts:28–76、98–157 | k4-drafts.test.ts:446–451、515–544，编译并读回 NVS |
| k4-rework.test.ts:618 分屏和原段改写的 K4 数据 | domain/script/prepare.ts:63–84、141–157；domain/script/hunks.ts:11–63 | k4-drafts.test.ts:158–166、601–623，校验原段边界与选场；跨屏播放器控制见下方缺项 |
| k4-rework.test.ts:619 逐差异勾选、保留未决项 | domain/script/hunks.ts:11–63、101–203；domain/script/prepare.ts:129–157 | k4-drafts.test.ts:600–623，重启后仅采用 h1，h2 保持原文，消费对应事项；k4-rework.test.ts:438–449 |
| k4-rework.test.ts:608 章返工/批重试真实执行 | domain/rework/index.ts:383–427；crew/workflow/rework/index.ts:144–315 | k4-rework.test.ts:95–125、190–210 |
| k4-rework.test.ts:610 过期和失败范围、候选 | domain/rework/index.ts:31–130；domain/impact/index.ts:134–178 | k4-rework.test.ts:170–186、238–253、358–368、514–532 |
| k4-rework.test.ts:613 脸部/全身参考、说明、来源、张数、停止与失败重试 | crew/tools/art/paint.ts:423–459；domain/rework/index.ts:131–183、383–427、465–495 | k4-rework.test.ts:56、190–210、298–326、426–449、477–478 |
| S36 多次应用沿旧输入出图 | domain/script/chain.ts:128–222；crew/workflow/asset-pool/attempts.ts:66 | k4-drafts.test.ts:712–747，实际导演到画师 |
| S37 换基准不被旧差分消除过期 | domain/impact/index.ts:134–178；domain/assets/store.ts:175–204、705–759 | k4-rework.test.ts:514–532 |
| S39 改画面与原图重试共用一份认领 | app/handlers/rework.ts:86–135；domain/decisions/index.ts:124–146；domain/decisions/write.ts:132–146 | k4-rework.test.ts:249–274；反向竞合已有 tests/unit/v8/k6-attempts.test.ts:85–114 |
| S42 跨筛选、部分失败只重跑失败项 | domain/rework/index.ts:31–130、383–427 | k4-rework.test.ts:170–210、358–374 |

## 22 重叠与白名单外旧路径

- 22 的 `crew/tools/workflow/dispatch.ts:12,152` 仅一条 import 和一条冻结接线；`crew/workflow/scheduler.ts:811` 在角色运行选项只补 `inputRef` 一行。该文件 :45、:318–321 是独立的批次入口，在章步骤派发之前，不改章步骤的角色/模型装配。未改列出的 config、contract/{config-*,models,events}、app/host、work-settings/crew/sessions、helpers、steps/paint、asset-pool/types/placeholder 等受保护主体。
- 以下为**全部**白名单外路径，按用途列出。代码路径仍相对 `packages/creator/src/`；`tests/` 相对仓根。
  - 注册及角色/页面事件：`app/handlers/index.ts`、`app/handlers/decisions.ts`、`app/handlers/proposals.ts`、`app/runtime.ts`、`contract/crew.ts`、`contract/assets.ts`。暴露已有 K1 决定入口，去除旧会话扩选，登记候选尝试状态、命令与事件。
  - 原有工具和调度接入：`crew/tools/crew-sync.ts`（原路径为同名单文件）、`crew/tools/workflow/dispatch.ts`、`crew/tools/art/paint.ts`、`crew/workflow/scheduler.ts`、`crew/workflow/steps/types.ts`、`crew/workflow/queue.ts`、`crew/workflow/projection/index.ts`、`crew/workflow/asset-pool/attempts.ts`。绑定原生产执行与逐图 attempt；未新增模型或重试引擎。
  - 领域和存储：`domain/assets/attempts/index.ts`、`domain/decisions/index.ts`、`domain/decisions/types.ts`、`domain/decisions/validate.ts`、`domain/decisions/write.ts`、`domain/outline/write.ts`、`domain/project/schema/index.ts`、`domain/project/schema/rework.ts`。保留计划和来源，复用旧库辅助建表，单次认领下分发多个目标，并根据真实完成状态回执。
  - 测试：`tests/fixtures/v8-k6.ts` 增加可选的真实带透明通道的角色录制输入，默认仍使用原有不透明 CG；`tests/unit/v8/assembly.test.ts` 精确事件清单增补一个必需项。
- `editor/revisions/index.ts` 在白名单内。把原来的改写差异应用算法提取到 `domain/script/hunks.ts`，旧入口和新草稿入口共用，不复制一套宽松算法。

## 未验证及边界（缺）

1. 两条编号 Check 覆盖的是 creator 注册表和真实运行时，不是完整 UI。**缺**：跨屏从当前句开始、暂停/停止播放器，前端分屏、停止正在生成的改写、完整标记提案操作链、跨屏截图及 47/48 端到端集成。本补丁只处理这些项的 K4 数据、出处、选中差异、待选身份和执行部分；未改页面。
2. **缺**：在此云端实际通过桌面 UI 验收。额外在 Xvfb 试跑下列默认与 v8 真实 Electron 入口；两者均在 Electron 单实例套接字创建时被系统拒绝，尚未进入页面行为断言，不能算作通过。未改应用或测试绕过系统限制，未继续跑两套完整矩阵。编号 Check 没列安装包命令，未做 Linux 安装包生成、解包及安装后冒烟。
3. **缺**：没有单独覆盖插图取舍及已有制作记录的目录重排、改编参与范围变更的所有组合；目录沿用 K3 的校验，原规则禁止变更的情形不会强行写入。首章规则是按实际差异记录的可追溯编剧示例，不是另请模型归纳。没有用真实供应商、模型、账号密钥或解密结果验收。未将 patch 自行推仓、合并或发版。

```text
$ NL_REPLAY=strict xvfb-run -a -s '-screen 0 1920x1200x24' pnpm exec playwright test tests/e2e/m0-shell.spec.ts --max-failures=1 --workers=1 --timeout=45000
exit 1 · electron.launch: Process failed to launch!
FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)

$ NL_REPLAY=strict xvfb-run -a -s '-screen 0 1920x1200x24' pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/kit.spec.ts -g 'kit controls' --max-failures=1 --workers=1 --timeout=45000
exit 1 · electron.launch: Process failed to launch!
FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
```
