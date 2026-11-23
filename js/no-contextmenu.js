/* 關掉瀏覽器的右鍵選單：頁面上的右鍵留給工具自己用（例如右鍵移除英雄）。
   例外：輸入框、文字框、可編輯區，還有已經反白選取文字時，照常跳選單（要能複製貼上）。 */
document.addEventListener('contextmenu', (e)=>{
  const t = e.target;
  if (t.closest && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
  const sel = window.getSelection && window.getSelection();
  if (sel && !sel.isCollapsed && String(sel).trim()) return;
  e.preventDefault();
});
