/* prof-main.js — 18/12/2026 : saisie à la main du travail d'un élève sans téléphone (chargé après prof.js).
   Même contenu que l'appli élève simplifiée (v3.76), sans l'avis du coach (voulu par le prof).
   La séance est marquée src:'prof' ; si l'élève envoie ensuite son QR ou son carnet pour la même séance, c'est sa saisie qui remplace celle du prof. */
(function(){
const SUITE_M=[['chargeM','⬇️ Plus léger'],['garde','= Pareil'],['chargeP','⬆️ Plus lourd']];
const BIL_M=[['oui','Oui'],['partiel','En partie'],['non','Non']];
const S_RM=['S2','S3'],S_EX=['S4','S5','S6','S7','S8'];
const jourISO=()=>new Date().toISOString().slice(0,10);
const nb=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(x)?x:null};
const optA=(ids,sel)=>'<option value="">— atelier —</option>'+ids.map(id=>ATELIERS.find(a=>a.id===id)).filter(Boolean).sort((a,b)=>a.n-b.n).map(a=>`<option value="${a.id}"${a.id===sel?' selected':''}>${a.n}. ${esc(a.nom)}</option>`).join('');
const optL=(L,sel,vide)=>(vide?`<option value="">${vide}</option>`:'')+L.map(([v,t])=>`<option value="${v}"${String(v)===String(sel)?' selected':''}>${esc(t)}</option>`).join('');
let M=null;   // saisie en cours : {k,S,abs,rm:[{at,ch,rp}],ex:[{at,se,rp,ch,no,sens,rir,c}],obj,am}

/* prévu du mobile pour un atelier : séries, répétitions, charge (à partir de la charge max) */
function prevuM(E,S,at){const mob=MOBILES[mobDe(E,S)]||MOBILES.tonif,c=mob.couples[mob===MOBILES.tonif?1:0],r=E.rm[at];   /* Tonification : 55 % × 17 depuis le 23/12/2026, comme l'appli élève */
  const ch=r&&r.cm&&typeof chargeReelle==='function'?chargeReelle(supE(E,at),r.cm*c[0]/100):null;
  return {se:Math.max(3,mob.series[0]),rp:c[1],ch:ch?ch.charge:''}}

function ouvrir(k,S){const E=DB.eleves[k];if(!E)return;
  const d=E.seances[S]||{};
  M={k,S,abs:!!E.abs[S],obj:(d.bilan||{}).obj||'',am:(d.bilan||{}).ameliorer||'',rm:[],ex:[]};
  if(S_RM.includes(S))M.rm=Object.entries(E.rm||{}).filter(([,r])=>r.S===S&&r.mode==='prof').map(([at,r])=>({at,ch:r.charge||'',rp:r.reps||10}));
  if(S_EX.includes(S))M.ex=exosReal(d).map(([at,x])=>({at,se:x.real.series,rp:x.real.reps,ch:x.real.charge??'',no:(x.ressenti||{}).note||'',sens:(x.ressenti||{}).sens||'',rir:x.rir||'',c:(x.next||{}).c||''}));
  if(S_RM.includes(S)&&!M.rm.length)M.rm.push({at:'',ch:'',rp:10});
  if(S_EX.includes(S)&&!M.ex.length)M.ex.push({at:'',se:'',rp:'',ch:'',no:'',sens:'',rir:'',c:''});
  const v=fen('<div id="mainF"></div>',true);v.classList.add('main-v');dessiner()}

function dessiner(){const f=document.getElementById('mainF');if(!f||!M)return;const E=DB.eleves[M.k],S=M.S,s=SEANCES.find(x=>x.id===S)||{},r=E.recu[S];
  const dejaTel=r&&r.src!=='prof';
  let h=`<h3>✏️ ${esc(E.nom)} · ${S}</h3><p class="small muted">${esc(s.titre||'')}</p>
   ${dejaTel?'<p class="alerte small">Séance déjà reçue de son téléphone : ce qui y est déjà apparaît ci-dessous, vous pouvez le corriger ou le compléter.</p>':''}
   <div class="rangee"><button type="button" class="bt ${M.abs?'':'act'}" data-mp="0">Présent(e)</button><button type="button" class="bt ${M.abs?'act':''}" data-mp="1">Absent(e)</button></div>`;
  if(!M.abs){
    if(S==='S1')h+='<p class="small">Séance de découverte : rien d’autre à saisir.</p>';
    if(S==='S9')h+='<p class="small">Séance d’évaluation : utilisez la 🏁 fiche d’épreuve S9 (onglet Note).</p>';
    if(S_RM.includes(S))h+=`<h4>Charges max mesurées</h4><p class="small muted">Charge portée et nombre de répétitions réussies (3 à 10) : la charge max est calculée comme dans l’appli élève.</p>`+
      (()=>{const D=Object.entries(E.rm||{}).filter(([,r])=>r.S===S&&r.mode!=='prof');return D.length?`<p class="small">Déjà mesurées : ${D.map(([at,r])=>esc(nomA(at))+' '+fmtKg(r.cm)).join(' · ')}</p>`:''})()+
      M.rm.map((x,i)=>{const cm=brzycki(nb(x.ch),+x.rp);return `<div class="mrow"><select data-mr="${i}" data-f="at">${optA(MENU,x.at)}</select>
        <label>Charge <input type="text" inputmode="decimal" data-mr="${i}" data-f="ch" value="${esc(x.ch)}" class="petitnb"> kg</label>
        <label>Rép. <select data-mr="${i}" data-f="rp">${optL([3,4,5,6,7,8,9,10].map(n=>[n,n]),x.rp)}</select></label>
        <b class="mcm">${cm?'→ charge max '+fmtKg(cm):''}</b><button type="button" class="bt mx" data-mrx="${i}" aria-label="Retirer">✕</button></div>`}).join('')+
      `<p><button type="button" class="bt" data-mradd>＋ Un atelier</button></p>`;
    if(S_EX.includes(S))h+=`<h4>Exercices faits</h4>`+M.ex.map((x,i)=>{const a=ATELIERS.find(z=>z.id===x.at),sans=x.at&&!(E.rm[x.at]&&E.rm[x.at].cm);
      return `<div class="mex"><div class="mrow"><select data-me="${i}" data-f="at">${optA(ATELIERS.filter(z=>z.menu||z.plio||z.id===x.at).map(z=>z.id),x.at)}</select><button type="button" class="bt mx" data-mex="${i}" aria-label="Retirer">✕</button></div>
        ${sans?'<p class="small alerte">Pas de charge max sur cet atelier.</p>':''}
        <div class="mrow"><label>Séries <input type="number" min="1" max="8" data-me="${i}" data-f="se" value="${esc(x.se)}" class="petitnb"></label>
         <label>Rép. <input type="number" min="1" max="40" data-me="${i}" data-f="rp" value="${esc(x.rp)}" class="petitnb"></label>
         <label>Charge <input type="text" inputmode="decimal" data-me="${i}" data-f="ch" value="${esc(x.ch)}" class="petitnb"> kg</label></div>
        <div class="mrow"><label>Sensation <select data-me="${i}" data-f="sens">${optL(SENSATIONS.map(z=>[z[0],z[1]]),x.sens,'—')}</select></label>
         <label>Réserve <select data-me="${i}" data-f="rir">${optL(RIR_Q,x.rir,'—')}</select></label></div>
        <div class="mrow msuite"><span>La prochaine fois :</span>${SUITE_M.map(([c,t])=>`<button type="button" class="bt ${x.c===c?'act':''}" data-mes="${i}" data-c="${c}">${t}</button>`).join('')}</div>
        ${a?'':''}</div>`}).join('')+`<p><button type="button" class="bt" data-meadd>＋ Un exercice</button></p>
      <h4>Bilan</h4><div class="mrow"><span>Objectif atteint ?</span>${BIL_M.map(([v,t])=>`<button type="button" class="bt ${M.obj===v?'act':''}" data-mo="${v}">${t}</button>`).join('')}</div>
      <label class="mam">Ce qu’il/elle change la prochaine fois<input type="text" data-mam value="${esc(M.am)}"></label>`;
  }
  h+=`<p class="small muted">La séance sera marquée « ✏️ saisi par le prof ». Si l’élève envoie plus tard son QR pour ${S}, c’est sa saisie qui sera gardée.</p>
   <div class="rangee"><button type="button" class="bt" data-fermer>Annuler</button><button type="button" class="bt ok" data-mok>✓ Enregistrer</button></div><p id="mErr" class="alerte small" hidden></p>`;
  f.innerHTML=h}

function enregistrer(){const E=DB.eleves[M.k],S=M.S,err=t=>{const p=document.getElementById('mErr');p.textContent=t;p.hidden=false};
  const ts=Math.round(Date.now()/1000),meta={ts,src:'prof',date:jourISO(),bin:((E.recu[S]||{}).bin||[]).length?E.recu[S].bin:[E.nom]};
  if(M.abs){integrer(E.classe,{e:E.nom,D:{},ab:1},S,meta);return fini(E,S,'absent(e)')}
  const D=JSON.parse(JSON.stringify(E.abs[S]?{}:(E.seances[S]||{})));   /* on garde ce que le téléphone avait envoyé (avis du coach, conseils…) */
  if(S_EX.includes(S)){const L=M.ex.filter(x=>x.at);if(!L.length&&!M.obj)return err('Choisissez au moins un atelier, ou notez l’élève absent(e).');
    const vus=new Set();for(const x of L){if(vus.has(x.at))return err('Le même atelier est saisi deux fois.');vus.add(x.at);
      if(!(+x.se>0)||!(+x.rp>0))return err(nomA(x.at)+' : indiquez les séries et les répétitions.')}
    const av=D.exos||{};D.exos={};L.forEach(x=>{const o=Object.assign(av[x.at]||{},{real:{series:+x.se,reps:+x.rp,charge:nb(x.ch),niv:null,diff:false}});delete o.ressenti;delete o.rir;delete o.next;
      if(x.no||x.sens)o.ressenti={note:x.no?+x.no:null,sens:x.sens||''};if(x.rir)o.rir=x.rir;if(x.c)o.next={c:x.c};o.prof=1;D.exos[x.at]=o});
    if(M.obj||M.am.trim())D.bilan=Object.assign(D.bilan||{},{obj:M.obj,ameliorer:M.am.trim()});else delete D.bilan}
  const rmL=[];
  if(S_RM.includes(S)){for(const x of M.rm.filter(x=>x.at)){const cm=brzycki(nb(x.ch),+x.rp);if(!cm)return err(nomA(x.at)+' : une charge et 3 à 10 répétitions.');rmL.push([x.at,cm,nb(x.ch),+x.rp])}}
  integrer(E.classe,{e:E.nom,D},S,meta);
  rmL.forEach(([at,cm,ch,rp])=>{const o=E.rm[at],memeS=o&&o.S===S&&o.mode==='prof';
    const hist=memeS?(o.hist||[]):((o&&o.hist)||[]).concat(o?[{cm:o.cm,date:o.date,mode:o.mode,S:o.S||''}]:[]);
    E.rm[at]={cm,charge:ch,reps:rp,dix:rp>=10?ch:null,date:jourISO(),mode:'prof',S,hist}});
  fini(E,S,S_RM.includes(S)?rmL.length+' charge(s) max':S_EX.includes(S)?Object.keys(D.exos||{}).length+' exercice(s)':'présent(e)')}

function fini(E,S,txt){journal('✏️ '+E.nom+' : '+S+' saisie à la main ('+txt+')');sauver();document.querySelector('.main-v')?.remove();M=null;
  DB.ficheS=S;DB.ficheT='seances';const y=scrollY;rendre();scrollTo(0,y);toast('✏️ '+S+' enregistrée pour '+pre(E.nom))}

/* évènements de la fenêtre */
document.addEventListener('click',ev=>{const t=ev.target;
  const b=t.closest&&t.closest('[data-main]');if(b){ev.preventDefault();ouvrir(DB.eleve,b.dataset.main);return}
  if(!M||!t.closest||!t.closest('#mainF'))return;
  const g=(sel)=>t.closest(sel);let x;
  if(x=g('[data-mp]')){M.abs=x.dataset.mp==='1'}
  else if(x=g('[data-mradd]'))M.rm.push({at:'',ch:'',rp:10});
  else if(x=g('[data-mrx]'))M.rm.splice(+x.dataset.mrx,1);
  else if(x=g('[data-meadd]'))M.ex.push({at:'',se:'',rp:'',ch:'',no:'',sens:'',rir:'',c:''});
  else if(x=g('[data-mex]'))M.ex.splice(+x.dataset.mex,1);
  else if(x=g('[data-mes]')){const e=M.ex[+x.dataset.mes];e.c=e.c===x.dataset.c?'':x.dataset.c}
  else if(x=g('[data-mo]'))M.obj=M.obj===x.dataset.mo?'':x.dataset.mo;
  else if(x=g('[data-mok]'))return enregistrer();
  else return;
  dessiner()});
document.addEventListener('change',ev=>{const t=ev.target;if(!M||!t.closest||!t.closest('#mainF'))return;
  if(t.dataset.mr!=null){M.rm[+t.dataset.mr][t.dataset.f]=t.value;dessiner()}
  else if(t.dataset.me!=null){const e=M.ex[+t.dataset.me];e[t.dataset.f]=t.value;
    if(t.dataset.f==='at'&&t.value&&!e.se&&!e.rp){const p=prevuM(DB.eleves[M.k],M.S,t.value);e.se=p.se;e.rp=p.rp;e.ch=p.ch}
    dessiner()}});
document.addEventListener('input',ev=>{const t=ev.target;if(!M||!t.closest||!t.closest('#mainF'))return;
  if(t.dataset.mam!=null)M.am=t.value;
  else if(t.dataset.mr!=null){M.rm[+t.dataset.mr][t.dataset.f]=t.value;const row=t.closest('.mrow'),x=M.rm[+t.dataset.mr],cm=brzycki(nb(x.ch),+x.rp);row.querySelector('.mcm').textContent=cm?'→ charge max '+fmtKg(cm):''}
  else if(t.dataset.me!=null&&t.tagName==='INPUT')M.ex[+t.dataset.me][t.dataset.f]=t.value});

/* le QR ou le carnet de l'élève remplace toujours une saisie du prof */
const _integrer=integrer;
integrer=function(classe,x,S,meta){
  if(meta&&meta.src!=='prof'&&x&&x.e){const E=DB.eleves[cleE(classe,x.e)],old=E&&E.recu[S];
    if(old&&old.src==='prof'){old.ts=-1;const r=_integrer(classe,x,S,meta);journal('ℹ '+x.e+' : '+S+' reçue de son téléphone, elle remplace la saisie à la main.');return r}}
  return _integrer(classe,x,S,meta)};

/* bouton dans l'onglet Séances + repère « saisi par le prof » */
const _vFiche=vFiche;
vFiche=function(){let h=_vFiche();const E=DB.eleves[DB.eleve];if(!E)return h;
  h=h.replace('<button type="button" class="bt" onclick="print()">',`<button type="button" class="bt act" data-qrdon="${esc(DB.eleve)}">📲 Nouveau téléphone</button><button type="button" class="bt" onclick="print()">`);
  return h.replace(/data-sv="(S\d)">/g,(m,S)=>{const r=E.recu[S],pr=r&&r.src==='prof';
    return m+`<div class="rangee noprint mbar">${pr?'<span class="mtag">✏️ saisi par le prof</span>':''}<button type="button" class="bt" data-main="${S}">✏️ ${E.recu[S]||E.abs[S]?'Modifier à la main':'Saisir à la main'}</button></div>`})};
const _ligne=ligneSeanceFiche;
ligneSeanceFiche=function(E,S){const h=_ligne(E,S),r=E.recu[S];
  return r&&r.src==='prof'?h.replace(/<\/span><\/th>/,'</span><br><small class="mtag">✏️ prof</small></th>'):h};

/* 18/12/2026 : QR « Rendre ses données » : l'élève récupère sur le téléphone du jour (nouveau téléphone, carnet recréé, autre binôme)
   ses charges max, ses séances, son projet. L'appli élève complète sans rien écraser. */
async function qrDonnees(k){const E=DB.eleves[k];if(!E)return;
  const rm={};Object.entries(E.rm||{}).forEach(([at,r])=>{r=rmLong(r);if(r&&r.cm)rm[at]=[r.cm,r.dix||0,r.mode||'',r.S||'',r.date||'',(r.hist||[]).slice(-3).map(h=>[h.cm,h.S||'',h.date||'',h.mode||'']),...(r.min?[1]:[])]});
  const se={},ab=[];SIDS.forEach(S=>{if(E.abs[S]){ab.push(S);return}const d=E.seances[S];if(!d||!E.recu[S])return;const x={};
    exosReal(d).forEach(([at,v])=>{const r=v.ressenti||{};x[at]=[v.real.series,v.real.reps,v.real.charge??null,r.note||0,r.sens||'',v.rir||'',(v.next||{}).c||'']});
    const o={x};if(d.bilan&&(d.bilan.obj||d.bilan.ameliorer))o.b=[d.bilan.obj||'',String(d.bilan.ameliorer||'').slice(0,120)];
    if(Object.keys(x).length||o.b)se[S]=o});
  const pack=lite=>({a:'MUS',v:1,t:'CA',c:E.classe||'',e:E.nom,rm,se:lite?{}:se,ab,pr:E.projet||null,ch:E.choix?{mob:E.choix.mob,pourquoi:String(E.choix.pourquoi||'').slice(0,160)}:null,af:E.afl||null});
  let svg,lite=false;try{svg=svgQR(await encoderQR(pack(false)))}catch(e){try{svg=svgQR(await encoderQR(pack(true)));lite=true}catch(e2){svg='<p class="alerte">Trop de données pour un QR.</p>'}}
  fen(`<h3>📲 Données de ${esc(E.nom)}</h3><div class="qrbox">${svg}</div>
   <p class="small">Sur le téléphone du jour, ${esc(pre(E.nom))} ouvre le carnet de son groupe, puis touche <b>« 📷 Scanner le QR du prof »</b> (ou onglet Charges max → « Récupérer mes données »).</p>
   <p class="small">${Object.keys(rm).length} charge(s) max${lite?'':' · '+Object.keys(se).length+' séance(s)'}${E.projet?' · projet':''}. Rien n'est écrasé : le carnet est seulement complété.${lite?' <b>Séances non incluses</b> (trop de données pour un QR).':''}</p>
   <p class="small muted">Deux élèves à remettre sur ce téléphone ? Faites-le pour chacun.</p><p><button type="button" class="bt" data-fermer>Fermer</button></p>`,false)}
window.qrDonnees=qrDonnees;
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-qrdon]');if(!b)return;ev.preventDefault();qrDonnees(b.dataset.qrdon)});

const st=document.createElement('style');st.textContent=`
.mbar{justify-content:flex-end;align-items:center;margin:0 0 8px}.mtag{background:#fef3c7;color:#78350f;border-radius:999px;padding:2px 10px;font-size:15px;font-weight:700}
#mainF h4{margin:14px 0 6px}#mainF .mrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}#mainF select,#mainF input{min-height:44px;font-size:17px}
#mainF .mrow select[data-f="at"]{flex:1 1 220px}#mainF .mex{border:1px solid var(--bord,#dde2e8);border-radius:12px;padding:8px 10px;margin:8px 0}
#mainF .mx{min-width:44px}#mainF .mcm{color:#15803d}#mainF .msuite .bt,#mainF .mrow .bt{min-height:48px}
#mainF label{display:inline-flex;align-items:center;gap:6px}#mainF input.petitnb{width:84px}#mainF .bt.act{outline:3px solid #12222b}#mainF .mam{display:block;margin-top:6px}#mainF .mam input{width:100%;margin-top:4px}`;
document.head.appendChild(st);
if(DB.vue==='fiche')rendre();
})();
