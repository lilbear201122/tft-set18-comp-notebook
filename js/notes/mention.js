"use strict";
/* ---------- @ 補全：打 @ 加幾個字，選英雄或羈絆插入名字 ---------- */
const mention = document.getElementById('mention');
let mTa = null, mHits = [], mAct = 0, mStart = 0;
const mNorm = x => x.toLowerCase().replace(/[^a-z0-9]/g, '');
function mentionCheck(ta) {
  const before = ta.value.slice(0, ta.selectionStart), m = /@([^\s@]{0,20})$/.exec(before);
  if (!m) return mentionClose();
  const q = mNorm(m[1]);
  mHits = ENTITIES.filter(e => mNorm(e.name).includes(q)).sort((a, b) => mNorm(b.name).startsWith(q) - mNorm(a.name).startsWith(q)).slice(0, 7);
  if (!mHits.length) return mentionClose();
  mTa = ta; mStart = m.index; mAct = 0;
  const r = ta.getBoundingClientRect(), lines = before.split('\n').length;
  mention.style.left = Math.min(r.left + 12, innerWidth - 250) + 'px';
  mention.style.top = Math.min(r.top + 10 + lines * 24, innerHeight - 260) + 'px';
  drawMention(); mention.classList.add('on');
}
function drawMention() {
  mention.innerHTML = mHits.map((e, i) => `<div class="${i === mAct ? 'act' : ''}" data-i="${i}">${e.img ? `<img src="${e.img}">` : ''}${esc(e.name)}<small>${e.kind === 'unit' ? U[e.id].cost + ' 費' : '羈絆'}</small></div>`).join('');
}
function mentionClose() { mention.classList.remove('on'); mTa = null; }
function mentionPick(e) {
  const ta = mTa, end = ta.selectionStart, ins = e.name + ' ';
  ta.value = ta.value.slice(0, mStart) + ins + ta.value.slice(end);
  ta.setSelectionRange(mStart + ins.length, mStart + ins.length);
  mentionClose(); ta.dispatchEvent(new Event('input', { bubbles: true }));
}
main.addEventListener('keydown', e => {
  if (!mention.classList.contains('on') || e.target !== mTa) return;
  if (e.key === 'ArrowDown') { mAct = (mAct + 1) % mHits.length; drawMention(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { mAct = (mAct - 1 + mHits.length) % mHits.length; drawMention(); e.preventDefault(); }
  else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); mentionPick(mHits[mAct]); }
  else if (e.key === 'Escape') { e.stopPropagation(); mentionClose(); }
}, true);
mention.addEventListener('mousedown', e => { const d = e.target.closest('[data-i]'); if (d) { e.preventDefault(); mentionPick(mHits[+d.dataset.i]); } });
main.addEventListener('focusout', () => setTimeout(() => { if (!mention.matches(':hover')) mentionClose(); }, 100));
