/*
 * 位置情報と歩数の計測。どちらも利用者の操作から個別に開始し、画面が隠れたら止める。
 * 位置の履歴やセンサーの生の値は保存・送信しない（集計値だけをアプリに渡す）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HTB_Sensors = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function haversine(a, b) {
    var R = 6371000, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  // 揺れ・跳び・古い測位を累積距離に足さないためのフィルタ
  function MovementFilter(opt) {
    opt = opt || {};
    this.accuracyMax = opt.accuracyMax || 30;
    this.minStep = opt.minStep || 10;      // これ未満の変化は揺れとみなす
    this.maxSpeed = opt.maxSpeed || 7;     // m/s を超える跳びは新しい基準点にする
    this.base = null;
  }
  MovementFilter.prototype.reset = function () { this.base = null; };
  MovementFilter.prototype.feed = function (fix) {
    if (!fix || !(fix.acc <= this.accuracyMax)) return 0;
    if (!this.base) { this.base = fix; return 0; }
    var d = haversine(this.base, fix);
    var dt = Math.max(0.001, (fix.t - this.base.t) / 1000);
    if (d < Math.max(this.minStep, fix.acc * 0.5)) return 0;
    if (dt <= 0 || d / dt > this.maxSpeed) { this.base = fix; return 0; }
    this.base = fix;
    return d;
  };

  // 到着判定：精度と半径を満たす有効な測位が続けて N 回
  function ArrivalJudge(n) { this.n = n || 2; this.count = 0; }
  ArrivalJudge.prototype.reset = function () { this.count = 0; };
  ArrivalJudge.prototype.feed = function (distance, acc, accMax, radius) {
    if (acc <= accMax && distance <= radius) this.count++; else this.count = 0;
    return this.count >= this.n;
  };

  // 加速度から歩数を推定する（ならし＋ピーク検出＋重複ピーク除去）
  function StepDetector(opt) {
    opt = opt || {};
    this.threshold = opt.threshold || 1.1;  // m/s^2（ならした値と基準の差）
    this.minInterval = opt.minInterval || 300; // ms
    this.smooth = null; this.baseline = null; this.above = false; this.lastStep = -Infinity; this.peak = 0;
  }
  StepDetector.prototype.feed = function (t, x, y, z) {
    if (x == null || y == null || z == null) return false;
    var m = Math.sqrt(x * x + y * y + z * z);
    if (this.smooth === null) { this.smooth = m; this.baseline = m; return false; }
    this.smooth = this.smooth * 0.75 + m * 0.25;
    this.baseline = this.baseline * 0.98 + m * 0.02;
    var diff = this.smooth - this.baseline;
    if (!this.above && diff > this.threshold) { this.above = true; this.peak = diff; return false; }
    if (this.above) {
      if (diff > this.peak) this.peak = diff;
      if (diff < this.threshold * 0.3) {
        this.above = false;
        if (t - this.lastStep >= this.minInterval) { this.lastStep = t; return true; }
      }
    }
    return false;
  };

  // ---- ブラウザ用 ----
  function GeoTracker(cfg, cb) { this.cfg = cfg; this.cb = cb; this.watchId = null; this.active = false; this.timer = null; }
  GeoTracker.prototype.start = function () {
    var self = this, cb = this.cb;
    if (typeof navigator === 'undefined' || !navigator.geolocation) { cb.status('unsupported'); return; }
    if (typeof isSecureContext !== 'undefined' && !isSecureContext) { cb.status('insecure'); return; }
    if (this.watchId !== null) return;
    this.active = true;
    cb.status('waiting');
    this.armTimer();
    this.watchId = navigator.geolocation.watchPosition(function (pos) {
      var fix = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy, t: pos.timestamp || Date.now() };
      if (Date.now() - fix.t > self.cfg.maxAgeMs) { cb.status('stale'); return; }
      self.armTimer();
      cb.fix(fix);
    }, function (err) {
      if (err.code === 1) { self.stop(); cb.status('denied'); }
      else if (err.code === 3) cb.status('timeout');
      else cb.status('unavailable');
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: this.cfg.timeoutMs });
  };
  GeoTracker.prototype.armTimer = function () {
    var self = this;
    clearTimeout(this.timer);
    this.timer = setTimeout(function () { if (self.active) self.cb.status('timeout'); }, this.cfg.timeoutMs);
  };
  GeoTracker.prototype.stop = function () {
    clearTimeout(this.timer);
    if (this.watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null; this.active = false;
  };

  function StepCounter(cb) { this.cb = cb; this.detector = new StepDetector(); this.handler = null; this.got = false; this.timer = null; this.active = false; }
  StepCounter.prototype.start = function (fromGesture) {
    var self = this, cb = this.cb;
    if (typeof window === 'undefined' || typeof window.DeviceMotionEvent === 'undefined') { cb.status('unsupported'); return Promise.resolve(); }
    var ask = (fromGesture && typeof DeviceMotionEvent.requestPermission === 'function')
      ? DeviceMotionEvent.requestPermission().catch(function () { return 'denied'; })
      : Promise.resolve('granted');
    return ask.then(function (r) {
      if (r !== 'granted') { cb.status('denied'); return; }
      self.listen();
    });
  };
  StepCounter.prototype.listen = function () {
    var self = this, cb = this.cb;
    if (this.handler) return;
    this.got = false; this.active = true;
    this.handler = function (e) {
      var a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      if (!self.got) { self.got = true; cb.status('measuring'); }
      if (self.detector.feed(e.timeStamp || Date.now(), a.x, a.y, a.z)) cb.step(1);
    };
    window.addEventListener('devicemotion', this.handler);
    cb.status('waiting');
    clearTimeout(this.timer);
    this.timer = setTimeout(function () { if (!self.got) { self.stop(); cb.status('nodata'); } }, 3000);
  };
  StepCounter.prototype.stop = function () {
    clearTimeout(this.timer);
    if (this.handler) window.removeEventListener('devicemotion', this.handler);
    this.handler = null; this.active = false;
  };

  return { haversine: haversine, MovementFilter: MovementFilter, ArrivalJudge: ArrivalJudge, StepDetector: StepDetector,
    GeoTracker: GeoTracker, StepCounter: StepCounter };
});
