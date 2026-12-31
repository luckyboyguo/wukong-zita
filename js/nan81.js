// 九九八十一难：叙事进度层（纯数据，不影响段位数值引擎 rank.js 的任何逻辑）
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var N = {};

  N.CHAPTERS = [
    { rank: '力士',       nanCount: 4,  theme: '入门试炼',   mapEdge: 'ember' },
    { rank: '天兵',       nanCount: 4,  theme: '初探西行',   mapEdge: 'ember' },
    { rank: '天将',       nanCount: 5,  theme: '流沙初渡',   mapEdge: 'sand'  },
    { rank: '星官',       nanCount: 6,  theme: '沙河鏖战',   mapEdge: 'sand'  },
    { rank: '星君',       nanCount: 7,  theme: '蛛网迷踪',   mapEdge: 'web'   },
    { rank: '真君',       nanCount: 7,  theme: '盘丝鏖战',   mapEdge: 'web'   },
    { rank: '元帅',       nanCount: 8,  theme: '水帘秘境',   mapEdge: 'water' },
    { rank: '天王',       nanCount: 9,  theme: '龙宫鏖战',   mapEdge: 'water' },
    { rank: '大帝',       nanCount: 10, theme: '女儿国劫',   mapEdge: 'petal' },
    { rank: '天尊',       nanCount: 10, theme: '情劫渡化',   mapEdge: 'petal' },
    { rank: '玉皇大天尊', nanCount: 11, theme: '灵山终难',   mapEdge: 'mixed' }
  ];

  N.NAN_NAMES = {
    '力士': ['初入歧途', '贼寇拦道', '山间遇险', '首战告捷'],
    '天兵': ['再探险径', '伏兵四起', '夜巡盗踪', '稳住阵脚'],
    '天将': ['流沙初现', '河畔迷障', '浮沙陷阵', '涉水突围', '渡河险胜'],
    '星官': ['沙河鏖战起', '暗流涌动', '妖氛渐浓', '困兽犹斗', '沙中寻径', '破阵脱险'],
    '星君': ['蛛丝初缠', '洞口迷踪', '网中挣扎', '毒蛛现身', '丝缚难逃', '斩丝破阵', '洞天初定'],
    '真君': ['盘丝鏖战', '群妖围攻', '洞府深处', '妖后现身', '死战不退', '绝地反击', '盘丝终局'],
    '元帅': ['水帘初探', '龙宫暗影', '水底迷宫', '波涛汹涌', '水兽横行', '秘境深潜', '破浪而出', '水帘定局'],
    '天王': ['龙宫鏖战起', '虾兵蟹将', '龙女现身', '水晶宫变', '蛟龙出没', '深海绝境', '龙王震怒', '力挽狂澜', '龙宫终战'],
    '大帝': ['女儿国劫起', '柔情暗涌', '情关难过', '迷雾深锁', '心魔渐生', '情丝缠身', '一念之间', '破情劫障', '女儿国险', '劫数将尽'],
    '天尊': ['情劫渡化起', '旧情难断', '心境动摇', '再入迷局', '情深似海', '渡化之路', '心魔外显', '破而后立', '渡尽情劫', '终得解脱'],
    '玉皇大天尊': ['灵山在望', '终难将至', '群魔乱舞', '天地变色', '众妖齐出', '生死一线', '绝境逢生', '灵山将近', '最后一战', '功德圆满', '西天取经成']
  };

  N.FLAT = [];
  N.CHAPTERS.forEach(function (ch) {
    var names = N.NAN_NAMES[ch.rank] || [];
    for (var i = 0; i < ch.nanCount; i++) {
      N.FLAT.push({
        globalIndex: N.FLAT.length + 1,
        rank: ch.rank,
        theme: ch.theme,
        name: names[i] || (ch.theme + (i + 1)),
        mapEdge: ch.mapEdge
      });
    }
  });
  N.TOTAL = N.FLAT.length;

  N.getCurrentNanIndex = function (rankIdx, subLevelIdx) {
    var acc = 0;
    for (var i = 0; i < rankIdx; i++) acc += N.CHAPTERS[i].nanCount;
    var chapter = N.CHAPTERS[rankIdx];
    if (!chapter) return N.TOTAL;
    var withinChapter = Math.min(
      chapter.nanCount,
      Math.floor((subLevelIdx / 5) * chapter.nanCount) + 1
    );
    return acc + withinChapter;
  };

  N.getNanInfo = function (globalIndex) {
    return N.FLAT[globalIndex - 1] || null;
  };

  ZY.NAN81 = N;
})();