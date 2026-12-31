// 备战席、征兵、拖拽布阵、合成、碎片拼武将
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var B = {};

  function rollCard() {
    var totalW = C.RECRUIT_POOL.reduce(function (s, p) { return s + p.w; }, 0);
    var r = Math.random() * totalW, acc = 0;
    for (var i = 0; i < C.RECRUIT_POOL.length; i++) {
      acc += C.RECRUIT_POOL[i].w;
      if (r <= acc) {
        var kind = C.RECRUIT_POOL[i].kind;
        if (kind === 's') {
          var ch = C.SOLDIER_CHARS[Math.floor(Math.random() * C.SOLDIER_CHARS.length)];
          return { kind: 's', ch: ch, lv: 1 };
        } else if (kind === 'f') {
          var fch = C.FRAG_CHARS[Math.floor(Math.random() * C.FRAG_CHARS.length)];
          return { kind: 'f', ch: fch };
        } else {
          return { kind: 'shovel' };
        }
      }
    }
    return { kind: 's', ch: C.SOLDIER_CHARS[0], lv: 1 };
  }

  B.recruit = function (benchArr) {
    var size = C.ECON.benchSize;
    var result = [];
    for (var i = 0; i < size; i++) result.push(rollCard());
    return result;
  };

  B.recruitCost = function (recruitCount) {
    return C.ECON.recruitBase + recruitCount * C.ECON.recruitInc;
  };

  B.canMerge = function (cardA, cardB) {
    return cardA.kind === 's' && cardB.kind === 's' &&
      cardA.ch === cardB.ch && cardA.lv === cardB.lv && cardA.lv < C.MAX_LV;
  };
  B.merge = function (cardA) {
    return { kind: 's', ch: cardA.ch, lv: cardA.lv + 1 };
  };

  B.canAssembleGeneral = function (fragA, fragB) {
    if (fragA.kind !== 'f' || fragB.kind !== 'f') return null;
    var map = C.FRAG_MAP[fragA.ch];
    if (!map) return null;
    var fullName = map[0], otherChar = map[1];
    if (fragB.ch === otherChar) return fullName;
    return null;
  };
  B.assembleGeneral = function (fullName) {
    return { kind: 'g', name: fullName, weaponId: null };
  };

  ZY.Board = B;
})();