# 《八仙别翻船》微信小游戏 1.0.0 个人主体纯 IAA 工程

> 定位：个人主体 · 类目「游戏 → 休闲 → 塔防」 · 100% 纯 IAA 激励视频变现 · 无虚拟支付/内购 · 无聊天与 UGC · 无地理位置收集

## 1.0.0 提审合规特性清单

- **仅保留好友榜**：移除省榜与地理位置/省份字段，微信端走开放数据域上报（不收集位置隐私）。
- **「随机招募」规范话术 + 实时概率公示**：全游戏统一「随机招募 / 请仙」话术，大厅与局内均设显著「概率公示」入口，直接读取 [src/config/units.ts](src/config/units.ts) 动态权重与保底公式，并明示“仙丹仅在局内免费获得，不可购买、不可兑换”。
- **严格零诱导分享**：体力恢复与仙舟复活仅走激励视频；所有分享入口均为中性自然分享（零奖励）。
- **AI 对手明确标注**：匹配页、对局分界条与暂停面板均清晰标注 `[AI]` / `AI仙师`。
- **畅玩权益默认关闭**：[src/config/compliance.ts](src/config/compliance.ts) 中 `ENABLE_CHANGWAN_UI = false`，1.0.0 隐藏右侧免广告浮标，绝不自建付费去广告。
- **隐私最小化与本地存档重置**：《用户隐私保护指引》明确不收集地理位置并附《健康游戏忠告》；设置页提供音量、流畅模式、UID 复制与二次确认「重置本地存档」。
- **三端统一开源书法字体**：内置 SIL OFL 1.1 开源字体「霞鹜臻楷（LXGW ZhenKai）」子集化字库（`fonts/LXGWZhenKai-subset.ttf`，523 KB），微信端通过 `wx.loadFont` 同步加载，安卓 / iOS / 电脑三端显示完全一致。

## 快速命令

```bash
npm run dev       # 本地热更新试玩（http://127.0.0.1:5173/）
npm run sim       # 运行 400 局数值平衡压测
npm run build     # 构建 H5 生产包（dist/）
npm run build:wx  # 构建微信小游戏单包（wx-minigame/dist/game-bundle.js，仅 ~150 KB）
```

## 微信开发者工具导入与提审

- **AppID**：`wxa8ab377f5fd304e9`（已填入 `wx-minigame/project.config.json`）
- **原始 ID**：`gh_a74ee4c5e0a5`（仅作备案/记录，前端代码不包含任何 AppSecret）

1. 执行 `npm run build:wx` 生成最新微信小游戏代码包（`packOptions.ignore` 已自动排除 `assets/`，实际上传代码包仅 ~155 KB）。
2. 打开 **微信开发者工具** 导入 `wx-minigame/` 即可真机预览与联调。
3. 基础信息审核通过后，在 MP 后台依次选择类目「游戏 → 休闲游戏 → 塔防」、提交纯 IAA 资质与小程序 ICP 备案。
4. 微信公众平台后台头像请上传 `wx-minigame/assets/app_icon.png`（1024×1024，方案 B）。
5. 1.0.0 首审若尚未开通流量主，[src/platform/WeChatAdapter.ts](src/platform/WeChatAdapter.ts) 中广告 ID 留空可安全友好提示；开通流量主后填入真实 `adunit-xxx` 重新 `npm run build:wx` 即可生效。
