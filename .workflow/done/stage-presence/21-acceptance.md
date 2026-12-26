# 21: 集成和成片复核

**Effort:** stage-presence
**Blocked by:** 06, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 26
**Covers:** W1, W2, W3, W4, W5, W6
**Files:** packages/ui/src/locales/, packages/creator/src/infra/config/prompts-embedded.ts, CHANGELOG.md
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-locales.test.ts` → 专项通过 (on base: passes，7 项)
**Base commit:** 5f769f6d2294e01892ad4ed6e2ff28354b7cf15d

- [x] 集成者统一更新四语、共享配置和用户可见说明，检查自动行为有独立净胜证据。复验成片组合、草稿与正式版本、模型授权和费用、安装包离线及路线路径。
- [x] W1–W6 逐条写明通过、保留原状或阻塞原因；执行工程门禁及实际桌面路径，清理临时工作树、服务和样本副本。

## Progress

- W1–W2：冻结 38 场 55 窗。朝向只换位置 4 胜 4 平，校色单测 4 胜 1 负 3 平，轻压暗听者 5 胜 3 平。联合检查 24 窗为 15 胜 8 负 1 平，安静画面有时原色更好，可关闭。单拍聚焦 12 窗只触发 3 次（2 胜 1 负）。换脸复试不漂移，入退场、待机、前移和阴影不加入。见 decisions.json、recordings/、screen/。
- 01 已撤销：原做法在工具调用后重排，会混淆重试与作者有意反向改位，编译器补入的退场也不能靠原始指令判等。两次审查否决，无豁免、无代码合入。改用 22–26，先给导演提示，再提供主动比较和采用，不动旧稿。八场复核 4 个有效对话首交都选对，4 个对照均保留。
- W3：TXT 与 Markdown 的导入、重选、试写、确认与采用走 Electron。真实原创样片仅 2 次文字和 1 张背景，确认前零图，重开身份一致；受控服务另证进入制作不重复出图。见 live-sample/metrics.json、registered-e2e.log、identity-e2e.log。
- W4：三种样式盲评各胜一次，只在读者选择后启用；重演定位到首稿超出署名原段后又补交，保留有理由的引用。分叉身份、删除、私语与不同结局见 player-e2e.log、writer-unit.log、union-e2e.log。
- W5：各区三档亮暗截图和键盘流程见 daily-shots、identity-shots、union-shots。480 会话首批可选 216→65 ms，全列表 221→248 ms；旧工程七份恢复通过，离线往返、坏包更新、读档核对见 17-report.txt、18-upgrade.json、19-roundtrip.json。
- 复盘：多处问题源于“看到的版本”和“操作的版本”不同（旧图重试、改完朝向紧接着改非对称、切换分支后删除）。后续涉及付费或写入的功能应在首轮验收中覆盖等待期间改输入和跨对象切换。

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/m5-locales.test.ts` 通过。最终专项 14 个文件 170 项；Electron 5 项；类型、静态检查、依赖边界、桌面构建通过。见 final-{units,ts,lint,boundaries,build,e2e}.log 和 final-shots。独立复核通过，亮底控制图标对比度至少 4:1。
- Review: pass (base 5f769f6d2294e01892ad4ed6e2ff28354b7cf15d, reviewer oracle)
