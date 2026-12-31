// 玩家段位：11级 × 5阶 × 5星，每阶满5星后通关一次升下一阶/下一级
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var RK = {};

  RK.STORAGE_KEY = 'zy_rank_v1';

  RK.load = function () {
    var A = ZY.adapter;
    var raw = A && A.getStorageSync ? A.getStorageSync(RK.STORAGE_KEY) : null;
    if (raw) {
      try { return JSON.parse(raw); } catch (e) {}
    }
    return { rankIdx: 0, subLevelIdx: 0, stars: 0 };
  };

  RK.save = function (state) {
    var A = ZY.adapter;
    if (A && A.setStorageSync) A.setStorageSync(RK.STORAGE_KEY, JSON.stringify(state));
  };

  RK.onWin = function (state) {
    state.stars++;
    if (state.stars >= C.STARS_PER_RANK) {
      state.stars = 0;
      state.subLevelIdx++;
      if (state.subLevelIdx >= C.SUB_LEVELS_PER_RANK) {
        state.subLevelIdx = 0;
        state.rankIdx = Math.min(state.rankIdx + 1, C.RANKS.length - 1);
      }
    }
    RK.save(state);
    return state;
  };

  RK.onLose = function (state) {
    state.stars = Math.max(0, state.stars - 1);
    RK.save(state);
    return state;
  };

  RK.label = function (state) {
    var rankName = C.RANKS[state.rankIdx];
    var subName = C.SUB_LEVELS[state.subLevelIdx];
    return rankName + subName + '阶 ' + state.stars + '★';
  };

  ZY.Rank = RK;
})();