/* 運営者向け画面：作品ごとの会場設定の点検、QRリンクと掲示用コードの出力、原稿検査 */
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var test = params.get('venue') === 'test';
  var VENUES = test ? window.HTB_VENUES_TEST : window.HTB_VENUES;
  var VC = window.HTB_VenueCheck, STORIES = window.HTB_STORIES;
  var IDS = ['hatobaza', 'yoimachi', 'odaiba'].filter(function (id) { return STORIES[id] && VENUES[id]; });
  function spotTitle(St, sid) { var s = St.spots[sid]; return s && typeof s === 'object' ? s.name : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var h = '<section class="no-print"><p>使用中の設定ファイル：<strong>' + (test ? 'config/venues.test.js（模擬座標）' : 'config/venues.js') + '</strong>。' +
    (test ? '<a href="admin.html">本番用の設定を見る</a>' : '<a href="admin.html?venue=test">テスト用設定を見る</a>') + '</p>' +
    '<p id="srcCheck">原稿の検査：確認中…</p>' +
    '<p>掲示用カードを印刷するには、ブラウザの印刷（Ctrl+P／⌘P）を使います。説明は印刷されず、カードだけが出ます。A4・倍率100%。QRは端末標準のカメラで読めます。</p>' +
    '<button type="button" class="primary" onclick="window.print()">掲示用カードを印刷</button></section>';
  var codes = {};
  IDS.forEach(function (id) {
    var V = VENUES[id], St = STORIES[id], probs = VC.problems(V);
    h += '<section class="admin-story"><h2>『' + esc(St.title) + '』　' + esc(V.label) + '</h2>';
    if (probs.length) {
      h += '<div class="no-print"><h3>現地版に足りない項目</h3><p>次の項目を埋めるまで、この作品の「現地で歩く」は選べません（仮想街歩きは今のまま遊べます）。</p><ul>' +
        probs.map(function (p) { return '<li><strong>' + esc(p.spot ? p.spot + '（' + (V.spots[p.spot] && V.spots[p.spot].name || '') + '）' : '会場全体') + '</strong>：' + p.items.map(esc).join('、') + '</li>'; }).join('') + '</ul></div>';
    } else h += '<p class="no-print">現地版：準備完了。参加者の作品選択で「現地で歩く」を選べます。</p>';
    if (!V.baseUrl) h += '<p class="warn no-print">公開先URL（baseUrl）が空のため、QRリンクを作れません。</p>';
    h += '<table class="status no-print"><tr><th>地点ID</th><th>物語上の地点</th><th>案内名</th><th>印</th><th>集合・待機場所</th><th>緯度,経度</th><th>半径</th><th>短いコード</th></tr>' +
      VC.spotsOf(V).map(function (sid) { var s = V.spots[sid] || {};
        if (s.shortCode) { var c = VC.norm(s.shortCode); if (codes[c]) h += ''; codes[c] = (codes[c] || 0) + 1; }
        return '<tr><td>' + sid + (sid === (St.startSpot || 'station') ? (St.graph ? '（出発）' : '（出発・帰着）') : '') + '</td><td>' + esc(spotTitle(St, sid)) + '</td><td>' + esc(s.name) + '</td><td>' + esc(s.mark) + '</td><td>' + esc(s.meetingPlace) + '</td><td>' + esc(s.lat) + ', ' + esc(s.lng) + '</td><td>' + esc(s.radius) + 'm</td><td>' + esc(s.shortCode) + '</td></tr>'; }).join('') + '</table>';
    h += '<div class="qr-sheet">' + VC.spotsOf(V).map(function (sid) {
      var s = V.spots[sid] || {}, url = VC.linkFor(V, sid, id);
      var qr = url ? window.HTB_QR.svg(url, { scale: 4 }) : '<p class="warn">QRリンクを作れません（公開先URLかQR用地点IDが未設定）</p>';
      return '<div class="qr-card" data-story="' + id + '" data-spot="' + sid + '"><p class="small">' + esc(St.title) + '</p><h3>' + esc(s.name || St.spots[sid]) + '</h3>' + qr +
        '<p>読み取れないときは、このコードを入力</p><p class="code">' + esc(s.shortCode || '（未設定）') + '</p>' + (url ? '<p class="url">' + esc(url) + '</p>' : '') + '</div>';
    }).join('') + '</div></section>';
  });
  var dup = Object.keys(codes).filter(function (c) { return codes[c] > 1; });
  if (dup.length) h += '<p class="warn">作品をまたいで重複している短いコード：' + dup.map(esc).join('、') + '</p>';
  document.getElementById('out').innerHTML = h;
  if (window.crypto && crypto.subtle) {
    var hexOf = function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); };
    var digest = function (t) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(hexOf); };
    Promise.all(IDS.map(function (id) {
      var St = STORIES[id];
      if (St.source) return digest(window.HTB_Engine.sourceJoined(St)).then(function (hex) {
        return '『' + St.title + '』' + (hex === St.sourceTextSha256 ? '一致（' + St.source.length + '段落）' : '不一致');
      });
      var want = ((window.HTB_REFERENCE || {}).odaibaChecks || {}).sha256ByScene || {}, keys = Object.keys(St.scenes);
      return Promise.all(keys.map(function (k) { return digest(window.HTB_Engine.sceneJoined(St.scenes[k])).then(function (h) { return h === want[k]; }); })).then(function (oks) {
        var n = keys.reduce(function (a, k) { return a + St.scenes[k].paragraphs.length; }, 0);
        return '『' + St.title + '』' + (oks.every(Boolean) ? '一致（' + keys.length + '場面・' + n + '段落）' : '不一致');
      });
    })).then(function (r) { document.getElementById('srcCheck').textContent = '原稿の検査：' + r.join('／'); });
  } else document.getElementById('srcCheck').textContent = '原稿の検査：この環境では実行できません（npm run verify で確認できます）';
})();
