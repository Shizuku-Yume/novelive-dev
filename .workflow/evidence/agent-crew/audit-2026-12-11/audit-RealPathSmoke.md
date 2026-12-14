# Agent Crew 实际应用实跑记录（RealPathSmoke）

## 结论

**本次真实流程：未通过。** 打包应用能启动、引导能进入模型设置、模型槽可用 UI 配置、TXT 能创建作品并进入制作页；校正中转地址后，资料员确实调用真实模型读取了三章原文。**但资料员首次实跑未完成，未到目录/大纲确认卡，首章视觉定稿未开始。停止制作、继续制作均能切换 UI 状态；停止时已有角色请求未能及时中止，后续仍可见真实模型思考与写入。**出图在达到视觉阶段之前主动停止，没有做批量生图。

记录把运行所见与源码规格区分。运行路径是打包 AppImage 解包后启动其内置 `novelive`，由 Node Playwright `_electron` 在独立 `xvfb-run` 环境中操控；页面窗口身份报告 `packaged=true`、`version=0.2.0`、`userData=/tmp/ac-audit/RealPathSmoke/userdata`、Documents 为同一审计的隔离 HOME。API 地址和 Key 仅从所有者本地 env 文件载入测试进程、在进程日志中脱敏、UI 地址和密码输入在截图中遮挡；本报告不含其值。

## 需求对照

- 规格 W4：新建 → 导入原文并直达制作 → 观察制作流程与确认点；spec `agent-crew.md:35-41` 规定前段流程须在制片主线中交互，硬“停止 / 继续”不经模型；`:180-181` 要求真入口实跑及真模型实书。
- 制作组职责 / UI：spec `agent-crew.md:18-34`、`:96-103`，包括 7 角色及 session 工作区、资料员整理目录 / 设定；`:33` 禁止原始 JSON、内部字段名、未翻译错误码泄漏。
- 取消传播：[decision/spec](绝对路径 `/home/shizuku/Project/Novelive-worktrees/ac-integration/.workflow/specs/agent-crew.md:137-145`) `:138` 规定硬停止要立即停止派发并向活跃 Agent / 可取消工具传 AbortSignal；`:139` 规定 interrupted session 的恢复；`:144` 要求错误本地化封装。
- 开发期费用决策 `.workflow/decisions.md:560-571`：使用所有者中转、文本与图像共用；不设金额上限，日常回放为主、调提示词用 5–10 章切片、每里程碑整本真跑最多一次。本次只用三章原创短篇，不使用所有者样书；因为未通过首次目录门，未生成图像。
- 本次配置的快速/主/写作/视觉/图片模型名称分别为 `deepseek-v4.1-flash`、`devin-swe-2`、`devin-swe-2`、`gemini-3.8-flash`、`gpt-image-2.6-flare`，并通过角色模型设置 UI 分配。来源 `.workflow/decisions.md:560-564`。页面“主模型”连接测试显示成功。

## 按步骤的实跑记录

以下截图均位于 `/tmp/ac-audit/RealPathSmoke/shots/`。

