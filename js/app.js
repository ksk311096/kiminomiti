/*
 * 街歩き音声ドラマ（三作品）— 画面と操作
 * 本文: js/data-{作品}.js / 表示単位: js/reading-{作品}.js（content/beats と content/reading-view）
 * 演出: js/presentation-{作品}.js / 会場: config/venues*.js / 音声: audio/manifest.js / 章と証拠の絵: js/reference-data.js
 * 進行判定: js/engine.js（作品ごとに一つずつ作る）。読書画面: js/reader.js
 */
(function () {
  'use strict';
  var STORIES = window.HTB_STORIES, PRES = window.HTB_PRESENTATIONS, AUDIO_ALL = window.HTB_AUDIO || {};
  var READING = window.HTB_READING || {}, REF = window.HTB_REFERENCE || { chapterMap: {}, evidenceImages: {} };
  var VC = window.HTB_VenueCheck, SENS = window.HTB_Sensors, SPEECH = window.HTB_Speech, VUN = window.HTB_VisibleUnits;
  var RD = window.HTB_Reader, RCUES = window.HTB_READER_CUES || {}, RART = window.HTB_READER_ART;
  // 推敲稿（本文・名前札）、字引きと関係の変化、音声の時刻表、ふりがな、自動送り
  var BOOK = window.HTB_BOOK || {}, KNOW = window.HTB_KNOW || {}, TRACKS = window.HTB_TRACKS || {};
  var R = window.HTB_Ruby, KN = window.WalkKnowledge, PB = window.HTB_Playback;
  var STORY_IDS = ['hatobaza', 'yoimachi', 'odaiba'].filter(function (id) { return STORIES[id] && PRES[id] && READING[id]; });
  var params = new URLSearchParams(location.search);
  var USE_TEST = params.get('venue') === 'test' && !!window.HTB_VENUES_TEST;
  var VENUES = USE_TEST ? window.HTB_VENUES_TEST : window.HTB_VENUES;
  var ENGINES = {}, READERS = {};
  STORY_IDS.forEach(function (id) {
    var vu = VUN.createReadingView(READING[id].beats, READING[id].overlay);
    var book = BOOK[id];
    ENGINES[id] = window.HTB_Engine.create(STORIES[id], {
      unitsOf: function (key, text) { return vu(key, text); },
      // 画面に出す本文と名前札は推敲稿（content/revised/reading）。段落ID・表示番号・種類・進行の判定は元のまま
      decorateUnit: function (x) {
        var b = book && book.units[x.para + '|' + x.beat];
        return b ? { text: b.text, label: b.label, edited: b.text !== x.text } : x;
      },
      chapterMap: (REF.chapterMap || {})[id], sourceHash: READING[id].beats.sourceRowsSha256
    });
  });
  function readerFor(id) { return READERS[id] || (READERS[id] = RD.create(id, ENGINES[id], PRES[id], RART, RCUES[id])); }
  var SET_KEY = 'walkstory:v1:settings';

  // いま開いている作品（作品を切り替えるとまとめて差し替わる）
  var CUR = null, STORY = null, P = null, E = null, RDR = null, VENUE = null, FIELD_READY = false, AUDIO = {};
  var state = null, storageOK = true, panel = null, panelPushed = false, returnFocus = null;
  var settings = { font: 1, rate: 1, readMode: 'tap' };
  var noticeOpen = !!document.getElementById('startNotice');
  var ui = {};           // 画面上の一時的な状態（保存しない）
  var frameCtl = null, extraCtl = null;
  var lastFix = null, lastFixAt = 0, geoStatus = 'off', stepStatus = 'off', arrivalReady = false, lastTargetDist = null;
  var sensorToken = 0;   // 作品・プレイを切り替えるたびに増やし、遅れて届いた測位や歩数を捨てる
  var loadErrors = {};   // 作品＋モード → 読み込めなかった理由（黙って新規開始にしない）

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var main = $('#main');

  // ================= 作品ごとの違いをそろえる =================
  function W(id) {
    var St = STORIES[id], Pr = PRES[id], Eg = ENGINES[id], graph = Eg.kind === 'graph';
    return {
      graph: graph,
      startSpot: graph ? Pr.startSpot : St.startSpot,
      spotName: function (s) { return graph ? (St.spots[s] || {}).name : St.spots[s]; },
      spotCard: function (s) { return graph ? (St.spots[s] || {}).sceneCard : St.virtualLandmarks[s]; },
      lead: function () { return Pr.cover.lead || (graph ? St.premise : St.source[St.synopsis].text); },
      cast: function () {
        if (graph) return St.cast.map(function (c) { return { name: c.name, desc: c.profile }; });
        return St.castCards.map(function (c) {
          var ps = c.paragraphs.map(function (i) { return St.source[i].text; });
          if (ps.length === 1) { var k = ps[0].indexOf('／'); return { name: ps[0].slice(0, k), desc: ps[0].slice(k + 1) }; }
          return { name: ps[0], desc: ps.slice(1).join('') };
        });
      },
      endingTitle: function (k) {
        var t = Eg.chapterTitle('ending:' + k);
        if (t) return t;
        return Pr.endingTitles && St.source ? St.source[Pr.endingTitles[k]].text : k;
      },
      evTitle: function (eid) {
        if (graph && St.evidence[eid]) return St.evidence[eid].title;
        return (Pr.evidence[eid] || {}).title || eid;
      },
      extrasTotal: Eg.extras.length
    };
  }
  var WK = null;

  function fieldReady(id) { return VC.ready(VENUES[id]); }
  // ================= 保存（作品・モード・会場ごとに別の箱） =================
  function keyFor(id, mode) { return 'walkstory:v1:' + id + ':' + mode + ':' + (mode === 'field' ? VENUES[id].id : 'virtual'); }
  function lastModeOf(id) { try { var m = localStorage.getItem('walkstory:v1:' + id + ':last'); return m === 'field' && fieldReady(id) ? 'field' : 'virtual'; } catch (e) { return 'virtual'; } }
  function setLastMode(id, mode) { try { localStorage.setItem('walkstory:v1:' + id + ':last', mode); } catch (e) {} }
  // 保存データを読む。旧版（ページ単位）のセーブは一度だけ新しい表示単位へ移し、元のデータは控えに残す。
  // 読めなかったときは理由を返す（呼び出し側は黙って新規開始にしない）
  function loadPlay(id, mode) {
    var key = keyFor(id, mode), raw;
    try { raw = localStorage.getItem(key); } catch (e) { return { state: null }; }
    if (!raw) return { state: null };
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) { return { state: null, error: '保存データが壊れていて読めません。' }; }
    try {
      var r = ENGINES[id].migrate(parsed);
      if (r.migrated) {
        try {
          if (!localStorage.getItem(key + ':v1')) localStorage.setItem(key + ':v1', raw);
          localStorage.setItem(key, JSON.stringify(r.state));
        } catch (e) {}
      }
      return { state: r.state, migrated: r.migrated };
    } catch (e) {
      return { state: null, error: e.message || '保存データを読めません。' };
    }
  }
  function save() {
    if (!state || !CUR) return;
    try { localStorage.setItem(keyFor(CUR, state.mode), JSON.stringify(state)); setLastMode(CUR, state.mode); }
    catch (e) {
      if (storageOK) { storageOK = false; showSaveWarn(); }
    }
  }
  function showSaveWarn() {
    $('#saveWarn').innerHTML = '<p>この端末では進行を保存できません。このまま遊べますが、ページを閉じたり作品を切り替えたりすると続きから再開できません。</p>';
    $('#saveWarn').hidden = false;
  }
  var memoryPlays = {}; // 保存できない端末でも、ページを開いている間は作品ごとの進行を保つ
  function loadSettings() {
    try { var s = JSON.parse(localStorage.getItem(SET_KEY) || 'null'); if (s) Object.assign(settings, s); } catch (e) {}
    delete settings.autoContinue;          // 旧版の「続けて読む」は、読み方（文字だけ・音声付きの自動送り）に置き換えた
    if (['tap', 'tapvoice', 'text', 'voice'].indexOf(settings.readMode) < 0) settings.readMode = 'tap';
    applySettings();
  }
  function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch (e) {} applySettings(); }
  function applySettings() {
    document.documentElement.dataset.font = String(settings.font);
    window.HTB_SPEECH_RATE = settings.rate;
    var a = document.getElementById('voice');
    if (a) { try { a.playbackRate = settings.rate || 1; a.defaultPlaybackRate = settings.rate || 1; } catch (e) { /* 速度を変えられない端末 */ } }
  }

  // 作品を開く：音声・計測を止めてから中身を差し替える
  function useStory(id, mode) {
    if (CUR === id && state && state.mode === mode) return;
    if (state && CUR) { save(); memoryPlays[CUR + ':' + state.mode] = state; }
    haltSpeech(); stopSensors(); sensorToken++;
    stopAuto(true);
    lastFix = null; lastTargetDist = null;
    CUR = id; STORY = STORIES[id]; P = PRES[id]; E = ENGINES[id]; WK = W(id);
    VENUE = VENUES[id]; FIELD_READY = fieldReady(id); AUDIO = AUDIO_ALL[id] || {};
    var r = loadPlay(id, mode);
    loadErrors[id + ':' + mode] = r.error || null;
    state = r.state || (storageOK ? null : memoryPlays[id + ':' + mode] || null);
    // 字引き・相関図の記録：旧版の保存データは、今の経路で確かめられる既読だけを移す
    if (state && KN && BOOK[id] && !KN.ready(state, id)) { try { KN.migrate(state, id, BOOK[id]); } catch (e) { KN.fresh(state, id); } }
    ui = {};
    makeSensors();
    makePlayer(id);
    try { sessionStorage.setItem('walkstory:v1:active', id); } catch (e) {}
    document.documentElement.dataset.story = id;
    RDR = readerFor(id);
  }
  function closeStory() {
    unmountFrame();
    if (state && CUR) { save(); memoryPlays[CUR + ':' + state.mode] = state; }
    haltSpeech(); stopSensors(); sensorToken++;
    stopAuto(true);
    CUR = null; state = null; ui = {};
    try { sessionStorage.removeItem('walkstory:v1:active'); } catch (e) {}
    delete document.documentElement.dataset.story;
  }
  function peekProgress(id) {
    var mode = lastModeOf(id);
    var r = loadPlay(id, mode);
    var st = r.state || memoryPlays[id + ':' + mode] || null;
    if (!st) return r.error ? { mode: mode, error: r.error } : null;
    var Eg = ENGINES[id], v = Eg.view(st), label = '';
    if (v && v.type === 'finished') label = 'クリア済み';
    else {
      var ch = v && v.type === 'unit' ? v.chapter : Eg.lastChapter(st);
      label = ch ? Eg.chapterTitle(ch) + 'の途中' : '序盤';
    }
    return { mode: mode, label: label, finished: st.finished, endings: st.record.endingsRead.length };
  }

  // ================= 確認ダイアログ（ページ内。埋め込み先では confirm() が使えないため） =================
  function askConfirm(message, okLabel) {
    return new Promise(function (resolve) {
      var box = $('#confirmBox'), prev = document.activeElement;
      setText($('#confirmMsg'), message);
      $('#confirmOk').textContent = okLabel || 'はい';
      box.hidden = false;
      $('#confirmCancel').focus();
      function done(v) {
        box.hidden = true;
        $('#confirmOk').removeEventListener('click', yes); $('#confirmCancel').removeEventListener('click', no); box.removeEventListener('keydown', key);
        if (!v && prev && document.contains(prev)) prev.focus();
        resolve(v);
      }
      function yes() { done(true); } function no() { done(false); }
      function key(e) { if (e.key === 'Escape') no(); if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === $('#confirmOk') ? $('#confirmCancel') : $('#confirmOk')).focus(); } }
      $('#confirmOk').addEventListener('click', yes); $('#confirmCancel').addEventListener('click', no); box.addEventListener('keydown', key);
    });
  }

  // ================= お知らせ =================
  var noticeTimer = null;
  // msg は文字列、または［決まった文言, 値, …］の並び（値ごとに分けてふりがなを付ける）
  function setText(el, msg) {
    if (!Array.isArray(msg)) { el.textContent = msg == null ? '' : msg; return; }
    el.textContent = '';
    msg.forEach(function (m) { var sp = document.createElement('span'); sp.textContent = m; el.appendChild(sp); });
  }
  function notify(msg) {
    var el = $('#status');
    setText(el, msg);
    el.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { el.hidden = true; }, 6000);
  }

  // ================= 表示単位の本文 =================
  function titleText(t) { return P.titleText(t); }
  function clipSuspended() { return !!(P.privateClip && state && state.flags[P.privateClip.flag]); }
  function isPrivateClip(u) { return !!(P.privateClip && u.para === String(P.privateClip.paragraph)); }
  function firstNarrOfPara(u) { var us = E.unitsOf(u.para); for (var i = 0; i < us.length; i++) if (us[i].kind === 'narration') return us[i].beat === u.beat; return false; }
  // 読書画面の本文欄の中身（その表示単位の文字だけ。名前は名前札に出し、読み上げ用に一度だけ本文の頭に添える）
  // 今のプレイで解放された字引きの語と関係（未読の場面の情報は入らない）
  function knowView() {
    try { return KN && KNOW[CUR] && state && KN.ready(state, CUR) ? KN.snapshot(KNOW[CUR], state) : null; } catch (e) { return null; }
  }
  // 本文：ふりがな付き。解放済みの字引きの語は、押すと意味が開くボタンにする（親文字と読みをまとめて押せる）
  function linkedText(text) {
    if (!R) return esc(text);
    var view = knowView(), segs = view ? KN.segments(text, view) : [];
    return R.linkedHtml(text, CUR, segs, function (sg, inner) {
      return '<button type="button" class="wk-term" data-no-advance data-wk-term="' + esc(sg.term) + '" aria-haspopup="dialog" aria-label="' + esc(sg.text + 'の意味を開く') + '">' + inner + '</button>';
    });
  }
  // 本文の区切り：文の終わり（。！？ と、文を閉じる 」』）など）と、読点（、）。欄に入りきらない枠は、文の終わりで次の面へ送る。
  // 一文だけで入りきらないときに限り、読点で分ける
  var SENT_END = '。！？!?', CLOSE = '」』）)〉》】', TRAIL = '」』）)〉》】！？!?。…‥ー〜';
  function cutsOf(text) {
    var cuts = [], n = text.length;
    for (var i = 0; i < n - 1; i++) {
      var c = text.charAt(i), nx = text.charAt(i + 1);
      if (c === '\n') { cuts.push({ at: i + 1, end: 's' }); continue; }
      if (TRAIL.indexOf(nx) >= 0) continue;   // 「。」の後に閉じ括弧などが続くときは、その後で切る
      if (SENT_END.indexOf(c) >= 0) cuts.push({ at: i + 1, end: 's' });
      else if (CLOSE.indexOf(c) >= 0 && SENT_END.indexOf(text.charAt(i - 1)) >= 0) cuts.push({ at: i + 1, end: 's' });
      else if (c === '、' || c === '，') cuts.push({ at: i + 1, end: 'c' });
    }
    return cuts;
  }
  function piecesHtml(text) {
    var view = knowView(), segs = view && R ? KN.segments(text, view) : [], cuts = cutsOf(text), kind = {};
    cuts.forEach(function (c) { kind[c.at] = c.end; });
    var make = function (sg, inner) {
      return '<button type="button" class="wk-term" data-no-advance data-wk-term="' + esc(sg.term) + '" aria-haspopup="dialog" aria-label="' + esc(sg.text + 'の意味を開く') + '">' + inner + '</button>';
    };
    var list = R && R.linkedPieces ? R.linkedPieces(text, CUR, segs, make, cuts.map(function (c) { return c.at; })) : [{ from: 0, to: text.length, html: esc(text) }];
    return list.map(function (pc) {
      return '<span class="vn-p" data-end="' + (pc.to >= text.length ? 's' : (kind[pc.to] || 'c')) + '" data-len="' + (pc.to - pc.from) + '">' + pc.html + '</span>';
    }).join('');
  }
  function unitHtml(u) {
    if (u.kind === 'title') return '<h2 class="vn-title">' + esc(titleText(u.text)) + '</h2>';
    var pl = RDR.plateOf(u);
    var sr = u.kind !== 'narration' && pl.name ? '<span class="sr-only">' + esc(pl.name) + '：</span>' : '';
    var tag = P.paragraphTags[u.para] ? '<span class="vn-note">〈' + dv(P.paragraphTags[u.para]) + '〉</span>' : '';
    var h = tag + '<p class="vn-line vn-k-' + u.kind + (pl.cls === 'is-memory' ? ' is-memory' : '') + '">' + sr + piecesHtml(u.text) + '</p>';
    // 私的な録音は連続音声に入れない。本人の許可が続いている間だけ、画面を開いているときに個別に聞ける
    if (isPrivateClip(u) && !clipSuspended() && SPEECH.availability(true).ok) {
      h += '<p class="clip-play" data-no-advance><button type="button" class="mini" data-clip-play>この録音を聞く</button></p>';
    }
    if (P.soundCaptions[u.para] && firstNarrOfPara(u)) {
      h += '<p class="sound" data-no-advance><span class="sound-label">音</span><span>' + esc(P.soundCaptions[u.para]) + '</span>' +
        '<button type="button" class="mini" data-knock>音を鳴らす</button></p>';
    }
    return h;
  }
  // 読み返し・証拠の参照で使う一行（話者区分・名前付き。二人の台詞や地の文を一つの欄に混ぜない）
  function logRow(u, opt) {
    opt = opt || {};
    var pl = RDR.plateOf(u);
    if (u.kind === 'title') return '<div class="logrow is-title" data-para="' + esc(u.para) + '" data-beat="' + u.beat + '"><p>' + esc(titleText(u.text)) + '</p></div>';
    var text = u.text;
    if (opt.ctx === 'evidence' && isPrivateClip(u) && clipSuspended()) {
      return '<div class="logrow is-suspended" data-para="' + esc(u.para) + '" data-beat="' + u.beat + '"><small>' + esc(pl.name) + '</small><p>' + esc(P.privateClip.text) + '</p><p class="small">この録音は再生できません。</p></div>';
    }
    return '<div class="logrow k-' + u.kind + '" data-para="' + esc(u.para) + '" data-beat="' + u.beat + '"><small>' + esc(pl.name || '地の文') + '</small>' +
      (P.paragraphTags[u.para] ? '<span class="vn-note">〈' + dv(P.paragraphTags[u.para]) + '〉</span>' : '') + '<p>' + esc(text) + '</p></div>';
  }
  // 段落のうち、このプレイで画面に出した表示単位だけ
  function seenUnitsOf(para) { return E.unitsOf(para).filter(function (u) { return E.isSeen(state, u.para, u.beat); }); }

  // ================= 画面の切り替え =================
  function route() {
    // 画面の住所は #play-{作品} / #read-{作品}-{段落ID}（埋め込み先でも通る形）。旧形式 #/play/{作品} も受け付ける
    var h = location.hash || '', m;
    if ((m = h.match(/^#(?:\/read\/|read-)([a-z]+)[\/-]([A-Za-z0-9.]+)$/))) return { name: 'read', id: m[1], para: m[2] };
    if ((m = h.match(/^#(?:\/play\/|play-)([a-z]+)$/))) return { name: 'play', id: m[1] };
    return { name: 'home' };
  }
  function render() {
    haltSpeech(); updateTtsBtn();
    var r = route();
    if ((r.name === 'read' || r.name === 'play') && STORY_IDS.indexOf(r.id) < 0) { location.replace('#home'); return; }
    if (r.name === 'read') {
      useStory(r.id, lastModeOf(r.id));
      if (!state) { location.replace('#home'); return; }
      var para = r.para, seen = false;
      try { seen = E.unitsOf(para).some(function (u) { return E.isSeen(state, u.para, u.beat); }); } catch (e) { seen = false; }
      if (!seen) { notify('まだ読んでいない場面です。今の場面を表示します。'); location.replace('#play-' + r.id); return; }
      location.replace('#play-' + r.id);
      setTimeout(function () { openPanel('backlog', null, { para: para }); }, 0);
      return;
    }
    if (r.name === 'play') {
      useStory(r.id, lastModeOf(r.id));
      if (state) { renderPlay(); return; }
      var err = loadErrors[r.id + ':' + lastModeOf(r.id)];
      if (err) setTimeout(function () { notify(['『', STORY.title, '』の保存データを読み込めませんでした。作品選択で確かめてください。']); }, 0);
      location.replace('#home'); return;
    }
    closeStory();
    renderHome();
  }

  // ---------------- 作品選択 ----------------
  function synopsisText(id) {
    var Pr = PRES[id], words = Pr.synopsisSkipWords || [];
    // あらすじから、訪れる場所を順に挙げる文だけを省く（訪問順を予告しないため）
    return (W(id).lead().match(/[^。]*(?:。|$)/g) || []).filter(function (s) { return s !== ''; }).filter(function (s) {
      return !words.some(function (w) { return s.indexOf(w) >= 0; });
    }).join('');
  }
  function castHtml(id) {
    // 名前の読みはふりがなで示す（「秋人（あきと）」の括弧の読みは重ねない）
    return '<ul class="cast">' + W(id).cast().map(function (c) {
      var name = String(c.name).replace(/（[ぁ-ゖー・\s]+）$/, '');
      return '<li><strong>' + esc(name) + '</strong><span>' + esc(c.desc) + '</span></li>';
    }).join('') + '</ul>';
  }
  function renderHome() {
    document.body.dataset.screen = 'home';
    unmountFrame();
    $('#topbar').hidden = true; $('#playbar').hidden = true;
    var h = '<section class="home" data-view="home">' +
      '<p class="eyebrow">街歩き型参加音声ドラマ</p><h1>三つの物語から選ぶ</h1>' +
      '<p class="small">どの作品も試遊は無料・ログイン不要です。一人でも、二人で一台を一緒に見ても、同じ物語を最後まで読めます。途中でほかの作品に切り替えられ、それぞれ読んだところから再開します。</p>' +
      STORY_IDS.map(coverHtml).join('') +
      '<p class="small">端末の位置情報や動きのセンサーは、「現地で歩く」で自分で計測を始めたときだけ使います。「仮想街歩き」では使いません。</p>' +
      '</section>';
    main.innerHTML = h;
    $$('[data-start]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.start, prog = peekProgress(id);
        var Pr = PRES[id];
        var m = (($$('input[name="mode-' + id + '"]:checked')[0] || {}).value) || 'virtual';
        if (m === 'field' && !fieldReady(id)) m = 'virtual';
        var ask = prog && prog.error ? askConfirm(['『', STORIES[id].title, '』の保存データは読み込めませんでした（', prog.error, '）。最初から始めると、この作品の今の保存データは控えに移して新しく始めます。始めますか？'], '最初から始める')
          : prog ? askConfirm(['『', STORIES[id].title, '』を最初から始めますか？　この作品の今の進行（証拠・選択・寄り道の記録）は消えます。読んだ結末の記録と、ほかの作品の進行は残ります。'], '最初から始める')
          : Pr.cover.startNote ? askConfirm([Pr.cover.startNote, '　始めますか？'], '始める') : Promise.resolve(true);
        ask.then(function (yes) { if (yes) startNew(id, m, prog && prog.error); });
      });
    });
    $$('[data-continue]').forEach(function (b) { b.addEventListener('click', function () { location.hash = '#play-' + b.dataset.continue; }); });
  }
  function coverHtml(id) {
    var St = STORIES[id], Pr = PRES[id], c = Pr.cover, prog = peekProgress(id), fr = fieldReady(id);
    var lead = synopsisText(id);
    var mode = prog ? prog.mode : 'virtual';
    var ok = prog && !prog.error;
    return '<article class="cover cover-' + id + '" data-cover="' + id + '" data-ruby-ctx="' + id + '">' +
      '<h2>' + esc(St.title) + '</h2>' +
      '<p class="cover-lead">' + esc(lead) + '</p>' +
      '<dl class="facts cover-facts"><dt>舞台</dt><dd>' + esc(c.stage) + '</dd><dt>あなたの役</dt><dd>' + esc(c.role) + '</dd>' +
      '<dt>結末</dt><dd><span class="tone tone-' + c.toneClass + '">' + esc(c.tone) + '</span></dd><dt>読了目安</dt><dd>' + esc(c.time) + '</dd></dl>' +
      (c.startNote ? '<p class="tone-note">' + esc(c.startNote) + '</p>' : '') +
      '<details class="cast-box"><summary>登場人物<span class="chevron" aria-hidden="true"></span></summary>' + castHtml(id) + '</details>' +
      '<fieldset class="mode"><legend>遊び方</legend>' +
      '<label class="mode-opt"><input type="radio" name="mode-' + id + '" value="virtual"' + (mode === 'virtual' ? ' checked' : '') + '> <span><strong>仮想街歩き</strong>　略図と風景カードで、移動なしに全編を遊べます。</span></label>' +
      '<label class="mode-opt' + (fr ? '' : ' unavailable') + '"><input type="radio" name="mode-' + id + '" value="field"' + (mode === 'field' ? ' checked' : '') + (fr ? '' : ' disabled') + '> <span><strong>現地で歩く</strong>　' +
      (fr ? esc(VENUES[id].label) + '。位置情報・掲示QR・現地コードで章を開きます。' : '会場の設定が済むと選べます。') + '</span></label></fieldset>' +
      (prog && prog.error ? '<p class="warn load-error" role="alert">保存データを読み込めませんでした（' + esc(prog.error) + '）。保存データは消していません。最初から始めると、今のデータを控えに移して新しく始めます。</p>' : '') +
      '<div class="home-actions">' +
      (ok ? '<button type="button" class="primary big" data-continue="' + id + '">続きから<span class="sub">' + esc(prog.label) + (prog.mode === 'field' ? '（現地）' : '') + '</span></button>' +
        '<button type="button" class="secondary" data-start="' + id + '">この作品を最初から</button>'
        : '<button type="button" class="primary big" data-start="' + id + '">' + (prog && prog.error ? '最初から始める' : '始める') + '</button>') +
      '</div></article>';
  }
  function startNew(id, mode, hadError) {
    if (hadError) { // 読めなかった保存データは消さずに控えへ移す
      try { var k = keyFor(id, mode), raw = localStorage.getItem(k); if (raw) localStorage.setItem(k + ':unreadable:' + Date.now(), raw); } catch (e) {}
    }
    useStory(id, mode);
    state = state ? E.restart(state, mode) : E.initialState(mode);
    if (KN) KN.fresh(state, id);      // 新しい周回：相関図・字引きは空から
    stopAuto(true);                    // 別の周回：古い音声のセッションは捨てる
    loadErrors[id + ':' + mode] = null;
    ui = {};
    try { sessionStorage.removeItem('qrSpot:' + CUR); } catch (e) {}
    save();
    if (location.hash === '#play-' + id) render(); else location.hash = '#play-' + id;
  }

  // ---------------- 本編 ----------------
  function chapterLabel(v) {
    if (v.type === 'finished') return 'クリア';
    var ch = v.chapter || E.lastChapter(state);
    return ch ? E.chapterTitle(ch) : '';
  }
  function renderPlay(keepFocus) {
    document.body.dataset.screen = 'play';
    var v = E.view(state);
    if (!v) { notify('この保存位置を開けません。作品選択から始め直してください。'); location.replace('#home'); return; }
    $('#topbar').hidden = false; $('#playbar').hidden = false;
    $('#moveBtnLabel').textContent = state.mode === 'virtual' ? '移動' : '計測';
    $('#chapterLabel').textContent = chapterLabel(v);
    $('#nextBtn').hidden = v.type !== 'unit';
    $('#nextBtn').disabled = false;
    $('#modeGroup').hidden = v.type !== 'unit';   // 読み方は本文の画面で選ぶ（問い・選択の画面では操作の邪魔をしない。選んだ読み方は操作のあとも続く）
    $('#ttsBtn').hidden = !(v.type === 'act' && SPEECH.availability(true).ok);
    if (v.type === 'finished') stopAuto(false);   // 終わったあとは自動で音を出さない
    if (v.type === 'unit') {
      // 本文を実際に表示した枠を、このプレイの字引き・相関図の記録へ（解放はここと音声で聞いた枠だけ）
      if (KN && KN.ready(state, CUR) && KN.shown(state, CUR, v.unit.para, v.unit.beat)) save();
      var fresh = !frameCtl || !main.querySelector('[data-view="unit"]');
      if (fresh) {
        unmountFrame();
        main.innerHTML = '<article class="page vn" data-view="unit">' + RD.frameHtml() + '</article>';
        frameCtl = RD.mount(main.querySelector('.page'), RDR, { onAdvance: function () { onNext('tap'); }, onPage: rememberPage });
      }
      var page = main.querySelector('[data-view="unit"]');
      page.dataset.key = v.key;
      page.dataset.para = v.unit.para; page.dataset.beat = String(v.unit.beat); page.dataset.kind = v.unit.kind;
      $('#nextBtn').dataset.key = v.key;
      frameCtl.show(v.unit, { html: unitHtml(v.unit), keepPiece: savedPiece(v.key) });
      pageClockReset(v.key);
      document.body.dataset.reader = 'page';
      if (fresh && !keepFocus) { window.scrollTo(0, 0); focusText(); }
    } else {
      unmountFrame();
      haltSpeech();
      if (v.type === 'act') renderAct(v); else renderFinished(v);
      if (!keepFocus) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    }
    updateBadge();
    updateTtsBtn();
    maybeShowExtraNotice();
    updateMediaTitle();
    conduct();         // 自動送りの続き（操作の画面では止まり、操作が済むとここから続ける）
  }
  function focusText() {
    var t = frameCtl && frameCtl.text;
    if (!t) return;
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    // 画面が替わったときの読み上げ用のフォーカス。キーボードで移ったときだけ枠を見せる
    t.setAttribute('data-pf', '');
    t.addEventListener('blur', function off() { t.removeAttribute('data-pf'); t.removeEventListener('blur', off); });
    t.focus({ preventScroll: true });
  }
  // 長い本文を何面目まで読んだか（再開・パネルの開閉・回転で戻す）。面の先頭の文の番号で覚える（文字の大きさを変えても同じ文から）
  var pageTimer = null;
  function rememberPage(key, piece) {
    if (!state) return;
    var k = main.querySelector('[data-view="unit"]') ? main.querySelector('[data-view="unit"]').dataset.key : null;
    clearTimeout(pageTimer);
    pageTimer = setTimeout(function () { if (!state || !k) return; state.textScroll = { k: k, p: piece.piece, g: piece.page, n: piece.pages }; save(); }, 300);
  }
  function savedPiece(key) {
    var t = state && state.textScroll;
    return t && t.k === key && typeof t.p === 'number' ? { piece: t.p, page: typeof t.g === 'number' ? t.g : null, pages: t.n } : null;
  }
  // 読書画面を外す（作品選択・操作画面・クリア画面へ移るとき）
  function unmountFrame() {
    if (frameCtl) { frameCtl.destroy(); frameCtl = null; }
    delete document.body.dataset.reader;
  }

  // 一つ先の表示単位へ（本文・背景のタップ、「次へ」、キーボード）。一回の操作で一枠だけ
  function onNext(src) {
    var btn = $('#nextBtn');
    if (!state || panel || noticeOpen || btn.hidden || btn.disabled || !$('#confirmBox').hidden) return false;
    var now = Date.now();
    if (now < (ui.guardUntil || 0)) return false;
    // 連打や二重に届いたクリックで二枠進まないよう、直前の送りから少しの間は受け付けない
    if (now - (ui.lastNext || 0) < 250) return false;
    var v = E.view(state);
    if (!v || v.type !== 'unit' || v.key !== btn.dataset.key) return false;
    ui.lastNext = now;
    ui.sends = (ui.sends || 0) + 1;   // 送った回数（面送り・枠送り。試験で二重送りがないことを見る）
    // 同じ枠に次の面があれば、面だけを送る（本文の進行・音声はそのまま）
    if (frameCtl && frameCtl.hasMore()) { frameCtl.nextPage(); return true; }
    if (SPEECH.status().playing) haltSpeech();
    // 自動送りの音声・待ち時間はここで止める（古い区間が残って二重に進んだり、二つの音が重なったりしない）
    clearStepTimer();
    if (player && player.status() !== 'manual') player.stop();
    var r = E.next(state, v.key);
    if (r.ok) { handleEvents(r.events); save(); }
    renderPlay(true);
    var nv = E.view(state);
    if (nv && nv.type === 'act') ui.actGuardUntil = Date.now() + 450;   // 本文から選択画面に変わったタップで選択まで決めない
    return r.ok;
  }

  function handleEvents(ev) {
    var gate = false, items = [];
    ev.forEach(function (e) {
      if (e.type === 'flag' || e.type === 'done') gate = true;
      if (e.type === 'evidence') items.push(WK.evTitle(e.id));
    });
    if (items.length) notify(['証拠帳に記録：'].concat([].concat.apply([], items.map(function (x, i) { return i ? ['、', x] : [x]; }))));
    if (gate) checkExtras();
  }

  // ================= 操作（act） =================
  function act(v, result) {
    // 最後の選択を確定する直前を、相関図・字引きの区切りにする（結末を選び直すときはここへ戻す）
    if (KN && KN.ready(state, CUR) && v.action && v.action.kind === 'choice' && v.action.stateKey === 'endingChoice') KN.checkpoint(state, CUR);
    var r = E.completeAct(state, v.key, result);
    if (r.ok) { handleEvents(r.events); save(); renderPlay(); }
    return r;
  }
  function tmp(v) { return ui[v.key] || (ui[v.key] = {}); }
  // 画面の決まった文言に差し込む値（名前・数・答え）は、別の要素に分ける。ふりがなは文言と値それぞれの登録から付く
  function dv(t) { return '<span class="dv">' + esc(t) + '</span>'; }
  function feedback(html, cls) { var f = $('#feedback'); if (f) { f.className = 'feedback ' + (cls || ''); f.innerHTML = html; } }
  function hintsOf(v) { return v.action.hints || STORY.hints[v.action.hint] || []; }
  function hintBlock(v, answer) {
    var H = hintsOf(v), actId = v.id;
    var lv = state.hints[actId] || 0;
    var h = '<section class="hints" aria-label="ヒント"><h3>ヒント</h3>';
    for (var i = 0; i < Math.min(lv, H.length); i++) h += '<p class="hint"><span class="hint-label">ヒント' + (i + 1) + '</span>' + esc(H[i]) + '</p>';
    // answer は文字列、または { html }（差し込む値を分けた HTML）
    if (lv > H.length) h += '<p class="hint answer"><span class="hint-label">答え・案内</span>' + (answer && answer.html ? answer.html : esc(answer)) + '</p>';
    else h += '<button type="button" class="secondary" data-hint="' + actId + '">' + (lv < H.length ? 'ヒント' + dv(lv + 1) + 'を見る' : '答え・案内を見る') + '</button>';
    return h + '</section>';
  }
  function bindHints(v, rerender) {
    $$('[data-hint]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.hints[v.id] = (state.hints[v.id] || 0) + 1; save();
        rerender();
        var hs = $('.hints'); if (hs) { var last = hs.querySelector('.hint:last-of-type') || hs; last.setAttribute('tabindex', '-1'); last.focus(); }
      });
    });
  }

  function renderAct(v) {
    var a = v.action;
    var fn = { destination: actDestination, arrival: actArrival, evidence: actEvidence, reorder: actReorder, reveal: actReveal,
      match: actMatch, choice: actChoice, evidencePair: actEvidencePair, deduce: actDeduce, overlay: actOverlay,
      textAnswer: actTextAnswer, deduction: actDeduction }[a.kind];
    fn(v);
  }
  function wrap(v, inner) {
    if (SPEECH.status().playing) { haltSpeech(); updateTtsBtn(); } // 選択・謎の操作では音声を止める
    main.innerHTML = '<section class="act" data-view="act" data-kind="' + v.action.kind + '" data-act="' + v.id + '" data-key="' + v.key + '">' + inner + '</section>';
  }

  // ---- 行き先を選ぶ ----
  function currentPlace() {
    // 最後に到着を確定した地点（まだなら出発地点）
    var last = WK.startSpot;
    if (WK.graph) Object.keys(state.arrivals).forEach(function (s) { last = s; });
    else STORY.script.forEach(function (st) {
      if (st.act && STORY.actions[st.act].kind === 'arrival' && state.actsDone[st.act]) last = STORY.actions[st.act].target;
    });
    return P.spotMapName[last];
  }
  function actDestination(v) {
    var a = v.action;
    var answer = { html: (a.solution ? dv(a.solution) + '　' : '') + '行き先は「' + dv(a.correct) + '」。' };
    var draw = function () {
      wrap(v, '<h2 class="act-title tts">行き先を選ぶ</h2>' +
        '<div class="clue"><span class="clue-label">手がかり</span><p class="tts">' + (a.quiz ? esc(a.clue) : '〈' + dv(a.clue) + '〉') + '</p></div>' +
        '<figure class="mapfig">' + P.mapSvg(a.options, currentPlace()) + '<figcaption>物語用の略図です。番号の候補から行き先を選んでください。</figcaption></figure>' +
        '<div class="options" role="group" aria-label="行き先の候補">' + a.options.map(function (o, i) {
          return '<button type="button" class="opt" data-opt="' + i + '"><span class="num" aria-hidden="true">' + (i + 1) + '</span><span>' + esc(o) + '</span></button>';
        }).join('') + '</div>' +
        '<div id="feedback" class="feedback" role="status" aria-live="polite"></div>' +
        hintBlock(v, answer));
      $$('[data-opt]').forEach(function (b) {
        b.addEventListener('click', function () { pick(a.options[+b.dataset.opt]); });
      });
      $$('.map-pin').forEach(function (g) { g.addEventListener('click', function () { pick(a.options[+g.dataset.option]); }); });
      bindHints(v, draw);
    };
    function pick(opt) {
      if (!E.checkDestination(v.id, opt)) {
        state.attempts[v.id] = (state.attempts[v.id] || 0) + 1; save();
        var H = hintsOf(v), lv = state.hints[v.id] || 0, auto = a.quiz && lv < H.length;
        // お台場の行き先の問い：誤答のときは、まだ見ていないヒントを一つ出して選び直してもらう
        if (auto) { state.hints[v.id] = lv + 1; save(); draw(); }
        feedback('<span class="mark" aria-hidden="true">✕</span>「' + dv(P.placeKey(opt)) + '」ではなさそうです。手がかりをもう一度読んでみましょう。' + (auto ? '下にヒントを出しました。' : 'ヒントも開けます。'), 'ng');
        return;
      }
      act(v, { option: opt });
    }
    draw();
  }

  // ---- 到着 ----
  function spotLabel(id) { return state.mode === 'field' ? VENUE.spots[id].name : WK.spotName(id); }
  function actArrival(v) {
    if (state.mode === 'field') return actArrivalField(v);
    var a = v.action, L = P.landmarks[a.target], t = tmp(v), cap = WK.spotCard(a.target);
    wrap(v, '<h2 class="act-title tts">到着の確認</h2>' +
      '<p class="lead tts">' + dv(WK.spotName(a.target)) + 'の風景です。<strong>' + esc(L.find) + '</strong>を見つけたら、「到着を確認」を押してください。</p>' +
      '<figure class="scene"><svg viewBox="0 0 320 220" role="img" aria-labelledby="sceneT"><title id="sceneT">' + esc(cap) + '</title>' + L.svg + '</svg>' +
      '<figcaption>' + esc(cap) + '</figcaption></figure>' +
      '<div class="objects" role="group" aria-label="風景の中で調べられるもの">' + L.objects.map(function (o) {
        return '<button type="button" class="secondary" data-obj="' + o.id + '">' + dv(o.label) + 'を調べる</button>';
      }).join('') + '</div>' +
      '<div id="feedback" class="feedback" role="status" aria-live="polite"></div>' +
      '<button type="button" class="primary big" id="arrivedBtn"' + (t.found ? '' : ' disabled') + '>到着を確認</button>' +
      '<p class="small">仮想街歩きでは実際に移動しなくてかまいません。着いたことにすると、仮想の移動量が加わります。</p>');
    if (t.found) feedback('<span class="mark" aria-hidden="true">◎</span>見つけた：' + dv(L.objects.filter(function (o) { return o.target; })[0].note), 'ok');
    $$('[data-obj]', main).forEach(function (el) {
      el.addEventListener('click', function () {
        var o = L.objects.filter(function (x) { return x.id === el.dataset.obj; })[0];
        if (!o) return;
        if (o.target) {
          t.found = true; $('#arrivedBtn').disabled = false;
          feedback('<span class="mark" aria-hidden="true">◎</span>見つけた：' + dv(o.note), 'ok');
        } else feedback(dv(o.label) + '：' + dv(o.note) + '（探している印は別のところにありそうです）', '');
      });
    });
    $('#arrivedBtn').addEventListener('click', function () {
      if (!t.found || $('#arrivedBtn').disabled) return;
      $('#arrivedBtn').disabled = true;
      virtualTravelTo(a.target, 0);           // 先に移動を反映（寄り道は記録だけ。表示は本編のあと）
      act(v, { method: 'landmarkCard' });
    });
  }
  function actArrivalField(v) {
    var a = v.action, s = VENUE.spots[a.target];
    var qrSpot = null; try { qrSpot = sessionStorage.getItem('qrSpot:' + CUR); } catch (e) {}
    var qrOk = ui.qrSpot === a.target || qrSpot === a.target;
    var mapLink = VENUE.realVenue && typeof s.lat === 'number'
      ? '<p><a href="https://www.google.com/maps/search/?api=1&query=' + s.lat + ',' + s.lng + '" target="_blank" rel="noopener">集合・待機場所を地図アプリで開く</a></p>' : '';
    wrap(v, '<h2 class="act-title tts">到着の確認</h2>' +
      '<dl class="facts"><dt>行き先</dt><dd class="tts">' + esc(s.name) + '</dd><dt>現地の印</dt><dd class="tts">' + esc(s.mark) + '</dd><dt>集合・待機場所</dt><dd>' + esc(s.meetingPlace) + '</dd></dl>' + mapLink +
      (qrOk ? '<div class="qr-ok"><p>掲示のQRを確認しました。</p><button type="button" class="primary big" id="qrArrive">到着を確定する</button></div>' : '') +
      '<section class="method"><h3>位置情報で確かめる</h3>' +
      '<button type="button" class="secondary" id="geoStart">' + (geo.active ? '位置情報で測っています' : '位置情報を使う') + '</button>' +
      '<p id="geoStatus" class="status-line" role="status" aria-live="polite"></p>' +
      '<button type="button" class="primary" id="geoArrive" disabled>到着を確認</button></section>' +
      '<section class="method"><h3>掲示のQRを読む</h3><p>端末のカメラで現地のQRを読み取ると、この画面で到着を確定できます。</p></section>' +
      '<section class="method"><h3>現地コードを入力</h3><label for="codeIn">掲示の短いコード</label>' +
      '<div class="row"><input id="codeIn" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text"><button type="button" class="secondary" id="codeBtn">確かめる</button></div>' +
      '<p id="codeMsg" class="feedback" role="status" aria-live="polite"></p></section>');
    if ($('#qrArrive')) $('#qrArrive').addEventListener('click', function () {
      try { sessionStorage.removeItem('qrSpot:' + CUR); } catch (e) {} ui.qrSpot = null;
      act(v, { method: 'qr' });
    });
    $('#geoStart').addEventListener('click', function () { startGeo(); });
    $('#geoArrive').addEventListener('click', function () { if (arrivalReady) { arrivalReady = false; act(v, { method: 'gps' }); } });
    var tryCode = function () {
      var c = VC.norm($('#codeIn').value);
      if (!c) return;
      if (c === VC.norm(s.shortCode)) { act(v, { method: 'shortCode' }); return; }
      var other = VC.spotsOf(VENUE).filter(function (id) { return VC.norm(VENUE.spots[id].shortCode) === c; })[0];
      $('#codeMsg').className = 'feedback ng';
      $('#codeMsg').innerHTML = '<span class="mark" aria-hidden="true">✕</span>' + (other ? 'これは別の地点（' + esc(VENUE.spots[other].name) + '）のコードです。' : 'コードが違うようです。掲示をもう一度確かめてください。');
    };
    $('#codeBtn').addEventListener('click', tryCode);
    $('#codeIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') tryCode(); });
    updateSensorUI();
  }

  // ---- 証拠を受け取る ----
  function actEvidence(v) {
    var a = v.action;
    wrap(v, '<h2 class="act-title tts">証拠を受け取る</h2><p class="lead tts">試聴ページに届いた添付資料を、証拠帳に加えます。</p>' +
      evidenceCard(a.add, { standalone: true }) + '<button type="button" class="primary big" id="takeBtn">証拠帳に加える</button>');
    $('#takeBtn').addEventListener('click', function () { this.disabled = true; act(v, {}); });
  }

  // ---- 並べ替え ----
  function actReorder(v) {
    var a = v.action, t = tmp(v);
    if (!t.order) t.order = [];
    var isLights = v.id === 'lights';
    var draw = function () {
      var placed = t.order, rest = a.cards.filter(function (c) { return placed.indexOf(c[0]) < 0; });
      var back = {}; a.cards.forEach(function (c) { back[c[0]] = c[1]; });
      var lead = isLights
        ? '玄太の灯り表：<strong>' + a.solution.map(dv).join(' → ') + '</strong>。写真をこの順に置くと、裏のひらがなが読めます。'
        : '地図の〈港から帰る道〉を、船着き場から矢印に沿ってたどり、通る順にカードを置いてください。置いたカードは裏返ります。';
      var fig = isLights ? '' : '<figure class="mapfig">' + P.oldMapSvg(a.solution) + '<figcaption>古い町歩きの地図。起点は船着き場、矢印の先は劇場の赤い扉。</figcaption></figure>';
      wrap(v, '<h2 class="act-title tts">' + esc(a.title) + '</h2>' + (a.optional ? '<p class="tag-optional">任意の謎</p>' : '') +
        '<p class="lead tts">' + lead + '</p>' + fig +
        '<h3 class="sub">置いた順（タップで外せます）</h3><ol class="slots">' + a.solution.map(function (_, i) {
          var c = placed[i];
          return c ? '<li><button type="button" class="slot filled" data-slot="' + i + '" aria-label="' + (i + 1) + '番目：' + esc(c) + '、裏は「' + back[c] + '」。タップで外す">' +
            '<span class="slot-n">' + (i + 1) + '</span><span class="face">' + esc(c) + '</span><span class="back-ch">' + esc(back[c]) + '</span></button></li>'
            : '<li><span class="slot empty"><span class="slot-n">' + (i + 1) + '</span>まだ置いていません</span></li>';
        }).join('') + '</ol>' +
        '<p class="read-out" aria-live="polite">裏の文字：<strong>' + (placed.length ? placed.map(function (c) { return esc(back[c]); }).join('・') : '―') + '</strong></p>' +
        '<h3 class="sub">' + (isLights ? '照明写真' : '包み紙カード') + '（タップで次の場所へ）</h3><div class="cards">' + rest.map(function (c) {
          var icon = P.cardIcons[c[0]] ? '<svg viewBox="0 0 40 40" aria-hidden="true">' + P.cardIcons[c[0]]() + '</svg>' : '<span class="photo" aria-hidden="true"></span>';
          return '<button type="button" class="card" data-card="' + esc(c[0]) + '">' + icon + '<span>' + esc(c[0]) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="row"><button type="button" class="secondary" id="resetBtn">やり直す</button><button type="button" class="primary" id="checkBtn"' + (placed.length === a.solution.length ? '' : ' disabled') + '>答え合わせ</button></div>' +
        '<div id="feedback" class="feedback" role="status" aria-live="polite"></div>' +
        (t.solved ? '<button type="button" class="primary big" id="goBtn">次へ</button>' : '') +
        hintBlock(v, { html: a.solution.map(dv).join(' → ') + ' の順。読むと「' + dv(a.readCharacters) + '」。' }) +
        (a.optional && !t.solved ? '<p class="skip-line">この謎は省略できます。<button type="button" class="secondary" id="skipBtn">' + esc(a.skipLabel) + '</button></p>' : ''));
      if (t.solved) feedback('<span class="mark" aria-hidden="true">◎</span>「' + esc(a.readCharacters) + '」と読めた。', 'ok');
      else if (t.wrong) feedback('<span class="mark" aria-hidden="true">✕</span>' + (isLights ? '灯り表の順と違うようです。' : '地図の矢印の順と違うようです。') + '「やり直す」で並べ直せます。', 'ng');
      $$('[data-card]').forEach(function (b) { b.addEventListener('click', function () { if (t.solved) return; t.wrong = false; t.order.push(b.dataset.card); draw(); focusFirst('[data-card]', '#checkBtn'); }); });
      $$('[data-slot]').forEach(function (b) { b.addEventListener('click', function () { if (t.solved) return; t.wrong = false; t.order.splice(+b.dataset.slot, 1); draw(); focusFirst('[data-card]'); }); });
      $('#resetBtn').addEventListener('click', function () { if (t.solved) return; t.order = []; t.wrong = false; draw(); focusFirst('[data-card]'); });
      $('#checkBtn').addEventListener('click', function () {
        if (E.checkOrder(v.id, t.order)) { t.solved = true; } else t.wrong = true;
        draw(); focusFirst('#goBtn', '#feedback');
      });
      if ($('#goBtn')) $('#goBtn').addEventListener('click', function () { this.disabled = true; act(v, { order: t.order.slice() }); });
      if ($('#skipBtn')) $('#skipBtn').addEventListener('click', function () { act(v, { skipped: true }); });
      bindHints(v, draw);
    };
    draw();
  }
  function focusFirst() {
    for (var i = 0; i < arguments.length; i++) { var el = $(arguments[i]); if (el) { if (!el.matches('button,input,a')) el.setAttribute('tabindex', '-1'); el.focus(); return; } }
  }

  // ---- 解答後の追記 ----
  function actReveal(v) {
    var a = v.action, w = STORY.actions.wrappers;
    var solved = state.puzzles.wrappers === 'solved';
    wrap(v, '<h2 class="act-title tts">包み紙の答え</h2>' +
      (solved ? '' : '<p class="lead">大悟が、帰り道の順にカードを裏返してくれた。</p>') +
      '<p class="chars tts" aria-label="' + esc(w.readCharacters) + '">' + w.readCharacters.split('').map(esc).join('・') + '</p>' +
      '<div class="memo"><span class="clue-label">画面下の追記</span><p class="tts">〈' + dv(a.display) + '〉</p></div>' +
      '<button type="button" class="primary big" id="goBtn">証拠帳に記録して進む</button>');
    $('#goBtn').addEventListener('click', function () { this.disabled = true; act(v, {}); });
  }

  // ---- 半券の照合 ----
  // 照合カード。fields と値を並べ、違う欄には文字で「✕」を付ける（色だけに頼らない）
  function cardHtml(m, title, fields, vals, opt) {
    opt = opt || {};
    var rows = fields.map(function (f, i) {
      var bad = opt.diffs && opt.diffs.some(function (d) { return d.field === f; });
      var checked = opt.diffs && opt.cmpFields && opt.cmpFields.indexOf(f) >= 0;
      var val = m.sealField && f === m.sealField ? '<span class="seal"><span class="seal-sq" aria-hidden="true"></span>' + esc(m.sealLabel) + esc(vals[i]) + '</span>' : esc(vals[i]);
      return '<tr' + (bad ? ' class="diff"' : '') + '><th>' + esc(f) + '</th><td>' + val +
        (bad ? ' <span class="diff-mark">✕ ' + dv(m.refLabel) + 'と違う</span>' : (checked ? ' <span class="same-mark">○ 同じ</span>' : '')) + '</td></tr>';
    }).join('');
    var hidden = m.hiddenRow && opt.hidden !== undefined ? '<tr class="sig"><th>' + esc(m.hiddenRow) + '</th><td>' + (opt.hidden ? '<strong>' + esc(opt.hidden) + '</strong>' : '<span class="muted">照合後に開く</span>') + '</td></tr>' : '';
    var edge = m.edges && opt.edge ? P.edgeSvg(opt.edge, opt.flip) : '';
    return '<div class="ticket' + (opt.cls ? ' ' + opt.cls : '') + (edge ? '' : ' noedge') + '">' + edge + '<div class="ticket-body"><h3>' + (/^候補\d+$/.test(title) ? '候補' + dv(title.slice(2)) : esc(title)) + '</h3><table>' + rows + hidden + '</table></div></div>';
  }
  function ticketHtml(title, vals, opt) { // 証拠帳用（港町の半券）
    var m = (P.match && P.match.receipt) || {};
    var a = STORY.actions.receipt;
    return cardHtml(m, title, a.fields, vals, { edge: opt.edge, flip: opt.flip, cls: opt.cls, hidden: opt.sig === undefined ? undefined : opt.sig });
  }
  function actMatch(v) {
    var a = v.action, t = tmp(v), m = P.match[v.id];
    var ref = E.matchReference(v.id);
    var correctVals = a.candidates[a.correctCandidate - a.numberingStartsAt];
    var draw = function () {
      var html = '<h2 class="act-title tts">' + esc(a.title || '照合') + '</h2>' +
        '<p class="lead tts">' + esc(m.lead) + '</p>' +
        '<h3 class="sub">' + esc(m.refTitle) + '</h3>' + cardHtml(m, m.refLabel, ref.fields, ref.values, { edge: 'desk', cls: 'desk' }) +
        '<h3 class="sub">' + esc(m.candTitle) + '</h3><div class="cands">';
      a.candidates.forEach(function (c, k) {
        var n = k + a.numberingStartsAt;
        var diffs = t.tried === n && !t.done ? E.checkCandidate(v.id, n).diffs : null;
        var hidden = m.hiddenRow ? (t.done && n === a.correctCandidate ? m.hiddenValue : null) : undefined;
        html += '<div class="cand" data-cand="' + n + '">' + cardHtml(m, '候補' + n, a.fields, c, { edge: 'c' + n, flip: true, hidden: hidden, diffs: diffs, cmpFields: ref.fields }) +
          (t.done ? '' : '<button type="button" class="secondary" data-pick="' + n + '">候補' + dv(n) + 'を照合する</button>') + '</div>';
      });
      html += '</div><div id="feedback" class="feedback" role="status" aria-live="polite"></div>';
      if (t.done) {
        html += '<div class="result"><h3>照合結果</h3><p>候補' + dv(a.correctCandidate) + 'の' + ref.fields.map(dv).join('・') + 'が' + dv(m.refLabel) + 'と一致する。</p>' +
          '<p class="big-sig">' + esc(a.reveal) + '</p><p class="small">' + esc(m.resultNote) + '</p>' +
          '<button type="button" class="primary big" id="goBtn">次へ</button></div>';
      } else {
        html += hintBlock(v, { html: '候補' + dv(a.correctCandidate) + '（' + correctVals.map(dv).join('・') + '）。' }) +
          '<p class="skip-line">照合を省略しても、同じ結果と証拠が手に入ります。<button type="button" class="secondary" id="skipBtn">' + esc(a.skipLabel) + '</button></p>';
      }
      wrap(v, html);
      if (t.tried && !t.done) {
        var d = E.checkCandidate(v.id, t.tried).diffs;
        feedback('<span class="mark" aria-hidden="true">✕</span>候補' + dv(t.tried) + 'は' + dv(m.refLabel) + 'と違います：' + d.map(function (x) { return dv(x.field) + '（' + dv(m.refLabel) + ' ' + dv(x.expected) + '／候補 ' + dv(x.actual) + '）'; }).join('、') +
          '。<span class="row"><button type="button" class="secondary" id="retryBtn">もう一度選ぶ</button><button type="button" class="secondary" id="readResultBtn">' + esc(a.skipLabel) + '</button></span>', 'ng');
        $('#retryBtn').addEventListener('click', function () { t.tried = null; draw(); focusFirst('[data-pick]'); });
        $('#readResultBtn').addEventListener('click', function () { t.done = true; t.skipped = true; draw(); focusFirst('.result h3'); });
      }
      $$('[data-pick]').forEach(function (b) {
        b.addEventListener('click', function () {
          var n = +b.dataset.pick;
          if (E.checkCandidate(v.id, n).correct) { t.done = true; t.skipped = false; t.tried = null; draw(); focusFirst('.result h3'); }
          else { state.attempts[v.id] = (state.attempts[v.id] || 0) + 1; save(); t.tried = n; draw(); focusFirst('#feedback'); }
        });
      });
      if ($('#skipBtn')) $('#skipBtn').addEventListener('click', function () { t.done = true; t.skipped = true; draw(); focusFirst('.result h3'); });
      if ($('#goBtn')) $('#goBtn').addEventListener('click', function () {
        this.disabled = true;
        act(v, t.skipped ? { skipped: true } : { candidate: a.correctCandidate });
      });
      bindHints(v, draw);
    };
    draw();
  }

  // ---- 戸の絵を左右に返して重ねる ----
  function actOverlay(v) {
    var a = v.action, t = tmp(v), O = P.overlay[v.id];
    function mirror(x) { return { left: x.right, center: x.center, right: x.left }; }
    function describe(x) { return '左に' + x.left + '、中央に' + x.center + '、右に' + x.right; }
    var draw = function () {
      var back = t.flipped ? mirror(a.visuals.back) : a.visuals.back;
      var html = '<h2 class="act-title tts">戸の絵を重ねる</h2>' + (a.optional ? '<p class="tag-optional">任意の謎</p>' : '') +
        '<p class="lead tts">' + esc(O.lead) + '</p>' +
        '<div class="door-pair">' +
        '<figure><svg viewBox="0 0 160 176" role="img" aria-label="表の絵：' + esc(describe(a.visuals.front)) + '">' + O.draw(a.visuals.front) + '</svg><figcaption><strong>表の絵</strong><br>' + esc(describe(a.visuals.front)) + '</figcaption></figure>' +
        '<figure><svg viewBox="0 0 160 176" role="img" aria-label="裏の絵' + (t.flipped ? '（左右に返した）' : '') + '：' + esc(describe(back)) + '">' + O.draw(back) + '</svg><figcaption><strong>裏の絵' + (t.flipped ? '（左右に返した）' : '') + '</strong><br>' + esc(describe(back)) + '</figcaption></figure>' +
        '</div>' +
        '<p class="small">上下（敷居と鴨居）の向きはどちらも同じ。' + esc(a.transform) + '</p>' +
        '<div class="row"><button type="button" class="secondary" id="flipBtn" aria-pressed="' + !!t.flipped + '">' + (t.flipped ? '裏の絵を元に戻す' : '裏の絵を左右に返す') + '</button>' +
        '<button type="button" class="secondary" id="stackBtn" aria-pressed="' + !!t.stacked + '">' + (t.stacked ? '重ねるのをやめる' : '表に重ねる') + '</button></div>';
      if (t.stacked) {
        var same = ['left', 'center', 'right'].filter(function (k) { return a.visuals.front[k] === back[k]; }).length;
        html += '<figure class="door-stack"><svg viewBox="0 0 160 176" role="img" aria-label="重ねた絵：' + (same === 3 ? '三日月の傷と割れた木目と穴が、それぞれ一つずつ重なる' : '三日月の傷と割れた木目が重ならず、別々の位置に二つずつ見える') + '">' +
          O.draw(a.visuals.front) + '<g opacity="0.55">' + O.draw(back) + '</g></svg>' +
          '<figcaption>重ねた結果：' + (same === 3 ? '三日月の傷・割れた木目・穴が、それぞれ一つずつ重なった。' : '穴は重なるが、三日月の傷と割れた木目は左右で食い違い、二つずつ見える。') + '</figcaption></figure>';
      }
      html += '<p class="question tts">' + esc(a.question) + '</p><div class="options" role="group" aria-label="' + esc(a.question) + '">' +
        a.options.map(function (o, i) { return '<button type="button" class="opt" data-ov="' + i + '"><span class="num" aria-hidden="true">' + (i + 1) + '</span>' + esc(o) + '</button>'; }).join('') + '</div>' +
        '<div id="feedback" class="feedback" role="status" aria-live="polite"></div>' +
        (t.solved ? '<button type="button" class="primary big" id="goBtn">次へ</button>' : '') +
        hintBlock(v, { html: '「' + dv(a.correct) + '」。裏を左右に返すと三日月と木目が重なる。' }) +
        (a.optional && !t.solved ? '<p class="skip-line">この謎は省略できます。<button type="button" class="secondary" id="skipBtn">' + esc(a.skipLabel) + '</button></p>' : '');
      wrap(v, html);
      if (t.solved) feedback('<span class="mark" aria-hidden="true">◎</span>' + esc(a.correct) + '。', 'ok');
      else if (t.wrong) feedback('<span class="mark" aria-hidden="true">✕</span>まだ重ね方が違うようです。裏の絵を左右に返してから重ねてみましょう。', 'ng');
      $('#flipBtn').addEventListener('click', function () { t.flipped = !t.flipped; draw(); focusFirst('#flipBtn'); });
      $('#stackBtn').addEventListener('click', function () { t.stacked = !t.stacked; draw(); focusFirst('#stackBtn'); });
      $$('[data-ov]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (t.solved) return;
          if (a.options[+b.dataset.ov] === a.correct) { t.solved = true; t.wrong = false; } else t.wrong = true;
          draw(); focusFirst('#goBtn', '#feedback');
        });
      });
      if ($('#goBtn')) $('#goBtn').addEventListener('click', function () { this.disabled = true; act(v, { option: a.correct }); });
      if ($('#skipBtn')) $('#skipBtn').addEventListener('click', function () { act(v, { skipped: true }); });
      bindHints(v, draw);
    };
    draw();
  }

  // ---- 選択 ----
  function actChoice(v) {
    var a = v.action, t = tmp(v);
    var keys = a.order || Object.keys(a.options);
    var draw = function () {
      var recap = P.choiceRecap && P.choiceRecap[v.id];
      var recapRows = recap ? recap.paragraphs.map(String).map(seenUnitsOf).reduce(function (x, y) { return x.concat(y); }, []) : [];
      wrap(v, '<h2 class="act-title">選択</h2>' +
        (recapRows.length ? '<details class="recap"><summary>' + esc(recap.title) + '</summary><div class="recap-body">' +
          recapRows.map(function (u) { return logRow(u); }).join('') + '</div></details>' : '') +
        '<p class="question tts">' + esc(a.question) + '</p>' +
        '<div class="options" role="radiogroup" aria-label="' + esc(a.question) + '">' + keys.map(function (k) {
          var on = t.sel === k;
          return '<button type="button" class="opt choice' + (on ? ' selected' : '') + '" role="radio" aria-checked="' + on + '" data-choice="' + esc(k) + '">' +
            '<span class="num" aria-hidden="true">' + (on ? '●' : '○') + '</span><span class="tts">' + esc(a.options[k]) + '</span></button>';
        }).join('') + '</div>' +
        '<button type="button" class="primary big" id="decideBtn"' + (t.sel ? '' : ' disabled') + '>これで決める</button>' +
        '<p class="small">選んだ方の場面だけを読みます。この選択に正解はありません。謎の正誤や歩いた量では結果は変わりません。</p>');
      $$('[data-choice]').forEach(function (b) { b.addEventListener('click', function () { t.sel = b.dataset.choice; draw(); focusFirst('[data-choice="' + t.sel + '"]'); }); });
      $('#decideBtn').addEventListener('click', function () { if (!t.sel) return; this.disabled = true; act(v, { option: t.sel }); });
    };
    draw();
  }

  // ---- 二つの記録 ----
  function actEvidencePair(v) {
    var a = v.action;
    wrap(v, '<h2 class="act-title tts">' + esc(a.prompt) + '</h2><p class="lead tts">古い台帳の別紙。よく似た札が二つある。</p><div class="pair">' +
      a.items.map(function (it) {
        var sealed = it.playable === false;
        return '<div class="pair-card' + (sealed ? ' sealed' : '') + '"><span class="pair-icon" aria-hidden="true">' + (sealed ? '🔒' : '📄') + '</span>' +
          '<h3>' + esc(it.label) + '</h3><p class="status-tag">' + esc(it.status) + '</p>' +
          '<button type="button" class="secondary" data-pair="' + it.id + '">' + (sealed ? '開ける' : '所在を確かめる') + '</button></div>';
      }).join('') + '</div><div id="feedback" class="feedback" role="status" aria-live="polite"></div>' +
      '<button type="button" class="primary big" id="goBtn">証拠帳に記録して進む</button>');
    $$('[data-pair]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.pair === 'sealed05') feedback('<span class="mark" aria-hidden="true">🔒</span>この封は開けません。誠が頼んだとおり、封を守ります。', '');
        else feedback('別紙は映写室に預けられている。ここで分かるのは目録と所在だけだ。', '');
      });
    });
    $('#goBtn').addEventListener('click', function () { this.disabled = true; act(v, {}); });
  }

  // ---- 推理 ----
  function actDeduce(v) {
    var a = v.action, t = tmp(v);
    if (!t.ans) t.ans = [];
    var draw = function () {
      wrap(v, '<h2 class="act-title tts">真相の整理</h2>' +
        '<p class="lead tts">証拠帳の手がかりから推理できます（任意）。今日の手がかりと二十年前の手がかりを分けて考えましょう。</p>' +
        '<button type="button" class="secondary" data-open-panel="evidence">証拠帳を見直す</button>' +
        a.questions.map(function (q, qi) {
          return '<fieldset class="deduce"><legend><span class="era">' + esc(P.deduceLabels[qi]) + '</span>' + esc(q.question) + '</legend><div class="options" role="radiogroup">' +
            q.options.map(function (o) {
              var on = t.ans[qi] === o;
              return '<button type="button" class="opt choice' + (on ? ' selected' : '') + '" role="radio" aria-checked="' + on + '" data-q="' + qi + '" data-a="' + esc(o) + '"><span class="num" aria-hidden="true">' + (on ? '●' : '○') + '</span>' + esc(o) + '</button>';
            }).join('') + '</div></fieldset>';
        }).join('') +
        '<div class="row"><button type="button" class="primary" id="deduceBtn"' + (t.ans.filter(Boolean).length === a.questions.length ? '' : ' disabled') + '>推理を記録する</button>' +
        '<button type="button" class="secondary" id="skipBtn">' + esc(a.skipLabel) + '</button></div>' +
        '<p class="small">推理の正誤は物語の進み方や結末に影響しません。答えは続きの場面で確かめられます。</p>');
      $$('[data-q]').forEach(function (b) { b.addEventListener('click', function () { t.ans[+b.dataset.q] = b.dataset.a; draw(); focusFirst('[data-q="' + b.dataset.q + '"][aria-checked=true]'); }); });
      $('#deduceBtn').addEventListener('click', function () { this.disabled = true; act(v, { answers: t.ans.slice() }); notify('推理を記録しました。続きの場面で確かめましょう。'); });
      $('#skipBtn').addEventListener('click', function () { act(v, { skipped: true }); });
    };
    draw();
  }

  // ---- 本文の途中で一度だけ案内する任意の問い（お台場の写真・紙）。見送り・正答後は同じ段落の先頭から続ける ----
  function actDeduction(v) {
    var a = v.action, t = tmp(v);
    var draw = function () {
      wrap(v, '<h2 class="act-title tts">任意の問い</h2><p class="tag-optional">任意。見送っても物語の進み方は変わりません</p>' +
        '<div class="clue"><span class="clue-label">問い</span><p class="tts">' + esc(a.clue) + '</p></div>' +
        (a.givens.length ? '<ul class="givens">' + a.givens.map(function (g) { return '<li class="tts">' + esc(g) + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="options" role="group" aria-label="' + esc(a.clue) + '">' + a.options.map(function (o, i) {
          return '<button type="button" class="opt" data-dq="' + i + '"' + (t.solved ? ' disabled' : '') + '><span class="num" aria-hidden="true">' + (i + 1) + '</span><span>' + esc(o) + '</span></button>';
        }).join('') + '</div>' +
        '<div id="feedback" class="feedback" role="status" aria-live="polite"></div>' +
        (t.solved ? '<div class="result"><h3>答え</h3><p>' + esc(a.solution) + '</p><button type="button" class="primary big" id="goBtn">続きを読む</button></div>'
          : hintBlock(v, a.solution) + '<p class="skip-line">この問いは見送れます。<button type="button" class="secondary" id="skipBtn">見送って続きを読む</button></p>'));
      if (t.wrong && !t.solved) feedback('<span class="mark" aria-hidden="true">✕</span>まだ言い切れないようです。ヒントを手がかりに選び直してください。', 'ng');
      $$('[data-dq]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (t.solved) return;
          if (a.options[+b.dataset.dq] === a.correct) { t.solved = true; t.wrong = false; }
          else {
            t.wrong = true; state.attempts[v.id] = (state.attempts[v.id] || 0) + 1;
            var H = hintsOf(v), lv = state.hints[v.id] || 0; if (lv < H.length) state.hints[v.id] = lv + 1;
            save();
          }
          draw(); focusFirst('#goBtn', '#feedback');
        });
      });
      if ($('#goBtn')) $('#goBtn').addEventListener('click', function () { this.disabled = true; act(v, { option: a.correct }); });
      if ($('#skipBtn')) $('#skipBtn').addEventListener('click', function () { act(v, { skipped: true }); });
      bindHints(v, draw);
    };
    draw();
  }

  // ---- しおり（お台場の任意の謎）。正解するとおまけの会話を読める ----
  function actTextAnswer(v) {
    var a = v.action, t = tmp(v);
    var draw = function () {
      var flip = !!t.flipped;
      wrap(v, '<h2 class="act-title tts">' + esc(a.title) + '</h2><p class="tag-optional">任意の謎。見送っても結末は変わりません</p>' +
        a.givens.map(function (g, i) { return '<p class="' + (i ? 'given' : 'lead') + ' tts">' + esc(g) + '</p>'; }).join('') +
        '<div class="bookmarks"><figure>' + P.bookmarkSvg(1, false) + '<figcaption>一枚目</figcaption></figure>' +
        '<figure>' + P.bookmarkSvg(2, flip) + '<figcaption>二枚目' + (flip ? '（裏から見た向き）' : '') + '</figcaption></figure></div>' +
        '<div class="row"><button type="button" class="secondary" id="flipBtn" aria-pressed="' + flip + '">' + (flip ? '二枚目を表に戻す' : '二枚目を裏返す') + '</button></div>' +
        '<label for="ansIn" class="field-label">しおりの文字をつなぐと（ひらがな）</label>' +
        '<div class="row"><input id="ansIn" autocomplete="off" spellcheck="false" lang="ja" value="' + esc(t.text || '') + '"><button type="button" class="primary" id="ansBtn">確かめる</button></div>' +
        '<div id="feedback" class="feedback" role="status" aria-live="polite"></div>' +
        hintBlock(v, a.solution) +
        '<p class="skip-line">この謎は見送れます。<button type="button" class="secondary" id="skipBtn">見送って先へ進む</button></p>');
      if (t.wrong) feedback('<span class="mark" aria-hidden="true">✕</span>「' + esc(t.text || '') + '」ではないようです。ヒントを見て、しおりの向きを確かめてください。', 'ng');
      $('#flipBtn').addEventListener('click', function () { t.text = $('#ansIn').value; t.flipped = !t.flipped; draw(); focusFirst('#flipBtn'); });
      var check = function () {
        t.text = $('#ansIn').value;
        if (!E.normalizeAnswer(t.text)) return;
        if (E.checkTextAnswer(v.id, t.text)) { act(v, { text: t.text }); notify(['「', a.answer, '」。おまけの会話を読めます。']); return; }
        t.wrong = true; state.attempts[v.id] = (state.attempts[v.id] || 0) + 1; save(); draw(); focusFirst('#ansIn');
      };
      $('#ansBtn').addEventListener('click', check);
      $('#ansIn').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) check(); });
      $('#skipBtn').addEventListener('click', function () { act(v, { skipped: true }); });
      bindHints(v, function () { t.text = $('#ansIn') ? $('#ansIn').value : t.text; draw(); });
    };
    draw();
  }

  // ---------------- クリア ----------------
  function renderFinished(v) {
    var rec = state.record;
    var total = E.endings.length;
    var unread = E.endings.filter(function (k) { return rec.endingsRead.indexOf(k) < 0; }).length;
    var done = E.extras.filter(function (x) { return state.extras.done[x.id]; });
    var framed = false; try { framed = window.top !== window.self; } catch (e) { framed = true; }
    var shareUrl = VENUE.baseUrl || (!framed && /^https?:/.test(location.protocol) ? location.origin + location.pathname : '');
    var text = P.shareText + (shareUrl ? '\n' + shareUrl : '');
    main.innerHTML = '<section class="finished" data-view="finished" data-ending="' + esc(v.ending) + '">' +
      '<p class="eyebrow">クリア　『' + dv(STORY.title) + '』</p><h2>' + esc(WK.endingTitle(v.ending)) + '</h2><p>あなたが選んで、最後まで読んだ結末です。</p>' +
      '<h3>読んだ結末</h3><ul>' + rec.endingsRead.map(function (k) { return '<li>' + esc(WK.endingTitle(k)) + '</li>'; }).join('') + '</ul>' +
      (unread ? '<p class="small">まだ読んでいない結末があと' + dv(unread) + 'つあります。</p>' : '<p class="small">' + dv(total) + 'つの結末をすべて読みました。</p>') +
      '<h3>読み終えた寄り道会話（' + dv(done.length) + '／' + dv(E.extras.length) + '）</h3>' +
      (done.length ? '<ul>' + done.map(function (x) { return '<li>' + esc(x.title) + '</li>'; }).join('') + '</ul>' : '<p class="small">寄り道会話は、上の「寄り道」から読めます。</p>') +
      '<h3>集めた証拠（' + dv(state.evidence.length) + '）</h3><ul>' + state.evidence.map(function (id) { return '<li>' + esc(WK.evTitle(id)) + '</li>'; }).join('') + '</ul>' +
      '<h3>感想を共有する（任意）</h3><p class="small">共有する文はこのとおりです。結末や選択、位置は入りません。</p>' +
      // 共有する文もふりがな付きで見せる（コピー・共有には平文を使う）
      '<p id="shareText" class="share-text" data-plain="' + esc(text) + '">' + esc(P.shareText) + (shareUrl ? '<br><span data-no-ruby>' + esc(shareUrl) + '</span>' : '') + '</p>' +
      '<div class="row"><button type="button" class="secondary" id="copyBtn">文をコピー</button>' + (navigator.share && !framed ? '<button type="button" class="secondary" id="shareBtn">共有する</button>' : '') + '</div>' +
      '<div class="home-actions"><button type="button" class="primary" id="replayBtn">最後の選択から別の結末を読む</button>' +
      '<button type="button" class="secondary" id="restartBtn">最初から遊ぶ</button>' +
      '<button type="button" class="secondary" id="homeBtn">作品選択へ</button></div></section>';
    $('#copyBtn').addEventListener('click', function () {
      var ok = function () { notify('共有する文をコピーしました。'); };
      var fallback = function () {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'offscreen';
        document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* 何もしない */ } document.body.removeChild(ta); ok();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
      else fallback();
    });
    if ($('#shareBtn')) $('#shareBtn').addEventListener('click', function () { navigator.share({ text: P.shareText, url: shareUrl || undefined }).catch(function () {}); });
    $('#replayBtn').addEventListener('click', function () {
      // 結末を選び直す：相関図・字引きも最後の選択の直前へ戻す（読んだ結末の情報を今の周回に持ち込まない）
      if (E.replayFromLastChoice(state) && KN && KN.ready(state, CUR)) { try { KN.rewind(state, CUR); } catch (e) { /* 区切りのない旧データはそのまま */ } }
      ui = {}; save(); renderPlay();
    });
    $('#restartBtn').addEventListener('click', function () {
      askConfirm(['『', STORY.title, '』を最初から遊びますか？　この作品の今の進行は消えます。読んだ結末の記録と、ほかの作品の進行は残ります。'], '最初から遊ぶ')
        .then(function (yes) { if (yes) startNew(CUR, state.mode); });
    });
    $('#homeBtn').addEventListener('click', function () { location.hash = '#home'; });
  }

  // ================= 証拠帳 =================
  function evImage(id) { var m = (REF.evidenceImages || {})[CUR] || {}; return m[id] || null; }
  // 証拠の詳細。standalone のときだけ見出しを付ける（一覧では見出しは開閉の行にある）
  function evidenceCard(id, opt) {
    opt = opt || {};
    var d = P.evidence[id] || {}, era = d.era || '';
    var h = '<article class="ev" data-ev="' + esc(id) + '">';
    if (opt.standalone) h += '<header>' + (era ? '<span class="era era-' + (era === '今日' ? 'today' : 'past') + '">【' + dv(era) + '】</span>' : '') + '<h3>' + esc(WK.evTitle(id)) + '</h3>' +
      (d.status ? '<span class="status-tag">' + esc(d.status) + '</span>' : '') + '</header>';
    else if (era || d.status) h += '<p class="ev-meta">' + (era ? '<span class="era era-' + (era === '今日' ? 'today' : 'past') + '">【' + dv(era) + '】</span>' : '') + (d.status ? '<span class="status-tag">' + esc(d.status) + '</span>' : '') + '</p>';
    if (WK.graph && STORY.evidence[id]) h += '<p class="ev-text">' + esc(STORY.evidence[id].body) + '</p>';
    if (d.ticket) h += ticketHtml(d.ticket.title, d.ticket.values, { edge: d.ticket.edge, flip: d.ticket.edge !== 'desk', cls: d.ticket.edge === 'desk' ? 'desk' : '', sig: d.ticket.sig });
    if (d.rows) h += '<table>' + d.rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>';
    var m = E.milestones.filter(function (x) { return x.id === id; })[0];
    if (m && m.refs && state) {
      var rows = m.refs.map(seenUnitsOf).reduce(function (a, b) { return a.concat(b); }, []);
      if (rows.length) h += '<div class="ev-refs"><p class="small">読んだ本文から</p>' + rows.map(function (u) { return logRow(u, { ctx: 'evidence' }); }).join('') +
        '<button type="button" class="secondary mini" data-ref-para="' + esc(rows[rows.length - 1].para) + '">読み返しで前後を読む</button></div>';
    }
    if (d.note) h += '<p class="ev-note">' + esc(d.note) + '</p>';
    if (d.sealed) h += '<button type="button" class="secondary" disabled>再生できません（封印）</button>';
    if (d.seeAlso && state && state.evidence.indexOf(d.seeAlso.id) >= 0) h += '<p class="ev-note">' + esc(d.seeAlso.text) + '</p>';
    return h + '</article>';
  }
  // 一覧：証拠ごとに、左に絵・右にタイトルの一行。最初はすべて閉じる。行のどこを押しても一度だけ開閉する（details/summary）
  function evRow(id, title, body, img) {
    var open = ui.evOpen && ui.evOpen[id];
    return '<details class="evidence-item" data-ev-row="' + esc(id) + '"' + (open ? ' open' : '') + '><summary>' +
      (img ? '<img src="' + esc(img) + '" alt="" width="48" height="48">' : '<span class="ev-noimg" aria-hidden="true"></span>') +
      '<span class="ev-title">' + esc(title) + '</span><span class="chevron" aria-hidden="true"></span></summary>' +
      '<div class="evidence-body">' + body + '</div></details>';
  }
  function evidencePanel() {
    var has = state.evidence.length || state.deduce;
    if (!has) return '<p>まだ証拠はありません。</p>';
    var h = '<p class="small">' + dv(P.eraLegend) + '　行を押すと詳しく読めます。もう一度押すと閉じます。</p><div class="ev-list">';
    h += state.evidence.map(function (id) { return evRow(id, WK.evTitle(id), evidenceCard(id), evImage(id)); }).join('');
    if (state.deduce) {
      var qs = STORY.actions.deduce.questions, body = '<article class="ev">';
      if (state.deduce.skipped) body += '<p>推理は省略して、続きで確かめました。</p>';
      else body += '<ul>' + qs.map(function (q, i) {
        var mine = state.deduce.answers[i];
        var confirmed = state.flags.confessionConfirmed;
        return '<li><span class="era">' + esc(P.deduceLabels[i]) + '</span>' + dv(q.question) + '：' + dv(mine || '―') +
          (confirmed ? '<br><span class="small">続きの場面で確かめた答え：' + dv(q.correct) + (mine === q.correct ? '（一致）' : '') + '</span>' : '<br><span class="small">まだ確かめていません。</span>') + '</li>';
      }).join('') + '</ul>';
      body += '</article>';
      h += evRow('deductionMemo', 'あなたの推理メモ', body, evImage('deductionMemo'));
    }
    return h + '</div>';
  }

  // ================= 読み返し（章ごと） =================
  // このプレイで実際に画面に出した枠だけを、章 → 場面（小見出し）→ 本文の順にまとめる
  function backlogGroups() {
    var groups = {}, order = [];
    state.seen.forEach(function (e) {
      var para = e[0], beat = e[1], ctx = e[2] || '';
      var ch = E.chapterOf(para, ctx);
      if (!ch) return;
      var g = groups[ch];
      if (!g) { g = groups[ch] = { id: ch, sections: [], secMap: {}, extras: [], extraMap: {} }; order.push(ch); }
      var u = para.charAt(0) === '#' ? { para: para, beat: 0, kind: 'title', label: '', text: E.subTitle(para.slice(1)) || E.chapterTitle(ch), synthetic: true }
        : E.unitsOf(para).filter(function (x) { return x.beat === beat; })[0];
      if (!u) return;
      if (ctx.indexOf('x:') === 0) {
        var xid = ctx.slice(2), xg = g.extraMap[xid];
        if (!xg) { xg = g.extraMap[xid] = { id: xid, title: (E.extraById(xid) || {}).title || '', units: [] }; g.extras.push(xg); }
        xg.units.push(u); return;
      }
      var sub = E.subOf(para, ctx) || '', sec = g.secMap[sub];
      if (!sec) { sec = g.secMap[sub] = { sub: sub, units: [] }; g.sections.push(sec); }
      sec.units.push(u);
    });
    // 章の並びは作品の章の順（同じ章番号でも作品ごとに別）
    var rank = {}; E.chapters.forEach(function (c, i) { rank[c.id] = i; });
    return order.sort(function (a, b) { return rank[a] - rank[b]; }).map(function (id) { return groups[id]; });
  }
  function backlogPanel(arg) {
    var groups = backlogGroups();
    if (!groups.length) return '<p>まだ読んだ本文はありません。</p>';
    var v = E.view(state);
    var openCh = null;
    if (arg && arg.para) openCh = E.chapterOf(arg.para, arg.ctx || null);
    if (!openCh) openCh = (v && v.type === 'unit' ? v.chapter : null) || E.lastChapter(state) || groups[groups.length - 1].id;
    if (ui.blOpen) openCh = null;
    var h = '<p class="small">このプレイで読んだ本文です。章の見出しを押すと開きます。</p>';
    groups.forEach(function (g) {
      var title = E.chapterTitle(g.id);
      var open = ui.blOpen ? !!ui.blOpen[g.id] : g.id === openCh;
      h += '<details class="bl-ch" data-ch="' + esc(g.id) + '"' + (open ? ' open' : '') + '><summary><span class="bl-title">' + esc(title) + '</span><span class="chevron" aria-hidden="true"></span></summary><div class="bl-body">';
      g.sections.forEach(function (sec) {
        if (sec.sub) h += '<h4 class="bl-sub">' + esc(titleText(E.subTitle(sec.sub))) + '</h4>';
        sec.units.forEach(function (u) {
          // 章や小見出しと同じ見出しは重ねて出さない
          if (u.kind === 'title') {
            var t = titleText(u.text);
            if (t === title || t === titleText(E.subTitle(sec.sub)) || u.synthetic) return;
          }
          h += logRow(u);
        });
      });
      if (g.extras.length) {
        h += '<h4 class="bl-sub bl-extra">寄り道</h4>';
        g.extras.forEach(function (x) { h += '<h5 class="bl-extra-title">' + esc(x.title) + '</h5>' + x.units.map(function (u) { return logRow(u); }).join(''); });
      }
      h += '</div></details>';
    });
    return h;
  }

  // ================= 寄り道会話 =================
  function extraStatus(id) {
    var ex = state.extras;
    if (ex.done[id]) return '読み終えた';
    if (ex.pos[id]) return '途中まで';
    if (ex.opened[id]) return '開いたことがある';
    if (ex.notified[id]) return '新着';
    return '未読';
  }
  function extrasPanel(openId) {
    if (openId) {
      var x = E.extraById(openId);
      return '<div class="extra-read" data-extra="' + esc(x.id) + '"><h3 tabindex="-1">' + esc(x.title) + '</h3>' +
        '<div class="vn-host page vn" data-view="extra">' + RD.frameHtml() + '</div>' +
        '<div class="modes extra-modes" role="radiogroup" aria-label="読み方">' +
        '<button type="button" role="radio" aria-checked="false" data-read-mode="tap"><span class="mode-how">タップで文字送り</span><span class="mode-sound">（音なし）</span></button>' +
        '<button type="button" role="radio" aria-checked="false" data-read-mode="tapvoice"><span class="mode-how">タップで文字送り</span><span class="mode-sound">（音あり）</span></button>' +
        '<button type="button" role="radio" aria-checked="false" data-read-mode="text"><span class="mode-how">自動で文字送り</span><span class="mode-sound">（音なし）</span></button>' +
        '<button type="button" role="radio" aria-checked="false" data-read-mode="voice"><span class="mode-how">自動で文字送り</span><span class="mode-sound">（音あり）</span></button></div>' +
        '<div class="extra-bar"><button type="button" class="secondary" data-extra-back>一覧に戻る</button>' +
        '<button type="button" class="pause" data-pause-toggle hidden>一時停止</button>' +
        '<button type="button" class="primary next" data-extra-next>次へ</button></div></div>';
    }
    var avail = E.extrasAvailable(state);
    var hidden = E.extras.length - avail.length;
    var h = '<p class="small">歩いた距離・歩数・場所で一度だけ届く短い会話です。条件を満たさなくても、物語が進めばここから読めます。途中で閉じても、続きから読めます。</p>';
    if (state.mode === 'field' && (stepStatus === 'unsupported' || stepStatus === 'denied' || stepStatus === 'nodata')) h += '<p class="warn">歩数を計測できません。会話は一覧で読めます。</p>';
    h += avail.length ? '<ul class="extras">' + avail.map(function (x) {
      var st = extraStatus(x.id);
      var label = st === '読み終えた' ? 'もう一度読む' : st === '途中まで' ? '続きを読む' : '読む';
      return '<li><div><strong>' + esc(x.title) + '</strong> <span class="status-tag' + (st === '新着' ? ' new' : '') + '">' + st + '</span><p class="small">' + esc(P.extrasCondition[x.id] || '') + '</p></div>' +
        '<button type="button" class="secondary" data-extra-open="' + esc(x.id) + '">' + label + '</button></li>';
    }).join('') + '</ul>' : '<p>まだ読める会話はありません。</p>';
    if (hidden) h += '<p class="small">まだ開いていない会話：' + dv(hidden) + '件（物語を進めると現れます）</p>';
    return h;
  }
  function mountExtra(id) {
    var host = $('#panelBody .vn-host');
    if (!host) return;
    extraCtl = RD.mount(host, RDR, { onAdvance: function () { extraAdvance(id); } });
    showExtra(id);
  }
  function showExtra(id) {
    var xv = E.extraView(state, id);
    if (!xv || !extraCtl) return;
    if (KN && KN.ready(state, CUR) && KN.shown(state, CUR, xv.unit.para, xv.unit.beat)) save();
    $('#panelBody .vn-host').dataset.key = xv.key;
    extraCtl.show(xv.unit, { html: unitHtml(xv.unit) + (xv.done && xv.last ? '<p class="extra-end" data-no-advance>この会話はここまでです。</p>' : '') });
    pageClockReset('x:' + id + ':' + xv.key);
    var nb = $('[data-extra-next]');
    if (nb) { nb.textContent = xv.last ? (xv.done ? '読み終えました' : '会話を読み終える') : '次へ'; nb.disabled = !!(xv.last && xv.done); nb.dataset.key = xv.key; }
    updateModeUI();
  }
  function extraAdvance(id) {
    var now = Date.now();
    if (now - (ui.lastExtraNext || 0) < 250) return;
    ui.lastExtraNext = now;
    var xv = E.extraView(state, id), nb = $('[data-extra-next]');
    if (!xv || (nb && nb.dataset.key && nb.dataset.key !== xv.key)) return;
    if (extraCtl && extraCtl.hasMore()) { extraCtl.nextPage(); return; }
    clearStepTimer();
    if (player && player.status() !== 'manual') player.stop();
    var r = E.extraNext(state, id, xv.key);
    if (r.ok) { save(); updateBadge(); }
    showExtra(id);
    conduct();
  }
  function updateBadge() {
    if (!state) return;
    var n = E.extras.filter(function (x) { return state.extras.notified[x.id] && !state.extras.opened[x.id]; }).length;
    var b = $('#extrasBadge');
    b.hidden = !n; b.textContent = n ? String(n) : '';
    $('#extrasBtn').setAttribute('aria-label', '寄り道会話' + (n ? '（新着' + n + '件）' : ''));
  }
  function maybeShowExtraNotice() {
    var box = $('#extraNotice');
    if (!state || route().name !== 'play') { box.hidden = true; return; }
    var v = E.view(state);
    // 本編の操作中（到着・選択など）は表示しない。本文を読んでいる画面でだけ知らせる
    if (!v || v.type !== 'unit' || panel) { box.hidden = true; return; }
    var id = state.extras.queue[0];
    if (!id) { box.hidden = true; return; }
    var x = E.extraById(id);
    box.innerHTML = '<p>寄り道会話「' + esc(x.title) + '」が届きました。立ち止まったら読めます。</p>' +
      '<div class="row"><button type="button" class="secondary" data-notice-read="' + esc(id) + '">読む</button><button type="button" class="secondary" data-notice-later="' + esc(id) + '">あとで</button></div>';
    box.hidden = false;
  }
  function currentDistances() {
    var d = {};
    if (state.mode === 'virtual') {
      var p = virtualPos();
      Object.keys(P.virtualSpots).forEach(function (id) { var s = P.virtualSpots[id]; d[id] = Math.hypot(p.x - s.x, p.y - s.y); });
    } else if (lastFix && Date.now() - lastFixAt < 60000 && lastFix.acc <= VENUE.gps.accuracyMax) {
      VC.spotsOf(VENUE).forEach(function (id) { var s = VENUE.spots[id]; if (typeof s.lat === 'number') d[id] = SENS.haversine(lastFix, s); });
    }
    return d;
  }
  function checkExtras() {
    if (!state) return;
    var fired = E.evaluateExtras(state, E.measures(state, state.mode, currentDistances()));
    if (fired.length) { save(); updateBadge(); maybeShowExtraNotice(); }
  }

  // ================= 仮想の移動 =================
  function virtualPos() {
    var s = E.sensorsOf(state, 'virtual');
    var start = P.virtualSpots[WK.startSpot];
    if (!s.pos) s.pos = { x: start.x, y: start.y };
    return s.pos;
  }
  function virtualMove(dx, dy) {
    var p = virtualPos(), m = Math.hypot(dx, dy);
    p.x += dx; p.y += dy;
    E.addMovement(state, 'virtual', m);
    E.addSteps(state, 'virtual', m / P.virtualStepLength);
  }
  // 目的地に向けて remain m の地点まで進む
  function virtualTravelTo(target, remain) {
    var p = virtualPos(), s = P.virtualSpots[target];
    var dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy);
    if (d > remain) { var k = (d - remain) / d; virtualMove(dx * k, dy * k); }
    checkExtras();
    save();
  }
  function virtualWalk(m) {
    var target = state.pendingArrival;
    if (target) {
      var p = virtualPos(), s = P.virtualSpots[target], d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d > 1) { var step = Math.min(m, d); virtualMove((s.x - p.x) / d * step, (s.y - p.y) / d * step); }
      else { ui.wiggle = !ui.wiggle; virtualMove(ui.wiggle ? m : -m, 0); }
    } else { ui.wiggle = !ui.wiggle; virtualMove(ui.wiggle ? m : -m, 0); }
    checkExtras(); save();
  }
  function movePanel() {
    var s = E.sensorsOf(state, state.mode);
    if (state.mode === 'virtual') {
      var target = state.pendingArrival, d = target ? Math.round(currentDistances()[target]) : null;
      return '<p class="small">仮想街歩きでは、ここで歩いた量を「仮想値」として進めます。寄り道会話の条件を試せます。実際に歩く必要はありません。</p>' +
        '<dl class="facts"><dt>行き先</dt><dd>' + (target ? dv(WK.spotName(target)) : 'まだ決まっていません') + '</dd>' +
        (target ? '<dt>行き先まで（仮想）</dt><dd data-vdist>約' + d + 'm</dd>' : '') +
        '<dt>開始からの移動（仮想）</dt><dd>' + Math.round(s.walkedTotal) + 'm</dd>' +
        '<dt>推定歩数（仮想）</dt><dd>' + dv(Math.floor(s.steps)) + '歩</dd></dl>' +
        '<div class="row"><button type="button" class="secondary" data-vmove="walk">少し歩く（+50m）</button>' +
        '<button type="button" class="secondary" data-vmove="near"' + (target ? '' : ' disabled') + '>目的地の近くへ</button></div>';
    }
    return '<p class="small">現地版の計測です。どちらも、ここで自分で開始したときだけ動きます。画面を閉じている間は計測しません。位置の履歴やセンサーの値は保存・送信しません。</p>' +
      '<h3>位置情報</h3><p id="geoStatus" class="status-line" role="status" aria-live="polite"></p>' +
      '<div class="row"><button type="button" class="secondary" id="geoStartP">' + (geo.active ? '位置情報を止める' : '位置情報を使う') + '</button></div>' +
      '<h3>推定歩数</h3><p id="stepStatus" class="status-line" role="status" aria-live="polite"></p>' +
      '<div class="row"><button type="button" class="secondary" id="stepStartP">' + (steps.active ? '歩数を止める' : '歩数を数える') + '</button></div>' +
      '<dl class="facts"><dt>開始からの移動</dt><dd>' + Math.round(s.walkedTotal) + 'm</dd><dt>推定歩数</dt><dd>' + dv(Math.floor(s.steps)) + '歩（推定。端末の歩数計とは一致しないことがあります）</dd></dl>';
  }

  // ================= 現地の計測 =================
  // 計測器は作品ごとに作り直す。作った時点の sensorToken と違う結果（遅れて届いた測位・歩数）は捨てる
  var NOOP = { active: false, start: function () {}, stop: function () {}, listen: function () {} };
  var geo = NOOP, steps = NOOP, mfilter = null, judge = null, judgeTarget = null;
  function makeSensors() {
    var tok = sensorToken;
    geo = new SENS.GeoTracker(VENUE.gps, {
      status: function (s) { if (tok !== sensorToken) return; geoStatus = s; if (s === 'denied' || s === 'unsupported' || s === 'insecure') { arrivalReady = false; } updateSensorUI(); },
      fix: function (f) { if (tok !== sensorToken) return; onFix(f); }
    });
    mfilter = new SENS.MovementFilter({ accuracyMax: VENUE.gps.accuracyMax });
    judge = new SENS.ArrivalJudge(VENUE.gps.consecutive);
    judgeTarget = null;
    steps = new SENS.StepCounter({
      status: function (s) { if (tok !== sensorToken) return; stepStatus = s; updateSensorUI(); },
      step: function (n) { if (tok !== sensorToken || !state || state.mode !== 'field') return; E.addSteps(state, 'field', n); stepSaveSoon(); }
    });
  }
  var stepTimer = null;
  function stepSaveSoon() { if (stepTimer) return; var tok = sensorToken; stepTimer = setTimeout(function () { stepTimer = null; if (tok !== sensorToken) return; checkExtras(); save(); updateSensorUI(); }, 1500); }
  function startGeo() { if (!state || state.mode !== 'field') return; if (geo.active) return; mfilter.reset(); judge.reset(); geo.start(); updateSensorUI(); }
  function stopSensors() { geo.stop(); steps.stop(); clearTimeout(stepTimer); stepTimer = null; geoStatus = 'off'; stepStatus = 'off'; arrivalReady = false; }
  function onFix(f) {
    if (!state || state.mode !== 'field') return;
    var accMax = VENUE.gps.accuracyMax;
    lastFix = f; lastFixAt = Date.now();
    geoStatus = f.acc <= accMax ? 'ok' : 'coarse';
    var moved = mfilter.feed(f);
    if (moved) E.addMovement(state, 'field', moved);
    var target = E.arrivalTarget(state) || state.pendingArrival;
    if (target !== judgeTarget) { judge.reset(); judgeTarget = target; }
    if (target) {
      var s = VENUE.spots[target];
      lastTargetDist = SENS.haversine(f, s);
      var ok = judge.feed(lastTargetDist, f.acc, accMax, s.radius || 40);
      arrivalReady = ok && E.arrivalTarget(state) === target;
    } else { lastTargetDist = null; arrivalReady = false; }
    checkExtras(); save(); updateSensorUI();
  }
  var GEO_MSG = {
    off: '位置情報はまだ使っていません。',
    waiting: '位置を測っています…',
    unsupported: 'この端末では位置情報を使えません。QRか現地コードで到着を確かめてください。',
    insecure: '位置情報は HTTPS で公開したページでだけ使えます。QRか現地コードを使ってください。',
    denied: '位置情報の利用が許可されていません。QRか現地コードで進められます。',
    timeout: '測位に時間がかかっています。掲示のQRか現地コードを使ってください。',
    unavailable: '位置を取得できません。少し場所を変えるか、QR・現地コードを使ってください。',
    stale: '古い測位を除外しました。新しい測位を待っています…',
    recheck: '画面に戻りました。位置情報の許可を確かめてから、もう一度「位置情報を使う」を押してください。'
  };
  var STEP_MSG = { off: '歩数はまだ数えていません。', waiting: '動きを待っています…', measuring: '数えています（推定歩数）。',
    unsupported: '歩数を計測できません。会話は一覧で読めます。', denied: '歩数を計測できません。会話は一覧で読めます。', nodata: '歩数を計測できません。会話は一覧で読めます。' };
  function updateSensorUI() {
    if (!VENUE) return;
    var accMax = VENUE.gps.accuracyMax;
    var msg = GEO_MSG[geoStatus];
    if (geoStatus === 'ok' || geoStatus === 'coarse') {
      msg = geoStatus === 'ok' ? ['測位中（精度 ±', String(Math.round(lastFix.acc)), 'm）'] : ['測位が粗い（±', String(Math.round(lastFix.acc)), 'm。目安は±', String(accMax), 'm以内）。屋外で少し待つか、QR・現地コードを使ってください。'];
      if (lastTargetDist != null) msg = msg.concat(['　行き先まで約', String(Math.round(lastTargetDist)), 'm']);
      if (arrivalReady) msg = msg.concat(['　到着を確認できます。']);
    }
    $$('#geoStatus').forEach(function (el) { setText(el, msg); });
    var ga = $('#geoArrive'); if (ga) ga.disabled = !arrivalReady;
    var gs = $('#geoStart'); if (gs) gs.textContent = geo.active ? '位置情報で測っています' : '位置情報を使う';
    var gp = $('#geoStartP'); if (gp) gp.textContent = geo.active ? '位置情報を止める' : '位置情報を使う';
    $$('#stepStatus').forEach(function (el) { el.textContent = STEP_MSG[stepStatus] || ''; });
    var sp = $('#stepStartP'); if (sp) sp.textContent = steps.active ? '歩数を止める' : '歩数を数える';
  }
  var resumeGeo = false, resumeSteps = false;
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && player) {
      // 戻ったとき：音声が進んだところまで本文と既読を合わせ、止まっていた自動送りを続ける
      player.restore();
      if (state && route().name === 'play' && !panel) renderPlay(true); else conduct();
    }
    if (document.hidden) {
      // 端末の読み上げ（問い・私的な録音）は一時停止。朗読の音声（MP3）は、対応する端末ではそのまま続く
      if (SPEECH.status().playing && !SPEECH.status().paused) SPEECH.pause();
      clearStepTimer();
      resumeGeo = geo.active; resumeSteps = steps.active;
      geo.stop(); steps.stop(); if (mfilter) mfilter.reset(); if (judge) judge.reset(); arrivalReady = false;
      if (state) save();
    } else {
      if (resumeGeo) {
        var restart = function () { startGeo(); };
        if (navigator.permissions && navigator.permissions.query) {
          navigator.permissions.query({ name: 'geolocation' }).then(function (p) { if (p.state === 'granted') restart(); else { geoStatus = 'recheck'; updateSensorUI(); } }, restart);
        } else restart();
      }
      if (resumeSteps) steps.listen();
      resumeGeo = resumeSteps = false;
      updateSensorUI();
    }
  });

  // ================= パネル（証拠帳・寄り道・読み返し・設定・移動） =================
  var PANEL_TITLE = { evidence: '証拠帳', extras: '寄り道会話', backlog: '読み返し', settings: '設定', move: '移動', glossary: '字引き', relations: '人物相関図' };
  function openPanel(name, trigger, arg) {
    if (!state || noticeOpen) return;
    haltSpeech(); updateTtsBtn();
    pauseAuto();       // 道具を開いている間は、音声も本編も裏で進めない（閉じたあと「再開」で続ける）
    returnFocus = trigger || document.activeElement;
    ui.scrollY = window.scrollY;
    ui.evOpen = {}; ui.blOpen = null;      // 入り直したら、初期の折りたたみ状態から
    panel = { name: name, arg: arg };
    if (!panelPushed) { history.pushState({ panel: name }, ''); panelPushed = true; }
    drawPanel();
    $('#panel').hidden = false;
    document.body.classList.add('panel-open');
    $('#extraNotice').hidden = true;
    if (!(name === 'extras' && arg)) $('#panelTitle').focus();
  }
  function drawPanel() {
    var name = panel.name;
    $('#panelTitle').textContent = name === 'move' ? (state.mode === 'virtual' ? '移動（仮想）' : '計測（現地）') : PANEL_TITLE[name];
    var body = $('#panelBody'), h = '';
    leaveExtraReading();
    if (name === 'evidence') h = evidencePanel();
    else if (name === 'extras') h = extrasPanel(panel.arg);
    else if (name === 'backlog') h = backlogPanel(panel.arg);
    else if (name === 'settings') h = settingsPanel();
    else if (name === 'move') h = movePanel();
    else if (name === 'glossary') h = glossaryPanel(panel.arg);
    else if (name === 'relations') h = relationsPanel();
    if (extraCtl) { extraCtl.destroy(); extraCtl = null; }
    body.innerHTML = h;
    body.scrollTop = 0;
    var reading = name === 'extras' && !!panel.arg;
    $('#panel').classList.toggle('vn-reading', reading);
    if (reading) mountExtra(panel.arg);
    if (name === 'backlog' && panel.arg && panel.arg.para) {
      var rows = $$('[data-para="' + panel.arg.para + '"]', body).filter(function (el) { return el.classList.contains('logrow'); });
      var target = rows[0];
      if (target) {
        var det = target.closest('details'); if (det) det.open = true;
        target.classList.add('hl'); target.setAttribute('tabindex', '-1');
        target.scrollIntoView({ block: 'center' });
      }
    }
    bindPanel();
    updateSensorUI();
  }
  function closePanel(fromPop) {
    if (!panel) return;
    leaveExtraReading();
    panel = null;
    if (extraCtl) { extraCtl.destroy(); extraCtl = null; }
    $('#panel').classList.remove('vn-reading');
    $('#panel').hidden = true;
    document.body.classList.remove('panel-open');
    if (panelPushed && !fromPop) { panelPushed = false; history.back(); } else panelPushed = false;
    ui.guardUntil = Date.now() + 350;     // 閉じた直後のタップを本文送りに数えない
    // 本文はそのまま残っているので、直前の位置とフォーカスに戻す（進行・音声は変えない）
    updateBadge();
    if (route().name === 'play' && state) {
      var v = E.view(state);
      var shown = main.querySelector('[data-view]');
      var stale = !shown || (v.type === 'unit' && shown.dataset.key !== v.key) || (v.type !== 'unit' && shown.dataset.view !== v.type) ||
        (v.type === 'act' && shown.dataset.act !== v.id);
      if (stale) renderPlay(); else { window.scrollTo(0, ui.scrollY || 0); if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true }); }
      maybeShowExtraNotice();
    }
  }
  window.addEventListener('popstate', function () { if (panel) closePanel(true); });
  // ================= 字引き・人物相関図（このプレイで読んだ枠から。未読の場面・選ばなかった結末の情報は出さない） =================
  function glossaryPanel(arg) {
    var view = knowView();
    var empty = '<p>物語に登場した言葉を、ここで振り返れます。</p>';
    if (!view) return empty;
    if (arg && arg.term) {
      var g = view.terms.filter(function (x) { return x.term === arg.term; })[0];
      if (!g) return '<p>この言葉はまだ登場していません。</p><button type="button" class="secondary" data-gl-list>字引きの一覧へ</button>';
      // 読みは語のふりがなで示す（同じ読みを二度並べない）
      var kana = function (x) { return String(x).replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }); };
      var showReading = !(R && R.hasKanji(g.term)) && kana(g.term) !== kana(g.reading);   // 「B17」のように、かなでない語だけ読みを添える
      return '<div class="gl-entry"><p class="gl-term">' + esc(g.term) + '</p>' + (showReading ? '<p class="gl-reading">' + esc(g.reading) + '</p>' : '') + '<p class="gl-def">' + esc(g.definition) + '</p></div>' +
        '<button type="button" class="secondary" data-gl-list>字引きの一覧へ</button>';
    }
    if (!view.terms.length) return empty;
    return '<p class="small">物語に出てきた言葉です。押すと意味が開きます。本文の点線の付いた言葉からも開けます。</p><ul class="wk-terms">' +
      view.terms.slice().sort(function (a, b) { return a.reading < b.reading ? -1 : a.reading > b.reading ? 1 : 0; })
        .map(function (g) { return '<li><button type="button" class="secondary" data-gl-term="' + esc(g.term) + '">' + esc(g.term) + '</button></li>'; }).join('') + '</ul>';
  }
  function relationsPanel() {
    var view = knowView();
    if (!view) return '<p>物語を読むと、人物どうしの関係がここに加わります。</p>';
    var xy = [[20, 20], [80, 20], [20, 80], [80, 80]];
    var lines = view.pairs.map(function (p) {
      var a = xy[view.actors.indexOf(p.from)], b = xy[view.actors.indexOf(p.to)];
      return a && b ? '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>' : '';
    }).join('');
    var nodes = view.actors.map(function (a, i) { return '<span class="wk-node" style="left:' + xy[i][0] + '%;top:' + xy[i][1] + '%">' + esc(a) + '</span>'; }).join('');
    // 図は見た目の手がかり。線が何を示すかは、下の人物名付きの一覧で読める（色だけで区別しない）
    var figure = '<div class="wk-graph" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none">' + lines + '</svg>' + nodes + '</div>';
    var who = '<p class="wk-actors"><span>登場人物</span>　' + view.actors.map(function (a) { return '<span>' + esc(a) + '</span>'; }).join('、') + '</p>';
    var list = view.pairs.length ? '<ul class="wk-pairs">' + view.pairs.map(function (p) {
      return '<li><h3><span>' + esc(p.from) + '</span> と <span>' + esc(p.to) + '</span></h3><ul>' + p.facts.map(function (f) { return '<li>' + esc(f.description) + '</li>'; }).join('') + '</ul></li>';
    }).join('') + '</ul>' : '<p>物語を読むと、人物どうしの関係がここに加わります。</p>';
    return figure + who + list;
  }
  function settingsPanel() {
    var a = SPEECH.availability(true);
    return '<h3>文字の大きさ</h3><div class="row" role="group" aria-label="文字の大きさ">' + ['標準', '大', '特大'].map(function (l, i) {
      return '<button type="button" class="secondary' + (settings.font === i + 1 ? ' selected' : '') + '" aria-pressed="' + (settings.font === i + 1) + '" data-font="' + (i + 1) + '">' + l + '</button>';
    }).join('') + '</div>' +
      '<h3>読み方</h3><p class="small">画面の下で選べます。「タップで文字送り（音なし）」は一枠ずつ自分で送り、音は出しません。「タップで文字送り（音あり）」は一枠ずつ自分で送り、送るたびにその枠の朗読が流れます。「自動で文字送り（音なし）」は文字の量に合わせて一枠ずつ送り、音は出しません。「自動で文字送り（音あり）」は朗読を聞きながら、読み終えた枠から次へ送ります。選択・謎・到着の確認では必ず止まり、あなたの操作を待ちます。</p>' +
      '<h3 id="rateHead">自動送りの速さ</h3><p class="small">自動で文字送り（音なし）の間と、音ありの朗読の速さに使います。</p>' +
      '<div class="row" role="group" aria-labelledby="rateHead">' + [[0.8, 'ゆっくり'], [1, 'ふつう'], [1.2, 'はやめ']].map(function (r) {
        return '<button type="button" class="secondary' + (settings.rate === r[0] ? ' selected' : '') + '" aria-pressed="' + (settings.rate === r[0]) + '" data-rate="' + r[0] + '">' + r[1] + '</button>';
      }).join('') + '</div>' +
      '<h3>端末の読み上げ</h3><p class="small">' + (a.ok ? '問いや選択の画面では、下の「読み上げ」で端末の読み上げ機能が問いを読みます（朗読の音声とは同時に鳴りません）。' : dv(a.reason) + '（朗読の音声は「音あり」の読み方で聞けます。）') + '</p>' +
      '<h3>遊び方</h3><p>' + (state.mode === 'field' ? '現地で歩く（' + esc(VENUE.label) + '）' : '仮想街歩き') + '</p>' +
      (FIELD_READY ? '<button type="button" class="secondary" id="switchMode">' + (state.mode === 'field' ? '仮想街歩きに切り替える' : '現地で歩くに切り替える') + '</button><p class="small">仮想と現地は別々のプレイとして保存され、計測記録も混ざりません。</p>' : '<p class="small">現地版は会場の設定が済むと選べます。</p>') +
      '<h3>保存</h3><p class="small">' + (storageOK ? '進行はこの端末に自動で保存されます（読んだ枠・選択・証拠・計測の集計値など）。' : 'この端末では保存できません。ページを閉じると再開できません。') + '</p>' +
      '<div class="row"><button type="button" class="secondary" id="toHome">作品選択へ</button><button type="button" class="danger" id="restartAll">この作品を最初から</button></div>';
  }
  function bindPanel() {
    var body = $('#panelBody');
    $$('[data-extra-open]', body).forEach(function (b) { b.addEventListener('click', function () {
      openExtraReader(b.dataset.extraOpen);
    }); });
    $$('[data-extra-back]', body).forEach(function (b) { b.addEventListener('click', function () { var id = panel.arg; panel.arg = null; drawPanel(); var o = $('[data-extra-open="' + id + '"]'); if (o) o.focus(); }); });
    $$('[data-extra-next]', body).forEach(function (b) { b.addEventListener('click', function () { if (panel && panel.arg) extraAdvance(panel.arg); }); });
    // 証拠の開閉の状態を、同じウィンドウ内の再描画で保つ
    $$('details.evidence-item', body).forEach(function (d) { d.addEventListener('toggle', function () { ui.evOpen = ui.evOpen || {}; ui.evOpen[d.dataset.evRow] = d.open; }); });
    $$('details.bl-ch', body).forEach(function (d) { d.addEventListener('toggle', function () {
      if (!ui.blOpen) { ui.blOpen = {}; $$('details.bl-ch', body).forEach(function (x) { ui.blOpen[x.dataset.ch] = x.open; }); }
      ui.blOpen[d.dataset.ch] = d.open;
    }); });
    $$('[data-ref-para]', body).forEach(function (b) { b.addEventListener('click', function () { panel.name = 'backlog'; panel.arg = { para: b.dataset.refPara }; ui.blOpen = null; drawPanel(); $('#panelTitle').textContent = PANEL_TITLE.backlog; var t = $('#panelBody .hl'); if (t) t.focus({ preventScroll: true }); }); });
    $$('[data-font]', body).forEach(function (b) { b.addEventListener('click', function () { settings.font = +b.dataset.font; saveSettings(); drawPanel(); }); });
    $$('[data-rate]', body).forEach(function (b) { b.addEventListener('click', function () { settings.rate = parseFloat(b.dataset.rate); saveSettings(); drawPanel(); var again = $('[data-rate="' + b.dataset.rate + '"]'); if (again) again.focus(); }); });
    $$('[data-gl-term]', body).forEach(function (b) { b.addEventListener('click', function () { panel.arg = { term: b.dataset.glTerm, from: 'list' }; drawPanel(); $('#panelTitle').focus(); }); });
    $$('[data-gl-list]', body).forEach(function (b) { b.addEventListener('click', function () { var t = panel.arg && panel.arg.term; panel.arg = null; drawPanel(); var o = t && $('[data-gl-term="' + t + '"]'); if (o) o.focus(); else $('#panelTitle').focus(); }); });
    if ($('#switchMode')) $('#switchMode').addEventListener('click', function () {
      var other = state.mode === 'field' ? 'virtual' : 'field', id = CUR;
      closePanel(); save(); setLastMode(id, other);
      useStory(id, other);
      if (!state) startNew(id, other); else renderPlay();
    });
    if ($('#toHome')) $('#toHome').addEventListener('click', function () { closePanel(); location.hash = '#home'; });
    if ($('#restartAll')) $('#restartAll').addEventListener('click', function () {
      closePanel();
      askConfirm(['『', STORY.title, '』を最初から遊びますか？　この作品の今の進行（証拠・選択・寄り道の記録）は消えます。読んだ結末の記録と、ほかの作品の進行は残ります。'], '最初から遊ぶ')
        .then(function (yes) { if (yes) startNew(CUR, state.mode); });
    });
    $$('[data-vmove]', body).forEach(function (b) { b.addEventListener('click', function () {
      if (b.dataset.vmove === 'walk') virtualWalk(50);
      else if (state.pendingArrival) virtualTravelTo(state.pendingArrival, 30);
      drawPanel(); var again = $('[data-vmove="' + b.dataset.vmove + '"]'); if (again) again.focus();
    }); });
    if ($('#geoStartP')) $('#geoStartP').addEventListener('click', function () { if (geo.active) { geo.stop(); geoStatus = 'off'; arrivalReady = false; updateSensorUI(); } else startGeo(); });
    if ($('#stepStartP')) $('#stepStartP').addEventListener('click', function () { if (steps.active) { steps.stop(); stepStatus = 'off'; updateSensorUI(); } else steps.start(true); });
  }
  function openExtraReader(id) {
    if (!E.openExtra(state, id)) return;
    save(); updateBadge();
    if (!panel) openPanel('extras', $('#extrasBtn'), id);
    else { panel.name = 'extras'; panel.arg = id; drawPanel(); }
    $('#panelTitle').textContent = PANEL_TITLE.extras;
    var h = $('.extra-read h3'); if (h) h.focus();
  }

  // ================= 読み方：タップで読む・文字だけ自動送り・音声付き自動送り =================
  // 音声は同梱の朗読（audio/{作品}/NNN.mp3 と tracks.json）を一つの <audio> で再生する。端末の読み上げは使わない。
  // 自動送りは、問い・到着・選択・終了・道具のパネル・注意文の手前で止まる。操作が済むと、同じ読み方で続ける。
  var audioEl = $('#voice'), player = null, bridge = null, playGen = 0, extraGen = 0, mediaOff = null, mediaTitleNow = '';
  var auto = { running: false, paused: false, inExtra: null, step: null };
  var tv = { key: null, ready: false };   // タップで文字送り（音あり）：最後に声を流した枠と、本人が操作したか
  ['pointerdown', 'keydown'].forEach(function (t) { document.addEventListener(t, function () { if (!noticeOpen) tv.ready = true; }, true); });
  function scopeId() { return CUR + '/' + (state ? state.mode : '') + '/' + playGen; }
  // 今、自動送りで読める場面（本文の一枠、または開いている寄り道の一枠）。読めないときは null
  function readingSession() {
    if (!state || !E || noticeOpen || !$('#confirmBox').hidden) return null;
    if (panel) {
      if (panel.name === 'extras' && panel.arg && extraCtl) return { E: E, state: state, storyId: CUR, scope: scopeId() + '/x' + extraGen, extraId: panel.arg };
      return null;
    }
    if (route().name !== 'play') return null;
    var v = E.view(state);
    if (!v || v.type !== 'unit') return null;
    return { E: E, state: state, storyId: CUR, scope: scopeId() };
  }
  // 声を付けない枠：港の私的な録音（従来どおり、許可がある間だけ画面を開いて個別に聞く）、口の動き・言いかけた言葉
  function canSpeakUnit(id, u) {
    if (id === 'hatobaza' && String(u.para) === '39') return false;
    if (u.kind === 'text' && /唇の動き|言いかけた/.test(u.label || '')) return false;
    return true;
  }
  function silentDelay(cur) {
    var n = Array.from(cur && cur.text ? cur.text : '').length;
    return Math.max(1200, Math.ceil((n * 190 + 900) / (settings.rate || 1)));
  }
  function audioNotice(msg) { var m = $('#audioMsg'); m.textContent = msg; m.hidden = !msg; }
  // ---- パスワード版：音声は暗号化した別ファイル。対応表（HTB_LOCKED_AUDIO）は復号した本体の中だけにある ----
  // 読むときに取り寄せて端末の中で復号し、その場限りの URL（blob:）で再生する。直近の数本だけ残す
  var LOCKED = window.HTB_LOCKED_AUDIO || null, lockCache = {}, lockLoads = {}, lockOrder = [], lockKeyP = null;
  var SILENT = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  function ensureLocked(file) {
    if (lockCache[file]) return lockCache[file];
    if (!lockLoads[file]) lockLoads[file] = loadLocked(file).then(function (u) {
      lockCache[file] = u; lockOrder.push(file); delete lockLoads[file];
      while (lockOrder.length > 3) { var old = lockOrder.shift(); if (audioEl.currentSrc !== lockCache[old]) { try { URL.revokeObjectURL(lockCache[old]); } catch (e) { /* 何もしない */ } delete lockCache[old]; } else lockOrder.push(old); }
      return u;
    }, function (e) { delete lockLoads[file]; throw e; });
    return lockLoads[file];
  }
  // 再生する音声を用意し、続く一本だけを先に取り寄せておく（区切りで途切れないように。先の分までは取りに行かない）
  function lockedSource(file) {
    var r = ensureLocked(file);
    var list = TRACKS[CUR] || [], i = -1;
    for (var j = 0; j < list.length; j++) if (list[j].file === file) i = j;
    if (i >= 0 && list[i + 1]) {
      var next = list[i + 1].file;
      Promise.resolve(r).then(function () { if (!lockCache[next] && !lockLoads[next]) ensureLocked(next).then(null, function () { /* 先取りの失敗は再生時にやり直す */ }); }, function () { /* 何もしない */ });
    }
    return r;
  }
  function loadLocked(file) {
    var path = LOCKED && LOCKED[file], subtle = window.crypto && window.crypto.subtle;
    if (!path || !subtle || !window.HTB_LOCK_KEY || typeof fetch !== 'function') return Promise.reject(new Error('locked audio unavailable'));
    if (!lockKeyP) lockKeyP = subtle.importKey('raw', window.HTB_LOCK_KEY, 'AES-GCM', false, ['decrypt']);
    return fetch(path).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(function (buf) { return lockKeyP.then(function (k) { return subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(buf, 0, 12) }, k, new Uint8Array(buf, 12)); }); })
      .then(function (plain) { return URL.createObjectURL(new Blob([plain], { type: 'audio/mpeg' })); });
  }
  // iPhone の Safari は、本人の操作の中で一度鳴らした <audio> でないと、あとから再生できない。
  // 復号を待つあいだに操作の時間が過ぎるので、押した瞬間に無音を一度だけ鳴らしておく
  function primeAudio() {
    if (!LOCKED || !audioEl || audioEl.getAttribute('data-primed')) return;
    audioEl.setAttribute('data-primed', '1');
    try {
      audioEl.muted = true; audioEl.src = SILENT;
      var p = audioEl.play();
      var done = function () { if (audioEl.currentSrc === SILENT) { audioEl.pause(); audioEl.muted = false; } };
      if (p && p.then) p.then(done, done); else done();
    } catch (e) { audioEl.muted = false; }
  }
  function makePlayer(id) {
    if (player) { player.dispose(); player = null; }
    if (!PB || !audioEl) return;
    bridge = PB.createEngineBridge({
      getSession: readingSession, handleEvents: function (ev) { handleEvents(ev); }, save: save,
      redraw: afterAutoStep,
      // 音声だけで聞いた枠も、このプレイの既読として字引き・相関図に入れる
      onHeard: function (c) { var k = c.key.split('|'); if (KN && state && KN.ready(state, CUR)) KN.shown(state, CUR, k[0], +k[1]); },
      onExtraEnd: function () { updateBadge(); },
      canSpeak: canSpeakUnit
    });
    player = PB.createPlayback({ audio: audioEl, tracks: TRACKS[id] || [], context: bridge.context, advance: bridge.advance, allowSuffix: bridge.allowSuffix,
      flush: bridge.flush, notify: audioNotice, onState: function () { updateModeUI(); }, silentMs: silentDelay, source: LOCKED ? lockedSource : null });
  }
  function clearStepTimer() { if (auto.step) { clearTimeout(auto.step); auto.step = null; } }
  // 自動送りが一枠進めたあと：画面を今の枠に合わせ、続きを決める
  function afterAutoStep() {
    if (panel && panel.name === 'extras' && panel.arg && extraCtl) { showExtra(panel.arg); conduct(); return; }
    if (route().name === 'play' && state) renderPlay(true);
  }
  // 次に何をするか（自動送りの指揮）。何度呼んでも、今の枠を二度送ったり、音を重ねたりしない
  function conduct() {
    clearStepTimer();
    var mode = settings.readMode;
    if (mode === 'tapvoice') { conductTapVoice(); return; }
    if (!player || !auto.running || auto.paused || mode === 'tap') { updateModeUI(); return; }
    var sess = readingSession();
    if (!sess) {   // 操作・終了・道具：ここで止まり、操作が済むと続ける
      if (player.status() === 'audio' || player.status() === 'silent') player.stop();
      updateModeUI(); return;
    }
    var cur = bridge.context(), st = player.status();
    if (!cur) { updateModeUI(); return; }
    if (mode === 'text') { if (st !== 'silent' && st !== 'paused-silent') player.startSilent(); updateModeUI(); return; }
    if (st === 'audio' || st === 'paused-audio') { updateModeUI(); return; }
    if (cur.canSpeak && player.hasTrack(cur)) { player.startTrack(); updateModeUI(); return; }
    // 声のない枠：画面に出ている間だけ、文字だけ自動送りと同じ間を置いて送る（画面を消している間は待つ）
    if (!document.hidden) {
      auto.step = setTimeout(function () {
        auto.step = null;
        if (!auto.running || auto.paused || document.hidden) return;
        var c2 = bridge.context();
        if (!c2 || c2.token !== cur.token || c2.scope !== cur.scope) return;
        if (bridge.advance(cur)) afterAutoStep();
      }, silentDelay(cur));
    }
    updateModeUI();
  }
  // タップで文字送り（音あり）：本文は本人のタップでだけ進み、新しい枠を出すたびに、その枠の朗読だけを流す。
  // 区間の終わりで静かに止まって次のタップを待つ（途中でタップすれば、その声を止めて次の枠の声に替える）。
  // 同じ枠を描き直しても（字引きを閉じた・画面に戻ったなど）、もう一度は鳴らさない。開いた直後は、本人が何か操作するまで鳴らさない
  function conductTapVoice() {
    if (!player) { updateModeUI(); return; }
    var sess = readingSession(), cur = sess ? bridge.context() : null;
    if (!cur) { if (player.status() !== 'manual') player.stop(); tv.key = null; updateModeUI(); return; }
    var key = cur.scope + '|' + (cur.extra == null ? 'n' : 'x' + cur.extra) + '|' + cur.token + '|' + cur.key;
    if (key === tv.key) { updateModeUI(); return; }
    if (!tv.ready || document.hidden || panel && !(panel.name === 'extras' && panel.arg)) { updateModeUI(); return; }
    tv.key = key;
    if (cur.canSpeak && player.hasTrack(cur)) { primeAudio(); player.startTrack({ single: true }); }
    else if (player.status() !== 'manual') player.stop();
    updateModeUI();
  }
  // 自動送り中の面送り：長い枠を何面かに分けたとき、文字だけ自動送りは経った時間、音声付きは朗読の位置の割合（文字数で配分）で次の面を出す。
  // タップで読む読み方（音なし・音あり）では、面も本人のタップでだけ送る
  var pageClock = { key: null, acc: 0, last: Date.now() };
  function pageClockReset(key) { if (pageClock.key !== key) { pageClock.key = key; pageClock.acc = 0; } pageClock.last = Date.now(); }
  function pageTick() {
    var now = Date.now(), dt = Math.min(1000, now - pageClock.last);
    pageClock.last = now;
    var ctl = panel ? (panel.name === 'extras' && panel.arg ? extraCtl : null) : frameCtl;
    if (!ctl || !ctl.hasMore() || !player || !bridge || document.hidden) return;
    var mode = settings.readMode, st = player.status(), cur = bridge.context();
    if (!cur) return;
    if (mode === 'text' && st === 'silent') { pageClock.acc += dt; ctl.pageForFraction(pageClock.acc / silentDelay(cur)); return; }
    if (mode === 'voice' && st === 'audio' && audioEl) {
      var c = player.current();
      if (!c || c.key !== cur.key) return;
      var tr = (TRACKS[CUR] || []).filter(function (t) { return t.file === c.file; })[0], cue = tr && tr.cues[c.i];
      if (cue && cue.until > cue.from) ctl.pageForFraction((audioEl.currentTime - cue.from) / (cue.until - cue.from));
    }
  }
  setInterval(pageTick, 200);
  function chooseMode(m) {
    if (['tap', 'tapvoice', 'text', 'voice'].indexOf(m) < 0) return;
    if (settings.readMode !== m) { settings.readMode = m; saveSettings(); }
    clearStepTimer();
    if (player) player.stop();
    haltSpeech();
    audioNotice('');
    auto.inExtra = panel && panel.name === 'extras' && panel.arg ? panel.arg : null;
    tv.key = null;
    if (m === 'tap' || m === 'tapvoice') {
      auto.running = false; auto.paused = false; disconnectMedia();
      if (m === 'tapvoice') { tv.ready = true; conduct(); } else updateModeUI();   // この操作（タップ）の中で今の枠の声を流す
      return;
    }
    auto.running = true; auto.paused = false;
    if (m === 'voice') { primeAudio(); connectMedia(); } else disconnectMedia();
    conduct();        // この操作（タップ）の中で再生を始める
  }
  function pauseAuto() {
    if (settings.readMode === 'tapvoice') { if (player && player.status() !== 'manual') player.stop(); return; }
    if (!auto.running || auto.paused) return;
    auto.paused = true; clearStepTimer();
    if (player) player.pause();
    updateModeUI();
  }
  function togglePause() {
    if (!auto.running) return;
    if (!auto.paused) { pauseAuto(); return; }
    auto.paused = false; audioNotice('');
    if (!(player && player.resume())) conduct(); else updateModeUI();
  }
  // 作品の切り替え・別の周回・終了：古いセッションを捨てる（戻っても勝手に音を出さない）
  function stopAuto(dispose) {
    clearStepTimer();
    if (player) player.stop();
    auto.running = false; auto.paused = false; auto.inExtra = null; tv.key = null;
    if (dispose) { playGen++; disconnectMedia(); }
    updateModeUI();
  }
  // 寄り道の画面を離れるとき：寄り道の自動送りを止める（本編は一時停止のまま）
  function leaveExtraReading() {
    if (!auto.inExtra) return;
    clearStepTimer();
    if (player) player.stop();
    auto.inExtra = null; extraGen++;
    if (auto.running) auto.paused = true;
    updateModeUI();
  }
  function plainTitle() {
    var v = state && E ? E.view(state) : null, ch = v ? (v.chapter || E.lastChapter(state)) : null;
    return STORY ? STORY.title + (ch ? '　' + E.chapterTitle(ch) : '') : '街歩き音声ドラマ';
  }
  function connectMedia() {
    if (!PB || mediaOff || !player) return;
    mediaTitleNow = plainTitle();
    mediaOff = PB.connectMediaControls({
      resume: function () { diag('ロック画面・イヤホン：再生'); if (!auto.running) chooseMode('voice'); else if (auto.paused) togglePause(); },
      pause: function () { diag('ロック画面・イヤホン：一時停止'); pauseAuto(); },
      stop: function () { diag('ロック画面・イヤホン：停止'); pauseAuto(); }
    }, mediaTitleNow);
  }
  function disconnectMedia() { if (mediaOff) { mediaOff(); mediaOff = null; } }
  // ロック画面の表示は、今読んでいる作品と章だけ（先の章名は出さない）
  function updateMediaTitle() {
    if (!mediaOff || !navigator.mediaSession) return;
    var t = plainTitle();
    if (t === mediaTitleNow) return;
    mediaTitleNow = t;
    try { if (typeof MediaMetadata !== 'undefined') navigator.mediaSession.metadata = new MediaMetadata({ title: t, artist: '街歩き音声ドラマ' }); } catch (e) { /* 何もしない */ }
  }
  var lastDiagState = '';
  function updateModeUI() {
    var mode = settings.readMode, st = player ? player.status() : 'manual';
    if (DIAG && mode + st !== lastDiagState) { lastDiagState = mode + st; diag('読み方 ' + mode + '・状態 ' + st + '（' + diagKey() + '）'); }
    if (st === 'paused-audio' && auto.running && !auto.paused && mode !== 'tapvoice') auto.paused = true;   // 端末の都合で止まった：本人が再開する
    $$('[data-read-mode]').forEach(function (b) { var on = b.dataset.readMode === mode; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.classList.toggle('selected', on); });
    var showPause = auto.running && mode !== 'tap' && mode !== 'tapvoice';
    $$('#pauseBtn, [data-pause-toggle]').forEach(function (b) { b.hidden = !showPause; b.textContent = auto.paused ? '再開' : '一時停止'; b.setAttribute('aria-pressed', auto.paused ? 'true' : 'false'); });
    document.body.setAttribute("data-reading", mode);
    document.body.dataset.playStatus = mode === 'tapvoice' ? (st === 'audio' ? 'audio' : 'manual') : !auto.running || mode === 'tap' ? 'manual' : auto.paused ? 'paused' : st === 'audio' ? 'audio' : st === 'silent' ? 'silent' : auto.step ? 'silent-step' : 'waiting';
  }

  // ---------------- 端末の読み上げ（操作画面の問い、港の私的な録音だけ。朗読の音声と同時には鳴らさない） ----------------
  function speechItems() {
    var v = E.view(state);
    if (!v || v.type !== 'act') return [];
    return $$('.tts', main).map(function (el) { return { text: R ? R.plainOf(el) : el.textContent }; });
  }
  function updateTtsBtn(st) {
    st = st || SPEECH.status();
    var b = $('#ttsBtn');
    if (b) { b.textContent = st.playing ? '読み上げを止める' : '読み上げ'; b.setAttribute('aria-pressed', st.playing ? 'true' : 'false'); }
    $$('[data-clip-play]').forEach(function (x) { x.textContent = st.playing ? '録音を止める' : 'この録音を聞く'; });
  }
  // 読み上げを止める。先に「読んでいる枠」を消すので、止めたことが読み終えた扱いになって次の枠へ進むことはない
  function haltSpeech() { if (ui) ui.speakingKey = null; SPEECH.stop(); }
  function onSpeechState(st) {
    if (st.error) audioNotice(st.error);
    updateTtsBtn(st);
    if (!st.playing) ui.speakingKey = null;
  }
  function speak(items) {
    if (!items.length) { notify('この枠は再生できません。'); return; }
    pauseAuto();
    if (player && player.status() !== 'manual') player.stop();
    audioNotice('');
    var r = SPEECH.speak(items, onSpeechState);
    if (r && !r.ok) audioNotice(r.reason);
  }
  function speakPrivateClip() {
    var v = E.view(state);
    if (!v || v.type !== 'unit' || !isPrivateClip(v.unit) || clipSuspended() || document.hidden) return;
    var st = P.voiceStyle[v.unit.para] || {};
    speak([{ text: v.unit.text, para: v.unit.para, beat: v.unit.beat, pitch: st.pitch, rate: st.rate }]);
  }
  function knock() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { notify('この端末では効果音を鳴らせません。'); return; }
    var ctx = new AC();
    [0, 0.28, 0.95].forEach(function (t) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 140;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.6, ctx.currentTime + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.18);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
    setTimeout(function () { ctx.close(); }, 1600);
  }

  // ================= 地点リンク（QR） =================
  // QRリンク ?s={作品}&at={地点ID}。作品・会場・到着待ちの訪問・地点がそろったときだけ、本人の確定ボタンを出す
  function handleArrivalLink() {
    var at = params.get('at'), sid = params.get('s');
    if (!at) return;
    params.delete('at'); params.delete('s');
    var q = params.toString(), base = location.pathname + (q ? '?' + q : '');
    var active = null; try { active = sessionStorage.getItem('walkstory:v1:active'); } catch (e) {}
    function go(hash, msg) { history.replaceState(null, '', base + hash); if (msg) setTimeout(function () { notify(msg); }, 0); }
    if (STORY_IDS.indexOf(sid) < 0) { go(active ? '#play-' + active : '#home', 'この地点リンクは使えません。今遊べる場面を表示します。'); return; }
    var V = VENUES[sid], title = STORIES[sid].title;
    var spotId = VC.spotsOf(V).filter(function (id) { return V.spots[id] && V.spots[id].qrId === at; })[0];
    if (!spotId || !fieldReady(sid)) { go(active ? '#play-' + active : '#home', 'この地点リンクは使えません（会場の設定がありません）。今遊べる場面を表示します。'); return; }
    if (active && active !== sid) {
      go('#play-' + active, ['これは『', title, '』の地点です。いま開いている『', STORIES[active].title, '』の到着にはなりません。']);
      return;
    }
    if (!loadPlay(sid, 'field').state) { go('#home', ['『', title, '』を「現地で歩く」で始めてから、地点のQRを読んでください。']); return; }
    setLastMode(sid, 'field');
    go('#play-' + sid);
    useStory(sid, 'field');
    var target = E.arrivalTarget(state);
    if (target === spotId) { ui.qrSpot = spotId; setTimeout(function () { notify('掲示のQRを確認しました。「到着を確定する」を押してください。'); }, 0); }
    else if (state.pendingArrival === spotId) {
      try { sessionStorage.setItem('qrSpot:' + sid, spotId); } catch (e) {}
      setTimeout(function () { notify('この地点のQRを確認しました。道中の会話を読み終えると、到着を確定できます。'); }, 0);
    } else setTimeout(function () { notify('この地点は今の行き先ではありません（これから向かう地点、別の地点、または到着済みです）。今遊べる場面を表示します。'); }, 0);
  }

  // ================= 原稿の検査（起動時） =================
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function verifySource() {
    if (!window.crypto || !crypto.subtle || !window.TextEncoder) return;
    var jobs = [];
    STORY_IDS.forEach(function (id) {
      var St = STORIES[id];
      if (St.source) jobs.push(crypto.subtle.digest('SHA-256', new TextEncoder().encode(window.HTB_Engine.sourceJoined(St))).then(function (b) { return hex(b) === St.sourceTextSha256; }));
      else {
        var want = (REF.odaibaChecks || {}).sha256ByScene || {};
        Object.keys(St.scenes).forEach(function (k) {
          jobs.push(crypto.subtle.digest('SHA-256', new TextEncoder().encode(window.HTB_Engine.sceneJoined(St.scenes[k]))).then(function (b) { return hex(b) === want[k]; }));
        });
      }
    });
    Promise.all(jobs).then(function (oks) {
      var all = oks.every(Boolean);
      document.documentElement.dataset.sourceCheck = all ? 'ok' : 'mismatch';
      if (!all) { $('#saveWarn').innerHTML = '<p>原稿データの検査値が一致しません。作品データが壊れている可能性があります（運営者向け：README を参照）。</p>'; $('#saveWarn').hidden = false; }
    }, function () {});
  }

  // ================= 起動 =================
  function isTyping(el) { return !!(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]')); }
  function bindGlobal() {
    $('#nextBtn').addEventListener('click', function () { onNext('button'); });
    $('#homeLink').addEventListener('click', function () { if (state) save(); location.hash = '#home'; });
    $$('[data-panel]').forEach(function (b) { b.addEventListener('click', function () { openPanel(b.dataset.panel, b); }); });
    $('#panelClose').addEventListener('click', function () { closePanel(); });
    $('#panel').addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closePanel();
      if (e.key === 'Tab') { // フォーカスをパネル内に留める
        var f = $$('#panel button:not([disabled]), #panel input, #panel select, #panel a[href], #panel summary, #panel [tabindex="-1"], #panel [tabindex="0"]').filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    $('#ttsBtn').addEventListener('click', function () { if (SPEECH.status().playing) { haltSpeech(); updateTtsBtn(); } else speak(speechItems()); });
    $('#fontDown').addEventListener('click', function () { settings.font = Math.max(1, settings.font - 1); saveSettings(); });
    $('#fontUp').addEventListener('click', function () { settings.font = Math.min(3, settings.font + 1); saveSettings(); });
    // 本文から選択画面に変わった直後のタップでは、選択肢・謎の操作を確定しない
    main.addEventListener('click', function (e) {
      if (Date.now() < (ui.actGuardUntil || 0) && e.target.closest('[data-view="act"] button, [data-view="act"] .map-pin, [data-view="act"] [data-obj], [data-view="act"] input')) {
        e.preventDefault(); e.stopPropagation();
      }
    }, true);
    document.addEventListener('click', function (e) {
      // 選択・謎・到着の画面で何か操作したら、読み上げを止める（誤答でも）
      if (e.target.closest('#main [data-view=act] button, #main [data-view=act] .map-pin, #main [data-view=act] [data-obj]') && SPEECH.status().playing) {
        haltSpeech(); updateTtsBtn();
      }
      var rm = e.target.closest('button[data-read-mode]'); if (rm) { chooseMode(rm.dataset.readMode); return; }
      if (e.target.closest('#pauseBtn, [data-pause-toggle]')) { togglePause(); return; }
      var wt = e.target.closest('[data-wk-term]');
      if (wt && !wt.hasAttribute('data-gl-term')) { e.preventDefault(); openPanel('glossary', wt, { term: wt.dataset.wkTerm }); return; }
      if (e.target.closest('[data-clip-play]')) { if (SPEECH.status().playing) { haltSpeech(); updateTtsBtn(); } else speakPrivateClip(); return; }
      var t = e.target.closest('[data-knock]'); if (t) { knock(); return; }
      var r = e.target.closest('[data-notice-read]');
      if (r) { $('#extraNotice').hidden = true; openExtraReader(r.dataset.noticeRead); return; }
      var l = e.target.closest('[data-notice-later]');
      if (l) { E.dismissExtra(state, l.dataset.noticeLater); save(); $('#extraNotice').hidden = true; maybeShowExtraNotice(); $('#nextBtn').focus(); return; }
      var op = e.target.closest('[data-open-panel]'); if (op) openPanel(op.dataset.openPanel, op);
    });
    // キーボード：Enter・スペース・→・PageDown で一枠だけ進む。押したままのキーリピートでは進めない
    document.addEventListener('keydown', function (e) {
      var k = e.key;
      var adv = k === 'Enter' || k === ' ' || k === 'Spacebar' || k === 'ArrowRight' || k === 'PageDown';
      if (!adv) return;
      if (e.repeat) { if (!isTyping(e.target)) e.preventDefault(); return; }
      if (panel || noticeOpen || isTyping(e.target) || !$('#confirmBox').hidden) return;
      if (route().name !== 'play' || $('#nextBtn').hidden || document.body.dataset.reader !== 'page') return;
      var tgt = e.target;
      // ボタンやリンクの上では、その操作（Enter・スペース）を優先する
      if ((k === 'Enter' || k === ' ' || k === 'Spacebar') && tgt.closest && tgt.closest('button, a, summary, [role="button"]')) return;
      // 長い本文の欄にフォーカスがあるときのスペース・PageDown は、欄の中のスクロールに使う
      if ((k === ' ' || k === 'Spacebar' || k === 'PageDown') && tgt.closest && tgt.closest('.vn-text') && tgt.closest('.is-overflow')) return;
      e.preventDefault();
      onNext('key');
    }, true);
    window.addEventListener('hashchange', function () { if (panel) { leaveExtraReading(); panel = null; panelPushed = false; $('#panel').hidden = true; document.body.classList.remove('panel-open'); if (extraCtl) { extraCtl.destroy(); extraCtl = null; } $('#panel').classList.remove('vn-reading'); } render(); });
    window.addEventListener('pagehide', function () { if (state) save(); });
  }

  // ================= 実機確認用の記録（?debug=audio）=================
  // 画面ロック・アプリ切替の間に音声と本文がどう進んだかを、端末の上で記録して見せる（通常は何もしない）
  var DIAG = params.get('debug') === 'audio', diagBox = null, diagHide = null;
  function diagKey() { var v = state && E ? E.view(state) : null; return v ? (v.type === 'unit' ? v.unit.para + '#' + v.unit.beat : v.type) : '-'; }
  function diag(msg) {
    if (!DIAG) return;
    if (!diagBox) {
      diagBox = document.createElement('div'); diagBox.id = 'diagLog'; diagBox.setAttribute('data-no-ruby', ''); diagBox.setAttribute('aria-live', 'off');
      diagBox.innerHTML = '<div class="diag-bar"><strong>音声の記録</strong><button type="button" data-diag-copy>コピー</button><button type="button" data-diag-hide>隠す</button></div><ol></ol>';
      document.body.appendChild(diagBox);
      diagBox.querySelector('[data-diag-hide]').addEventListener('click', function () { diagBox.classList.toggle('min'); });
      diagBox.querySelector('[data-diag-copy]').addEventListener('click', function () {
        var t = Array.prototype.map.call(diagBox.querySelectorAll('li'), function (li) { return li.textContent; }).join('\n') + '\n' + navigator.userAgent;
        var ta = document.createElement('textarea'); ta.value = t; ta.className = 'offscreen'; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) { /* 何もしない */ } document.body.removeChild(ta);
      });
    }
    var li = document.createElement('li'), d = new Date();
    li.textContent = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2) + '　' + msg;
    var ol = diagBox.querySelector('ol'); ol.insertBefore(li, ol.firstChild);
    while (ol.children.length > 200) ol.removeChild(ol.lastChild);
  }
  if (DIAG && audioEl) {
    ['play', 'playing', 'pause', 'ended', 'waiting', 'stalled', 'error'].forEach(function (ev) {
      audioEl.addEventListener(ev, function () { diag('音声 ' + ev + '（' + audioEl.currentTime.toFixed(1) + '秒・' + diagKey() + '）'); });
    });
    document.addEventListener('visibilitychange', function () {
      var t = Date.now(), at = audioEl.currentTime, seen = state ? state.seen.length : 0;
      if (document.hidden) { diagHide = { t: t, at: at, seen: seen, key: diagKey(), paused: audioEl.paused }; diag('画面を離れた（音声 ' + at.toFixed(1) + '秒・' + diagHide.key + (audioEl.paused ? '・停止中' : '・再生中') + '）'); return; }
      if (!diagHide) return;
      var wall = (t - diagHide.t) / 1000, moved = at - diagHide.at;
      diag('画面に戻った：離れていた ' + wall.toFixed(1) + '秒／音声 ' + (moved >= 0 ? '+' : '') + moved.toFixed(1) + '秒' + (diagHide.paused ? '（離れる前から停止）' : moved > wall * 0.5 ? '（再生は続いた）' : '（途中で止まった）') +
        '／本文 +' + (seen - diagHide.seen) + '枠（' + diagHide.key + ' → ' + diagKey() + '）');
      diagHide = null;
    });
    ['pagehide', 'pageshow', 'freeze', 'resume'].forEach(function (ev) { (ev === 'freeze' || ev === 'resume' ? document : window).addEventListener(ev, function () { diag('ページ ' + ev); }); });
    diag('記録を始めました（' + (navigator.mediaSession ? 'Media Session あり' : 'Media Session なし') + '）');
  }

  // ================= 開くたびの注意（作品選択・音声より先。確認するまで裏の画面は操作できない。確認では音を出さない） =================
  function setupNotice() {
    var box = $('#startNotice');
    if (!box) { noticeOpen = false; return; }
    noticeOpen = true; box.hidden = false;
    document.body.classList.add('notice-open');
    var others = Array.prototype.slice.call(document.body.children).filter(function (el) { return el !== box && el.tagName !== 'SCRIPT' && el.tagName !== 'AUDIO'; });
    others.forEach(function (el) { el.setAttribute('aria-hidden', 'true'); el.setAttribute('inert', ''); try { el.inert = true; } catch (e) { /* 古い端末 */ } });
    var ok = $('#noticeOk');
    function done() {
      if (!noticeOpen) return;
      noticeOpen = false; box.hidden = true;
      document.body.classList.remove('notice-open');
      others.forEach(function (el) { el.removeAttribute('aria-hidden'); el.removeAttribute('inert'); try { el.inert = false; } catch (e) { /* 古い端末 */ } });
      // 作品選択（作品の画面から開いたときは今の場面）へ
      var t = route().name === 'home' ? $('#main h1') : (frameCtl && frameCtl.text) || $('#main');
      if (t) { if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
      maybeShowExtraNotice();
    }
    ok.addEventListener('click', done);
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') { e.preventDefault(); ok.focus(); }
      if (e.key === 'Escape') { e.preventDefault(); done(); }
    });
    // 裏の画面へのクリック・キー操作は届かない（覆いが画面全体を覆う）
    ok.focus();
  }

  loadSettings();
  try { localStorage.setItem('walkstory:v1:probe', '1'); localStorage.removeItem('walkstory:v1:probe'); } catch (e) { storageOK = false; showSaveWarn(); }
  if (R) R.observe(document.body);     // 以後に画面へ出す文字にも、すべてふりがなを付ける
  setupNotice();
  bindGlobal();
  handleArrivalLink();
  render();
  updateModeUI();
  verifySource();
  // テスト・運営用の参照（本番の動作には使わない）
  window.HTB_APP = { get state() { return state; }, get engine() { return E; }, get venue() { return VENUE; }, get story() { return CUR; },
    get fieldReady() { return FIELD_READY; }, venues: VENUES, keyFor: keyFor, engines: ENGINES, storyIds: STORY_IDS,
    get player() { return player; }, get auto() { return auto; }, get noticeOpen() { return noticeOpen; }, get sends() { return ui.sends || 0; }, knowView: function () { return knowView(); } };
})();
