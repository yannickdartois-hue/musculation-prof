/* 12/12/2026 : barre choisie par l'élève (ex. barre droite 1,20 m de 6 kg aux ateliers 10 et 13), sinon celle de l'atelier */
function supE(E,id){const b=E&&E.barre&&E.barre[id],a=ATELIERS.find(z=>z.id===id);return b&&SUPPORTS[b]?b:(a?a.support:null)}
/* =====================================================================
   prof.js — outil prof de musculation CA5 Terminale (Lycée G. Pompidou)
   v1.0 : classes (import Pronote, repris de gym-prof), QR de la classe, séance du jour (eps-code.js).
   v7.0 : carnet du professeur sur le modèle de l'outil prof demi-fond : un dossier par élève,
   séances reçues par QR de binôme, tableau de bord, séances, fiches, Note (CCF), Pilotage, exports.
   Données : sur l'iPad (localStorage 'mup-db'). La clé du QR du jour
   de chaque classe est dans la sauvegarde : la garder à jour.
   ===================================================================== */
'use strict';
const KDB='mup-db', URL_APP='https://yannickdartois-hue.github.io/musculation-eleves/';
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const DEMO=/[?&]demo\b/.test(location.search);
let DB=DEMO?demoDB():(()=>{try{return JSON.parse(localStorage.getItem(KDB))||null}catch(e){return null}})()||{classes:{},carnets:{},classe:'',vue:'classes'};
DB.classes=DB.classes||{};DB.carnets=DB.carnets||{};DB.vue=DB.vue||'accueil';
function sauver(){if(DEMO)return;DB.maj=Date.now();try{localStorage.setItem(KDB,JSON.stringify(DB))}catch(e){alert('Mémoire pleine : faites une sauvegarde puis supprimez des carnets anciens.')}}
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),3200)}
function chargerScript(src){return new Promise((ok,ko)=>{const e=document.createElement('script');e.src=src;e.onload=()=>ok();e.onerror=()=>ko(new Error('Impossible de charger '+src));document.head.appendChild(e)})}
function fen(html,large){const d=document.createElement('div');d.className='voile';d.innerHTML=`<div class="fen"${large?' style="max-width:760px"':''}>${html}</div>`;d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-fermer]'))d.remove()});document.body.appendChild(d);return d}
/* QR « MUS » : JSON compressé (deflate-raw) en base64url — même format que l'appli élève et l'écran de cours */
async function encoderQR(o){
  const json=new TextEncoder().encode(JSON.stringify(o)),b64=u=>{let s='';u.forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
  if(typeof CompressionStream==='function'){try{return 'MUS1:'+b64(new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()))}catch(e){}}
  return 'MUS0:'+b64(json);
}
function svgQR(t){const q=qrcode(0,'M');q.addData(t);q.make();return q.createSvgTag({cellSize:6,margin:2,scalable:true})}
function demoDB(){
  const l=['Inès AMRANI','Lucas BERNARD','Chloé DUBOIS','Yanis FERRAND','Léa MARTIN','Hugo MOREAU','Sarah PETIT','Noah ROUX'];
  return {classes:{'DÉMO':{eleves:l,lien:'',cc:'ZGVtb2RlbW9kZW1v'}},carnets:{},classe:'DÉMO',vue:'classes'};
}

/* ---------- Classes : import des listes Pronote (repris de gym-prof) ---------- */
function partsNom(t){
  const w=String(t||'').replace(/\s+/g,' ').trim().split(' ').filter(Boolean);
  const maj=x=>x===x.toUpperCase()&&/[A-ZÀ-Ý]/.test(x),part=x=>/^(de|du|des|d'|d’|le|la|van|von|der|den|di|da|del|dos)$/.test(x);
  const dans=w.map(maj);
  for(let i=w.length-2;i>=0;i--)if(!dans[i]&&part(w[i])&&dans[i+1])dans[i]=true;
  return {nom:w.filter((x,i)=>dans[i]).join(' '),pre:w.filter((x,i)=>!dans[i]).join(' ')};
}
function decouperNom(t){t=String(t||'').replace(/\s+/g,' ').trim();if(!t)return null;const {nom,pre}=partsNom(t);return nom&&pre?pre+' '+nom:t}
function lireLignes(rows,classeDefaut){
  rows=rows.map(r=>(r||[]).map(c=>c==null?'':String(c).trim()));
  const hi=rows.findIndex(r=>r.some(c=>/^(é|e)l(è|e)ve|^nom\b|^nom$|pr(é|e)nom/i.test(c)));
  const H=hi>=0?rows[hi].map(c=>norm(c)):[];
  const col=re=>H.findIndex(h=>re.test(h));
  const iNom=col(/^nom( de famille)?$/),iPre=col(/^prenom/),iEl=col(/^eleve|^nom prenom|^nom et prenom|^identite/),iCl=col(/^classe/);
  const out={};
  rows.slice(hi+1).forEach(r=>{
    let n='';
    if(iNom>=0&&iPre>=0&&r[iNom])n=r[iPre]+' '+r[iNom].toUpperCase();
    else if(iEl>=0)n=decouperNom(r[iEl]);
    else if(hi<0)n=decouperNom(r[0]);
    if(!n||/^(total|effectif)/i.test(n))return;
    const c=classeDefaut||(iCl>=0&&r[iCl]);if(!c)return;if(classeDefaut&&iCl>=0&&r[iCl]&&window.EPSCours&&EPSCours.pronoteNote)EPSCours.pronoteNote(classeDefaut,n.trim(),r[iCl]); /* nom écrit = groupe : remplace la classe Pronote (groupes de Terminale) */
    (out[c]=out[c]||new Set()).add(n.trim());
  });
  return out;
}
const triNom=(a,b)=>{const k=n=>{const p=partsNom(n);return norm(p.nom+' '+p.pre)};return k(a).localeCompare(k(b))};
/* Classe déjà présente : ajouter les élèves du fichier à la liste actuelle, ou remplacer la liste */
const cleNomL=n=>String(n||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().split(/[\s'’-]+/).filter(Boolean).sort().join(' ');
function modeListe(C,actuelle,tout){
  const ex=C.filter(c=>(actuelle(c)||[]).length);if(!ex.length)return Promise.resolve('remplacer');
  const e=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  let petit=false;
  const lignes=ex.map(c=>{const a=actuelle(c),ka=new Set(a.map(cleNomL)),f=[...tout[c].keys()],kf=new Set(f.map(cleNomL));
    const nv=f.filter(n=>!ka.has(cleNomL(n))).length,abs=a.filter(n=>!kf.has(cleNomL(n))).length;if(f.length<a.length/2)petit=true;
    return `<li><b>${e(c)}</b> : ${a.length} élève${a.length>1?'s':''} dans l’appli, ${f.length} dans le fichier — ${nv} nouveau${nv>1?'x':''}${abs?`, ${abs} absent${abs>1?'s':''} du fichier`:''}</li>`}).join('');
  return new Promise(ok=>{const d=document.createElement('div');
    d.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(15,20,30,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    const bt=(v,t,s,pri)=>`<button type="button" data-v="${v}" style="display:block;width:100%;text-align:left;min-height:52px;margin:8px 0 0;padding:10px 14px;border-radius:12px;border:0;font:inherit;cursor:pointer;background:${pri?'#1c2128':'#e5e9f0'};color:${pri?'#fff':'#14181f'}"><b>${t}</b><br><span style="font-size:14px;opacity:.85">${s}</span></button>`;
    d.innerHTML=`<div role="dialog" aria-modal="true" style="background:#fff;color:#14181f;border-radius:16px;max-width:500px;width:100%;max-height:90vh;overflow:auto;padding:18px;font-size:17px;line-height:1.4;box-shadow:0 12px 40px rgba(0,0,0,.3)">
      <h3 style="margin:0 0 6px;font-size:21px">Cette classe existe déjà</h3><ul style="margin:6px 0;padding-left:20px;font-size:15px">${lignes}</ul>
      ${bt('ajout','Ajouter ces élèves','Garde la liste actuelle et ajoute seulement les noms nouveaux. Pour un élève arrivé en cours d’année.',petit)}
      ${bt('remplacer','Remplacer la liste','La liste devient celle du fichier. Un élève absent du fichier garde ses résultats, mais passe « Hors liste ».',!petit)}
      ${bt('','Annuler','Ne rien changer.',false)}</div>`;
    d.addEventListener('click',ev=>{const b=ev.target.closest('button[data-v]');if(!b)return;d.remove();ok(b.dataset.v||null)});
    document.body.appendChild(d)})}
function fusionListe(t,anciens){const vus=new Set([...t.keys()].map(cleNomL));(anciens||[]).forEach(n=>{if(!vus.has(cleNomL(n))){t instanceof Map?t.set(n,''):t.add(n)}})}
async function importerListe(files,texte,classeDefaut){
  const lots=[];
  if(files&&files.length&&!window.XLSX)await chargerScript('xlsx.js');
  for(const f of files||[]){
    const buf=await f.arrayBuffer();let wb;
    if(/\.(csv|txt)$/i.test(f.name)||/text|csv/.test(f.type)){
      let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){t=new TextDecoder('windows-1252').decode(buf)}
      t=t.replace(/^﻿/,'');const l0=t.split(/\r?\n/)[0],sep=['\t',';',','].map(c=>[c,l0.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
      wb=XLSX.read(t,{type:'string',FS:sep});
    }else wb=XLSX.read(buf,{type:'array'});
    wb.SheetNames.forEach(sn=>lots.push(XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:false,defval:''})));
  }
  if(texte&&texte.trim())lots.push(texte.trim().split(/\r?\n/).map(l=>l.split(/\t|;/)));
  const tout={};lots.forEach(rows=>Object.entries(lireLignes(rows,classeDefaut)).forEach(([c,set])=>{tout[c]=tout[c]||new Set();set.forEach(n=>tout[c].add(n))}));
  const C=Object.keys(tout);
  if(!C.length){alert(classeDefaut?'Aucun nom trouvé.':'Aucun élève trouvé. Il faut une colonne « Classe », ou écrire le nom de la classe avant d’importer.');return}
  const avant={};C.forEach(c=>avant[c]=((DB.classes[c]||{}).eleves||[]).slice());
  const mode=await modeListe(C,c=>avant[c],tout);if(!mode)return;
  if(mode==='ajout')C.forEach(c=>fusionListe(tout[c],avant[c]));
  C.forEach(c=>{const old=DB.classes[c]||{};DB.classes[c]=Object.assign(old,{eleves:[...tout[c]].sort(triNom),lien:old.lien||''})});
if(mode==='ajout'){const r=C.map(c=>{const ka=new Set(avant[c].map(cleNomL)),nv=[...tout[c].keys()].filter(n=>!ka.has(cleNomL(n)));return c+' : '+(nv.length?'+'+nv.length+' ('+nv.join(', ')+')':'aucun nouveau nom')+' → '+tout[c].size+' élèves'});setTimeout(()=>alert('Élèves ajoutés\n'+r.join('\n')+'\n\nPense à refaire scanner le QR de la classe aux binômes de cette classe.'),50)}
  DB.classe=C[0];sauver();rendre();toast(C.map(c=>c+' : '+tout[c].size+' élèves').join(' · '));
}

/* ---------- Vues ---------- */
/* v1.73 (10/12/2026) : classes tapées par les élèves (« TG06 », « tg 06 »…) → rattacher leurs élèves à la classe importée de Pronote où se trouve leur nom.
   Séances, charges max, absences, projet : tout est fusionné dans la fiche de la bonne classe (la plus récente gagne séance par séance). */
function rattachements(){const imp=Object.keys(DB.classes).filter(c=>((DB.classes[c]||{}).eleves||[]).length),P={};
  Object.entries(DB.eleves).forEach(([k,E])=>{if(!E.classe||imp.includes(E.classe))return;
    const cible=imp.find(c=>DB.classes[c].eleves.some(n=>cleNomL(n)===cleNomL(E.nom)));if(!cible)return;
    const id=E.classe+'→'+cible;(P[id]=P[id]||{de:E.classe,vers:cible,k:[]}).k.push(k)});return Object.values(P)}
function fusionnerEleve(k,cible){const E=DB.eleves[k];if(!E)return;const nomL=DB.classes[cible].eleves.find(n=>cleNomL(n)===cleNomL(E.nom))||E.nom;
  const k2=cleE(cible,nomL);if(k2===k){E.classe=cible;return}const T=DB.eleves[k2];
  if(!T){E.classe=cible;E.nom=nomL;DB.eleves[k2]=E;delete DB.eleves[k];return}
  Object.keys(E.seances||{}).forEach(S=>{const a=(E.recu||{})[S],b=(T.recu||{})[S];if(!b||((a&&a.ts)||0)>(b.ts||0)){T.seances[S]=E.seances[S];if(a)T.recu[S]=a;if(E.abs&&E.abs[S])T.abs[S]=E.abs[S]}});
  Object.entries(E.rm||{}).forEach(([at,r])=>{const o=T.rm[at];if(!o||(r.hist||[]).length>(o.hist||[]).length)T.rm[at]=r});
  if((E.maj||0)>(T.maj||0)){['projet','choix','afl','tests','tirage'].forEach(x=>{if(E[x]!=null)T[x]=E[x]});T.maj=E.maj}
  T.ajust=(T.ajust||[]).concat((E.ajust||[]).filter(a=>!(T.ajust||[]).some(b=>b.S===a.S)));delete DB.eleves[k]}
function vClasses(){
  const C=Object.keys(DB.classes).sort(),c=DB.classes[DB.classe]?DB.classe:C[0],L=c?DB.classes[c]:null;DB.classe=c||'';
  const RA=rattachements();
  return `<h2>Classes</h2>${RA.length?`<section class="carte act"><h3>🔗 Classes tapées par les élèves</h3><p class="small">Ces élèves se sont inscrits avec une autre classe que ta liste Pronote. Rattache-les : leurs séances et leurs charges max rejoignent leur fiche, la petite classe disparaît.</p>
   ${RA.map(r=>`<p><button type="button" class="bt act" data-act="rattacher" data-v="${esc(r.de)}" data-cible="${esc(r.vers)}">Rattacher ${r.k.length} élève${r.k.length>1?'s':''} de « ${esc(r.de)} » à ${esc(r.vers)}</button></p>`).join('')}</section>`:''}
  <section class="carte"><h3>Importer une liste Pronote</h3><p class="small">Fichier xlsx, xls ou csv exporté de Pronote (ou le fichier fait par « Mes classes » du portail). Avec une colonne « Classe », plusieurs classes d'un coup. Pour un <b>groupe de Terminale</b>, écrivez son nom : il remplace la classe Pronote.</p>
   <div class="rangee"><input id="impNom" type="text" placeholder="Nom du groupe (Terminale), ex. Term13h — vide en Seconde" style="max-width:340px"><label class="bt act">📂 Choisir le fichier<input id="impFic" type="file" accept=".xlsx,.xls,.csv,.txt" multiple hidden></label></div>
   <details><summary>Ou coller des noms (un par ligne, « Prénom NOM »)</summary><textarea id="impTxt" rows="5" placeholder="Léa MARTIN&#10;Hugo BERNARD"></textarea><button type="button" class="bt" data-act="coller">Ajouter ces élèves</button></details></section>
  ${C.length?`<div class="puces">${C.map(x=>`<button type="button" class="${x===c?'ici':''}" data-classe="${esc(x)}">${esc(x)} <small>${DB.classes[x].eleves.length}</small></button>`).join('')}</div>`:'<p class="muted">Aucune classe pour l\'instant.</p>'}
  ${L?`<section class="carte act"><h3>${esc(c)} · ${L.eleves.length} élèves</h3>
   <div class="rangee"><button type="button" class="bt act" data-act="qr">▦ QR de la classe</button><button type="button" class="bt noir" data-act="qrpuiss">⚡ QR Niveau confirmé</button><button type="button" class="bt" data-act="affiche">🖨 Affiche du premier cours</button></div>
   <p class="small muted">Les binômes scannent le QR de la classe dans l'appli élève : la liste des noms s'affiche, ils choisissent les leurs. Le QR affiché un jour de cours ouvre aussi la séance du jour (choisie sous le QR). « ⚡ QR Niveau confirmé » : à montrer au binôme qui passe au niveau confirmé en puissance.</p>
   <label class="ch" for="lien">Lien du dépôt Nuage de la classe (facultatif)</label><input id="lien" type="url" value="${esc(L.lien||'')}" placeholder="https://nuage03.apps.education.fr/s/…">
   ${window.EPSCours&&EPSCours.pronoteResume?EPSCours.pronoteResume(c):''}<details><summary>Liste des élèves</summary><ol class="liste">${L.eleves.map(n=>`<li>${esc(n)}${window.EPSCours&&EPSCours.pronoteTag?EPSCours.pronoteTag(c,n):''}</li>`).join('')}</ol></details>
   <p><button type="button" class="lien danger" data-act="supprClasse">Supprimer cette classe</button></p></section>`:''}
  ${DEMO?'':`<section class="carte"><h3>Démonstration</h3><p class="small muted">Pour découvrir l'outil avec une classe fictive. Rien n'est enregistré : vos vraies classes et carnets ne sont pas touchés.</p><a class="bt" href="?demo">🎭 Ouvrir la démo</a></section>`}`;
}
/* 24/11/2026 : choisir la séance que le QR de la classe ouvre aujourd'hui (mémoire commune eps-code.js) */
const SQR={
  lire(app,c,L){return EPSCode.seanceDuJour(app,c,(L||[]).map(y=>String(y.v)))},   /* v2 (chantier 9) : toujours une séance proposée */
  ecrire(app,c,s){EPSCode.choisirSeance(app,c,s)},
  html(app,c,L){const s=SQR.lire(app,c,L),x=L.find(y=>String(y.v)===s),on=y=>String(y.v)===s;
    return `<div class="sqr" style="margin:8px 0"><p style="margin:0 0 6px">${x?'Ce QR ouvre la <b>'+esc(x.n)+'</b> aujourd’hui (pendant 2 h après le scan). Autre séance :':'<b>Choisissez la séance</b> que ce QR ouvre aujourd’hui :'}</p><div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center">${L.map(y=>`<button type="button" data-sqr="${esc(c)}|${esc(String(y.v))}" aria-pressed="${on(y)}" style="min-width:52px;min-height:48px;border-radius:12px;font-weight:800;font-size:17px;cursor:pointer;border:2px solid ${on(y)?'#15803d':'#cbd5e1'};background:${on(y)?'#15803d':'#fff'};color:${on(y)?'#fff':'#111'}">${esc(y.c)}</button>`).join('')}</div><p style="margin:10px 0 0;text-align:center"><button type="button" data-sqrprep="${esc(c)}" style="min-height:46px;padding:0 16px;border-radius:12px;font-weight:700;font-size:16px;cursor:pointer;border:2px solid #cbd5e1;background:#fff;color:#111">▦ QR du jour en grand · 🖨 imprimer</button></p></div>`},
  brancher(app,rouvrir,prep){document.addEventListener('click',e=>{const p=e.target.closest&&e.target.closest('[data-sqrprep]');if(p){e.preventDefault();e.stopPropagation();if(prep)prep(p.dataset.sqrprep);return}
    const b=e.target.closest&&e.target.closest('[data-sqr]');if(!b)return;e.preventDefault();e.stopPropagation();
    const v=b.dataset.sqr,i=v.lastIndexOf('|'),c=v.slice(0,i);SQR.ecrire(app,c,v.slice(i+1));document.querySelectorAll('.qr-plein,.voile').forEach(x=>{if(x.contains(b))x.remove()});rouvrir(c)},true)}
};
SQR.brancher('mup',c=>montrerQR(c),c=>{const L=DB.classes[c];if(!L)return;if(!L.cc){L.cc=EPSCode.nouvelleCle();sauver()}EPSCode.preparer({app:'mup',classe:c,cle:L.cc,titre:'Musculation',seances:SEANCES.map(s=>({v:s.id,n:s.id+' · '+s.titre})),qr:async cj=>(await qrClasse(c,cj)).svg})});
/* 11/12/2026 : le QR du cours devient « léger » (classe + clé + séance du jour) : 41-49 carrés de côté au lieu de 77-85,
   lisible par tous les téléphones. Le QR « complet » (liste + lien du Nuage) sert seulement à l'inscription (nouveaux téléphones, affiche). */
async function qrClasse(c,cjForce,complet){
  const L=DB.classes[c];if(!L.cc){L.cc=EPSCode.nouvelleCle();sauver()}
  const cj=cjForce||await EPSCode.cjDuJour('mup',c,L.cc,undefined,SEANCES.map(s=>s.id));
  const txt=await encoderQR(complet?{a:'MUS',v:1,t:'C',c,l:L.eleves,u:L.lien||'',cc:L.cc,cj,ts:Math.round(Date.now()/1000)}:{a:'MUS',v:1,t:'C',c,cc:L.cc,cj});
  let svg;try{svg=svgQR(txt)}catch(e){svg='<p class="alerte">Liste trop longue pour un seul QR.</p>'}
  return {svg,cj};
}
/* Chantier 9 : le niveau confirmé (puissance) ne se débloque plus avec un code tapé, mais avec ce QR (classe + jour, signé avec la clé de la classe). */
async function qrPuissance(c){
  const L=DB.classes[c];if(!L)return;if(!L.cc){L.cc=EPSCode.nouvelleCle();sauver()}
  const d=EPSCode.jour(),txt=await encoderQR({a:'MUS',v:1,t:'P',c,d,k:await EPSCode.code(L.cc,c,d,'PUISS')});
  fen(`<h2>⚡ Niveau confirmé · ${esc(c)}</h2><p>Montrez ce QR <b>au binôme</b> qui passe au niveau confirmé : dans son carnet, « Le professeur débloque » → scanner. Valable aujourd’hui seulement.</p><div class="qrbox">${svgQR(txt)}</div><button type="button" class="bt" data-fermer>Fermer</button>`,true);
}
async function montrerQR(c,complet){
  const {svg,cj}=await qrClasse(c,undefined,complet);
  fen(`<h2>Classe ${esc(c)} · musculation</h2><p>${complet?'<b>QR d’inscription</b> (liste de la classe) : pour un <b>nouveau téléphone</b> ou un nouveau binôme. Il ouvre aussi la séance du jour.':'<b>QR du cours</b> : ouvre la séance du jour. Appli élève : <b>📷 QR du cours</b>.'}</p>${SQR.html('mup',c,SEANCES.map(s=>({v:s.id,n:s.id+' · '+s.titre,c:s.id})))}<div class="qrbox">${svg}</div>
   <p><button type="button" class="bt" data-qrins="${esc(c)}|${complet?'':'1'}">${complet?'← Revenir au QR du cours (plus facile à lire)':'📋 Nouveau téléphone ? QR d’inscription (avec la liste)'}</button></p><button type="button" class="bt" data-fermer>Fermer</button>`,true);
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-qrins]');if(!b)return;e.preventDefault();e.stopPropagation();
  const v=b.dataset.qrins,i=v.lastIndexOf('|');document.querySelectorAll('.qr-plein,.voile').forEach(x=>{if(x.contains(b))x.remove()});montrerQR(v.slice(0,i),v.slice(i+1)==='1')},true);
async function affiche(c){
  const {svg}=await qrClasse(c,undefined,true),a=document.createElement('div');a.id='affiche';
  a.innerHTML=`<h1>Musculation · premier cours · ${esc(c)}</h1><div class="aff2">
   <div><h2>① Installer l'appli</h2>${svgQR(URL_APP)}<ol><li>Scannez ce QR avec <b>l'appareil photo</b>.</li><li>Ajoutez l'appli à l'<b>écran d'accueil</b> (iPhone : Partager → « Sur l'écran d'accueil » ; Android : ⋮ → « Installer »).</li><li>Ouvrez l'appli avec son icône.</li></ol></div>
   <div><h2>② Entrer dans la classe</h2>${svg}<ol><li>Dans l'appli : « 📷 QR de la classe ».</li><li>« Nouveau binôme » : touchez vos deux noms dans la liste.</li><li>Choisissez un code secret à 4 chiffres (notez-le !).</li></ol></div></div>
   <p class="pied">Imprimée le ${new Date().toLocaleDateString('fr-FR')}. Le QR ② donne la liste de la classe.</p><p class="noprint"><button type="button" class="bt act" onclick="print()">Imprimer</button> <button type="button" class="bt" onclick="document.body.classList.remove('impr-affiche');this.closest('#affiche').remove()">Fermer</button></p>`;
  document.body.appendChild(a);document.body.classList.add('impr-affiche');
}
/* =====================================================================
   v7.0 — CARNET DU PROFESSEUR (modèle de l'outil prof demi-fond)
   Un dossier par ÉLÈVE (jamais par binôme) : DB.eleves['classe|nom'].
   Chaque séance arrive par le QR de séance du binôme (appli élève v6.4, t:'G')
   ou par le fichier du carnet (Nuage, secours) ; le binôme du jour est gardé
   avec la séance. Une nouvelle réception n'efface jamais les autres séances.
   AFL2 / AFL3 : seulement les saisies des élèves de S4 à S8 (règle du prof).
   ===================================================================== */
DB.eleves=DB.eleves||{};DB.journal=DB.journal||[];DB.recus=DB.recus||{};DB.notes=DB.notes||{};DB.tirages=DB.tirages||{};
DB.cfg=Object.assign({prod:6,anal:6},DB.cfg||{});
const SIDS=SEANCES.map(s=>s.id),MOB_J={S4:'tonif',S5:'volume',S6:'puiss'},S_AFL=['S4','S5','S6','S7','S8'];
const nomA=at=>(ATELIERS.find(a=>a.id===at)||{}).nom||at;
const fKg=v=>v==null||v===''?'—':String(Math.round(v*10)/10).replace('.',',')+' kg';
const pre=n=>{const p=partsNom(n);return p.pre||n};
const cleE=(c,n)=>norm(c)+'|'+norm(n);
function journal(t,err){DB.journal.unshift({t,err:!!err,d:new Date().toISOString()});DB.journal=DB.journal.slice(0,300)}
function eleveDe(classe,nom){const k=cleE(classe,nom);let E=DB.eleves[k];
  if(!E)E=DB.eleves[k]={classe:classe||'',nom,seances:{},recu:{},rm:{},abs:{},ajust:[],maj:0};return [k,E]}
/* charges de référence : format abrégé du QR → objet */
function rmLong(a){if(!Array.isArray(a))return a;return {cm:a[0],dix:a[1]||null,mode:a[2]||'',S:a[3]||'',date:a[4]||'',hist:(a[5]||[]).map(h=>({cm:h[0],S:h[1]||'',date:h[2]||'',mode:h[3]||''})),...(a[6]?{min:1}:{})}}
const binCle=l=>(l||[]).map(norm).sort().join('+');
/* x = {e:nom, D:séance, rm, ab, pr, ch, af, aj, ti} ; meta = {ts, src, date, bin:[noms], liste, id} */
function integrer(classe,x,S,meta){
  if(!x||!x.e)throw new Error('élève sans nom');if(!SIDS.includes(S))throw new Error('séance inconnue');
  const [k,E]=eleveDe(classe,x.e),old=E.recu[S];
  if(old&&(old.ts||0)>=(meta.ts||0))return [k,'doublon'];
  if(old&&old.bin&&meta.bin&&binCle(old.bin)!==binCle(meta.bin)){E.conflit=E.conflit||{};E.conflit[S]={a:old.bin,b:meta.bin};
    journal('⚠ '+x.e+' : '+S+' reçue depuis deux binômes ('+old.bin.join(' & ')+' / '+meta.bin.join(' & ')+'). La plus récente est gardée.',true)}
  E.seances[S]=x.D||{};E.recu[S]={ts:meta.ts||0,src:meta.src,date:meta.date||'',bin:meta.bin||[],liste:meta.liste||null,id:meta.id||''};
  if(x.ab)E.abs[S]=meta.date||1;else delete E.abs[S];
  if((meta.ts||0)>=(E.maj||0)){
    Object.entries(x.rm||{}).forEach(([at,r])=>{r=rmLong(r);const o=E.rm[at];if(!o||(r.hist||[]).length>=(o.hist||[]).length)E.rm[at]=r});
    if(x.pr)E.projet=x.pr;if(x.ch)E.choix=x.ch;if(x.af)E.afl=x.af;if(x.te)E.tests=x.te;E.maj=meta.ts||0}
  if(x.ti)E.tirage=x.ti;
  if(x.ec)E.echelle=x.ec;   /* 17/12/2026 : échelle de mots personnelle de l'élève */
  if(x.br)E.barre=x.br;   /* 12/12/2026 : barre droite 1,20 m (6 kg) aux ateliers 10 et 13 */
  if(x.aj)E.ajust=(E.ajust||[]).filter(a=>a.S!==S).concat(x.aj);
  return [k,old?'remplacé':'nouveau'];
}
function horsListe(classe,nom){const L=(DB.classes[classe]||{}).eleves;return L&&L.length&&!L.some(n=>cleNomL(n)===cleNomL(nom))}
/* QR de séance d'un binôme (t:'G') */
function importerGroupe(o,src){
  if(!Array.isArray(o.R)||!o.R.length)throw new Error('QR de séance vide.');
  const bin=o.R.map(r=>r.e),res=o.R.map(r=>{const [k,st]=integrer(o.c||'',r,o.s,{ts:o.ts,src,date:o.d,bin,liste:o.l,id:o.id});return {k,nom:r.e,st}});
  const tout=res.every(r=>r.st==='doublon'),hl=res.filter(r=>horsListe(o.c,r.nom)).map(r=>r.nom);
  const msg=`${o.s} · ${res.map(r=>pre(r.nom)+(r.st==='doublon'?' (déjà reçu)':r.st==='remplacé'?' (remplacé)':'')).join(' & ')}${o.c?' · '+o.c:''}`;
  journal((tout?'= ':'✓ ')+msg+(hl.length?' · ⚠ hors liste : '+hl.join(', '):''),hl.length>0);
  DB.recus[o.id||o.s+o.ts]={s:o.s,c:o.c,n:res.length,d:new Date().toISOString(),st:tout?'doublon':'ok'};SCX={c:o.c||'',s:o.s};
  return {msg:(tout?'Déjà reçu : rien de changé. ':'')+msg,doublon:tout,n:res.length};
}
/* fichier du carnet (Nuage) : chaque séance de chaque élève */
function importerCarnet(o,nom){
  if(!o||o.app!=='musculation-eleves'||!Array.isArray(o.e))throw new Error((nom||'Fichier')+' : ce n\'est pas un carnet de musculation.');
  const ts=Math.round((Date.parse(o.exporte)||Date.now())/1000),bin=o.e.map(e=>e.nom);let n=0,dbl=0;
  o.e.forEach(e=>{SIDS.forEach(S=>{const D=(e.seances||{})[S],ab=e.abs&&e.abs[S];if(!(D&&Object.keys(D).length)&&!ab)return;
    const x={e:e.nom,D:Object.assign({},D),rm:e.rm,ab:ab?1:0,pr:+S.slice(1)>=7?e.projet:null,ch:e.choix,af:e.afl,ec:e.echelle,aj:(e.ajust||[]).filter(a=>a.S===S),ti:S==='S9'&&e.tirage?e.tirage.l:null,te:e.tests};delete x.D.seq;
    const [,st]=integrer(o.classe||'',x,S,{ts,src:'fichier',date:(o.exporte||'').slice(0,10),bin,liste:(o.listes||{})[S]});st==='doublon'?dbl++:n++});
    /* élève sans séance (seulement des tests) */
    const [,E]=eleveDe(o.classe||'',e.nom);if(ts>=(E.maj||0)){Object.entries(e.rm||{}).forEach(([at,r])=>{if(!E.rm[at]||(r.hist||[]).length>=(E.rm[at].hist||[]).length)E.rm[at]=r});if(e.tests)E.tests=e.tests;if(e.afl)E.afl=e.afl;if(e.projet)E.projet=e.projet;if(e.choix)E.choix=e.choix;E.maj=ts}});
  const m=(nom?nom+' : ':'')+bin.join(' & ')+` · ${n} séance(s)`+(dbl?`, ${dbl} déjà reçue(s)`:'');journal('📂 '+m);return m;
}
async function importerFichiers(files){
  const msgs=[];for(const f of files){try{msgs.push(importerCarnet(JSON.parse(await f.text()),f.name))}catch(e){msgs.push('⚠ '+e.message);journal('⚠ '+e.message,true)}}
  sauver();rendre();fen(`<h3>Fichiers importés</h3><ul class="small">${msgs.map(m=>`<li>${esc(m)}</li>`).join('')}</ul><button type="button" class="bt" data-fermer>Fermer</button>`);
}
/* reprise des carnets déjà reçus avec les versions précédentes (fichiers) : rien n'est perdu */
function migrer(){if(DB.migre7||DEMO)return;const L=Object.values(DB.carnets||{});L.forEach(c=>{try{importerCarnet(c,'')}catch(e){}});DB.migre7=Date.now();if(L.length){journal('Reprise de '+L.length+' carnet(s) des versions précédentes.');sauver()}}

/* ---------- lecture des QR (caméra) ---------- */
function b64urlToBytes(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
async function decoderQR(txt){
  const m=/^MUS([01]):([A-Za-z0-9_-]+)$/.exec(String(txt||'').trim());if(!m)throw new Error('Ce QR ne vient pas de l\'appli élève de musculation.');
  let b=b64urlToBytes(m[2]);
  if(m[1]==='1'){if(typeof DecompressionStream!=='function')throw new Error('Cet iPad est trop ancien pour lire ce QR : mettez-le à jour.');b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
  const o=JSON.parse(new TextDecoder().decode(b));if(!o||o.a!=='MUS')throw new Error('QR non reconnu.');return o;
}
const MORCEAUX={};let MULTI_FINI=false;
/* v7.25 (comme en demi-fond) : son débloqué à l'ouverture du scanner (iPad), petit bip par partie, signal fort quand toutes les parties sont lues */
let AC=null;
function sonPret(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();const b=AC.createBuffer(1,1,22050),s=AC.createBufferSource();s.buffer=b;s.connect(AC.destination);s.start(0)}catch(e){}}
function ton(f,t0,d,v,type){const o=AC.createOscillator(),g=AC.createGain();o.type=type||'square';o.frequency.value=f;g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(v,t0+0.01);g.gain.setValueAtTime(v,t0+d-0.03);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);o.connect(g);g.connect(AC.destination);o.start(t0);o.stop(t0+d+0.02)}
/* v1.5 : QR déjà reçu — 2 bips graves, message bleu bien visible (on passe au groupe suivant) */
function signalDoublon(){try{sonPret();const t=AC.currentTime+0.02;ton(440,t,0.12,0.7);ton(440,t+0.2,0.12,0.7)}catch(e){}}
function signalComplet(){try{sonPret();const t=AC.currentTime+0.02;[[880,0],[1175,0.17],[1568,0.34],[1568,0.62]].forEach(([f,dt],i)=>ton(f,t+dt,i===3?0.45:0.15,0.8));navigator.vibrate&&navigator.vibrate([200,80,200,80,400])}catch(e){}}
function signalPartie(){try{sonPret();ton(660,AC.currentTime+0.02,0.09,0.35,'sine')}catch(e){}}
function signalSimple(){try{sonPret();ton(1046,AC.currentTime+0.02,0.22,0.6,'sine')}catch(e){}}
async function lireTexteQR(t){
  t=String(t||'').trim();
  const p=/^MUSP:([A-Za-z0-9]+):(\d+)\/(\d+):(.*)$/.exec(t);
  if(p){const [,id,i,n,part]=p,M=MORCEAUX[id]=MORCEAUX[id]||{n:+n,p:{}};M.p[+i]=part;const nb=Object.keys(M.p).length;
    if(nb<M.n){signalPartie();const L=[];for(let k=1;k<=M.n;k++)L.push('QR '+k+'/'+M.n+(M.p[k]!=null?' ✓':' : en attente'));return {msg:'… '+L.join(' · ')+'. Montrez le QR qui manque.',partiel:true}}
    t=Array.from({length:M.n},(_,k)=>M.p[k+1]).join('');delete MORCEAUX[id];MULTI_FINI=true}
  const o=await decoderQR(t);
  if(o.t==='G')return importerGroupe(o,'qr');
  if(o.t==='O')return codeOublie(o);
  if(o.t==='mots')throw new Error('C\'est le QR des mots et du défi (écran de cours), pas une séance.');
  if(o.t==='C'||o.t==='T')throw new Error('C\'est un QR de l\'outil prof (classe ou tirage).');
  throw new Error('QR non reconnu.');
}
/* Code oublié (même principe que l'appli gym) : le QR de l'élève porte l'empreinte SHA-256 de 'mue|id|code'.
   On retrouve le code parmi les 10 000 possibles, hors ligne. Rien n'est importé (pas de doublon). */
async function empreinteMue(id,code){
  if(crypto.subtle){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('mue|'+id+'|'+code));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}
  let h=0;for(const c of 'mue|'+id+'|'+code)h=(h*31+c.charCodeAt(0))|0;return 'x'+h}
function empreinteSecours(id,code){let h=0;for(const c of 'mue|'+id+'|'+code)h=(h*31+c.charCodeAt(0))|0;return 'x'+h}
async function retrouverCode(id,h){
  const C=k=>String(k).padStart(4,'0');
  if(h[0]==='x'){for(let k=0;k<10000;k++)if(empreinteSecours(id,C(k))===h)return C(k);return null}
  if(!crypto.subtle)throw new Error('Cet appareil ne peut pas lire ce QR (ouvrez l\'outil en https).');
  for(let d=0;d<10000;d+=500){const r=await Promise.all(Array.from({length:500},(_,j)=>empreinteMue(id,C(d+j)).then(x=>x===h?C(d+j):null)));const t=r.find(Boolean);if(t)return t}
  return null}
async function codeOublie(o){if(DEMO)throw new Error('Pas de code oublié en démo.');
  if(typeof o.i!=='string'||typeof o.h!=='string'||!o.i||!o.h)throw new Error('QR « code oublié » incomplet : refaites-le.');
  const code=await retrouverCode(o.i,o.h);
  if(!code)throw new Error('Code introuvable : ce QR est abîmé. Refaites-le sur le téléphone du binôme.');
  const noms=(o.n||[]).map(String);
  setTimeout(()=>{const d=fen(`<h2>Code du binôme</h2><p>${noms.map(esc).join(' · ')}${o.c?' · '+esc(o.c):''}</p><p class="code-oublie" style="font:900 72px/1.1 ui-monospace,monospace;letter-spacing:.2em;margin:18px 0;text-align:center">${esc(code)}</p><p class="small">Dites-le au binôme (sans l'afficher à toute la classe) : il le tape pour ouvrir son carnet.</p><button class="bt act" type="button" data-fermer>Fermer</button>`);d.style.zIndex=70},300);
  journal('🔑 Code oublié rendu : '+noms.join(' & ')+(o.c?' ('+o.c+')':''));sauver();
  return {msg:'Code affiché · '+noms.join(' & '),doublon:true,sansCompte:true}}
let SCX=null;   /* classe et séance du dernier QR lu (pour « Encore N élèves à scanner ») */
/* v. « Encore N élèves à scanner » affiché dans le scanner, sous le nom des élèves lus (règle commune des outils prof).
   manque : noms des élèves de la classe sans séance reçue (hors absents notés à l'appel) ; lib : « classe · séance ». */
function resteBloc(manque,total,lib,nAbs){if(!total)return '';const s=manque.length>1?'s':'',ab=nAbs?` · ${nAbs} absent${nAbs>1?'s':''} non compté${nAbs>1?'s':''}`:'';
  return manque.length?`<div class="scan-reste" style="background:#fff7ed;border:2px solid #fb923c;border-radius:12px;padding:8px 10px;color:#14181f;text-align:left"><b style="font-size:20px">Encore ${manque.length} élève${s} à scanner</b> <span style="font-size:14px">· ${esc(lib)}${ab}</span><div style="font-size:15px;margin-top:4px;line-height:1.35">${manque.map(esc).join(', ')}</div></div>`
    :`<div class="scan-reste ok" style="background:#dcfce7;border:2px solid #22c55e;border-radius:12px;padding:8px 10px;color:#14532d;text-align:left"><b style="font-size:20px">✓ Toute la classe est scannée</b> <span style="font-size:14px">· ${esc(lib)}${ab}</span></div>`}
function resteScan(){const x=SCX||{c:classeCourante(),s:classeCourante()?seanceAppelMu(classeCourante()):''};if(!x.c||!SIDS.includes(x.s))return '';
  const K=elevesClasse(x.c),abs=K.filter(k=>apStatut(x.c,x.s,k,null).s==='a'||(DB.eleves[k]&&DB.eleves[k].abs&&DB.eleves[k].abs[x.s])),m=K.filter(k=>!abs.includes(k)&&!(DB.eleves[k]&&DB.eleves[k].recu&&DB.eleves[k].recu[x.s]));
  return resteBloc(m.map(nomDeK),K.length,x.c+' · '+x.s,abs.length)}
/* scanner caméra (repris de l'outil prof demi-fond, scan.js) */
function scanner(onCode,opts){sonPret();
  opts=opts||{};const v=document.createElement('div');v.className='scan-voile';
  v.innerHTML=`<div class="scan-fen" role="dialog" aria-modal="true"><h3>${opts.titre||'Scanner un QR code'}</h3><div class="scan-cadre"><video playsinline muted></video><div class="scan-viseur"></div></div>
    <p class="scan-msg">${opts.aide||'Placez le QR code dans le cadre.'}</p><div class="scan-manque" style="margin:4px 0;max-height:24vh;overflow:auto">${opts.reste?opts.reste():''}</div><div class="scan-bas"><span class="scan-compte"></span><button type="button" class="bt noir scan-fin">Terminé</button></div></div>`;
  document.body.appendChild(v);
  const video=v.querySelector('video'),msg=v.querySelector('.scan-msg'),cpt=v.querySelector('.scan-compte'),cv=document.createElement('canvas'),ctx=cv.getContext('2d',{willReadFrequently:true});
  let stream=null,fini=false,dernier='',dernierT=0,n=0,timer=null;
  function fermer(){fini=true;clearTimeout(timer);if(stream)stream.getTracks().forEach(t=>t.stop());v.remove();if(opts.onClose)opts.onClose(n)}
  v.querySelector('.scan-fin').onclick=fermer;
  const message=(t,ok)=>{msg.textContent=t;msg.className='scan-msg'+(ok===true?' ok':ok===false?' err':'')};
  async function tic(){if(fini)return;
    if(video.readyState>=2&&video.videoWidth){let r=null;if(window.EPSLecteur){const t0=await EPSLecteur.lire(video);if(t0)r={data:t0}}else{const w=video.videoWidth,h=video.videoHeight,k=Math.min(1,720/Math.max(w,h));cv.width=Math.round(w*k);cv.height=Math.round(h*k);ctx.drawImage(video,0,0,cv.width,cv.height);
      r=window.jsQR(ctx.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height,{inversionAttempts:'dontInvert'})}
      if(r&&r.data&&(r.data!==dernier||Date.now()-dernierT>4000)){dernier=r.data;dernierT=Date.now();
        try{MULTI_FINI=false;const res=await onCode(r.data);if(!res.partiel&&!res.sansCompte)n++;cpt.textContent=n+' binôme'+(n>1?'s':'');
          if(res.partiel){message(res.msg,null);const mm=v.querySelector('.scan-msg');if(mm)mm.className='scan-msg att'}else{if(!res.doublon){MULTI_FINI?signalComplet():signalSimple()}else signalDoublon();message((MULTI_FINI&&!res.doublon?'✓ Tous les QR lus · ':'')+res.msg,res.doublon?null:true);if(res.doublon){const mm=v.querySelector('.scan-msg');if(mm)mm.className='scan-msg dbl'}}if(opts.reste){const z=v.querySelector('.scan-manque');if(z)z.innerHTML=opts.reste()}try{navigator.vibrate&&navigator.vibrate(80)}catch(e){}}catch(e){message(e.message||String(e),false)}}}
    timer=setTimeout(tic,160)}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){message('La caméra n\'est pas disponible sur cet appareil.',false);return fermer}
  (window.EPSLecteur?EPSLecteur.camera():navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})).then(s=>{if(fini){s.getTracks().forEach(t=>t.stop());return}stream=s;video.srcObject=s;video.play().catch(()=>{});tic()}).catch(e=>message(window.EPSLecteur?EPSLecteur.erreur(e):'Autorisez l\'accès à la caméra (réglages), puis réessayez.',false));
  return fermer;
}

