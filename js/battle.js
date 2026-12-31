// 自动索敌、弹道飞行、近战弧光、武将技触发、特效列表（供渲染层 R.drawBullet 绘制）
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var BT = {};

  // 弹道列表（飞行中）与特效列表（光束/环/斩击/弧光，t 0→1 消亡）
  BT.bullets = [];
  BT.fx = [];

  var BULLET_SPEED = { bolt: 620, rod: 480, rake: 420, whip: 520 };

  function isRanged(u) {
    if (u.kind === 'g') return u.name === '唐三' || u.name === '悟空' || u.name === '白龙';
    return u.ch === '弩';
  }

  function bulletTypeFor(u) {
    if (u.kind === 'g') {
      if (u.name === '悟空') return 'beam';
      return 'bolt';
    }
    if (u.ch === '弩') return 'bolt';
    return 'rod';
  }

  // 白龙 aura：场上存在白龙武将时全军伤害+20%
  function auraMul(units) {
    for (var i = 0; i < units.length; i++) {
      if (units[i].kind === 'g' && units[i].name === '白龙') return 1.2;
    }
    return 1;
  }

  function addFx(type, x, y, len, dur, dx, dy) {
    BT.fx.push({ type: type, x: x, y: y, len: len, dur: dur, t: 0, dx: dx || 1, dy: dy || 0 });
  }

  function applyHit(u, target, dmg, onHit) {
    if (!target || target.dead) return;
    target.hp -= dmg;
    // 受击反馈：白闪计时 + 沿受击方向小幅击退
    target.hitT = 0.14;
    if (u && u.x != null && target.x != null) {
      var hx = target.x - u.x, hy = target.y - u.y;
      var hd = Math.hypot(hx, hy) || 1;
      target.knock = 0.12;
      target.kdx = hx / hd; target.kdy = hy / hd;
    }
    addFx('hit', target.x, target.y, 24, 0.2, 1, 0);
    if (onHit) onHit(u, target, dmg);
    if (target.hp <= 0) target.dead = true;
  }

  // 悟空贯穿：沿发射方向走廊内所有敌军受60%伤害
  function pierceLine(u, target, dmg, units, enemies, onHit) {
    var dx = target.x - u.x, dy = target.y - u.y;
    var d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    var len = d * 2.2;
    addFx('beam', u.x, u.y, len, 0.35, dx, dy);
    enemies.forEach(function (en) {
      // 只打入侵己方半场的敌军（side 与己方相同）
      if (en.dead || en.side !== u.side) return;
      var ex = en.x - u.x, ey = en.y - u.y;
      var along = ex * dx + ey * dy;
      if (along <= 0 || along > len) return;
      var perp = Math.abs(ex * -dy + ey * dx);
      if (perp < 28) applyHit(u, en, dmg * 0.6, onHit);
    });
  }

  BT.update = function (units, enemies, dt, onHit, onSkill) {
    var mul = auraMul(units);

    // 单位攻击循环
    units.forEach(function (u) {
      if (u.kind !== 's' && u.kind !== 'g') return;
      if (u.attackT > 0) u.attackT -= dt;
      u.cooldown = (u.cooldown || 0) - dt;
      if (u.cooldown > 0) return;

      var def = u.kind === 's' ? C.SOLDIERS[u.ch] : C.GENERALS[u.name];
      if (!def) return;
      var range = def.range;
      var target = findNearestInRange(u, enemies, range);
      if (!target) return;

      var dmg = def.dmg * (u.kind === 's' ? C.lvMul(u.lv) : 1) * mul + (u.weaponDmg || 0);
      u.cooldown = def.itv;
      u.attackT = 0.35;
      // 出招方向（供渲染层做前刺位移与挤压回弹）
      var adx = target.x - u.x, ady = target.y - u.y, ad = Math.hypot(adx, ady) || 1;
      u.atkDx = adx / ad; u.atkDy = ady / ad;

      if (isRanged(u)) {
        // 远程：发射弹道，命中时结算
        var type = bulletTypeFor(u);
        var speed = type === 'beam' ? 900 : (BULLET_SPEED[u.ch] || BULLET_SPEED.bolt);
        BT.bullets.push({
          type: type, x: u.x, y: u.y - 6,
          tx: target.x, ty: target.y, dx: 1, dy: 0,
          len: type === 'beam' ? 120 : (type === 'bolt' ? 30 : 34),
          t: 0, speed: speed,
          unit: u, target: target, dmg: dmg
        });
      } else {
        // 近战：即时结算+弧光
        applyHit(u, target, dmg, onHit);
        addFx('slash', target.x, target.y, 40, 0.3, 1, 0);
      }

      // 武将技：特效与判定在模块内部执行，onSkill 仅作外部通知
      if (u.kind === 'g' && def.skill) {
        if (def.skill === 'pierce') pierceLine(u, target, dmg, units, enemies, onHit);
        else if (def.skill === 'stun') {
          addFx('ring', target.x, target.y, 60, 0.5, 1, 0);
          target.stunT = Math.max(target.stunT || 0, 1.0);
        } else if (def.skill === 'execute') {
          addFx('crescent', target.x, target.y, 56, 0.4, 1, 0);
          if (target.hp < target.maxHp * 0.3) target.hp = 0;
        }
        if (onSkill) onSkill(u, target, def.skill);
      }
    });

    // 弹道飞行（追踪目标当前位置），命中结算
    for (var i = BT.bullets.length - 1; i >= 0; i--) {
      var b = BT.bullets[i];
      if (b.target && !b.target.dead) { b.tx = b.target.x; b.ty = b.target.y; }
      var dx = b.tx - b.x, dy = b.ty - b.y;
      var d = Math.hypot(dx, dy) || 1;
      b.dx = dx / d; b.dy = dy / d;
      b.t = Math.min(1, b.t + dt * 2);
      var step = b.speed * dt;
      if (d <= step) {
        applyHit(b.unit, b.target, b.dmg, onHit);
        addFx('slash', b.target.x, b.target.y, 36, 0.25, 1, 0);
        BT.bullets.splice(i, 1);
      } else {
        b.x += b.dx * step;
        b.y += b.dy * step;
      }
    }

    // 特效推进
    for (var k = BT.fx.length - 1; k >= 0; k--) {
      BT.fx[k].t += dt / BT.fx[k].dur;
      if (BT.fx[k].t >= 1) BT.fx.splice(k, 1);
    }
  };

  function findNearestInRange(u, enemies, range) {
    // 索敌语义：side 相同的敌人即入侵己方半场之敌，才是本方攻击目标
    var best = null, bestDist = Infinity;
    enemies.forEach(function (en) {
      if (en.dead || en.side !== u.side) return;
      var dx = (en.x || 0) - (u.x || 0), dy = (en.y || 0) - (u.y || 0);
      var dist = Math.hypot(dx, dy);
      if (dist <= range * 50 && dist < bestDist) { best = en; bestDist = dist; }
    });
    return best;
  }

  ZY.Battle = BT;
})();