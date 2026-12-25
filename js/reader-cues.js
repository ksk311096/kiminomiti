/*
 * 読書画面の演出の注釈（表示専用。原稿・表示単位・保存には触れない）
 * 誰が話しているかは content/beats（表示単位の label）が決める。ここでは名前札の名義を立ち姿・媒体に結び付けるだけ。
 *
 * names    … 立ち姿ID → 表示名（beats の label の「（」より前と一致すれば、その人の立ち姿を使う）
 * speakers … label → 立ち姿の例外。media は人物を立たせず媒体（録音など）で示す。prop は持たせる小道具。
 * texts    … 段落ID → 文字資料の媒体（cloth 布／letter 手紙・紙／screen 画面）。指定がない文字資料は紙。
 * bg       … 段落番号（旧作）から始まる風景。sceneBg … 場面ID（お台場）の風景。
 * breaks   … 立ち位置を一度リセットする段落（章見出し・分岐の後は自動）。
 * scenery  … 描写が主役の地の文の段落。人物を出さず風景だけにする。
 * exits    … その段落で場を去る人物。enters … 話す前から聞き手として場に置く人物。
 * 隠された正体（話者不明・少年など）は名前札の名義のまま扱い、後で分かる人物の立ち姿は使わない。
 */
(function (root) {
  'use strict';
  root.HTB_READER_CUES = {
    hatobaza: {
      names: { akito: '秋人', reo: '玲央', ritsu: '律', sho: '翔', genta: '玄太', daigo: '大悟', staff: '制作班の人' },
      speakers: {
        '玄太（伊織の手紙）': { id: 'genta', prop: 'letter' },   // 朗読しているのは玄太。札には手紙の名義を残す
        '伊織（録音）': { media: 'rec' }, '律（録音）': { media: 'rec' }
      },
      texts: { 42: { media: 'screen' } },
      bg: { 11: 'theatre', 14: 'lobby', 69: 'tower', 117: 'shop', 181: 'street', 186: 'bridge', 255: 'street',
        271: 'theatre', 274: 'lobby', 290: 'backstage', 321: 'lobby', 378: 'lobby', 380: 'stage', 396: 'theatre',
        403: 'exhibit', 421: 'tower', 423: 'theatre', 425: 'shop', 426: 'tower', 432: 'bridge', 441: 'lobby',
        447: 'street', 455: 'tower', 462: 'street', 469: 'shop', 476: 'bridge', 483: 'theatre' },
      breaks: [181, 245, 255, 353, 380, 421, 424, 425, 426, 432, 441],
      scenery: [70, 109, 187, 290, 291],
      exits: { 222: ['akito'] },          // 選択1 A：秋人は欄干のない方へ離れる
      enters: { 223: ['sho'] }            // 玲央が問いかける相手は翔
    },

    yoimachi: {
      names: { toya: '冬弥', sojuro: '宗十郎', chikage: '千景', tokichi: '灯吉', boy: '少年', guest: '客' },
      speakers: {},
      texts: {
        61: { media: 'cloth' }, 129: { media: 'cloth' }, 325: { media: 'cloth' }, 326: { media: 'cloth' }, 327: { media: 'cloth' },
        335: { media: 'cloth' }, 426: { media: 'letter' }, 427: { media: 'letter' }
      },
      bg: { 14: 'room', 71: 'funairi', 153: 'street', 227: 'oike', 338: 'sanjo', 340: 'room', 396: 'room', 407: 'shop',
        414: 'room', 424: 'street', 431: 'room', 449: 'street', 458: 'funairi', 466: 'street', 474: 'oike', 482: 'street', 491: 'sanjo' },
      breaks: [175, 407, 410, 424, 439, 442],
      scenery: [15, 20, 26, 60, 94, 95, 230, 238, 239, 240, 303, 306, 334, 339],
      exits: { 25: ['boy'] }   // 少年と余分の椀が消える
    },

    odaiba: {
      names: { bunta: '文太', nanao: '七生', gen: '弦', rai: '頼', miyauchi: '宮内', teacher: '先生', man: '男性', kid: '男の子',
        courier: '配達員', classmate: '同級生', customer: '客' },
      speakers: {},
      texts: {},
      // 場面の風景（見出しの一枚から使う）
      sceneBg: { start: 'od_station', sand: 'od_beach', lunch: 'od_lawn', boat: 'od_jetty', keys: 'od_path', a: 'od_path', b: 'od_path',
        turn: 'od_path', statue: 'od_statue', bench: 'od_bench', fa: 'od_bench', fb: 'od_bench', bonus: 'od_bench',
        h1: 'od_beach', d1: 'od_bench', h2: 'od_statue', d2: 'od_bench',
        e1: 'od_path', e2: 'od_beach', e3: 'od_path', e4: 'od_jetty', e5: 'od_path', e6: 'od_statue', e7: 'od_path', e8: 'od_path' },
      breaks: [], scenery: ['sand.p001', 'boat.p001'], exits: {}, enters: {}
    }
  };
})(typeof self !== 'undefined' ? self : this);