/* ---------- lecture pédagogique des saisies ---------- */
function elevesClasse(c){const L=Object.entries(DB.eleves).filter(([,E])=>E.classe===c).map(([k])=>k);
  ((DB.classes[c]||{}).eleves||[]).forEach(n=>{const k=cleE(c,n);if(!L.includes(k)&&!Object.keys(DB.eleves).some(x=>x===k))L.push(k)});
  return L.sort((a,b)=>triNom(nomDeK(a),nomDeK(b)))}
function nomDeK(k){const E=DB.eleves[k];if(E)return E.nom;const [c,n]=k.split('|');const L=((DB.classes[Object.keys(DB.classes).find(x=>norm(x)===c)]||{}).eleves||[]);return L.find(x=>norm(x)===n)||n}
const recuS=E=>SIDS.filter(S=>E&&E.recu[S]);
const mobDe=(E,S)=>{const n=+S.slice(1);return n>=4&&n<=6?MOB_J[S]:n>=7?(E.projet||{}).mob:null};
function partenaires(E,S){return ((E.recu[S]||{}).bin||[]).filter(n=>norm(n)!==norm(E.nom)).map(n=>DB.eleves[cleE(E.classe,n)]).filter(Boolean)}
const exosReal=d=>Object.entries((d&&d.exos)||{}).filter(([,x])=>x&&x.real);
function suivant(E,S,at){const mob=mobDe(E,S);for(let j=+S.slice(1)+1;j<=9;j++){const S2='S'+j,y=((E.seances[S2]||{}).exos||{})[at];if(y&&y.real&&mobDe(E,S2)===mob)return [S2,y]}return null}
function verifReg(c,r,r2){if(!r2)return null;const n=v=>+v||0;
  switch(c){case 'chargeP':return n(r2.charge)>n(r.charge);case 'chargeM':return n(r2.charge)<n(r.charge);case 'serie':return n(r2.series)>n(r.series);case 'reps':return n(r2.reps)>n(r.reps);
    case 'garde':return Math.abs(n(r2.charge)-n(r.charge))<=1&&n(r2.series)===n(r.series)&&(!!(r.l||r2.l)||n(r2.reps)===n(r.reps));default:return null}}
