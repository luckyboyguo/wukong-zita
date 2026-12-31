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

  // 对外抽卡入口：AI 与测试用（玩家走 recruit 整席替换规则）
  B.drawCard = rollCard;

  // 拖拽合并判定统一入口：返回合并后的新牌，不可合并返回 null
  // 规则：同字同级二合一升级（kind 's'）；两枚互补碎片拼武将（kind 'f'）
  B.tryCombine = function (cardA, cardB) {
    if (!cardA || !cardB) return null;
    if (B.canMerge(cardA, cardB)) return B.merge(cardA);
    var name = B.canAssembleGeneral(cardA, cardB);
    if (name) return B.assembleGeneral(name);
    return null;
  };

  // 场上单位与牌的同规则合并判定（单位带 side/x/y 等战斗字段，合并后保留目标字段）
  B.combineUnit = function (unit, card) {
    if (!unit || !card) return null;
    if (unit.kind === 's' && card.kind === 's' &&
      unit.ch === card.ch && unit.lv === card.lv && unit.lv < C.MAX_LV) {
      return { ch: unit.ch, lv: unit.lv + 1 };
    }
    return null;
  };

  ZY.Board = B;
})();