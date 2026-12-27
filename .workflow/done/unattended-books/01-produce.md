# 01: 只用默认选项制作三部原作

**Effort:** unattended-books
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/creator/src/crew/workflow/, tests/e2e-v8/
**Read first:** .workflow/specs/unattended-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes)
**Base commit:** f4b527a79f50b1a35cbde87155f469d3c60b8b3f

- [x] 按书列出原文、实际产出、授权请求、图片、耗时、选择和人工点击。默认流程卡住的步骤是结果，不补造成功。
- [x] 模型设置、导入与确认、导出及观察点击分开；核对每本从选入原文到发布或停住的墙钟时间、原稿和发布摘要、共享账本。单列初次中断、恢复和有明确授权的中转事故清单，清单以外无额外重发。
- [x] 对照制作前估算、实耗和读者上屏拍位。未完成书只列计划拍位，区分参考、退稿、仅一两拍和未交付。

## Progress

- Check before: 913c269db，`.workflow/evidence/unattended/base.log`。
- Review: pass (base f4b527a79f, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/k8-usage.test.ts`，4 项通过。原版桌面新建、按预选确认、发布、导出的逐次回执与校验在 `.workflow/evidence/unattended/` 下的 `trial.json`、`EN/export-receipt.json`、`JA/receipt.json` 和 `ZH/receipt.json`。

## Findings

三次导入均无预计张数。「0 张插图」指原文插图。日文 1 章 82 句、英文 3 章 381 句，独立包可安装，无占位。选文件至发布分别为 2:09:16、4:12:40，含长时间等恢复，不用于比较速度。实际出图分别 16、45 张，其中正文出现 1–2 拍的分别 2、9 张，未直接上屏 3、1 张。日文有一张未上屏的人物图作了九次参考。

中文 373 句的默认轮于 2:26:54 停在绘制，含 2:10:27 等确认。实际故障为试验中转中断，不归因于应用。已收到 27 张，含 8 张退稿、1 张待审。即使中转不出错，主视觉、首章造型 19 张，加最终分镜 39 张新需求，最低也要 58 张，超过单本上限。只留计划拍位，不作成片评分。

三书文字上行次数按日、英、中为 58、155、69，图片上行 57、69、35。首轮额度中断是 57 次明确未受理，和之后排队超时不同。另两次试验事故的原始记录、授权恢复和断电丢失在 `trial.json`、`reboot/audit.json`。英文仅为计费后丢失的那张补 1 个名额；主账保守占用 102，实际落盘 88。曾退回 11 张，10 张技术原因，1 张视觉原因，2 张又被选回。不能把全部退回都当作可以省掉的重画。
