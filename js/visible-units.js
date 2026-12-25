/*
 * 表示単位の取り出し（content/reading-view/visible-units.mjs と同じ処理をブラウザ・Node の両方で使える形にしたもの）
 * createReadingView(beatData, overlay) を作品ごとに一度呼び、戻り値に段落IDと段落の原文を渡すと、
 * プレイヤーが読む順に { paragraph, beat, kind, label?, text, … } が返る。
 * ・text は raw.slice(bodyStart ?? start, end) に作品別の表示指定（地の文の差し替え）を当てたもの。
 * ・空になった単位（話者を示すだけの説明）は返さない。beat は元の段落内の表示番号（保存に使う）。
 * 同一性は tests/unit/visible-units.test.mjs で元の .mjs と全段落について照合している。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HTB_VisibleUnits = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function createReadingView(beatData, overlay) {
    if (beatData.workId !== overlay.workId) throw new Error('作品IDが一致しません');
    var editsByParagraph = {};
    overlay.edits.forEach(function (edit) {
      var units = beatData.paragraphs[edit.paragraph];
      var beat = units ? units[edit.beat] : undefined;
      if (!beat || beat.kind !== 'narration' || typeof edit.display !== 'string') {
        throw new Error('地の文の表示指定を確認してください: ' + edit.paragraph);
      }
      var edits = editsByParagraph[edit.paragraph] || (editsByParagraph[edit.paragraph] = {});
      if (Object.prototype.hasOwnProperty.call(edits, edit.beat)) throw new Error('表示指定が重複しています: ' + edit.paragraph);
      edits[edit.beat] = edit;
    });
    return function visibleUnits(paragraph, sourceText) {
      var key = String(paragraph);
      var units = beatData.paragraphs[key];
      if (!units) throw new Error('段落が見つかりません: ' + key);
      var visible = [];
      var edits = editsByParagraph[key];
      for (var index = 0; index < units.length; index++) {
        var unit = units[index];
        var from = unit.bodyStart !== undefined && unit.bodyStart !== null ? unit.bodyStart : unit.start;
        var original = sourceText.slice(from, unit.end);
        var edit = edits && Object.prototype.hasOwnProperty.call(edits, index) ? edits[index] : null;
        if (edit && edit.raw !== original) throw new Error('原稿と表示指定が一致しません: ' + key);
        var text = edit ? edit.display : original;
        if (text.trim()) {
          var out = {};
          for (var f in unit) if (Object.prototype.hasOwnProperty.call(unit, f)) out[f] = unit[f];
          out.paragraph = key; out.beat = index; out.text = text;
          visible.push(out);
        }
      }
      return visible;
    };
  }
  return { createReadingView: createReadingView };
});
