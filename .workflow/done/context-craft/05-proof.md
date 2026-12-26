# 05: 双模型对比和跨模块验收

**Effort:** context-craft
**Blocked by:** None
**Covers:** W5
**Read first:** .workflow/specs/context-craft.md
**Check:** `pnpm test tests/unit/v8/w2-loop.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/context-craft/base.log)
**Base commit:** 7416357321ac81dabb157c27bae035b4bbe4865a

- [x] 按同一组原创材料对比两个文本模型的实际输入、误用和交付。桌面实跑与边界通过。

### 同题观察

本机实际编剧会话，原创三章，调用上限三次，工具只读，无图片费用。`results.tsv` 每行含未缓存输入、缓存读与写、合计、输出、耗时与工具；`ab.jsonl` 是逐轮投影。`before`、`old-compact`、`old-specific` 对应基线，`final`、`final-specific` 对应交付版，`after` 是调整编剧工作模式前的中间样本。各取一次，不推断一般场景提速。

- 同版三次读取后继续，线上正文从三份降到一份。Sonnet 5.6 总输入 8745 → 6037，DeepSeek V4.1 Flash 6115 → 4181，称呼、动作和时间都答对。
- 人为压低窗口触发持久压缩，再按原格式交接。旧版两者复述成更早的抄录任务；新版两者找回「只调对白，不加镜头」。原规则只要求核对记录用「宁姑娘」，交接时二者仍用「阿宁」，未通过额外称呼条件。另做两版配对，明确规则适用交接和核对，旧版仍丢失任务，新版都按称呼和边界回答。
- 定向查剧本，Sonnet 输入 7436 → 8627，工具说明和查询并不免费；DeepSeek 基线三次请求未交付，缺合计用量。新版两者均在第二次请求答对且未收到后文；DeepSeek 仍并发查了两次。创作方法均调用一次并采用了例子的线索，但有额外解释。

## Progress

- Check before: 216e61db，基线 6 文件 240 项通过（`.workflow/evidence/context-craft/base.log`）。
- Check after: 内置提示词与 W2 离线回放同步；重测交接（reviewed）沿用明确的交接规则，两个模型均答对范围、禁改项和称呼。 44 个相关测试文件共 631 项通过，Electron 7 项通过，类型、lint、依赖边界、构建通过；见 `.workflow/evidence/context-craft/` 下 `reviewed-*.log`、`shots/`、`results.tsv`。
- Review: pass (base 7416357321ac81dabb157c27bae035b4bbe4865a, reviewer oracle)
