/*
 * 街歩き音声ドラマ — 進行エンジン（版2：表示単位ごとに進む）
 * DOM に依存しない。ブラウザでは window.HTB_Engine、Node では require で使う。
 *
 * 作品の形は二通り。どちらも内部で同じ「節点（node）」の並びに直して進める。
 *   ・台本形式（波止場座・宵待組）… story.script の read / act / flag / branch / finish
 *   ・進行図形式（お台場）……………… story.graph の read / quiz / arrival / choice / branch / optionalActivity
 *     旧作の格納形式は変えない。お台場の分岐・任意の問い・しおりは進行図の宣言どおりに扱う。
 *
 * 読む単位（表示単位）は opt.unitsOf(段落ID) が返す一枚分の本文（台詞一つ・地の文一つ・資料・見出し）。
 * 保存する位置は「節点／段落ID／元の段落内の表示番号（beat）」。配列の並び順は保存しない。
 *   ・既読の枠（seen）……… 画面に出した表示単位。重複して足さない。読み返しはこれだけで作る。
 *   ・段落完了（read）……… 段落の最後の表示単位から先へ送ったとき（見えない部分だけの段落を越えたときも）。
 *   ・証拠（evidence）……… 段落完了に結び付くものは、その段落を送り終えてから一度だけ。
 *   ・分岐の進行 ………………… 選択・到着などの操作を確定したときだけ。
 * 状態（state）はプレーンなオブジェクトで、そのまま JSON で端末に保存できる。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HTB_Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STATE_VERSION = 2;
  var SHOWN = { title: 1, story: 1, inStoryText: 1 };
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function create(story, opt) {
    opt = opt || {};
    var GRAPH = !!story.graph;
    if (typeof opt.unitsOf !== 'function') throw new Error('unitsOf（表示単位の取り出し）が必要です');
    var SOURCE_HASH = story.sourceTextSha256 || opt.sourceHash || null;
    var chapterMap = opt.chapterMap || { chapters: [], extraParentChapter: {} };

    // ================= 原稿 =================
    var paraTextMap = {};
    if (GRAPH) Object.keys(story.scenes).forEach(function (k) { story.scenes[k].paragraphs.forEach(function (r) { paraTextMap[r.id] = r.text; }); });
    function paraText(key) { return GRAPH ? paraTextMap[key] : (story.source[+key] ? story.source[+key].text : undefined); }
    function sceneOf(key) { return GRAPH ? (key.charAt(0) === '#' ? key.slice(1) : key.split('.')[0]) : null; }
    function shownKeys(range) {
      var out = [];
      for (var i = range[0]; i <= range[1]; i++) if (SHOWN[story.source[i].role]) out.push(String(i));
      return out;
    }
    var unitCache = {};
    // 表示用の差し替え（推敲稿の本文・名前札）。段落ID・表示番号・種類は変えない
    function decorateUnit(x) {
      if (typeof opt.decorateUnit !== 'function') return x;
      var d = opt.decorateUnit(x);
      if (d && d !== x) { if (typeof d.text === 'string') x.text = d.text; if (typeof d.label === 'string') x.label = d.label; if (d.edited) x.edited = true; }
      return x;
    }
    function unitsOf(key) {
      key = String(key);
      if (unitCache[key]) return unitCache[key];
      // 見出しの合成枠・原稿にない段落・読む対象でない段落（制作資料など）には表示単位がない
      if (key.charAt(0) === '#' || paraText(key) === undefined || (!GRAPH && !SHOWN[story.source[+key].role])) return [];
      var list = opt.unitsOf(key, paraText(key)).map(function (u) {
        var x = { para: String(u.paragraph), beat: u.beat, kind: u.kind, label: u.label || '', text: u.text };
        if (u.casting) x.casting = u.casting;
        return decorateUnit(x);
      });
      unitCache[key] = list;
      return list;
    }

    // ================= 節点への変換 =================
    var nodes = {}, entry, actions = {}, interrupts = {};
    function nid(s, v, k) { return v === undefined ? 's' + s : 's' + s + ':' + v + ':' + k; }
    if (!GRAPH) {
      entry = nid(0);
      actions = story.actions;
      var compileItem = function (it, next, s, id) {
        if (it.read) return { id: id, type: 'read', paras: shownKeys(it.read), next: next, s: s, range: it.read };
        if (it.act) return { id: id, type: 'act', act: it.act, next: next, s: s };
        if (it.flag) return { id: id, type: 'flag', flag: it.flag, next: next, s: s };
        if (it.finish) return { id: id, type: 'finish', endingVar: it.finish, s: s };
        return { id: id, type: 'noop', next: next, s: s };
      };
      story.script.forEach(function (it, s) {
        var next = s + 1 < story.script.length ? nid(s + 1) : null;
        if (it.branch) {
          var cases = {};
          Object.keys(it.cases).forEach(function (v) {
            var arr = it.cases[v];
            cases[v] = arr.length ? nid(s, v, 0) : next;
            arr.forEach(function (sub, k) { var id = nid(s, v, k); nodes[id] = compileItem(sub, k + 1 < arr.length ? nid(s, v, k + 1) : next, s, id); nodes[id].branchCase = v; });
          });
          nodes[nid(s)] = { id: nid(s), type: 'branch', variable: it.branch, cases: cases, s: s };
        } else nodes[nid(s)] = compileItem(it, next, s, nid(s));
      });
    } else {
      entry = story.entry;
      var G = story.graph, ACT = story.activities;
      var endingNodes = {};
      Object.keys(G).forEach(function (id) { var g = G[id]; if (g.type === 'read' && g.onComplete && g.onComplete.completeWithEndingId) endingNodes[id] = g.onComplete.completeWithEndingId; });
      Object.keys(G).forEach(function (id) {
        var g = G[id];
        if (g.type === 'read') {
          var sc = story.scenes[g.sceneId];
          var n = { id: id, type: 'read', scene: g.sceneId, title: sc.title, paras: sc.paragraphs.map(function (r) { return r.id; }), next: g.next || null };
          if (endingNodes[id]) { n.next = 'fin:' + id; nodes['fin:' + id] = { id: 'fin:' + id, type: 'finish', ending: endingNodes[id] }; }
          nodes[id] = n;
        } else if (g.type === 'quiz') {
          var a = ACT[g.activityId], arr = G[g.next];
          nodes[id] = { id: id, type: 'act', act: id, next: g.next };
          actions[id] = { kind: 'destination', quiz: true, activity: g.activityId, clue: a.prompt, options: a.options.slice(), correct: a.options[a.answerIndex],
            target: arr && arr.type === 'arrival' ? arr.spotId : null, hints: a.hints || [], solution: a.solution || '', onError: g.onIncorrect || 'retry' };
        } else if (g.type === 'arrival') {
          nodes[id] = { id: id, type: 'act', act: id, next: g.next };
          actions[id] = { kind: 'arrival', target: g.spotId, visit: g.spotId };
        } else if (g.type === 'choice') {
          nodes[id] = { id: id, type: 'act', act: id, next: null };
          var sets = g.options.map(function (o) { return o.set ? Object.keys(o.set) : []; });
          var setKey = sets.every(function (k) { return k.length === 1 && k[0] === sets[0][0]; }) ? sets[0][0] : null;
          var toEnding = g.options.every(function (o) { return endingNodes[o.next]; });
          var stateKey = setKey || (toEnding ? 'endingChoice' : id);
          var options = {}, nexts = {}, order = [];
          g.options.forEach(function (o, i) {
            var k = setKey ? o.set[setKey] : toEnding ? endingNodes[o.next] : String(i);
            options[k] = o.label; nexts[k] = o.next; order.push(k);
          });
          actions[id] = { kind: 'choice', stateKey: stateKey, question: g.prompt, options: options, order: order, next: nexts };
        } else if (g.type === 'branch') {
          nodes[id] = { id: id, type: 'branch', variable: g.variable, cases: g.cases };
        } else if (g.type === 'optionalActivity') {
          var t = ACT[g.activityId];
          nodes[id] = { id: id, type: 'act', act: id, next: null };
          actions[id] = { kind: 'textAnswer', optional: true, activity: g.activityId, title: t.prompt, givens: t.givens || [], answer: t.answer,
            hints: t.hints || [], solution: t.solution || '', solvedNext: g.onSolved, skipNext: g.onSkip, rewardScene: t.rewardSceneId || null };
        } else throw new Error('進行図の種類が分かりません: ' + g.type);
      });
      // 本文の途中で一度だけ案内する任意の問い（見送り・正答のあとは同じ段落の先頭から続ける）
      Object.keys(ACT).forEach(function (aid) {
        var a = ACT[aid];
        if (a.kind !== 'optionalDeduction' || !a.beforeFirstBeatOf) return;
        actions[aid] = { kind: 'deduction', optional: true, interrupt: true, activity: aid, before: a.beforeFirstBeatOf, clue: a.prompt, givens: a.givens || [],
          options: a.options.slice(), correct: a.options[a.answerIndex], hints: a.hints || [], solution: a.solution || '' };
        interrupts[a.beforeFirstBeatOf] = aid;
      });
    }
    Object.keys(nodes).forEach(function (id) { if (!nodes[id].id) nodes[id].id = id; });

    // 節点の表示単位（お台場は場面の見出しを先頭の一枚にする。見出しは原稿の段落ではない）
    function nodeUnits(node) {
      if (node._units) return node._units;
      var list = [];
      if (GRAPH && node.title) list.push(decorateUnit({ para: '#' + node.scene, beat: 0, kind: 'title', label: '', text: node.title, synthetic: true }));
      node.paras.forEach(function (k) { unitsOf(k).forEach(function (u) { list.push(u); }); });
      var idx = {};
      list.forEach(function (u, i) { idx[u.para + '|' + u.beat] = i; });
      node._units = list; node._idx = idx;
      node._paraIndex = {}; node.paras.forEach(function (k, i) { node._paraIndex[k] = i; });
      return list;
    }
    function unitIndex(node, p, b) { nodeUnits(node); var i = node._idx[p + '|' + b]; return i === undefined ? -1 : i; }
    // 位置が今は表示しない単位を指すとき：同じ節点の中で次に表示できる単位（なければ -1）
    function nextVisibleIndex(node, p, b) {
      var units = nodeUnits(node);
      var pi = p && p.charAt(0) === '#' ? -1 : (has(node._paraIndex, p) ? node._paraIndex[p] : -2);
      if (pi === -2) return 0;
      for (var i = 0; i < units.length; i++) {
        var u = units[i], ui = u.synthetic ? -1 : node._paraIndex[u.para];
        if (ui > pi || (ui === pi && u.beat > b)) return i;
      }
      return -1;
    }

    // ================= 章と小見出し =================
    var chapters = chapterMap.chapters || [];
    var chapterById = {}; chapters.forEach(function (c) { chapterById[c.id] = c; });
    var subRegion = {}; // 台本形式：小見出し段落 → その段落から始まる読む範囲
    if (!GRAPH) {
      var regionOf = {};
      Object.keys(nodes).forEach(function (id) { var n = nodes[id]; if (n.type === 'read') regionOf[n.range[0]] = n.range; });
      chapters.forEach(function (c) { (c.subheadings || []).forEach(function (s) { subRegion[s] = regionOf[s] || [s, s]; }); });
    }
    var sceneChapter = {};
    if (GRAPH) chapters.forEach(function (c) { (c.sections || []).forEach(function (s) { sceneChapter[s] = c.id; }); });
    function chapterOf(key, ctx) {
      if (ctx && ctx.indexOf('x:') === 0) return (chapterMap.extraParentChapter || {})[ctx.slice(2)] || null;
      if (GRAPH) {
        var sc = sceneOf(key);
        if (sceneChapter[sc]) return sceneChapter[sc];
        if (sc === 'bonus') return chapterMap.bonusParentChapter || null;
        if (has(chapterMap.extraParentChapter || {}, sc)) return chapterMap.extraParentChapter[sc];
        return null;
      }
      var p = +key;
      for (var i = 0; i < chapters.length; i++) if (p >= chapters[i].firstParagraph && p <= chapters[i].lastParagraph) return chapters[i].id;
      return null;
    }
    function subOf(key, ctx) {
      if (ctx && ctx.indexOf('x:') === 0) return null;
      var ch = chapterById[chapterOf(key, ctx)];
      if (!ch) return null;
      if (GRAPH) {
        var sc = sceneOf(key);
        if (sc === 'bonus') return 'bonus';
        return ch.sections && ch.sections[0] !== sc ? sc : null;
      }
      var p = +key, subs = ch.subheadings || [];
      for (var i = 0; i < subs.length; i++) { var r = subRegion[subs[i]]; if (p >= r[0] && p <= r[1]) return String(subs[i]); }
      return null;
    }
    function subTitle(sub) {
      if (sub == null) return '';
      if (GRAPH) return story.scenes[sub] ? story.scenes[sub].title : '';
      return story.source[+sub] ? story.source[+sub].text : '';
    }
    function chapterTitle(id) { return chapterById[id] ? chapterById[id].title : ''; }

    // ================= 証拠の節目 =================
    var milestones = [];
    if (!GRAPH) {
      milestones = story.evidenceMilestones.map(function (m) {
        return { id: 'm' + m.afterParagraph, after: String(m.afterParagraph), item: m.item, refs: m.references.map(String), privateClipParagraph: m.privateClipParagraph };
      }).concat((opt.extraMilestones || []).map(function (m) { var c = clone(m); c.after = String(c.after); c.refs = (c.refs || []).map(String); return c; }));
    } else {
      milestones = Object.keys(story.evidence).map(function (id) {
        var e = story.evidence[id];
        return { id: id, after: e.unlockAfterLastBeatOf, item: e.title, refs: [e.unlockAfterLastBeatOf], chapterId: e.chapterId };
      });
    }
    var msByPara = {};
    milestones.forEach(function (m) { (msByPara[m.after] = msByPara[m.after] || []).push(m); });

    // ================= 寄り道会話（作品の形の違いをここでそろえる） =================
    var extras;
    if (!GRAPH) {
      extras = story.extras.map(function (x) {
        return { id: x.id, title: x.title, paras: shownKeys(x.read), raw: x, companion: null, measure: x.measure, compare: x.compare, threshold: x.value,
          gate: function (st) { return !!st.flags[x.gate]; },
          manual: function (st) { return !!st.flags[x.manualFrom]; },
          windowEnded: function (st) { return !!(x.autoWindowEndsAt && st.actsDone[x.autoWindowEndsAt]); },
          value: function (st, m) { return x.measure === 'distanceToTargetMeters' ? (m.distanceTo ? m.distanceTo[x.target] : null) : m[x.measure]; } };
      });
    } else {
      extras = Object.keys(story.walkingConversations).map(function (id) {
        var w = story.walkingConversations[id], sc = story.scenes[w.sceneId];
        var ok = function (st) {
          return w.afterCompletingAnyOf.some(function (n) { return !!st.done[n]; }) && (!w.companion || st.choices.companion === w.companion);
        };
        return { id: id, title: sc.title, paras: sc.paragraphs.map(function (r) { return r.id; }), raw: w, companion: w.companion || null,
          measure: w.metric, compare: w.op, threshold: w.threshold, target: w.beforeArrivalAt,
          gate: ok, manual: ok,
          windowEnded: function (st) { return !!st.arrivals[w.beforeArrivalAt]; },
          value: function (st, m) {
            if (w.metric === 'totalSteps') return m.estimatedStepsSinceStart;
            if (w.metric === 'totalWalkedM') return m.walkedMetersTotal;
            if (w.metric === 'distanceToSpotM') return m.distanceTo ? m.distanceTo[w.beforeArrivalAt] : null;
            if (w.metric === 'stepsSinceGate') { var g = (m.gateSteps || {})[id]; return typeof g === 'number' ? m.estimatedStepsSinceStart - g : null; }
            return null;
          } };
      });
    }
    var extraMap = {}; extras.forEach(function (x) { extraMap[x.id] = x; });
    function extraUnits(id) {
      var x = extraMap[id];
      if (!x) return [];
      if (!x._units) { x._units = []; x.paras.forEach(function (k) { unitsOf(k).forEach(function (u) { x._units.push(u); }); }); }
      return x._units;
    }

    // ================= 既読の枠 =================
    var seenCache = typeof WeakMap === 'function' ? new WeakMap() : null;
    function seenSet(st) {
      var c = seenCache && seenCache.get(st);
      if (c && c.arr === st.seen && c.len === st.seen.length) return c.set;
      var set = {}; st.seen.forEach(function (e) { set[e[0] + '|' + e[1]] = 1; });
      if (seenCache) seenCache.set(st, { arr: st.seen, len: st.seen.length, set: set });
      return set;
    }
    function addSeen(st, u, ctx) {
      var set = seenSet(st), k = u.para + '|' + u.beat;
      if (set[k]) return false;
      st.seen.push([u.para, u.beat, ctx]); set[k] = 1;
      if (seenCache) seenCache.set(st, { arr: st.seen, len: st.seen.length, set: set });
      return true;
    }
    function isSeen(st, p, b) { return !!seenSet(st)[p + '|' + b]; }

    // ================= 状態 =================
    function blankExtras() { return { notified: {}, opened: {}, done: {}, pos: {}, queue: [] }; }
    function initialState(mode, record) {
      var st = {
        v: STATE_VERSION, storyVersion: story.version || null, sha: SOURCE_HASH,
        mode: mode || 'virtual',
        pos: { n: null, p: null, b: null },
        flags: {}, choices: {}, actsDone: {}, done: {}, dest: {}, arrivals: {}, pendingArrival: null,
        evidence: [], read: [], seen: [], puzzles: {}, hints: {}, attempts: {}, deduce: null,
        sensors: {}, extras: blankExtras(),
        finished: false, lastEnding: null, lastChoiceNode: null,
        record: record ? clone(record) : { endingsRead: [], firstChoices: {}, clears: 0 }
      };
      go(st, entry, []);
      noteShown(st);
      return st;
    }

    function view(st) {
      if (st.finished) return { type: 'finished', ending: st.lastEnding };
      var node = nodes[st.pos.n];
      if (!node) return null;
      if (node.type === 'read') {
        var units = nodeUnits(node), i = unitIndex(node, st.pos.p, st.pos.b);
        if (i < 0) return null;
        var u = units[i];
        var ia = interrupts[u.para];
        if (ia && !st.actsDone[ia] && firstOfPara(units, i)) {
          return { type: 'act', id: ia, action: actions[ia], key: node.id + '|' + ia, interrupt: true, node: node.id, chapter: chapterOf(u.para) };
        }
        return { type: 'unit', key: node.id + '|' + u.para + '|' + u.beat, unit: u, node: node.id, index: i, count: units.length,
          chapter: chapterOf(u.para), sub: subOf(u.para), scene: node.scene || null };
      }
      if (node.type === 'act') return { type: 'act', id: node.act, action: actions[node.act], key: node.id + '|act', node: node.id, chapter: lastChapter(st) };
      return null;
    }
    function firstOfPara(units, i) { return i === 0 || units[i - 1].para !== units[i].para; }
    function lastChapter(st) {
      for (var i = st.seen.length - 1; i >= 0; i--) { var e = st.seen[i]; if (e[2] && e[2].indexOf('x:') === 0) continue; var c = chapterOf(e[0], e[2]); if (c) return c; }
      return null;
    }
    // 画面に出した単位を既読の枠に入れる（同じ単位は一度だけ）
    function noteShown(st) {
      var v = view(st);
      if (v && v.type === 'unit') addSeen(st, v.unit, st.pos.n);
    }

    function addEvidence(st, id, ev) {
      if (st.evidence.indexOf(id) >= 0) return false;
      st.evidence.push(id);
      ev.push({ type: 'evidence', id: id });
      return true;
    }
    function completePara(st, key, ev) {
      if (key.charAt(0) === '#') return;
      if (st.read.indexOf(key) < 0) st.read.push(key);
      (msByPara[key] || []).forEach(function (m) { addEvidence(st, m.id, ev); });
    }
    // fromPara の段落（見出しなら何もしない）から、toPara の直前の段落までを完了にする（toPara が null なら節点の最後まで）
    function crossParas(st, node, fromPara, toPara, ev) {
      nodeUnits(node);
      var s = fromPara && fromPara.charAt(0) !== '#' ? node._paraIndex[fromPara] : 0;
      var e = toPara ? node._paraIndex[toPara] : node.paras.length;
      for (var k = s; k < e; k++) completePara(st, node.paras[k], ev);
    }
    function finishNode(st, node, ev) {
      st.done[node.id] = true;
      ev.push({ type: 'done', node: node.id });
      recordGate(st, node.id);
    }
    // 「この節点を終えてから○歩」を数える寄り道のために、その時点の歩数を控える
    function recordGate(st, nodeId) {
      extras.forEach(function (x) {
        if (x.measure !== 'stepsSinceGate' || x.raw.afterCompletingAnyOf.indexOf(nodeId) < 0) return;
        var s = sensorsOf(st, st.mode);
        s.gateSteps = s.gateSteps || {};
        if (typeof s.gateSteps[x.id] !== 'number') s.gateSteps[x.id] = s.steps;
      });
    }
    // 節点 id から、次に読む単位か操作待ちまで進める（フラグ・分岐・結末はここで処理する）
    function go(st, id, ev) {
      for (var guard = 0; guard < 2000; guard++) {
        if (!id) { st.pos = { n: null, p: null, b: null }; return; }
        var node = nodes[id];
        if (!node) throw new Error('進行先がありません: ' + id);
        if (node.type === 'read') {
          var units = nodeUnits(node);
          var firstReal = null;
          for (var i = 0; i < units.length; i++) if (!units[i].synthetic) { firstReal = units[i]; break; }
          // 見えない部分だけの段落が先頭にあれば、表示できる最初の単位の前で越えたことにする
          crossParas(st, node, null, firstReal ? firstReal.para : null, ev);
          if (!units.length) { finishNode(st, node, ev); id = node.next; continue; }
          st.pos = { n: id, p: units[0].para, b: units[0].beat };
          return;
        }
        if (node.type === 'act') { st.pos = { n: id, p: null, b: null }; return; }
        if (node.type === 'flag') {
          if (!st.flags[node.flag]) { st.flags[node.flag] = true; ev.push({ type: 'flag', name: node.flag }); }
          st.done[id] = true; id = node.next; continue;
        }
        if (node.type === 'branch') {
          var to = node.cases[st.choices[node.variable]];
          if (to === undefined) throw new Error('分岐の値がありません: ' + node.variable);
          id = to; continue;
        }
        if (node.type === 'finish') {
          var end = node.ending || st.choices[node.endingVar];
          st.finished = true; st.lastEnding = end;
          if (st.record.endingsRead.indexOf(end) < 0) st.record.endingsRead.push(end);
          st.record.clears = (st.record.clears || 0) + 1;
          st.pos = { n: id, p: null, b: null };
          ev.push({ type: 'finish', ending: end });
          return;
        }
        id = node.next;
      }
      throw new Error('進行が循環しています');
    }

    // 一つ先の表示単位へ（同じ表示を二度送らないよう、画面が持つ key と照らし合わせる）
    function next(st, key) {
      var ev = [];
      var v = view(st);
      if (!v || v.type !== 'unit' || v.key !== key) return { ok: false, events: ev };
      var node = nodes[st.pos.n], units = nodeUnits(node), u = units[v.index], nu = units[v.index + 1];
      if (!nu || nu.para !== u.para) crossParas(st, node, u.para, nu ? nu.para : null, ev);
      if (nu) st.pos = { n: node.id, p: nu.para, b: nu.beat };
      else { finishNode(st, node, ev); go(st, node.next, ev); }
      noteShown(st);
      return { ok: true, events: ev };
    }

    // ---- 操作の判定 ----
    function checkDestination(actId, option) { return actions[actId].correct === option; }
    function checkOrder(actId, order) {
      var sol = actions[actId].solution;
      return order.length === sol.length && order.every(function (x, i) { return x === sol[i]; });
    }
    function readCharacters(actId, order) {
      var map = {};
      actions[actId].cards.forEach(function (c) { map[c[0]] = c[1]; });
      return order.map(function (x) { return map[x]; }).join('');
    }
    function matchReference(actId) {
      var a = actions[actId];
      if (a.specimen) return { fields: a.fields.slice(a.fields.length - a.specimen.length), values: a.specimen };
      return { fields: a.fields, values: a.candidates[a.correctCandidate - a.numberingStartsAt] };
    }
    function checkCandidate(actId, n) {
      var a = actions[actId], ref = matchReference(actId);
      var c = a.candidates[n - a.numberingStartsAt];
      if (!c) return { correct: false, diffs: [] };
      var off = a.fields.length - ref.fields.length;
      var diffs = [];
      ref.fields.forEach(function (f, i) { if (c[off + i] !== ref.values[i]) diffs.push({ field: f, expected: ref.values[i], actual: c[off + i] }); });
      return { correct: n === a.correctCandidate, diffs: diffs };
    }
    // しおりの答え：NFKC・前後の空白を除く・カタカナをひらがなに
    function normalizeAnswer(s) {
      var t = String(s == null ? '' : s);
      if (t.normalize) t = t.normalize('NFKC');
      t = t.replace(/^[\s　]+|[\s　]+$/g, '');
      return t.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    }
    function checkTextAnswer(actId, text) { return normalizeAnswer(text) === normalizeAnswer(actions[actId].answer); }

    function completeAct(st, key, result) {
      result = result || {};
      var ev = [];
      var v = view(st);
      if (!v || v.type !== 'act' || v.key !== key) return { ok: false, events: ev, error: 'stale' };
      var a = v.action, id = v.id, node = nodes[st.pos.n], nextId = node.next;
      if (v.interrupt) {
        if (result.skipped) st.puzzles[id] = 'skipped';
        else if (result.option === a.correct) st.puzzles[id] = 'solved';
        else return { ok: false, events: ev, error: 'wrong' };
        st.actsDone[id] = true;
        ev.push({ type: 'act', id: id });
        noteShown(st);
        return { ok: true, events: ev };
      }
      switch (a.kind) {
        case 'destination':
          if (result.option !== a.correct) return { ok: false, events: ev, error: 'wrong' };
          st.dest[id] = a.target; st.pendingArrival = a.target; break;
        case 'arrival':
          st.arrivals[a.visit] = { method: result.method || 'unknown' };
          st.pendingArrival = null; break;
        case 'evidence': addEvidence(st, a.add, ev); break;
        case 'reorder':
          if (!result.skipped && !checkOrder(id, result.order || [])) return { ok: false, events: ev, error: 'wrong' };
          st.puzzles[id] = result.skipped ? 'skipped' : 'solved'; break;
        case 'reveal': addEvidence(st, a.add, ev); break;
        case 'match':
          if (!result.skipped && !checkCandidate(id, result.candidate).correct) return { ok: false, events: ev, error: 'wrong' };
          st.puzzles[id] = result.skipped ? 'skipped' : 'solved';
          addEvidence(st, a.add, ev); break;
        case 'choice':
          if (!has(a.options, result.option)) return { ok: false, events: ev, error: 'invalid' };
          st.choices[a.stateKey] = result.option;
          if (!st.record.firstChoices[a.stateKey]) st.record.firstChoices[a.stateKey] = result.option;
          if (a.stateKey === 'endingChoice') st.lastChoiceNode = node.id;
          if (a.next) nextId = a.next[result.option];
          ev.push({ type: 'choice', key: a.stateKey, value: result.option }); break;
        case 'evidencePair': a.items.forEach(function (x) { addEvidence(st, x.id, ev); }); break;
        case 'overlay':
          if (!result.skipped && result.option !== a.correct) return { ok: false, events: ev, error: 'wrong' };
          st.puzzles[id] = result.skipped ? 'skipped' : 'solved';
          if (a.add) addEvidence(st, a.add, ev); break;
        case 'deduce':
          st.deduce = result.skipped ? { skipped: true } : { answers: result.answers || [] }; break;
        case 'textAnswer':
          if (result.skipped) { st.puzzles[id] = 'skipped'; nextId = a.skipNext; }
          else if (checkTextAnswer(id, result.text)) { st.puzzles[id] = 'solved'; nextId = a.solvedNext; }
          else return { ok: false, events: ev, error: 'wrong' };
          break;
        default: return { ok: false, events: ev, error: 'unknown' };
      }
      st.actsDone[id] = true;
      ev.push({ type: 'act', id: id });
      st.done[node.id] = true; ev.push({ type: 'done', node: node.id }); recordGate(st, node.id);
      go(st, nextId, ev);
      noteShown(st);
      return { ok: true, events: ev };
    }

    // 到着待ちの地点（到着の操作画面が表示中のときだけ）
    function arrivalTarget(st) {
      var v = view(st);
      return v && v.type === 'act' && v.action.kind === 'arrival' ? v.action.target : null;
    }

    // 結末の一覧（作品データから）
    var endings = [];
    if (!GRAPH) {
      Object.keys(nodes).forEach(function (id) {
        var n = nodes[id];
        if (n.type === 'act' && actions[n.act].kind === 'choice' && actions[n.act].stateKey === 'endingChoice') {
          Object.keys(actions[n.act].options).forEach(function (k) { if (endings.indexOf(k) < 0) endings.push(k); });
        }
      });
    } else {
      Object.keys(nodes).forEach(function (id) { if (nodes[id].type === 'finish' && endings.indexOf(nodes[id].ending) < 0) endings.push(nodes[id].ending); });
    }
    function endingChapter(k) { return chapterById['ending:' + k] ? 'ending:' + k : null; }

    // 最後の選択から別の結末を読む
    function lastChoiceNodeOf(st) {
      if (st.lastChoiceNode && nodes[st.lastChoiceNode]) return st.lastChoiceNode;
      var found = null;
      Object.keys(nodes).forEach(function (id) {
        var n = nodes[id];
        if (n.type !== 'act') return;
        var a = actions[n.act];
        if (a.kind !== 'choice' || a.stateKey !== 'endingChoice') return;
        if (!GRAPH || has(a.options, st.lastEnding)) found = id;
      });
      return found;
    }
    function replayFromLastChoice(st) {
      if (!st.finished) return false;
      var id = lastChoiceNodeOf(st);
      if (!id) return false;
      st.pos = { n: id, p: null, b: null };
      delete st.choices.endingChoice; delete st.actsDone[nodes[id].act]; delete st.done[id];
      st.finished = false; st.lastEnding = null;
      return true;
    }
    function restart(st, mode) { return initialState(mode || (st && st.mode), st && st.record); }

    // ---- 計測値（モード別に集計値だけ保持） ----
    function sensorsOf(st, mode) {
      return st.sensors[mode] || (st.sensors[mode] = { walkedAfterPrologue: 0, walkedTotal: 0, steps: 0 });
    }
    var walkGate = GRAPH ? null : ((story.extras.filter(function (x) { return x.measure === 'walkedMetersAfterPrologue'; })[0] || {}).gate || 'prologueDone');
    function addMovement(st, mode, meters) {
      if (!(meters > 0) || !isFinite(meters)) return;
      var s = sensorsOf(st, mode);
      s.walkedTotal += meters;
      if (walkGate && st.flags[walkGate]) s.walkedAfterPrologue += meters;
    }
    function addSteps(st, mode, n) {
      if (!(n > 0) || !isFinite(n)) return;
      sensorsOf(st, mode).steps += n;
    }
    function measures(st, mode, distanceTo) {
      var s = sensorsOf(st, mode);
      return { walkedMetersAfterPrologue: s.walkedAfterPrologue, walkedMetersTotal: s.walkedTotal, estimatedStepsSinceStart: s.steps,
        distanceTo: distanceTo || {}, gateSteps: s.gateSteps || {} };
    }

    // ---- 寄り道会話 ----
    function cmp(v, op, x) { return op === '>=' ? v >= x : op === '<=' ? v <= x : op === '>' ? v > x : op === '<' ? v < x : false; }
    function evaluateExtras(st, m) {
      var fired = [];
      extras.forEach(function (x) {
        if (st.extras.notified[x.id] || st.extras.opened[x.id]) return;
        if (!x.gate(st) || x.windowEnded(st)) return;
        var val = x.value(st, m);
        if (val === null || val === undefined || !isFinite(val)) return;
        if (!cmp(val, x.compare, x.threshold)) return;
        st.extras.notified[x.id] = true;
        st.extras.queue.push(x.id);
        fired.push(x.id);
      });
      return fired;
    }
    function extrasAvailable(st) { return extras.filter(function (x) { return x.manual(st); }); }
    // 開く：途中まで読んだ会話は続きから、読み終えた会話は最初から（読み直しは既読を二重に足さない）
    function openExtra(st, id) {
      var x = extraMap[id];
      if (!x || !x.manual(st)) return false;
      var ex = st.extras, units = extraUnits(id);
      if (!units.length) return false;
      ex.opened[id] = true;
      ex.queue = ex.queue.filter(function (q) { return q !== id; });
      if (!ex.pos[id] || extraIndex(id, ex.pos[id]) < 0 || (ex.done[id] && extraIndex(id, ex.pos[id]) === units.length - 1)) ex.pos[id] = { p: units[0].para, b: units[0].beat };
      addSeen(st, units[extraIndex(id, ex.pos[id])], 'x:' + id);
      return true;
    }
    function extraIndex(id, pos) {
      var units = extraUnits(id);
      for (var i = 0; i < units.length; i++) if (units[i].para === pos.p && units[i].beat === pos.b) return i;
      // 今は表示しない位置：同じ会話の次の単位
      var order = extraMap[id].paras, pi = order.indexOf(pos.p);
      if (pi < 0) return -1;
      for (var k = 0; k < units.length; k++) { var ui = order.indexOf(units[k].para); if (ui > pi || (ui === pi && units[k].beat > pos.b)) return k; }
      return units.length - 1;
    }
    function extraView(st, id) {
      var units = extraUnits(id), pos = st.extras.pos[id];
      if (!pos) return null;
      var i = extraIndex(id, pos);
      if (i < 0) return null;
      var u = units[i];
      return { unit: u, index: i, count: units.length, key: 'x:' + id + '|' + u.para + '|' + u.beat, done: !!st.extras.done[id], last: i === units.length - 1 };
    }
    function extraNext(st, id, key) {
      var v = extraView(st, id);
      if (!v || v.key !== key) return { ok: false };
      var units = extraUnits(id);
      if (v.index + 1 < units.length) {
        var u = units[v.index + 1];
        st.extras.pos[id] = { p: u.para, b: u.beat };
        addSeen(st, u, 'x:' + id);
        return { ok: true, end: false };
      }
      st.extras.done[id] = true;
      return { ok: true, end: true };
    }
    function dismissExtra(st, id) { st.extras.queue = st.extras.queue.filter(function (q) { return q !== id; }); }

    // ================= 互換性と旧セーブの移行 =================
    function isCompatible(st) {
      if (!st || st.v !== STATE_VERSION || st.sha !== SOURCE_HASH) return false;
      try { return !!view(st); } catch (e) { return false; }
    }
    // 位置が今は表示しない単位・存在しない単位を指すとき、同じ経路で次に表示できる単位か次の操作待ちへ移す（証拠などは一度だけ通す）
    function normalize(st) {
      var ev = [];
      if (st.finished) return ev;
      var node = nodes[st.pos.n];
      if (!node) throw new Error('保存された位置が作品にありません');
      if (node.type === 'read' && unitIndex(node, st.pos.p, st.pos.b) < 0) {
        var i = nextVisibleIndex(node, st.pos.p, st.pos.b);
        if (i >= 0) {
          var u = nodeUnits(node)[i];
          if (st.pos.p && st.pos.p !== u.para && has(node._paraIndex, st.pos.p)) crossParas(st, node, st.pos.p, u.para, ev);
          st.pos = { n: node.id, p: u.para, b: u.beat };
        } else {
          if (has(node._paraIndex, st.pos.p)) crossParas(st, node, st.pos.p, null, ev);
          finishNode(st, node, ev); go(st, node.next, ev);
        }
      } else if (node.type !== 'read' && node.type !== 'act' && node.type !== 'finish') go(st, node.id, ev);
      noteShown(st);
      return ev;
    }

    // 旧版（版1）のページ分割。旧セーブの pos.p（旧ページ番号）を段落に直すためだけに使う。
    var MAX = 230, legacyCache = {};
    function legacyPages(a, b) {
      var k = a + '-' + b;
      if (legacyCache[k]) return legacyCache[k];
      var S = story.source, idx = [];
      for (var i = a; i <= b; i++) if (SHOWN[S[i].role]) idx.push(i);
      var pages = [], cur = [], chars = 0;
      for (var j = 0; j < idx.length; j++) {
        var p = idx[j], L = S[p].text.length;
        if (S[p].role === 'title') { if (cur.length) pages.push(cur); cur = [p]; chars = 0; continue; }
        var last = cur.length ? cur[cur.length - 1] : null;
        var onlyTitle = cur.length === 1 && S[cur[0]].role === 'title';
        var keepWithLine = last !== null && !!S[last].speaker && !S[p].speaker && L <= 70 && chars + L <= MAX + 110;
        if (cur.length && !onlyTitle && (chars + L > MAX || cur.length >= 5) && !keepWithLine) { pages.push(cur); cur = []; chars = 0; }
        cur.push(p); chars += L;
      }
      if (cur.length) pages.push(cur);
      return (legacyCache[k] = pages);
    }
    function ctxOfPara(key) {
      if (GRAPH) return null;
      var found = null;
      Object.keys(nodes).forEach(function (id) { var n = nodes[id]; if (!found && n.type === 'read' && n.paras.indexOf(key) >= 0) found = id; });
      return found;
    }
    // 旧セーブ（版1）を一度だけ版2へ移す。読み込みに失敗したら例外を投げる（黙って新規開始にしない）。
    function migrate(raw) {
      if (!raw || typeof raw !== 'object') throw new Error('保存データの形式が違います');
      if (raw.v === STATE_VERSION) {
        if (raw.sha !== SOURCE_HASH) throw new Error('保存したときと作品の原稿が違います');
        var st2 = raw;
        if (!st2.seen) st2.seen = [];
        normalize(st2);
        if (!view(st2)) throw new Error('保存された位置を開けません');
        return { state: st2, migrated: false };
      }
      if (raw.v !== 1 || GRAPH) throw new Error('この版では読めない保存データです（版' + raw.v + '）');
      if (raw.sha !== SOURCE_HASH) throw new Error('保存したときと作品の原稿が違います');
      var st = clone(raw);
      st.v = STATE_VERSION; st.migratedFrom = 1;
      st.read = (raw.read || []).map(String);
      st.seen = []; st.done = st.done || {}; st.lastChoiceNode = null;
      // 旧 read の既読段落を、新しい表示単位へ展開する（元の順）
      st.read.forEach(function (k) { var ctx = ctxOfPara(k); unitsOf(k).forEach(function (u) { addSeen(st, u, ctx); }); });
      // 旧 pos.s/c/p → 同じ枝・地点・操作待ち。p は旧ページ番号なので、そのページの先頭段落から再開する
      if (!raw.finished) {
        var pos = raw.pos || { s: 0, c: 0, p: 0 }, item = story.script[pos.s];
        if (!item) throw new Error('保存された位置が作品にありません');
        var id;
        if (item.branch) {
          var v = raw.choices ? raw.choices[item.branch] : undefined;
          if (!item.cases[v] || !item.cases[v][pos.c]) throw new Error('保存された分岐の位置が作品にありません');
          id = nid(pos.s, v, pos.c); item = item.cases[v][pos.c];
        } else id = nid(pos.s);
        if (item.read) {
          var pages = legacyPages(item.read[0], item.read[1]);
          var page = pages[Math.max(0, Math.min(pos.p || 0, pages.length - 1))];
          st.pos = { n: id, p: String(page[0]), b: -1 };
        } else st.pos = { n: id, p: null, b: null };
        // 通過済みの節点（寄り道の条件に使う）を旧フラグと操作から復元する
        Object.keys(nodes).forEach(function (k) { var n = nodes[k]; if (n.type === 'act' && raw.actsDone && raw.actsDone[n.act]) st.done[k] = true; });
      } else {
        var fin = null; Object.keys(nodes).forEach(function (k) { if (nodes[k].type === 'finish') fin = k; });
        st.pos = { n: fin, p: null, b: null };
      }
      var ex = raw.extras || {};
      // 旧画面の「開いた」は開いた記録として残す。新方式で何コマ読んだかとは混ぜない（続きは最初から読める）
      st.extras = { notified: clone(ex.notified || {}), opened: clone(ex.read || {}), done: {}, pos: {}, queue: (ex.queue || []).slice() };
      normalize(st);
      if (!view(st)) throw new Error('保存された位置を開けません');
      return { state: st, migrated: true };
    }

    return {
      STATE_VERSION: STATE_VERSION, kind: GRAPH ? 'graph' : 'script', story: story, nodes: nodes, entry: entry, actions: actions,
      milestones: milestones, extras: extras, endings: endings, interrupts: interrupts,
      unitsOf: unitsOf, nodeUnits: nodeUnits, paraText: paraText, extraUnits: extraUnits, extraById: function (id) { return extraMap[id]; },
      chapters: chapters, chapterOf: chapterOf, subOf: subOf, subTitle: subTitle, chapterTitle: chapterTitle, endingChapter: endingChapter, lastChapter: lastChapter,
      initialState: initialState, isCompatible: isCompatible, migrate: migrate, normalize: normalize, legacyPages: legacyPages,
      view: view, next: next, completeAct: completeAct, isSeen: isSeen,
      checkDestination: checkDestination, checkOrder: checkOrder, readCharacters: readCharacters, checkCandidate: checkCandidate,
      matchReference: matchReference, checkTextAnswer: checkTextAnswer, normalizeAnswer: normalizeAnswer, walkGate: walkGate,
      arrivalTarget: arrivalTarget, replayFromLastChoice: replayFromLastChoice, restart: restart,
      sensorsOf: sensorsOf, addMovement: addMovement, addSteps: addSteps, measures: measures,
      evaluateExtras: evaluateExtras, extrasAvailable: extrasAvailable, openExtra: openExtra, extraView: extraView, extraNext: extraNext,
      dismissExtra: dismissExtra
    };
  }

  // 本文の連結 SHA-256 の入力（検査用・旧作）
  function sourceJoined(story) { return story.source.map(function (p) { return p.text; }).join('\n'); }
  // お台場の場面ごとの検査入力
  function sceneJoined(scene) { return scene.paragraphs.map(function (r) { return r.text; }).join('\n'); }

  return { create: create, sourceJoined: sourceJoined, sceneJoined: sceneJoined, STATE_VERSION: STATE_VERSION };
});
