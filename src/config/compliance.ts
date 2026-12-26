/**
 * 微信小游戏 1.0.0 个人主体纯 IAA 提审合规总开关
 * 类目：游戏 → 休闲 → 塔防
 * 原则：100% 纯 IAA，无任何自建内购/虚拟支付、无聊天与 UGC、无地理位置收集、无诱导分享
 */
export const COMPLIANCE_FLAGS = {
  /** 1.0.0 默认隐藏畅玩卡（免广告卡）UI，严禁自建付费去广告；仅保留官方组件扩展位 */
  ENABLE_CHANGWAN_UI: false,
  /** 1.0.0 严禁任何“分享得体力/仙丹/复活”等利益诱导，分享仅作中性自然传播 */
  ENABLE_SHARE_REWARD: false,
  /** 1.0.0 砍掉省榜与地理位置收集，仅保留微信好友榜（开放数据域） */
  ENABLE_PROVINCE_RANK: false,
  /** 明确标注所有非真人匹配对手为 [AI] */
  EXPLICIT_AI_LABEL: true
} as const;

export const HEALTH_GAME_ADVICE =
  '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。';
