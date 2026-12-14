# Task 02 真实录制记录（W5）

日期：2026-12-06。环境：`set -a && source .env.local && set +a`，`NL_REPLAY=record`。
驱动：`/tmp/vd-02/vd02-recording-test-3/record.mts`（临时脚本，不进仓库；走生产 `auditImage` 全路径：kernel、`art.review-visual` v3 提示词、结构化输出 schema、checkerboard 预览与 `firstReference = 2` 的审核期提示词拼装，同 `pipeline/art/paint.ts`）。

## 视觉模型

- 开发默认 `gemini-3.8-flash` 在中转上已不存在（`unknown provider for model`）；中转 `/v1/models` 目录里可用的视觉模型为 `gemini-3.5-flash-lite`、`gemini-4-carbon`、`gemini-4-hydrogen`、`gemini-4-neon`。
- 录制使用 `gemini-4-neon`（gemini 系最新 flash 级可用型号，OpenAI Chat Completions 格式，视觉输入）。这一 model id 不匹配 README 白名单（`gemini-3.8-flash`），因为 3.8 已下架；响应体里的 `model` 字段是供应商原样返回的 `gemini-4-neon`。

## 运行与判定（各一次成功，未重试）

### Run A：`preset-r1/images/baseline-emilia.png`（第 1 轮无参考基线，女）
参考：`preset-r4/refs/` 四张女性柚子社立绘（wakana、meguru、nene、nanao），与生产一致最多 4 张同性别参考。
结果（`run-a-baseline-emilia.json`）：
- scores: identity 0.75, anchors 0.75, description 0.75, style 0.38, artifacts 0.72
- failedChecks: `["style"]`
- styleItems: `lineWeight` pass（线条粗细与外轮廓变化与参考图基本一致）；`skin` FAIL（肤色偏冷发白，缺乏参考图温暖的淡桃色与粉橙色阴影）；`shadowDepth` FAIL（最深暗部偏浅，眼部与衣物阴影对比不足，整体略显发白）；`fragmentTexture` pass（表面过渡平滑，无多余的碎裂或鳞片状纹理）
- feedback（点名失败项）：「style未通过（skin、shadowDepth偏离）：请提高肤色暖度与饱和度并明确粉橙色阴影，同时加深眼部及衣物暗部以增强对比、消除对比、消除发白感。」（原文见 JSON）

### Run B：`preset-r9/images/prod-linxia-1.png`（第 9 轮生产立绘，女）
参考：同四张女性参考。
结果（`run-b-prod-linxia-1.json`）：
- scores: identity 0.74, anchors 0.75, description 0.73, style 0.72, artifacts 0.74
- failedChecks: `[]`
- styleItems: 四项全部 pass（线条一致、肤色温暖、暗部层次明确无发灰、无碎纹理）
- feedback: 空

两组都一次得到预期判定：A 在画风项失败并写明 skin、shadowDepth；B 全部通过。未用尽两次尝试限制。

## 尝试次数说明

- 第一次执行（用开发默认 `gemini-3.8-flash`）在发生前被中转 400 拒绝（模型不存在），没有产生有效审核；不算作一次真实尝试。
- 换成 `gemini-4-neon` 后 A、B 各一次成功，共 2 次真实审核调用，符合「每组最多两次」。

## 提示词注册表核对

`packages/creator/src/prompts/index.ts`（生成产物）在录制前已含 `<style-items>` 段（v3，03:08  regenerate）；录制发生于 03:11–03:13，晚于 regenerate，系统提示词确为 v3。

## 磁带处理

- 录制落盘：`tests/fixtures/cassettes/art-review-style-items/cassette.jsonl`（2 行，响应体为 SSE 全文，体积小，不含图片字节；请求体本就不存储）。
- 私有字段：replay 机器在录制时自动 scrub——Key 不出现、中转 origin 重写为 `https://relay.invalid`；已用 grep/脚本复核磁带和 evidence JSON 均无 Key、无中转地址、无图片字节。
- 图片占位与 key 重定基：严格回放 key 覆盖完整请求体（含内联 base64 图片），真实图片字节不能进仓库，因此磁带行的查找 `key` 重定基到测试用占位图请求上（响应体原样保留，`reqHash` 仍锚定真实请求）。机制与诚实性说明见磁带目录 README。占位图由固定的 sharp 版本逐比特再生；变更任一像素在 strict 模式下必 miss（录制时已做负面对照验证）。
