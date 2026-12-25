/*
 * 読み上げ。収録音源（audio/manifest.js）があればそれを、なければ端末の日本語合成音声を使う。
 * 一時停止は「読んでいる段落の頭から再開」方式（端末差の少ない方法）。
 */
(function (root) {
  'use strict';
  var synth = root.speechSynthesis || null;
  var queue = [], idx = 0, playing = false, paused = false, audioEl = null, onState = function () {}, token = 0;

  function jaVoice() {
    if (!synth) return null;
    var vs = synth.getVoices() || [];
    return vs.filter(function (v) { return /^ja(-|_|$)/i.test(v.lang); })[0] || null;
  }
  function availability(needsTts) {
    if (!needsTts) return { ok: true };
    if (!synth || typeof root.SpeechSynthesisUtterance === 'undefined') return { ok: false, reason: 'この端末のブラウザは読み上げ機能に対応していません。本文はすべて画面で読めます。' };
    if (!jaVoice()) return { ok: false, reason: 'この端末に日本語の読み上げ音声が見つかりません。本文はすべて画面で読めます。' };
    return { ok: true };
  }
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', function () { onState(status()); });

  // ended: 最後まで読み終えたときだけ true（止める・一時停止・作品の切り替えでは false。連続再生はこれを見て次の枠へ進む）
  function status() { return { playing: playing, paused: paused, ended: false, index: idx, total: queue.length, source: queue[idx] && queue[idx].file ? 'file' : 'tts' }; }

  function playItem() {
    var my = ++token;
    if (idx >= queue.length) { halt(true); return; }
    var it = queue[idx];
    function done() { if (my !== token || !playing) return; idx++; playItem(); }
    if (it.file) {
      audioEl = new Audio(it.file);
      audioEl.onended = done;
      audioEl.onerror = function () { it.file = null; if (my === token) { token++; playItem(); } };
      audioEl.play().catch(function () { it.file = null; if (my === token) { token++; playItem(); } });
    } else {
      var u = new root.SpeechSynthesisUtterance(it.text);
      u.lang = 'ja-JP';
      var v = jaVoice(); if (v) u.voice = v;
      u.rate = (it.rate || 1) * (root.HTB_SPEECH_RATE || 1);
      u.pitch = it.pitch || 1;
      u.onend = done;
      u.onerror = function (e) { if (e && (e.error === 'interrupted' || e.error === 'canceled')) return; done(); };
      synth.speak(u);
    }
    onState(status());
  }
  function haltOutput() {
    token++;
    if (audioEl) { try { audioEl.pause(); } catch (e) {} audioEl = null; }
    if (synth) synth.cancel();
  }
  function speak(items, cb) {
    halt(false);
    queue = items.slice(); idx = 0; onState = cb || function () {};
    var a = availability(queue.some(function (q) { return !q.file; }));
    if (!a.ok) { onState({ playing: false, paused: false, error: a.reason }); return a; }
    playing = true; paused = false;
    playItem();
    return a;
  }
  function pause() { if (!playing || paused) return; paused = true; haltOutput(); onState(status()); }
  function resume() { if (!playing || !paused) return; paused = false; playItem(); }
  function halt(ended) {
    var was = playing;
    playing = false; paused = false; haltOutput(); queue = []; idx = 0;
    if (was) { var s = status(); s.ended = ended === true; onState(s); }
  }
  function stop() { halt(false); }
  root.HTB_Speech = { speak: speak, pause: pause, resume: resume, stop: stop, status: status, availability: availability, jaVoice: jaVoice };
})(typeof self !== 'undefined' ? self : this);
