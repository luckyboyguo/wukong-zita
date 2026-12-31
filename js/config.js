// 数值配置：兵种、武将、敌人、经济、波次
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = {};

  C.COLORS = {
    bg: '#FFF4E2',
    textOutline: '#3A2730',
    ink: '#3A2730',
    heart: '#FF5E6C',
    grass: '#7ED957',
    gold: '#FFC93C',
    goldHi: '#FFE27A',
    goldLo: '#E2901C',
    path: '#F8D9A6',
    weaponRed: '#E8523F'
  };

  C.SOLDIERS = {
    // range 单位为格；近战射程保证覆盖路径段约 2 倍射程长的暴露窗口
    '棒': { name: '棒兵', dmg: 16, itv: 0.75, range: 1.9,  hp: 120 },
    '耙': { name: '耙兵', dmg: 24, itv: 0.95, range: 2.2,  hp: 110 },
    '弩': { name: '弩兵', dmg: 13, itv: 0.55, range: 3.2,  hp: 80  },
    '鞭': { name: '鞭兵', dmg: 34, itv: 1.15, range: 2.0,  hp: 150 }
  };
  C.SOLDIER_CHARS = ['棒', '耙', '弩', '鞭'];
  C.MAX_LV = 5;
  C.lvMul = function (lv) { return Math.pow(2.1, lv - 1); };

  C.FRAG_MAP = {
    '悟': ['悟空', '空'], '空': ['悟空', '悟'],
    '八': ['八戒', '戒'], '戒': ['八戒', '八'],
    '沙': ['沙僧', '僧'], '僧': ['沙僧', '沙'],
    '唐': ['唐三', '三'], '三': ['唐三', '唐'],
    '白': ['白龙', '龙'], '龙': ['白龙', '白']
  };
  C.FRAG_CHARS = ['悟', '空', '八', '戒', '沙', '僧', '唐', '三', '白', '龙'];

  C.GENERALS = {
    '悟空': { dmg: 90,  itv: 0.7,  range: 3.6, skill: 'pierce',  desc: '如意棒·贯穿直线' },
    '八戒': { dmg: 72,  itv: 1.2,  range: 1.8, skill: 'stun',    desc: '九齿耙·范围眩晕' },
    '沙僧': { dmg: 156, itv: 1.3,  range: 2.2, skill: 'execute', desc: '降妖杖·斩杀残敌' },
    '唐三': { dmg: 51,  itv: 0.38, range: 4.5, skill: 'snipe',   desc: '紧箍咒·速射' },
    '白龙': { dmg: 36,  itv: 1.0,  range: 2.6, skill: 'aura',    desc: '龙息·友军攻击+20%' }
  };
  C.GENERAL_NAMES = ['悟空', '八戒', '沙僧', '唐三', '白龙'];

  C.RECRUIT_POOL = [
    { kind: 's', w: 70 },
    { kind: 'f', w: 26 },
    { kind: 'shovel', w: 4 }
  ];

  // spd 单位为格/秒；整体下调以延长防御暴露窗口（配合近战射程形成可击杀窗口）
  C.ENEMIES = {
    zei:  { ch: '贼', hp: 60,   spd: 0.8,  mantou: 2, size: 0.62 },
    dao:  { ch: '盗', hp: 130,  spd: 0.68, mantou: 3, size: 0.66 },
    kou:  { ch: '寇', hp: 280,  spd: 0.56, mantou: 5, size: 0.7  },
    fei:  { ch: '匪', hp: 150,  spd: 1.1,  mantou: 4, size: 0.6  },
    boss: { ch: '牛', hp: 1100, spd: 0.38, mantou: 30, size: 0.95, boss: true }
  };
  C.hpMul = function (wave) {
    return 1 + (wave - 1) * 0.3 + Math.pow(Math.max(0, wave - 6), 1.5) * 0.12;
  };

  C.ECON = {
    startMantou: 30,
    recruitBase: 10,
    recruitInc: 2,
    hearts: 3,
    benchSize: 5,
    waveBonus: function (w) { return 8 + w * 2; }
  };
  C.MAX_WAVE = 10;

  C.AVATARS = ['wukong', 'bajie', 'shaseng', 'tangsan', 'bailong'];
  C.AVATAR_LABELS = { wukong: '悟空', bajie: '八戒', shaseng: '沙僧', tangsan: '唐三', bailong: '白龙' };
  C.AVATAR_DEFAULT = 'wukong';

  C.WEAPON_QUALITY = {
    green:  { name: '凡品', color: '#4ECB71', drop: 0.10, fragNeed: 0 },
    blue:   { name: '良品', color: '#4D96FF', drop: 0.05, fragNeed: 0 },
    purple: { name: '珍品', color: '#9B59B6', drop: 0.02, fragNeed: 3 },
    orange: { name: '神器', color: '#FFD93D', drop: 0.01, fragNeed: 5 }
  };
  C.WEAPON_QUALITY_ORDER = ['green', 'blue', 'purple', 'orange'];

  C.WEAPONS = [
    { id: 'dinghai',  name: '定海神针', quality: 'orange', owner: '悟空', dmg: 90,  shape: 'staff',     desc: '如意金箍棒·一万三千五百斤' },
    { id: 'dingba',   name: '九齿钉耙', quality: 'orange', owner: '八戒', dmg: 80,  shape: 'rake',      desc: '上宝沁金耙·天庭御赐' },
    { id: 'jiangyao', name: '降妖宝杖', quality: 'orange', owner: '沙僧', dmg: 130, shape: 'monkspade', desc: '降妖真宝杖·月宫斫桂' },
    { id: 'xizhang',  name: '九环锡杖', quality: 'orange', owner: '唐三', dmg: 50,  shape: 'crosier',   desc: '唐王所赐·化缘专用' },
    { id: 'longzhu',  name: '渊海明珠', quality: 'orange', owner: '白龙', dmg: 40,  shape: 'pearl',     desc: '西海龙宫·夜明珠' },
    { id: 'bajiaoshan', name: '芭蕉扇',   quality: 'purple', dmg: 60, shape: 'fan',    desc: '铁扇公主·一扇熄火' },
    { id: 'huluping',   name: '紫金葫芦', quality: 'purple', dmg: 55, shape: 'gourd',  desc: '金角大王·我叫你敢应吗' },
    { id: 'qixingjian', name: '七星剑',   quality: 'purple', dmg: 65, shape: 'sword',  desc: '天庭神器·斩妖除魔' },
    { id: 'jingping',   name: '羊脂玉净瓶', quality: 'purple', dmg: 50, shape: 'vase',  desc: '观音菩萨·净水甘露' },
    { id: 'huangjinrope', name: '幌金绳', quality: 'purple', dmg: 45, shape: 'rope',   desc: '九尾狐狸·捆仙索' },
    { id: 'qingfeng',  name: '青锋剑', quality: 'blue', dmg: 30, shape: 'sword', desc: '寒光凛凛·削铁如泥' },
    { id: 'xuantie',   name: '玄铁盾', quality: 'blue', dmg: 22, shape: 'shield', desc: '坚不可摧·防御加成' },
    { id: 'hanbing',   name: '寒冰刃', quality: 'blue', dmg: 28, shape: 'knife', desc: '北冰寒铁·附带冰冻' },
    { id: 'liehuo',    name: '烈火枪', quality: 'blue', dmg: 32, shape: 'spear', desc: '南炎火精·燎烧敌军' },
    { id: 'fenglei',   name: '风雷弓', quality: 'blue', dmg: 24, shape: 'bow',   desc: '风雷相激·万里穿杨' },
    { id: 'liumu',     name: '柳木剑', quality: 'green', dmg: 12, shape: 'sword', desc: '乡野常见·聊胜于无' },
    { id: 'zhujie',    name: '竹节鞭', quality: 'green', dmg: 14, shape: 'whip',  desc: '竹节所制·灵活轻便' },
    { id: 'tiegong',   name: '铁背弓', quality: 'green', dmg: 10, shape: 'bow',   desc: '猎户标配·精度尚可' },
    { id: 'mutong',    name: '木铜盾', quality: 'green', dmg: 8,  shape: 'shield', desc: '包铜木盾·抵御流矢' },
    { id: 'shifu',     name: '石斧',   quality: 'green', dmg: 16, shape: 'axe',   desc: '粗石打磨·力大无穷' }
  ];
  C.WEAPON_MAP = {};
  C.WEAPONS.forEach(function (w) { C.WEAPON_MAP[w.id] = w; });

  C.RANKS = [
    '力士', '天兵', '天将', '星官', '星君',
    '真君', '元帅', '天王', '大帝', '天尊',
    '玉皇大天尊'
  ];
  C.SUB_LEVELS = ['一', '二', '三', '四', '五'];
  C.SUB_LEVELS_PER_RANK = 5;
  C.STARS_PER_RANK = 5;

  C.TUNABLE = {
    ai: { baseSkill: 1.0, targetWinRate: 0.60, pressureEarly: 0.60, pressureLate: 0.90 },
    economy: { initialBun: 30, killReward: 1, heartLossReward: 10, adDoubleMultiplier: 2 },
    meta: { dailyFirstWinBonus: 50, merchantRefreshPerDay: 1 }
  };

  ZY.C = C;
})();