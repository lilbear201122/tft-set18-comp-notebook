"use strict";
/* ---------- 字卡內容排版（只影響顯示，存檔裡的文字不動） ----------
   1. tidyText：中文和英文／數字之間補空白，中文之間的半形逗號、分號、冒號換成全形（照 theme/DESIGN.md 的文字規則）。
   2. parseNote：把一長段拆成「步驟列表」：
      - 換行＝新的一段（只有箭頭序列的行例外：接在上一個「N 階段」底下）；
      - 「N 階段」＝新的一段，這段後面的箭頭序列（經 → 買 → 刷…）各放一行子行，括號裡的備註跟在該行後面；
      - 沒有階段、但有分號的，照分號拆成一行一行。
   3. richText：數字（6、4-5、20+x、84 轉 95 的數字）加粗；箭頭序列的 買／賣／刷／經 上色。
   為什麼只在顯示時做：使用者的原文是資料，排版規則以後可能再調，改顯示不會弄壞存檔，也不用跑轉檔。 */
const CJK='\\u2e80-\\u2eff\\u3040-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff';
const RE_CJK_ASCII=new RegExp('(['+CJK+'])([A-Za-z0-9])','g');
const RE_ASCII_CJK=new RegExp('([A-Za-z0-9%])(['+CJK+'])','g');
const RE_HALF_PUNCT=new RegExp('(['+CJK+'）])\\s*([,;:])\\s*','g');
const FULL={',':'，',';':'；',':':'：'};
function tidyText(s){
  return String(s||'')
    .replace(RE_HALF_PUNCT,(m,a,p)=>a+FULL[p])
    .replace(RE_CJK_ASCII,'$1 $2')
    .replace(RE_ASCII_CJK,'$1 $2')
    .replace(/\s*([，；：、。！？（）])\s*/g,(m,p)=>p==='（'?(/^\s/.test(m)?' （':'（'):p)   // 全形標點前後不留空白（左括號前保留原本的空白）
    .replace(/ （/g,'（')
    .replace(/[ \t]{2,}/g,' ')
    .trim();
}
/* 箭頭序列：至少兩步，用 → 連起來；後面可以跟一個括號備註 */
const RE_CHAIN=/[^\s→（）()，；：]+(?:\s*→\s*[^\s→（）()，；：]+)+(?:\s*[（(][^）)]*[）)])?/g;
function splitChains(text){
  const out={note:'',chains:[],tail:''};
  let last=0, m; RE_CHAIN.lastIndex=0;
  while((m=RE_CHAIN.exec(text))){
    const gap=text.slice(last,m.index).trim();
    if(!out.chains.length) out.note=gap;
    else if(gap) out.chains[out.chains.length-1].after=gap;
    const raw=m[0];
    const pm=raw.match(/\s*[（(]([^）)]*)[）)]$/);
    const seq=pm?raw.slice(0,pm.index):raw;
    out.chains.push({steps:seq.split('→').map(x=>x.trim()).filter(Boolean),aside:pm?pm[1].trim():''});
    last=m.index+raw.length;
  }
  const rest=text.slice(last).trim();
  if(out.chains.length) out.tail=rest; else out.note=rest;
  return out;
}
/* 回傳 [{label, note, chains:[{steps, aside, after}], tail}]；label 只有「N 階段」那種段落才有 */
function parseNote(raw){
  const blocks=[];
  String(raw||'').split(/\n+/).map(tidyText).filter(Boolean).forEach(line=>{
    const parts=line.split(/(?=\d+\s*階段)/).map(x=>x.trim()).filter(Boolean);
    const staged=parts.length>1||/^\d+\s*階段/.test(line);
    if(staged){
      parts.forEach(p=>{
        const m=p.match(/^(\d+\s*階段)[，,\s]*/);
        const label=m?m[1].replace(/(\d)\s*/,'$1 '):'';
        blocks.push({label,...splitChains(m?p.slice(m[0].length):p)});
      });
    }else if(blocks.length && blocks[blocks.length-1].label && !blocks[blocks.length-1].tail && (()=>{ const sc=splitChains(line); return !sc.note && sc.chains.length; })()){
      // 一步一行寫法：只有箭頭序列的行，接在上面那個「N 階段」底下當子行
      const prev=blocks[blocks.length-1], sc=splitChains(line);
      prev.chains.push(...sc.chains); prev.tail=sc.tail;
    }else if(/；/.test(line)){
      line.split('；').map(x=>x.trim()).filter(Boolean).forEach(p=>blocks.push({label:'',...splitChains(p)}));
    }else blocks.push({label:'',...splitChains(line)});
  });
  return blocks;
}
/* 文字 → 節點：數字加粗 */
function richText(s){
  const frag=document.createDocumentFragment();
  const re=/\d+(?:[.\-~+]\d*[a-zA-Z]?|\+?[a-zA-Z])*(?:\s*%)?/g;
  let last=0, m;
  while((m=re.exec(s))){
    if(m.index>last) frag.append(s.slice(last,m.index));
    frag.append(el('b',{class:'num',text:m[0]}));
    last=m.index+m[0].length;
  }
  if(last<s.length) frag.append(s.slice(last));
  return frag;
}
const STEP_KIND={'買':'buy','賣':'sell','刷':'roll','經':'xp'};
function noteView(raw){
  const blocks=parseNote(raw);
  const box=el('div',{class:'note'});
  blocks.forEach(b=>{
    const row=el('div',{class:'note-row'+(b.label?' staged':'')});
    if(b.label) row.append(el('span',{class:'note-label',text:b.label}));
    const main=el('div',{class:'note-main'});
    if(b.note) main.append(el('div',{class:'note-text'},richText(b.note)));
    if(b.chains.length){
      const ul=el('ol',{class:'chains'});
      b.chains.forEach(ch=>{
        const li=el('li',{class:'chain'});
        const seq=el('span',{class:'seq'});
        ch.steps.forEach((s,i)=>{
          if(i) seq.append(el('i',{class:'arr',text:'→'}));
          seq.append(el('span',{class:'step'+(STEP_KIND[s]?' '+STEP_KIND[s]:''),text:s}));
        });
        li.append(seq);
        if(ch.aside) li.append(el('span',{class:'aside'},richText(ch.aside)));
        if(ch.after) li.append(el('span',{class:'aside'},richText(ch.after)));
        ul.append(li);
      });
      main.append(ul);
    }
    if(b.tail) main.append(el('div',{class:'note-text'},richText(b.tail)));
    row.append(main);
    box.append(row);
  });
  return box;
}
/* 複製用的純文字：照上面拆好的樣子一行一行 */
function noteText(c){
  const lines=[];
  if(c.head) lines.push(tidyText(c.head));
  parseNote([c.title,c.body].filter(Boolean).join('\n')).forEach(b=>{
    const first=[b.label,b.note].filter(Boolean).join(' ');
    if(first) lines.push(first);
    b.chains.forEach(ch=>lines.push('  '+ch.steps.join(' → ')+(ch.aside?'（'+ch.aside+'）':'')+(ch.after?' '+ch.after:'')));
    if(b.tail) lines.push(b.tail);
  });
  return lines.join('\n');
}
