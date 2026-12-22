/* prof-grist.js — 18/12/2026 : séances envoyées en ligne par les élèves (document Grist « boîte aux lettres »).
   - Les téléphones ne peuvent qu'AJOUTER des lignes (règles d'accès Grist) ; aucun nom n'y part, seulement un code par élève.
   - L'outil prof lit le tableau avec la clé de lecture du document (paramètre ?cle_=…, règle user.LinkKey.cle).
     Cette clé reste sur cette tablette (localStorage 'mup-grist'), jamais dans les sauvegardes ni dans les QR.
   - Le « sel » des codes élèves (empreinte de la clé) part dans le QR du jour : l'appli élève en a besoin pour calculer les codes.
   Réglage : ouvrir une fois le lien  …/musculation-prof/#grist=<document>.<clé>  (fourni au moment de créer le document). */
(function(){
const GRIST='https://grist.numerique.gouv.fr',KG='mup-grist';
const nCode=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const hex=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function codeEleve(sel,classe,nom){return 'E'+(await hex(sel+'|'+nCode(classe)+'|'+nCode(nom))).slice(0,12)}
function lireCfg(){try{return JSON.parse(localStorage.getItem(KG))||null}catch(e){return null}}
let CFG=lireCfg();
window.MUP_GRIST={cfg:()=>CFG};

/* réglage par lien : #grist=<doc>.<clé> */
(async()=>{const m=/[#&]grist=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{16,})/.exec(location.hash);if(!m||DEMO)return;
  const sel=(await hex('sel|'+m[2])).slice(0,16);CFG={d:m[1],k:m[2],sel};
  try{localStorage.setItem(KG,JSON.stringify(CFG))}catch(e){}
  history.replaceState(null,'',location.pathname+location.search);
  DB.grist=Object.assign(DB.grist||{},{d:m[1],sel});sauver();journal('☁️ Envoi en ligne réglé (document Grist '+m[1].slice(0,6)+'…)');
  toast('☁️ Envoi en ligne réglé sur cette tablette');DB.vue='recevoir';rendre()})();

/* le QR du jour (et le QR complet) transmettent le document et le sel aux téléphones */
const _enc=encoderQR;
encoderQR=async function(o){if(o&&o.a==='MUS'&&o.t==='C'&&CFG&&CFG.d&&CFG.sel)o=Object.assign({},o,{g:{d:CFG.d,s:CFG.sel}});return _enc(o)};

/* lecture du tableau */
async function lireGrist(){
  if(!CFG)throw new Error('Envoi en ligne pas réglé sur cette tablette.');
  const r=await fetch(GRIST+'/api/docs/'+encodeURIComponent(CFG.d)+'/tables/Seances/records?cle_='+encodeURIComponent(CFG.k),{credentials:'omit'});
  if(r.status===403)throw new Error('Grist refuse la lecture : la clé de cette tablette n\'est plus la bonne.');
  if(!r.ok)throw new Error('Grist ne répond pas ('+r.status+').');
  return (await r.json()).records||[];
}
/* code → nom, pour toutes les classes connues */
async function annuaire(){const A={};
  const noms=[];Object.entries(DB.classes||{}).forEach(([c,L])=>(L.eleves||[]).forEach(n=>noms.push([c,n])));
  Object.values(DB.eleves||{}).forEach(E=>noms.push([E.classe,E.nom]));
  for(const [c,n] of noms){const k=await codeEleve(CFG.sel,c,n);if(!A[k])A[k]={c,n}}
  return A}
/* 22/12/2026 : le coach (avis.par) arrive sous forme de code : on remet son nom ici, sur la tablette ; un coach pas encore dans les listes est retrouvé à une récupération suivante */
function nommerCoachs(D,A){Object.values((D&&D.exos)||{}).forEach(x=>{const av=x&&x.avis;if(av&&/^E[0-9a-f]{12}$/.test(av.par||'')&&A[av.par])av.par=A[av.par].n})}
async function recupererGrist(silencieux){
  if(DEMO)return toast('Mode démo : rien n\'est récupéré.');
  let L;try{L=await lireGrist()}catch(e){if(!silencieux)alert(e.message);return}
  const vus=new Set((DB.grist&&DB.grist.vus)||[]),A=await annuaire();let n=0,inc=0;const groupes={};
  L.forEach(x=>{if(vus.has(x.id))return;const f=x.fields||{};let D;try{D=JSON.parse(f.Donnees||'{}')}catch(e){vus.add(x.id);return}
    const qui=A[f.Code];if(!qui){inc++;return}   /* code inconnu : élève pas encore dans la liste, on réessaiera */
    const bin=(D.bin||[]).map(c=>A[c]?A[c].n:'?');
    const r=Object.assign({},D.r||{},{e:qui.n});
    try{const [,st]=integrer(f.Classe||qui.c,r,f.Seance,{ts:D.ts||0,src:'grist',date:f.Date||'',bin,liste:D.l||null,id:f.Envoi||''});
      if(st!=='doublon'){n++;const g=(f.Envoi||'')+'|'+f.Seance;(groupes[g]=groupes[g]||{S:f.Seance,c:f.Classe,noms:[]}).noms.push(pre(qui.n))}}
    catch(e){journal('⚠ Grist : '+e.message,true)}
    vus.add(x.id)});
  Object.values(groupes).forEach(g=>journal('☁️ '+g.S+' · '+g.noms.join(' & ')+(g.c?' · '+g.c:'')+' (en ligne)'));
  Object.values(DB.eleves||{}).forEach(E=>Object.values(E.seances||{}).forEach(D=>nommerCoachs(D,A)));
  if(inc)journal('⚠ Grist : '+inc+' séance(s) d\'élèves absents de vos listes : importez la liste de leur classe, puis récupérez à nouveau.',true);
  DB.grist=Object.assign(DB.grist||{},{vus:[...vus],der:Date.now()});sauver();
  if(!silencieux||n)toast(n?'☁️ '+n+' séance(s) récupérée(s)':'☁️ Rien de nouveau');
  if(DB.vue==='recevoir'||n){const y=scrollY;rendre();scrollTo(0,y)}
}
window.recupererGrist=recupererGrist;
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-grist]');if(!b)return;ev.preventDefault();
  if(b.dataset.grist==='lire'){b.disabled=true;b.textContent='☁️ Récupération…';recupererGrist(false)}
  if(b.dataset.grist==='oublier'&&confirm('Retirer l\'envoi en ligne de cette tablette ? Les séances déjà récupérées restent.')){try{localStorage.removeItem(KG)}catch(e){}CFG=null;rendre()}});

