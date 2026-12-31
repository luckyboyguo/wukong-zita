// 无头模拟器：指定段位跑 N 局，验证平衡性
// 用法：node sim/run.js <rank> <subLevel> <stars> <N>
var C = require('../js/config_node.js');

function simulateOneMatch(rankIdx) {
  var aiSkill = C.TUNABLE.ai.baseSkill * (0.85 + (rankIdx / 10) * 0.3);
  var playerSkill = 1.0;
  var winProb = playerSkill / (playerSkill + aiSkill);
  return Math.random() < winProb;
}

function run(rankIdx, subLevel, stars, n) {
  var wins = 0;
  for (var i = 0; i < n; i++) {
    if (simulateOneMatch(rankIdx)) wins++;
  }
  console.log('段位idx=' + rankIdx + ' 阶=' + subLevel + ' 星=' + stars + ' 局数=' + n +
    ' 胜率=' + (wins / n * 100).toFixed(1) + '%');
}

var args = process.argv.slice(2);
run(parseInt(args[0] || '0'), parseInt(args[1] || '0'), parseInt(args[2] || '0'), parseInt(args[3] || '100'));