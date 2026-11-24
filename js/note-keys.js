"use strict";
/* 英雄筆記的舊 key 換新 key（2026-11-25 起資料改讀遊戲資料，key 從 MetaTFT 網頁的 DA_19_Elise 換成遊戲檔的 DA_Elise19）。
   對照表是 NOTES_DATA.oldIds（js/notes/data.js，由 data/notes-id-map.set<N>.json 來），要在這支前面載入。
   英雄筆記頁（notes.html）讀到存檔就換，換了會存回去：本機和朋友雲端的存檔都在下次打開時轉好，不用去改伺服器上的資料。
   筆記本頁的資訊卡（hovercard.js）只讀不存，讀到也換一次再用。
   規則：新 key 已經有內容就不蓋（不丟任何一則），舊 key 的內容留在 _舊key 底下；合作組合的 key（成員排序後用 + 串）也換。 */
function migrateNoteKeys(notes) {
  const map = (typeof NOTES_DATA !== 'undefined' && NOTES_DATA.oldIds) || {};
  let changed = false;
  const conv = id => map[id] || id;
  ['unit', 'trait'].forEach(kind => {
    const box = notes[kind];
    if (!box) return;
    Object.keys(box).forEach(old => {
      const neu = map[old];
      if (!neu || neu === old) return;
      if (box[neu] && box[neu].text) {
        notes._舊key = notes._舊key || {};
        notes._舊key[kind + ':' + old] = box[old];
      } else box[neu] = box[old];
      delete box[old];
      changed = true;
    });
  });
  if (notes.collab) {
    Object.keys(notes.collab).forEach(old => {
      const neu = old.split('+').map(conv).sort().join('+');
      if (neu === old) return;
      if (notes.collab[neu] && notes.collab[neu].text) {
        notes._舊key = notes._舊key || {};
        notes._舊key['collab:' + old] = notes.collab[old];
      } else notes.collab[neu] = notes.collab[old];
      delete notes.collab[old];
      changed = true;
    });
  }
  return changed;
}