| 步骤 / 操作 | 预期（spec） | 实际观察 / 截图 |
|---|---|---|
| 启动打包 app，检查隔离用户数据目录 | W4 真正的桌面入口；项目与所有者数据隔离 | **通过。** Playwright Electron 报 `packaged=true` / `0.2.0`；userData 是指定 `/tmp` 目录。欢迎页见 `01-welcome.png`。仅此 app 的 Electron 进程启动；后来已结束。 |
| 跳过欢迎并尝试新建 | 未配模型时应明确拦截新建并提供到设置模型的路径（spec `:35`） | **通过。** “新建工程”有模型配置引导，创建按钮不可用；CTA 到 `#/settings/models`。`02-model-guard.png`、`03-settings-from-guard.png`。 |
| 用设置 UI 配置真实供应商 / 模型 | 用户设置模型槽，并且配置完成后不再误报未配；决策 `decisions.md:560-564` | **通过。** 在设置页逐项添加供应商、快速/主/写作/视觉/图片模型并给核心五个模型槽分配；破损角色警告消失。截图 `04-provider-config-masked.png`（地址与 Key 已遮挡）、`05-provider-models-masked.png`、`06-unassigned-roles.png`、`07-configured-model-roles.png`。 |
| 查询模型并纠正 API URL | 决策要求使用中转；OpenAI 兼容请求需落到兼容 API | **先失败后恢复。** 初次将 env 中不含 `/v1` 的中转 origin 原样填进 OpenAI 兼容设置，模型目录请求得到 HTTP 404，UI 提示接口或模型不存在；配置实现 `packages/creator/src/runtime-models.ts:31-50` 对该格式直接请求 `{base}/models`。将 UI 地址改为决策说明中的 `{origin}/v1` 后成功列出目录，主模型“测试”显示“连接成功”（`21-provider-catalog-configured-v1.png`、`22-devin-primary-test-v1.png`）。这是这次审计最初的配置错误，**不记为应用缺陷**；指南 `.env.local` 注释写明 UI OpenAI 地址需带 `/v1`。 |
| 在 GUI 导入三章 TXT | W4/spec `:35-37` 新建选完原文直进制作；支持 TXT | **有条件通过，发现新目录失败。** 首次使用干净 HOME 时，默认目标显示 `~/Documents/Novelive`，应用点击“新建并进入制作”报 `ENOENT … realpath …/Documents/Novelive`；见 `11-import-result.png`。创建该默认目录后重试同一 UI 流程，成功导入、识别 1 卷 3 章、作品名《借潮钟》，直达 crew 页面；`12-crew-after-import.png`。导入可通过手动建目录恢复。**重大**：新用户默认目标在目标目录不存在时阻止创建，不能按标示的默认路径新建工程；spec `agent-crew.md:35` 期待选原文后直接建工程，没有列出先建父目录这一步。源码 `packages/ui/src/pages/import/ImportPage.tsx:338-415` 将导入错误留在本页，实际命令错误内容则在页面呈现。 |
| 启动制作 | 导入直达制作，查看资料员工作推进 | **UI 启动通过；随后失败。** “开始制作”启动了资料员，导航有 7 个角色；`13-crew-started.png`、`15-archivist-session.png`。第一轮由于前述 origin 地址错误返回 404，UI 显示本地化的“所选模型不支持当前请求”，可切换模型；该 404 是配置失误造成，不能归因于模型能力。把模型 URL 改为 `/v1` 并点“继续制作”后，模型测试成功，资料员会话开始真实工具调用。 |
| 观察真实模型对原文的读取 | W4 至少要求观测角色推进至首个确认；资料员按 spec `:118` 整理分卷 / 设定 | **已真实读取三章，但流程失控且未完成确认。** 会话卡片分别显示第一章 4 段、第二章 4 段、第三章 3 段，确认文本为原创书的实际章名。页面“已读至末尾”；`23-archivist-retry-correct-api.png`、`24-live-archivist-processing.png`。同一轮继续请求不存在的 `ch0004`，显示“执行过程中发生未知错误”，随后对多个 `bible_write` 目标重复写入，先出现字段校验失败，再写入角色 / 地点。**大问题**：正确模型与正确 API 下，资料员未正确停在卷内 3 章；不实请求 ch0004 及重复写设定造成非预期错误与落库。没有生成分卷大纲，也未出现可确认的大纲卡。 |
| 跟制片对话 | producer 主线可直聊；spec `:23-29` | **对话提交成功；暴露严重 UI 泄漏。** 发送“只说明当前步骤，先不要启动下一项”；制片开始查 workflow plan 和角色规则并显示计划卡片。展开“思考过程”会把未经包装的英语模型 reasoning 直接呈现给用户（如 “The work is paused because the archivist was interrupted during import…”）；`27-producer-direct-message.png`。页面还在自动生成的用户级任务指令里原样展示内部工具名 `source_read / source_search / bible_write`（`15-16.png`、`23-24.png`）。**重大**：spec `:33` 禁止内部字段名 / 调用细节泄漏；此处不是从源代码推断，而是在运行 UI 直接看见。截图 `29-direct-role-stopped.png` 中“思考过程”也可展开见制片/资料员 reasoning。 |
| 直接与资料员对话 | 完成的角色可原线续聊，角色只改职责范围（spec `:28-30`） | **消息成功发出，但模型没有按“先只总结，不继续工作流或写入新资料”立即停下。** 在已经点击停止的制作里发出这条消息后，资料员先展示多个取消异常并继续更新角色、地点，之后才有“暂停写入”总结。`28-archivist-direct-message.png`、`29-direct-role-stopped.png`。这说明 stop 对 pipeline 的界面状态与 stop 对该活动 Agent 的即时取消不是一回事；见下一项。 |
| 停止 / 继续 | spec `:41` / `:138`：硬按钮不经模型立即停该作品并给活跃 Agent / 工具发中止信号；恢复状态如 `:139` | **按钮 UI 有效；取消传播疑似严重失败。** 工作中点“停止”后页面立即变“已暂停”，角色变“已中断”，`25-stop-while-archivist-running.png`；再次点“继续”会重新忙碌，`26-resumed-archivist.png`。然而原 role timeline 继续出现 ch0001/ch0002/ch0003 读取、字段错误，以及多个角色/地点写入和恢复历史，最终仅在后续对话中显示“已取消”；`29-direct-role-stopped.png` 显示 session 已暂停而时间线仍出现新的“更新地点设定”卡和已完成的模型总结。提示词确实令本次后续对话在它解释“暂停写入”后停止，但不是硬按钮自行立即取消。**重大**：与“立即停止并向活跃 Agent / 支持取消工具传播 AbortSignal”不符；停止后仍可见的角色写入令“仍在派发/能否取消”的结果不确定。未经 UI 时间戳比对数据库，仅按流程操作和 UI 顺序报告，不声称是哪段竞态。 |
| 终止 / 看 console 和日志 | 验收要求保存截图、主/renderer 错误与 creator process logs，停止所有启动的进程 | **完成但子进程日志缺口。** Playwright 页面 `console` 和 `pageerror` 回调写入 `process.log`；没有发现 `renderer:` / 页面运行异常记录。主进程 stderr 中出现 X connection error（属于 xvfb 关闭时的错误）、Native dialog 因主动取消的 `Request cancelled by user`，并记录一轮定位器超时及其他审计脚本选择器失误；不把这些自动归为应用错误。Creator 子进程的 stdout / stderr 没有被本次 harness 单独采到，Electron `index.ts:167-187,229-280` 仅对 utility-process message 处理 ready/heartbeat / 工作消息，没有将 creator 日志转发给测试 stdout；Creator 的底层错误用 project.db session 记录，可见 404 的 `errorMessage` 和用户看的错误卡片。结束后 `pgrep` 未发现本次 driver / packaged app / Xvfb 进程。日志：`/tmp/ac-audit/RealPathSmoke/process.log`。 |

