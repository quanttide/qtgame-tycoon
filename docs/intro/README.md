# 上架资料（TapTap）

提审要传的东西都在这儿：图标、宣传图、实机截图、实机录屏、1:1 宣传图。
文件直接对应 TapTap 后台字段，改名可以，别改规格。

| 后台字段 | 文件 | 规格 | 什么时候要重做 |
|---|---|---|---|
| `icon` 图标 | `icon.png` | 1024×1024 PNG，无文字、无圆角、不透明底 | 游戏名或主视觉改了 |
| `banner_4` 宣传图 | `banner-4.png` | 1920×1080 PNG，除游戏名外无文字、不放图标 | 同上 |
| `screenshots` 实机截图 ×4 | `screenshot-1..4.png` | 1080×1920 PNG，单张 ≤2MB，四张不重复 | **每次改玩法或界面都要重做** |
| `square_promo_image` 1:1 宣传图 | `square-promo.png` | 1440×1440 PNG，主体与横版一致 | 同上 |
| `gameplay_demo_video` 实机录屏 | `gameplay-demo.mp4` | 720×1280、H.264、15 秒以上、≤500MB、无人声无字幕 | **每次改玩法或界面都要重做** |

四张截图对应：① 首页 ② 打听步（带一条数人头结果）③ 价牌步（¥5）④ 开奖结算卡。
录屏走一局的一晚：首页 → 打听 → 价牌 → 备签 → 开张 → 开奖 → 结算。

## 重做

```bash
TAPTAP_REWARDED_AD_UNIT_ID=<广告位 id> node scripts/intro.mjs         # 截图 + 录屏一起出
TAPTAP_REWARDED_AD_UNIT_ID=<广告位 id> node scripts/intro.mjs shots   # 只出 4 张
TAPTAP_REWARDED_AD_UNIT_ID=<广告位 id> node scripts/intro.mjs video   # 只出录屏
node scripts/intro.mjs check                                          # 只核对规格，不动文件
```

脚本自己构建 `taptap` 目标再截：官网构建没有广告位，加次数面板会写成「本版未接广告位」，那张图传上去等于自曝。
必须带广告位 id，否则面板同样退成演示位文案。

要求：系统有 Chrome（`CHROME_PATH` 可指定）与 ffmpeg。

## 红线

截图不得出现手机 UI、水印、下载按钮；宣传图不得拼贴、不得放图标；图标不得白底/黑底/透明底；
录屏不得有配音与字幕、不得露设备 UI。
