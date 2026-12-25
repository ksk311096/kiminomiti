/*
 * 読書画面 — 一つの本文欄に一つの表示単位（台詞一つ・地の文一つ・資料・見出し）
 * ・背景、場にいる人物（同じ人は同じ位置）、話している人の輪郭と目印、名前札を表示単位ごとに切り替える。
 * ・誰が話しているかは表示単位の label（content/beats）だけで決める。演出の注釈は js/reader-cues.js。
 * ・進行（既読・保存・分岐・音声）には触れない。送るのは app.js（本文・背景のタップ、「次へ」、キーボード）。
 * ・画面ドラッグ・本文のスクロール・長押しの選択・続けて起きたクリックでは送らない。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HTB_Reader = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function create(storyId, E, P, art, cues) {
    var C = cues || {};
    var names = C.names || {}, byName = {};
    Object.keys(names).forEach(function (id) { byName[names[id]] = id; });
    var spk = C.speakers || {};
    var GRAPH = E.kind === 'graph';
    var breaks = {}; (C.breaks || []).forEach(function (k) { breaks[String(k)] = true; });
    var scenery = {}; (C.scenery || []).forEach(function (k) { scenery[String(k)] = true; });
    var bgStarts = Object.keys(C.bg || {}).map(Number).sort(function (a, b) { return a - b; });
    function sceneOfPara(k) { return k.charAt(0) === '#' ? k.slice(1) : k.split('.')[0]; }
    function bgAt(para) {
      if (GRAPH) return (C.sceneBg || {})[sceneOfPara(para)] || null;
      var i = +para, b = null;
      for (var k = 0; k < bgStarts.length && bgStarts[k] <= i; k++) b = C.bg[bgStarts[k]];
      return b;
    }
    function personOf(label) {
      var m = spk[label];
      if (m) return m;
      var base = String(label || '').split('（')[0];
      return byName[base] ? { id: byName[base] } : null;
    }
    // 回想・幼いころ・八年前・いつもの返事：その場で今、口にした台詞ではない。名前札と演出で区別し、今の姿を話し手として強調しない
    var MEMORY = /（(?:回想|幼い頃|小学生の頃|八年前|いつもの返事)）$/;
    // 表示単位 → 話している人（または媒体）と、話さずに場にいる人
    function figureOf(u) {
      if (u.kind === 'title') return { title: true };
      if (u.kind === 'narration') return {};
      var label = u.label || '', m = personOf(label);
      if (u.kind === 'speech' && MEMORY.test(label)) {
        // 「いつもの返事」は、場にいる本人が今日は言わなかった言葉：その人は場に置くが、話している印は付けない
        if (/（いつもの返事）$/.test(label) && m && m.id) return { present: [m.id], silent: true, memory: true };
        return { memory: true };
      }
      if (u.kind === 'speech') {
        if (m && m.media) return { voice: '@' + m.media, media: m.media };
        if (m && m.id) return { voice: m.id, prop: m.prop || null };
        return { unknown: true };          // 話者不明：中立の名前札。誰も強調しない
      }
      if (u.kind === 'recording') return { voice: '@rec', media: 'rec' };
      if (u.kind === 'text') {
        // 唇だけの動き・言いそうになっただけの言葉：その人は場にいるが、声にはしない（話している印を付けない）
        var who = label.match(/^(.+?)(の唇の動き|が言いかけた言葉)$/);
        if (who && byName[who[1]]) return { present: [byName[who[1]]], silent: true };
        var media = (C.texts && C.texts[u.para] && C.texts[u.para].media) || (label === '画面' ? 'screen' : 'letter');
        return { voice: '@' + media, media: media };
      }
      return {};
    }
    function voicesOf(u) { var f = figureOf(u); return f.voice && f.voice.charAt(0) !== '@' ? [f.voice] : []; }
    function plateOf(u) {
      var f = figureOf(u);
      if (u.kind === 'title') return { name: '', cls: 'is-title' };
      if (u.kind === 'narration') return { name: '地の文', cls: 'is-narr' };
      if (u.kind === 'speech') return { name: u.label, cls: f.memory ? 'is-memory' : f.unknown ? 'is-unknown' : f.media ? 'is-media' : 'is-speaker' };
      return { name: u.label, cls: 'is-media' };
    }

    // ---- 立ち位置：同じ人は同じ位置。二人までを左右に、一人だけの場面は中央 ----
    var stage = {};
    function fresh() { return { L: null, R: null, C: null, last: {}, n: 0 }; }
    function cloneSt(st) { var o = {}; for (var k in st.last) o[k] = st.last[k]; return { L: st.L, R: st.R, C: st.C, last: o, n: st.n }; }
    function on(st, id) { return st.L === id || st.R === id || st.C === id; }
    function place(st, id, u, ahead, keep) {
      if (on(st, id)) return;
      var present = [st.L, st.R, st.C].filter(Boolean);
      if (!present.length) {
        var others = ahead.some(function (a) { return voicesOf(a).some(function (v) { return v !== id; }); });
        if (others) st.L = id; else st.C = id;
        return;
      }
      if (st.C) { st.L = st.C; st.C = null; st.R = id; return; }
      if (!st.L) { st.L = id; return; }
      if (!st.R) { st.R = id; return; }
      // 二人とも場にいる：先に口を開く人を残す
      var cand = ['L', 'R'].filter(function (s) { return keep.indexOf(st[s]) < 0; });
      if (cand.length === 1) { st[cand[0]] = id; return; }
      function nextTalk(s) { var who = st[s]; for (var k = 0; k < ahead.length; k++) if (voicesOf(ahead[k]).indexOf(who) >= 0) return k; return Infinity; }
      var nL = nextTalk('L'), nR = nextTalk('R'), rep;
      if (nL === nR) rep = (st.last[st.L] || 0) <= (st.last[st.R] || 0) ? 'L' : 'R';
      else rep = nL > nR ? 'L' : 'R';
      st[rep] = id;
    }
    function step(st, u, ahead, firstOfPara) {
      if (firstOfPara) {
        ((C.exits || {})[u.para] || []).forEach(function (id) { if (st.L === id) st.L = null; if (st.R === id) st.R = null; if (st.C === id) st.C = null; });
        ((C.enters || {})[u.para] || []).forEach(function (id) { place(st, id, u, ahead, []); });
      }
      var f = figureOf(u), voices = voicesOf(u);
      (f.present || []).forEach(function (id) { place(st, id, u, ahead, []); });
      voices.forEach(function (id) { place(st, id, u, ahead, (f.present || []).slice()); });
      // 掛け合い：すぐ後に返事をする人がまだ場にいなければ、空いている側に聞き手として先に置く
      if (voices.length) {
        var nx = null;
        for (var k = 0; k < ahead.length && k < 3; k++) { var vs = voicesOf(ahead[k]).filter(function (v) { return voices.indexOf(v) < 0; }); if (vs.length) { nx = vs[0]; break; } }
        if (nx && !on(st, nx)) {
          if (st.C) { st.L = st.C; st.C = null; st.R = nx; }
          else if (!st.L || !st.R) { if (!st.L) st.L = nx; else st.R = nx; }
        }
      }
      st.n++; voices.forEach(function (id) { st.last[id] = st.n; });
      var narrScene = u.kind === 'narration' && scenery[u.para];
      stage[u.para + '|' + u.beat] = {
        L: st.L, R: st.R, C: st.C, bg: bgAt(u.para),
        speaker: f.silent || f.unknown ? null : (f.voice || null),
        media: f.media || f.prop || null,
        scenery: !!narrScene || u.kind === 'title'
      };
    }
    function isBreakUnit(u, first) { return u.kind === 'title' || (first && !!breaks[u.para]); }
    function runUnits(units, st) {
      for (var k = 0; k < units.length; k++) {
        var u = units[k], first = k === 0 || units[k - 1].para !== u.para;
        if (isBreakUnit(u, first)) st = fresh();
        var ahead = [];
        for (var m = k + 1; m < units.length; m++) {
          var a = units[m], af = units[m - 1].para !== a.para;
          if (isBreakUnit(a, af)) break;
          ahead.push(a);
        }
        step(st, u, ahead, first);
      }
      return st;
    }
    function same(a, b) { return a.L === b.L && a.R === b.R && a.C === b.C; }
    if (!GRAPH) {
      // 台本の順にたどる。分岐はそれぞれの道で計算し、合流後は同じ並びのときだけ引き継ぐ
      var runItems = function (ids, st) {
        var seqUnits = [];
        var flush = function () { if (seqUnits.length) { st = runUnits(seqUnits, st); seqUnits = []; } };
        ids.forEach(function (id) {
          var n = E.nodes[id];
          if (n.type === 'read') E.nodeUnits(n).forEach(function (u) { seqUnits.push(u); });
          else if (n.type === 'branch') {
            flush();
            var ends = Object.keys(n.cases).map(function (v) {
              var list = [], cur = n.cases[v];
              while (cur && E.nodes[cur] && E.nodes[cur].branchCase === v) { list.push(cur); cur = E.nodes[cur].next; }
              return runItems(list, cloneSt(st));
            });
            st = ends.every(function (x) { return same(x, ends[0]); }) ? ends[0] : fresh();
          }
        });
        flush();
        return st;
      };
      runItems(E.story.script.map(function (_, s) { return 's' + s; }), fresh());
    } else {
      Object.keys(E.nodes).forEach(function (id) { var n = E.nodes[id]; if (n.type === 'read') runUnits(E.nodeUnits(n), fresh()); });
    }
    E.extras.forEach(function (x) { runUnits(E.extraUnits(x.id), fresh()); });

    // ---- 絵 ----
    var bgCache = {};
    function bgSvg(key) {
      if (!key) return '';
      if (bgCache[key] != null) return bgCache[key];
      var alias = ((art.sceneAlias || {})[storyId] || {})[key] || key;
      var body = art.scenes[alias] || (P && P.landmarks && P.landmarks[key] ? art.backdropFromLandmark(P.landmarks[key].svg) : '');
      bgCache[key] = body ? '<svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" focusable="false">' + body + '</svg>' : '';
      return bgCache[key];
    }
    function figSvg(id) {
      var inner = id.charAt(0) === '@' ? art.media[id.slice(1)] : art.figures[id];
      return inner ? '<svg viewBox="0 0 240 300" preserveAspectRatio="xMidYMax meet" focusable="false">' + inner + '</svg>' : '';
    }
    function stageOf(u) {
      return stage[u.para + '|' + u.beat] || { L: null, R: null, C: null, bg: bgAt(u.para), speaker: null, media: null, scenery: u.kind === 'title' };
    }
    return { id: storyId, figureOf: figureOf, plateOf: plateOf, stageOf: stageOf, stage: stage, bgSvg: bgSvg, figSvg: figSvg, names: names };
  }

  // ================= 画面への取り付け（ブラウザだけ） =================
  function frameHtml() {
    return '<div class="vn-frame" data-frame>' +
      '<div class="vn-stage" aria-hidden="true"><div class="vn-bg"></div><div class="vn-cast"></div></div>' +
      '<div class="vn-window">' +
      '<p class="vn-plate" aria-hidden="true"><span class="vn-plate-name"></span></p>' +
      '<div class="vn-text" aria-live="polite" aria-atomic="true"></div>' +
      '<p class="vn-more" aria-hidden="true" hidden>続きがあります　▼</p>' +
      '</div></div>';
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // host の中の枠を動かす。opts.onAdvance … 本文・背景を一回タップしたとき
  function mount(host, R, opts) {
    opts = opts || {};
    var frame = host.querySelector('[data-frame]');
    var bgEl = frame.querySelector('.vn-bg'), castEl = frame.querySelector('.vn-cast'), stageEl = frame.querySelector('.vn-stage');
    var plate = frame.querySelector('.vn-plate'), plateName = frame.querySelector('.vn-plate-name');
    var textEl = frame.querySelector('.vn-text'), moreEl = frame.querySelector('.vn-more');
    var bgKey, alive = true, down = null, ro = null, curKey = null;

    function figEl(id) {
      var el = castEl.querySelector('[data-fig="' + id + '"]');
      if (!el) {
        el = document.createElement('div');
        el.className = 'vn-fig' + (id.charAt(0) === '@' ? ' vn-media' : '');
        el.dataset.fig = id;
        el.innerHTML = R.figSvg(id) + '<span class="vn-mark"></span>';
        castEl.appendChild(el);
      }
      return el;
    }
    function drawStage(st) {
      if (st.bg !== bgKey) { bgKey = st.bg; bgEl.innerHTML = R.bgSvg(st.bg); }
      var want = {};
      if (!st.scenery) {
        ['L', 'R', 'C'].forEach(function (slot) { if (st[slot]) want[st[slot]] = 'is-' + slot; });
        if (st.media) want['@' + st.media] = 'is-M';
      }
      Array.prototype.slice.call(castEl.children).forEach(function (el) {
        if (!want[el.dataset.fig]) { el.classList.add('is-gone'); el.classList.remove('is-L', 'is-R', 'is-C', 'is-M', 'is-speaking', 'is-listening', 'is-neutral'); }
      });
      Object.keys(want).forEach(function (id) {
        var el = figEl(id), role = st.speaker ? (st.speaker === id ? 'is-speaking' : 'is-listening') : 'is-neutral';
        el.classList.remove('is-gone', 'is-L', 'is-R', 'is-C', 'is-M', 'is-speaking', 'is-listening', 'is-neutral');
        el.classList.add(want[id], role);
      });
      stageEl.dataset.speaker = st.speaker ? '1' : '0';
    }
    // ---- 面送り：絵と本文欄の大きさは変えない。欄に入りきらない枠は、文の終わりで区切って何面かに分け、タップで次の面へ ----
    // 面は、文（.vn-p[data-end="s"]）の切れ目で作る。一文だけで入りきらないときに限り、読点（data-end="c"）で分ける。
    // それでも入らない一片（文字をとても大きくしたときなど）は、その面だけ欄の中を縦に読める
    var pages = [[0, 0]], page = 0, pieceEls = [], before = [], after = [];
    function flowMode() { return typeof getComputedStyle === 'function' && getComputedStyle(textEl).overflowY === 'visible'; }
    function fits() { return textEl.scrollHeight <= textEl.clientHeight + 2; }
    function showRange(a, b, first, last) {
      pieceEls.forEach(function (el, i) { el.hidden = i < a || i > b; });
      before.forEach(function (el) { el.hidden = !first; });
      after.forEach(function (el) { el.hidden = !last; });
    }
    function paginate(keepPiece) {
      if (!alive) return;
      var line = textEl.querySelector('.vn-line');
      pieceEls = line ? Array.prototype.slice.call(line.querySelectorAll(':scope > .vn-p')) : [];
      before = []; after = [];
      var seen = false;
      Array.prototype.forEach.call(textEl.children, function (el) { if (el === line) seen = true; else (seen ? after : before).push(el); });
      var n = pieceEls.length;
      pages = [[0, Math.max(0, n - 1)]];
      if (n && !flowMode()) {
        showRange(0, n - 1, true, true);
        if (!fits()) {
          pages = [];
          var i = 0;
          while (i < n) {
            var best = -1, bestS = -1;
            for (var j = i; j < n; j++) {
              showRange(i, j, i === 0, j === n - 1);
              if (!fits()) break;
              best = j;
              if (pieceEls[j].getAttribute('data-end') === 's') bestS = j;
            }
            var end = bestS >= 0 ? bestS : best >= 0 ? best : i;
            pages.push([i, end]);
            i = end + 1;
          }
        }
        // 一片だけでも入りきらない面（読点のない長い文・とても大きな文字）：行の切れ目で何面かに分け、欄の中を行単位で送る
        var out = [];
        pages.forEach(function (pg) {
          showRange(pg[0], pg[1], pg[0] === 0, pg[1] === n - 1);
          if (fits()) { out.push(pg); return; }
          var cs = getComputedStyle(textEl), lh = parseFloat(cs.lineHeight) || 30;
          var pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
          var step = Math.max(1, Math.floor((textEl.clientHeight - pt - pb) / lh)) * lh;
          var subs = Math.max(1, Math.ceil((textEl.scrollHeight - pt - pb - 2) / step));
          for (var k = 0; k < subs; k++) out.push([pg[0], pg[1], k * step, subs, step]);
        });
        pages = out;
      }
      page = 0;
      var kp = keepPiece && typeof keepPiece === 'object' ? keepPiece : { piece: keepPiece };
      if (kp.page != null && kp.pages === pages.length && kp.page < pages.length) page = kp.page;   // 同じ割り付けなら同じ面
      else if (kp.piece != null) for (var k = 0; k < pages.length; k++) if (kp.piece >= pages[k][0] && kp.piece <= pages[k][1]) { page = k; break; }
      render();
    }
    function render() {
      var n = pieceEls.length;
      var pg = pages[page];
      if (n) showRange(pg[0], pg[1], pg[0] === 0, pg[1] === n - 1);
      textEl.scrollTop = pg && pg[2] ? pg[2] : 0;
      // 行で分けた面：次の面の行が欄の下の余白にのぞかないよう、面の行の下で切る
      if (pg && pg[3]) { var cs = getComputedStyle(textEl), lh = parseFloat(cs.lineHeight) || 30, ptop = parseFloat(cs.paddingTop) || 0;
        var lines = Math.max(1, Math.round(pg[4] / lh)); textEl.style.clipPath = 'inset(0 0 ' + Math.max(0, textEl.clientHeight - ptop - lines * lh) + 'px 0)'; }
      else textEl.style.clipPath = '';
      var over = !flowMode() && !fits() && !(pg && pg[3]);   // 行で分けた面は送りで読むので、欄の中のスクロールはしない
      frame.classList.toggle('is-overflow', over);
      frame.dataset.page = String(page + 1); frame.dataset.pages = String(pages.length);
      if (over) { textEl.setAttribute('tabindex', '0'); textEl.setAttribute('role', 'region'); textEl.setAttribute('aria-label', '本文（欄の中を縦に読めます）'); }
      else { textEl.removeAttribute('tabindex'); textEl.removeAttribute('role'); textEl.removeAttribute('aria-label'); }
      checkMore();
    }
    // 「続きがあります」：この枠にまだ次の面があるとき（とても低い画面では、欄の終わりが「次へ」の帯より下にあるとき）
    function checkMore() {
      if (!alive) return;
      if (flowMode()) {
        var bar = document.getElementById('playbar'), limit = bar && !bar.hidden ? bar.getBoundingClientRect().top : window.innerHeight;
        moreEl.hidden = !(textEl.getBoundingClientRect().bottom > limit + 2);
        return;
      }
      var scrollLeft = frame.classList.contains('is-overflow') && textEl.scrollTop + textEl.clientHeight < textEl.scrollHeight - 2;
      moreEl.hidden = !(page < pages.length - 1 || scrollLeft);
    }
    var lastW = 0, lastH = 0;
    function onResize() {
      if (!alive) return;
      var w = textEl.clientWidth, h = textEl.clientHeight;
      if (w === lastW && h === lastH) { checkMore(); return; }
      lastW = w; lastH = h;
      paginate(pages[page] ? pages[page][0] : 0);   // 大きさが変わった：同じ文から割り付け直す
      if (opts.onPage) opts.onPage(curKey, { piece: pages[page] ? pages[page][0] : 0, page: page, pages: pages.length });
    }
    function nextPage() {
      if (page >= pages.length - 1) return false;
      page++; render();
      if (opts.onPage) opts.onPage(curKey, { piece: pages[page][0], page: page, pages: pages.length });
      return true;
    }
    // 文字数の割合（0〜1）までの面を出す（自動送り用。先へだけ進め、戻さない）
    function pageForFraction(f) {
      if (pages.length < 2) return false;
      var total = 0, lens = pieceEls.map(function (el) { var v = +el.getAttribute('data-len') || 1; total += v; return v; });
      var target = 0, acc = 0;
      for (var k = 0; k < pages.length; k++) {
        if (acc / total <= f + 1e-6) target = k;
        var w = 0;
        for (var i = pages[k][0]; i <= pages[k][1]; i++) w += lens[i];
        acc += w / (pages[k][3] || 1);
      }
      if (target <= page) return false;
      page = target; render();
      if (opts.onPage) opts.onPage(curKey, { piece: pages[page][0], page: page, pages: pages.length });
      return true;
    }
    function gotoPiece(p) {
      for (var k = 0; k < pages.length; k++) if (p >= pages[k][0] && p <= pages[k][1]) { if (k !== page) { page = k; render(); } return; }
    }
    // u … 表示単位、view … { html, keepPiece }
    function show(u, view) {
      view = view || {};
      var st = R.stageOf(u), pl = R.plateOf(u);
      drawStage(st);
      plate.className = 'vn-plate ' + pl.cls;
      plateName.textContent = pl.name;
      frame.dataset.kind = u.kind;
      var key = u.para + '|' + u.beat;
      var same = key === curKey;
      var keep = same && pages[page] ? { piece: pages[page][0], page: page, pages: pages.length } : null;
      if (view.keepPiece != null) keep = view.keepPiece;
      curKey = key;
      textEl.innerHTML = view.html;
      lastW = textEl.clientWidth; lastH = textEl.clientHeight;
      paginate(keep);
      if (opts.onShow) opts.onShow(u);
    }

    // ---- タップ（本文・背景）。ドラッグ・スクロール・長押し・選択では送らない ----
    var NO = 'button, a, input, select, textarea, summary, label, [data-no-advance]';
    function onDown(e) {
      if (e.button !== undefined && e.button > 0) { down = null; return; }
      down = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false, st: textEl.scrollTop };
    }
    function onMove(e) { if (down && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 10) down.moved = true; }
    function onCancel() { if (down) down.moved = true; }
    function onClick(e) {
      if (e.target.closest(NO)) return;
      var d = down; down = null;
      if (d && (d.moved || Date.now() - d.t > 650 || Math.abs(textEl.scrollTop - d.st) > 2)) return;
      var sel = typeof window.getSelection === 'function' ? String(window.getSelection() || '') : '';
      if (sel.replace(/\s/g, '')) return;
      if (opts.onAdvance) opts.onAdvance(e);
    }
    frame.addEventListener('pointerdown', onDown);
    frame.addEventListener('pointermove', onMove);
    frame.addEventListener('pointercancel', onCancel);
    frame.addEventListener('click', onClick);
    textEl.addEventListener('scroll', checkMore, { passive: true });
    window.addEventListener('scroll', checkMore, { passive: true });
    if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(onResize); ro.observe(textEl); }
    else window.addEventListener('resize', onResize);

    return {
      show: show, frame: frame, text: textEl, nextPage: nextPage, pageForFraction: pageForFraction, gotoPiece: gotoPiece,
      hasMore: function () { return page < pages.length - 1; },
      pageInfo: function () { return { page: page, pages: pages.length, piece: pages[page] ? pages[page][0] : 0 }; },
      current: function () { return curKey; },
      destroy: function () {
        alive = false;
        frame.removeEventListener('pointerdown', onDown); frame.removeEventListener('pointermove', onMove);
        frame.removeEventListener('pointercancel', onCancel); frame.removeEventListener('click', onClick);
        textEl.removeEventListener('scroll', checkMore); window.removeEventListener('scroll', checkMore);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', onResize);
      }
    };
  }

  return { create: create, frameHtml: frameHtml, mount: mount, esc: esc };
});
