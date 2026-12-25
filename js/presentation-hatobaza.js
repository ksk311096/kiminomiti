/*
 * 『波止場座の第五の声』の演出データ：原稿の制作指定（role: design / production）を、画面のラベル・資料・図に変換したもの。
 * 原稿本文はここに書かない（本文は js/data-hatobaza.js）。
 */
(window.HTB_PRESENTATIONS = window.HTB_PRESENTATIONS || {}).hatobaza = (function () {
  'use strict';

  // ---------- 小さな図形部品 ----------
  function fish(x, y, notched, s) {
    s = s || 1;
    var tail = notched
      ? 'M' + (x - 9 * s) + ' ' + y + ' L' + (x - 17 * s) + ' ' + (y - 7 * s) + ' L' + (x - 14 * s) + ' ' + y + ' L' + (x - 17 * s) + ' ' + (y + 7 * s) + ' Z'
      : 'M' + (x - 9 * s) + ' ' + y + ' L' + (x - 17 * s) + ' ' + (y - 7 * s) + ' L' + (x - 17 * s) + ' ' + (y + 7 * s) + ' Z';
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + 11 * s + '" ry="' + 5.5 * s + '" fill="#2f5d7c"/>' +
      '<path d="' + tail + '" fill="#2f5d7c"/><circle cx="' + (x + 6 * s) + '" cy="' + (y - 1.5 * s) + '" r="' + 1.3 * s + '" fill="#fff"/>';
  }
  function lighthouse(x, y, s) {
    s = s || 1;
    return '<polygon points="' + (x - 6 * s) + ',' + (y + 18 * s) + ' ' + (x + 6 * s) + ',' + (y + 18 * s) + ' ' + (x + 4 * s) + ',' + (y - 2 * s) + ' ' + (x - 4 * s) + ',' + (y - 2 * s) + '" fill="#1f5fae"/>' +
      '<rect x="' + (x - 5 * s) + '" y="' + (y - 9 * s) + '" width="' + 10 * s + '" height="' + 7 * s + '" fill="#1f5fae"/>' +
      '<rect x="' + (x - 3 * s) + '" y="' + (y - 7 * s) + '" width="' + 6 * s + '" height="' + 4 * s + '" fill="#ffd34d"/>' +
      '<polygon points="' + (x - 6 * s) + ',' + (y - 9 * s) + ' ' + (x + 6 * s) + ',' + (y - 9 * s) + ' ' + x + ',' + (y - 15 * s) + '" fill="#1f5fae"/>';
  }
  function anchor(x, y) {
    return '<g stroke="#4a4a4a" stroke-width="2.4" fill="none" stroke-linecap="round"><circle cx="' + x + '" cy="' + (y - 9) + '" r="3"/>' +
      '<line x1="' + x + '" y1="' + (y - 6) + '" x2="' + x + '" y2="' + (y + 9) + '"/><line x1="' + (x - 6) + '" y1="' + (y - 2) + '" x2="' + (x + 6) + '" y2="' + (y - 2) + '"/>' +
      '<path d="M' + (x - 9) + ' ' + (y + 3) + ' Q' + x + ' ' + (y + 15) + ' ' + (x + 9) + ' ' + (y + 3) + '"/></g>';
  }
  function towerIcon(x, y) {
    return '<rect x="' + (x - 7) + '" y="' + (y - 10) + '" width="14" height="24" fill="#8c7558"/><polygon points="' + (x - 9) + ',' + (y - 10) + ' ' + (x + 9) + ',' + (y - 10) + ' ' + x + ',' + (y - 20) + '" fill="#6b5640"/>' +
      '<circle cx="' + x + '" cy="' + (y - 3) + '" r="4.5" fill="#fff" stroke="#333"/><line x1="' + x + '" y1="' + (y - 3) + '" x2="' + (x + 2.5) + '" y2="' + (y - 5) + '" stroke="#333"/>';
  }
  function bridgeIcon(x, y) {
    return '<path d="M' + (x - 16) + ' ' + (y + 6) + ' Q' + x + ' ' + (y - 12) + ' ' + (x + 16) + ' ' + (y + 6) + '" stroke="#6b5640" stroke-width="4" fill="none"/>' +
      '<line x1="' + (x - 18) + '" y1="' + (y + 6) + '" x2="' + (x + 18) + '" y2="' + (y + 6) + '" stroke="#6b5640" stroke-width="2"/>';
  }
  function doorIcon(x, y) {
    return '<rect x="' + (x - 12) + '" y="' + (y - 14) + '" width="24" height="28" fill="#d9cbb3" stroke="#555"/>' +
      '<rect x="' + (x - 5) + '" y="' + (y - 12) + '" width="10" height="5" fill="#333"/><rect x="' + (x - 6) + '" y="' + (y - 3) + '" width="12" height="17" fill="#b3261e"/>';
  }
  function shopIcon(x, y) {
    return '<rect x="' + (x - 12) + '" y="' + (y - 6) + '" width="24" height="20" fill="#e8dcc6" stroke="#555"/><polygon points="' + (x - 15) + ',' + (y - 6) + ' ' + (x + 15) + ',' + (y - 6) + ' ' + (x + 12) + ',' + (y - 13) + ' ' + (x - 12) + ',' + (y - 13) + '" fill="#555"/>';
  }
  function houseIcon(x, y) {
    return '<rect x="' + (x - 10) + '" y="' + (y - 5) + '" width="20" height="16" fill="#e0d6c2" stroke="#555"/><polygon points="' + (x - 13) + ',' + (y - 5) + ' ' + (x + 13) + ',' + (y - 5) + ' ' + x + ',' + (y - 15) + '" fill="#777"/>';
  }
  function gateIcon(x, y) {
    return '<rect x="' + (x - 14) + '" y="' + (y - 12) + '" width="5" height="24" fill="#777"/><rect x="' + (x + 9) + '" y="' + (y - 12) + '" width="5" height="24" fill="#777"/><rect x="' + (x - 17) + '" y="' + (y - 16) + '" width="34" height="5" fill="#555"/>';
  }
  function pierIcon(x, y) {
    return '<rect x="' + (x - 16) + '" y="' + (y - 2) + '" width="32" height="5" fill="#8c7558"/><line x1="' + (x - 12) + '" y1="' + (y + 3) + '" x2="' + (x - 12) + '" y2="' + (y + 12) + '" stroke="#8c7558" stroke-width="2"/><line x1="' + (x + 12) + '" y1="' + (y + 3) + '" x2="' + (x + 12) + '" y2="' + (y + 12) + '" stroke="#8c7558" stroke-width="2"/>';
  }
  function roadIcon(x, y) {
    return '<rect x="' + (x - 18) + '" y="' + (y - 3) + '" width="36" height="6" fill="#bbb"/><rect x="' + (x - 2) + '" y="' + (y - 14) + '" width="4" height="14" fill="#777"/><rect x="' + (x - 2) + '" y="' + (y - 16) + '" width="12" height="5" fill="#777"/>';
  }

  // ---------- 物語用の略図（架空の港町） ----------
  var mapPlaces = {
    '波止場座前': { x: 70, y: 92, icon: doorIcon },
    '時計塔前': { x: 168, y: 58, icon: towerIcon },
    '潮灯堂': { x: 276, y: 92, icon: shopIcon },
    '渡り橋': { x: 262, y: 176, icon: bridgeIcon },
    '錨の門': { x: 52, y: 176, icon: gateIcon },
    '魚の飯屋': { x: 196, y: 120, icon: houseIcon },
    '港の売店': { x: 120, y: 150, icon: houseIcon },
    '船見橋': { x: 318, y: 176, icon: bridgeIcon },
    '海岸通り': { x: 178, y: 214, icon: roadIcon },
    '記録館': { x: 300, y: 38, icon: houseIcon },
    '船着き場': { x: 62, y: 228, icon: pierIcon }
  };
  function placeKey(label) { return label.split('／')[0]; }
  function mapBase() {
    return '<rect x="0" y="0" width="360" height="250" fill="#f3ecdc"/>' +
      '<path d="M0 238 Q90 222 180 236 T360 230 L360 250 L0 250 Z" fill="#a9c7dc"/>' +
      '<path d="M290 0 Q270 80 290 140 Q300 190 285 250 L305 250 Q320 190 310 140 Q292 80 312 0 Z" fill="#a9c7dc" opacity="0.9"/>' +
      '<g stroke="#d8ccb2" stroke-width="7" fill="none" stroke-linecap="round"><path d="M70 92 L168 70 L276 92"/><path d="M70 92 L120 150 L196 120 L276 92"/><path d="M120 150 L178 214 L262 176"/><path d="M52 176 L120 150"/></g>' +
      '<text x="8" y="16" font-size="11" fill="#6b5a3f">港町の略図（物語用・縮尺なし）</text>';
  }
  // 地図：候補（options）だけを番号つきで描く
  function mapSvg(options, current) {
    var s = '<svg viewBox="0 0 360 250" class="map" role="img" aria-labelledby="mapTitle"><title id="mapTitle">港町の略図。候補：' + options.map(placeKey).join('、') + '</title>' + mapBase();
    if (current && mapPlaces[current]) {
      var c = mapPlaces[current];
      s += '<g><circle cx="' + c.x + '" cy="' + (c.y + 22) + '" r="6" fill="#111"/><text x="' + (c.x + 9) + '" y="' + (c.y + 26) + '" font-size="10" fill="#111">いまここ</text></g>';
    }
    options.forEach(function (o, i) {
      var p = mapPlaces[placeKey(o)];
      if (!p) return;
      s += '<g class="map-pin" data-option="' + i + '">' + p.icon(p.x, p.y) +
        '<circle cx="' + (p.x - 18) + '" cy="' + (p.y - 16) + '" r="9" fill="#111"/><text x="' + (p.x - 18) + '" y="' + (p.y - 12.5) + '" font-size="11" fill="#fff" text-anchor="middle" font-weight="bold">' + (i + 1) + '</text>' +
        '<text x="' + p.x + '" y="' + (p.y + 26) + '" font-size="11" text-anchor="middle" fill="#222">' + placeKey(o) + '</text></g>';
    });
    return s + '</svg>';
  }

  // ---------- 仮想街歩きの風景カード ----------
  // objects: 風景の中で調べられるもの。target: true の印を見つけると到着を確定できる。
  var landmarks = {
    tower: {
      find: '同じ方を向く魚二匹',
      svg: '<rect width="320" height="220" fill="#dce8f1"/><rect y="178" width="320" height="42" fill="#d6c9a8"/>' +
        '<g data-obj="clock"><rect x="130" y="34" width="60" height="146" fill="#b9a58a" stroke="#6b5640"/><polygon points="124,34 160,6 196,34" fill="#6b5640"/>' +
        '<circle cx="160" cy="62" r="20" fill="#fff" stroke="#333" stroke-width="2"/><line x1="160" y1="62" x2="154" y2="70" stroke="#111" stroke-width="3" stroke-linecap="round"/><line x1="160" y1="62" x2="174" y2="57" stroke="#111" stroke-width="2" stroke-linecap="round"/>' +
        '<text x="160" y="98" font-size="10" text-anchor="middle" fill="#3b2e1f">海側の文字盤</text></g>' +
        '<g data-obj="fish"><rect x="128" y="132" width="64" height="34" rx="3" fill="#efe6d2" stroke="#6b5640" stroke-width="2"/>' + fish(152, 141, false, 0.9) + fish(152, 157, true, 0.9) +
        '<text x="176" y="152" font-size="9" fill="#3b2e1f">案内</text></g>' +
        '<g data-obj="bench"><rect x="228" y="166" width="66" height="8" fill="#8c7558"/><rect x="232" y="174" width="4" height="10" fill="#8c7558"/><rect x="286" y="174" width="4" height="10" fill="#8c7558"/></g>',
      objects: [
        { id: 'fish', label: '塔の根元の案内板', note: '頭をそろえた魚が二匹。一方の尾びれにだけ切れ込みがある。', target: true },
        { id: 'clock', label: '海側の文字盤', note: '七時十二分で止まっている。ほかの面の針は動いている。' },
        { id: 'bench', label: '背の低いベンチ', note: '広場の端のベンチ。待ち合わせに使えそうだ。' }
      ]
    },
    shop: {
      find: '青い灯台の印',
      svg: '<rect width="320" height="220" fill="#eef0f2"/><rect y="184" width="320" height="36" fill="#cfc6b4"/>' +
        '<rect x="40" y="40" width="240" height="144" fill="#efe3cb" stroke="#6b5640"/>' +
        '<g data-obj="sign"><rect x="110" y="48" width="100" height="22" fill="#3b2e1f"/><text x="160" y="64" font-size="14" text-anchor="middle" fill="#fff">潮灯堂</text></g>' +
        '<g><polygon points="34,78 286,78 274,98 46,98" fill="#5b7a8c"/></g>' +
        '<g data-obj="lighthouse"><rect x="148" y="100" width="24" height="34" fill="#fff" stroke="#999"/>' + lighthouse(160, 116, 0.95) + '</g>' +
        '<g data-obj="window"><rect x="196" y="112" width="70" height="56" fill="#cfe0ea" stroke="#6b5640"/><rect x="202" y="118" width="28" height="22" fill="#f6efe0" stroke="#999"/><rect x="234" y="118" width="26" height="22" fill="#f6efe0" stroke="#999"/><text x="231" y="160" font-size="9" text-anchor="middle" fill="#333">包み紙</text></g>' +
        '<g data-obj="door"><rect x="62" y="112" width="44" height="72" fill="#a68a64" stroke="#6b5640"/><circle cx="98" cy="150" r="2.5" fill="#333"/></g>',
      objects: [
        { id: 'lighthouse', label: 'ひさしの下の印', note: '青い灯台の印が揺れている。', target: true },
        { id: 'window', label: '窓の包み紙', note: '今の町と昔の町の絵。小さな橋の上の人物は、どの絵でも海を向いている。' },
        { id: 'door', label: '店の入口', note: '入らなくても物語は進む。' },
        { id: 'sign', label: '屋号の看板', note: '「潮灯堂」。' }
      ]
    },
    bridge: {
      find: '名前の板と年の板（二枚板）',
      svg: '<rect width="320" height="220" fill="#e4edf2"/><rect y="120" width="320" height="56" fill="#8fb4cc"/><rect y="176" width="320" height="44" fill="#d6c9a8"/>' +
        '<g data-obj="river"><path d="M0 140 Q80 132 160 142 T320 138" stroke="#cfe2ee" stroke-width="3" fill="none"/></g>' +
        '<path d="M150 124 Q230 70 310 124" stroke="#6b5640" stroke-width="8" fill="none"/><line x1="146" y1="124" x2="316" y2="124" stroke="#6b5640" stroke-width="4"/>' +
        '<g data-obj="plaques"><rect x="40" y="150" width="96" height="40" fill="#9a958c" stroke="#555"/>' +
        '<rect x="46" y="156" width="40" height="28" fill="#c9b27a" stroke="#555"/><text x="66" y="174" font-size="10" text-anchor="middle" fill="#222">渡り橋</text>' +
        '<rect x="90" y="156" width="40" height="28" fill="#c9b27a" stroke="#555"/><text x="110" y="168" font-size="8" text-anchor="middle" fill="#222">竣工</text><text x="110" y="179" font-size="8" text-anchor="middle" fill="#222">の年</text></g>' +
        '<g data-obj="bench"><rect x="220" y="190" width="60" height="8" fill="#888"/></g>',
      objects: [
        { id: 'plaques', label: 'たもとの石', note: '橋の名前を刻んだ板と、竣工した年を刻んだ板が並ぶ。境目に雨水の白い跡。', target: true },
        { id: 'river', label: '川の水面', note: '橋に出る前の広場の方が、声がよく通る。' },
        { id: 'bench', label: '石のベンチ', note: '広場の隅のベンチ。' }
      ]
    },
    theatre: {
      find: '赤い扉と、その上の小さな窓',
      svg: '<rect width="320" height="220" fill="#ece8e1"/><rect y="190" width="320" height="30" fill="#cfc6b4"/>' +
        '<rect x="50" y="30" width="220" height="160" fill="#e3d6be" stroke="#6b5640"/>' +
        '<g data-obj="sign"><rect x="104" y="38" width="112" height="22" fill="#3b2e1f"/><text x="160" y="54" font-size="13" text-anchor="middle" fill="#fff">波止場座</text></g>' +
        '<g data-obj="door"><rect x="146" y="76" width="28" height="16" fill="#2b2b2b" stroke="#6b5640"/><text x="160" y="72" font-size="8" text-anchor="middle" fill="#333">小窓</text>' +
        '<rect x="128" y="104" width="64" height="86" fill="#b3261e" stroke="#5a120e" stroke-width="2"/><circle cx="182" cy="150" r="3" fill="#d9b44a"/>' +
        '<rect x="140" y="118" width="40" height="14" fill="#fff"/><text x="160" y="128" font-size="8" text-anchor="middle" fill="#222">開館前</text></g>' +
        '<g data-obj="poster"><rect x="208" y="104" width="42" height="56" fill="#fff" stroke="#999"/><text x="229" y="134" font-size="8" text-anchor="middle" fill="#333">告知</text></g>',
      objects: [
        { id: 'door', label: '赤い扉', note: '真鍮の取っ手の赤い扉。すぐ上に映写室の小さな窓。', target: true },
        { id: 'poster', label: '壁の告知', note: '再開館の告知が貼ってある。' },
        { id: 'sign', label: '劇場の看板', note: '「波止場座」。' }
      ]
    }
  };

  // ---------- カード（並べ替え謎）の図 ----------
  var cardIcons = {
    '劇場': function () { return doorIcon(20, 22); },
    '橋': function () { return bridgeIcon(20, 24); },
    '時計塔': function () { return towerIcon(20, 26); },
    '青い灯台': function () { return lighthouse(20, 24, 1); }
  };
  // 古地図〈港から帰る道〉。順路は actions.wrappers.solution と同じ。
  function oldMapSvg(route) {
    var pts = [{ x: 30, y: 120, label: '船着き場', icon: pierIcon }];
    var pos = [{ x: 90, y: 60 }, { x: 160, y: 104 }, { x: 228, y: 58 }, { x: 296, y: 100 }];
    var icons = { '時計塔': towerIcon, '青い灯台': function (x, y) { return lighthouse(x, y, 1); }, '橋': bridgeIcon, '劇場': doorIcon };
    route.forEach(function (r, i) { pts.push({ x: pos[i].x, y: pos[i].y, label: r, icon: icons[r] }); });
    var s = '<svg viewBox="0 0 330 150" class="oldmap" role="img" aria-labelledby="oldMapT"><title id="oldMapT">古い町歩きの地図。〈港から帰る道〉は船着き場を出発し、' +
      route.join('、') + 'の順に矢印でつながる。矢印の先は劇場の赤い扉。</title>' +
      '<defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#7a3b12"/></marker></defs>' +
      '<rect width="330" height="150" fill="#f1e4c4" stroke="#b49b6a"/><text x="8" y="16" font-size="11" fill="#6b4a1f">〈港から帰る道〉</text>';
    for (var i = 0; i < pts.length - 1; i++) {
      s += '<line x1="' + (pts[i].x + 14) + '" y1="' + pts[i].y + '" x2="' + (pts[i + 1].x - 18) + '" y2="' + pts[i + 1].y + '" stroke="#7a3b12" stroke-width="2.5" stroke-dasharray="6 4" marker-end="url(#arr)"/>';
    }
    pts.forEach(function (p) { s += p.icon(p.x, p.y) + '<text x="' + p.x + '" y="' + (p.y + 30) + '" font-size="10" text-anchor="middle" fill="#4a3412">' + p.label + '</text>'; });
    return s + '</svg>';
  }

  // ---------- 半券の図 ----------
  // edge: 切り口の形（窓口控えと対になるのは候補1）
  var receiptEdges = {
    desk: 'M0 0 L8 6 L4 12 L10 18 L3 26 L9 34 L2 40',
    c1: 'M0 0 L8 6 L4 12 L10 18 L3 26 L9 34 L2 40',
    c2: 'M0 0 L6 8 L9 14 L3 20 L8 28 L4 34 L8 40',
    c3: 'M0 0 L10 4 L3 13 L7 20 L2 28 L10 33 L3 40'
  };
  function edgeSvg(key, flip) {
    return '<svg viewBox="0 0 12 40" class="edge' + (flip ? ' flip' : '') + '" aria-hidden="true"><path d="' + receiptEdges[key] + '" fill="none" stroke="#333" stroke-width="1.5"/></svg>';
  }

  return {
    id: 'hatobaza',
    cover: {
      lead: '再開館前の劇場で、試聴用の音源が消えた。客席に流れたのは、俳優の玲央が稽古のあと、脚本家の秋人だけにこぼしたはずの一言。',
      stage: '架空の港町',
      tone: '三つのハッピーエンド',
      toneClass: 'happy',
      time: '本文は約1時間（移動・謎解き・休憩は別）',
      role: '試聴モニター',
      startNote: ''
    },
    synopsisSkipWords: ['時計塔', '菓子店', '潮灯堂', '渡り橋', '橋を'],
    branchTitleRe: /^選択\d/,
    titleText: function (t) { return t.replace(/^選択\d\s*[AB][\s　]+/, ''); },
    // 段落への補足表示（原稿の制作資料・依頼書の指定による）
    paragraphTags: { 37: '稽古で演じた台詞', 39: 'ふだんの声' },
    voiceStyle: { 37: { pitch: 1.15, rate: 1.0 }, 39: { pitch: 0.85, rate: 0.85 } },
    soundCaptions: { 40: 'トン、トン……トン', 191: 'トン、トン……トン' },
    privateClip: { paragraph: 39, flag: 'suspendLeoClip', text: '玲央本人の確認により、一時停止' },
    eraLegend: '【今日】は今日の出来事、【二十年前】は閉館のころの記録です。',
    evidence: {
      m42: { era: '今日', title: '今日の試聴と伝言' },
      receiptDesk: { era: '今日', title: '今日の窓口控え（差替票）', ticket: { title: '窓口控え', values: ['B17', '17:26', 'A'], edge: 'desk' }, rows: [['版', '完成版から臨時試聴版へ']],
        note: '名前の欄は受取側の半券にある。用紙は二枚一組で、切り離した跡の山と谷が対応する。' },
      bridgePlaquesClue: { era: '今日', title: '包み紙の追記', note: '〈に・ま・い・だ〉。二枚だ。渡る前に、名前を書いた板と、年を書いた板を見ろ。' },
      m179: { era: '二十年前', title: '潮灯堂の包み紙と二枚板', note: '包み紙の絵と「二枚板」の呼び名は二十年前のもの。複写は今日、展示用に用意された。' },
      receiptSigned: { era: '今日', title: '受取側の半券（照合済み）', ticket: { title: '候補1（受取側）', values: ['B17', '17:26', 'A'], edge: 'c1', sig: '翔' },
        note: '切り口が窓口控えと合う。署名が確かめるのは受取人まで。差し替えを実行した人は、まだ確かめていない。' },
      sealed05: { era: '二十年前', title: '05　誠の私信', status: '封印', sealed: true, note: '音声。再生・複製・引用不可。どのルートでも封を守る。中身はこのサイトにも収録していない。' },
      publicLetterRef: { era: '二十年前', title: '別紙　伊織の説明', status: '公開可・映写室預け', note: '目録と所在のみ。送り先の欄は〈旧式映写機・窓〉とだけ読める。', seeAlso: { id: 'm303', text: '手紙の本文は「二十年前の伊織の手紙」で読めます。' } },
      m303: { era: '二十年前', title: '二十年前の伊織の手紙', status: '公開可' },
      m325: { era: '今日', title: '今日の差し替えの裏付け' }
    },
    match: { receipt: { refTitle: '窓口控え（証拠帳1）', refLabel: '窓口控え', candTitle: '受取側の半券の候補', lead: '時計塔で受け取った窓口控えと、番号・時刻・印がすべて同じ半券を選んでください。切り口の形も見比べられます。色は補助で、文字だけでも解けます。',
      sealField: '印', sealLabel: '青い四角・', edges: true, hiddenRow: '受取欄の署名', hiddenValue: '翔', resultNote: '署名が確かめるのは受取人まで。差し替えた人をここで決めることはできません。' } },
    deduceLabels: ['今の差し替え（今日）', '伊織が引き取ったもの（二十年前）'],
    extrasCondition: {
      walk1: '序章のあと、合わせて250m移動すると届きます。',
      walk2: '時計塔を行き先に選んだあと、塔の広場の確認位置から80m以内に近づくと届きます。',
      walk3: '第一章のあと、開始からの推定歩数が800歩以上で届きます。',
      walk4: '第二章のあと、潮灯堂の確認位置から60m以内で届きます。',
      walk5: '第三章で署名を確かめたあと、開始からの推定歩数が1,500歩以上で届きます。',
      walk6: '第三章を読み終え、劇場前まで90m以内に戻ると届きます。'
    },
    endingTitles: { A: 378, B: 403, C: 423 },
    shareText: '港町を歩き、四人と一緒に波止場座の明日を選びました。 #波止場座の第五の声',
    // 仮想街歩きの地点（メートル単位の架空座標）
    virtualSpots: { theatre: { x: 0, y: 0 }, tower: { x: 220, y: -240 }, shop: { x: 500, y: -120 }, bridge: { x: 560, y: 220 } },
    virtualStepLength: 0.7,
    spotMapName: { theatre: '波止場座前', tower: '時計塔前', shop: '潮灯堂', bridge: '渡り橋' },
    landmarks: landmarks, mapSvg: mapSvg, oldMapSvg: oldMapSvg, cardIcons: cardIcons, edgeSvg: edgeSvg,
    placeKey: placeKey
  };
})();
