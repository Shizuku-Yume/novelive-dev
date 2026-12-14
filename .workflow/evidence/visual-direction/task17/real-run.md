# 任务 17 真实验证：林夏（高马尾女性）样本档立绘出图 2 次

- **日期**：2026-12-07（17:23–17:26 +08:00）
- **工作树源码**：`/home/shizuku/Project/Novelive-worktrees/vd-17/packages/creator/src/pipeline/art/{check,draw,paint,prompt,production,style-binding}.ts`
- **取景规则版本**：`packages/creator/src/pipeline/art/check.ts` 容忍阈值 `maxEdgeContactRatio = 0.012`（顶/左/右任一边线 `alpha >= 128` 像素数超过对应边长 `1.2%`，即顶边 `≈24px@2048w` / `≈12px@1024w`、侧边 `≈37px@3072h`，才判 `spriteFrameIssue`；已针对当前最终版 `check.ts` 对两轮原始图与成品图复核确认结论一致）。
- **画风库**：从 `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task10/shared-style/` 拷贝至 `/tmp/vd-17/real/shared-style/`，`aaf08abb5361`「柚子社-Re0实测」（`referenceMode = samples`，`version = 1`，`status = ready`）。
- **出图角色**：`linxia/sport`（林夏，高马尾女性；设定与 `task10/w3-draw-script.ts` 一致，每次独立临时工程，单候选 `candidateCount = 1`、`retries = 1`）。
- **产出证据**：
  - 成品立绘：`attempt-1-林夏.png`（2048×3072）、`attempt-2-林夏.png`（2048×3072）
  - 原始命令输出日志：`real-run.log`（已脱敏，不含密钥与中转地址）

## 运行命令

```bash
set -a && source /home/shizuku/Project/Novelive/.env.local && set +a
HOME=/tmp/vd-17/real/home pnpm exec tsx /tmp/vd-17/real/draw-linxia.ts 1
HOME=/tmp/vd-17/real/home pnpm exec tsx /tmp/vd-17/real/draw-linxia.ts 2
HOME=/tmp/vd-17/real/home pnpm exec tsx /tmp/vd-17/real/measure-edge.ts \
  /home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task17/attempt-1-林夏.png \
  /home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task17/attempt-2-林夏.png \
  /tmp/vd-17/real/attempt-1/raw-gen-1.png \
  /tmp/vd-17/real/attempt-2/raw-gen-1.png
HOME=/tmp/vd-17/real/home pnpm exec tsx /tmp/vd-17/real/verify-final.ts
```

## 两次出图结论汇总

| 轮次 | `drawRegistered` 结果 | `checkImage` 判定（原始 1024×1536 / 成品 2048×3072） | `spriteMargins` 留边重试是否触发 | 生图调用次数 | 文本调用次数（画师 / 审核） | 耗时 |
| --- | --- | --- | --- | --- | --- | --- |
| 第 1 次 (`attempt-1`) | `drawn` | `pass` / `pass` | 否（`framingRetryFired = false`） | 1 | 2（1 次填槽 + 1 次视觉审核） | 62.0s |
| 第 2 次 (`attempt-2`) | `drawn` | `pass` / `pass` | 否（`framingRetryFired = false`） | 1 | 2（1 次填槽 + 1 次视觉审核） | 82.8s |

注：两次请求 `/images/edits` 的 `prompt` 中基准 `spriteMargins` 仅出现 1 次，均未出现作为技术重试补注的第 2 次 `spriteMargins`；`imageCallCount` 均为 1，总计真实生图 2 次。

## 边沿接触量化测量表

以 `check.ts` 判定口径 **`alpha >= 128`** 为准测量成品图（2048×3072，另附进入 `checkImage` 的原始生成图 1024×1536 对照）：

| 图像（尺寸） | 边 | 接触像素数 (`count`) | 相对边长占比 (`countFrac`) | 最长连续接触段 (`longestRun`) | 最长段占比 (`longestRunFrac`) | 接触带深度 (`runBandDepth` / `Frac`) | 连通分量深度 (`componentDepth` / `Frac`) | 不透明留边 (top/left/right px) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `attempt-1-林夏.png` (2048×3072) | top | 0 | 0 | 0 | 0 | 0 / 0 | 0 / 0 | 21 / 347 / 276 |
| `attempt-1-林夏.png` (2048×3072) | left | 0 | 0 | 0 | 0 | 0 / 0 | 0 / 0 | — |
| `attempt-1-林夏.png` (2048×3072) | right | 0 | 0 | 0 | 0 | 0 / 0 | 0 / 0 | — |
| `attempt-1/raw-gen-1.png` (1024×1536) | top / left / right | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 10 / 173 / 138 |
| `attempt-2-林夏.png` (2048×3072) | top | 0 | 0 | 0 | 0 | 0 / 0 | 0 / 0 | 11 / 371 / 211 |
| `attempt-2-林夏.png` (2048×3072) | left | 0 | 0 | 0 | 0 | 0 / 0 | 0 / 0 | — |
| `attempt-2-林夏.png` (2048×3072) | right | 0 | 0 | 0 | 0 | 0 / 0 | 0 / 0 | — |
| `attempt-2/raw-gen-1.png` (1024×1536) | top / left / right | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 5 / 185 / 106 |

补充（全 alpha `alpha > 0` 口径）：两张图边线上存在极微弱半透明像素残留（`attempt-1` 顶/左/右最大 alpha 为 `1 / 1 / 0`，`attempt-2` 为 `7 / 1 / 0`），属生成图透明底边缘的不可见抗锯齿微尘，远低于 `check.ts` 的 `alpha >= 128` 门槛。

## 真实观感与规则判定核对

- **第 1 次 (`attempt-1-林夏.png`)**：高马尾、黑发蓝眼、白底蓝边运动短袖、藏青运动短裤与橙色护腕均完整呈现，头顶呆毛与高马尾上缘距画布顶边有清晰留白（1024×1536 原生留白 10px，放大至 2048×3072 后为 21px），左右留白充足（347px / 276px），无任何裁切或发丝触边。新规则首轮直接判 `pass`，未发生误拦。
- **第 2 次 (`attempt-2-林夏.png`)**：人物造型同样完整，头顶呆毛尖非常接近上沿（1024×1536 原生留白 5px，2048×3072 为 11px），左右留白充足（371px / 211px），头部、高马尾、肩臂均无裁切，也没有 `alpha >= 128` 的发丝尖碰边。新规则首轮直接判 `pass`（按 `0.012` 阈值，顶边 `≤ 24px@2048w` / `≤ 12px@1024w`、侧边 `≤ 37px@3072h` 的细小发丝触边也不会判 `spriteFrameIssue`）。
- **覆盖边界说明与对比**：两次真实出图在 `alpha >= 128` 口径下三边均未触边（接触像素数均为 `0`），因此这两次实跑证明了新规则在样本档高马尾女性立绘上**无误拦**（2/2 一次 `drawn`），但**并未直接触发容忍分支本身**（`0 < contactRatio <= 0.012` 的发丝触边放行与超阈值拦截由单测及 `measure.md` 覆盖验证）。与 W3 在同一画风库样本档下连续两轮被拦相比（`followups.md` W3-01），本次 2/2 均一次通过 `checkImage` 与视觉审核，未出现误拦或漏拦裁切图。
