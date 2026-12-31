// 对手AI：随段位提升的难度曲线，也驱动 ?bot=1 挂机调试
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var AI = {};

  // 难度曲线：随段位在 [pressureEarly, pressureLate] 间线性插值，再乘 baseSkill
  // 目标：11 个段位玩家胜率落在 40%-60%（低段位 AI 弱、高段位 AI 强）
  AI.computeSkill = function (rankIdx, totalRanks) {
    var t = C.TUNABLE.ai;
    var progress = totalRanks > 1 ? rankIdx / (totalRanks - 1) : 0;
    var shape = t.pressureEarly + (t.pressureLate - t.pressureEarly) * progress;
    return t.baseSkill * shape;
  };

  AI.decide = function (state, skill) {
    var actions = [];
    if (state.mantou >= state.recruitCost && Math.random() < skill) {
      actions.push({ type: 'recruit' });
    }
    if (state.bench && state.bench.length > 0 && Math.random() < skill * 0.8) {
      var idx = Math.floor(Math.random() * state.bench.length);
      actions.push({ type: 'place', benchIndex: idx });
    }
    return actions;
  };

  ZY.AI = AI;
})();