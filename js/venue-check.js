/* 会場設定の点検（本編と運営者向け画面の両方で使う） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HTB_VenueCheck = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LABEL = { name: '案内名', mark: '観察できる印と説明', meetingPlace: '集合・待機場所', lat: '緯度', lng: '経度', radius: '到着半径', qrId: 'QR用地点ID', shortCode: '短いコード', enabled: '地点の有効フラグ' };
  function spotsOf(v) { return v && v.spots ? Object.keys(v.spots) : []; }
  function problems(v) {
    var out = [];
    if (!v) return [{ spot: null, items: ['会場設定ファイルが読み込まれていません'] }];
    var top = [];
    if (!v.enabled) top.push('会場全体の有効フラグ（enabled）');
    if (top.length) out.push({ spot: null, items: top });
    var codes = {}, qrs = {};
    spotsOf(v).forEach(function (id) {
      var s = v.spots && v.spots[id];
      if (!s) { out.push({ spot: id, items: ['地点の設定がありません'] }); return; }
      var miss = [];
      ['name', 'mark', 'meetingPlace', 'qrId', 'shortCode'].forEach(function (k) { if (!s[k]) miss.push(LABEL[k]); });
      if (typeof s.lat !== 'number' || s.lat < -90 || s.lat > 90) miss.push(LABEL.lat);
      if (typeof s.lng !== 'number' || s.lng < -180 || s.lng > 180) miss.push(LABEL.lng);
      if (!(s.radius > 0)) miss.push(LABEL.radius);
      if (!s.enabled) miss.push(LABEL.enabled);
      if (s.shortCode) { var c = norm(s.shortCode); if (codes[c]) miss.push('短いコードが ' + codes[c] + ' と重複'); codes[c] = id; }
      if (s.qrId) { if (qrs[s.qrId]) miss.push('QR用地点IDが ' + qrs[s.qrId] + ' と重複'); qrs[s.qrId] = id; }
      if (miss.length) out.push({ spot: id, items: miss });
    });
    return out;
  }
  function ready(v) { return problems(v).length === 0; }
  function norm(code) { return String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); }
  // QRリンク：作品ID（s）と地点ID（at）を入れる。位置や選択は入れない
  function linkFor(v, spotId, storyId) {
    var s = v.spots[spotId];
    if (!v.baseUrl || !s || !s.qrId) return null;
    var u = v.baseUrl;
    var sep = u.indexOf('?') >= 0 ? '&' : '?';
    return u + sep + (v.isTest ? 'venue=test&' : '') + 's=' + encodeURIComponent(storyId) + '&at=' + encodeURIComponent(s.qrId);
  }
  return { spotsOf: spotsOf, problems: problems, ready: ready, norm: norm, linkFor: linkFor };
});
