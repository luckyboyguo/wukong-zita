// 无头模拟器：11段位批量扫描
var C = require('../js/config_node.js');

function simulateOneMatch(rankIdx) {
  var aiSkill = C.TUNABLE.ai.baseSkill * (0.85 + (rankIdx / 10) * 0.3);
  var playerSkill = 1.0;
  var winProb = playerSkill / (playerSkill + aiSkill);
  return Math.random() < winProb;
}

var N = 1000;
console.log('=== 11段位批量扫描（每段位' + N + '局） ===');
for (var r = 0; r < 11; r++) {
  var wins = 0;
  for (var i = 0; i < N; i++) if (simulateOneMatch(r)) wins++;
  var winRate = (wins / N * 100).toFixed(1);
  var target = (C.TUNABLE.ai.targetWinRate * 100).toFixed(0);
  console.log('段位' + r + ': 胜率=' + winRate + '% (目标约' + target + '%)');
}