// 敌军沿路寻径、双方同波、漏怪扣心
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var E = {};

  function pickEnemyType(wave) {
    if (wave % 5 === 0) return 'boss';
    var pool = ['zei', 'dao', 'fei'];
    if (wave > 3) pool.push('kou');
    return pool[Math.floor(Math.random() * pool.length)];
  }

  E.spawnWave = function (wave, side, pathCells) {
    var count = Math.min(3 + Math.floor(wave / 2), 8);
    var enemies = [];
    for (var i = 0; i < count; i++) {
      var type = pickEnemyType(wave);
      var def = C.ENEMIES[type];
      var hpMul = C.hpMul(wave);
      enemies.push({
        type: type,
        ch: def.ch,
        hp: def.hp * hpMul,
        maxHp: def.hp * hpMul,
        spd: def.spd,
        mantou: def.mantou,
        size: def.size,
        boss: !!def.boss,
        side: side,
        pathIndex: 0,
        progress: 0,
        spawnDelay: i * 0.5,
        alive: true
      });
    }
    return enemies;
  };

  E.update = function (enemies, pathCells, dt, onBreach) {
    enemies.forEach(function (en) {
      if (!en.alive) return;
      if (en.spawnDelay > 0) { en.spawnDelay -= dt; return; }
      en.progress += en.spd * dt * 0.5;
      if (en.progress >= 1) {
        en.progress = 0;
        en.pathIndex++;
        if (en.pathIndex >= pathCells.length) {
          en.alive = false;
          if (onBreach) onBreach(en);
        }
      }
    });
    return enemies.filter(function (en) { return en.alive; });
  };

  ZY.Enemies = E;
})();