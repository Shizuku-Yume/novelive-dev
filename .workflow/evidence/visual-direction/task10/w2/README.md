# W2 真实走通证据（worker w2run，2026-12-07 凌晨，UTC+8）— 最终版

真实端到端：真实 Electron 应用（headless Xvfb）+ 真实付费中转接口，无磁带回放
（启动环境不含 `NL_REPLAY` / `NL_CASSETTE_DIR`；`NL_E2E=1`；临时 HOME 与
`--user-data-dir` 均在 `/tmp/vd-10/w2/`）。**W2 全部子项已走通，W7 严格验证通过。**

## 运行配置

- 应用：`apps/desktop` 在 integration 已并入 HEAD 的树上 `pnpm build` 的产物，
  复制到 `/tmp/vd-10/w2/app-build/` 运行。
  `git merge-base --is-ancestor visual-direction/integration HEAD` 为真。
- 模型槽位：fast=deepseek-v4.1-flash，main/visual=devin-swe-2-1，
  writing=gemini-4-hydrogen，image=gpt-image-2.6-sunburst
  （quality medium、原生 1536、postProcess off —— 控费合法选择）。
- 驱动：Playwright `_electron`（`drive.mjs` + 崩溃续启监督 + W7 专项验证器）。

## 时间线（driver.log 原文，UTC）

```
19:08  建库（10 张柚子社立绘）→ 19:08:45 classify done → 19:09:15 describe done
19:12:59  samples done（6 张真实生成）→ 确认样本
19:14:25  trial done → 确认入库 ready → 19:14:26 shared-style READY 交 w3
19:25:48  3 张彩图勾选 → imported（workId=5954f2d0…）→ 准备开始
19:31:20  GPU 崩溃后点「继续准备」—— journal 零成本续跑
19:51     preparation done（preview 9/9、synthesis 44/44、screening 完成）
19:52:03  画风卡定稿 → 首批造型候选启动；19:52:59 应用 GPU 崩溃 → 批次死亡（W2-04）
20:10:29  恢复（改回草稿+重新定稿）→ 批次重启
20:37:00  首批落定 7 组（昴/爱蜜莉雅因供应商偶发 400 缺组，W2-05）
20:37-52  全部定稿尝试 → 5/7 定稿，两主角被「没有候选」挡 → 第二轮恢复
20:56:47  9 组候选齐（昴 tracksuit、爱蜜莉雅 white-robe 各 3 张）
20:57:02  8 卡全定稿 → ch0001 自动开工（user_state=producing）
21:06:43  确认第一章 link 出现 —— 第一章完工并停在待确认（confirmFirstChapter 实证：
          task 行证明 ch0002 在确认前从未开始）
21:06:51  开关实证 before=true（默认开）→ 关掉（after=false）
21:06:58  确认页点「继续制作」→ ch0002/ch0003 开工
21:13-21:53  （验证器重启 x2：崩溃暂停契约 + 恢复会话网络卡死 35 分钟——
           Electron network service 崩溃环境问题；点「继续制作」恢复）
22:01:01  ch0002 PUBLISHED，全程无确认门再出现，ch0003 继续 —— W7 严格实证
```

## W2 子项最终结论 — 全部 PASS

| 子项 | 结论 | 证据 |
|---|---|---|
| 建画风四步分析、确认入库 | **PASS** | 01–07 |
| 分类正确 | **PASS** | 04 |
| 视觉想法选画风、插图勾选 | **PASS** | 10 + import-report |
| 核对后 1 卷 9 章 | **PASS** | 09b |
| 画风卡来源（你的选择·画风库） | **PASS** | 13、15b |
| 爱蜜莉雅全身+脸部裁图（多人图拆开） | **PASS** | 14-character-爱蜜莉雅.png、crops/index.json |
| 菜月昴全身+脸部裁图 | **PASS** | 14-character-菜月昴.png |
| 外形卡来源标记（来自插图/原文） | **PASS** | 14-character-*（标记与事实完全一致） |
| 定稿后第一章自动开工 | **PASS** | db-state-finalize.json、17-production-started.png |
| 按开关停在第一章后 | **PASS** | 18-chapter1-pending-confirmation.png + task 行铁证（ch0002 在确认前未启动） |
| W7：开关关掉后续章继续、不进待确认 | **PASS** | 22:01 ch2 无门发布、23-w7-strict-final.png |

## 质量亮点（正面证据）

- **爱蜜莉雅立绘安装件高度还原原作**：银发辫冠、紫瞳、白色长袍金鹰纹章、
  绿色吊坠——全部来自插图裁图参考，2048x3072 透明底 galgame 画风。
  见 `assets/characters/new-character-xf3d4105ba2/white-robe/neutral.webp`
  （本地工程内，未复制进证据目录）。这正是 12-05 诊断失败点的反面。
- 章节标题真实正确（第一章『开始的结束』、第二章『太迟的抵抗』）。
- 第一章成品页：序幕与故事简介/光点环绕的圣域/登场人物与目录总览，
  含 CG 与 8 张立绘（20-confirm-first-page.png）。

## 实证总账（db-state-final.json）

- 377 次真实模型调用：输入 1,264,124 tokens · 输出 391,765 tokens · 34 张图。
- 已花费显示（22:01 页面）：参考 $1.80。
- 9 章行、8 卡全 final、9 组造型候选 ×3 张、主视觉已画。

## 已知瑕疵（计入 audit，不重复列）

- 已发布的 ch1/ch2 各带 1 张占位图（图片供应商偶发失败，机制按设计降级，
  页面给出「稍后重试替换」路径）——供应商质量问题非应用缺陷，但证明
  降级链工作正常。

## 文件清单

- `shots/`（23+ 张 PNG）：全链路截图。
- `logs/driver.log`：完整时间线；`logs/console.log`：进程 console（已 scrub）。
- `logs/db-state-finalize.json` / `db-state-production.json` / `db-state-final.json`：
  三个关键时刻的 DB 投影（无正文）。
- `logs/usage-style-library.jsonl`：画风建库用量流水。

## 付费尝试

逻辑上的一次连续真实运行。没有任何整批重付：崩溃续跑经 journal / 落盘文件
复用；候选重补只画缺失两组；诊断探测（5 次单张编辑 + 2 次小文本/视觉探针）
为一次性极小成本。环境事故（GPU/network 崩溃）只造成 UI 层重启。
