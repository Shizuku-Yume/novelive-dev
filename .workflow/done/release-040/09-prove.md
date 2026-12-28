# 09: 真实工程六个选段与独立盲评

**Effort:** release-040
**Blocked by:** 03, 04, 05, 06, 07, 08
**Task type:** spike
**Covers:** W9
**Files:** tests/e2e-v8/direction.spec.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** 9cb6c8c625fc6181eaa40a528c58bad632acafed

- [x] 真实 Electron 用两份副本仅通过工作台修六处，记录点击、输入、耗时、图片和复用。最多 30 张，两人盲评多数更好、无一更差、相邻台词不受损；三档视口、明暗与四语。
- [x] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Review: pass (base 9cb6c8c625, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 与四语资源共 25 项通过，实机定向测试 3 项通过；选段、提案与「下一处」的首行均完整可见。实机脚本编辑、选段、补画和检查另有 23 项桌面回归通过，24 组视口／主题／语言组合无横向溢出。证据 `.workflow/evidence/v040/workbench/{selection-receipt.json,billing.json,per-case.json,OW-compare.json,WX-compare.json,key24.json,blind/}`、`v040/surface/stage.json`、`continuity-next/log/{art25,screen25,interaction25,script24,viewport-final25,viewport-units,whole25-lint,viewport-ts}.log`。

- 从第 2 行回放到第 9 行、首行离开视口后停止，复位首行可见；选段、提案和下一处回归 3 项通过。收据 `continuity-next/log/{stop25,replay25,replay-check,replay-types,replay-lint}.log`。
- 同场插图回切对照：窗口原稿 73→74 和改稿 78→79 都有冷暖差，另一作品 10→11 没有同样的色调跳变，未证实是通用问题。见 `v040/workbench/illumination.jpg`。
## Findings

两位未参与制作的读者独立盲评，逐段随机交换 A、B，11 票选改后、1 票平、0 票选原版。

| 选段 | 点击 | 输入字符 | 新画 | 等待秒 | 只用原图 | 读者甲 | 读者乙 |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| 《敞开的窗户》坐着转身 | 30 | 176 | 4 | 356.2 | 否 | 改后 | 改后 |
| 《敞开的窗户》帽子和手杖（第 70 句手杖在画外，起身时可见） | 19 | 128 | 2 | 313.4 | 否 | 改后 | 改后 |
| 《敞开的窗户》猎人到窗前 | 10 | 57 | 1 | 174.6 | 否 | 改后 | 改后 |
| 《大铁椎传》介绍高信之 | 8 | 36 | 0 | 7.4 | 是 | 改后 | 改后 |
| 《大铁椎传》对阵喊话 | 12 | 54 | 2 | 139.2 | 否 | 改后 | 改后 |
| 《大铁椎传》落马后合围 | 10 | 64 | 1 | 74.2 | 否 | 平 | 改后 |

从点选台词到采用到草稿计数，含重提、重画和打开对照；不含打开工程、两本书共用的应用与导出步骤。等待是界面等待提案、绘制和采用完成的累计时间，不含人工看图和输入。输入包含标点。10 张均由界面确认，含首轮因视线方向放弃的候选和补拍；最终使用其中 8 张。

两书各从空书库安装，读至末页。逐句比较 90 + 67 句，正文、说话者、句子编号和推进方式均相同。变动画面只在《敞开的窗户》第 65–67、70–74、77–78 句和《大铁椎传》第 5–6、45–48、50–52 句。旧版窗口包另有 19 处 Vera 在本版重发时显示为薇拉，与单独统一名牌的对照包一致；六个盲评窗口没有这项差异。短促冲击按实际播放的触发句核对，不把历史震动值当成后续画面。

《大铁椎传》两位读者都认得出高信之和提刀贼。第一句推近时宋将军头顶略裁，落马后仍骑马，但同一张图把挥椎提前到了合围句，甲因此判平。

《敞开的窗户》在归来后切回原双人立绘时色调从暖转冷，读者都注意到这一点，仍选改后。原场景的双人立绘和背景未更换。
