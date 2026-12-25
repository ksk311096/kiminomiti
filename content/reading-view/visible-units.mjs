// One reader per story. Keep original beat indices for saves and milestones.
export function createReadingView(beatData, overlay) {
  if (beatData.workId !== overlay.workId) throw new Error("作品IDが一致しません");
  const editsByParagraph = new Map();
  for (const edit of overlay.edits) {
    const beat = beatData.paragraphs[edit.paragraph]?.[edit.beat];
    if (beat?.kind !== "narration" || typeof edit.display !== "string") {
      throw new Error("地の文の表示指定を確認してください: " + edit.paragraph);
    }
    let edits = editsByParagraph.get(edit.paragraph);
    if (!edits) {
      edits = new Map();
      editsByParagraph.set(edit.paragraph, edits);
    }
    if (edits.has(edit.beat)) throw new Error("表示指定が重複しています: " + edit.paragraph);
    edits.set(edit.beat, edit);
  }
  return function visibleUnits(paragraph, sourceText) {
    const key = String(paragraph);
    const units = beatData.paragraphs[key];
    if (!units) throw new Error("段落が見つかりません: " + key);
    const visible = [];
    for (const [index, unit] of units.entries()) {
      const original = sourceText.slice(unit.bodyStart ?? unit.start, unit.end);
      const edit = editsByParagraph.get(key)?.get(index);
      if (edit && edit.raw !== original) throw new Error("原稿と表示指定が一致しません: " + key);
      const text = edit ? edit.display : original;
      if (text.trim()) visible.push({ ...unit, paragraph: key, beat: index, text });
    }
    return visible;
  };
}
