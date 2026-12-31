// 无头模拟器：11 段位批量扫描（驱动真实游戏模块，非概率模型）
// 用法：node sim/sweep.js [N]   默认每段位 300 局
// 调优目标：各段位玩家胜率落在 40%-60% 区间
var sim = require('./headless.js');
var C = globalThis.ZY.C;

var N = parseInt(process.argv[2] || '300', 10);
var LO = 40, HI = 60;

console.log('=== 11 段位批量扫描（每段位 ' + N + ' 局，真实对局模拟） ===');
var outOfBand = 0;
for (var r = 0; r < 11; r++) {
  var rate = sim.simulateRank(r, N);
  var pct = rate * 100;
  var inBand = pct >= LO && pct <= HI;
  if (!inBand) outOfBand++;
  console.log(
    '段位' + r + '(' + C.RANKS[r] + ') AI技能=' + C.TUNABLE.ai.baseSkill *
    (C.TUNABLE.ai.pressureEarly + (C.TUNABLE.ai.pressureLate - C.TUNABLE.ai.pressureEarly) * (r / 10)) .toFixed(2) +
    ': 胜率=' + pct.toFixed(1) + '% ' + (inBand ? '✓' : '✗ 超出[' + LO + ',' + HI + ']')
  );
}
console.log(outOfBand === 0
  ? '=== 全部段位落在目标区间 ==='
  : '=== ' + outOfBand + ' 个段位超出区间，需调参 ===');