/* 18/12/2026 : bilan simplifié (objectif + « ce que je change ») ; l'ancien bilan (6 questions) reste lu */
const bilanOk=b=>!!(b&&b.obj&&((b.cons&&b.vecu&&b.reg)||(b.ameliorer||'').trim().length>=3));
const ratio=(a,b)=>b>=2?a/b:null;
const degreDe=s=>s==null?null:s<.4?1:s<.6?2:s<.8?3:4;
function indicAFL2(E){
  /* 11/12/2026 : l'appli élève ne demande l'analyse complète (ressenti, réserve, choix) que sur l'exercice clé ⭐ de chaque séance :
     on compte donc les séances dont l'exercice clé est analysé, pas tous les exercices (avant : 1/3 pour un élève qui avait tout fait). */
  let ex=0,an=0,jus=0,jusN=0,reg=0,regN=0,bil=0,bilN=0,aBil=false,sEx=0,sAn=0;
  S_AFL.forEach(S=>{if(E.abs[S])return;const d=E.seances[S];if(!d||!Object.keys(d).length)return;const mob=mobDe(E,S);
    bilN++;if(d.bilan)aBil=true;if(bilanOk(d.bilan))bil++;
    const L0=exosReal(d);if(L0.length){sEx++;if(L0.some(([at,x])=>x.rir&&(x.next||{}).c))sAn++}
    L0.forEach(([at,x])=>{ex++;const nx=x.next||{};if(!(x.rir&&nx.c))return;an++;
      const s=typeof sensSuite==='function'&&mob?sensSuite(mob,x):null,q=NEXT_Q.find(q=>q[0]===nx.c);
      if(s!=null&&q){jusN++;if(nx.c==='posture'||q[2]===s)jus++}
      const y=suivant(E,S,at),v=y?verifReg(nx.c,x.real,y[1].real):null;if(v!=null){regN++;if(v)reg++}})});
  const parts=[ratio(sAn,sEx),ratio(jus,jusN),ratio(reg,regN),aBil?ratio(bil,bilN):null].filter(v=>v!=null);
  const score=ex>=3&&parts.length?parts.reduce((a,b)=>a+b,0)/parts.length:null;
  const faits=[`${sAn}/${sEx} séance${sEx>1?'s':''} avec des exercices analysés (réserve, sensation, suite)`,jusN?`analyse juste ${jus}/${jusN}`:'',regN?`régulations appliquées la séance suivante ${reg}/${regN}`:'',aBil?`bilans complets ${bil}/${bilN}`:''].filter(Boolean);
  /* 23/12/2026 (règle validée par le prof) : moins de 2 analyses justes sur 3 → degré 2 au plus. Les autres critères récompensent surtout le fait de remplir. */
  const plaf=score!=null&&jusN>0&&jus*3<jusN*2&&degreDe(score)>2?2:0;
  return {ex,an,sAn,sEx,jus,jusN,reg,regN,bil,bilN,score,plaf,deg:plaf||degreDe(score),faits:ex>=3?faits.concat(plaf?[`plafonné au degré 2 : ${jus} analyse(s) juste(s) sur ${jusN}, il en faut au moins les deux tiers`]:[]).join(' · '):'pas assez de saisies (moins de 3 exercices de S4 à S8)'};
}
function conseilsDe(E){const L=[];S_AFL.forEach(S=>partenaires(E,S).forEach(P=>exosReal(P.seances[S]).forEach(([at,x])=>{const av=x.avis;if(av&&norm(av.par)===norm(E.nom))L.push({S,at,P,x,av})})));return L}
function indicAFL3(E){
  let poss=0;S_AFL.forEach(S=>{if(E.abs[S])return;partenaires(E,S).forEach(P=>{if(!P.abs[S])poss+=exosReal(P.seances[S]).length})});
  const L=conseilsDe(E);let fi=0,con=0,ut=0,utN=0,ten=0,tenN=0,niv=0;
  let eff=0,effN=0,tenus=0,vus=0;   /* 18/12/2026 : coaching simplifié (tenu / à revoir + conseil) */
  L.forEach(({S,at,P,x,av})=>{const plein=av.conseil||av.cle||(av.signes||[]).length;if(!plein)return;fi++;
    if(av.cle){vus++;if(av.cle==='1')tenus++}
    if(av.cle==='0'&&av.conseil){const y=suivant(P,S,at);if(y&&y[1].avis&&y[1].avis.cle){effN++;if(y[1].avis.cle==='1')eff++}}
    niv=Math.max(niv,av.obj&&av.obj.k&&av.obj.v!==''&&av.obj.v!=null?3:av.propres!=null?2:1);
    if(av.conseil){con++;const y=suivant(P,S,at);if(y&&y[1].aide){utN++;if(y[1].aide==='1')ut++}}
    if(av.obj&&av.obj.k&&av.obj.v!==''&&av.obj.v!=null){const y=suivant(P,S,at);if(y){tenN++;if(objTenuM(av.obj,y[1].real))ten++}}});
  /* 22/12/2026 (règle validée par le prof) : l'effet d'un conseil (« à revoir » devenu « tenu », conseil jugé utile) ne compte que s'il fait monter le score ;
     conseil (ou ancien objectif) sur moins d'un tiers des exercices observés : degré 2 au plus ; sinon degré 3 au plus.
     Le degré 4 (qualité du conseil) n'est jamais proposé : c'est le professeur qui le donne, d'après ce qu'il a vu. */
  const moy=l=>l.reduce((a,b)=>a+b,0)/l.length;
  const parts=[poss>=2?Math.min(1,fi/poss):null,ratio(ten,tenN)].filter(v=>v!=null);
  [ratio(ut,utN),ratio(eff,effN)].forEach(v=>{if(v!=null&&(!parts.length||v>moy(parts)))parts.push(v)});
  const score=fi?(parts.length?moy(parts):null):0,d0=degreDe(score),aid=L.filter(({av})=>av.conseil||(av.obj&&av.obj.k&&av.obj.v!==''&&av.obj.v!=null)).length,
    plaf=fi>0&&aid*3<fi&&d0>2?2:d0>3?3:0;
  const faits=[`${fi} observation(s) sur ${poss} exercice(s) du partenaire`,`${con} conseil(s) écrit(s)`,utN?`conseils jugés utiles ${ut}/${utN}`:'',tenN?`objectifs fixés tenus ${ten}/${tenN}`:'',effN?`« à revoir » devenu « tenu » la séance suivante ${eff}/${effN}`:'',niv>1?`niveau de coaching ${niv}/3`:''].filter(Boolean);
  return {poss,fi,con,ut,utN,ten,tenN,niv,eff,effN,tenus,vus,toutTenu:vus>=5&&tenus===vus,score,plaf,deg:fi?(plaf||d0):(poss?1:null),faits:poss?faits.concat(plaf===2?[`plafonné au degré 2 : un conseil sur ${aid} exercice(s), il en faut au moins un tiers des ${fi} observés`]:plaf===3?['degré 4 possible : à vous de le donner selon la qualité des conseils']:[]).join(' · '):'pas de partenaire observé de S4 à S8'};
}
const repDe=k=>{const N=DB.notes[k]||{},E=DB.eleves[k];return N.rep||(E&&E.afl&&E.afl.rep)||''};
const maxRep=rep=>{const m=/^(\d)\/(\d)$/.exec(rep||'');return m?[+m[1],+m[2]]:null};
const ptsDeg=(deg,max)=>deg==null||!max?null:Math.round(max*deg/4*2)/2;
/* charges de référence : historique par exercice (séance, valeur, origine) + alerte si saut > 15 % */
const MODE_TXT={test:'test',direct:'saisie directe',seance:'en séance'};
function histRM(r){return (r.hist||[]).concat([{cm:r.cm,S:r.S,date:r.date,mode:r.mode}]).filter(h=>h&&h.cm)}
function sautsRM(E){const L=[];Object.entries(E.rm||{}).forEach(([at,r])=>{const h=histRM(r);for(let i=1;i<h.length;i++){const p=h[i].cm/h[i-1].cm-1;if(p>.15)L.push({at,de:h[i-1],a:h[i],p})}});return L}
function progRM(E){const L=Object.values(E.rm||{}).map(histRM).filter(h=>h.length>1).map(h=>h[h.length-1].cm/h[0].cm-1);return L.length?{n:L.length,moy:Math.round(100*L.reduce((a,b)=>a+b,0)/L.length)}:null}
function svgRM(h){if(h.length<2)return '';const W=220,H=60,P=8,v=h.map(x=>x.cm),mn=Math.min(...v)*.95,mx=Math.max(...v)*1.05||1,X=i=>P+i*(W-2*P)/(h.length-1),Y=c=>H-P-(c-mn)/(mx-mn||1)*(H-2*P);
  return `<svg viewBox="0 0 ${W} ${H}" class="mini" role="img" aria-label="évolution"><polyline fill="none" stroke="#4d7c0f" stroke-width="3" points="${h.map((x,i)=>X(i)+','+Y(x.cm)).join(' ')}"/>${h.map((x,i)=>`<circle cx="${X(i)}" cy="${Y(x.cm)}" r="4" fill="#4d7c0f"/>`).join('')}</svg>`}
/* 22/12/2026 : r.l = répétitions réellement faites série par série (seulement si l'élève n'a pas tout fait) ; r.reps = moyenne */
const tonnage=r=>r&&r.charge&&r.series&&r.reps?(r.l?r.l.reduce((a,b)=>a+ +b,0):(+r.series)*(+r.reps))*(+r.charge):null;
const reelTxt=r=>r?`${r.l?`${r.series} séries : ${r.l.join(' · ')}`:`${r.series||'?'} × ${r.reps||'?'}`}${r.charge?' · '+fKg(r.charge):''}`:'—';

/* ---------- alertes (Pilotage + tableau de bord) ---------- */
function alertes(c){
  const K=elevesClasse(c),out=[];const recusPar=S=>K.filter(k=>DB.eleves[k]&&(DB.eleves[k].recu[S])).length;
  const actives=SIDS.filter(S=>recusPar(S)>=Math.max(2,K.length/3));
  K.forEach(k=>{const E=DB.eleves[k],nom=nomDeK(k);
    if(!E){out.push({k,nom,t:'aucune séance reçue',g:2});return}
    const manque=actives.filter(S=>!E.recu[S]);if(manque.length)out.push({k,nom,t:'pas de QR reçu en '+manque.join(', '),g:2});
    const ab=Object.keys(E.abs||{});if(ab.length>=2)out.push({k,nom,t:ab.length+' absences ('+ab.join(', ')+')',g:1});
    if(actives.some(S=>+S.slice(1)>=6)&&!repDe(k))out.push({k,nom,t:'répartition AFL2/AFL3 pas encore choisie',g:2});
    const pj=((E.projet||{}).exos||[]).filter(x=>!E.rm[x.at]);if(pj.length)out.push({k,nom,t:'pas de charge de référence sur '+pj.map(x=>nomA(x.at)).join(', ')+' (projet)',g:2});
    sautsRM(E).forEach(s=>out.push({k,nom,t:`charge max de ${nomA(s.at)} : ${fKg(s.de.cm)} → ${fKg(s.a.cm)} (+${Math.round(s.p*100)} %) ${s.a.S||''} : erreur ou surestimation ?`,g:2}));
    Object.entries(E.conflit||{}).forEach(([S,x])=>out.push({k,nom,t:S+' reçue depuis deux binômes ('+x.a.join(' & ')+' / '+x.b.join(' & ')+')',g:1}));
    if(horsListe(c,E.nom))out.push({k,nom,t:'n\'est pas dans la liste de la classe (nom écrit autrement ?)',g:1});
  });
  return out;
}

/* ---------- Vues ---------- */
const VUES=[['accueil','🏠 Accueil'],['eleves','🧑 Élèves'],['classes','👥 Classes'],['appel','📋 Appel'],['recevoir','📲 Recevoir'],['seance','📅 Séances'],['note','📝 Note'],['pilotage','⚠️ Pilotage'],['export','📤 Exporter'],['sauvegarde','💾 Sauvegarde']];
function classeCourante(){const C=classesConnues();if(!C.includes(DB.classe))DB.classe=C[0]||'';return DB.classe}
function classesConnues(){return [...new Set(Object.keys(DB.classes).concat(Object.values(DB.eleves).map(E=>E.classe)).filter(Boolean))].sort()}
function choixClasse(){const C=classesConnues(),c=classeCourante();return C.length>1?`<div class="puces">${C.map(x=>`<button type="button" class="${x===c?'ici':''}" data-classe="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''}
function rendre(){
  if(DB.vue==='carnets')DB.vue='recevoir';
  $('#nav').innerHTML=VUES.map(([k,t])=>`<button type="button" class="${DB.vue===k||(DB.vue==='fiche'&&k==='eleves')?'ici':''}" data-vue="${k}">${t}</button>`).join('');
  const V={accueil:vAccueil,classes:vClasses,appel:vAppelMu,recevoir:vRecevoir,seance:vSeance,eleves:vEleves,fiche:vFiche,note:vNote,pilotage:vPilotage,export:vExport,sauvegarde:vSauvegarde};
  $('#main').innerHTML=(DEMO?`<p class="demo demo-bandeau">👀 Mode démo : classe fictive de 30 élèves, rien n'est enregistré. <a href="./">Quitter</a></p>`:'')+(V[DB.vue]||vAccueil)();
}
/* ---------- Appel (chantier 10) ---------- */
function seanceAppelMu(c){const x=DB.apS;if(x&&x.d===apJour()&&x.c===c&&SIDS.includes(x.s))return x.s;
  let s='';try{s=EPSCode.seanceDuJour('mup',c,SIDS)}catch(e){}return SIDS.includes(s)?s:(SIDS.includes(DB.seance)?DB.seance:SIDS[0])}
function vAppelMu(){const c=classeCourante();if(!c)return '<h2>Appel</h2><p class="muted">Importez d’abord la liste de la classe (👥 Classes).</p>';
  const S=seanceAppelMu(c),s=SEANCES.find(x=>x.id===S)||{titre:''};
  const choix=choixClasse()+`<div class="puces">${SIDS.map(x=>`<button type="button" class="${x===S?'ici':''}" data-aps="${x}">${x}</button>`).join('')}</div>`;
  const K=elevesClasse(c).map(k=>({k,nom:nomDeK(k),auto:APA.autoDe(k,S)}));
  return apVue(c,S,S+' · '+s.titre,K,choix)}
const APA={db:()=>DB,sauver:()=>sauver(),rendre:()=>{const y=scrollY;rendre();scrollTo(0,y)},
  lien:(k,nom)=>`<button type="button" class="ap-nom" data-fiche="${esc(k)}">${esc(nom)}</button>`,
  nom:k=>nomDeK(k),nomSeance:s=>s,autoTxt:'d’après le carnet reçu',
  autoDe:(k,S)=>{const E=DB.eleves[k];if(E&&E.abs&&E.abs[S])return {s:'a',info:'absent selon le carnet'};if(E&&E.recu&&E.recu[S])return {s:'p',info:'carnet reçu'};return {nonRecu:true}}};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-aps]');if(!b)return;e.preventDefault();e.stopPropagation();DB.apS={s:b.dataset.aps,d:apJour(),c:classeCourante()};sauver();rendre()},true);
/* lien vers le cahier de textes (résumés Pronote) de l'écran de cours du cycle */
const CAHIER_URL='https://yannickdartois-hue.github.io/cycle-musculation/index.html#cahier';
function cahierLien(){return `<a href="${CAHIER_URL}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:12px;min-height:56px;margin:10px 0 14px;padding:10px 14px;border-radius:14px;border:2px solid #334155;background:#fff;color:#1c2128;text-decoration:none;font-weight:800;font-size:17px"><span style="font-size:24px">📋</span><span>Cahier de textes · résumés à coller dans Pronote<small style="display:block;font-weight:400;font-size:14px;color:#5b6470">Ouvre l’écran de cours du cycle (texte de chaque séance, PDF, Word)</small></span></a>`}
/* ===================== Appel (chantier 10, 26/11/2026) =====================
   Repris du module d'appel de Demi-fond et mis à niveau. Code propre à cet outil (copie autonome).
   4 statuts exclusifs : Présent · Absent · Inapte · Inapte partiel (absent ≠ inapte, partout).
   Précisions cumulables : en retard, oubli de tenue, absence justifiée, oubli d'envoi.
   Données : <base>.appel2['classe|séance'] = [ {d:'AAAA-MM-JJ', t, el:{ clé élève:{s,m:[],t} }} , … ]
   - la date est fixée au 1er appel de la séance ; les corrections modifient ce même appel ;
   - « Séance refaite aujourd'hui » ajoute un nouvel appel daté : les précédents sont gardés ;
   - toucher le statut actif le retire (retour au statut automatique ou « non renseigné »).
   L'adaptateur APA (défini juste avant ce bloc) relie le module à l'outil.
   Chantier 13 : « Bilan » de fin de cours = appréciation générale facultative (☹ 🙁 🙂 😃), champ « ap » (1 à 4)
   de la même entrée (élève × séance × date) : une seule par élève et par séance, modifiable, historique gardé.
   Ce n'est ni une note ni une évaluation de compétence : rien n'est calculé à partir d'elle.
   v2 (28/11/2026) : écran d'appel en grille d'étiquettes (voir apVue). */
const AP4=[['p','Présent','P'],['a','Absent','A'],['i','Inapte','I'],['ip','Inapte partiel','IP']];
const AP4N={p:'Présent',a:'Absent',i:'Inapte',ip:'Inapte partiel'};
const APP=[[1,'☹','Pas bon','#dc2626','#fee2e2'],[2,'🙁','Moyen','#ea580c','#ffedd5'],[3,'🙂','Bien','#65a30d','#ecfccb'],[4,'😃','Très bien','#15803d','#dcfce7']];
const APPN={1:'Pas bon',2:'Moyen',3:'Bien',4:'Très bien'},APPE={1:'☹',2:'🙁',3:'🙂',4:'😃'};
let AP_MODE=(()=>{try{return localStorage.getItem('eps-ap-mode:'+location.pathname)||'appel'}catch(e){return 'appel'}})();
const APM={retard:'En retard',tenue:'Oubli de tenue',just:'Absence justifiée',oubli:'Oubli d’envoi'};
const apJour=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const apDateFr=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}catch(e){return d}};
function apBase(){const B=APA.db();return B.appel2=B.appel2||{}}
function apRecs(c,s){return apBase()[c+'|'+s]||[]}
function apRec(c,s){const L=apRecs(c,s);return L.length?L[L.length-1]:null}
/* statut final d'un élève : manuel (appel), sinon ancien appel (avant ce module), sinon automatique */
function apStatut(c,s,k,auto){
  const r=apRec(c,s),e=r&&r.el[k];
  if(e&&e.s)return {s:e.s,m:e.m||[],src:'appel'};
  const a=auto||{};
  if(e&&!e.s&&(e.m||[]).length)return {s:a.s||'',m:e.m,src:a.s?'auto':'',info:a.info};
  const o=APA.ancien&&APA.ancien(c,s,k);if(o&&o.s)return {s:o.s,m:o.m||[],src:'ancien'};
  return {s:a.s||'',m:[],src:a.s?'auto':'',info:a.info};
}
function apModifier(c,s,k,f){
  const B=apBase(),id=c+'|'+s,L=B[id]=B[id]||[];let r=L[L.length-1];
  if(!r){r={d:APA.dateDe?APA.dateDe(s):apJour(),t:Date.now(),el:{}};L.push(r)}
  const e=f(r.el[k]?{s:r.el[k].s||'',m:(r.el[k].m||[]).slice(),ap:r.el[k].ap||0}:{s:'',m:[],ap:0});
  if(e&&!e.ap)delete e.ap;
  if(e&&(e.s||e.m.length||e.ap)){e.t=Date.now();r.el[k]=e}else delete r.el[k];
  r.maj=Date.now();
}
function apRefaite(c,s){const B=apBase(),id=c+'|'+s,L=B[id]=B[id]||[];const r=L[L.length-1];if(r&&r.d===apJour())return false;L.push({d:apJour(),t:Date.now(),el:{},refaite:true});return true}
let AP_CTX=null;   /* contexte de l'écran d'appel affiché : {c,s,K:[{k,nom,auto}]} */
function apStyle(){if(document.getElementById('ap-style'))return;const st=document.createElement('style');st.id='ap-style';st.textContent=`
.ap-tete{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0}
.ap-cpt{display:inline-block;padding:4px 10px;border-radius:999px;font-weight:800;font-size:14px;background:#eef2f6;color:#1c2128}
.ap-cpt.p{background:#dcfce7;color:#166534}.ap-cpt.a{background:#fee2e2;color:#991b1b}.ap-cpt.i{background:#e0e7ff;color:#3730a3}.ap-cpt.ip{background:#fef3c7;color:#92400e}.ap-cpt.n{background:#f1f5f9;color:#475569}
.ap-liste{list-style:none;margin:8px 0;padding:0;display:grid;gap:8px}
@media(min-width:760px){.ap-liste{grid-template-columns:1fr 1fr}}
.ap-l{border:2px solid #e2e8f0;border-radius:14px;padding:10px;background:#fff}
.ap-l.s-p{border-color:#86efac}.ap-l.s-a{border-color:#fca5a5}.ap-l.s-i{border-color:#a5b4fc}.ap-l.s-ip{border-color:#fcd34d}
.ap-n{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;margin-bottom:8px}
.ap-nom{background:none;border:0;padding:0;font:inherit;font-weight:800;font-size:17px;color:#14181f;text-align:left;cursor:pointer;text-decoration:underline;text-decoration-color:#cbd5e1}
.ap-info{font-size:13.5px;color:#475569}.ap-info.al{color:#b42318;font-weight:700}
.ap-b{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.ap-b button{min-height:48px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;color:#14181f;font-family:inherit;font-weight:800;font-size:17px;line-height:1;cursor:pointer;padding:0 4px}
.ap-b button small{display:block;font-weight:600;font-size:11px;margin-top:2px}
.ap-b button[aria-pressed=true].p{background:#15803d;border-color:#15803d;color:#fff}.ap-b button[aria-pressed=true].a{background:#b91c1c;border-color:#b91c1c;color:#fff}
.ap-b button[aria-pressed=true].i{background:#4338ca;border-color:#4338ca;color:#fff}.ap-b button[aria-pressed=true].ip{background:#b45309;border-color:#b45309;color:#fff}
.ap-b button.auto{border-style:dashed}
.ap-m{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.ap-m button{min-height:40px;border-radius:999px;border:2px solid #cbd5e1;background:#fff;color:#334155;font-family:inherit;font-weight:700;font-size:14px;padding:0 12px;cursor:pointer}
.ap-m button[aria-pressed=true]{background:#334155;border-color:#334155;color:#fff}
.ap-act{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.ap-act button{min-height:46px;border-radius:12px;border:2px solid #1c2128;background:#1c2128;color:#fff;font-family:inherit;font-weight:700;font-size:15px;padding:0 14px;cursor:pointer}
.ap-act button.sec{background:#fff;color:#1c2128;border-color:#cbd5e1}
.ap-date{font-size:14px;color:#475569;margin:4px 0}
.ap-hist{width:100%;border-collapse:collapse;font-size:14px}.ap-hist th,.ap-hist td{padding:5px 6px;border-top:1px solid #e2e8f0;text-align:center}.ap-hist th:first-child,.ap-hist td:first-child{text-align:left}
.ap-hw{overflow-x:auto}
.ap-mode{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0;max-width:560px}
.ap-mode button{min-height:48px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;color:#1c2128;font-family:inherit;font-weight:800;font-size:16px;cursor:pointer}
.ap-mode button[aria-pressed=true]{background:#1c2128;border-color:#1c2128;color:#fff}
.ap-s{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.ap-s button{min-height:58px;border-radius:12px;border:2px solid #e2e8f0;background:#fff;color:#334155;font-family:inherit;cursor:pointer;padding:2px}
.ap-s button span{display:block;font-size:26px;line-height:1.1}.ap-s button small{display:block;font-size:12px;font-weight:700;margin-top:2px}
.ap-s button[aria-pressed=true]{color:#fff}
.ap-st{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:2px 8px;background:#eef2f6;color:#475569}
.ap-l.b-1{border-color:#fca5a5}.ap-l.b-2{border-color:#fdba74}.ap-l.b-3{border-color:#bef264}.ap-l.b-4{border-color:#86efac}`;document.head.appendChild(st)}
/* écran d'appel : c classe, s séance, sNom libellé, K [{k,nom,auto:{s,info,nonRecu}}], choix html du sélecteur de séance
   v2 (28/11/2026, à la demande de Yannick) : grille compacte d'étiquettes, tout le monde présent par défaut.
   Un toucher sur un nom fait défiler : Présent → Absent → Inapte → Inapte partiel → Présent.
   Appui long : fenêtre avec les 4 statuts, les précisions et le lien vers la fiche. */