## 逐项已观察到的阻断 / 泄漏 / 错误

1. **重大，默认新项目创建失败：** `Documents/Novelive` 在干净 HOME 不存在时，导入并创建实际返回 `ENOENT: realpath .../Documents/Novelive`；先手动 `mkdir` 才能继续。证据 `11-import-result.png` → `12-crew-after-import.png`。
2. **重大，制作任务未完成首个确认：** API 地址配置纠正且主模型测试成功后，资料员漏出 ch0004 请求、显示未知错误，对角色/地点进行重复操作，本次没有大纲或首章视觉确认卡。证据 `23-archivist-retry-correct-api.png`、`24-live-archivist-processing.png`、`29-direct-role-stopped.png`；项目 SQLite `session` 中 archivist 状态为 `interrupted`，没有发布章节（画面持续显示 `0/3`）。
3. **重大，模型内部思考/流程内部名泄漏：** 展开的思考过程显示原始 English reasoning；主线自动用户消息明确显示 `source_read / source_search / bible_write` 等实现工具名。证据 `27-producer-direct-message.png`（英语）、`15-archivist-session.png` / `23`（任务指令）、`29`（角色消息/完成态）。违反 spec `:33`。
4. **重大，停止不可靠中止活跃角色工作：** UI显示停止 / interrupted 后仍见 session 卡继续出现更新；通过后续聊天 instruct 才出现“已取消”提示。证据 `25`、`28`、`29`，spec `:138` 要求活动 Agent abort。
5. **恢复期间的 UI 错误与审计操作错误：** 手动/native 文件对话框最初用 xdotool 时 wm 不支持 active-window 查询，并取消原生 dialog；Playwright 等 crew 页面、选择器/regex等脚本失配；`22-devin-primary-test-v1` screenshot 命名是在真实“连接成功”测试之后。具体记录在 `/tmp/ac-audit/RealPathSmoke/process.log`；这些是本次自动化/harness 操作异常，不作为产品缺陷。
6. **模型供应商错误可通过修正恢复：** 按 UI OpenAI 兼容填写 origin（没有 `/v1`）导致目录 `/models` 请求 404；随后将 UI 配置改为 `/v1`，目录结果、主模型连接测试和三章真实模型调用均恢复。保留在过程记录但不误报为 app defect。API failure 页面展示 `HTTP 404` 而未展示 JSON 原文。

## 证据位置及命令

- AppImage：`/home/shizuku/Project/Novelive-worktrees/ac-integration/apps/desktop/dist/linux-x64-qcpKv8/artifacts/Novelive-0.2.0-linux-x86_64.AppImage`；以其 `--appimage-extract` 后 `squashfs-root/novelive` 为 Playwright Electron executable。
- 独立 profile / TXT / trace：`/tmp/ac-audit/RealPathSmoke/`；三章原创原文仅保存在 `借潮钟.txt` / UI import。Screenshots 列于 `shots/*.png`。
- 确认文件夹错误：页面看到命令 toast；project dir 创建后在同一页面重试 import；结果为 `~/Documents/Novelive/借潮钟/project.db`。
- 运行日志：`process.log`，只保留脱敏的 stderr 和 Playwright console/pageerror 回调。另曾尝试读取 creator log 目录，未发现 utility process 的可用文件日志；项目库 timeline 可查到会话/工具卡。
- 后端实现的有界引用供排查：`packages/creator/src/runtime-models.ts:31-50`（API 目录 URL）；`packages/ui/src/pages/import/ImportPage.tsx:338-415`（导入和路径错误流程）；Electron creator utility `apps/desktop/src/main/index.ts:167-187,229-280`（utility process 消息处理，不转发 stdout 日志）。

**范围局限：** 视觉定稿、出版章、画风/角色生图均未跑到；停止是因验收要求限制非必要花费，不是把未跑部分当作通过。此次未运行 typecheck / tests，也未修改仓库内容。
