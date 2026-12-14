# 真实运行命令记录（receipt）

## 运行命令（密钥已脱敏）
```
cd /home/shizuku/Project/Novelive-worktrees/vd-03
set -a && source /home/shizuku/Project/Novelive/.env.local && set +a   # NL_IMAGE_BASE_URL / NL_IMAGE_API_KEY=<redacted>
pnpm exec tsx /tmp/vd-03/vd03-realrun/run-crops.mts
```

说明：决策文件记录的视觉模型 gemini-3.8-flash 在中转上不存在（unknown provider），
第一次真实尝试 17 张全部 model_not_found 失败；改用中转实际提供的 gemini-3.5-flash-lite 重跑。
中转 /v1/models 实际可用（节选）：gemini-3.5-flash-lite, gemini-4-carbon/hydrogen/neon,
claude-sonnet-5-5, deepseek-v4.1-flash, devin-swe-2, gpt-6.2-* 等 16 个。

## 成功那次运行的完整 stdout（run3.log，模型 gemini-3.5-flash-lite）
```
roster: 12 characters
  new-character-x07cf208d70 罗兹瓦尔边境伯
  new-character-x0b93e4d61b 帕克
  new-character-x75c4d98a75 罗姆爷
  new-character-x9d160dd0e5 水果店老板
  new-character-xa9ea2df7e5 莱因哈鲁特
  new-character-xacd35be86d 艾尔莎·葛兰西尔特
  new-character-xaef624d3fa 阿顿
  new-character-xba6d1d52a5 阿汉
  new-character-xca5d635beb 菲鲁特
  new-character-xcba8cc4f26 菜月昴
  new-character-xe22fa460cf 阿珍
  new-character-xf3d4105ba2 爱蜜莉雅
images: 17
calling crop pass with model gemini-3.5-flash-lite ...
crop pass finished in 17.8s
illustrations: 17, characters: 7, failures: 0
  illustration-1: color, sightings: new-character-xf3d4105ba2(1)
  illustration-2: color, sightings: new-character-x0b93e4d61b(1)
  illustration-3: color, sightings: new-character-xcba8cc4f26(1)
  illustration-4: color, sightings: new-character-xf3d4105ba2(1), new-character-x0b93e4d61b(1)
  illustration-5: color, sightings: new-character-xa9ea2df7e5(1)
  illustration-6: color, sightings: new-character-xacd35be86d(1), new-character-x9d160dd0e5(1), new-character-xca5d635beb(1)
  illustration-7: mono, sightings: new-character-xca5d635beb(0.5), new-character-xcba8cc4f26(0.5)
  illustration-8: mono, sightings: new-character-xf3d4105ba2(1), new-character-x0b93e4d61b(1)
  illustration-9: mono, sightings: new-character-xf3d4105ba2(0.95)
  illustration-10: mono, sightings: (none)
  illustration-11: mono, sightings: (none)
  illustration-12: mono, sightings: new-character-xacd35be86d(1)
  illustration-13: mono, sightings: new-character-xacd35be86d(1)
  illustration-14: mono, sightings: new-character-xf3d4105ba2(1)
  illustration-15: mono, sightings: (none)
  illustration-16: mono, sightings: new-character-xf3d4105ba2(1)
  illustration-17: color, sightings: new-character-x0b93e4d61b(1)
crops copied to /tmp/vd-03/out/crops
```

## 失败那次运行（run2.log 尾部，模型 gemini-3.8-flash 不存在）
```
  FAILURE illustration-14: [not_found] Model or endpoint not found: 400: {"message":"unknown provider for model gemini-3.8-flash","type":"invalid_request_error","code":"model_not_found","param":"model"}
  FAILURE illustration-15: [not_found] Model or endpoint not found: 400: {"message":"unknown provider for model gemini-3.8-flash","type":"invalid_request_error","code":"model_not_found","param":"model"}
  FAILURE illustration-16: [not_found] Model or endpoint not found: 400: {"message":"unknown provider for model gemini-3.8-flash","type":"invalid_request_error","code":"model_not_found","param":"model"}
  FAILURE illustration-17: [not_found] Model or endpoint not found: 400: {"message":"unknown provider for model gemini-3.8-flash","type":"invalid_request_error","code":"model_not_found","param":"model"}
  FAILURE illustration-5: [not_found] Model or endpoint not found: 400: {"message":"unknown provider for model gemini-3.8-flash","type":"invalid_request_error","code":"model_not_found","param":"model"}
crops copied to /tmp/vd-03/out/crops
```
