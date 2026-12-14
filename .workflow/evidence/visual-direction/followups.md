# Gate 第 1 轮 — 后续跟进项（不阻塞收口）

以下条目为 minor / 预先存在（pre-existing）问题，**不在本次打回范围内**，不阻塞任务 10 收口。每条注明来源与一行修复思路。所有者对 W3 的判定（是否不低于第 9 轮）在 flow-close 进行，对比图在 `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10/w3-compare.jpg`。

## 契约审计（gate-audit.md）minor

- **A-02** — 死筛选链：`screenImportedIllustrations`（`packages/creator/src/import/wizard/index.ts:445-556`）及 `classifyIllustrations` / `decodeScreeningImages` / `journaledScreeningVerdicts` / `prompts/import.screening.md` 生产零调用。修复：删除死链或注释保留理由，瘦身对应测试。
- **A-03** — `confirm_visual` 仪式性写入：`scheduler/chapter/commands.ts:64-76` 新路径总是 start+confirmVisual 背靠背。修复：评估去掉新写入路径的 `confirm_visual` 置位（保留旧行兼容重映射）。
- **A-04** — 解码失败的上传按彩色计入画风候选：`session.ts:1000-1015`。修复：把「索引无记录」的上传排除出画风候选（方向反过来，少给不错杀），权衡由维护者定。
- **A-05** — 视觉模型选型（flash-lite vs neon 速度/精度权衡）决策层悬而未决。修复：flow-close 时写进 `.workflow/decisions.md`。

## W2 真实走通（gate-audit-w2.md）minor / 观察

- **W2-01** — EPUB 自动分卷对中文版目录结构不友好（`import/epub/index.ts:380-402`），「跳过核对」会把制作跑在只有封面简介的卷上。修复：改进嵌套 navPoint 的分卷启发式，或对只有封面/简介的卷给出警告。
- **W2-02** — 17 张插图逐张勾选繁琐、复选框组每次勾选整组重渲染（`ui/src/pages/import/Review.tsx:486-552`）。修复：批量选择（全选/全不选/按类型）+ 勾选局部化渲染。
- **W2-03** — Linux headless 下 GPU 进程崩溃杀死整个 Electron 主进程；叠加 `secrets.key` 在 keychain transient 失败时被永久重生成、丢全部配置（`apps/desktop/src/main/secrets.ts:104-118`）。修复：密钥链解密失败时区分「彻底损坏」与「一时失败」，一时失败不重生成；GPU 崩溃考虑 `--disable-gpu` fallback。
- **W2-08** — 设定集整理出重复角色实体（莱因哈鲁特两条、水果店老板两条，别名表相同）。修复：别名完全相同时强制合并，清理 `-3` 后缀 id 的半去重残留。
- **35 分钟静默停滞观察** — 半死网络栈下流式调用全挂且不触发任何超时，90 秒空闲看门狗与传输重试都未生效。修复（观察项，不定级）：把「长时间零事件」当作可恢复异常，加一层空闲看门狗。

## W3 出图对比（gate-audit-w3.md）

- **W3-01** — **PRE-EXISTING（main 上已存在），高优先级**：`spriteFrameIssue` 的 top/left/right 1px 贴边检查使高马尾女性立绘在默认（样本）档失败率 0/4。非本 effort 引入（`git diff 0773c093..HEAD` 对 `check.ts` 零改动），但 W3 第一次把它暴露成可复现阻塞面。修复方向（三选或组合）：构图句写量化头顶/两侧留边要求；对 `frame.top===0` 启用 paint 已有的 framingRecovery 强提示通道；检查端容忍极小触边比例。
- **W3-02** — `selectStyleReferences`（`pipeline/art/drawing.ts`）把异性样本填充进 4 张参考，与画风库自身 picker（`analysis/steps.ts`，排除冲突）不一致。spec 字面未禁止填充，但语义存疑，**留所有者裁决**。修复：统一两个 picker 的冲突排除策略。
- **W3-03** — 试画产物本身过不了生产取景检查（试画通道不做取景检查）。修复：试画通道也跑取景检查或明确文档说明差异。
- **W3-04** — 无 workId 时视觉审核评分/分项不落任何持久记录。修复：出图类测试/实跑把审核结论写进证据。

## 视觉 / 设计复核（gate-audit-visual.md / gate-audit-design.md）未分配项

- **V-03** — 左栏角色名与卡头标题短暂不同步（角色 N ↔ 实名）。修复：`visualCardName` 改用与卡头同一条 bible 读取链（与 08 的 W2-06 修复同源，本项记其拼接态表现）。
- **D-08** — 工作台没有改换画风来源的入口，自动选择不可申诉。修复：补来源切换（三卡单选或 ⋯ 菜单），后端加对应命令。
- **D-09** — 外形字段来源图标无悬停释义（若 08 未顺手修）。修复：两个来源图标包 `<Tooltip>`。
- **D-10** — 参考图 caption 省略丢识别信息 + 不对齐（与 V-02/V-04 同源，若 08 未顺手修）。修复：识别信息前置 + 容器约束在图像同宽内左对齐。
- **D-11** — 空槽上传区深色下边框过淡；样张卡两个操作同权重（若 08 未顺手修）。修复：虚线提一档；「用这张」升 secondary。
- **D-12** — 样张/造型候选选择范式不一致（并入 D-03 的修复）。
- **D-13** — toast 水平居中基准含 Agent 面板，面板打开时骑在接缝上。修复：toast 随主区域居中或固定右下。
- **D-14** — 画风库标签 chip 可点击但无可供性（若 07 未顺手修）。修复：加 chevron / 悬停态。
- **D-15** — Stepper running 步反白实底 chip 比主操作还抢眼（若 07 未顺手修）。修复：running 态改 accent-wash + 细线 spinner。
- **V-05** — 模态 scrim 使用 backdrop-filter 模糊（全局 Modal 组件，沿用任务 08 已知遗留 n6）。修复：按 DESIGN.md 裁决后全局收紧，与本两屏无关。

