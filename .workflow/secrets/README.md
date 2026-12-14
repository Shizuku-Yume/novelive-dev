# 加密的开发凭据与测试用书

仓库是公开的，这里只放密文。解密办法和口令不在仓库里，只发在 Slack `#shizuku-dots` 的「novelive-dev 解密」帖。

| 密文 | 解密到 | 内容 |
| --- | --- | --- |
| `env.local.enc` | 仓库根 `.env.local`（已被 `.gitignore` 排除） | 测试供应商的 `NL_IMAGE_BASE_URL`、`NL_IMAGE_API_KEY` |
| `testbooks/*.enc` | `~/novelive-testbooks/`（去掉 `.enc`） | 真书实跑用的样书 |

解密后：`set -a && source .env.local && set +a`，再运行需要真实模型的检查。

Key、中转地址和样书原文的明文不要写进仓库里的任何文件、日志或证据。
