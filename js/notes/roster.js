"use strict";
/* ---------- 角色列篩選：左邊小搜尋框（名字或羈絆名）、費用按鈕、只看沒寫 ----------
   只把不符合的頭像藏起來，不重畫；renderFilm() 重畫完會再呼叫 applyRoster() 套回去。
   跟頂端的「/」搜尋不同：這個是邊看邊縮小頭像列，那個是直接跳過去。 */
const rq = $('#rq'), rcost = $('#rcost'), rtodo = $('#rtodo');
let rCost = 0;   // 0 = 全部費用
rcost.innerHTML = [...new Set(UNITS.map(u => u.cost))].map(c => `<button data-rc="${c}" style="--cc:${COST_VAR(c)}">${c}</button>`).join('');
const rnorm = x => x.toLowerCase().replace(/[^a-z0-9一-鿿]/g, '');
function rosterMatch(u, s) {
  return (!rCost || u.cost === rCost) && (!rtodo.checked || !note('unit', u.id)) &&
    (!s || [u.name, u.name_en, ...u.traits.flatMap(t => [T[t].name, T[t].name_en])].some(n => rnorm(n || '').includes(s)));   // 中英文都可以
}
function applyRoster() {
  const s = rnorm(rq.value), on = !!(s || rCost || rtodo.checked);
  let n = 0;
  film.querySelectorAll('.f').forEach(f => { const ok = rosterMatch(U[f.dataset.unit], s); f.hidden = !ok; n += ok; });
  film.querySelectorAll('.grp').forEach(g => g.hidden = !g.querySelector('.f:not([hidden])'));
  film.classList.toggle('filtered', on);
  let empty = film.querySelector('.none');
  if (!n && !empty) film.insertAdjacentHTML('beforeend', '<span class="none">沒有符合的英雄</span>');
  if (n && empty) empty.remove();
  rcost.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.rc === rCost));
  $('#rclear').hidden = !on;
  if (on) film.scrollLeft = 0;
}
rq.addEventListener('input', applyRoster);
rq.addEventListener('keydown', e => {
  if (e.key === 'Enter') { const f = film.querySelector('.f:not([hidden])'); if (f) { e.preventDefault(); go('unit', f.dataset.unit); } }
  if (e.key === 'Escape' && rq.value) { e.stopPropagation(); rq.value = ''; applyRoster(); }
});
rcost.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; rCost = rCost === +b.dataset.rc ? 0 : +b.dataset.rc; applyRoster(); });
rtodo.addEventListener('change', applyRoster);
$('#rclear').onclick = () => { rq.value = ''; rCost = 0; rtodo.checked = false; applyRoster(); };
