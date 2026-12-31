// 敌人：双方同波刷怪、沿 map.js 路径格逐格平滑移动、抵达守将扣一颗红心
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var M = ZY.Map;
  var E = {};

  // 路径像素点缓存：按 侧:路线号 缓存，以路线数组引用为失效键（地图重置时引用变化）
  var ptsCache = {};
  function pathPts(side, ri) {
    ri = ri || 0;
    var routes = M.routesOf ? M.routesOf(side) : [M.pathOf(side)];
    var ref = routes[ri] || routes[0];
    var k = side + ':' + ri;
    var hit = ptsCache[k];
    if (hit && hit.ref === ref) return hit.pts;
    var pts = (ref || []).map(function (p) { return M.cellCenter(p[0], p[1]); });
    ptsCache[k] = { ref: ref, pts: pts };
    return pts;
  }

  function pickEnemyType(wave) {
    if (wave % 5 === 0) return 'boss';
    var pool = ['zei', 'dao', 'fei'];
    if (wave > 3) pool.push('kou');
    return pool[Math.floor(Math.random() * pool.length)];
  }

  E.spawnWave = function (wave, side) {
    // 首波 2 敌给玩家 3 单位初始防线留出反应时间，逐波递增封顶 8
    var count = Math.min(2 + Math.floor(wave / 2), 8);
    var nLanes = Math.max(1, (M.routesOf ? M.routesOf(side) : []).length);
    var enemies = [];
    for (var i = 0; i < count; i++) {
      var type = pickEnemyType(wave);
      var def = C.ENEMIES[type];
      var hpMul = C.hpMul(wave);
      var ri = i % nLanes;                    // 双线交替入场（奇偶分路）
      var start = pathPts(side, ri)[0];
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
        route: ri,       // 所走路线号（0/1）
        seg: 0,          // 当前所处路径段索引
        segT: 0,         // 段内插值比例 0-1
        x: start.x, y: start.y,
        spawnDelay: i * 0.5,
        stunT: 0, slowT: 0,
        dead: false
      });
    }
    return enemies;
  };

  // 逐格平滑移动：spd 语义为「格/秒」，段长=1格；返回存活敌人列表
  E.update = function (enemies, dt, onBreach) {
    enemies.forEach(function (en) {
      if (en.dead) return;
      if (en.spawnDelay > 0) { en.spawnDelay -= dt; return; }
      if (en.stunT > 0) { en.stunT -= dt; return; }

      var pts = pathPts(en.side, en.route);
      // 以格高为步进基准：矩形格（纵向更高）下保持与原方形格一致的「格/秒」节奏；
      // 再按本路线总步数归一化（基准 10.5 步），两路长短不一也同时到场，不因随机路径变长而失衡
      var pace = Math.max(1, pts.length - 1) / 10.5;
      var move = en.spd * (ZY.L.cellH || ZY.L.cell) * pace * dt * (en.slowT > 0 ? 0.5 : 1);
      if (en.slowT > 0) en.slowT -= dt;

      while (move > 0 && en.seg < pts.length - 1) {
        var a = pts[en.seg], b = pts[en.seg + 1];
        var segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        var remain = (1 - en.segT) * segLen;
        if (move < remain) {
          en.segT += move / segLen;
          move = 0;
        } else {
          move -= remain;
          en.seg++;
          en.segT = 0;
        }
      }
      var p1 = pts[en.seg];
      var p2 = pts[Math.min(en.seg + 1, pts.length - 1)];
      en.x = p1.x + (p2.x - p1.x) * en.segT;
      en.y = p1.y + (p2.y - p1.y) * en.segT;

      // seg 到达最后一段索引即抵达守将（此时插值点已钳制在终点格中心）
      if (en.seg >= pts.length - 1) {
        en.dead = true;
        if (onBreach) onBreach(en);
      }
    });
    return enemies.filter(function (en) { return !en.dead; });
  };

  ZY.Enemies = E;
})();