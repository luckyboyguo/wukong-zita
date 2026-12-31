// 地图：8×10格，每局随机一种布局（5种），单入口分叉双线合流路径随机生成、可建造格随机分布，对手侧180°镜像
// 路径约束：每侧只在半场远端中央开一个入口，入场后分叉为左右两路、中途多次折返、末段汇入半场近端中央的守将格；相邻格曼哈顿距离=1、不越半场
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var M = {};

  M.COLS = 8;
  M.ROWS = 10;
  var HALF = 5; // 己方半场起始行（玩家下半场 rows 5-9，对手上半场 rows 0-4）

  // 5 张地图主题（深色微缩景观地面 + 浅色土路 + 奶油灵田，与布局 1:1 配对）
  // bg=页面纸底 ground=地形主色 groundHi/groundLo=地形明暗 path=路径 pathHi=路面石纹 pathEdge=路径描边
  // pad/padEdge=可建造灵田 accent=主题点缀色 deco=地表点缀类型 themeColor=UI 标识色
  var THEMES = {
    ember: {
      bg: '#FFF0E4', ground: '#8C3F48', groundHi: '#A95158', groundLo: '#6A2C3B',
      path: '#F8D9A6', pathHi: '#FFF2D9', pathEdge: '#47212A',
      pad: '#FFFBF2', padEdge: '#D79A5E', deco: 'ember', accent: '#FF9A52', themeColor: '#F2604A',
      grass: '#8C3F48', grassDark: '#6A2C3B', frame: '#3A2730', pathDark: '#47212A', edge: 'ember'
    },
    sand: {
      bg: '#FFF6E0', ground: '#C29249', groundHi: '#D8A95E', groundLo: '#98702F',
      path: '#FBEBC9', pathHi: '#FFF9EC', pathEdge: '#4E351B',
      pad: '#FFFCF3', padEdge: '#D9A65A', deco: 'sand', accent: '#FFC93C', themeColor: '#E8A93C',
      grass: '#C29249', grassDark: '#98702F', frame: '#3A2730', pathDark: '#4E351B', edge: 'sand'
    },
    web: {
      bg: '#F3EEFB', ground: '#5F4F8C', groundHi: '#7A68AA', groundLo: '#463A6B',
      path: '#DCD0F0', pathHi: '#F3EDFF', pathEdge: '#291F45',
      pad: '#FBF7FF', padEdge: '#A98FD8', deco: 'web', accent: '#C59BF0', themeColor: '#9B7BD4',
      grass: '#5F4F8C', grassDark: '#463A6B', frame: '#3A2730', pathDark: '#291F45', edge: 'web'
    },
    water: {
      bg: '#E8F7F5', ground: '#2E8C91', groundHi: '#40A7AA', groundLo: '#1D6A74',
      path: '#C9EEE5', pathHi: '#ECFDF7', pathEdge: '#0F3741',
      pad: '#F7FFFC', padEdge: '#5FBFB2', deco: 'water', accent: '#5FD6CF', themeColor: '#3FB0B4',
      grass: '#2E8C91', grassDark: '#1D6A74', frame: '#3A2730', pathDark: '#0F3741', edge: 'water'
    },
    petal: {
      bg: '#FFEFF3', ground: '#A9557B', groundHi: '#C46C92', groundLo: '#823D60',
      path: '#FFD2E1', pathHi: '#FFEDF4', pathEdge: '#4A2033',
      pad: '#FFFAFC', padEdge: '#E08CA8', deco: 'petal', accent: '#FFA2B8', themeColor: '#F08FA8',
      grass: '#A9557B', grassDark: '#823D60', frame: '#3A2730', pathDark: '#4A2033', edge: 'petal'
    }
  };
  M.THEME_DEFS = THEMES;
  M.THEME_KEYS = ['ember', 'sand', 'web', 'petal', 'water'];
  M.THEME_NAMES = { ember: '火焰山', sand: '流沙河', web: '盘丝洞', water: '水帘洞', petal: '女儿国' };
  // 布局顺序与主题配对（沿用原仓库 火焰山/流沙河/盘丝洞/水帘洞/女儿国 的五图设定）
  var LAYOUTS = ['ember', 'sand', 'web', 'water', 'petal'];

  M.theme = THEMES.ember;
  M.curName = function () { return M.THEME_NAMES[M.themeKey] || M.THEME_NAMES.ember; };

  var cur = null; // { themeKey, pPath, ePath, pBuild, eBuild, cellType }

  function key(c, r) { return c + '_' + r; }

  function makeRnd(seed) {
    var s = seed || 1;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  // 单入口分叉路径：每侧只在半场远端中央开一个入口（己方为行 5 的 (3,0)，对手为其 180° 镜像），
  // 敌军从同一入口格入场后立刻分叉成左右两路，各自折返后在汇合格合流，共走一格进入守将格。
  // 左线：入口(3,0) → 顶行向左到 col0 → 下探到 r1 → 横走到 col2 → 回爬到 r2 → 横走到 col3 → 沿 col3 下探到汇合格(3,3)；
  // 右线：左线左右镜像（col4 一侧），从同一入口分叉出去，末段经汇合格并入守将。
  // r1∈{2,3}、r2∈{1..r1-1}（避开入口行，防止回爬段与入口格 (3,0) 重合）、整体可左右翻转。
  function genRoutes(rnd) {
    var top = HALF; // 己方半场首行（全局行 5..9，本地行 0..4）
    var r1 = 2 + Math.floor(rnd() * 2);
    var r2 = 1 + Math.floor(rnd() * (r1 - 1));
    var flip = rnd() < 0.5;

    var A = [[3, 0], [2, 0], [1, 0], [0, 0]];
    var r;
    for (r = 1; r <= r1; r++) A.push([0, r]);
    A.push([1, r1], [2, r1]);
    for (r = r1 - 1; r >= r2; r--) A.push([2, r]);
    A.push([3, r2]);
    for (r = r2 + 1; r <= 3; r++) A.push([3, r]); // 末格 (3,3) 为汇合格
    var B = A.map(function (p) { return [M.COLS - 1 - p[0], p[1]]; }); // 右线左右镜像，首格 (4,0)、末格 (4,3)

    var routeA = A.concat([[3, 4]]);                  // 左线：入口 → …… → 汇合格 → 守将
    var routeB = [[3, 0]].concat(B, [[3, 3], [3, 4]]); // 右线：共享入口 → …… → 汇合格 → 守将
    if (flip) {
      routeA = routeA.map(function (p) { return [M.COLS - 1 - p[0], p[1]]; });
      routeB = routeB.map(function (p) { return [M.COLS - 1 - p[0], p[1]]; });
    }
    routeA = routeA.map(function (p) { return [p[0], top + p[1]]; });
    routeB = routeB.map(function (p) { return [p[0], top + p[1]]; });

    // 校验：相邻格曼哈顿距离=1、行落在己方半场、列不越界
    var allSeen = {};
    var routes = [routeA, routeB];
    for (var k = 0; k < routes.length; k++) {
      var rt = routes[k];
      for (var i = 0; i < rt.length; i++) {
        var p = rt[i];
        if (p[1] < HALF || p[1] >= M.ROWS || p[0] < 0 || p[0] >= M.COLS) return null;
        if (i > 0) {
          var q = rt[i - 1];
          if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) !== 1) return null;
        }
        allSeen[key(p[0], p[1])] = 1;
      }
    }
    var guard = routeA[routeA.length - 1];
    var merge = routeA[routeA.length - 2];
    return { routes: routes, seen: allSeen, guard: guard, merge: merge };
  }

  function mirrorPath(path) {
    return path.map(function (p) { return [M.COLS - 1 - p[0], M.ROWS - 1 - p[1]]; });
  }

  // 可建造格随机分布：只取「紧贴双线路」的非路径格（ roadside 布阵才有防御覆盖），
  // 己方半场 rows 5-9 内随机取 11-14 个；严格邻接不足时放宽到对角邻接
  function genBuild(rnd, seenPath) {
    var near = [];   // 正交邻接路径
    var diag = [];   // 对角邻接路径（兜底）
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var diags = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (var r = HALF; r < M.ROWS; r++) {
      for (var c = 0; c < M.COLS; c++) {
        if (seenPath[key(c, r)]) continue;
        var hasOrtho = false, hasDiag = false;
        for (var i = 0; i < dirs.length; i++) {
          if (seenPath[key(c + dirs[i][0], r + dirs[i][1])]) { hasOrtho = true; break; }
        }
        if (hasOrtho) { near.push([c, r]); continue; }
        for (var j = 0; j < diags.length; j++) {
          if (seenPath[key(c + diags[j][0], r + diags[j][1])]) { hasDiag = true; break; }
        }
        if (hasDiag) diag.push([c, r]);
      }
    }
    function shuffle(list) {
      for (var i = list.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1));
        var t = list[i]; list[i] = list[j]; list[j] = t;
      }
      return list;
    }
    shuffle(near); shuffle(diag);
    // 灵田数量 11~14 块（原 10~13 整体 +1~2，候选不足时按上限取满）
    var want = 11 + Math.floor(rnd() * 4);
    var picked = near.slice(0, want);
    if (picked.length < want) picked = picked.concat(diag.slice(0, want - picked.length));
    return picked;
  }

  // 选定本局地图：随机布局 + 随机路径 + 随机建造格 + 镜像对手侧
  // M.gen 每次重置自增，供渲染层做棋盘静态缓存失效键
  M.gen = 0;
  M.forceTheme = null; // 调试可指定主题（如 'water'），上线保持 null 即随机
  M.reset = function (seed) {
    var rnd = makeRnd(seed || (Date.now() % 233280) + 1);
    var themeKey = M.forceTheme || LAYOUTS[Math.floor(rnd() * LAYOUTS.length)];
    var gen = null;
    for (var attempt = 0; attempt < 20 && !gen; attempt++) gen = genRoutes(rnd);
    if (!gen) gen = genRoutes(makeRnd(7)); // 兜底
    var pRoutes = gen.routes;
    // 对手侧路线 / 建造格 = 玩家侧 180° 镜像（保证双方机会对称公平）
    var eRoutes = pRoutes.map(mirrorPath);
    var pBuild = genBuild(rnd, gen.seen);
    var eBuild = mirrorPath(pBuild);

    var cellType = {};
    for (var c = 0; c < M.COLS; c++) {
      for (var r = 0; r < M.ROWS; r++) cellType[key(c, r)] = 'block';
    }
    pRoutes.concat(eRoutes).forEach(function (rt) {
      rt.forEach(function (p) { cellType[key(p[0], p[1])] = 'path'; });
    });
    pBuild.forEach(function (p) { cellType[key(p[0], p[1])] = 'build_p'; });
    eBuild.forEach(function (p) { cellType[key(p[0], p[1])] = 'build_e'; });

    cur = { themeKey: themeKey, pRoutes: pRoutes, eRoutes: eRoutes, pBuild: pBuild, eBuild: eBuild, cellType: cellType };
    M.gen++;
    M.setTheme(themeKey);
    return cur;
  };

  M.setTheme = function (tk) {
    M.theme = THEMES[tk] || THEMES.ember;
    M.themeKey = tk;
  };

  // 兼容旧入口：随机换图（开局调用）
  M.randomTheme = function () {
    M.reset();
    return M.themeKey;
  };

  M.pathOf = function (side) { var rs = M.routesOf(side); return rs[0] || []; };
  M.routesOf = function (side) { return cur ? (side === 'p' ? cur.pRoutes : cur.eRoutes) : []; };
  M.buildOf = function (side) { return cur ? (side === 'p' ? cur.pBuild : cur.eBuild) : []; };
  M.spawnOf = function (side) { var p = M.pathOf(side); return p.length ? p[0] : [0, M.ROWS - 1]; };
  M.adouOf = function (side) { var p = M.pathOf(side); return p.length ? p[p.length - 1] : [M.COLS - 1, M.ROWS - 1]; };

  M.cellTypeAt = function (c, r) { return cur ? (cur.cellType[key(c, r)] || 'block') : 'block'; };
  M.isBuild = function (c, r, side) { return M.cellTypeAt(c, r) === 'build_' + side; };

  // 像素坐标换算（依赖 ZY.L 布局，main.js 计算后可用）
  M.cellCenter = function (c, r) {
    var L = ZY.L;
    var cw = L.cellW || L.cell, ch = L.cellH || L.cell;
    return { x: L.mapX + c * cw + cw / 2, y: L.mapY + r * ch + ch / 2 };
  };

  M.cellAt = function (x, y) {
    var L = ZY.L;
    var cw = L.cellW || L.cell, ch = L.cellH || L.cell;
    var c = Math.floor((x - L.mapX) / cw);
    var r = Math.floor((y - L.mapY) / ch);
    if (c < 0 || c >= M.COLS || r < 0 || r >= M.ROWS) return null;
    return { c: c, r: r };
  };

  // 带容差的建造格判定：返回距触点最近的己方 build 格
  M.buildCellAt = function (x, y, side) {
    var L = ZY.L;
    var cw = L.cellW || L.cell, ch = L.cellH || L.cell;
    var c = Math.floor((x - L.mapX) / cw);
    var r = Math.floor((y - L.mapY) / ch);
    var candidates = [
      [c, r], [c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1],
      [c - 1, r - 1], [c + 1, r - 1], [c - 1, r + 1], [c + 1, r + 1]
    ];
    var best = null, bestDist = Infinity;
    var tolerance = L.cell * 0.7;
    for (var i = 0; i < candidates.length; i++) {
      var cc = candidates[i][0], rr = candidates[i][1];
      if (!M.isBuild(cc, rr, side)) continue;
      var center = M.cellCenter(cc, rr);
      var d = Math.hypot(x - center.x, y - center.y);
      if (d < tolerance && d < bestDist) { best = { c: cc, r: rr }; bestDist = d; }
    }
    return best;
  };

  // 路径像素点序列（供敌人行进插值）
  M.pathPoints = function (side) {
    return M.pathOf(side).map(function (p) { return M.cellCenter(p[0], p[1]); });
  };

  ZY.Map = M;
})();