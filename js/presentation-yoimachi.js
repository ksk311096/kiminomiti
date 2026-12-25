/*
 * 『京の宵待組　二人分のただいま』の演出データ：制作指定（design / production）を画面のラベル・資料・図に変換したもの。
 * 原稿本文はここに書かない（本文は js/data-yoimachi.js）。
 * 略図・風景カードは物語用の図で、縮尺や実際の街並みを正確に写したものではありません。
 */
(window.HTB_PRESENTATIONS = window.HTB_PRESENTATIONS || {}).yoimachi = (function () {
  'use strict';

  function traveler(x, y, s) {
    s = s || 1;
    return '<g fill="#5b4a3a"><circle cx="' + x + '" cy="' + (y - 14 * s) + '" r="' + 3.2 * s + '"/>' +
      '<path d="M' + (x - 4 * s) + ' ' + (y - 10 * s) + ' L' + (x + 4 * s) + ' ' + (y - 10 * s) + ' L' + (x + 5 * s) + ' ' + (y + 4 * s) + ' L' + (x - 5 * s) + ' ' + (y + 4 * s) + ' Z"/>' +
      '<ellipse cx="' + x + '" cy="' + (y - 17 * s) + '" rx="' + 6 * s + '" ry="' + 1.6 * s + '"/>' +
      '<line x1="' + (x + 5 * s) + '" y1="' + (y - 8 * s) + '" x2="' + (x + 7 * s) + '" y2="' + (y + 6 * s) + '" stroke="#5b4a3a" stroke-width="' + 1.2 * s + '"/></g>';
  }
  function travelersIcon(x, y) { return traveler(x - 5, y + 4, 0.8) + traveler(x + 6, y + 4, 0.8); }
  function bridgeIcon(x, y) {
    return '<rect x="' + (x - 16) + '" y="' + (y - 3) + '" width="32" height="6" fill="#7a6a58"/>' +
      '<rect x="' + (x - 18) + '" y="' + (y - 6) + '" width="4" height="12" fill="#5b4a3a"/>';
  }
  function basinIcon(x, y) {
    return '<rect x="' + (x - 3) + '" y="' + (y - 16) + '" width="6" height="32" fill="#7fb0d0"/>' +
      '<path d="M' + (x - 3) + ' ' + (y - 8) + ' L' + (x - 16) + ' ' + (y - 8) + ' Q' + (x - 20) + ' ' + y + ' ' + (x - 16) + ' ' + (y + 8) + ' L' + (x - 3) + ' ' + (y + 8) + ' Z" fill="#7fb0d0"/>' +
      '<path d="M' + (x - 15) + ' ' + y + ' Q' + (x - 9) + ' ' + (y - 5) + ' ' + (x - 4) + ' ' + y + ' Q' + (x - 9) + ' ' + (y + 5) + ' ' + (x - 15) + ' ' + y + ' Z" fill="#8c6a43"/>';
  }

  // ---------- 物語用の略図（北が上） ----------
  var mapPlaces = {
    '二条大橋西詰': { x: 236, y: 40, icon: bridgeIcon, label: '二条大橋西詰' },
    '御池大橋': { x: 236, y: 122, icon: bridgeIcon, label: '御池大橋' },
    '御池大橋西詰': { x: 236, y: 122, icon: bridgeIcon, label: '御池大橋西詰' },
    '三条大橋': { x: 236, y: 204, icon: travelersIcon, label: '三条大橋' },
    '三条大橋西詰': { x: 236, y: 204, icon: travelersIcon, label: '三条大橋西詰' },
    '高瀬川一之船入': { x: 176, y: 52, icon: basinIcon, label: '高瀬川一之船入' }
  };
  function placeKey(label) { return label.split('／')[0]; }
  function mapBase() {
    return '<rect width="360" height="250" fill="#f3efe6"/>' +
      '<rect x="252" y="0" width="44" height="250" fill="#9cc3dc"/>' +
      '<text x="274" y="246" font-size="11" text-anchor="middle" fill="#1f4e6e">鴨川</text>' +
      '<line x1="190" y1="30" x2="190" y2="250" stroke="#7fb0d0" stroke-width="5"/>' +
      '<text x="182" y="236" font-size="10" text-anchor="end" fill="#1f4e6e">高瀬川</text>' +
      [40, 122, 204].map(function (y) { return '<rect x="246" y="' + (y - 4) + '" width="56" height="8" fill="#c9b99c" stroke="#7a6a58"/>'; }).join('') +
      '<text x="300" y="34" font-size="9" fill="#333">二条</text><text x="300" y="116" font-size="9" fill="#333">御池</text><text x="300" y="198" font-size="9" fill="#333">三条</text>' +
      '<g transform="translate(330,26)"><polygon points="0,-12 5,2 0,-2 -5,2" fill="#333"/><text x="0" y="14" font-size="10" text-anchor="middle">北</text></g>' +
      '<text x="8" y="16" font-size="11" fill="#5a4a32">帰り図の略図（物語用・縮尺なし）</text>';
  }
  function mapSvg(options, current) {
    var s = '<svg viewBox="0 0 360 250" class="map" role="img" aria-labelledby="mapTitle"><title id="mapTitle">京都の略図。鴨川には北から二条大橋、御池大橋、三条大橋。西に細い高瀬川。候補：' + options.map(placeKey).join('、') + '</title>' + mapBase();
    if (current && mapPlaces[current]) {
      var c = mapPlaces[current];
      s += '<g><circle cx="' + (c.x - 44) + '" cy="' + (c.y + 18) + '" r="6" fill="#111"/><text x="' + (c.x - 36) + '" y="' + (c.y + 22) + '" font-size="10" fill="#111">いまここ</text></g>';
    }
    options.forEach(function (o, i) {
      var p = mapPlaces[placeKey(o)];
      if (!p) return;
      s += '<g class="map-pin" data-option="' + i + '">' + p.icon(p.x, p.y) +
        '<circle cx="' + (p.x - 26) + '" cy="' + (p.y - 12) + '" r="9" fill="#111"/><text x="' + (p.x - 26) + '" y="' + (p.y - 8.5) + '" font-size="11" fill="#fff" text-anchor="middle" font-weight="bold">' + (i + 1) + '</text>' +
        '<text x="' + (p.x - 30) + '" y="' + (p.y + 6) + '" font-size="10" text-anchor="end" fill="#222">' + placeKey(o) + '</text></g>';
    });
    return s + '</svg>';
  }

  // ---------- 仮想街歩きの風景カード ----------
  var landmarks = {
    sanjo: {
      find: '旅姿の二人の像',
      svg: '<rect width="320" height="220" fill="#e6ecf0"/><rect y="120" width="320" height="50" fill="#9cc3dc"/><rect y="170" width="320" height="50" fill="#d8cdb6"/>' +
        '<g data-obj="bridge"><rect x="120" y="104" width="200" height="12" fill="#a68f6c" stroke="#5b4a3a"/>' +
        [130, 160, 190, 220, 250, 280, 310].map(function (x) { return '<rect x="' + x + '" y="92" width="4" height="14" fill="#5b4a3a"/>'; }).join('') +
        '<rect x="120" y="92" width="200" height="3" fill="#5b4a3a"/></g>' +
        '<g data-obj="river"><path d="M0 140 Q80 132 160 142 T320 138" stroke="#d9ecf6" stroke-width="3" fill="none"/></g>' +
        '<g data-obj="statues"><rect x="36" y="168" width="64" height="14" fill="#9a958c" stroke="#555"/>' + traveler(56, 160, 1.6) + traveler(82, 160, 1.6) + '</g>',
      objects: [
        { id: 'statues', label: '西詰の像', note: '旅姿の二人の像が並んでいる。二人連れの旅人。', target: true },
        { id: 'bridge', label: '橋の欄干', note: '大きな川を渡る橋。橋の上へ出る必要はない。' },
        { id: 'river', label: '川面', note: '大きな川がゆっくり流れている。' }
      ]
    },
    funairi: {
      find: '舟一艘ぶんのくぼみ（荷を下ろした舟だまり）',
      svg: '<rect width="320" height="220" fill="#eef1ec"/><rect y="0" width="320" height="220" fill="#e3dccb"/>' +
        '<g data-obj="canal"><rect x="200" y="0" width="34" height="220" fill="#8fbcd6"/></g>' +
        '<g data-obj="basin"><path d="M200 70 L120 70 Q104 110 120 150 L200 150 Z" fill="#8fbcd6" stroke="#5b4a3a" stroke-width="2"/>' +
        '<path d="M126 110 Q150 92 186 110 Q150 128 126 110 Z" fill="#8c6a43"/><rect x="150" y="104" width="14" height="10" fill="#c8a675"/></g>' +
        '<g data-obj="willow"><rect x="262" y="60" width="6" height="90" fill="#6b5640"/><path d="M265 60 Q240 90 246 140 M265 60 Q290 90 284 140 M265 64 Q256 100 258 150 M265 64 Q276 100 274 150" stroke="#6c8f4a" stroke-width="3" fill="none"/></g>',
      objects: [
        { id: 'basin', label: '水路の脇の広がり', note: '細い川の水が横へよけて休んでいるような、舟一艘ぶんのくぼみ。荷を上げ下ろしした舟だまり。', target: true },
        { id: 'canal', label: '細い水路', note: '舟が通った細い川。ここは通り道で、休む場所ではない。' },
        { id: 'willow', label: '川べりの木', note: '風に枝が揺れている。' }
      ]
    },
    oike: {
      find: '橋の名を刻んだ親柱（二条と三条のあいだの橋）',
      svg: '<rect width="320" height="220" fill="#e6ecf0"/><rect y="118" width="320" height="56" fill="#9cc3dc"/><rect y="174" width="320" height="46" fill="#d8cdb6"/>' +
        '<g data-obj="bridge"><rect x="110" y="104" width="210" height="14" fill="#b9b2a6" stroke="#666"/></g>' +
        '<g data-obj="post"><rect x="84" y="80" width="26" height="100" fill="#cfc9bd" stroke="#555"/><text x="97" y="108" font-size="11" text-anchor="middle" fill="#222">御</text><text x="97" y="122" font-size="11" text-anchor="middle" fill="#222">池</text><text x="97" y="136" font-size="11" text-anchor="middle" fill="#222">大</text><text x="97" y="150" font-size="11" text-anchor="middle" fill="#222">橋</text></g>' +
        '<g data-obj="board"><rect x="20" y="150" width="48" height="34" fill="#fff" stroke="#777"/><text x="44" y="164" font-size="8" text-anchor="middle" fill="#333">北 二条</text><text x="44" y="176" font-size="8" text-anchor="middle" fill="#333">南 三条</text></g>',
      objects: [
        { id: 'post', label: '西詰の親柱', note: '「御池大橋」と刻まれている。北の二条と南の三条のあいだの橋。', target: true },
        { id: 'board', label: '案内板', note: '北に二条、南に三条。' },
        { id: 'bridge', label: '橋の路面', note: '橋の上へ出る必要はない。西詰で確かめる。' }
      ]
    }
  };

  // ---------- 戸の絵（左右反転して重ねる） ----------
  // marks: { left, center, right } のそれぞれに '三日月の傷' '穴' '割れた木目'
  function doorSvg(marks, opt) {
    opt = opt || {};
    function mark(kind, x) {
      if (kind === '穴') return '<circle cx="' + x + '" cy="80" r="11" fill="#111"/>';
      if (kind === '三日月の傷') return '<path d="M' + (x - 8) + ' 142 A9 9 0 1 0 ' + (x + 8) + ' 142 A7 7 0 1 1 ' + (x - 8) + ' 142 Z" fill="#7a3b12"/>';
      if (kind === '割れた木目') return '<path d="M' + x + ' 50 Q' + (x - 6) + ' 70 ' + x + ' 85 Q' + (x + 6) + ' 100 ' + x + ' 118 M' + (x + 2) + ' 66 L' + (x + 9) + ' 74" stroke="#7a3b12" stroke-width="3" fill="none"/>';
      return '';
    }
    var s = '<g' + (opt.cls ? ' class="' + opt.cls + '"' : '') + '>' +
      '<rect x="20" y="20" width="120" height="8" fill="#5b4a3a"/><text x="80" y="16" font-size="9" text-anchor="middle" fill="#333">鴨居</text>' +
      '<rect x="28" y="28" width="104" height="122" fill="#d9c4a0" stroke="#5b4a3a"/>' +
      '<rect x="20" y="150" width="120" height="8" fill="#5b4a3a"/><text x="80" y="170" font-size="9" text-anchor="middle" fill="#333">敷居</text>' +
      mark(marks.left, 50) + mark(marks.center, 80) + mark(marks.right, 110) + '</g>';
    return s;
  }

  return {
    id: 'yoimachi',
    cover: {
      lead: null, // 原稿の synopsis 段落を使う
      stage: '現代の京都・三条かいわい',
      tone: '別れと喪失を描く三つのバッドエンド',
      toneClass: 'bad',
      time: '本文は約1時間（移動・謎解き・休憩は別）',
      role: '縞羽織の男性の見届け役',
      startNote: 'この物語は、人との別れと喪失を描く三つのバッドエンドで終わります。どの結末でも、誰かが何かを失います。'
    },
    synopsisSkipWords: [],
    branchTitleRe: /^(枝|返事)/,
    titleText: function (t) { return t; },
    paragraphTags: {}, voiceStyle: {}, soundCaptions: {},
    privateClip: null,
    eraLegend: '【今日】は今夜の出来事、【九年前】は二人が戸を出た日のこと、【古い帰り図】は組に伝わる記録です。',
    evidence: {
      m61: { era: '今日', title: '最初の布に描かれた目印' },
      m129: { era: '九年前', title: '二つの戸と帰り図の注意書き' },
      m191: { era: '九年前', title: '柱の傷を描いた二枚の絵' },
      ownerOfTag: { era: '今日', title: '封に残った半札の持ち主', rows: [['封の半札', '紙の印〈白〉・輪の印〈一〉'], ['今朝の配札で一致', '千景＝白・一']],
        note: '分かったのは札の持ち主まで。封を引いた人かどうかは、まだ確かめていない。' },
      m257: { era: '今日', title: '封を引いた人物の告白' },
      oneDoor: { era: '古い帰り図', title: '戸の絵：一枚の戸に一つの穴', note: '裏の絵を左右に返して重ねると、三日月の傷と割れた木目が一つずつ重なる。戸は一枚、穴は一つ。' },
      m327: { era: '古い帰り図', title: '帰り口を使う三つの決まり' }
    },
    match: { tag: { refTitle: '封に残った半札', refLabel: '封の半札', candTitle: '宗十郎の配札控え（今朝）',
      lead: '封に残った半札の〈紙の印〉と〈輪の印〉の両方が合う札を、四人の配札から選んでください。印は文字で書いてあるので、色を見分けなくても照らし合わせられます。',
      edges: false, resultNote: '分かったのは札の持ち主まで。封を引いた人をここで決めることはできません。' } },
    overlay: { door: { draw: doorSvg, lead: '表の絵と、裏から見た絵があります。上下（敷居と鴨居）はそのまま、裏の絵を左右に返して表に重ねてください。' } },
    choiceRecap: { thread: { title: '選ぶ前に：これまでに読んだ説明', paragraphs: [325, 326, 327, 387] } },
    deduceLabels: [],
    extrasCondition: {
      walk1: '序を読み終えて船入へ向かう途中、出発後に合わせて120m移動すると届きます。',
      walk2: '船入を行き先に選んだあと、一之船入の確認地点から80m以内に近づくと届きます。',
      walk3: '第一章のあと、開始からの推定歩数が600歩以上で届きます。',
      walk4: '絵の預け先を選んだあと、御池大橋の確認地点から70m以内に近づくと届きます。',
      walk5: '第三章の告白を聞き終えたあと、開始からの推定歩数が1,100歩以上で届きます。',
      walk6: '第四章を読み終え、三条へ帰る途中で確認地点から90m以内に近づくと届きます。'
    },
    endingTitles: { A: 396, B: 414, C: 431 },
    shareText: '京都を歩き、宵待組の四人と最後の選択を見届けました。 #京の宵待組',
    virtualSpots: { sanjo: { x: 0, y: 0 }, funairi: { x: -60, y: -745 }, oike: { x: 220, y: -420 } },
    virtualStepLength: 0.7,
    spotMapName: { sanjo: '三条大橋西詰', funairi: '高瀬川一之船入', oike: '御池大橋西詰' },
    landmarks: landmarks, mapSvg: mapSvg, cardIcons: {}, placeKey: placeKey
  };
})();