let AP_FEN=null;   /* clé de l'élève dont la fenêtre (appui long) est ouverte */
const AP_CYCLE={p:'a',a:'i',i:'ip',ip:'p','':'a'};
const AP_ICO={retard:'⏰ retard',tenue:'👕 tenue',just:'✉️ justifié',oubli:'📤 oubli d’envoi'};
function apVue(c,s,sNom,K,choix){
  apStyle();apStyle2();AP_CTX={c,s,K};
  const r=apRec(c,s),L=K.map(x=>Object.assign({},x,{st:apStatut(c,s,x.k,x.auto)}));
  const n={p:0,a:0,i:0,ip:0,'':0};L.forEach(x=>n[x.st.s||'']++);
  const recus=K.filter(x=>!(x.auto&&x.auto.nonRecu)).length;
  const auj=apJour(),dateTxt=r?`Appel du <b>${esc(apDateFr(r.d))}</b>${r.d!==auj?' · <span class="ap-info al">ce n’est pas aujourd’hui</span>':''}${apRecs(c,s).length>1?` · ${apRecs(c,s).length} appels pour cette séance`:''}`:`Rien d’enregistré pour cette séance : ce sera daté d’aujourd’hui (${esc(apDateFr(auj))}).`;
  const modeHtml=`<div class="ap-mode" role="group" aria-label="Écran"><button type="button" data-apmode="appel" aria-pressed="${AP_MODE!=='bilan'}">📋 Appel</button><button type="button" data-apmode="bilan" aria-pressed="${AP_MODE==='bilan'}">🙂 Bilan de fin de cours</button></div>`;
  if(AP_MODE==='bilan')return apBilan(c,s,sNom,L,choix,dateTxt,modeHtml,K);
  const tuile=x=>{const st=x.st,sel=st.s||'',vu=sel||'p',auto=st.src!=='appel',m=st.m||[];
    const tip=`${AP4N[vu]}${!sel?' (par défaut)':auto?' (proposé '+(APA.autoTxt||'automatiquement')+')':''}`;
    return `<button type="button" class="ap-t t-${vu}${auto?' t-auto':''}${m.length?' t-m':''}" data-apt="${esc(x.k)}" title="${esc(x.nom)} : ${esc(tip)}" aria-label="${esc(x.nom)} : ${esc(tip)}">
      <span class="ap-tn">${esc(x.nom)}</span><span class="ap-ts">${{p:'P',a:'A',i:'I',ip:'IP'}[vu]}</span>${m.length?`<span class="ap-tm">${m.map(z=>AP_ICO[z]||z).join(' · ')}</span>`:''}</button>`};
  const nonR=n[''];
  return `<h2>Appel · ${esc(sNom)}</h2>${modeHtml}${choix||''}
   <p class="ap-date">${dateTxt}</p>
   <div class="ap-tete2"><span class="ap-cpt p">${n.p+nonR} présent${n.p+nonR>1?'s':''}</span><span class="ap-cpt a">${n.a} absent${n.a>1?'s':''}</span><span class="ap-cpt i">${n.i} inapte${n.i>1?'s':''}</span><span class="ap-cpt ip">${n.ip} inapte${n.ip>1?'s':''} partiel${n.ip>1?'s':''}</span><span class="ap-recus">📥 ${recus} carnet${recus>1?'s':''} reçu${recus>1?'s':''} sur ${K.length}</span></div>
   <p class="ap-aide">Tout le monde est présent. <b>Touche un nom</b> : Absent → Inapte → Inapte partiel → Présent. <b>Appui long</b> : retard, tenue, absence justifiée, fiche de l’élève.</p>
   <div class="ap-grille">${L.map(tuile).join('')}</div>
   <p class="ap-leg"><span><i class="lp"></i>P présent</span><span><i class="la"></i>A absent</span><span><i class="li"></i>I inapte</span><span><i class="lip"></i>IP inapte partiel</span><span>Pointillés : statut proposé, pas encore confirmé</span></p>
   <div class="ap-act2">${nonR?`<button type="button" class="ap-fin" data-apx="tous">✓ Appel terminé : ${nonR} présent${nonR>1?'s':''} à enregistrer</button>`:`<span class="ap-ok">✓ Appel enregistré</span>`}<button type="button" class="sec" data-apmode="bilan">🙂 Bilan</button></div>
   <div class="ap-act">${r&&r.d!==auj&&!APA.sansRefaite?'<button type="button" class="sec" data-apx="refaite">📅 Séance refaite aujourd’hui (nouvel appel)</button>':''}<button type="button" class="sec" data-apx="csv">⬇ Exporter l’appel (CSV)</button></div>
   ${apRecap(c,K)}${AP_FEN?apFen(L.find(x=>x.k===AP_FEN)):''}`;
}
/* fenêtre de l'appui long : 4 statuts, précisions, fiche */
function apFen(x){if(!x)return '';const st=x.st,sel=st.s||'p',m=st.m||[];
  const pm=sel==='a'?['just']:['retard','tenue'];if(x.auto&&x.auto.nonRecu&&sel!=='a')pm.push('oubli');m.forEach(z=>{if(!pm.includes(z))pm.push(z)});
  return `<div class="ap-voile" data-apfx="1"><div class="ap-fen" role="dialog" aria-label="${esc(x.nom)}"><div class="ap-fh"><b>${esc(x.nom)}</b><button type="button" class="ap-fx" data-apfx="1" aria-label="Fermer">✕</button></div>
   <div class="ap-f4">${AP4.map(([v,l,ab])=>`<button type="button" class="${v}${sel===v?' on':''}" data-ap4="${esc(x.k)}|${v}" aria-pressed="${sel===v}">${ab}<small>${l}</small></button>`).join('')}</div>
   <div class="ap-fm">${pm.map(z=>`<button type="button" class="${m.includes(z)?'on':''}" data-apm="${esc(x.k)}|${z}" aria-pressed="${m.includes(z)}">${AP_ICO[z]||APM[z]}</button>`).join('')}</div>
   <div class="ap-ff">${APA.lien(x.k,'📄 Fiche de l’élève')}${x.auto&&x.auto.info?`<span class="ap-info">${esc(x.auto.info)}</span>`:x.auto&&x.auto.nonRecu?'<span class="ap-info">carnet pas encore reçu</span>':''}</div></div></div>`}
function apStyle2(){if(document.getElementById('ap-style2'))return;const st=document.createElement('style');st.id='ap-style2';st.textContent=`
.ap-tete2{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff;border:1px solid #dde2e8;border-radius:16px;padding:10px 12px;margin:8px 0}
.ap-tete2 .ap-cpt{font-size:16px;padding:6px 12px}.ap-tete2 .ap-cpt.i{background:#ffedd5;color:#9a3412}.ap-tete2 .ap-cpt.ip{background:#fef9c3;color:#854d0e}
.ap-recus{margin-left:auto;font-size:15px;color:#5b6470}
.ap-aide{font-size:15px;color:#5b6470;margin:4px 2px 10px;line-height:1.35}
.ap-grille{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media(min-width:620px){.ap-grille{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:760px){.ap-grille{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}}
.ap-t{position:relative;min-height:58px;border-radius:14px;border:2px solid #cfe9d6;background:#fff;padding:8px 44px 8px 12px;text-align:left;font:inherit;font-weight:700;font-size:16px;line-height:1.15;color:#1c2128;display:flex;flex-direction:column;justify-content:center;cursor:pointer;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}
.ap-tn{overflow-wrap:anywhere}
.ap-ts{position:absolute;right:8px;top:50%;transform:translateY(-50%);min-width:30px;height:30px;padding:0 4px;border-radius:999px;display:grid;place-items:center;font-weight:900;font-size:14px;background:#e7f6ec;color:#15803d}
.ap-tm{display:block;font-size:12.5px;font-weight:700;margin-top:3px;opacity:.95}
.ap-t.t-a{background:#b42318;border-color:#b42318;color:#fff}.ap-t.t-a .ap-ts{background:#fff;color:#b42318}
.ap-t.t-i{background:#ea580c;border-color:#ea580c;color:#fff}.ap-t.t-i .ap-ts{background:#fff;color:#c2410c}
.ap-t.t-ip{background:#facc15;border-color:#eab308;color:#1c2128}.ap-t.t-ip .ap-ts{background:#fff;color:#854d0e}
.ap-t.t-auto{border-style:dashed}.ap-t.t-auto.t-a,.ap-t.t-auto.t-i,.ap-t.t-auto.t-ip{opacity:.82}
.ap-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13.5px;color:#5b6470;margin:10px 2px}.ap-leg i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.ap-leg .lp{background:#15803d}.ap-leg .la{background:#b42318}.ap-leg .li{background:#ea580c}.ap-leg .lip{background:#facc15}
.ap-act2{display:flex;gap:10px;margin:12px 0 6px;align-items:stretch}
.ap-act2 .ap-fin{flex:1;min-height:56px;border-radius:14px;border:0;background:#15803d;color:#fff;font:inherit;font-weight:800;font-size:17px;cursor:pointer}
.ap-act2 .ap-ok{flex:1;display:grid;place-items:center;min-height:56px;border-radius:14px;background:#dcfce7;color:#166534;font-weight:800;font-size:17px}
.ap-act2 .sec{min-height:56px;border-radius:14px;border:2px solid #1c2128;background:#fff;font:inherit;font-weight:800;font-size:16px;padding:0 16px;cursor:pointer}
.ap-voile{position:fixed;inset:0;z-index:2147483000;background:rgba(15,20,30,.45);display:flex;align-items:flex-end;justify-content:center}
@media(min-width:620px){.ap-voile{align-items:center}}
.ap-fen{background:#fff;color:#1c2128;border-radius:22px 22px 0 0;padding:16px 16px 24px;width:100%;max-width:520px;max-height:90vh;overflow:auto}
@media(min-width:620px){.ap-fen{border-radius:22px}}
.ap-fh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}.ap-fh b{font-size:21px}
.ap-fx{min-width:46px;min-height:46px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;font-size:18px;cursor:pointer}
.ap-f4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}
.ap-f4 button{min-height:60px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;font:inherit;font-weight:900;font-size:18px;cursor:pointer;line-height:1.1}.ap-f4 small{display:block;font-size:12px;font-weight:700}
.ap-f4 .p.on{background:#15803d;border-color:#15803d;color:#fff}.ap-f4 .a.on{background:#b42318;border-color:#b42318;color:#fff}.ap-f4 .i.on{background:#ea580c;border-color:#ea580c;color:#fff}.ap-f4 .ip.on{background:#facc15;border-color:#eab308}
.ap-fm{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}.ap-fm button{min-height:46px;border-radius:999px;border:2px solid #cbd5e1;background:#fff;font:inherit;font-weight:700;font-size:15px;padding:0 14px;cursor:pointer}.ap-fm .on{background:#e0f2fe;border-color:#0369a1;color:#0369a1}
.ap-ff{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.ap-ff .ap-nom{min-height:46px;border-radius:12px;border:2px solid #1c2128;background:#fff;padding:0 14px;font:inherit;font-weight:800;cursor:pointer}
/* bilan : la carte d'un élève absent ou inapte prend la couleur de son statut (comme la grille d'appel) */
.ap-l.bs-a{background:#b42318;border-color:#b42318;color:#fff}.ap-l.bs-i{background:#ea580c;border-color:#ea580c;color:#fff}.ap-l.bs-ip{background:#facc15;border-color:#eab308;color:#1c2128}
.ap-l.bs-a .ap-nom,.ap-l.bs-i .ap-nom,.ap-l.bs-a .ap-info,.ap-l.bs-i .ap-info{color:#fff}.ap-l.bs-ip .ap-nom,.ap-l.bs-ip .ap-info{color:#1c2128}
.ap-l.bs-a .ap-st,.ap-l.bs-i .ap-st,.ap-l.bs-ip .ap-st{background:#fff;font-weight:800}.ap-l.bs-a .ap-st{color:#b42318}.ap-l.bs-i .ap-st{color:#c2410c}.ap-l.bs-ip .ap-st{color:#854d0e}
:root[data-theme="dark"] .ap-tete2,:root[data-theme="dark"] .ap-t:not(.t-a):not(.t-i):not(.t-ip),:root[data-theme="dark"] .ap-fen{background:#161b22;color:#e6edf3;border-color:#2a313b}
`;document.head.appendChild(st)}
/* toucher = statut suivant ; appui long (0,5 s) = fenêtre */
let AP_LONG=null,AP_LONGFAIT=false;
document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('[data-apt]');if(!t)return;AP_LONGFAIT=false;clearTimeout(AP_LONG);
  AP_LONG=setTimeout(()=>{AP_LONGFAIT=true;AP_FEN=t.dataset.apt;try{navigator.vibrate&&navigator.vibrate(15)}catch(x){}APA.rendre()},500)},true);
