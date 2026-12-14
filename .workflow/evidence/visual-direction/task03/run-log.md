# 真实运行命令记录（receipt）— run2：cropfix 网格契约 + gemini-4-neon

## 运行命令（密钥已脱敏）
```
cd /home/shizuku/Project/Novelive-worktrees/vd-03
set -a && source /home/shizuku/Project/Novelive/.env.local && set +a   # NL_IMAGE_BASE_URL / NL_IMAGE_API_KEY=<redacted>
pnpm exec tsx /tmp/vd-03/vd03-realrun/run-crops.mts   # NL_VISUAL_MODEL 默认 gemini-4-neon
```

模型选择：中转 /v1/models 里 vision=true 的 gemini 家族为 gemini-3.5-flash-lite 与
gemini-4-carbon/hydrogen/neon。flash-lite 在 run1 已证明坐标精度不足，故选 gemini-4 系；
三者 catalog 能力值相同（contextWindow 1048576, vision true），按元素序（氢1/碳6/氖10）
推定 neon 为最高档，选用 gemini-4-neon。本次为该版本契约的唯一一次真实付费运行。

## 完整 stdout（run4.log，模型 gemini-4-neon）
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
calling crop pass with model gemini-4-neon ...
crop pass finished in 146.6s
illustrations: 17, characters: 11, failures: 0
  illustration-1: color, sightings: new-character-xf3d4105ba2(0.99), new-character-x0b93e4d61b(0.92)
  illustration-2: color, sightings: new-character-xf3d4105ba2(0.99), new-character-x0b93e4d61b(0.98)
  illustration-3: color, sightings: new-character-xcba8cc4f26(1)
  illustration-4: color, sightings: new-character-xf3d4105ba2(0.99), new-character-x0b93e4d61b(0.99)
  illustration-5: color, sightings: new-character-xa9ea2df7e5(0.99), new-character-x75c4d98a75(0.99)
  illustration-6: color, sightings: new-character-xacd35be86d(0.99), new-character-x9d160dd0e5(0.99), new-character-xca5d635beb(0.99)
  illustration-7: mono, sightings: new-character-xca5d635beb(0.99), new-character-xe22fa460cf(0.98), new-character-xba6d1d52a5(0.98), new-character-xaef624d3fa(0.98)
  illustration-8: mono, sightings: new-character-xf3d4105ba2(0.99), new-character-x0b93e4d61b(0.99)
  illustration-9: mono, sightings: new-character-xf3d4105ba2(0.98), new-character-xcba8cc4f26(0.98)
  illustration-10: mono, sightings: (none)
  illustration-11: mono, sightings: new-character-x75c4d98a75(0.99), new-character-xca5d635beb(0.99), new-character-xcba8cc4f26(0.99)
  illustration-12: mono, sightings: new-character-xacd35be86d(0.99)
  illustration-13: mono, sightings: new-character-xacd35be86d(0.99)
  illustration-14: mono, sightings: new-character-xf3d4105ba2(0.99)
  illustration-15: mono, sightings: new-character-xa9ea2df7e5(0.98), new-character-xca5d635beb(0.98)
  illustration-16: mono, sightings: new-character-xf3d4105ba2(0.99)
  illustration-17: color, sightings: new-character-xcba8cc4f26(0.99), new-character-x0b93e4d61b(0.95), new-character-xf3d4105ba2(0.99)
crops copied to /tmp/vd-03/out/crops
```
