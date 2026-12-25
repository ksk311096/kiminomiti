/*
 * 『お台場、橋を持ってて』の演出データ：画面のラベル・略図・風景カード・しおりの図。
 * 原稿本文はここに書かない（本文は js/data-odaiba.js ＝ content/odaiba.json）。
 * 略図・風景カードは物語用の図で、縮尺や実際の街並みを正確に写したものではありません。
 * 実在の船の便・営業時刻は推理に使わない（風景カードにも書かない）。
 */
(window.HTB_PRESENTATIONS = window.HTB_PRESENTATIONS || {}).odaiba = (function () {
  'use strict';
  var INK = '#234756';

  // ---------- 略図のアイコン ----------
  function sandIcon(x, y) {
    return '<path d="M' + (x - 26) + ' ' + (y + 6) + ' Q' + x + ' ' + (y - 12) + ' ' + (x + 26) + ' ' + (y + 6) + ' Z" fill="#efe2bf" stroke="#9a835a"/>' +
      '<circle cx="' + (x - 8) + '" cy="' + (y + 1) + '" r="1.6" fill="#9a835a"/><circle cx="' + (x + 6) + '" cy="' + (y - 1) + '" r="1.6" fill="#9a835a"/>';
  }
  function pierIcon(x, y) {
    return '<rect x="' + (x - 4) + '" y="' + (y - 22) + '" width="8" height="24" fill="#a68f6c" stroke="#5b4a3a"/>' +
      '<path d="M' + (x - 14) + ' ' + (y - 26) + ' L' + (x + 14) + ' ' + (y - 26) + ' L' + (x + 10) + ' ' + (y - 20) + ' L' + (x - 10) + ' ' + (y - 20) + ' Z" fill="#fff" stroke="' + INK + '"/>';
  }
  function statueIcon(x, y) {
    return '<rect x="' + (x - 8) + '" y="' + (y - 2) + '" width="16" height="6" fill="#9a958c" stroke="#555"/>' +
      '<path d="M' + (x - 4) + ' ' + (y - 2) + ' L' + (x - 3) + ' ' + (y - 18) + ' L' + (x + 3) + ' ' + (y - 18) + ' L' + (x + 4) + ' ' + (y - 2) + ' Z" fill="#6f8f86"/>' +
      '<circle cx="' + x + '" cy="' + (y - 21) + '" r="3" fill="#6f8f86"/>' +
      '<path d="M' + (x - 3) + ' ' + (y - 16) + ' L' + (x - 7) + ' ' + (y - 28) + '" stroke="#6f8f86" stroke-width="2.4"/>' +
      '<path d="M' + (x - 9) + ' ' + (y - 31) + ' Q' + (x - 7) + ' ' + (y - 36) + ' ' + (x - 5) + ' ' + (y - 31) + ' Z" fill="#e0a03a"/>';
  }
  function stationIcon(x, y) {
    return '<rect x="' + (x - 18) + '" y="' + (y - 10) + '" width="36" height="12" fill="#e6e1d6" stroke="#666"/>' +
      '<path d="M' + (x - 22) + ' ' + (y - 10) + ' L' + (x + 22) + ' ' + (y - 10) + ' L' + (x + 18) + ' ' + (y - 16) + ' L' + (x - 18) + ' ' + (y - 16) + ' Z" fill="#8fa0a6"/>';
  }
  var mapPlaces = {
    'おだいばビーチの砂浜が見える園路': { x: 228, y: 112, icon: sandIcon, label: 'ビーチの砂浜' },
    '水上バス乗り場近くの園路': { x: 128, y: 106, icon: pierIcon, label: '水上バス乗り場' },
    '自由の女神像が見えるデッキ周辺': { x: 46, y: 122, icon: statueIcon, label: '女神像のデッキ' },
    'お台場海浜公園駅の外': { x: 238, y: 214, icon: stationIcon, label: '駅' }
  };
  function placeKey(label) { return label; }
  function mapBase() {
    return '<rect width="360" height="250" fill="#f3efe6"/>' +
      '<path d="M0 0 H360 V82 Q300 96 250 100 Q200 104 160 92 Q110 80 70 98 Q34 112 0 104 Z" fill="#9cc3dc"/>' +
      '<text x="200" y="22" font-size="10" text-anchor="middle" fill="#1f4e6e">海</text>' +
      // 橋（物語用の形）
      '<g stroke="#4e737b" fill="none" stroke-width="2"><path d="M250 46 L360 40"/><path d="M276 46 V20 M326 42 V16"/><path d="M250 44 Q276 22 276 20 Q300 44 326 16 Q340 30 360 34"/></g>' +
      '<text x="306" y="60" font-size="9" text-anchor="middle" fill="#1f4e6e">遠くの橋</text>' +
      '<path d="M10 150 Q80 132 150 140 Q220 150 300 138" stroke="#c9b99c" stroke-width="3" fill="none" stroke-dasharray="6 4"/>' +
      '<path d="M238 200 L236 150" stroke="#c9b99c" stroke-width="3" fill="none" stroke-dasharray="6 4"/>' +
      '<rect x="0" y="226" width="360" height="6" fill="#b9b2a6"/><text x="10" y="244" font-size="9" fill="#555">高架の線路</text>' +
      '<g transform="translate(336,214)"><polygon points="0,-12 5,2 0,-2 -5,2" fill="#333"/><text x="0" y="14" font-size="10" text-anchor="middle">北</text></g>' +
      '<text x="8" y="246" font-size="0" fill="none"></text>' +
      '<text x="352" y="244" font-size="9" text-anchor="end" fill="#5a4a32">物語用の略図（縮尺なし）</text>';
  }
  function mapSvg(options, current) {
    var s = '<svg viewBox="0 0 360 250" class="map" role="img" aria-labelledby="mapTitle"><title id="mapTitle">お台場海浜公園かいわいの略図。北に海と遠くの橋、南に駅。候補：' +
      options.map(function (o) { return (mapPlaces[o] || {}).label || o; }).join('、') + '</title>' + mapBase();
    var c = mapPlaces[current];
    if (c) {
      if (options.indexOf(current) < 0) s += c.icon(c.x, c.y);
      s += '<g><circle cx="' + (c.x + 22) + '" cy="' + (c.y + 4) + '" r="6" fill="#111"/><text x="' + (c.x + 30) + '" y="' + (c.y + 8) + '" font-size="10" fill="#111">いまここ</text></g>';
    }
    options.forEach(function (o, i) {
      var p = mapPlaces[o];
      if (!p) return;
      s += '<g class="map-pin" data-option="' + i + '">' + p.icon(p.x, p.y) +
        '<circle cx="' + p.x + '" cy="' + (p.y + 22) + '" r="9" fill="#111"/><text x="' + p.x + '" y="' + (p.y + 25.5) + '" font-size="11" fill="#fff" text-anchor="middle" font-weight="bold">' + (i + 1) + '</text>' +
        '<text x="' + p.x + '" y="' + (p.y + 44) + '" font-size="10" text-anchor="middle" fill="#222">' + p.label + '</text></g>';
    });
    return s + '</svg>';
  }

  // ---------- 仮想街歩きの風景カード（320×220） ----------
  function bridgeFar(y, x0, x1) {
    var m = (x0 + x1) / 2, t1 = x0 + (x1 - x0) * 0.3, t2 = x0 + (x1 - x0) * 0.7;
    return '<g stroke="#5f7f86" fill="none" stroke-width="2"><path d="M' + x0 + ' ' + y + ' L' + x1 + ' ' + (y - 3) + '"/>' +
      '<path d="M' + t1 + ' ' + y + ' V' + (y - 34) + ' M' + t2 + ' ' + (y - 2) + ' V' + (y - 36) + '"/>' +
      '<path d="M' + x0 + ' ' + (y - 4) + ' Q' + (t1 - 10) + ' ' + (y - 22) + ' ' + t1 + ' ' + (y - 34) + ' Q' + m + ' ' + (y - 8) + ' ' + t2 + ' ' + (y - 36) + ' Q' + (t2 + 14) + ' ' + (y - 20) + ' ' + x1 + ' ' + (y - 8) + '"/></g>';
  }
  var landmarks = {
    shore: {
      find: '白い砂の曲線（浜）',
      svg: '<rect width="320" height="220" fill="#dfe9ec"/><rect y="86" width="320" height="56" fill="#9cc3dc"/>' +
        '<g data-obj="bridge">' + bridgeFar(98, 150, 320) + '</g>' +
        '<g data-obj="sand"><path d="M0 150 Q160 118 320 146 L320 220 L0 220 Z" fill="#efe2bf"/><path d="M30 170 Q160 150 300 168" stroke="#d6c69c" stroke-width="2" fill="none"/></g>' +
        '<g data-obj="lamp"><rect x="40" y="120" width="4" height="70" fill="#5b5b5b"/><circle cx="42" cy="118" r="7" fill="#f3e6b0" stroke="#5b5b5b"/></g>',
      objects: [
        { id: 'sand', label: '白い砂の曲線', note: '海と陸の境目に、白い砂がゆるく弧を描いている。靴の中まで入りそうな白い粒。', target: true },
        { id: 'bridge', label: '遠くの橋', note: '対岸へ渡る大きな橋。手前に指を置けば、つまめそうな大きさに見える。' },
        { id: 'lamp', label: '園路の街灯', note: '海沿いの園路に並ぶ街灯。' }
      ]
    },
    jetty: {
      find: '船の乗り場の桟橋',
      svg: '<rect width="320" height="220" fill="#e2ebee"/><rect y="90" width="320" height="130" fill="#8fbcd6"/>' + bridgeFar(100, 0, 170) +
        '<g data-obj="boat"><path d="M190 112 L290 112 L280 126 L198 126 Z" fill="#fff" stroke="' + INK + '" stroke-width="2"/><rect x="212" y="100" width="52" height="12" fill="#e9eef0" stroke="' + INK + '"/></g>' +
        '<g data-obj="pier"><path d="M0 170 L150 150 L156 162 L0 186 Z" fill="#b8a07a" stroke="#5b4a3a" stroke-width="2"/>' +
        '<rect x="120" y="120" width="8" height="34" fill="#6b5640"/><rect x="104" y="110" width="40" height="12" fill="#fff" stroke="' + INK + '"/>' +
        '<path d="M110 116 L138 116" stroke="' + INK + '" stroke-width="2"/></g>' +
        '<g data-obj="sign"><rect x="30" y="118" width="6" height="40" fill="#5b5b5b"/><rect x="16" y="104" width="34" height="18" fill="#fff" stroke="#5b5b5b"/></g>',
      objects: [
        { id: 'pier', label: '乗り場の桟橋', note: '船に乗る人と、見送る人が並ぶ桟橋。切符はあっても、線路はない。', target: true },
        { id: 'boat', label: '沖の白い船', note: '白い船がゆっくり橋の下を目指している。' },
        { id: 'sign', label: '案内の札', note: '乗り場の案内札。物語では実際の便や時刻を使わない。' }
      ]
    },
    torch: {
      find: '右手にたいまつを掲げた像',
      svg: '<rect width="320" height="220" fill="#e6ecef"/><rect y="104" width="320" height="50" fill="#9cc3dc"/>' +
        '<g data-obj="bridge">' + bridgeFar(110, 170, 320) + '</g>' +
        '<g data-obj="statue"><rect x="76" y="120" width="40" height="16" fill="#9a958c" stroke="#555"/><rect x="84" y="104" width="24" height="18" fill="#b5b0a6" stroke="#555"/>' +
        '<path d="M88 104 L90 54 L102 54 L104 104 Z" fill="#6f8f86"/><circle cx="96" cy="46" r="8" fill="#6f8f86"/>' +
        '<path d="M90 60 L80 22" stroke="#6f8f86" stroke-width="6" stroke-linecap="round"/><path d="M75 18 Q80 6 85 18 Z" fill="#e0a03a"/>' +
        '<rect x="100" y="66" width="12" height="16" fill="#6f8f86"/></g>' +
        '<g data-obj="deck"><rect y="154" width="320" height="66" fill="#c9a979"/>' + [20, 60, 100, 140, 180, 220, 260, 300].map(function (x) { return '<path d="M' + x + ' 154 L' + (x - 14) + ' 220" stroke="#a8875a" stroke-width="2"/>'; }).join('') + '</g>',
      objects: [
        { id: 'statue', label: 'デッキの向こうの像', note: '右手にたいまつ、左手に本のような板。ずっと手をあげたまま、疲れた顔をしない。', target: true },
        { id: 'deck', label: '木のデッキ', note: '海に面した木のデッキ。立ち止まって読める場所。' },
        { id: 'bridge', label: '奥の橋', note: '像の奥に、遠くの橋が見える。' }
      ]
    },
    station: {
      find: '駅の外',
      svg: '<rect width="320" height="220" fill="#e4e9ec"/><rect y="40" width="320" height="16" fill="#b9b2a6"/>' +
        '<rect x="60" y="56" width="200" height="70" fill="#d9d6cf" stroke="#777"/><rect y="180" width="320" height="40" fill="#cfc8bb"/>',
      objects: []
    }
  };

  // ---------- しおり（任意の謎）の図 ----------
  // n … 1 か 2。flip … 裏から見る（左右も文字の並びも逆）。図には答えを書かない（文字はしおりにある文字だけ）
  function bookmarkSvg(n, flip) {
    var letters = n === 1 ? ['ま', 'た'] : ['た', 'し', 'あ'];
    var torchOnViewerLeft = n === 1;   // 一枚目：像自身の右手に火（正面から見て左）
    var w = 120, h = 190, cx = 60;
    var tx = torchOnViewerLeft ? cx - 18 : cx + 18, armX = torchOnViewerLeft ? cx - 6 : cx + 6;
    var inner = '<rect x="2" y="2" width="' + (w - 4) + '" height="' + (h - 4) + '" rx="10" fill="#eef6f5" fill-opacity="0.75" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="60" cy="16" r="5" fill="none" stroke="' + INK + '" stroke-width="2"/>' +
      // 橋の二本の塔
      '<path d="M18 120 V62 M102 120 V62" stroke="#4e737b" stroke-width="4"/><path d="M10 122 H110" stroke="#4e737b" stroke-width="3"/>' +
      '<path d="M10 104 Q18 70 18 62 Q60 112 102 62 Q102 70 110 104" stroke="#4e737b" stroke-width="1.6" fill="none"/>' +
      // 像（小さく）
      '<path d="M' + (cx - 6) + ' 182 L' + (cx - 4) + ' 146 L' + (cx + 4) + ' 146 L' + (cx + 6) + ' 182 Z" fill="#6f8f86"/><circle cx="' + cx + '" cy="140" r="5" fill="#6f8f86"/>' +
      '<path d="M' + armX + ' 150 L' + tx + ' 128" stroke="#6f8f86" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M' + (tx - 4) + ' 126 Q' + tx + ' 116 ' + (tx + 4) + ' 126 Z" fill="#e0a03a"/>' +
      // 塔と塔の間の文字（左から）
      letters.map(function (ch, i) {
        var x = letters.length === 2 ? 44 + i * 32 : 36 + i * 24;
        return '<text x="' + x + '" y="98" font-size="20" text-anchor="middle" fill="#1c2f36" font-weight="bold">' + ch + '</text>';
      }).join('');
    var g = flip ? '<g transform="translate(' + w + ',0) scale(-1,1)">' + inner + '</g>' : inner;
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + (n === 1 ? '一枚目' : '二枚目') + 'のしおり' + (flip ? '（裏から見た向き）' : '') +
      '：像が' + ((torchOnViewerLeft !== !!flip) ? '正面から見て左' : '正面から見て右') + 'の手に火を持つ。塔と塔の間に、' + (flip ? '鏡文字で' : '') + '左から' +
      (flip ? letters.slice().reverse() : letters).join('・') + '">' + g + '</svg>';
  }

  return {
    id: 'odaiba',
    cover: {
      lead: null, // 原稿の premise を使う
      stage: '東京・お台場海浜公園かいわい',
      tone: '四つの結末（明るい結末と苦い結末）',
      toneClass: 'mixed',
      time: '本文は約60分（移動・謎解き・寄り道会話は別）',
      role: '文太（撮影係）として選ぶ',
      startNote: ''
    },
    startSpot: 'station',
    synopsisSkipWords: [],
    titleText: function (t) { return t; },
    paragraphTags: {}, voiceStyle: {}, soundCaptions: {},
    privateClip: null,
    eraLegend: '【今日】は八年ぶりに集まった日、【八年前】は高校二年の六月三十日に残ったものです。',
    evidence: {
      album: { era: '今日' }, shoreThree: { era: '八年前' }, shoreGen: { era: '八年前' }, genNote: { era: '八年前' }, buntaNote: { era: '八年前' },
      aboard: { era: '八年前' }, key402: { era: '八年前' }, ring: { era: '八年前' }, confession: { era: '今日' }
    },
    deduceLabels: [],
    extrasCondition: {
      e1: '序のあと、浜へ向かう途中で開始から推定80歩以上歩くと届きます。',
      e2: '浜を行き先に選んだあと、浜の確認地点まで70m以内に近づくと届きます。',
      e3: '第二章のあと、船乗り場へ向かう途中で開始からの移動が合わせて220m以上で届きます。',
      e4: '乗り場を行き先に選んだあと、乗り場近くの確認地点まで60m以内に近づくと届きます。',
      e5: '最初の選択の場面を読んだあと、開始から推定550歩以上で届きます。',
      e6: '女神像を行き先に選んだあと、像が見える確認地点まで60m以内に近づくと届きます。',
      e7: '弦と歩く場面を読み終えてから、さらに推定35歩以上歩くと届きます。',
      e8: '七生と歩く場面を読み終えてから、さらに推定35歩以上歩くと届きます。'
    },
    shareText: 'お台場を歩き、四人と一枚の写真の行き先を選びました。 #お台場橋を持ってて',
    // 仮想街歩きの地点（メートル単位の架空座標。駅の外を原点）
    virtualSpots: { station: { x: 0, y: 0 }, shore: { x: 40, y: -250 }, jetty: { x: -190, y: -270 }, torch: { x: -400, y: -230 } },
    virtualStepLength: 0.7,
    spotMapName: { station: 'お台場海浜公園駅の外', shore: 'おだいばビーチの砂浜が見える園路', jetty: '水上バス乗り場近くの園路', torch: '自由の女神像が見えるデッキ周辺' },
    landmarks: landmarks, mapSvg: mapSvg, cardIcons: {}, placeKey: placeKey, bookmarkSvg: bookmarkSvg
  };
})();