['pointerup','pointercancel','pointerleave'].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(AP_LONG),true));
document.addEventListener('scroll',()=>clearTimeout(AP_LONG),true);
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('[data-apt]'))e.preventDefault()},true);
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-apt],[data-ap4],[data-apfx]');if(!b||!AP_CTX)return;
  if(b.dataset.apfx!=null){if(e.target.closest('.ap-fen')&&!e.target.closest('.ap-fx'))return;e.preventDefault();e.stopPropagation();AP_FEN=null;APA.rendre();return}
  e.preventDefault();e.stopPropagation();const {c,s,K}=AP_CTX;
  if(b.dataset.apt!=null){if(AP_LONGFAIT){AP_LONGFAIT=false;return}
    const k=b.dataset.apt,x=K.find(y=>y.k===k)||{},st=apStatut(c,s,k,x.auto),nx=AP_CYCLE[st.s||''];
    apModifier(c,s,k,en=>{en.s=nx;if(nx!=='a')en.m=en.m.filter(m=>m!=='just');else en.m=en.m.filter(m=>m==='just');return en})}
  else{const v=b.dataset.ap4,i=v.lastIndexOf('|'),k=v.slice(0,i),val=v.slice(i+1);
    apModifier(c,s,k,en=>{en.s=val;if(val!=='a')en.m=en.m.filter(m=>m!=='just');else en.m=en.m.filter(m=>m==='just');return en})}
  APA.sauver();APA.rendre();
},true);
/* Bilan de fin de cours : une appréciation facultative par élève (un toucher ; re-toucher l'enlève) */
function apBilan(c,s,sNom,L,choix,dateTxt,modeHtml,K){
  const r=apRec(c,s),apDe=k=>(r&&r.el[k]&&r.el[k].ap)||0;const n={0:0,1:0,2:0,3:0,4:0};
  L.forEach(x=>{if(x.st.s!=='a')n[apDe(x.k)]++});
  const ligne=x=>{const v=apDe(x.k),abs=x.st.s==='a';
    return `<li class="ap-l${v?' b-'+v:''}${x.st.s&&x.st.s!=='p'?' bs-'+x.st.s:''}"><div class="ap-n">${APA.lien(x.k,x.nom)}${x.st.s?`<span class="ap-st">${AP4N[x.st.s]}</span>`:''}</div>
      ${abs?'<p class="ap-info">Absent : pas d’appréciation.</p>':`<div class="ap-s" role="group" aria-label="Appréciation de ${esc(x.nom)}">${APP.map(([q,e,l,col,bg])=>`<button type="button" data-apa="${esc(x.k)}|${q}" aria-pressed="${v===q}" title="${l}" style="${v===q?`background:${col};border-color:${col}`:`background:${bg}`}"><span aria-hidden="true">${e}</span><small>${l}</small></button>`).join('')}</div>`}</li>`};
  return `<h2>Bilan · ${esc(sNom)}</h2>${modeHtml}${choix||''}
   <p class="ap-date">${dateTxt}</p>
   <p class="small">Appréciation générale de la séance, <b>facultative</b> : un toucher par élève, re-toucher pour l’enlever. Ce n’est ni une note ni une évaluation de compétence.</p>
   <div class="ap-tete">${APP.map(([q,e,l,col,bg])=>`<span class="ap-cpt" style="background:${bg};color:${col}">${e} ${l} ${n[q]}</span>`).join('')}${n[0]?`<span class="ap-cpt n">Sans appréciation ${n[0]}</span>`:''}</div>
   <ul class="ap-liste">${L.map(ligne).join('')}</ul>
   <p class="small muted">Gardé avec l’appel de la séance (même date) : changer de séance ou corriger plus tard n’efface rien. Hors connexion, sur l’appareil et dans la sauvegarde.</p>
   ${apRecap(c,K)}`;
}
/* récapitulatif du cycle pour la classe : par élève, nombre de séances par statut et précisions */
function apRecap(c,K){
  const B=apBase(),ids=Object.keys(B).filter(id=>id.slice(0,id.lastIndexOf('|'))===c);if(!ids.length)return '';
  const ordre=ids.map(id=>{const L=B[id];return [id,L.length?L[0].d:'']}).sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0).map(x=>x[0]);
  const apSuite=k=>ordre.map(id=>apRecs(id.slice(0,id.lastIndexOf('|')),id.slice(id.lastIndexOf('|')+1)).map(r=>r.el[k]&&r.el[k].ap).filter(Boolean)).flat();
  const rows=K.map(x=>{const t={a:0,i:0,ip:0,just:0,retard:0,tenue:0,ap:apSuite(x.k)};ids.forEach(id=>{const s=id.slice(id.lastIndexOf('|')+1);const st=apStatut(c,s,x.k,(APA.autoDe&&APA.autoDe(x.k,s))||null);if(t[st.s]!=null&&st.s!=='p')t[st.s]++;(st.m||[]).forEach(m=>{if(t[m]!=null)t[m]++})});return [x,t]}).filter(([,t])=>Object.entries(t).some(([q,v])=>q==='ap'?v.length:v));
  return `<details><summary><b>Récapitulatif de la classe</b> (${ids.length} séance${ids.length>1?'s':''} avec appel)</summary>${rows.length?`<div class="ap-hw"><table class="ap-hist"><tr><th>Élève</th><th>Abs.</th><th>dont just.</th><th>Inapte</th><th>Inapte part.</th><th>Retards</th><th>Tenue</th><th>Bilans (séance par séance)</th></tr>${rows.map(([x,t])=>`<tr><td>${esc(x.nom)}</td><td>${t.a||''}</td><td>${t.just||''}</td><td>${t.i||''}</td><td>${t.ip||''}</td><td>${t.retard||''}</td><td>${t.tenue||''}</td><td style="white-space:nowrap" title="${t.ap.map(q=>APPN[q]).join(', ')}">${t.ap.map(q=>APPE[q]).join(' ')}</td></tr>`).join('')}</table></div>`:'<p class="small">Rien à signaler : tous présents, aucun bilan.</p>'}</details>`;
}
function apCSV(c){
  const B=apBase(),L=[['Classe','Séance','Date','Élève','Statut','Précisions','Appréciation (bilan)','Modifié le']];
  Object.keys(B).filter(id=>id.slice(0,id.lastIndexOf('|'))===c).forEach(id=>{const s=id.slice(id.lastIndexOf('|')+1);B[id].forEach(r=>Object.entries(r.el).forEach(([k,e])=>L.push([c,APA.nomSeance?APA.nomSeance(s):s,r.d,APA.nom(k),AP4N[e.s]||'',(e.m||[]).map(m=>APM[m]).join(' + '),e.ap?APPN[e.ap]:'',e.t?new Date(e.t).toLocaleString('fr-FR'):''])))});
  const txt='﻿'+L.map(r=>r.map(v=>{v=String(v==null?'':v);return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv;charset=utf-8'}));a.download='appel_'+String(c).replace(/[^\w-]+/g,'_')+'_'+apJour()+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-ap],[data-apm],[data-apx],[data-apa],[data-apmode]');if(!b||!AP_CTX)return;
  e.preventDefault();e.stopPropagation();const {c,s,K}=AP_CTX;
  if(b.dataset.ap!=null){const v=b.dataset.ap,i=v.lastIndexOf('|'),k=v.slice(0,i),val=v.slice(i+1),x=K.find(y=>y.k===k)||{},st=apStatut(c,s,k,x.auto);
    apModifier(c,s,k,en=>{en.s=st.src==='appel'&&st.s===val?'':val;if(en.s!=='a')en.m=en.m.filter(m=>m!=='just');if(en.s==='a')en.m=en.m.filter(m=>m==='just');return en})}
  else if(b.dataset.apm!=null){const v=b.dataset.apm,i=v.lastIndexOf('|'),k=v.slice(0,i),m=v.slice(i+1),x=K.find(y=>y.k===k)||{},st=apStatut(c,s,k,x.auto);
    apModifier(c,s,k,en=>{if(!en.s)en.s=st.s||'p';const j=en.m.indexOf(m);if(j>=0)en.m.splice(j,1);else en.m.push(m);return en})}
  else if(b.dataset.apmode!=null){AP_MODE=b.dataset.apmode==='bilan'?'bilan':'appel';try{localStorage.setItem('eps-ap-mode:'+location.pathname,AP_MODE)}catch(x){}}
  else if(b.dataset.apa!=null){const v=b.dataset.apa,i=v.lastIndexOf('|'),k=v.slice(0,i),q=+v.slice(i+1);
    if(apStatut(c,s,k,(K.find(y=>y.k===k)||{}).auto).s==='a')return;apModifier(c,s,k,en=>{en.ap=en.ap===q?0:q;return en})}
  else if(b.dataset.apx==='tous'){K.forEach(x=>{if(!apStatut(c,s,x.k,x.auto).s)apModifier(c,s,x.k,en=>{en.s='p';return en})})}
  else if(b.dataset.apx==='refaite'){if(!confirm('Nouvel appel daté d’aujourd’hui pour cette séance ? L’appel précédent est gardé dans l’historique.'))return;apRefaite(c,s)}
  else if(b.dataset.apx==='csv'){apCSV(c);return}
  APA.sauver();APA.rendre();
},true);
/* ===================== fin du module Appel ===================== */

function tuile(n,t,vue,alerte){return `<button type="button" class="tuile${alerte?' al':''}" data-vue="${vue}"><b>${n}</b><span>${t}</span></button>`}
function vAccueil(){
  const c=classeCourante();if(!c)return `<h2>Bienvenue</h2><section class="carte act"><p>Commencez par importer la liste Pronote de la classe.</p><button type="button" class="bt act" data-vue="classes">👥 Classes</button></section>`;
  const K=elevesClasse(c),E=K.map(k=>DB.eleves[k]).filter(Boolean),tr=E.filter(x=>recuS(x).length).length;
  let der=null;E.forEach(x=>recuS(x).forEach(S=>{const r=x.recu[S];if(!der||r.ts>der.ts)der={S,ts:r.ts,date:r.date}}));
  const parS=SIDS.map(S=>[S,E.filter(x=>x.recu[S]).length]),av=parS.filter(([,n])=>n>=Math.max(2,K.length/3)).map(([S])=>S).pop()||'—';
  const al=alertes(c),inc=new Set(al.filter(a=>a.g===2).map(a=>a.k)).size;
  const notes=K.filter(k=>{const N=DB.notes[k]||{};return N.prod==null||N.anal==null||N.a2==null||N.a3==null}).length;
  const pr=E.map(progRM).filter(Boolean).map(p=>p.moy).sort((a,b)=>a-b),med=pr.length?pr[Math.floor(pr.length/2)]:null;
  const Sj=seanceAppelMu(c);
  return `<h2>Tableau de bord</h2>${choixClasse()}<p class="muted">${esc(c)} · cycle de 9 séances</p>
   <section class="carte act debut-cours"><h3>🔔 Cours du jour · ${esc(Sj||'')}</h3><div class="dc-l">
    <button type="button" class="bt act" data-act="qr"><b>①</b> ▦ QR du jour<small>à afficher en arrivant</small></button>
    <button type="button" class="bt" data-vue="appel"><b>②</b> 📋 Appel<small>absents et inaptes</small></button>
    <button type="button" class="bt noir" data-act="scanner"><b>③</b> 📷 Scanner les QR<small>en fin de cours</small></button></div></section>
   <div class="tuiles">${tuile(K.length,'élèves','eleves')}${tuile(tr+' / '+K.length,'ont transmis au moins une séance','recevoir',tr<K.length)}
    ${tuile(der?der.S:'—',der?'dernière séance reçue · '+esc(der.date||''):'aucune séance reçue','recevoir')}${tuile(av,'avancement du cycle (séance reçue par la classe)','seance')}
    ${tuile(inc,'élève(s) au suivi incomplet','pilotage',inc>0)}${tuile(notes,'évaluation(s) à renseigner','note',notes>0)}
    ${tuile(med==null?'—':'+'+med+' %','progression médiane des charges max','eleves')}</div>
   <section class="carte"><h3>Séances reçues</h3><div class="barres">${parS.map(([S,n])=>`<div><span style="height:${K.length?Math.round(100*n/K.length):0}%"></span><b>${S}</b><small>${n}</small></div>`).join('')}</div></section>
   <div class="rangee"><button type="button" class="bt act" data-act="scanner">📷 Scanner les QR</button><button type="button" class="bt" data-vue="seance">📅 Séances</button><button type="button" class="bt" data-vue="eleves">🧑 Élèves</button><button type="button" class="bt" data-vue="note">📝 Note</button><button type="button" class="bt" data-vue="export">📤 Exporter</button></div>`;
}
function vRecevoir(){
  const n=Object.keys(DB.recus).length;
  return `<h2>Recevoir les séances</h2><section class="carte act"><h3>📲 QR des binômes</h3><p class="small">En fin de séance, chaque binôme montre le QR de la séance (appli élève, onglet « Au prof »). La caméra reste ouverte : scannez-les à la suite. Un QR en plusieurs morceaux se scanne morceau par morceau, dans n'importe quel ordre.</p>
    <button type="button" class="bt act" data-act="scanner">📷 Scanner les QR</button></section>
   <section class="carte"><h3>📂 Fichiers des carnets (Nuage, secours)</h3><p class="small">Les fichiers .json déposés par les binômes. Chaque séance est rangée dans la fiche de chaque élève ; une séance déjà reçue plus récemment n'est pas remplacée.</p><label class="bt">📂 Choisir des fichiers<input id="carnetsFic" type="file" accept=".json,application/json" multiple hidden></label></section>
   <section class="carte"><h3>Journal des réceptions</h3><p class="small muted">${n} transmission(s) reçue(s) par QR. « = » : déjà reçu, rien de changé. ⚠ : à vérifier.</p>
    ${DB.journal.length?`<ul class="journal">${DB.journal.slice(0,80).map(j=>`<li class="${j.err?'err':''}"><span>${esc(new Date(j.d).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))}</span> ${esc(j.t)}</li>`).join('')}</ul>`:'<p class="muted">Rien reçu pour l\'instant.</p>'}</section>`;
}
function vSeance(){
  const c=classeCourante();if(!c)return '<h2>Séances</h2><p class="muted">Aucune classe.</p>';
  const S=SIDS.includes(DB.seance)?DB.seance:'S4';DB.seance=S;const s=SEANCES.find(x=>x.id===S),K=elevesClasse(c);
  const lignes=K.map(k=>{const E=DB.eleves[k],nom=nomDeK(k);if(!E||(!E.recu[S]&&!E.abs[S]))return `<tr class="pasrecu"><td>${E?`<button type="button" class="lien" data-fiche="${esc(k)}">${esc(nom)}</button>`:esc(nom)}</td><td colspan="4" class="muted">— pas reçu</td></tr>`;
    if(E.abs[S])return `<tr><td><button type="button" class="lien" data-fiche="${esc(k)}">${esc(nom)}</button></td><td><span class="tag ab">absent</span></td><td colspan="3" class="small muted">${esc(((E.recu[S]||{}).bin||[]).filter(n=>norm(n)!==norm(E.nom)).map(pre).join(', '))}</td></tr>`;
    const d=E.seances[S]||{},ex=exosReal(d),b=d.bilan;
    return `<tr><td><button type="button" class="lien" data-fiche="${esc(k)}">${esc(nom)}</button></td><td class="small">${esc(((E.recu[S]||{}).bin||[]).filter(n=>norm(n)!==norm(E.nom)).map(pre).join(', ')||'seul')}</td>
     <td class="small">${ex.length?ex.map(([at,x])=>`<b>${esc(nomA(at))}</b> ${esc(reelTxt(x.real))}${x.ressenti&&x.ressenti.note?' · '+x.ressenti.note+'/10':''}${x.rir?' · réserve '+esc((RIR_Q.find(q=>q[0]===x.rir)||[])[1]||''):''}`).join('<br>'):S==='S2'||S==='S3'?Object.entries(E.rm).filter(([,r])=>r.S===S).map(([at,r])=>esc(nomA(at))+' '+fKg(r.dix||r.cm)).join(' · ')||'—':S==='S1'?Object.keys(d.circuit||{}).length+' ateliers':'—'}</td>
     <td class="small">${b?esc([bilanLibP('vecu',b.vecu),bilanLibP('reg',b.reg)].filter(Boolean).join(' · ')):'—'}</td><td class="small">${(d.ech&&d.ech.wc||[]).length?'échauf. ✓':''}</td></tr>`}).join('');
  const nR=K.filter(k=>DB.eleves[k]&&DB.eleves[k].recu[S]&&!DB.eleves[k].abs[S]).length,nA=K.filter(k=>DB.eleves[k]&&DB.eleves[k].abs[S]).length;
  return `<h2>Séances</h2>${choixClasse()}<div class="puces">${SIDS.map(x=>`<button type="button" class="${x===S?'ici':''}" data-seance="${x}">${x}</button>`).join('')}</div><div class="rangee"><a class="bt act" href="fiche-echauffement-musculation.pdf" target="_blank" rel="noopener">📄 Fiche échauffement (PDF)</a></div>${S==='S1'?PLAN_S1:''}
   <section class="carte"><h3>${S} · ${esc(s.titre)}</h3><p class="small muted">${esc(s.obj||'')}</p><p class="small"><b>${nR}</b> présent(s) reçu(s) · <b>${nA}</b> absent(s) · <b>${K.length-nR-nA}</b> sans QR · date : ${esc([...new Set(K.map(k=>DB.eleves[k]&&(DB.eleves[k].recu[S]||{}).date).filter(Boolean))].join(', ')||'—')}</p>
   <div class="tbw"><table class="tb"><tr><th>Élève</th><th>Binôme du jour</th><th>Exercices (réalisé · réserve)</th><th>Bilan</th><th></th></tr>${lignes}</table></div></section>`;
}
/* S1 : plan de mise en place du circuit (PDF gardé hors ligne) : 4 colonnes × 4 ateliers, 15-16 au poids du corps si plus de 14 binômes */
const PLAN_S1=`<section class="carte"><h3>📄 Mise en place du circuit</h3><p class="small">Plan du dojo en <b>4 colonnes de 4 ateliers</b> : photo, muscles et matériel de chaque atelier, puis la liste du matériel à sortir. Ateliers <b>15 et 16</b> au poids du corps (squat, gainage) : seulement s’il y a plus de 14 binômes.</p>
  <div class="rangee"><a class="bt act" href="s1-plan-16-ateliers.pdf" target="_blank" rel="noopener">📄 Plan du dojo (PDF)</a><a class="bt act" href="s1-fiches-16-ateliers.pdf" target="_blank" rel="noopener">🖨️ Fiches des 17 ateliers (A4)</a></div>
  <p class="small muted">Fiches recto-verso (imprimer en recto-verso) : au recto le numéro en grand, la photo et le matériel ; au verso les consignes, la respiration, les muscles sollicités, l’étirement et la sécurité.</p></section>`;
function bilanLibP(k,v){const L={obj:{oui:'objectif atteint',partiel:'objectif en partie',non:'objectif non atteint'},vecu:{facile:'trop facile',adapte:'adapté',dur:'difficile',trop:'trop difficile'},reg:{garder:'garde tout',plus:'augmente',moins:'diminue',tech:'technique d\'abord'},cons:{oui:'consignes respectées',partiel:'consignes en partie',non:'consignes non respectées'},sur:{charge:'la charge',reps:'les répétitions',series:'les séries',recup:'la récupération'},role:{pareur:'pareur',obs:'observateur',coach:'coach'}};return (L[k]||{})[v]||''}
function vEleves(){
  const c=classeCourante();if(!c)return '<h2>Élèves</h2><p class="muted">Aucune classe.</p>';const K=elevesClasse(c);
  const derS=[...SIDS].reverse().find(S=>K.some(k=>DB.eleves[k]&&(DB.eleves[k].recu[S]||DB.eleves[k].abs[S])));
  const etat=k=>{const E=DB.eleves[k];if(!E)return ['non','rien reçu'];if(derS&&E.abs[derS])return ['ab','absent(e) en '+derS];if(derS&&E.recu[derS])return ['ok',derS+' reçue'];return ['non',derS?derS+' pas reçue':'rien reçu']};
  return `<h2>Élèves</h2>${choixClasse()}<p class="small muted">Touchez un élève pour ouvrir sa fiche. Pastille : <span class="epst e-ok"></span> dernière séance reçue · <span class="epst e-ab"></span> absent(e) · <span class="epst e-non"></span> pas reçue.</p>
   <div class="elv">${K.map(k=>{const [c,l]=etat(k);return `<button type="button" data-fiche="${esc(k)}"${DB.eleves[k]?'':' disabled'}><span class="epst e-${c}"></span><b>${esc(nomDeK(k))}</b><small>${esc(l)}${DB.eleves[k]&&rmManquants(DB.eleves[k]).length>AT_RM().length-OBJ_TESTS[0]?`<br><span style="color:#b42318;font-weight:700">⚠ ${rmManquants(DB.eleves[k]).length} charge${rmManquants(DB.eleves[k]).length>1?'s':''} max manquante${rmManquants(DB.eleves[k]).length>1?'s':''}</span>`:''}</small></button>`}).join('')}</div>
   <details><summary><b>Tableau récapitulatif</b> <span class="small muted">· partenaires, mobile, charges, degrés AFL</span></summary><div class="tbw"><table class="tb"><tr><th>Élève</th><th>Partenaires successifs</th><th>Séances</th><th>Abs.</th><th>Mobile</th><th>Charges réf.</th><th>AFL2</th><th>AFL3</th></tr>
   ${K.map(k=>{const E=DB.eleves[k],nom=nomDeK(k);if(!E)return `<tr class="pasrecu"><td>${esc(nom)}</td><td colspan="7" class="muted">aucune séance reçue</td></tr>`;
     const pa=[...new Set(SIDS.flatMap(S=>((E.recu[S]||{}).bin||[]).filter(n=>norm(n)!==norm(E.nom))))],a2=indicAFL2(E),a3=indicAFL3(E),pr=progRM(E);
     return `<tr><td><button type="button" class="lien" data-fiche="${esc(k)}"><b>${esc(nom)}</b></button></td><td class="small">${esc(pa.map(pre).join(', ')||'—')}</td><td class="small">${recuS(E).join(' ')}</td><td>${Object.keys(E.abs).length||''}</td>
      <td class="small">${E.projet&&E.projet.mob?esc(MOBILES[E.projet.mob].nom):'—'}</td><td class="small">${Object.keys(E.rm).length}${pr?' · +'+pr.moy+' %':''}</td><td>${degTxt(a2.deg)}</td><td>${degTxt(a3.deg)}</td></tr>`}).join('')}</table></div></details>
   <p class="small muted">AFL2 et AFL3 : degré proposé (1 à 4) d'après les saisies des élèves de S4 à S8. Vous décidez dans l'onglet Note.</p>`;
}
const degTxt=d=>d?`<span class="deg d${d}">${d}</span>`:'<span class="muted">—</span>';
/* 17/12/2026 : fiche élève visuelle (sur le modèle de la fiche demi-fond) — en-tête, blocs AFL en cases colorées,
   tableau séance par séance (toucher une ligne = détail), graphique des charges max. Le contenu détaillé d'avant est gardé plus bas. */
const heatR=r=>r==null?'':r>=.8?'h3':r>.5?'h2':r>=.4?'h1':'h0';
const heatDeg=d=>d==null?'':['','h0','h1','h2','h3'][d];
const fRat=(a,b)=>b?a+' / '+b:'–';
/* 17/12/2026 : ateliers à charge du cycle (menu) dont l'élève n'a pas encore de charge max */
const AT_RM=()=>ATELIERS.filter(a=>a.type==='charge'&&a.menu&&a.n).sort((x,y)=>x.n-y.n);
const rmManquants=E=>AT_RM().filter(a=>!(E.rm&&E.rm[a.id]&&E.rm[a.id].cm));
function manquantsRM(E){const M=rmManquants(E),N=AT_RM().length;
  return M.length&&N-M.length>=OBJ_TESTS[0]?`<p class="small muted">${N-M.length} charges max mesurées (objectif : ${OBJ_TESTS.join(' à ')}). Pas testés : ${M.map(a=>esc(a.nom)).join(', ')}.</p>`:M.length?`<div class="rm-manq"><b>⚠️ Pas encore de charge max : ${M.length} atelier${M.length>1?'s':''} sur ${N}</b><div>${M.map(a=>`<span class="tg ko">${a.n} · ${esc(a.nom)}</span>`).join('')}</div></div>`
   :`<p class="ok small">✓ Charge max mesurée sur les ${N} ateliers.</p>`}
function barresRM(E){
  const L=Object.entries(E.rm||{}).map(([at,r])=>[at,histRM(r)]).filter(([,h])=>h.length).sort((a,b)=>b[1][b[1].length-1].cm-a[1][a[1].length-1].cm);
  if(!L.length)return '<p class="muted small">Aucune charge max reçue (tests de S2-S3).</p>';
  const mx=Math.max(...L.map(([,h])=>Math.max(...h.map(x=>x.cm))))||1;
  return `<div class="rmb">${L.map(([at,h])=>{const a=h[0].cm,z=h[h.length-1].cm,p=h.length>1?Math.round(100*(z/a-1)):null;
    return `<div class="rmb-l"><span class="rmb-n">${esc(nomA(at))}</span><span class="rmb-b"><i class="rmb-d" style="width:${(100*a/mx).toFixed(1)}%"></i><i class="rmb-f" style="width:${(100*z/mx).toFixed(1)}%"></i></span><b class="rmb-v">${fKg(z)}${p!=null?` <small class="${p>0?'up':p<0?'down':''}">${p>0?'+':''}${p} %</small>`:''}</b></div>`}).join('')}</div>
   <p class="small muted">Barre verte : dernière charge max · barre grise : première mesure (S2-S3). Le % montre la progression.</p>`;
}
function ligneSeanceFiche(E,S){
  const s=SEANCES.find(x=>x.id===S)||{},d=E.seances[S]||{},r=E.recu[S],ab=E.abs[S];
  if(!r&&!ab)return `<tr class="manque"><th><span class="spill">${S}</span></th><td class="l">${esc(s.titre||'')}</td><td colspan="5" class="muted">pas reçu</td></tr>`;
  if(ab)return `<tr><th><span class="spill">${S}</span></th><td class="l">${esc(s.titre||'')}</td><td class="h0">absent(e)</td><td colspan="4"></td></tr>`;
  const ex=exosReal(d),bin=((r||{}).bin||[]).filter(n=>norm(n)!==norm(E.nom)).map(pre).join(', ')||'seul';
  const cohs=ex.map(([,x])=>cohDe(mobDe(E,S),x)).filter(Boolean),okC=cohs.filter(c=>c.ok).length;
  const av=ex.map(([,x])=>x.avis).filter(Boolean),cle=av.filter(a=>a.cle==='1').length,cleN=av.filter(a=>a.cle==='1'||a.cle==='0').length;
  const b=d.bilan,bil=b?bilanOk(b)?'✓':'partiel':S_AFL.includes(S)?'✗':'–';
  const rmS=(S==='S2'||S==='S3')?Object.values(E.rm).filter(x=>histRM(x).some(h=>h.S===S)).length:0;   /* v3.14 : une charge relevée plus tard compte toujours dans sa séance de test */
  return `<tr class="clic" data-fs="${S}"><th><span class="spill">${S}</span></th><td class="l">${esc(s.titre||'')}<br><small class="muted">avec ${esc(bin)}</small></td>
   <td class="h3">✓<br><small class="nw">${esc(String((r||{}).date||'').replace(/^\d{4}-(\d\d)-(\d\d)$/,'$2/$1'))}</small></td>
   <td class="l small">${ex.length?`<span class="exl">${ex.map(([at])=>esc(nomA(at))).join(', ')}</span><span class="exc">${ex.length} exo${ex.length>1?'s':''}</span>`:rmS?rmS+' max':S==='S1'?Object.keys(d.circuit||{}).length+' ateliers':'–'}</td>
   <td class="${cohs.length&&+S.slice(1)>=7?heatR(okC/cohs.length):''}">${cohs.length?okC+' / '+cohs.length:'–'}</td>
   <td class="${cleN?heatR(cle/cleN):''}">${cleN?cle+' / '+cleN:av.length?av.length+' avis':'–'}</td>
   <td class="${bil==='✓'?'h3':bil==='partiel'?'h1':bil==='✗'?'h0':''}">${bil}</td></tr>`;
}
/* 17/12/2026 (2) : TOUTES les saisies de l'élève, en visuel — ressentis notés et tapés, sensations, cohérence avec le mobile,
   tests de charge max série par série, retours du coach, bilans, conseils donnés. Lecture seule : rien n'est modifié. */
const coulRes=n=>{const e=ECHELLE[Math.max(1,Math.min(10,+n||0))-1];return e?e[3]:'#eef1f4'};
const libSens=k=>(SENSATIONS.find(x=>x[0]===k)||[])[1]||k||'';
/* v3.10 (23/12/2026) : l'élève ne note plus son effort sur 10 à partir de la S4 : réserve + sensation (coherenceX). Les notes déjà reçues restent lues. */
const cohDe=(mob,x)=>mob&&x&&typeof coherenceX==='function'?coherenceX(mob,x):null;
const coulCoh=c=>!c?'#eef1f4':c.stop?'#fca5a5':c.ok?'#bbf7d0':c.sens>0?'#fef08a':c.sens<0?'#fed7aa':'#dbeafe';
const libRirP=k=>(RIR_Q.find(q=>q[0]===k)||[])[1]||'';
function cohMark(mob,x){const c=cohDe(mob,x);if(!c)return '';
  if(c.stop)return '<span class="coh stop" title="douleur articulaire">⛔ douleur</span>';
  if(c.ok)return '<span class="coh ok" title="réserve et sensation du mobile">✓ conforme</span>';
  return `<span class="coh ko" title="${esc(c.msg||'')}">${c.sens>0?'↑ trop facile':c.sens<0?'↓ trop dur':'≈ autre sensation'}</span>`}
/* pastille d'un exercice : réserve et sensation (ou note sur 10 pour les séances d'avant) */
function chipEx(x,mob){const r=x.ressenti||{};if(!x.rir)return chipRes(r,mob,x);const c=cohDe(mob,x);
  return `<span class="rch"><b class="rn" style="background:${coulCoh(c)};width:auto;padding:0 8px;white-space:nowrap">${x.rir==='0'?'0 en réserve':'encore '+esc(libRirP(x.rir))}</b>${r.sens?`<span class="rs">${esc(libSens(r.sens))}</span>`:''}</span>${cohMark(mob,x)}`}
function chipRes(r,mob,x){r=r||{};if(!r.note&&!r.mot&&!r.sens)return '<span class="muted small">pas de ressenti</span>';
  return `<span class="rch"><b class="rn" style="background:${coulRes(r.note)}">${r.note||'?'}</b>${r.mot?`<i>« ${esc(r.mot)} »</i>`:''}${r.sens?`<span class="rs">${esc(libSens(r.sens))}</span>`:''}</span>${x?cohMark(mob,x):''}`}
const tagC=(t,c)=>`<span class="tg ${c||''}">${t}</span>`;
const BIL_C={oui:'ok',adapte:'ok',garder:'ok',partiel:'mi',facile:'mi',plus:'mi',moins:'mi',tech:'mi',non:'ko',dur:'mi',trop:'ko'};
function bilanVisuel(b){if(!b)return '';const L=[['obj',''],['cons',''],['vecu','Vécu'],['reg','Pour la suite'],['sur','Agir sur'],['role','Rôle']];
  return `<div class="bil"><b>Bilan</b> ${L.filter(([k])=>b[k]).map(([k,l])=>tagC((l?l+' : ':'')+esc(bilanLibP(k,b[k])),BIL_C[b[k]]||'')).join('')}
   ${b.reussi?`<p class="cit">✅ Réussi : « ${esc(b.reussi)} »</p>`:''}${b.ameliorer?`<p class="cit">🔧 À améliorer : « ${esc(b.ameliorer)} »</p>`:''}</div>`}
function coachVisuel(av,x){if(!av)return '';const o=av.obj&&av.obj.k&&av.obj.v!==''&&av.obj.v!=null?av.obj:null;
  return `<div class="cb"><span class="cb-t">🤝 Coach ${esc(pre(av.par||''))}</span>
   ${av.cle==='1'?tagC('point clé tenu','ok'):av.cle==='0'?tagC('point clé à revoir','ko'):''}
   ${av.propres!=null&&av.propres!==''?tagC(esc(av.propres)+' rép. propres',''):''}
   ${(av.signes||[]).map(s=>tagC('⚠ '+esc(s),'ko')).join('')}
   ${av.conseil?`<p class="cit">💬 « ${esc(av.conseil)} »${x&&x.aide?` <span class="${x.aide==='1'?'okt':'kot'}">${x.aide==='1'?'👍 jugé utile':'👎 jugé pas utile'}</span>`:''}</p>`:''}
   ${o?`<p class="small">🎯 Objectif fixé : ${esc(o.k==='reps'?o.v+' répétitions':o.k==='charge'?fKg(o.v):o.k+' '+o.v)}</p>`:''}</div>`}
function exoVisuel(E,S,at,x,mob){const nx=x.next||{},q=(NEXT_Q.find(q=>q[0]===nx.c)||[])[1];
  return `<div class="exv"><div class="exv-h"><b>${esc(nomA(at))}</b><span>${esc(reelTxt(x.real))}${x.real&&x.real.diff?' '+tagC('différent du prévu','mi'):''}${tonnage(x.real)?` <small class="muted">· ${Math.round(tonnage(x.real))} kg soulevés</small>`:''}</span></div>
   <div class="exv-l"><span class="lab">${x.rir?'Réserve':'Ressenti'}</span>${chipEx(x,mob)}</div>
   ${q?`<div class="exv-l"><span class="lab">Suite</span>${q?tagC('➜ '+esc(q),''):''}${nx.pq?`<i class="small">« ${esc(nx.pq)} »</i>`:''}</div>`:''}
   ${coachVisuel(x.avis,x)}</div>`}
/* tests de charge max : charges essayées série par série, ressentis de la 1re et de la dernière série */
function testsVisuel(E){const T=Object.entries(E.tests||{}).filter(([,t])=>t&&((t.series||[]).length||Object.keys(t.ressentis||{}).length));
  if(!T.length)return '';
  return `<section class="carte"><h3>Tests de charge max (S2-S3) <span class="small muted">· séries essayées et ressentis</span></h3>
   ${T.map(([at,t])=>{const r=t.ressentis||{};return `<div class="exv"><div class="exv-h"><b>${esc(nomA(at))}</b><span class="small muted">${esc(t.date||'')}</span></div>
    ${(t.series||[]).length?`<div class="exv-l"><span class="lab">Séries</span><span class="serie">${t.series.map((s,i)=>`<span class="sr ${s.valides>=10?'ok':''}">${fKg(s.charge)} × ${s.valides}${s.norep?` <small>(${s.norep} non comptée${s.norep>1?'s':''})</small>`:''}</span>`).join('<span class="fl">→</span>')}</span></div>`:''}
    ${r.premiere?`<div class="exv-l"><span class="lab">1re série</span>${chipRes(r.premiere)}</div>`:''}${r.derniere?`<div class="exv-l"><span class="lab">Dernière série</span>${chipRes(r.derniere)}</div>`:''}
    ${Object.entries(r).filter(([k])=>k!=='premiere'&&k!=='derniere').map(([k,v])=>v&&typeof v==='object'?`<div class="exv-l"><span class="lab">${esc(k)}</span>${chipRes(v)}</div>`:'').join('')}</div>`}).join('')}</section>`}
/* tous les ressentis : une ligne par séance, une pastille par exercice (couleur de l'échelle 1 à 10) */
function ressentisVisuel(E){
  const L=SIDS.filter(S=>E.seances[S]&&exosReal(E.seances[S]).some(([,x])=>x.rir||(x.ressenti&&(x.ressenti.note||x.ressenti.mot||x.ressenti.sens))));
  const mots={};SIDS.forEach(S=>exosReal(E.seances[S]||{}).forEach(([,x])=>{const m=x.ressenti&&x.ressenti.mot;if(m)mots[m]=(mots[m]||0)+1}));
  Object.values(E.tests||{}).forEach(t=>Object.values((t&&t.ressentis)||{}).forEach(r=>{if(r&&r.mot)mots[r.mot]=(mots[r.mot]||0)+1}));
  const M=Object.entries(mots).sort((a,b)=>b[1]-a[1]);
  if(!L.length&&!M.length)return '';
  return `<section class="carte"><h3>Réserve et sensations <span class="small muted">· conformité avec le mobile</span></h3>
   ${L.map(S=>{const mob=mobDe(E,S),m=mob&&MOBILES[mob];return `<div class="rl"><div class="rl-s"><span class="spill">${S}</span>${m?`<small>${esc(m.nom)}<br>visé ${esc(reserveVisee(mob))}</small>`:''}</div>
    <div class="rl-x">${exosReal(E.seances[S]).map(([at,x])=>`<div class="rx"><span class="rx-n">${esc(nomA(at))}</span>${chipEx(x,mob)}</div>`).join('')}</div></div>`}).join('')}
   ${M.length?`<h4>Mots employés</h4><div class="mots">${M.map(([m,n])=>`<span style="font-size:${Math.min(26,15+n*3)}px">${esc(m)}${n>1?` <small>×${n}</small>`:''}</span>`).join('')}</div>`:''}
   <p class="small muted">✓ conforme au mobile (vert) · ↑ trop facile (jaune) · ↓ trop dur (orange) · ≈ charge juste mais autre sensation (bleu) · ⛔ douleur articulaire. Séances d'avant le 23/12/2026 : note sur 10.</p></section>`}
function seanceVisuel(E,S,pa){const d=E.seances[S]||{},s=SEANCES.find(x=>x.id===S)||{},mob=mobDe(E,S),ex=exosReal(d),n=+S.slice(1);
  if(E.abs[S])return `<details id="det-${S}" class="sv"><summary><span class="spill">${S}</span> ${esc(s.titre||'')} · <b>absent(e)</b></summary></details>`;
  const ec=d.ech&&d.ech.wc?echBilan(d.ech.wc,n,ex.map(([at])=>at)):null;
  const rmS=(S==='S2'||S==='S3')?Object.entries(E.rm).filter(([,r])=>r.S===S):[];
  return `<details id="det-${S}" class="sv"${S===DB.ficheS?' open':''}><summary><span class="spill">${S}</span> ${esc(s.titre||'')} <span class="muted small">· avec ${esc((pa.find(p=>p[0]===S)||[])[1]||'')} · ${esc((E.recu[S]||{}).date||'')}</span></summary>
   <div class="sv-c">${d.forme?tagC('Forme du jour : '+(['','😫 très fatigué','😕 fatigué','😐 normal','🙂 en forme','😀 très en forme'][d.forme]||d.forme),d.forme<=2?'ko':d.forme>=4?'ok':''):''}${ec?tagC('Échauffement '+ec[0]+' / '+ec[1],ec[0]>=ec[1]?'ok':ec[0]>=ec[1]/2?'mi':'ko'):''}${S==='S1'&&d.circuit?tagC(Object.keys(d.circuit).length+' ateliers du circuit',''):''}</div>
   ${rmS.length?`<div class="exv-l"><span class="lab">Charges max</span>${rmS.map(([at,r])=>tagC(esc(nomA(at))+' '+fKg(r.cm)+(r.dix?' (10 RM '+(r.min?'≥ ':'')+fKg(r.dix)+')':''),'')).join('')}</div>`:''}
   ${ex.map(([at,x])=>exoVisuel(E,S,at,x,mob)).join('')}
   ${bilanVisuel(d.bilan)}${d.analyse?`<p class="cit">📝 Analyse : « ${esc(d.analyse)} »</p>`:''}</details>`}
/* 17/12/2026 (3) : fiche en ONGLETS — Synthèse (À vérifier en tête) · Séances (une à la fois, S1 à S9) · Charges (grille exercices × séances)
   · Coaching · Note. Tous les onglets sont dans la page : on bascule sans recharger. Impression : synthèse + grille sur A4. */
function seanceCorps(E,S,pa){const d=E.seances[S]||{},s=SEANCES.find(x=>x.id===S)||{},mob=mobDe(E,S),ex=exosReal(d),n=+S.slice(1);
  const tete=`<div class="sh"><span class="spill">${S}</span><b>${esc(s.titre||'')}</b></div>`;
  if(E.abs[S])return tete+'<p class="alerte">Absent(e) à cette séance.</p>';
  if(!E.recu[S])return tete+'<p class="muted">Séance pas encore reçue (pas de QR ni de fichier).</p>';
  const ec=d.ech&&d.ech.wc?echBilan(d.ech.wc,n,ex.map(([at])=>at)):null;
  const rmS=(S==='S2'||S==='S3')?Object.entries(E.rm).filter(([,r])=>r.S===S||histRM(r).some(h=>h.S===S)):[];
  const tS=(S==='S2'||S==='S3')?Object.entries(E.tests||{}).filter(([at])=>rmS.some(([a])=>a===at)):[];
  return `${tete}<p class="small muted">avec <b>${esc((pa.find(p=>p[0]===S)||[])[1]||'')}</b> · ${esc((E.recu[S]||{}).date||'')}${mob?' · mobile <b>'+esc(MOBILES[mob].nom)+'</b> (réserve visée : '+esc(reserveVisee(mob))+')':''}</p>
   <div class="sv-c">${d.forme?tagC('Forme du jour : '+(['','😫 très fatigué','😕 fatigué','😐 normal','🙂 en forme','😀 très en forme'][d.forme]||d.forme),d.forme<=2?'ko':d.forme>=4?'ok':''):''}${ec?tagC('Échauffement '+ec[0]+' / '+ec[1],ec[0]>=ec[1]?'ok':ec[0]>=ec[1]/2?'mi':'ko'):''}${S==='S1'&&d.circuit?tagC(Object.keys(d.circuit).length+' ateliers du circuit faits',''):''}</div>
   ${rmS.length?`<div class="exv-l"><span class="lab">Charges max trouvées</span>${rmS.map(([at,r])=>{const h=histRM(r).filter(x=>x.S===S).pop()||r;return tagC(esc(nomA(at))+' '+fKg(h.cm),'')}).join('')}</div>`:''}
   ${tS.map(([at,t])=>{const r=t.ressentis||{};return (t.series||[]).length?`<div class="exv"><div class="exv-h"><b>Test · ${esc(nomA(at))}</b></div><div class="exv-l"><span class="lab">Séries</span><span class="serie">${t.series.map(s=>`<span class="sr ${s.valides>=10?'ok':''}">${fKg(s.charge)} × ${s.valides}</span>`).join('<span class="fl">→</span>')}</span></div>${r.premiere?`<div class="exv-l"><span class="lab">1re série</span>${chipRes(r.premiere)}</div>`:''}${r.derniere?`<div class="exv-l"><span class="lab">Dernière série</span>${chipRes(r.derniere)}</div>`:''}</div>`:''}).join('')}
   ${ex.map(([at,x])=>exoVisuel(E,S,at,x,mob)).join('')}
   ${bilanVisuel(d.bilan)}${d.analyse?`<p class="cit">📝 Analyse : « ${esc(d.analyse)} »</p>`:''}`}
/* bandeau « À vérifier » : seulement ce qui demande une action */
function aVerifier(E,k){const A=[],ex=S=>exosReal(E.seances[S]||{});
  const M=rmManquants(E),nM=AT_RM().length-M.length;if(M.length&&nM<OBJ_TESTS[0])A.push(['ko',`Charge max manquante (${M.length}) : ${M.map(a=>a.n+' '+a.nom).join(', ')}`,'charges']);
  sautsRM(E).forEach(s=>A.push(['mi',`${nomA(s.at)} : +${Math.round(s.p*100)} % en ${s.a.S||s.a.date||''} (erreur de saisie ou surestimation ?)`,'charges']));
  SIDS.forEach(S=>ex(S).forEach(([at,x])=>{if(x.ressenti&&x.ressenti.sens==='douleur')A.push(['ko',`⛔ Douleur articulaire signalée en ${S} · ${nomA(at)}`,'S:'+S])}));
  {let prev=null;const H=new Set();/* S4 à S6 : la charge est imposée par l'appli, ce n'est pas l'élève qui l'ajuste */S_AFL.filter(S=>+S.slice(1)>=7).forEach(S=>{const mob=mobDe(E,S),L=ex(S).map(([,x])=>cohDe(mob,x)).filter(Boolean);
    const hors=L.length&&L.filter(c=>c.sens).length>=L.length/2;if(hors&&prev){H.add(prev);H.add(S)}prev=hors?S:null});
    if(H.size)A.push(['mi',`Réserve hors du mobile plusieurs séances de suite (${[...H].join(', ')}) : charges mal ajustées ?`,'S:'+[...H][0]])}
  const sb=S_AFL.filter(S=>E.recu[S]&&!E.abs[S]&&ex(S).length&&!(E.seances[S]||{}).bilan);if(sb.length)A.push(['mi',`Bilan non fait : ${sb.join(', ')}`,'S:'+sb[0]]);
  {const R=SIDS.flatMap(S=>ex(S).filter(([,x])=>x.aide==='0').map(()=>S));if(R.length)A.push(['mi',`${R.length} conseil${R.length>1?'s':''} de son coach jugé${R.length>1?'s':''} pas utile${R.length>1?'s':''} (${[...new Set(R)].join(', ')})`,'coach'])}
  {const D=conseilsDe(E).filter(c=>c.x.aide==='0');if(D.length)A.push(['mi',`${D.length} de ses conseils au partenaire jugé${D.length>1?'s':''} pas utile${D.length>1?'s':''} (${[...new Set(D.map(c=>c.S))].join(', ')})`,'coach'])}
  {const a3=indicAFL3(E);if(a3.toutTenu)A.push(['mi',`Coach : « tenu » à chaque fois (${a3.vus}/${a3.vus}), jamais « à revoir » : observe-t-il vraiment ?`,'coach'])}
  if(E.recu.S7&&!E.abs.S7&&!(E.projet&&E.projet.mob))A.push(['mi','S7 reçue mais pas de projet (mobile non choisi)','syn']);
  {const F=SIDS.filter(S=>(E.seances[S]||{}).forme&&E.seances[S].forme<=2);if(F.length)A.push([F.length>=2?'ko':'mi',`Forme du jour basse (fatigué) : ${F.join(', ')}`,'S:'+F[0]])}
  const nAbs=Object.keys(E.abs).length;if(nAbs>=2)A.push(['ko',`${nAbs} absences (${Object.keys(E.abs).join(', ')})`,'syn']);
  Object.entries(E.conflit||{}).forEach(([S,c])=>A.push(['mi',`${S} reçue depuis deux binômes différents : la plus récente est gardée`,'S:'+S]));
  return A.sort((a,b)=>(a[0]==='ko'?0:1)-(b[0]==='ko'?0:1))}
/* grille exercices × séances : charge réalisée, couleur = conformité au mobile */
function grilleExos(E){const cols=SIDS.filter(S=>S!=='S1'&&(E.recu[S]||E.abs[S]));
  const ats=[...new Set([...Object.keys(E.rm||{}),...cols.flatMap(S=>exosReal(E.seances[S]||{}).map(([at])=>at))])].map(at=>ATELIERS.find(a=>a.id===at)||{id:at,n:99}).sort((a,b)=>(a.n||99)-(b.n||99));
  if(!cols.length||!ats.length)return '<p class="muted small">Pas encore de données.</p>';
  const cell=(at,S)=>{if(E.abs[S])return '<td class="g-ab">abs.</td>';const x=(E.seances[S]&&E.seances[S].exos||{})[at];
    if(x&&x.real){const c=cohDe(mobDe(E,S),x),n=x.rir?'rés. '+libRirP(x.rir).replace(' ou ','-').replace(' et +','+'):x.ressenti&&x.ressenti.note?x.ressenti.note+'/10':'';return `<td style="background:${c?coulCoh(c):'#fff'}"><b>${fKg(x.real.charge).replace(' kg','')}</b><small>${x.real.l?x.real.l.join('-'):x.real.series+'×'+x.real.reps}${n?' · '+n:''}</small></td>`}
    const r=(E.rm||{})[at],h=r?histRM(r).filter(y=>y.S===S).pop():null;if(h)return `<td class="g-rm"><b>${fKg(h.cm).replace(' kg','')}</b><small>max</small></td>`;return '<td></td>'};
  return `<div class="tbw"><table class="grille"><tr><th>Exercice</th>${cols.map(S=>`<th>${S}</th>`).join('')}<th>Max</th></tr>
   ${ats.map(a=>`<tr><th class="l">${a.n&&a.n<99?a.n+' · ':''}${esc(a.nom||nomA(a.id))}</th>${cols.map(S=>cell(a.id,S)).join('')}<td class="g-max">${E.rm&&E.rm[a.id]?fKg(E.rm[a.id].cm):'<span class="kot">—</span>'}</td></tr>`).join('')}</table></div>
   <p class="small muted">Chiffre en gras : charge en kg · en dessous : séries × répétitions · réserve. Fond : vert conforme, jaune trop facile, orange trop dur, bleu autre sensation, rouge douleur. « max » : charge max trouvée au test. Colonne Max : charge de référence actuelle (— = pas encore mesurée).</p>`}
function legendeEchelle(){return `<div class="leg">${ECHELLE.map(([n,t,,c])=>`<span style="background:${c}" title="${esc(t)}">${n}</span>`).join('')}<small>1 aucun effort → 10 supra-maximal</small></div>`}
/* 17/12/2026 (4) : repères « moyenne de la classe » pour situer un élève sans ouvrir les autres fiches */
function moyClasse(c){const L=elevesClasse(c).map(k=>DB.eleves[k]).filter(Boolean);if(L.length<2)return null;const m=a=>{a=a.filter(v=>v!=null&&!isNaN(v));return a.length?a.reduce((x,y)=>x+y,0)/a.length:null};
  const NR=AT_RM().length;return {pr:m(L.map(E=>(progRM(E)||{}).moy)),rm:m(L.map(E=>NR-rmManquants(E).length)),a2:m(L.map(E=>indicAFL2(E).deg)),a3:m(L.map(E=>indicAFL3(E).deg)),
   rec:m(L.map(E=>SIDS.filter(S=>E.recu[S]&&!E.abs[S]).length)),abs:m(L.map(E=>Object.keys(E.abs).length))}}
const fM1=v=>v==null?'—':String(Math.round(v*10)/10).replace('.',',');
function vFiche(){
  const k=DB.eleve,E=DB.eleves[k];if(!E){DB.vue='eleves';return vEleves()}
  const a2=indicAFL2(E),a3=indicAFL3(E),pa=SIDS.filter(S=>E.recu[S]).map(S=>[S,((E.recu[S]||{}).bin||[]).filter(n=>norm(n)!==norm(E.nom)).map(pre).join(', ')||'seul']);
  const rm=Object.entries(E.rm).sort((a,b)=>nomA(a[0]).localeCompare(nomA(b[0]))),pr=progRM(E);
  const pj=E.projet||{},rep=repDe(k),N=DB.notes[k]||{},tot=totalDe(k);
  const K=elevesClasse(E.classe),i=K.indexOf(k),prec=i>0?K[i-1]:null,suiv=i>=0&&i<K.length-1?K[i+1]:null;
  const nRecu=SIDS.filter(S=>E.recu[S]&&!E.abs[S]).length,nAbs=Object.keys(E.abs).length,NR=AT_RM().length,nM=rmManquants(E).length;
  const T=['syn','seances','charges','coach','note'].includes(DB.ficheT)?DB.ficheT:'syn';
  const derS=[...SIDS].reverse().find(S=>E.recu[S]||E.abs[S])||'S1',SS=SIDS.includes(DB.ficheS)&&(E.recu[DB.ficheS]||E.abs[DB.ficheS])?DB.ficheS:derS;
  const A=aVerifier(E,k);
  const MC=moyClasse(E.classe)||{},cl=v=>v==null?'':`<small class="cls">classe ${v}</small>`;
  const bloc=(titre,items)=>`<div class="fbloc"><h3>${titre}</h3><div class="fitems">${items.filter(Boolean).join('')}</div></div>`;
  const it=(lab,val,h,c)=>`<div class="fit ${h||''}"><span>${lab}</span><b>${val}${c||''}</b></div>`;
  const mots={};SIDS.forEach(S=>exosReal(E.seances[S]||{}).forEach(([,x])=>{const m=x.ressenti&&x.ressenti.mot;if(m)mots[m]=(mots[m]||0)+1}));
  Object.values(E.tests||{}).forEach(t=>Object.values((t&&t.ressentis)||{}).forEach(r=>{if(r&&r.mot)mots[r.mot]=(mots[r.mot]||0)+1}));
  const Mo=Object.entries(mots).sort((a,b)=>b[1]-a[1]);
  const puce=S=>{const c=E.abs[S]?'ab':E.recu[S]?'ok':'non';return `<button type="button" class="sp-b ${c} ${S===SS?'ici':''}" data-fs2="${S}"${c==='non'?' title="pas reçue"':''}>${S}</button>`};
  const tab=(id,t,b)=>`<button type="button" class="${T===id?'ici':''}" data-ft="${id}">${t}${b?` <span class="badge">${b}</span>`:''}</button>`;
  const coachRecu=SIDS.flatMap(S=>exosReal(E.seances[S]||{}).filter(([,x])=>x.avis).map(([at,x])=>({S,at,x})));
  return `<div class="rangee noprint fnav"><button type="button" class="bt" data-vue="eleves">← Élèves</button>${prec?`<button type="button" class="bt" data-fiche="${esc(prec)}">‹ ${esc(pre(nomDeK(prec)))}</button>`:''}${suiv?`<button type="button" class="bt" data-fiche="${esc(suiv)}">${esc(pre(nomDeK(suiv)))} ›</button>`:''}<button type="button" class="bt" onclick="print()">🖨 Imprimer (A4)</button></div>
   <div class="fiche-o t-${T}">
   <section class="carte fiche"><div class="fhead"><h2>${esc(E.nom)}</h2><span>${esc(E.classe)}${pj.mob?' · mobile '+esc(MOBILES[pj.mob].nom):''}${pa.length?' · binôme '+esc(pa[pa.length-1][1]):''} · ${nRecu}/${SIDS.length} séances${tot.tot!=null?' · '+String(tot.tot).replace('.',',')+'/20':''}</span></div>
    <div class="ftabs noprint">${tab('syn','📋 Synthèse',A.length||'')}${tab('seances','📅 Séances')}${tab('charges','🏋️ Charges',NR-nM<OBJ_TESTS[0]?nM:'')}${tab('coach','🤝 Coaching')}${tab('note','📝 Note')}</div></section>

   <div class="fpane p-syn">
    <section class="carte averif ${A.length?'':'rien'}"><h3>${A.length?'⚠️ À vérifier ('+A.length+')':'✓ Rien à signaler'}</h3>
     ${A.map(([c,t,go])=>`<button type="button" class="av ${c}" data-go="${esc(go)}"><span>${esc(t)}</span><b class="noprint">›</b></button>`).join('')}</section>
    <section class="carte"><div class="fblocs">
     ${bloc('🏋️ Produire · AFL1',[it('Charges max mesurées',(NR-nM)+' / '+NR,heatR((NR-nM)/NR),cl(MC.rm!=null?fM1(MC.rm):null)),it('Progression moyenne',pr?(pr.moy>=0?'+':'')+pr.moy+' %':'–',pr?pr.moy>=10?'h3':pr.moy>=5?'h2':pr.moy>0?'h1':'h0':'',cl(MC.pr!=null?(MC.pr>=0?'+':'')+fM1(MC.pr)+' %':null)),it('Épreuve S9',N.prod!=null&&N.prod!==''?`${fN(N.prod)}/${DB.cfg.prod} · ${fN(N.anal)}/${DB.cfg.anal}`:'–')])}
     ${bloc('📒 S’entraîner · AFL2',[it('Degré proposé',a2.deg?a2.deg+' / 4':'–',heatDeg(a2.deg),cl(MC.a2!=null?fM1(MC.a2):null)),it('Séances analysées',a2.sEx?fRat(a2.sAn,a2.sEx):'–',a2.sEx?heatR(a2.sAn/a2.sEx):''),a2.regN?it('Régulations appliquées',fRat(a2.reg,a2.regN),heatR(a2.reg/a2.regN)):'',a2.bilN?it('Bilans complets',fRat(a2.bil,a2.bilN),heatR(a2.bil/a2.bilN)):''])}
     ${bloc('🤝 Coacher · AFL3',[it('Degré proposé',a3.deg?a3.deg+' / 4':'–',heatDeg(a3.deg),cl(MC.a3!=null?fM1(MC.a3):null)),it('Observations du partenaire',fRat(a3.fi,a3.poss),a3.poss?heatR(a3.fi/a3.poss):''),it('Conseils écrits',a3.con||'0'),a3.effN?it('« À revoir » corrigé ensuite',fRat(a3.eff,a3.effN),heatR(a3.eff/a3.effN)):a3.utN?it('Conseils jugés utiles',fRat(a3.ut,a3.utN),heatR(a3.ut/a3.utN)):''])}
     ${bloc('🎒 Présence · note',[it('Séances reçues',nRecu+' / '+SIDS.length,heatR(nRecu/Math.max(1,SIDS.indexOf(derS)+1)),cl(MC.rec!=null?fM1(MC.rec):null)),it('Absences',nAbs||'0',nAbs>=2?'h0':nAbs?'h1':'h3',cl(MC.abs!=null?fM1(MC.abs):null)),it('Note',tot.tot==null?'–':String(tot.tot).replace('.',',')+' / 20')])}
    </div></section>
    <section class="carte"><h3>Ses séances en un coup d'œil</h3><div class="tbw"><table class="tb fseances"><tr><th>Séance</th><th></th><th>Reçue</th><th><span class="exl">Exercices</span><span class="exc">Exos</span></th><th><span class="exl">Conformes au mobile</span><span class="exc">Conf.</span></th><th>Coach</th><th>Bilan</th></tr>${SIDS.map(S=>ligneSeanceFiche(E,S).replace('data-fs=','data-fs2=')).join('')}</table></div>
     <p class="small muted noprint">Touchez une ligne pour ouvrir la séance. Vert : réussi · orange : à moitié · rouge : manqué ou absent.</p></section>
    <section class="carte"><h3>Projet et analyse</h3>${pj.mob?`<p><b>${esc(MOBILES[pj.mob].nom)}</b> (${esc(MOBILES[pj.mob].theme)})${E.choix&&E.choix.pourquoi?` · pourquoi : « ${esc(E.choix.pourquoi)} »`:''}</p>`:'<p class="muted small">Pas encore de projet (S7).</p>'}
     <p class="small"><b>AFL2</b> ${degTxt(a2.deg)} ${esc(a2.faits)}</p><p class="small"><b>AFL3</b> ${degTxt(a3.deg)} ${esc(a3.faits)}</p>
     ${E.echelle&&Object.values(E.echelle).some(Boolean)?`<h4>Son échelle de ressentis (ses mots)</h4><div class="ech-e">${ECHELLE.map(([n,t,,c])=>`<div><span style="background:${c}">${n}</span><i>${E.echelle[n]?'« '+esc(E.echelle[n])+' »':'—'}</i><small>${esc(t)}</small></div>`).join('')}</div>`:''}
     ${Mo.length?`<h4>Mots de ressenti employés</h4><div class="mots">${Mo.map(([m,n])=>`<span style="font-size:${Math.min(26,15+n*3)}px">${esc(m)}${n>1?` <small>×${n}</small>`:''}</span>`).join('')}</div>`:''}</section>
   </div>

   <div class="fpane p-seances">
    <section class="carte"><div class="sp-l">${SIDS.map(puce).join('')}</div>
     ${SIDS.map(S=>`<div class="sv1 ${S===SS?'ici':''}" data-sv="${S}">${seanceCorps(E,S,pa)}
       <div class="rangee sv-nav">${SIDS.indexOf(S)>0?`<button type="button" class="bt" data-fs2="${SIDS[SIDS.indexOf(S)-1]}">‹ ${SIDS[SIDS.indexOf(S)-1]}</button>`:'<span></span>'}${SIDS.indexOf(S)<SIDS.length-1?`<button type="button" class="bt" data-fs2="${SIDS[SIDS.indexOf(S)+1]}">${SIDS[SIDS.indexOf(S)+1]} ›</button>`:''}</div></div>`).join('')}
     <p class="small muted">✓ conforme au mobile · ↑ trop facile · ↓ trop dur · ⛔ douleur. Pastilles : vert reçue · rouge absent(e) · gris pas reçue.</p></section>
   </div>

   <div class="fpane p-charges">
    <section class="carte"><h3>Charges max</h3>${manquantsRM(E)}${barresRM(E)}
     ${rm.length?`<p class="noprint"><button type="button" class="bt act" data-act="qrrm">📲 QR de ses charges max</button> <span class="small muted">si l'élève a changé de téléphone ou de groupe</span></p>`:''}</section>
    <section class="carte grille-c"><h3>Exercices × séances</h3>${grilleExos(E)}</section>
    ${testsVisuel(E)}
    ${rm.length?`<section class="carte"><details><summary><b>Historique détaillé</b> (séance · charge · origine)</summary><div class="tbw"><table class="tb small"><tr><th>Exercice</th><th>Évolution</th><th></th></tr>${rm.map(([at,r])=>{const h=histRM(r);return `<tr><td>${esc(nomA(at))}${r.dix?`<br><span class="muted">10 RM ${r.min?'≥ ':''}${fKg(r.dix)}</span>`:''}</td><td>${h.map(x=>`${esc(x.S||x.date||'')} ${fKg(x.cm)} <span class="muted">(${esc(MODE_TXT[x.mode]||x.mode||'')})</span>`).join(' → ')}${h.length>1?` · <b>${h[h.length-1].cm>=h[0].cm?'+':''}${Math.round(100*(h[h.length-1].cm/h[0].cm-1))} %</b>`:''}</td><td>${svgRM(h)}</td></tr>`}).join('')}</table></div></details></section>`:''}
    <section class="carte"><h3>Projet d'entraînement</h3>${pj.mob?`<div class="tbw"><table class="tb small"><tr><th>Exercice</th><th>Séries × rép.</th><th>%</th><th>Charge prévue</th></tr>${(pj.exos||[]).map(x=>{const r=E.rm[x.at],a=ATELIERS.find(z=>z.id===x.at),ch=r&&x.pct&&a?chargeReelle(supE(E,a.id),r.cm*x.pct/100):null;return `<tr><td>${esc(nomA(x.at))}</td><td>${x.series} × ${x.reps}</td><td>${x.pct||'—'}</td><td>${ch?fKg(ch.charge):'—'}</td></tr>`}).join('')}</table></div>
     ${(E.ajust||[]).length?`<p class="small"><b>Ajustements</b> : ${E.ajust.map(a=>`${a.S} ${esc(nomA(a.at))} : ${esc(a.txt||'')}${a.pourquoi?' (« '+esc(a.pourquoi)+' »)':''}`).join(' · ')}</p>`:''}`:'<p class="muted small">Pas encore de projet (S7).</p>'}</section>
   </div>

   <div class="fpane p-coach">
    <section class="carte"><h3>🤝 Ce que son coach lui a dit <span class="small muted">(${coachRecu.length})</span></h3>
     ${coachRecu.length?coachRecu.map(({S,at,x})=>`<div class="exv"><div class="exv-h"><b>${S} · ${esc(nomA(at))}</b></div>${coachVisuel(x.avis,x)}</div>`).join(''):'<p class="muted small">Aucun retour de coach reçu.</p>'}</section>
    <section class="carte"><h3>🗣 Son coaching : ce qu'il/elle a observé chez son partenaire <span class="small muted">(${conseilsDe(E).length})</span></h3>
     <p class="small">${degTxt(a3.deg)} ${esc(a3.faits)}</p>
     ${conseilsDe(E).length?conseilsDe(E).map(x=>`<div class="exv"><div class="exv-h"><b>${x.S} · ${esc(nomA(x.at))}</b><span class="small">pour ${esc(pre(x.P.nom))}</span></div>${coachVisuel(Object.assign({},x.av,{par:E.nom}),x.x)}</div>`).join(''):'<p class="muted small">Aucune observation.</p>'}</section>
   </div>

   <div class="fpane p-note">
    <section class="carte"><h3>Saisir la note</h3>${(()=>{const m=maxRep(rep),p2=m?ptsDeg(a2.deg,m[0]):null,p3=m?ptsDeg(a3.deg,m[1]):null;
      const inp=(f,lab,max,ph)=>`<label class="nt"><span>${lab}</span><input type="number" inputmode="decimal" step="0.5" min="0" max="${max||20}" class="petitnb" data-note="${esc(k)}" data-f="${f}" value="${N[f]??''}" placeholder="${ph??''}"><small>/ ${max??'?'}${ph!=null&&ph!==''?' · proposé '+String(ph).replace('.',','):''}</small></label>`;
      return `<div class="nts">${inp('prod','AFL1 Produire',DB.cfg.prod)}${inp('anal','AFL1 Analyser',DB.cfg.anal)}${inp('a2','AFL2 S’entraîner',m&&m[0],p2)}${inp('a3','AFL3 Coacher',m&&m[1],p3)}</div>
       ${m?`<p class="noprint"><button type="button" class="bt" data-reprendre1="${esc(k)}">↧ Mettre les points proposés (AFL2 ${p2??'—'} · AFL3 ${p3??'—'})</button></p>`:'<p class="alerte small">Répartition AFL2/AFL3 pas encore choisie : les points proposés ne peuvent pas être calculés.</p>'}`})()}</section>
    <section class="carte"><h3>Évaluation</h3><p>${noteTxt(k)}</p><p class="small">Répartition AFL2/AFL3 : <b>${esc(rep||'pas encore choisie')}</b>${N.rep?' (figée le jour de l\'épreuve)':''}</p>${N.appr?`<p><b>Appréciation</b> : ${esc(N.appr)}</p>`:''}
     <div class="rangee noprint"><button type="button" class="bt" data-epreuve="${esc(k)}">🏁 Fiche d'épreuve S9</button><button type="button" class="bt" data-bilan8="${esc(k)}">📝 Bilan S8 et appréciation</button><button type="button" class="bt" data-vue="note">Onglet Note de la classe</button></div></section>
   </div>
   </div>`;
}
/* onglets et séances de la fiche : bascule sans recharger la page */
document.addEventListener('click',ev=>{
  const o=document.querySelector('.fiche-o');if(!o)return;
  const t=ev.target.closest('[data-ft]'),s=ev.target.closest('[data-fs2]'),g=ev.target.closest('[data-go]');
  const ong=id=>{DB.ficheT=id;o.className='fiche-o t-'+id;o.querySelectorAll('[data-ft]').forEach(b=>b.classList.toggle('ici',b.dataset.ft===id))};
  const sea=S=>{DB.ficheS=S;ong('seances');o.querySelectorAll('.sv1').forEach(d=>d.classList.toggle('ici',d.dataset.sv===S));o.querySelectorAll('.sp-b').forEach(b=>b.classList.toggle('ici',b.dataset.fs2===S));o.querySelector('.ftabs').scrollIntoView({behavior:'smooth',block:'start'})};
  if(t){ong(t.dataset.ft);return}
  if(s){sea(s.dataset.fs2);return}
  if(g){const v=g.dataset.go;if(v.startsWith('S:'))sea(v.slice(2));else{ong(v);o.querySelector('.ftabs').scrollIntoView({behavior:'smooth',block:'start'})}}
});
/* toucher une ligne du tableau « Séance par séance » : ouvre le détail de la séance */
document.addEventListener('click',ev=>{const tr=ev.target.closest('tr[data-fs]');if(!tr)return;const S=tr.dataset.fs,d=document.getElementById('det-'+S);DB.ficheS=S;
  if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})}});
