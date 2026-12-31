// 自动索敌、弹道、武将技触发、特效挂载点
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var BT = {};

  BT.update = function (units, enemies, dt, onHit, onSkill) {
    units.forEach(function (u) {
      if (u.kind !== 's' && u.kind !== 'g') return;
      u.cooldown = (u.cooldown || 0) - dt;
      if (u.cooldown > 0) return;

      var def = u.kind === 's' ? C.SOLDIERS[u.ch] : C.GENERALS[u.name];
      if (!def) return;
      var range = def.range;
      var target = findNearestInRange(u, enemies, range);
      if (!target) return;

      var dmg = def.dmg * (u.kind === 's' ? C.lvMul(u.lv) : 1) + (u.weaponDmg || 0);
      target.hp -= dmg;
      u.cooldown = def.itv;
      u.attackT = 0.35;
      if (onHit) onHit(u, target, dmg);

      if (u.kind === 'g' && def.skill && onSkill) onSkill(u, target, def.skill);
    });
  };

  function findNearestInRange(u, enemies, range) {
    var best = null, bestDist = Infinity;
    enemies.forEach(function (en) {
      if (!en.alive || en.side === u.side) return;
      var dx = (en.x || 0) - (u.x || 0), dy = (en.y || 0) - (u.y || 0);
      var dist = Math.hypot(dx, dy);
      if (dist <= range * 50 && dist < bestDist) { best = en; bestDist = dist; }
    });
    return best;
  }

  ZY.Battle = BT;
})();