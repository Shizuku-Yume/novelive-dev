# task13 真实验证回执（Re0 第一卷多人插图含配角裁切与外形卡读图）

- **日期**：2026-12-07
- **执行人**：`w13-realcheck`
- **工作树基线**：`/home/shizuku/Project/Novelive-worktrees/vd-13`（代码已落地 `knownCharacterRoster` 供 `preparation.ts` 与 `session.ts` 的 `runCropPass` 使用，以及 `classifyVisualIdeaUploads`）
- **结论**：**PASS**

## 运行配置与命令

- **输入**：Re0 第一卷 EPUB（从只读源复制到 `/tmp/vd-13/Re0-01.epub` 导入），合并为 1 卷 9 章（保留全部正文），仅勾选 1 张含配角的多人彩色插图 `illustration-6`（艾尔莎 + 水果店老板/卡德蒙 + 菲鲁特）。
- **环境隔离**：临时 `HOME=/tmp/vd-13/realcheck/home`、临时工程与 `userData` 均位于 `/tmp/vd-13/realcheck/run/`；关闭磁带回放（删除 `NL_REPLAY` / `NL_CASSETTE_DIR` 等环境变量）；从 `/home/shizuku/Project/Novelive/.env.local` 加载接口配置（未记录任何密钥或中转地址）。
- **模型槽位**：
  - `fast`：`deepseek-v4.1-flash`（`anthropic-messages`）
  - `main`：`devin-swe-2-1`（`openai-responses`）
  - `visual` / `illustration-screening`：`gemini-4-neon`（`openai-completions`，`vision: true`）
  - `image`：预算上限设为 `images: 0`（`autoFinalize: false`，全程不触发出图）
- **运行入口**：直接驱动真实生产准备流程（`importFileProject` → `reviseTxtProject` → `createProduction` → `session.start()` / `session.continue()`），覆盖 `preparation.ts` 的 `cropPass`、二轮 `synthesizeVolume` 读图重写外形卡，以及 `session.ts` 的 `runCropPass` → `writeCropReferences`。
- **执行命令**：
  ```sh
  set -o pipefail && set -a && source /home/shizuku/Project/Novelive/.env.local && set +a && \
  HOME=/tmp/vd-13/realcheck/home pnpm exec tsx /tmp/vd-13/realcheck/run-realcheck.ts --resume \
  2>&1 | tee /tmp/vd-13/realcheck/attempt2-finish.log
  ```

## 尝试次数说明

- **第 1 次尝试**：脚本初版为 `fast` 槽位显式写了 `maxOutputTokens: 8192`，导致预读第 7 个单元在 `deepseek-v4.1-flash` 上触发 `reasoning_limit` 停止（预读已完成 6/9 落盘 `run_journal`）。
- **第 2 次尝试（经 journal 续跑完成）**：将 `maxOutputTokens` 改为 `null` 后用 `--resume` 续跑；首轮综合与 `illustration-6` 裁切均一次成功（`cropIndex` 3 人全部落盘），二轮综合中途依次遇到 900s bash 超时与脚本侧 400 万 token 预留预算软上限（`SpendBudgetError`），放宽脚本预算上限到 50M tokens（仍保持 `images: 0`）并放大 bash 超时至 1800s 后经 `run_journal` 续跑一次跑通，`preparationStatus` 达到 `done`。

## 验证结果（全部通过）

1. **全书人物名单**：共 10 名角色，其中主要角色（`major: true`）7 名、非主要角色（`major: false`）3 名（包含**水果店老板** `new-character-x9d160dd0e5`、帕克、阿顿阿珍阿汉）。
2. **多人插图裁切（`illustration-6`）**：`gemini-4-neon` 一次成功识别并裁出图中全部 3 名角色，0 失败（`failures: []`）：
   - **水果店老板**（`new-character-x9d160dd0e5`，`major: false` 非主要角色）：置信度 `0.99`，生成全身裁图与脸部裁图。
   - **艾尔莎·葛兰西尔特**（`new-character-xacd35be86d`，`major: true`）：置信度 `0.99`，生成全身裁图与脸部裁图。
   - **菲鲁特**（`new-character-xca5d635beb`，`major: true`）：置信度 `0.99`，生成全身裁图与脸部裁图。
   - 经人工看图核对 `crops/*.png`，3 人的全身与脸部裁图均准确干净、无错框/混入他人。
3. **非主要角色 `references` 写入**：`水果店老板` 的设定集条目写入两条参考：
   - `source/imports/illustrations/crops/illustration-6-new-character-x9d160dd0e5-body.png`（`illustration-6 · 全身参考`）
   - `source/imports/illustrations/crops/illustration-6-new-character-x9d160dd0e5-face.png`（`illustration-6 · 脸部参考`）
4. **非主要角色外形卡读图重写**：二轮综合由 `gemini-4-neon` 读取上述裁图重写 `水果店老板` 外形卡，`appearance.sources` 的 `description`、`hair`、`eyes`、`clothing` 4 项全部标为 `"illustration"`，外观字段准确反映插图细节（绿色短发与绿色山羊胡、黑底红饰带头巾、敞胸金边流苏黑色无袖短马甲、紫红与白色腰布）。
5. **工作台左栏隔离**：`workbenchCards` 仅包含 `style` 与 7 名主要角色卡，`水果店老板` 等非主要角色未进入工作台左栏（`inWorkbenchRail: false`）。

## 用量统计（累计含续跑）

- `preview`（`deepseek-v4.1-flash`）：13 次调用，输入 111,630 / 输出 41,649 tokens，参考费用 $0.0837
- `synthesize`（`devin-swe-2-1`）：175 次调用，输入 586,935 / 输出 93,123 tokens
- `synthesize`（`gemini-4-neon`，读图重写外形卡）：13 次调用，输入 57,476 / 输出 20,267 tokens，参考费用 $0.5032
- `draw`（`gemini-4-neon`，插图框选裁切）：3 次调用，输入 57,367 / 输出 10,343 tokens，参考费用 $0.3272
- 图像生成调用：0 次

## 证据文件清单

- `README.md`：本说明文档
- `realcheck-run.log`：完整运行标准输出（已脱敏，不含密钥与原文正文）
- `crop-index.json`：`source/imports/illustrations/crops/index.json` 完整框选索引
- `verification-report.json`：角色清单、裁切命中、`references`、`appearanceSources`、工作台卡列表及用量汇总（不含小说正文与密钥）
- `crops/`：裁切产物缩略/小图（3 人共 6 张 PNG，未包含原始 EPUB 整页插图）：
  - `illustration-6-new-character-x9d160dd0e5-body.png` / `-face.png`（水果店老板，非主要角色）
  - `illustration-6-new-character-xacd35be86d-body.png` / `-face.png`（艾尔莎·葛兰西尔特）
  - `illustration-6-new-character-xca5d635beb-body.png` / `-face.png`（菲鲁特）