/* ---------- Note : AFL1 /12 (épreuve S9), AFL2 + AFL3 /8 (au fil du cycle) ---------- */
const num=v=>v===''||v==null||isNaN(+v)?null:+v;
function totalDe(k){const N=DB.notes[k]||{},m=maxRep(repDe(k)),v=[num(N.prod),num(N.anal),num(N.a2),num(N.a3)];
  if(v.some(x=>x==null))return {tot:null,err:''};
  let err='',bloq=false;if(v[0]>DB.cfg.prod||v[1]>DB.cfg.anal){err='AFL1 au-dessus du maximum';bloq=true}else if(m&&(v[2]>m[0]||v[3]>m[1])){err='AFL2/AFL3 au-dessus de la répartition '+repDe(k);bloq=true}else if(!m)err='répartition inconnue';
  return {tot:bloq?null:Math.round((v[0]+v[1]+v[2]+v[3])*2)/2,err}}
const fN=v=>v==null||v===''?'—':String(v).replace('.',',');
function noteTxt(k){const N=DB.notes[k]||{},t=totalDe(k);return `AFL1 Produire ${fN(N.prod)}/${DB.cfg.prod} · Analyser ${fN(N.anal)}/${DB.cfg.anal} · AFL2 ${fN(N.a2)} · AFL3 ${fN(N.a3)} (${esc(repDe(k)||'répartition ?')}) · <b>Total ${t.tot==null?'—':String(t.tot).replace('.',',')+' / 20'}</b>${t.err?' <span class="alerte">'+esc(t.err)+'</span>':''}`}
function vNote(){
  const c=classeCourante();if(!c)return '<h2>Note</h2><p class="muted">Aucune classe.</p>';const K=elevesClasse(c),ok12=DB.cfg.prod+DB.cfg.anal===12;
  return `<h2>Note · CCF</h2>${choixClasse()}
   <section class="carte"><h3>Réglages de l'AFL1 (épreuve S9, 12 points)</h3><div class="rangee"><label>Produire <input type="number" id="cfgProd" min="0" max="12" step="1" value="${DB.cfg.prod}" class="petitnb"></label><label>Analyser <input type="number" id="cfgAnal" min="0" max="12" step="1" value="${DB.cfg.anal}" class="petitnb"></label>${ok12?'<span class="ok small">= 12 ✓</span>':'<span class="alerte small">La somme doit faire 12.</span>'}</div>
    <p class="small muted">AFL2 + AFL3 = 8 points répartis selon le choix de l'élève (6/2, 4/4 ou 2/6, annoncé avant l'épreuve). Les propositions viennent des saisies de S4 à S8 ; c'est vous qui décidez.</p>
    <div class="rangee"><button type="button" class="bt" data-act="reprendre">↧ Reprendre les propositions AFL2/AFL3 (cases vides seulement)</button><button type="button" class="bt act" data-tirage="${esc(c)}">🎲 Tirage au sort S9</button></div></section>
   <div class="tbw"><table class="tb note"><tr><th>Élève</th><th>Rép.</th><th>Produire /${DB.cfg.prod}</th><th>Analyser /${DB.cfg.anal}</th><th>AFL2</th><th>AFL3</th><th>Total /20</th><th></th></tr>
   ${K.map(k=>{const E=DB.eleves[k],N=DB.notes[k]||{},m=maxRep(repDe(k)),a2=E?indicAFL2(E):{},a3=E?indicAFL3(E):{},p2=m?ptsDeg(a2.deg,m[0]):null,p3=m?ptsDeg(a3.deg,m[1]):null,t=totalDe(k);
     const inp=(f,v,max,ph)=>`<input type="number" inputmode="decimal" step="0.5" min="0" max="${max||20}" class="petitnb" data-note="${esc(k)}" data-f="${f}" value="${v??''}" placeholder="${ph??''}">`;
     return `<tr><td><button type="button" class="lien" data-fiche="${esc(k)}">${esc(nomDeK(k))}</button></td><td class="small">${esc(repDe(k)||'?')}</td>
      <td>${inp('prod',N.prod,DB.cfg.prod)}</td><td>${inp('anal',N.anal,DB.cfg.anal)}</td>
      <td>${inp('a2',N.a2,m&&m[0],p2)}<br><span class="small muted" title="${esc(a2.faits||'')}">prop. ${p2??'—'}${m?' /'+m[0]:''}</span></td><td>${inp('a3',N.a3,m&&m[1],p3)}<br><span class="small muted" title="${esc(a3.faits||'')}">prop. ${p3??'—'}${m?' /'+m[1]:''}</span></td>
      <td><b>${t.tot==null?'—':String(t.tot).replace('.',',')}</b>${t.err?`<br><span class="alerte small">${esc(t.err)}</span>`:''}</td>
      <td><button type="button" class="bt mini" data-epreuve="${esc(k)}">🏁 Épreuve</button> <button type="button" class="bt mini" data-bilan8="${esc(k)}">📝 S8</button></td></tr>`}).join('')}</table></div>
   <p class="small muted">Propositions : degré 1 → ¼ des points, 2 → ½, 3 → ¾, 4 → tous. Survolez « prop. » pour voir les faits qui la justifient (ils sont aussi dans la fiche de l'élève et dans l'export).</p>`;
}
/* fiche d'épreuve S9 : sur un seul écran, ce qu'il faut pour noter l'AFL1 en direct */
function ficheEpreuve(k){
  const E=DB.eleves[k],N=DB.notes[k]=DB.notes[k]||{};if(!E)return toast('Aucune donnée reçue pour cet élève.');
  if(!N.rep&&E.afl&&E.afl.rep){N.rep=E.afl.rep;N.repDate=new Date().toISOString().slice(0,10);sauver()}   // répartition figée au début de l'épreuve
  const t=(DB.tirages[E.classe]||{})[E.nom],tir=(t&&t.l)||E.tirage||[],pj=E.projet||{},d9=E.seances.S9||{};
  const crit=EVAL.afl1;const bloc=(f,i,max)=>{const deg=N[f+'D'];return `<div class="blocafl"><h4>${esc(crit[i][0])} · /${max}</h4><ul class="small">${crit[i][2].map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
    <div class="degs">${[1,2,3,4].map(d=>`<button type="button" class="${deg===d?'ici':''}" data-deg="${esc(k)}" data-f="${f}" data-d="${d}">${d}</button>`).join('')}</div>
    <label class="small">Points <input type="number" step="0.5" min="0" max="${max}" class="petitnb" data-note="${esc(k)}" data-f="${f}" value="${N[f]??''}"></label></div>`};
  fen(`<h3>🏁 Épreuve S9 · ${esc(E.nom)}</h3><p class="small">Mobile <b>${pj.mob?esc(MOBILES[pj.mob].nom):'—'}</b> · répartition AFL2/AFL3 <b>${esc(N.rep||'non choisie')}</b>${N.rep?' (figée)':''}</p>
   <div class="tbw"><table class="tb small"><tr><th>Exercice tiré</th><th>Projet</th><th>Charge prévue</th><th>Réalisé S9</th></tr>${tir.length?tir.map(at=>{const x=(pj.exos||[]).find(z=>z.at===at)||{},r=E.rm[at],a=ATELIERS.find(z=>z.id===at),ch=r&&x.pct&&a?chargeReelle(supE(E,a.id),r.cm*x.pct/100):null,y=(d9.exos||{})[at];
     return `<tr><td><b>${esc(nomA(at))}</b></td><td>${x.series?x.series+' × '+x.reps+' à '+x.pct+' %':'—'}</td><td>${ch?fKg(ch.charge):'—'}</td><td>${y&&y.real?esc(reelTxt(y.real))+(y.rir?' · réserve '+esc(libRirP(y.rir)):y.ressenti&&y.ressenti.note?' · '+y.ressenti.note+'/10':''):'—'}</td></tr>`}).join(''):'<tr><td colspan="4" class="muted">Pas de tirage : bouton « Tirage au sort S9 » dans l\'onglet Note.</td></tr>'}</table></div>
   <div class="afl1">${bloc('prod',0,DB.cfg.prod)}${bloc('anal',1,DB.cfg.anal)}</div>
   <p class="small" id="totEp">${noteTxt(k)}</p><button type="button" class="bt act" data-fermer data-rendre>✓ Fermer</button>`,true);
}
function brouillonAppr(k){const E=DB.eleves[k];if(!E)return '';const a2=indicAFL2(E),a3=indicAFL3(E),pr=progRM(E),pj=E.projet||{};
  const f=[],dif=[];
  if(pj.mob)f.push(`projet ${MOBILES[pj.mob].nom.toLowerCase()} construit`);if(pr&&pr.moy>0)f.push(`charges max en progrès (+${pr.moy} % en moyenne)`);
  if(a2.regN&&a2.reg/a2.regN>=.7)f.push('applique les régulations annoncées');else if(a2.regN)dif.push('appliquer d\'une séance à l\'autre ce qu\'il/elle annonce');
  if(a2.jusN&&a2.jus/a2.jusN>=.7)f.push('analyse juste de ses ressentis');else if(a2.jusN)dif.push('relier ses ressentis aux attendus du mobile');
  {let ok=0,n=0;S_AFL.filter(S=>+S.slice(1)>=7).forEach(S=>{const mob=mobDe(E,S);exosReal(E.seances[S]||{}).forEach(([,x])=>{const c=cohDe(mob,x);if(c){n++;if(c.ok)ok++}})});
   if(n>=4){if(ok/n>=.7)f.push('charges bien ajustées au mobile (réserve et sensation attendues)');else dif.push('ajuster les charges pour garder la réserve du mobile')}}
  {const nr=SIDS.filter(S=>E.recu[S]&&!E.abs[S]).length;if(nr>=7)f.push('carnet tenu avec régularité')}
  if(a3.con>=3)f.push(`coach investi (${a3.con} conseils${a3.ut?', dont '+a3.ut+' jugés utiles':''})`);if(a3.utN>=3&&a3.ut/a3.utN<.4)dif.push('donner des conseils plus précis à son partenaire');else if(a3.con*3<Math.max(1,a3.vus))dif.push('conseiller davantage son partenaire');   /* v3.14 : plus dit à un élève qui conseille déjà */
  const ab=Object.keys(E.abs).length;
  return `${f.length?'Points forts : '+f.join(', ')+'. ':''}${dif.length?'À travailler : '+dif.join(', ')+'. ':''}${ab?ab+' absence(s). ':''}`.trim()}
