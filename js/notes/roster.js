"use strict";
/* ---------- 角色列篩選：左邊小搜尋框（中英文名或羈絆名）、費用按鈕；最上面「英雄｜羈絆」切換角色列 ----------
   「只看沒寫」2026-11-26 拿掉（使用者覺得不實用、還多佔一行；找沒寫的用「下一個沒寫的」N 鍵）。
   只把不符合的頭像藏起來，不重畫；renderFilm() 重畫完會再呼叫 applyRoster() 套回去。
   跟頂端的「/」搜尋不同：這個是邊看邊縮小頭像列，那個是直接跳過去。 */
const rq = $('#rq'), rcost = $('#rcost');
let rCost = 0;   // 0 = 全部費用
rcost.innerHTML = [...new Set(UNITS.map(u => u.cost))].map(c => `<button data-rc="${c}" style="--cc:${COST_VAR(c)}">${c}</button>`).join('');
const rnorm = x => x.toLowerCase().replace(/[^a-z0-9一-鿿]/g, '');
function rosterMatch(u, s) {
  return (!rCost || u.cost === rCost) &&
    (!s || [u.name, u.name_en, ...u.traits.flatMap(t => [T[t].name, T[t].name_en])].some(n => rnorm(n || '').includes(s))
      || aliasHit(u.id, rq.value) || u.traits.some(t => aliasHit(t, rq.value)));   // 中英文、俗稱都可以
}
function applyRoster() {
  const traits = filmMode === 'trait', s = rnorm(rq.value), on = !!(s || (!traits && rCost));
  rcost.hidden = traits; rq.placeholder = traits ? '篩選：羈絆名' : '篩選：英雄或羈絆名';
  let n = 0;
  film.querySelectorAll('.f').forEach(f => {
    const ok = f.dataset.trait ? (!s || [T[f.dataset.trait].name, T[f.dataset.trait].name_en].some(x => rnorm(x || '').includes(s)) || aliasHit(f.dataset.trait, rq.value)) : rosterMatch(U[f.dataset.unit], s);
    f.hidden = !ok; n += ok; });
  film.querySelectorAll('.grp').forEach(g => g.hidden = !g.querySelector('.f:not([hidden])'));
  film.classList.toggle('filtered', on);
  let empty = film.querySelector('.none');
  if (!n && !empty) film.insertAdjacentHTML('beforeend', `<span class="none">沒有符合的${traits ? '羈絆' : '英雄'}</span>`);
  if (n && empty) empty.remove();
  rcost.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.rc === rCost));
  $('#rclear').hidden = !on;
  if (on) film.scrollLeft = 0;
}
rq.addEventListener('input', applyRoster);
rq.addEventListener('keydown', e => {
  if (e.key === 'Enter') { const f = film.querySelector('.f:not([hidden])'); if (f) { e.preventDefault(); f.dataset.trait ? go('trait', f.dataset.trait) : go('unit', f.dataset.unit); } }
  if (e.key === 'Escape' && rq.value) { e.stopPropagation(); rq.value = ''; applyRoster(); }
});
rcost.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; rCost = rCost === +b.dataset.rc ? 0 : +b.dataset.rc; applyRoster(); });
$('#rclear').onclick = () => { rq.value = ''; rCost = 0; applyRoster(); };
$('#vtog').addEventListener('click', e => { const b = e.target.closest('[data-film]'); if (!b || b.dataset.film === filmMode) return;
  filmMode = b.dataset.film; film.scrollLeft = 0; renderFilm(); });
