/*
 * 自動送り（文字だけ・音声付き）— 依頼資料 playback/reader-audio.mjs と engine-bridge.mjs を、古いブラウザでも読める書き方に移したもの
 *
 * 音声付き：一つの <audio> を使い続け、audio/{作品}/tracks.json の区間（枠ごとの開始・終了秒）に合わせて一枠ずつ進める。
 *   同期の基準は常に音源の currentTime（速度を変えても、アプリ切替や画面ロックで JS のタイマーが止まっても、
 *   戻ったときに再生位置から同じ経路を復元する）。一つの MP3 は、その時に聞ける連続部分だけでできている。
 *   再生を始める前に、残りの区間を進行の写しでたどり、途中に問い・確認が入る区間は再生しない。
 * 文字だけ：一枠ずつ、文字量に応じて待って送る。画面を離れている間は休む。
 * どちらも、操作（問い・到着・選択・終了）、道具のパネル、再生できない枠の手前で止まる。進めるのは advance（一枠だけ）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HTB_Playback = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------- 進行との橋渡し ----------------
  // getSession() は、操作・パネルが読書を止めている間は null。それ以外は {E, state, storyId, scope, extraId?}
  function createEngineBridge(o) {
    var getSession = o.getSession, handleEvents = o.handleEvents || function () {}, save = o.save || function () {};
    var redraw = o.redraw || function () {}, onHeard = o.onHeard || function () {}, onExtraEnd = o.onExtraEnd || function () {};
    var canSpeakUnit = o.canSpeak || function () { return true; };
    function snapshot(s, state) {
      if (!s) return null;
      var extra = s.extraId == null ? null : s.extraId;
      var v = extra == null ? s.E.view(state) : s.E.extraView(state, extra);
      if (!v || !v.unit || (extra == null && v.type !== 'unit')) return null;
      var u = v.unit, r = { scope: s.scope, key: String(u.para) + '|' + u.beat, token: v.key, text: u.text, canSpeak: canSpeakUnit(s.storyId, u) };
      if (extra == null) r.node = v.node; else r.extra = extra;
      return r;
    }
    function context() { var s = getSession(); return s ? snapshot(s, s.state) : null; }
    function step(s, state, cur) { return cur.extra == null ? s.E.next(state, cur.token) : s.E.extraNext(state, cur.extra, cur.token); }
    function matches(a, b) {
      return !!(a && b && a.scope === b.scope && a.token === b.token && a.key === b.key && a.node === b.node && a.extra === b.extra);
    }
    function advance(expected) {
      var s = getSession();
      if (!s || !matches(snapshot(s, s.state), expected)) return false;
      var r = step(s, s.state, expected);
      if (!r.ok) return false;
      onHeard(expected);
      if (expected.extra != null && r.end) onExtraEnd(expected.extra);
      if (r.events && r.events.length) handleEvents(r.events);
      save();
      return true;
    }
    function allowSuffix(expected, track, startIndex) {
      var s = getSession();
      if (!s || !matches(snapshot(s, s.state), expected)) return false;
      var simulated = JSON.parse(JSON.stringify(s.state));   // 進行の状態は保存と同じ JSON で写せる
      for (var i = startIndex; i < track.cues.length; i++) {
        var v = snapshot(s, simulated);
        if (!v || !v.canSpeak || v.node !== track.node || v.extra !== track.extra || v.key !== track.cues[i].key) return false;
        if (i + 1 < track.cues.length && !step(s, simulated, v).ok) return false;
      }
      return true;
    }
    return { context: context, advance: advance, allowSuffix: allowSuffix, flush: redraw };
  }

  // ---------------- 再生 ----------------
  function createPlayback(o) {
    var audio = o.audio, context = o.context, advance = o.advance, allowSuffix = o.allowSuffix;
    var flush = o.flush || function () {}, notify = o.notify || function () {}, onState = o.onState || function () {};
    var page = o.page || document, clock = o.clock || window, base = o.base || page.baseURI;
    // source(file)：再生する URL。文字列ならそのまま、Promise なら読み込み（パスワード版の復号）を待ってから再生する
    var source = o.source || null, loading = null;
    var silentMs = o.silentMs || function (cur) { return Math.max(1200, Math.ceil(Array.from(cur.text || '').length * 190 + 900)); };
    var trackIndex = {};
    function section(x) { return x.extra != null ? 'x:' + x.extra : 'n:' + x.node; }
    function indexKey(x, key) { return JSON.stringify([section(x), key]); }
    (o.tracks || []).forEach(function (track) {
      var last = 0;
      if (!track.cues || !track.cues.length || !track.file || (track.node == null) === (track.extra == null)) throw new Error('音声区間の指定が不足しています。');
      track.cues.forEach(function (cue, i) {
        var k = indexKey(track, cue.key);
        if (trackIndex[k] || !isFinite(cue.from) || !isFinite(cue.until) || cue.from < last || cue.until <= cue.from) throw new Error('音声時刻または枠の指定が重複しています。');
        trackIndex[k] = { track: track, i: i };
        last = cue.until;
      });
    });
    var run = null, generation = 0, timer = null, edgeTimer = null, silent = null, active = false, pendingPause = false, lastStatus = 'manual';
    var handlers = [];
    function listen(target, type, h) { target.addEventListener(type, h); handlers.push(function () { target.removeEventListener(type, h); }); }
    function changed() { var s = status(); if (s !== lastStatus) { lastStatus = s; onState(s); } }
    function clearTimer() { if (timer != null) clock.clearTimeout(timer); timer = null; }
    function clearEdge() { if (edgeTimer != null) clock.clearTimeout(edgeTimer); edgeTimer = null; }
    // 次の区間の始まりちょうどに本文を替える（timeupdate は 1/4 秒ほどおきにしか届かないため）。画面を消している間は timeupdate に任せる
    function scheduleEdge() {
      clearEdge();
      var r = run;
      if (!r || !active || pendingPause || audio.paused || page.hidden) return;
      var cues = r.track.cues;
      if (r.single) {
        var w = (cues[r.i].until - audio.currentTime) / (audio.playbackRate || 1) * 1000;
        if (w < 2000) edgeTimer = clock.setTimeout(function () { edgeTimer = null; sync(); }, Math.max(0, w) + 10);
        return;
      }
      if (r.i >= cues.length - 1) return;
      var wait = (cues[r.i + 1].from - audio.currentTime) / (audio.playbackRate || 1) * 1000;
      if (!(wait < 2000)) return;
      edgeTimer = clock.setTimeout(function () { edgeTimer = null; sync(); }, Math.max(0, wait) + 10);
    }
    function finishSingle() {
      run = null; active = false; pendingPause = false; clearEdge();
      try { audio.pause(); } catch (e) { /* 何もしない */ }
      changed();
    }
    function stop() {
      generation++; run = null; silent = null; active = false; pendingPause = false; loading = null;
      clearTimer(); clearEdge();
      try { audio.pause(); } catch (e) { /* 何もしない */ }
      audio.muted = false;
      changed();
    }
    function same(a, b) { return !!(a && b && a.scope === b.scope && a.token === b.token && a.key === b.key && section(a) === section(b)); }
    function fail(message) { stop(); notify(message); return false; }
    function validSource(r) { return !!(r && r === run && audio.currentSrc === r.url); }
    function rejected(gen) { if (gen === generation) fail('音声を開始できませんでした。再生を押してもう一度試すか、タップで読み進めてください。'); }
    function playCurrent() {
      var gen = generation;
      active = true; pendingPause = false;
      try { var p = audio.play(); if (p && p.catch) p.catch(function () { rejected(gen); }); }
      catch (e) { rejected(gen); return false; }
      changed();
      return true;
    }
    function hasTrack(cur) { return !!(cur && trackIndex[indexKey(cur, cur.key)]); }
    // opts.single：今の枠の区間だけを鳴らし、その終わりで止める（本文は進めない。タップで文字送り・音ありで使う）
    function startTrack(opts) {
      stop();
      var single = !!(opts && opts.single);
      var current = context();
      if (!current || !current.canSpeak) return false;
      var entry = trackIndex[indexKey(current, current.key)];
      if (!entry) return fail('この枠の音声はありません。本文をタップして進めます。');
      var track = entry.track, i = entry.i;
      // 残りの区間を、再生の前に写しでたどる（画面を消している間は、区間の途中で止めて先の内容を守れないため）
      if (!single && !allowSuffix(current, track, i)) return fail('この区間は今の進行では再生できません。');
      var src = source ? source(track.file) : null;
      if (src && typeof src.then === 'function') {
        // 読み込みが済んだら、同じ枠のままなら再生する（その間に進んだ・止めた・作品を替えたなら何もしない）
        var gen = generation, waitFor = current;
        loading = { current: current, paused: false };
        src.then(function () {
          if (gen !== generation || !loading) return;
          var still = context();
          if (!same(still, waitFor)) { stop(); return; }
          var wasPaused = loading.paused;
          loading = null;
          if (wasPaused) { pendingPause = true; changed(); return; }
          startTrack(opts);
        }, function () { if (gen === generation) fail('音声を読み込めませんでした。通信を確かめて、もう一度再生を押してください。'); });
        changed();
        return true;
      }
      var url = src ? String(src) : new URL(track.file, base).href, from = track.cues[i].from;
      run = { track: track, i: i, current: current, url: url, from: from, armed: from === 0, single: single };
      audio.preload = 'auto'; audio.muted = !run.armed;
      if (audio.currentSrc !== url) audio.src = url;
      // 再生位置の移動が読み込みの後になるブラウザがある。指定の位置に着くまでは音を出さない
      try { audio.currentTime = from; } catch (e) { /* loadedmetadata でもう一度 */ }
      return playCurrent();
    }
    function arm(r) {
      if (r.armed) return true;
      if (audio.seeking || audio.currentTime + 0.003 < r.from) return false;
      if (audio.currentTime >= r.track.cues[r.i].until) { fail('音声の再開位置を確認できませんでした。もう一度再生を押してください。'); return false; }
      r.armed = true; audio.muted = false;
      return true;
    }
    function sync() {
      var r = run;
      if (!validSource(r) || !active || audio.seeking || !arm(r)) return;
      var now = audio.currentTime, cues = r.track.cues, moved = false;
      if (!isFinite(now)) return;
      if (r.single) {
        // 一枠だけ：本文が替わったら止める。区間の終わり（または音源の終わり）に着いたら、静かに止めて待つ
        var cur1 = context();
        if (!same(cur1, r.current)) { stop(); return; }
        if (audio.ended || now >= cues[r.i].until - 0.02) { finishSingle(); return; }
        scheduleEdge();
        return;
      }
      while (r === run) {
        var current = context();
        if (!same(current, r.current) || !current.canSpeak) { stop(); break; }
        var last = r.i === cues.length - 1;
        // 最後の区間は、音源の終わり（ended）と終了時刻の両方で確かめる（前の読み込みの ended だけでは終わりとしない）
        if (last ? !(audio.ended && now >= cues[r.i].until - 0.08) : now < cues[r.i + 1].from) break;
        if (!advance(current)) { stop(); break; }
        moved = true;
        var next = context();
        if (last) {
          var continues = next && next.scope === current.scope && next.canSpeak &&
            ((current.extra == null && next.extra == null) || (current.extra != null && next.extra === current.extra));
          if (continues && hasTrack(next) && !same(next, current)) startTrack(); else stop();
          break;
        }
        if (!next || !next.canSpeak || next.scope !== current.scope || section(next) !== section(current) || next.key !== cues[r.i + 1].key) { stop(); break; }
        r.i++; r.current = next;
      }
      if (moved) flush();
      if (r === run) scheduleEdge();
    }
    listen(audio, 'loadedmetadata', function () {
      var r = run;
      if (validSource(r) && !r.armed && !audio.seeking && audio.currentTime + 0.003 < r.from) {
        try { audio.currentTime = r.from; } catch (e) { fail('音声の再開位置まで移動できませんでした。'); }
      }
    });
    ['playing', 'seeked', 'timeupdate', 'ended'].forEach(function (ev) { listen(audio, ev, sync); });
    listen(audio, 'error', function () { if (run && audio.error && validSource(run)) fail('音声ファイルを開けません。本文はタップして進めます。'); });
    // 端末の都合（電話・イヤホンを抜く・ほかのアプリの音）で止まったとき：位置を確かめて一時停止の扱いにする
    listen(audio, 'pause', function () {
      if (run && run.single && active && audio.paused && validSource(run)) { finishSingle(); return; }
      if (run && active && !audio.ended && audio.paused && validSource(run)) { sync(); clearEdge(); if (run) { active = false; pendingPause = true; changed(); notify('音声が止まりました。「再開」を押すと続きから再生します。'); } }
    });
    function pause() {
      if (loading) { loading.paused = true; changed(); return; }
      if (silent) { clearTimer(); silent.paused = true; changed(); return; }
      if (run) {
        sync();
        if (run) { active = false; pendingPause = true; try { audio.pause(); } catch (e) { /* 何もしない */ } changed(); }
      }
      clearEdge();
    }
    function resume() {
      if (loading) { loading.paused = false; changed(); return true; }
      if (silent) { silent.paused = false; schedule(); changed(); return true; }
      var cur = context();
      if (!run && pendingPause) { pendingPause = false; return startTrack(); }
      if (run && run.single) { if (!same(cur, run.current)) return false; return playCurrent(); }   // 読み込み中に止めた：今の枠から始める
      if (!run || !same(cur, run.current) || !cur.canSpeak) return false;
      if (!allowSuffix(run.current, run.track, run.i)) return fail('この区間は今の進行では再生できません。');
      if (active && !audio.paused) return true;
      return playCurrent();
    }
    function schedule() {
      clearTimer();
      if (!silent || silent.paused || page.hidden) return;
      var config = silent, current = context();
      if (!current || !same(config.current, current)) { stop(); return; }
      var delay = Math.max(1200, config.ms ? config.ms : silentMs(current));
      timer = clock.setTimeout(function () {
        if (config !== silent || page.hidden || config.paused || !same(current, context())) return;
        if (!advance(current)) { stop(); return; }
        var next = context();
        if (!next || next.scope !== current.scope || (next.extra == null ? null : next.extra) !== (current.extra == null ? null : current.extra) || same(next, current)) stop();
        else config.current = next;
        flush(); schedule();
      }, delay);
    }
    function startSilent(ms) {
      stop();
      var current = context();
      if (!current) return false;
      silent = { ms: ms, current: current, paused: false };
      schedule(); changed();
      return true;
    }
    listen(page, 'visibilitychange', function () {
      if (silent) { if (page.hidden) clearTimer(); else schedule(); }
      if (run) sync();
    });
    function restore() { if (run) sync(); }
    function status() {
      if (loading) return loading.paused ? 'paused-audio' : 'audio';
      return silent ? (silent.paused ? 'paused-silent' : 'silent') : run ? (pendingPause ? 'paused-audio' : 'audio') : (pendingPause ? 'paused-audio' : 'manual');
    }
    function dispose() { stop(); handlers.splice(0).forEach(function (rm) { rm(); }); }
    function current() { return run ? { key: run.current.key, file: run.track.file, i: run.i } : null; }
    return { startTrack: startTrack, startSilent: startSilent, stop: stop, pause: pause, resume: resume, restore: restore,
      status: status, dispose: dispose, hasTrack: hasTrack, current: current };
  }

  // ロック画面・イヤホンの操作（再生・一時停止・停止）。表示は今読んでいる作品と章だけ。先へのシークはさせない
  function connectMediaControls(player, title, nav) {
    nav = nav || navigator;
    var media = nav.mediaSession;
    if (!media) return function () {};
    var bound = [];
    function set(name, fn) { try { media.setActionHandler(name, fn); bound.push(name); } catch (e) { /* 対応していない操作 */ } }
    try { if (typeof MediaMetadata !== 'undefined') media.metadata = new MediaMetadata({ title: title, artist: '街歩き音声ドラマ' }); } catch (e) { /* 何もしない */ }
    set('play', function () { player.resume(); }); set('pause', function () { player.pause(); }); set('stop', function () { player.stop(); });
    ['seekto', 'seekforward', 'seekbackward', 'nexttrack', 'previoustrack'].forEach(function (n) { set(n, function () {}); });
    return function () { bound.forEach(function (k) { try { media.setActionHandler(k, null); } catch (e) { /* 何もしない */ } }); try { media.metadata = null; } catch (e) { /* 何もしない */ } };
  }

  return { createEngineBridge: createEngineBridge, createPlayback: createPlayback, connectMediaControls: connectMediaControls };
});