function bilanS8(k){const E=DB.eleves[k],N=DB.notes[k]=DB.notes[k]||{};const a2=E?indicAFL2(E):{},a3=E?indicAFL3(E):{};
  fen(`<h3>📝 Bilan S8 · ${esc(nomDeK(k))}</h3><p class="small"><b>AFL2</b> ${degTxt(a2.deg)} ${esc(a2.faits||'')}<br><b>AFL3</b> ${degTxt(a3.deg)} ${esc(a3.faits||'')}</p>
   <label class="ch" for="appr">Appréciation (modifiable, exportée)</label><textarea id="appr" rows="5" data-appr="${esc(k)}">${esc(N.appr||'')}</textarea>
   <div class="rangee"><button type="button" class="bt" data-brouillon="${esc(k)}">✎ Proposer un brouillon</button><button type="button" class="bt act" data-fermer>✓ Fermer</button></div>
   <p class="small muted">Le bilan de S8 ne donne pas de note : la note se fait en S9 (CCF).</p>`,true)}
function vPilotage(){const c=classeCourante();if(!c)return '<h2>Pilotage</h2>';const A=alertes(c);
  return `<h2>Pilotage · ${esc(c)}</h2>${choixClasse()}${(()=>{const L=elevesClasse(c).filter(k=>DB.eleves[k]).map(k=>[k,aVerifier(DB.eleves[k],k)]).filter(([,v])=>v.length).sort((x,y)=>y[1].filter(a=>a[0]==='ko').length-x[1].filter(a=>a[0]==='ko').length||y[1].length-x[1].length);
     return `<section class="carte"><h3>À vérifier, élève par élève <span class="small muted">(${L.length} élève${L.length>1?'s':''})</span></h3>${L.length?L.map(([k,v])=>`<div class="pv"><button type="button" class="nomb2" data-fiche="${esc(k)}" data-ft-go="syn">${esc(nomDeK(k))} <b>${v.length}</b> ›</button><div>${v.map(([c2,t])=>`<span class="tg ${c2}">${esc(t)}</span>`).join('')}</div></div>`).join(''):'<p class="ok">✓ Rien à signaler pour toute la classe.</p>'}</section>`})()}<p class="small muted">À régler avant la S9 : QR manquants, répartition non choisie, charges de référence manquantes, sauts de charge suspects, absences.</p>
   ${A.length?`<div class="tbw"><table class="tb"><tr><th>Élève</th><th>À vérifier</th></tr>${A.sort((a,b)=>b.g-a.g||triNom(a.nom,b.nom)).map(a=>`<tr><td>${DB.eleves[a.k]?`<button type="button" class="lien" data-fiche="${esc(a.k)}">${esc(a.nom)}</button>`:esc(a.nom)}</td><td class="${a.g===2?'':'muted'}">${a.g===2?'⚠️ ':''}${esc(a.t)}</td></tr>`).join('')}</table></div>`:'<p class="ok">Rien à signaler.</p>'}`}
