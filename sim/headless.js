// 无头对局模拟器：驱动真实游戏模块（config/map/board/enemies/battle/ai）跑完整对局
// 用法：node sim/headless.js <rankIdx> <N>   或 require 后调 simulateMatch / simulateRank
require('../js/config.js');
var ZY = (globalThis.ZY = globalThis.ZY || {});
var C = ZY.C; // config.js 通过全局 ZY 暴露配置，不走 module.exports
require('../js/map.js');
require('../js/board.js');
require('../js/enemies.js');
require('../js/battle.js');
require('../js/ai.js');

var DT = 1 / 30;
var MAX_T = 240; // 单局上限秒（10波正常约150-200秒）

function cellCenterOf(c, r) {
  var L = ZY.L;
  return { x: L.mapX + c * L.cell + L.cell / 2, y: L.mapY + r * L.cell + L.cell / 2 };
}

function unitAt(st, side, c, r) {
  for (var i = 0; i < st.units.length; i++) {
    if (st.units[i].c === c && st.units[i].r === r) return st.units[i];
  }
  return null;
}

function placeUnit(st, side, card, c, r) {
  var p = cellCenterOf(c, r);
  st.units.push({
    kind: 's', ch: card.ch, lv: card.lv || 1,
    side: side, c: c, r: r, x: p.x, y: p.y,
    cooldown: 0.3, attackT: 0, weaponDmg: 0
  });
}

// 单侧回合：征兵抽卡布阵 + 同字同级合成
// 技能建模：skill 越高 → 每次征兵布阵越多（布阵效率）、合成越激进（merge 概率）
function turn(st, side, skill) {
  var B = ZY.Board, M = ZY.Map;
  var cost = B.recruitCost(0);
  if (st.mantou[side] >= cost && Math.random() < Math.min(1, skill)) {
    st.mantou[side] -= cost;
    var n = 1 + (Math.random() < 0.35 * skill ? 1 : 0)
      + (Math.random() < 0.25 * Math.max(0, skill - 1) ? 1 : 0);
    for (var k = 0; k < n; k++) {
      var card = B.drawCard();
      if (card.kind !== 's') continue;
      var empties = M.buildOf(side).filter(function (b) { return !unitAt(st, side, b[0], b[1]); });
      if (!empties.length) break;
      var cell = empties[Math.floor(Math.random() * empties.length)];
      placeUnit(st, side, card, cell[0], cell[1]);
    }
  }
  if (Math.random() < Math.min(0.85, skill * 0.55)) {
    var mine = st.units.filter(function (u) { return u.side === side; });
    for (var i = 0; i < mine.length; i++) {
      for (var j = i + 1; j < mine.length; j++) {
        if (B.canMerge(mine[i], mine[j])) {
          mine[j].lv++;
          st.units.splice(st.units.indexOf(mine[i]), 1);
          break;
        }
      }
    }
  }
}

// 跑一局：playerSkill 为玩家侧技能（1.0=满技能基准），aiRankIdx 决定对手技能
function simulateMatch(seed, playerSkill, aiRankIdx) {
  var M = ZY.Map, EN = ZY.Enemies, BT = ZY.Battle, AI = ZY.AI;
  ZY.L = { cell: 40, mapX: 0, mapY: 0 };
  M.reset(seed);
  BT.bullets.length = 0;
  BT.fx.length = 0;

  var st = {
    mantou: { p: C.ECON.startMantou, e: C.ECON.startMantou },
    hearts: { p: C.ECON.hearts, e: C.ECON.hearts },
    wave: 0, waveState: 'rest', restT: 3,
    units: [], enemies: [], t: 0, aiTimer: 2, cycle: 0
  };
  var skillP = playerSkill;
  var skillE = AI.computeSkill(aiRankIdx, C.RANKS.length);

  while (st.t < MAX_T) {
    st.t += DT;

    if (st.waveState === 'rest') {
      st.restT -= DT;
      if (st.restT <= 0) {
        if (st.wave >= C.MAX_WAVE) break; // 撑过10波
        st.wave++;
        st.enemies = st.enemies
          .concat(EN.spawnWave(st.wave, 'p'))
          .concat(EN.spawnWave(st.wave, 'e'));
        st.waveState = 'fighting';
      }
    } else if (st.waveState === 'fighting' && st.enemies.length === 0) {
      var bonus = C.ECON.waveBonus(st.wave);
      st.mantou.p += bonus;
      st.mantou.e += bonus;
      st.waveState = 'rest';
      st.restT = 3;
    }

    st.enemies = EN.update(st.enemies, DT, function (en) { st.hearts[en.side]--; });
    if (st.hearts.p <= 0 || st.hearts.e <= 0) break;

    // 击杀奖励：防守方获得馒头（与 main.js 同规则，双方对称）
    BT.update(st.units, st.enemies, DT, function (u, target) {
      if (target.hp <= 0) st.mantou[target.side] += target.mantou;
    }, null);

    st.aiTimer -= DT;
    if (st.aiTimer <= 0) {
      st.aiTimer = 2.5;
      // 交替先手，消除回合顺序带来的系统性偏差
      if (st.cycle++ % 2 === 0) { turn(st, 'p', skillP); turn(st, 'e', skillE); }
      else { turn(st, 'e', skillE); turn(st, 'p', skillP); }
    }
  }

  var win;
  if (st.hearts.p <= 0) win = false;
  else if (st.hearts.e <= 0) win = true;
  else win = st.wave >= C.MAX_WAVE; // 撑满10波判胜
  return { win: win, wave: st.wave, heartsP: st.hearts.p, heartsE: st.hearts.e, t: st.t };
}

function simulateRank(rankIdx, n, baseSeed) {
  var wins = 0;
  for (var i = 0; i < n; i++) {
    if (simulateMatch((baseSeed || 1) + i * 7919, 1.0, rankIdx).win) wins++;
  }
  return wins / n;
}

module.exports = { simulateMatch: simulateMatch, simulateRank: simulateRank };

// 直接运行：node sim/headless.js <rankIdx> <N>
if (require.main === module) {
  var args = process.argv.slice(2);
  var r = parseInt(args[0] || '0', 10);
  var n = parseInt(args[1] || '100', 10);
  var t0 = Date.now();
  var rate = simulateRank(r, n);
  console.log('段位' + r + ' 玩家技能1.0 vs AI技能' +
    ZY.AI.computeSkill(r, C.RANKS.length).toFixed(2) +
    '：' + n + '局 胜率=' + (rate * 100).toFixed(1) + '% 耗时' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
}