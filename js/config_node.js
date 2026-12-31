// config.js 的 Node.js 简化导出版本，供 sim/ 无头模拟器使用
module.exports = {
  TUNABLE: {
    ai: { baseSkill: 1.0, targetWinRate: 0.60, pressureEarly: 0.60, pressureLate: 0.90 },
    economy: { initialBun: 30, killReward: 1, heartLossReward: 10, adDoubleMultiplier: 2 },
    meta: { dailyFirstWinBonus: 50, merchantRefreshPerDay: 1 }
  }
};