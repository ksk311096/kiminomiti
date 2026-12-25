/*
 * 字引きと人物相関図 — そのプレイで読んだ枠だけから作る（依頼資料 knowledge/knowledge.js を古いブラウザでも読める書き方に移したもの）
 * 状態は st.knowledgeRun = { version:1, storyId, trail:[ "段落|番号", … ], beforeEnding }（進行の保存データに一緒に入る）。
 *   fresh … 新しい周回を始める / shown … 本文を実際に表示した（音声だけで聞いた）枠を記録
 *   checkpoint … 最後の選択を確定する直前 / rewind … 結末を選び直すとき、その直前まで戻す
 *   migrate … 旧版の保存データ（seen）から、今の経路で確かめられる既読だけを移す
 *   snapshot … 解放済みの語と、人物の組ごとの事実（同じ組・同じ track は最新に置き換え、別の track は併記）
 * 結末名・犯人・未読の人物の素性は、件数・見出し・読み上げ用の名前にも出さない（解放済みのものだけを扱う）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WalkKnowledge = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ACTORS = { hatobaza: ['秋人', '玲央', '律', '翔'], yoimachi: ['冬弥', '宗十郎', '千景', '灯吉'], odaiba: ['文太', '七生', '頼', '弦'] };
  function key(p) { return String(p.paragraph) + '|' + p.beat; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function pairKey(a, b) { return JSON.stringify([a, b].sort()); }
  function fresh(st, id) {
    st.knowledgeRun = { version: 1, storyId: id, trail: [], beforeEnding: null };
    return st.knowledgeRun;
  }
  function run(st, id) {
    var r = st.knowledgeRun;
    if (!r || r.storyId !== id || r.version !== 1 || !Array.isArray(r.trail)) throw new Error('Prepare knowledgeRun for ' + id);
    return r;
  }
  function ready(st, id) { var r = st && st.knowledgeRun; return !!(r && r.storyId === id && r.version === 1 && Array.isArray(r.trail)); }
  function shown(st, id, p, b) {
    if (p == null || typeof b !== 'number' || Math.floor(b) !== b) return false;
    var r = run(st, id), k = key({ paragraph: p, beat: b });
    if (r.trail.indexOf(k) >= 0) return false;
    r.trail.push(k);
    return true;
  }
  function checkpoint(st, id) { var r = run(st, id); r.beforeEnding = r.trail.length; }
  function rewind(st, id) {
    var r = run(st, id);
    if (r.beforeEnding === null) throw new Error('Missing ending checkpoint');
    r.trail.length = r.beforeEnding;
    r.beforeEnding = null;
  }
  // 版2の保存データは、読んだ結末が複数 seen に入っていることがある。確かめられる既読だけを移す：
  // 共通の部分 → 今の周回で選んでいる結末の、いまの位置まで
  function migrate(st, id, book) {
    if (ready(st, id)) return false;
    if (book.id !== id) throw new Error('Wrong story');
    var r = fresh(st, id);
    var endings = book.sections.filter(function (s) { return String(s.chapter || '').indexOf('ending:') === 0; });
    var endingOf = {};
    endings.forEach(function (s) { s.units.forEach(function (k) { endingOf[k] = s; }); });
    var seen = (st.seen || []).map(function (x) { return key({ paragraph: x[0], beat: x[1] }); });
    var first = -1;
    for (var i = 0; i < seen.length; i++) if (has(endingOf, seen[i])) { first = i; break; }
    var prefix = first < 0 ? seen : seen.slice(0, first), out = [];
    prefix.forEach(function (k) { if (has(book.units, k) && out.indexOf(k) < 0) out.push(k); });
    r.trail = out;
    if (first < 0) return true;
    r.beforeEnding = r.trail.length;
    var pos = st.pos || {}, cursor = key({ paragraph: pos.p, beat: pos.b });
    var section = null;
    if (st.finished) { for (var j = 0; j < endings.length; j++) if (endings[j].chapter === 'ending:' + st.lastEnding) section = endings[j]; }
    else section = endingOf[cursor] || null;
    if (!section) return true;     // すでに選択の画面へ戻っている：前の結末は出さない
    var count = st.finished ? section.units.length : section.units.indexOf(cursor) + 1;
    var marked = {}; seen.forEach(function (k) { marked[k] = true; });
    section.units.slice(0, count).forEach(function (k) { if (marked[k] && r.trail.indexOf(k) < 0) r.trail.push(k); });
    return true;
  }
  function snapshot(data, st) {
    var r = run(st, data.storyId), order = {};
    r.trail.forEach(function (k, i) { order[k] = i; });
    var terms = data.glossary.filter(function (g) { return [g.at].concat(g.alternateAt || []).some(function (p) { return has(order, key(p)); }); });
    var pairs = {}, pairOrder = [];
    data.relations.filter(function (e) { return has(order, key(e.at)); })
      .sort(function (a, b) { return order[key(a.at)] - order[key(b.at)]; })
      .forEach(function (e) {
        var pk = pairKey(e.from, e.to);
        if (!pairs[pk]) { pairs[pk] = { from: e.from, to: e.to, tracks: {}, trackOrder: [] }; pairOrder.push(pk); }
        var t = e.track || 'main';
        if (!has(pairs[pk].tracks, t)) pairs[pk].trackOrder.push(t);
        pairs[pk].tracks[t] = e;
      });
    return {
      storyId: data.storyId, actors: (ACTORS[data.storyId] || []).slice(), terms: terms,
      pairs: pairOrder.map(function (pk) { var p = pairs[pk]; return { from: p.from, to: p.to, facts: p.trackOrder.map(function (t) { return p.tracks[t]; }) }; })
    };
  }
  // 同じ字で別の意味になる語（最中 さいちゅう／もなか など）は、確かめた文の中だけで結ぶ
  var AMBIGUOUS = { '最中': 1, '袖': 1, '卓': 1, '控え': 1, '試聴': 1, '完成版': 1, '船入': 1 };
  function segments(text, view, allowAlias) {
    var words = {}, list = [];
    view.terms.forEach(function (g) { if (!has(words, g.term)) { words[g.term] = g; list.push(g.term); } });
    view.terms.forEach(function (g) {
      (g.aliases || []).forEach(function (a) {
        if (!has(words, a) && (!AMBIGUOUS[a] || (allowAlias && allowAlias(a, g, text)))) { words[a] = g; list.push(a); }
      });
    });
    var ordered = list.filter(Boolean).sort(function (a, b) { return b.length - a.length; });
    var i = 0, start = 0, result = [];
    while (i < text.length) {
      var w = null;
      for (var j = 0; j < ordered.length; j++) if (text.substr(i, ordered[j].length) === ordered[j]) { w = ordered[j]; break; }
      if (!w) { i++; continue; }
      if (start < i) result.push({ text: text.slice(start, i), start: start, end: i });
      result.push({ text: w, start: i, end: i + w.length, term: words[w].term });
      start = i = i + w.length;
    }
    if (start < text.length) result.push({ text: text.slice(start), start: start, end: text.length });
    return result;
  }
  return { ACTORS: ACTORS, fresh: fresh, ready: ready, shown: shown, checkpoint: checkpoint, rewind: rewind, migrate: migrate, snapshot: snapshot, segments: segments };
});