## 所有者待定

- **W3 判定**（是否不低于第 9 轮）由所有者在 flow-close 进行，对比图：`/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10/w3-compare.jpg`。
- **W3-02** 异性填充是否可接受：所有者裁决后可降级或要求修复。

## 第 2 轮复核新增（minor，不阻塞）

- **R2-m3** — 筛选进度 total 把解码失败的视觉想法上传图也计入，但这些图在 `import/wizard/index.ts:643-651` 进裁切前就被跳过、永不触发 `onProgress`，运行中进度少 1 张。修复：解码失败也 advance 一次，或从 total 里排除。
- **R2-m4** — `packages/ui/src/components/Form.module.css:64-90` 的 `.select` / `.compactSelect` 仍用浅色白卡上隐形的 `--white-80` 边框（D-02 同形缺陷）。修复：改用 `--hairline-strong` 并核对设定集/设置抽屉。
- **R2-m6** — 整组全败的造型候选每次打开工程自动重烧一批（`session.ts` 恢复探针，测试钉死「每会话一轮」）；provider-unsupported 类永久性失败会重复付费。修复：持久化「已因永久失败放弃」标记或对 provider-unsupported 不自动重试。
- **R2-flake** — `tests/e2e/m4-window-state.spec.ts:14` 在全量 8 worker 并行下仍偶发失败（期望 700x500 得到 1080x720），单跑 3/3 通过。修复：等几何落稳的判定再放宽，或把该 spec 放进串行项目。

## 任务 14（合并审计 gate-audit.md，minor，不阻塞收口）

- **T14-01** — 画风详情页「确认入库」按钮前置条件未对齐后端：`StyleDetailPage.tsx:262-263` 仍为 `referenceMode !== 'samples' || confirmedSampleCount > 0`，原图模式 0 确认样本时按钮未同步禁用（后端 `commands.ts:454-464` 以 `invalid_state` 拒绝，无绕过风险）。修复：前端门槛条件与后端统一。
- **T14-02** — 「导入的作品」页签 `PackageWorkCard` 不展示包内 `mainVisual`（`LibraryPage.tsx:608-651`；`share/installed.ts:28-35,66-68` 未透传）。修复：`installed.ts` 透出 mainVisual 缓存路径与版本，`PackageWorkCard` 按「我的工程」同一方式消费并回退 `GradientCover`。
- **T14-03** — 作品概览页 `HeroCard` 与侧边栏「当前作品」缩略图仍无条件渲染 `GradientCover`（`WorkPage.tsx:258-260`、`AppShell.tsx:818-820`），与已接入 mainVisual 的书库封面不一致。修复：两处一并消费 `mainVisual`（含版本 query 与失败回退）。
- **T14-04** — `WorkSettings` 抽屉内四个设置分组复用 `.glass-panel`（`WorkSettings.tsx:500,595,646,868`、`base.css:163-177`），亮色模式下实底抽屉上仍触发 `backdrop-filter`，违反 DESIGN.md 实底 chrome 不用 backdrop-filter 的约定。修复：抽屉内分组改用不带 backdrop-filter 的表面 token 面板。
- **T14-05** — 无主视觉且未设主色时「恢复为主视觉取色」按钮仍以禁用态占位渲染，且主色输入框缺 `.input[aria-invalid]` 错误样式（`WorkSettings.tsx:673-717`、`Form.module.css:16-33`），非法 hex 仅靠 Toast 无视觉纠错态。修复：`hasMainVisual` 为 false 时不渲染恢复按钮；`Form.module.css` 补 `[aria-invalid="true"]` 输入框错误样式。
- **T14-06** — `LibraryPage.module.css:355` 字面量 `gap: 2px` 违反间距只用 `--space-*` 约定。修复：改 `var(--space-px-2)`（或最近语义 token）。
- **T14-07** — **PRE-EXISTING**：m2-gate Electron 重录链腐烂——`tests/fixtures/cassettes/m2-gate/relay.mjs` 的 `dispatchChat` 不识别 kernel 化 `scene.write` 的 `submit_scene` finish tool（只认识 `submit_summary`/`submit_title`/`submit_rule_drafts`），README 的 `record.mjs` 重录命令是死命令。非本 effort 引入（relay.mjs 自 4175be28 / 2026-11-28 起如此，scene-write kernel 自 48b1f2b6 / 2026-11-29 起用 `submit_scene`，均早于基线 0773c093）；strict 回放链完好，断的只是再生能力。修复：relay.mjs 补 `submit_scene` 分发（参照同目录 `author.ts` 的实现），按 README 实跑一次 record.mjs 验证。
- **T14-08** — e2e harness flake：`startWindowManager` 等 openbox 注册 `_NET_SUPPORTING_WM_CHECK` 的 10s 预算（`tests/e2e/support/window-manager.ts:63`）在 8 worker 并行 + `/tmp/.X*-lock` 残留竞争下超时（run3 击中 `m4-single-instance.spec.ts:152`，失败落点随机）。修复：放宽预算/加重试，或套件启动前清理 `/tmp/.X*-lock` 残留、复用 display 号段。
- **T14-09** — e2e 环境负载 flake（非产品 bug，干净基线对照已确认 environmental）：`m3-controls.spec.ts:239` 整测试 30s 超时、`m4-window-state.spec.ts:95` maximized 轮询 5s 超时，均为并行负载下 X11/WM 往返时序竞争。修复：与 T14-08 一并考虑——放宽时序预算、重试或对时序敏感 spec 降并行度/串行项目（与既有 R2-flake 同源）。
