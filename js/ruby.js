/*
 * ふりがな（総ルビ）— 画面に出るすべての漢字に、同梱の読みでルビを付ける
 * 読みの元: js/ruby-{作品}.js（依頼資料 ruby/{作品}.json：推敲後の正確な表示文 → 部品）と js/ruby-ui.js（このサイトで足した文言）。
 *   部品は「かな・記号の文字列」と［親文字, ひらがな読み］の組。親文字をつなぐと元の文に戻る。
 * 使い方
 *   HTB_Ruby.html(text, ctx)   … 表示文をルビ付きの HTML にする（ctx は作品ID。作品ごとの指定読みを優先）
 *   HTB_Ruby.decorate(root)    … 要素の中の文字（テキストノード）と SVG の <text> にルビを付ける
 *   HTB_Ruby.observe(root)     … 以後に差し込まれた文字にも自動で付ける（MutationObserver）
 * 読み上げ・検索・コピーには使わない（ルビの textContent は親文字と読みが二重になるため、平文は別に持つ）。
 * 未登録の文は、登録済みの文・語をつないで読みを作る（同形異音の語は使わない）。それでも読めない漢字は
 * HTB_Ruby.report() に残し、試験で検出して ruby-additions.json に登録する。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HTB_Ruby = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var HAN = /[㐀-䶿一-鿿豈-﫿々〆〇]|[\uD840-\uD87F][\uDC00-\uDFFF]/;
  var HAN1 = /^(?:[㐀-䶿一-鿿豈-﫿々〆〇]|[\uD840-\uD87F][\uDC00-\uDFFF])/;
  var IDS = ['hatobaza', 'yoimachi', 'odaiba'];
  var cats = {};            // 名前 → { map: 表示文 → 部品 }
  var index = null;         // 先頭の一文字 → 照合に使う登録文（長い順）
  var words = null;         // 親文字 → 読み（読みが一つに決まる語だけ）
  var log = { composed: {}, missing: {}, exact: null };   // exact は確認用（trace(true) のときだけ、引いた文と読みを残す）

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function baseOf(parts) { var s = ''; for (var i = 0; i < parts.length; i++) s += typeof parts[i] === 'string' ? parts[i] : parts[i][0]; return s; }
  function decode(line) {
    var parts = [], re = /\{([^|{}]+)\|([^|{}]+)\}/g, last = 0, m;
    while ((m = re.exec(line))) { if (m.index > last) parts.push(line.slice(last, m.index)); parts.push([m[1], m[2]]); last = re.lastIndex; }
    if (last < line.length) parts.push(line.slice(last));
    return parts;
  }
  function load(name, data) {
    var map = Object.create(null);
    if (typeof data === 'string') {
      var lines = data ? data.split('\n') : [];
      for (var i = 0; i < lines.length; i++) { if (!lines[i]) continue; var p = decode(lines[i]); map[baseOf(p)] = p; }
    } else if (data) Object.keys(data).forEach(function (k) { map[k] = data[k]; });
    cats[name] = { map: map };
    index = null; words = null;
  }
  function init(all) {
    all = all || (typeof window !== 'undefined' && window.HTB_RUBY_DATA) || {};
    Object.keys(all).forEach(function (k) { load(k, all[k]); });
  }
  // 引く順：このサイトの登録（ruby-ui：足した文言と読みの訂正）→ その作品 → ほかの作品
  function order(ctx) {
    var o = [];
    if (cats.ui) o.push('ui');
    if (ctx && cats[ctx] && o.indexOf(ctx) < 0) o.push(ctx);
    IDS.forEach(function (id) { if (cats[id] && o.indexOf(id) < 0) o.push(id); });
    Object.keys(cats).forEach(function (k) { if (o.indexOf(k) < 0) o.push(k); });
    return o;
  }
  function exact(text, ctx) {
    var o = order(ctx);
    for (var i = 0; i < o.length; i++) if (has(cats[o[i]].map, text)) return cats[o[i]].map[text];
    return null;
  }
  // 照合用の索引（作品ごと）。漢字を含む二文字以上の登録文だけを、先頭の文字で引く
  function buildIndex() {
    index = {}; words = {};
    var amb = {};
    Object.keys(cats).forEach(function (name) {
      var idx = index[name] = {};
      Object.keys(cats[name].map).forEach(function (k) {
        if (k.length >= 2 && HAN.test(k)) { var c = k.charAt(0); (idx[c] || (idx[c] = [])).push(k); }
        cats[name].map[k].forEach(function (p) {
          if (typeof p === 'string') return;
          if (!has(words, p[0])) words[p[0]] = p[1];
          else if (words[p[0]] !== p[1]) amb[p[0]] = true;
        });
      });
      Object.keys(idx).forEach(function (c) { idx[c].sort(function (a, b) { return b.length - a.length; }); });
    });
    Object.keys(amb).forEach(function (w) { delete words[w]; });
  }
  // 未登録の文：登録済みの文（作品の指定読みを優先）と、読みが一つに決まる語をつないで読む
  function compose(text, ctx) {
    if (!index) buildIndex();
    var o = order(ctx), parts = [], i = 0, ok = true;
    while (i < text.length) {
      var c = text.charAt(i), hit = null, hitCat = null;
      for (var n = 0; n < o.length && !hit; n++) {
        var list = index[o[n]][c];
        if (!list) continue;
        for (var j = 0; j < list.length; j++) if (text.substr(i, list[j].length) === list[j]) { hit = list[j]; hitCat = o[n]; break; }
      }
      if (hit) { parts = parts.concat(cats[hitCat].map[hit]); i += hit.length; continue; }
      if (HAN1.test(text.slice(i))) {
        var w = null;
        for (var len = Math.min(8, text.length - i); len >= 1; len--) { var s = text.substr(i, len); if (has(words, s)) { w = s; break; } }
        if (w) { parts.push([w, words[w]]); i += w.length; continue; }
        var ch = /[\uD840-\uD87F]/.test(c) ? text.substr(i, 2) : c;
        parts.push(ch); i += ch.length; ok = false; continue;
      }
      parts.push(c); i++;
    }
    // 隣り合う文字列をまとめる
    var out = [];
    parts.forEach(function (p) { if (typeof p === 'string' && typeof out[out.length - 1] === 'string') out[out.length - 1] += p; else out.push(p); });
    return { parts: out, ok: ok };
  }
  function partsOf(text, ctx) {
    text = String(text);
    if (!HAN.test(text)) return [text];
    var p = exact(text, ctx);
    if (p) { if (log.exact && !has(log.exact, text)) log.exact[text] = ctx || ''; return p; }
    var r = compose(text, ctx);
    if (r.ok) log.composed[text] = ctx || '';
    else log.missing[text] = ctx || '';
    return r.parts;
  }
  function rubyHtml(base, reading) {
    // 読みは目で見るためのもの。画面読み上げ（VoiceOver・TalkBack）が親文字と読みを二度読まないよう、読みと括弧は読み上げから外す
    return '<ruby><rb>' + esc(base) + '</rb><rp aria-hidden="true">（</rp><rt aria-hidden="true">' + esc(reading) + '</rt><rp aria-hidden="true">）</rp></ruby>';
  }
  function html(text, ctx) {
    return partsOf(text, ctx).map(function (p) { return typeof p === 'string' ? esc(p) : rubyHtml(p[0], p[1]); }).join('');
  }
  // 部分（start〜end）だけをルビ付きにする。ルビの単語の途中では切らない（字引きの語のボタン用）
  function rangeHtml(parts, from, to) {
    var pos = 0, h = '';
    parts.forEach(function (p) {
      var s = pos, e = pos + (typeof p === 'string' ? p.length : p[0].length);
      pos = e;
      if (e <= from || s >= to) return;
      if (typeof p === 'string') h += esc(p.slice(Math.max(0, from - s), Math.min(to, e) - s));
      else h += rubyHtml(p[0], p[1]);
    });
    return h;
  }
  // 字引きの語（segments: WalkKnowledge.segments の結果）をボタンにしたルビ付き HTML
  function linkedHtml(text, ctx, segments, makeButton) {
    var parts = partsOf(text, ctx), pos = 0, spans = parts.map(function (p) { var s = pos; pos += typeof p === 'string' ? p.length : p[0].length; return { p: p, s: s, e: pos }; });
    function inside(i) { return spans.some(function (x) { return typeof x.p !== 'string' && x.s < i && i < x.e; }); }
    var h = '', cur = 0;
    (segments || []).forEach(function (sg) {
      if (!sg.term || inside(sg.start) || inside(sg.end) || sg.start < cur) return;
      h += rangeHtml(parts, cur, sg.start) + makeButton(sg, rangeHtml(parts, sg.start, sg.end));
      cur = sg.end;
    });
    return h + rangeHtml(parts, cur, text.length);
  }

  // 文の区切り（cuts：文字位置の昇順）ごとに分けたルビ付き HTML の並び。読みは文全体で引いたものを切り分けるので、区切っても読みは変わらない。
  // 区切りをまたぐ字引きの語はボタンにしない
  function linkedPieces(text, ctx, segments, makeButton, cuts) {
    var parts = partsOf(text, ctx), pos = 0, spans = parts.map(function (p) { var s = pos; pos += typeof p === 'string' ? p.length : p[0].length; return { p: p, s: s, e: pos }; });
    function inside(i) { return spans.some(function (x) { return typeof x.p !== 'string' && x.s < i && i < x.e; }); }
    var bounds = [0].concat((cuts || []).filter(function (c) { return c > 0 && c < text.length && !inside(c); })).concat([text.length]);
    var out = [];
    for (var k = 0; k + 1 < bounds.length; k++) {
      var a = bounds[k], b = bounds[k + 1], h = '', cur = a;
      if (b <= a) continue;
      (segments || []).forEach(function (sg) {
        if (!sg.term || sg.start < cur || sg.start < a || sg.end > b || inside(sg.start) || inside(sg.end)) return;
        h += rangeHtml(parts, cur, sg.start) + makeButton(sg, rangeHtml(parts, sg.start, sg.end));
        cur = sg.end;
      });
      out.push({ from: a, to: b, html: h + rangeHtml(parts, cur, b) });
    }
    return out;
  }

  // ---------------- DOM ----------------
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, OPTION: 1, TITLE: 1, RT: 1, RP: 1, RB: 1, RUBY: 1, NOSCRIPT: 1, CODE: 1, INPUT: 1, SELECT: 1 };
  function ctxOf(el) {
    var c = el && el.closest ? el.closest('[data-ruby-ctx]') : null;
    if (c) return c.getAttribute('data-ruby-ctx');
    var d = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-story') : null;
    return d || null;
  }
  function skipEl(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP[e.nodeName.toUpperCase()]) return true;
      if (e.hasAttribute('data-no-ruby')) return true;
      if (e.classList && e.classList.contains('sr-only')) return true;
      if (e.namespaceURI === 'http://www.w3.org/2000/svg') return true;
      if (e.isContentEditable) return true;
    }
    return false;
  }
  function fragment(doc, parts) {
    var f = doc.createDocumentFragment();
    parts.forEach(function (p) {
      if (typeof p === 'string') { f.appendChild(doc.createTextNode(p)); return; }
      var r = doc.createElement('ruby'), b = doc.createElement('rb'), rt = doc.createElement('rt');
      var rp1 = doc.createElement('rp'), rp2 = doc.createElement('rp');
      b.textContent = p[0]; rt.textContent = p[1]; rp1.textContent = '（'; rp2.textContent = '）';
      rt.setAttribute('aria-hidden', 'true'); rp1.setAttribute('aria-hidden', 'true'); rp2.setAttribute('aria-hidden', 'true');
      r.appendChild(b); r.appendChild(rp1); r.appendChild(rt); r.appendChild(rp2);
      f.appendChild(r);
    });
    return f;
  }
  function flexParent(el) {
    try { var d = el.ownerDocument.defaultView.getComputedStyle(el).display; return /flex|grid/.test(d); } catch (e) { return false; }
  }
  function textNode(node) {
    var v = node.nodeValue;
    if (!v || !HAN.test(v) || !node.parentNode || skipEl(node.parentNode)) return;
    var m = v.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var doc = node.ownerDocument, parts = partsOf(m[2], ctxOf(node.parentNode));
    var f = doc.createDocumentFragment(), holder = f;
    // 親が flex・grid のときは、一つの文が一つの並びの要素のままになるよう span で包む（ルビごとに間が空いたり、はみ出したりしないように）
    if (parts.length > 1 && flexParent(node.parentNode)) { holder = doc.createElement('span'); holder.className = 'rb-run'; f.appendChild(holder); }
    if (m[1]) holder.appendChild(doc.createTextNode(m[1]));
    holder.appendChild(fragment(doc, parts));
    if (m[3]) holder.appendChild(doc.createTextNode(m[3]));
    node.parentNode.replaceChild(f, node);
  }
  // SVG の <text>：同じ文字の上に小さな読みの <text> を重ねる（位置は文字の幅から決め、測れるときは実測）
  function wide(ch) { return /[⺀-￯]|[\uD800-\uDFFF]/.test(ch); }
  function svgText(t) {
    if (t.getAttribute('data-ruby') === 'done' || t.querySelector('tspan')) return;
    var s = t.textContent;
    if (!s || !HAN.test(s)) return;
    var fs = parseFloat(t.getAttribute('font-size')) || 10;
    if (!(fs > 0) || t.getAttribute('fill') === 'none') return;
    var parts = partsOf(s, ctxOf(t));
    var anchor = t.getAttribute('text-anchor') || 'start';
    var x = parseFloat(t.getAttribute('x')) || 0, y = parseFloat(t.getAttribute('y')) || 0;
    var side = t.getAttribute('data-ruby-side');
    function w(str) { var n = 0; for (var i = 0; i < str.length; i++) { var ch = str.charAt(i); if (/[\uDC00-\uDFFF]/.test(ch)) continue; n += wide(ch) ? 1 : 0.56; } return n * fs; }
    var total = w(s), start = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x;
    var measured = false;
    try { measured = t.getComputedTextLength() > 0 && typeof t.getStartPositionOfChar === 'function'; } catch (e) { measured = false; }
    var NS = 'http://www.w3.org/2000/svg', g = t.ownerDocument.createElementNS(NS, 'g');
    g.setAttribute('class', 'svg-rt'); g.setAttribute('aria-hidden', 'true');
    var ci = 0, fill = t.getAttribute('fill') || '#222';
    parts.forEach(function (p) {
      var len = typeof p === 'string' ? p.length : p[0].length;
      if (typeof p !== 'string') {
        var sx, ex;
        if (measured) {
          try { sx = t.getStartPositionOfChar(ci).x; ex = t.getEndPositionOfChar(ci + len - 1).x; } catch (e) { sx = null; }
        }
        if (sx == null || !(ex > sx)) { sx = start + w(s.slice(0, ci)); ex = sx + w(p[0]); }
        var r = t.ownerDocument.createElementNS(NS, 'text');
        var rs = Math.max(fs * 0.5, 5.5);
        if (side === 'right') { r.setAttribute('x', String(Math.round((ex + fs * 0.15) * 10) / 10)); r.setAttribute('y', String(Math.round((y - fs * 0.38) * 10) / 10)); }
        else { r.setAttribute('x', String(Math.round(((sx + ex) / 2) * 10) / 10)); r.setAttribute('y', String(Math.round((y - fs * 0.95) * 10) / 10)); r.setAttribute('text-anchor', 'middle'); }
        r.setAttribute('font-size', String(Math.round(rs * 10) / 10));
        r.setAttribute('fill', fill);
        r.textContent = p[1];
        g.appendChild(r);
      }
      ci += len;
    });
    t.setAttribute('data-ruby', 'done');
    if (t.nextSibling) t.parentNode.insertBefore(g, t.nextSibling); else t.parentNode.appendChild(g);
  }
  function decorate(rootEl) {
    if (!rootEl) return;
    if (rootEl.nodeType === 3) { textNode(rootEl); return; }
    if (rootEl.nodeType !== 1 && rootEl.nodeType !== 11) return;
    if (rootEl.nodeType === 1 && rootEl.namespaceURI === 'http://www.w3.org/2000/svg') {
      if (rootEl.nodeName === 'text') svgText(rootEl);
      else Array.prototype.slice.call(rootEl.querySelectorAll('text')).forEach(svgText);
      return;
    }
    if (rootEl.nodeType === 1 && skipEl(rootEl)) return;
    var doc = rootEl.ownerDocument || rootEl, list = [];
    var walker = doc.createTreeWalker(rootEl, 4, null, false);
    for (var n = walker.nextNode(); n; n = walker.nextNode()) if (HAN.test(n.nodeValue)) list.push(n);
    list.forEach(textNode);
    Array.prototype.slice.call(rootEl.querySelectorAll ? rootEl.querySelectorAll('svg text') : []).forEach(svgText);
  }
  var observer = null, observed = null;
  function observe(rootEl) {
    if (typeof MutationObserver === 'undefined') return;
    observed = rootEl;
    decorate(rootEl);
    observer = new MutationObserver(function (records) {
      observer.disconnect();
      try {
        records.forEach(function (r) {
          if (r.type === 'characterData') { decorate(r.target); return; }
          Array.prototype.forEach.call(r.addedNodes, function (n) { if (n.parentNode) decorate(n); });
        });
      } finally { observer.observe(observed, { childList: true, subtree: true, characterData: true }); }
    });
    observer.observe(rootEl, { childList: true, subtree: true, characterData: true });
  }
  // 変更をすぐ反映させたいとき（試験など）
  function flush() { if (!observer) return; var rs = observer.takeRecords(); if (rs.length) { observer.disconnect(); rs.forEach(function (r) { if (r.type === 'characterData') decorate(r.target); else Array.prototype.forEach.call(r.addedNodes, function (n) { if (n.parentNode) decorate(n); }); }); observer.observe(observed, { childList: true, subtree: true, characterData: true }); } }
  // ルビを除いた平文（DOM から取るときに使う。親文字だけを残す）
  function plainOf(el) {
    var c = el.cloneNode(true);
    Array.prototype.slice.call(c.querySelectorAll('rt, rp, .svg-rt')).forEach(function (x) { x.parentNode.removeChild(x); });
    return c.textContent;
  }
  function report() { return { composed: Object.keys(log.composed), missing: Object.keys(log.missing), exact: log.exact ? Object.keys(log.exact).map(function (k) { return [k, log.exact[k]]; }) : null }; }
  function trace(on) { log.exact = on ? (log.exact || {}) : null; }
  function hasKanji(s) { return HAN.test(String(s)); }

  if (typeof window !== 'undefined' && window.HTB_RUBY_DATA) init(window.HTB_RUBY_DATA);
  if (typeof window !== 'undefined' && window.HTB_RUBY_TRACE) trace(true);
  return { init: init, load: load, partsOf: partsOf, exact: exact, html: html, linkedHtml: linkedHtml, linkedPieces: linkedPieces, decorate: decorate, observe: observe, flush: flush,
    plainOf: plainOf, report: report, trace: trace, hasKanji: hasKanji, esc: esc };
});
