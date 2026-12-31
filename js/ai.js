// 对手AI：随段位提升的难度曲线，也驱动 ?bot=1 挂机调试
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var AI = {};

  AI.computeSkill = function (rankIdx, totalRanks) {
    var tunable = C.TUNABLE.ai;
    var base = tunable.baseSkill;
    var progress = rankIdx / Math.max(1, totalRanks - 1);
    return base * (0.85 + progress * 0.3);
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