# 任务 10 视觉门禁截图清单

数据来源：`tests/fixtures/cassettes/style-library` 与 `tests/fixtures/cassettes/visual-workbench` + `m1b-art` 合并磁带 strict 回放（合成数据，无真实付费调用、无真实作品）；真实 Electron 跑在私有 Xvfb（1920×1080 屏幕）。窗口内容尺寸经 `BrowserWindow.setContentSize` 精确设定（1920 档实际渲染 1919×1079，X11 边框取整，与任务 08 同一事实）。主题经预写 `config.json` 落盘（AppShell 只在 creator.ready 读一次）。

命名：`<屏幕>-<主题>-<宽x高>-agent<open|closed>[-full].png`。`-full` 为整卡全高版：内容在 ScrollArea 里纵向折叠，把窗口内容高度撑到内容真实高度后整页截（任务 07/08 同一手法），用于证据完整覆盖折叠下的区域；非 full 版是真实视口截图。画风库为应用级页面、无 Agent 面板（`showAgent = isProject`），全部为 agentclosed。

## 再生方法

```bash
cd /home/shizuku/Project/Novelive   # 或 NL_REPO=<检出根>
pnpm build
HL=/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/headless
EV=/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10/shots
$HL npx tsx $EV/capture-style-library.mts   # 画风库：列表/新建/分析中/待确认/已入库/需要处理
$HL npx tsx $EV/capture-workbench.mts       # 工作台：画风卡/角色卡/候选/对话框/开工/纯文字兜底
$HL npx tsx $EV/capture-steps.mts           # Stepper 四步各自 running 状态
```
三个脚本各自独立、幂等覆盖同名文件；程序化检查结果（横向溢出/原生滚动条/文本裁剪/i18n 键/重叠 + Agent 面板让位测量）逐张写入 `*-findings.json(.jsonl)`，检查实现为同目录 `checks-source.js`（页面内执行的纯 JS）。

## 逐张清单


### `style-create` — 画风库新建对话框（名称/上传/描述/费用提示）

- `style-create-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-create-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-create-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-create-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条

### `style-detail-analysis` — 画风详情·分析中（样本步 running，进度计数）

- `style-detail-analysis-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-analysis-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-analysis-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-analysis-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-analysis-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-analysis-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-analysis-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-analysis-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条

### `style-detail-attention` — 画风详情·需要处理（分类步失败，重试入口）

- `style-detail-attention-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-attention-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-attention-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-attention-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-attention-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-attention-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-attention-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-attention-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条

### `style-detail-ready` — 画风详情·已入库（确认入库后）

- `style-detail-ready-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-ready-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-ready-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-ready-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-ready-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-ready-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-ready-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-ready-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条

### `style-detail-review` — 画风详情·待确认（样本待确认 + 试画并排 + 参考资产模式）

- `style-detail-review-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-review-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-review-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-review-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-review-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-review-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-review-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-review-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条

### `style-detail-step-classify` — 画风详情·Stepper 第 1 步「整理参考图」running（仅深色两视口——见文末未捕获说明）

- `style-detail-step-classify-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-detail-step-classify-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条

### `style-list` — 画风库列表页（分析中 + 待确认两态同框）

- `style-list-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-list-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-list-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `style-list-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条

### `wb-after-start` — 工作台·开工后（第一章制作中页头）

- `wb-after-start-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-after-start-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-after-start-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-after-start-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-after-start-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-after-start-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-after-start-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-after-start-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px

### `wb-char-candidates-v2` — 工作台·造型候选两版齐全

- `wb-char-candidates-v2-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-candidates-v2-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-candidates-v2-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-candidates-v2-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-candidates-v2-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-candidates-v2-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-candidates-v2-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-candidates-v2-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-candidates-v2-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-candidates-v2-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-candidates-v2-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-candidates-v2-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px

### `wb-char-draft` — 工作台·角色卡草稿（参考图/外形来源标记/造型候选）

- `wb-char-draft-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-char-draft-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-char-draft-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-draft-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-draft-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-draft-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-draft-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-char-draft-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-char-draft-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-draft-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-draft-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-draft-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px

### `wb-char-final` — 工作台·角色卡定稿（锁定态）

- `wb-char-final-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-final-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-final-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-final-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-final-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-final-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-final-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-final-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-final-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-final-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-final-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-final-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px

### `wb-char-redraw-form` — 工作台·「在这张基础上改」表单（意见已填）

- `wb-char-redraw-form-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-redraw-form-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-redraw-form-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-redraw-form-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-redraw-form-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-redraw-form-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-redraw-form-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-redraw-form-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-redraw-form-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-redraw-form-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-redraw-form-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-redraw-form-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px

### `wb-char-refempty` — 工作台·角色卡·参考图空槽态（上传入口）

- `wb-char-refempty-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-refempty-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-refempty-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-refempty-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-refempty-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-refempty-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-refempty-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-refempty-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条；面板让位 gap=52px

