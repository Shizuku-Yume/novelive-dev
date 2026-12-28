# Closeout: release-040

**Accepted:** 2026-12-28 by 维护者（6658）

## Shipped

[Novelive 0.4.0](https://github.com/Shizuku-Yume/Novelive/releases/tag/v0.4.0) 已发布。开发候选 `889df78cb`，公开提交 `7f9bcbaae`。两书 157 句仅选中 19 句改变舞台，独立盲评 11 好、1 平、0 差。Windows、macOS、Linux 打包通过；真实模型制作及空书库离线读完通过。公开版全部文件校验与 0.3.8 公开源原位更新通过。

- [03](./03-contract.md) 补图依赖、选段边界通过；复核通过，基线 `e4ba3d8671`。
- [04](./04-paint.md) 授权、额度与重试通过；复核通过，基线 `8bd48e7738`。
- [05](./05-adopt.md) 预览绑定与原子采用通过；复核通过，基线 `8bd48e7738`。
- [06](./06-panel.md) 选段、键盘与 24 组显示组合通过；复核通过，基线 `8bd48e7738`。
- [07](./07-review.md) 五项桌面检查流程通过；复核通过，基线 `8bd48e7738`。
- [08](./08-art-ui.md) 绘制中离开、单张确认与复用通过；复核通过，基线 `8bd48e7738`。
- [09](./09-prove.md) 两书六处通过，10 张图；复核通过，基线 `9cb6c8c625`。
- [10](./10-refs.md) 名牌与对白保留完整用图引用通过；复核通过，基线 `e4ba3d8671`。
- [11](./11-candidate.md) 41 项通过，最终包走查用图 4 张；复核通过，基线 `c38a5ef31`。
- [12](./12-publish.md) 3 项升级测试及 11 个公开文件验证通过；复核通过，基线 `181d26b5f7`。

## Key decisions & plan changes

按 12-28 决定撤回 01 自动备份与 02 未来作品包处理。保留原有加列并在更新说明和 README 明示打开后不可退回旧版。审批后才推标签。

## Waived checks & skipped reviews

无。

## Remaining debt & follow-ups

样书裁边、色温和短暂推近的局限见 09。短章笑容未呈现的复查条件已记入 `.workflow/technical-debt.md`。