/* ---------- Exports ---------- */
function csv(L){L=window.EPSCours&&EPSCours.colPronote?EPSCours.colPronote(L):L;return '﻿'+L.map(l=>l.map(v=>{v=v==null?'':String(v);if(typeof v==='string'&&/^\d+\.\d+$/.test(v))v=v.replace('.',',');return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(';')).join('\r\n')}
function exporter(type){const c=classeCourante();if(!c)return toast('Choisissez une classe.');const K=elevesClasse(c),j=EPSCode.jour(),f=c.replace(/[^\w-]+/g,'');
  if(type==='notes'){const L=[['Classe','Élève','Répartition AFL2/AFL3','AFL1 Produire','AFL1 Analyser','AFL1 /12','AFL2','AFL3','Total /20','Contrôle','Justification AFL2','Justification AFL3','Appréciation']];
    K.forEach(k=>{const N=DB.notes[k]||{},E=DB.eleves[k],t=totalDe(k);L.push([c,nomDeK(k),repDe(k),N.prod,N.anal,num(N.prod)!=null&&num(N.anal)!=null?+N.prod+ +N.anal:'',N.a2,N.a3,t.tot,t.err,E?indicAFL2(E).faits:'',E?indicAFL3(E).faits:'',N.appr||''])});
    return telecharger('muscu_notes_'+f+'_'+j+'.csv',csv(L),'text/csv')}
  if(type==='saisies'){const L=[['Classe','Élève','Séance','Date','Binôme','Absent','Exercice','Séries','Répétitions','Charge','Ressenti /10 (avant v4)','Sensation','Réserve','Conformité','La prochaine fois','Pourquoi','Coach','Conseil reçu','Bilan']];
    K.forEach(k=>{const E=DB.eleves[k];if(!E)return;SIDS.forEach(S=>{if(!E.recu[S]&&!E.abs[S])return;const d=E.seances[S]||{},b=d.bilan,bin=((E.recu[S]||{}).bin||[]).filter(n=>norm(n)!==norm(E.nom)).join(', '),bt=b?['obj','cons','vecu','reg','sur','role'].map(q=>bilanLibP(q,b[q])).filter(Boolean).join(' · '):'';
      const ex=exosReal(d);if(!ex.length)L.push([c,E.nom,S,(E.recu[S]||{}).date,bin,E.abs[S]?'oui':'','','','','','','','','','','','','',bt]);
      ex.forEach(([at,x])=>{const nx=x.next||{},av=x.avis||{};L.push([c,E.nom,S,(E.recu[S]||{}).date,bin,'',nomA(at),x.real.series,x.real.reps,x.real.charge,x.ressenti&&x.ressenti.note,libSens((x.ressenti||{}).sens),libRirP(x.rir),(c2=>!c2?'':c2.stop?'douleur':c2.ok?'conforme':c2.sens>0?'trop facile':c2.sens<0?'trop dur':'autre sensation')(cohDe(mobDe(E,S),x)),(NEXT_Q.find(q=>q[0]===nx.c)||[])[1],nx.pq,av.par,av.conseil,bt])})})});
    return telecharger('muscu_saisies_'+f+'_'+j+'.csv',csv(L),'text/csv')}
  if(type==='json'){const o={app:'musculation-prof',v:7,classe:c,exporte:new Date().toISOString(),cfg:DB.cfg,eleves:Object.fromEntries(K.filter(k=>DB.eleves[k]).map(k=>[k,DB.eleves[k]])),notes:Object.fromEntries(K.filter(k=>DB.notes[k]).map(k=>[k,DB.notes[k]]))};
    return telecharger('muscu_classe_'+f+'_'+j+'.json',JSON.stringify(o,null,1))}
}
function vExport(){const c=classeCourante();return `<h2>Exporter · ${esc(c||'—')}</h2>${cahierLien()}${choixClasse()}<section class="carte"><div class="rangee"><button type="button" class="bt act" data-exp="notes">📊 Notes et appréciations (CSV, Pronote)</button><button type="button" class="bt" data-exp="saisies">📋 Saisies des élèves par séance (CSV)</button><button type="button" class="bt" data-exp="json">🗂 Classe complète (JSON)</button></div>
  <p class="small muted">Fiche individuelle : ouvrez la fiche de l'élève puis « 🖨 Imprimer la fiche » (ou enregistrer en PDF). Le CSV s'ouvre dans Excel ou LibreOffice ; colonnes séparées par des points-virgules.</p></section>`}
/* ---------- Sauvegarde et archivage annuel ---------- */
const anneeSco=t=>{const d=new Date(t);return d.getMonth()>=7?d.getFullYear():d.getFullYear()-1};
function vieux(){if(DEMO)return [];const y=anneeSco(Date.now());return Object.entries(DB.eleves).filter(([,E])=>{const ts=Math.max(0,...Object.values(E.recu||{}).map(r=>r.ts||0));return ts&&anneeSco(ts*1000)<y}).map(([k])=>k)}
function vSauvegarde(){const V=vieux();
  return `<h2>Sauvegarde</h2><section class="carte act"><p><b>Gardez une sauvegarde à jour</b> : elle contient vos classes, toutes les séances reçues, les notes et la <b>clé du QR du jour</b> de chaque classe.</p>
   <div class="rangee"><button type="button" class="bt act" data-act="sauver">💾 Enregistrer la sauvegarde</button><label class="bt">📂 Restaurer une sauvegarde<input id="restFic" type="file" accept=".json" hidden></label></div>
   <p class="small muted">${DB.sauve?'Dernière sauvegarde : '+new Date(DB.sauve).toLocaleString('fr-FR'):'Pas encore de sauvegarde.'}</p></section>
   ${V.length?`<section class="carte"><h3>📦 Archiver l'année passée</h3><p class="small">${V.length} élève(s) n'ont reçu aucune séance cette année scolaire. Téléchargez l'archive, puis retirez-les de l'iPad pour garder de la place.</p><button type="button" class="bt" data-act="archiver">📦 Télécharger l'archive et retirer</button></section>`:''}
   <p class="small muted">Ancienne version de l'outil (avant la v7) : <a href="index-old.html">index-old.html</a>.</p>`}

/* v5.0 : tirage au sort de l'évaluation (S9), au moins un du haut et un du bas. 11/12/2026 : parmi les exercices du projet travaillés de la S4 à la S8 (avant : S7 et S8 seulement, d'où des tirages sans hasard) */
function realises(e){const pj=((e.projet||{}).exos||[]).map(x=>x.at);return [...new Set(['S4','S5','S6','S7','S8'].flatMap(S=>Object.entries(((e.seances||{})[S]||{}).exos||{}).filter(([,x])=>x&&x.real).map(([at])=>at)))].filter(at=>!pj.length||pj.includes(at))}
function tirer(pool){
  const m=a=>a.slice().sort(()=>Math.random()-.5),z=at=>(ATELIERS.find(a=>a.id===at)||{}).zone;
  const h=m(pool.filter(at=>z(at)==='haut')),b=m(pool.filter(at=>z(at)==='bas')),r=[];
  if(h.length)r.push(h[0]);if(b.length)r.push(b[0]);
  m(pool).forEach(at=>{if(r.length<3&&!r.includes(at))r.push(at)});
  return {l:r,ok:r.length===3&&!!h.length&&!!b.length};
}
async function vueTirage(c,refaire){
  DB.tirages=DB.tirages||{};const T=DB.tirages[c]=DB.tirages[c]||{};
  const L=elevesClasse(c).map(k=>DB.eleves[k]).filter(Boolean);   // v7.0 : fiches élèves
  L.forEach(e=>{if(!T[e.nom]||refaire===true||refaire===e.nom){const p=realises(e);T[e.nom]=Object.assign(tirer(p),{pool:p.length,date:new Date().toISOString().slice(0,10)})}});sauver();
  const nomA=at=>(ATELIERS.find(a=>a.id===at)||{}).nom||at;
  const r={};L.forEach(e=>{if(T[e.nom].l.length)r[e.nom]=T[e.nom].l});
  let svg='';try{svg=svgQR(await encoderQR({a:'MUS',v:1,t:'T',c,r}))}catch(x){svg='<p class="alerte">Trop d\'élèves pour un seul QR : faites deux groupes.</p>'}
  fen(`<h3>🎲 Tirage au sort S9 · ${esc(c)}</h3><p class="small">3 exercices par élève parmi ceux de son projet travaillés de la S4 à la S8 (séances reçues), au moins un du haut et un du bas du corps.</p>
   <div class="tbw"><table class="tb small"><tr><th>Élève</th><th>Exercices tirés</th><th></th></tr>${L.sort((a,b)=>norm(a.nom).localeCompare(norm(b.nom))).map(e=>{const t=T[e.nom];return `<tr><td><b>${esc(e.nom)}</b></td><td>${t.l.length?t.l.map(nomA).map(esc).join(' · '):'<span class="alerte">aucun exercice du projet travaillé (S4 à S8)</span>'}${t.l.length&&!t.ok?` <span class="alerte">⚠️ ${t.pool<3?'moins de 3 exercices réalisés':'pas de haut et de bas'}</span>`:''}</td><td><button type="button" class="bt mini" data-retirer-t="${esc(c)}" data-nom="${esc(e.nom)}">↻</button></td></tr>`}).join('')}</table></div>
   <p class="small"><b>Les élèves scannent ce QR</b> (bouton « QR de la classe », séance S9) : chaque binôme reçoit ses exercices.</p><div class="qr">${svg}</div>
   <div class="rangee"><button type="button" class="bt" data-tirage-tout="${esc(c)}">↻ Tout retirer au sort</button><button type="button" class="bt" data-fermer>Fermer</button></div>`,true);
}

function telecharger(nom,txt,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:type||'application/json'}));a.download=nom;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}

/* ---------- Démo : classe fictive de 30 élèves, binômes qui changent, absences, S1 à S8 ---------- */
function demoGenerer(){
  let g=7;const rnd=()=>(g=(g*16807)%2147483647)/2147483647,pick=l=>l[Math.floor(rnd()*l.length)];
  const P=['Inès','Lucas','Chloé','Yanis','Léa','Hugo','Sarah','Noah','Emma','Adam','Jade','Nathan','Lina','Enzo','Manon','Rayan','Zoé','Tom','Camille','Ilyes','Louise','Mathis','Anaïs','Sacha','Maëlys','Axel','Clara','Bilal','Eva','Théo'];
  const N=['AMRANI','BERNARD','DUBOIS','FERRAND','MARTIN','MOREAU','PETIT','ROUX','GARCIA','LEROY','FAURE','GIRARD','BLANC','GUERIN','MULLER','HENRY','ROUSSEL','NICOLAS','PERRIN','MOREL','MATHIEU','CLEMENT','GAUTHIER','DUMONT','LOPEZ','FONTAINE','CHEVALIER','ROBIN','MASSON','SANCHEZ'];
  const c='Tle DÉMO',L=P.map((p,i)=>p+' '+N[i]);DB={classes:{[c]:{eleves:L.slice().sort(triNom),lien:'',cc:'ZGVtb2RlbW9kZW1v'}},carnets:{},eleves:{},journal:[],recus:{},notes:{},tirages:{},cfg:{prod:6,anal:6},classe:c,vue:'accueil',migre7:1};
  const niv=L.map(()=>.6+rnd()*.8),ATS=ATELIERS_TEST,base=Date.parse('2026-09-07');
  const rmDe={},hist={};L.forEach((n,i)=>{rmDe[n]={};ATS.forEach(at=>{const a=ATELIERS.find(z=>z.id===at),b={dc:30,dch:12,rowh:12,curlb:18,extri:14,dm:8,fentes:10,squath:16,hip:30,rowb:24,sdtj:24,tirage:16,pullover:8,oiseau:5}[at]||12;rmDe[n][at]={cm:Math.round(b*niv[i]*2)/2,mode:'test',S:rnd()<.5?'S2':'S3',date:'2026-09-1'+(rnd()<.5?'4':'8')}})});
  const prof=L.map((n,i)=>({mob:pick(['tonif','volume','volume','puiss']),qual:.3+rnd()*.7,coach:.2+rnd()*.8}));
  let bin=[];for(let i=0;i<30;i+=2)bin.push([i,i+1]);
  const abs={S3:[4,17],S5:[9],S6:[22,23],S8:[11]};
  const rep=['6/2','4/4','2/6'];
  SIDS.forEach((S,j)=>{const n=j+1;if(n===9)return;
    if(n===5){/* deux binômes s'échangent leurs partenaires */bin=bin.map(b=>b.slice());const t=bin[2][1];bin[2][1]=bin[3][1];bin[3][1]=t}
    const ts=Math.round((base+j*7*864e5)/1000)+3600,date=new Date((ts)*1000).toISOString().slice(0,10);
    bin.forEach(([a,b])=>{
      const R=[a,b].map(i=>{const nom=L[i],D={},ab=(abs[S]||[]).includes(i);const pr=prof[i],q=pr.qual;
        if(!ab){D.ech={wc:['P1','P2','P3','gainage','act_scap','act_y','act_pont','P5'].filter(()=>rnd()<.9)};
          if(n===1)D.circuit=Object.fromEntries(CIRCUIT_S1.slice(0,8+Math.floor(rnd()*6)).map(x=>[x,true]));
          if(n>=4){const mob=n<=6?MOB_J[S]:pr.mob,M=MOBILES[mob],l=n<=6?LISTES_DEFAUT[S]:['dc','squath','rowb','hip'].slice(n===7?0:1,n===7?3:4);D.exos={};
            l.forEach(at=>{const r=rmDe[nom][at]||{cm:10},pct=(M.pct?M.pct[0]:60),ch=Math.round(r.cm*pct/100),reps=mob==='tonif'?15:mob==='volume'?10:5;
              const sens=rnd()<q?0:pick([1,-1]),rir=mob==='volume'?(sens===0?'12':sens>0?'5':'0'):(sens===0?'34':sens>0?'5':'12');
              const nc=rnd()<q?(sens>0?pick(['chargeP','reps']):sens<0?'chargeM':'garde'):pick(['garde','serie','posture']);
              const x={real:{series:3+(rnd()<.3?1:0),reps,charge:ch+(n>=7&&n===8&&q>.5?2:0)},ressenti:{sens:rnd()<.75?M.sensation:pick(['locale','brulure','tension','rien'])},rir,next:{c:nc,pq:rnd()<q?pick(['trop facile en fin de série','je compense avec le dos','je finis avec 1 rép. en réserve']):''}};
              const p=L[i===a?b:a],pi=i===a?b:a;if(!(abs[S]||[]).includes(pi)&&rnd()<prof[pi].coach)x.avis={par:p,cle:rnd()<.6?'1':'0',signes:rnd()<.3?['Dos qui s\'arrondit ou se creuse']:[],conseil:rnd()<prof[pi].coach?pick(['Ralentis la descente','Garde le dos plat','Monte la charge la prochaine fois','Souffle à la poussée']):'',propres:n>=6?Math.floor(8+rnd()*5):null,obj:n>=7&&rnd()<.5?{k:'reps',v:12}:null};
              if(n>4&&rnd()<.7)x.aide=rnd()<.7?'1':'0';D.exos[at]=x});
            D.bilan={obj:pick(['oui','oui','partiel','non']),cons:pick(['oui','partiel']),vecu:pick(['adapte','adapte','dur','facile']),reg:pick(['garder','plus','moins','tech']),role:pick(['coach','obs','pareur'])};if(['plus','moins'].includes(D.bilan.reg))D.bilan.sur=pick(['charge','reps','recup'])}}
        const rm={};Object.entries(rmDe[nom]).forEach(([at,r])=>{if(+r.S.slice(1)<=n)rm[at]=r});
        if(n===5&&!ab&&(i===6||rnd()<.4)){const at='dc',r=rmDe[nom][at];r.hist=[{cm:r.cm,S:r.S,date:r.date,mode:r.mode}];r.cm=Math.round(r.cm*(i===6?1.25:1.08)*2)/2;r.mode='seance';r.S='S5';r.date=date}
        const o={e:nom,D,rm:JSON.parse(JSON.stringify(rm))};if(ab)o.ab=1;
        if(n>=7)o.pr={mob:pr.mob,exos:['dc','squath','rowb','hip'].map(at=>({at,series:4,reps:pr.mob==='tonif'?15:pr.mob==='volume'?10:5,pct:(MOBILES[pr.mob].pct||[60])[0]}))};
        if(n>=6&&i!==13)o.af={rep:rep[i%3],role:'coach'};return o});
      if(S==='S6'&&a===20)return;   /* un binôme oublie son QR en S6 (alerte de pilotage) */
      importerGroupe({a:'MUS',v:1,t:'G',c,s:S,d:date,ts,id:'demo'+S+a,R},'qr')})});
  journal('Démo : 30 élèves, séances S1 à S8 reçues par QR.');
}

/* ---------- Événements ---------- */
document.addEventListener('click',async ev=>{
  const t=ev.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.vue){DB.vue=d.vue;sauver();rendre();window.scrollTo(0,0);return}
  if(d.fiche&&d.ftGo)DB.ficheT=d.ftGo;
  if(d.reprendre1){const k=d.reprendre1,E=DB.eleves[k],m=maxRep(repDe(k));if(E&&m){const N=DB.notes[k]=DB.notes[k]||{},p2=ptsDeg(indicAFL2(E).deg,m[0]),p3=ptsDeg(indicAFL3(E).deg,m[1]);if(p2!=null)N.a2=p2;if(p3!=null)N.a3=p3;sauver();rendre();toast('Points proposés mis : vous pouvez les modifier.')}return}
  if(d.fiche){DB.eleve=d.fiche;DB.ficheS=DB.vue==='seance'?DB.seance:'';DB.vue='fiche';rendre();window.scrollTo(0,0);return}
  if(d.seance){DB.seance=d.seance;sauver();rendre();return}
  if(d.epreuve){document.querySelector('.voile')?.remove();ficheEpreuve(d.epreuve);return}
  if(d.bilan8){document.querySelector('.voile')?.remove();bilanS8(d.bilan8);return}
  if(d.brouillon){const a=$('#appr');if(a.value.trim()&&!confirm('Remplacer le texte actuel par un brouillon ?'))return;a.value=brouillonAppr(d.brouillon);(DB.notes[d.brouillon]=DB.notes[d.brouillon]||{}).appr=a.value;sauver();return}
  if(d.deg){const N=DB.notes[d.deg]=DB.notes[d.deg]||{},max=DB.cfg[d.f];N[d.f+'D']=+d.d;N[d.f]=ptsDeg(+d.d,max);sauver();document.querySelector('.voile')?.remove();ficheEpreuve(d.deg);return}
  if(d.exp){exporter(d.exp);return}
  if(d.tirage!=null){vueTirage(d.tirage);return}
  if(d.tirageTout!=null){if(!confirm('Refaire le tirage de toute la classe ?'))return;document.querySelector('.voile')?.remove();vueTirage(d.tirageTout,true);return}
  if(d.retirerT!=null){document.querySelector('.voile')?.remove();vueTirage(d.retirerT,d.nom);return}
  if(d.classe){DB.classe=d.classe;sauver();rendre();return}
  if(t.hasAttribute('data-rendre')){setTimeout(rendre,0);return}
  const c=DB.classe;
  switch(d.act){
    case 'coller': await importerListe([], $('#impTxt').value, $('#impNom').value.trim()||prompt('Nom de la classe ou du groupe :')||'');break;
    case 'qr': montrerQR(c);break;
    case 'qrrm':{const E=DB.eleves[DB.eleve];if(!E)break;   /* v1.6 : QR des charges max d'un élève (historique limité aux 3 dernières valeurs) */
      const rm={};Object.entries(E.rm||{}).forEach(([at,r])=>{r=rmLong(r);if(r&&r.cm)rm[at]=[r.cm,r.dix||0,r.mode||'',r.S||'',r.date||'',(r.hist||[]).slice(-3).map(h=>[h.cm,h.S||'',h.date||'',h.mode||'']),...(r.min?[1]:[])]});
      const txt=await encoderQR({a:'MUS',v:1,t:'RM',c:E.classe||'',e:E.nom,rm});let svg;try{svg=svgQR(txt)}catch(e){svg='<p class="alerte">Trop de données pour un QR.</p>'}
      fen(`<h3>📲 Charges max de ${esc(E.nom)}</h3><div class="qrbox">${svg}</div><p class="small">Dans l'appli élève : onglet <b>Charges max</b> → « 📷 Récupérer mes charges max ». ${Object.keys(rm).length} charge(s). Une charge déjà dans le carnet n'est remplacée que si celle-ci est plus complète.</p><p><button type="button" class="bt" data-fermer>Fermer</button></p>`);break}
    case 'qrpuiss': qrPuissance(c);break;
    case 'affiche': affiche(c);break;
    case 'rattacher':{const r=rattachements().find(x=>x.de===d.v&&x.vers===d.cible);if(!r)break;
      if(!confirm('Rattacher '+r.k.length+' élève(s) de « '+r.de+' » à '+r.vers+' ? Leurs séances et charges max sont gardées.'))break;
      r.k.forEach(k=>fusionnerEleve(k,r.vers));sauver();toast(r.k.length+' élève(s) rattaché(s) à '+r.vers);rendre();break}
    case 'supprClasse': if(confirm('Supprimer la classe '+c+' ? Les séances reçues restent dans les fiches.')){delete DB.classes[c];DB.classe='';sauver();rendre()}break;
    case 'scanner': {let n0=0;SCX=null;scanner(async txt=>{const r=await lireTexteQR(txt);if(!r.partiel&&!r.doublon){n0++;sauver()}return r},{titre:'QR de séance des binômes',aide:'Montrez les QR un par un devant la caméra.',reste:resteScan,onClose:()=>{sauver();rendre();if(n0)toast(n0+' binôme(s) reçu(s)')}});break}
    case 'reprendre': {let n=0;elevesClasse(c).forEach(k=>{const E=DB.eleves[k],m=maxRep(repDe(k));if(!E||!m)return;const N=DB.notes[k]=DB.notes[k]||{};
      if(N.a2==null||N.a2===''){const p=ptsDeg(indicAFL2(E).deg,m[0]);if(p!=null){N.a2=p;n++}}if(N.a3==null||N.a3===''){const p=ptsDeg(indicAFL3(E).deg,m[1]);if(p!=null){N.a3=p;n++}}});
      sauver();rendre();toast(n+' case(s) remplie(s) ; vos notes déjà saisies n\'ont pas bougé.');break}
    case 'sauver': DB.sauve=Date.now();sauver();telecharger('musculation-prof_sauvegarde_'+EPSCode.jour()+'.json',JSON.stringify(Object.assign({app:'musculation-prof',v:7},DB)));rendre();break;
    case 'archiver': {const V=vieux();if(!V.length)break;if(!confirm(V.length+' élève(s) de l\'an dernier : télécharger l\'archive puis les retirer de cet iPad ?'))break;
      telecharger('musculation-prof_archive_'+EPSCode.jour()+'.json',JSON.stringify({app:'musculation-prof',v:7,archive:true,eleves:Object.fromEntries(V.map(k=>[k,DB.eleves[k]])),notes:Object.fromEntries(V.filter(k=>DB.notes[k]).map(k=>[k,DB.notes[k]]))}));
      setTimeout(()=>{if(confirm('L\'archive est-elle bien téléchargée ? Retirer ces '+V.length+' élève(s) de l\'iPad ?')){V.forEach(k=>{delete DB.eleves[k];delete DB.notes[k]});sauver();rendre();toast('Archive faite.')}},800);break}
  }
});
document.addEventListener('change',async ev=>{
  const t=ev.target;
  if(t.dataset.note){const N=DB.notes[t.dataset.note]=DB.notes[t.dataset.note]||{},f=t.dataset.f,v=num(t.value);if(v==null)delete N[f];else N[f]=v;
    if(f==='prod'||f==='anal')delete N[f+'D'];sauver();const x=$('#totEp');if(x)x.innerHTML=noteTxt(t.dataset.note);else rendre();return}
  if(t.dataset.appr){(DB.notes[t.dataset.appr]=DB.notes[t.dataset.appr]||{}).appr=t.value.trim();sauver();return}
  if(t.id==='cfgProd'||t.id==='cfgAnal'){DB.cfg[t.id==='cfgProd'?'prod':'anal']=Math.max(0,Math.min(12,parseInt(t.value,10)||0));sauver();rendre();return}
  if(t.id==='impFic'&&t.files.length){await importerListe([...t.files],'',$('#impNom').value.trim());t.value='';return}
  if(t.id==='lien'){DB.classes[DB.classe].lien=t.value.trim();sauver();toast('Lien enregistré : il partira avec le QR de la classe.');return}
  if(t.id==='carnetsFic'&&t.files.length){await importerFichiers([...t.files]);t.value='';return}
  if(t.id==='restFic'&&t.files.length){try{const o=JSON.parse(await (window.EPSCoffre?EPSCoffre.lireFichier(t.files[0]):t.files[0].text()));if(o.app!=='musculation-prof'||o.archive)throw new Error('Ce n\'est pas une sauvegarde de l\'outil prof musculation.');
    if(!confirm('Remplacer toutes les données de cet iPad par la sauvegarde ?'))return;DB=Object.assign({classes:{},carnets:{},eleves:{},journal:[],recus:{},notes:{},tirages:{}},o);DB.cfg=Object.assign({prod:6,anal:6},DB.cfg||{});migrer();sauver();rendre();toast('Sauvegarde restaurée.')}catch(e){alert(e.message)}t.value='';}
});
document.addEventListener('input',ev=>{const t=ev.target;if(t.dataset.appr){(DB.notes[t.dataset.appr]=DB.notes[t.dataset.appr]||{}).appr=t.value;clearTimeout(t._h);t._h=setTimeout(sauver,600)}});
if(DEMO)demoGenerer();else migrer();
if(!DB.vue||DB.vue==='carnets')DB.vue='accueil';
rendre();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