/* carte dans « Recevoir » */
const _vR=vRecevoir;
vRecevoir=function(){const h=_vR(),der=DB.grist&&DB.grist.der;
  const carte=CFG?`<section class="carte act"><h3>☁️ Séances envoyées en ligne</h3><p class="small">Les binômes qui ont du réseau envoient leur séance en ligne ; les autres montrent leur QR. Les deux arrivent dans les mêmes fiches.</p>
     <div class="rangee"><button type="button" class="bt act" data-grist="lire">☁️ Récupérer les séances en ligne</button></div>
     <p class="small muted">${der?'Dernière récupération : '+esc(new Date(der).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})):'Pas encore de récupération.'} · <button type="button" class="lien" data-grist="oublier">retirer de cette tablette</button></p></section>`
   :`<section class="carte"><h3>☁️ Envoi en ligne</h3><p class="small muted">Pas réglé sur cette tablette : ouvrez une fois le lien de réglage reçu à la création du document Grist.</p></section>`;
  return h.replace('</h2>','</h2>'+carte)};

/* récupération automatique à l'ouverture et toutes les 2 minutes quand l'onglet Recevoir est affiché */
if(CFG&&!DEMO){setTimeout(()=>recupererGrist(true),1500);setInterval(()=>{if(DB.vue==='recevoir'&&navigator.onLine&&!document.hidden)recupererGrist(true)},120000)}
})();
