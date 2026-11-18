"use strict";
/* ---------- 滑鼠停留資訊卡 ---------- */
const hc = $('#hc'); let hcT = null, hcFor = null;
function cardHtml(kind, id) {
  if (kind === 'unit') { const u = U[id], n = note('unit', id);
    return `<div class="art" style="background-image:url('${u.splash}')"><h3>${esc(u.name)}</h3><div class="tl">${u.traits.map(t => `<span>${T[t].icon ? `<img src="${T[t].icon}">` : ''}${esc(T[t].name)}</span>`).join('')}</div>
      <span class="c" style="background:${COST_VAR(u.cost)}">${u.cost} 費</span></div>
      <div class="body"><div class="ab"><img src="${u.abilityIcon}" onerror="this.remove()"><b>${esc(u.ability)}</b>${u.stats.mana ? `<span class="mana">◆ ${u.stats.mana0 || 0}/${u.stats.mana}</span>` : ''}</div>
      <p>${esc(u.abilityDesc)}</p>${u.unlock ? `<p style="color:var(--warn-ink);-webkit-line-clamp:3">解鎖：${esc(u.unlock)}</p>` : ''}${n ? `<div class="my">${esc(n)}</div>` : ''}</div>`; }
  const t = T[id], n = note('trait', id), ms = MEMBERS[id] || [];
  return `<div class="th">${t.icon ? `<img src="${t.icon}">` : ''}<h3>${esc(t.name)}</h3><small>${TYPE_LABEL[t.type] || t.type}</small></div><div class="pipsrow">${pips(t)}</div>
    <div class="body" style="padding-top:4px"><p>${esc(t.desc)}</p><div class="mem">${ms.map(m => `<img src="${U[m].img}" style="border-color:${COST_VAR(U[m].cost)}">`).join('')}</div>${n ? `<div class="my">${esc(n)}</div>` : ''}</div>`;
}
function showCard(el) {
  const kind = el.dataset.unit ? 'unit' : 'trait', id = el.dataset.unit || el.dataset.trait;
  if (hcFor === el) return; hcFor = el;
  hc.innerHTML = cardHtml(kind, id);
  const r = el.getBoundingClientRect(), w = 300, h = hc.offsetHeight || 360;
  let x = r.right + 10, y = r.top;
  if (x + w > innerWidth - 8) x = r.left - w - 10;
  if (x < 8) { x = Math.min(innerWidth - w - 8, Math.max(8, r.left)); y = r.bottom + 10; }
  y = Math.max(8, Math.min(y, innerHeight - h - 8));
  hc.style.left = x + 'px'; hc.style.top = y + 'px'; hc.classList.add('on');
}
function hideCard() { clearTimeout(hcT); hc.classList.remove('on'); hcFor = null; }
document.addEventListener('mouseover', e => {
  const el = e.target.closest('.f, .m, .tchip, .lh .tn, .pill, .who b, .peek b, .back .row, .ref');
  if (!el || film.classList.contains('dragging') || (el.dataset.unit === cur.id && el.closest('.film'))) { if (!el) hideCard(); return; }
  const tgt = el.dataset.unit || el.dataset.trait ? el : el.closest('[data-unit],[data-trait]'); if (!tgt) return;
  clearTimeout(hcT); hcT = setTimeout(() => showCard(tgt), hc.classList.contains('on') ? 60 : 280);
});
addEventListener('scroll', hideCard, true);