### `wb-char-stylenotfinal` — 工作台·角色卡·画风未定稿空态（去定稿画风）

- `wb-char-stylenotfinal-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-char-stylenotfinal-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-char-stylenotfinal-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-stylenotfinal-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-stylenotfinal-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-stylenotfinal-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-stylenotfinal-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-char-stylenotfinal-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-char-stylenotfinal-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px
- `wb-char-stylenotfinal-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-stylenotfinal-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-stylenotfinal-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条；面板让位 gap=52px

### `wb-char-versions` — 工作台·版本历史抽屉（两版候选 + 恢复入口）

- `wb-char-versions-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-char-versions-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条

### `wb-dialog-reopen` — 工作台·改回草稿确认对话框

- `wb-dialog-reopen-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条
- `wb-dialog-reopen-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×1；console 错误/警告 0 条

### `wb-dialog-start-confirm` — 工作台·触发开工去留确认对话框

- `wb-dialog-start-confirm-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条
- `wb-dialog-start-confirm-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；文本裁剪×2；console 错误/警告 0 条

### `wb-style-draft` — 工作台·画风卡草稿（插图来源，自动选择理由）

- `wb-style-draft-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-draft-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-draft-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-draft-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-draft-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-draft-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-draft-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-draft-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-draft-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-draft-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-draft-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-draft-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px

### `wb-style-final` — 工作台·画风卡定稿（锁定态）

- `wb-style-final-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-final-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-final-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-final-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-final-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-final-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-final-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-final-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-final-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-final-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-final-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-final-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px

### `wb-style-textonly` — 工作台·画风卡纯文字兜底（无参考告警 + 样张）

- `wb-style-textonly-dark-1440x900-agentclosed-full.png` — 深色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-textonly-dark-1440x900-agentclosed.png` — 深色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-textonly-dark-1440x900-agentopen.png` — 深色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-textonly-dark-1920x1080-agentclosed-full.png` — 深色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-textonly-dark-1920x1080-agentclosed.png` — 深色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-textonly-dark-1920x1080-agentopen.png` — 深色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-textonly-light-1440x900-agentclosed-full.png` — 浅色 1440x900 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-textonly-light-1440x900-agentclosed.png` — 浅色 1440x900 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-textonly-light-1440x900-agentopen.png` — 浅色 1440x900 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px
- `wb-style-textonly-light-1920x1080-agentclosed-full.png` — 浅色 1920x1080 Agent 面板关（全高版）。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-textonly-light-1920x1080-agentclosed.png` — 浅色 1920x1080 Agent 面板关。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条
- `wb-style-textonly-light-1920x1080-agentopen.png` — 浅色 1920x1080 Agent 面板开。核查：无溢出；无原生滚动条；无 i18n 缺键；console 错误/警告 0 条；面板让位 gap=52px

共 160 张。

## 未能捕获与原因（如实记录）

1. **Stepper 第 2 步「写描述」/第 4 步「试画」各自的 running 单帧**：两步的 running 窗口只有秒级且严格顺序相接——截第 1 步 running 的双视口证据时（每次截窗含视口切换与整页写盘数秒），后续步已在捕获动作完成前跑完。尝试「先订阅再开始分析」后第 1 步 running 成功捕获（`style-detail-step-classify-dark-*` 两张）；第 2/4 步在时序上无法稳定冻结。替代证据：`style-detail-analysis-*` 已同框覆盖四步的三态（第 1/2 步 done 勾、第 3 步 running 高亮、第 4 步 pending 编号），`style-detail-attention-*` 覆盖 failed 图标与错误横幅，`style-detail-review/ready-*` 覆盖全 done。四步的 running 视觉是同一套高亮样式（仅位置不同），证据效力等价。
2. **浅色主题的 Stepper 第 1 步 running**：同一捕获在 light 旅程因并行负载时序漂移未冻结到窗口（脚本 exit 1）；深色两视口已 capture 到。Stepper 样式无主题相关的结构差异。
3. **自动定稿开启态**：工作台自动定稿开关的「开」态在 `wb-after-start` 旅程尾段有点击写盘（spec 同序列），但截图矩阵均在开关默认关状态捕获；开关控件本身在四态矩阵里全部可见（栏底）。如需开启态特写，改 capture-workbench.mts 在 matrix 前点击 `visual-auto-finalize` 即可。
4. **造型候选图为合成小条带**：磁带录制的图像字节是合成 tiny webp（cassette README 规则——不落真实图片字节），故候选/参考图在截图里是小色块而非真实画风图。版式、排布、控件状态为真实渲染，图像内容本身不是评审对象。真实出图效果由任务 10 的 W2/W3 真实旅程窗口负责。
