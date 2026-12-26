'use strict';
const $=id=>document.getElementById(id);
const categories=[['Électricité','⚡'],['Plomberie','🔧'],['Ménage','🧹'],['Bricolage','🛠️'],['Jardinage','🌿'],['Déménagement','📦']];
const labels={pending:'En attente',quoted:'Proposition reçue',accepted:'Proposition acceptée',declined:'Refusée',cancelled:'Annulée'};
let db=null, user=null, profile=null, mode='login', selectedProvider=null, recovery=false, refreshToken=0;
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function notify(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').hidden=true,6500)}
function notice(text){$('status').textContent=text;$('status').hidden=!text}
function empty(target,text){target.replaceChildren(node('div',text,'empty'))}
function errorText(error){const m=String(error?.message||'');if(/invalid login credentials/i.test(m))return 'Identifiants incorrects.';if(/email not confirmed/i.test(m))return 'Confirmez votre e-mail avant de vous connecter.';if(/email.*not authorized|rate limit/i.test(m))return 'Envoi e-mail limité par Supabase : contactez le responsable de la bêta.';if(/fetch|network/i.test(m))return 'Connexion réseau indisponible.';return 'Action impossible : '+(m||'réessayez.')}
async function run(button,fn){if(!db){notify('La base de données doit être configurée par le responsable de HelpNow.');return}if(button?.disabled)return;if(button)button.disabled=true;try{await fn()}catch(e){notify(errorText(e))}finally{if(button)button.disabled=false}}
function check(result){if(result.error)throw result.error;return result.data}
function addOption(select,value){const opt=node('option',value);opt.value=value;select.append(opt)}
for(const [cat,emoji] of categories){addOption($('category'),cat);addOption($('proCategory'),cat);const b=node('button',emoji+' '+cat,'chip');b.type='button';b.onclick=()=>{$('category').value=$('category').value===cat?'':cat;scheduleSearch()};$('categories').append(b)}
function authMode(next){mode=next;const signup=next==='signup';$('loginTab').classList.toggle('active',!signup);$('signupTab').classList.toggle('active',signup);$('nameField').hidden=$('roleField').hidden=!signup;$('name').required=signup;$('password').autocomplete=signup?'new-password':'current-password';$('authSubmit').textContent=signup?'Créer mon compte':'Se connecter';$('resetPassword').hidden=signup}
$('loginTab').onclick=()=>authMode('login');$('signupTab').onclick=()=>authMode('signup');
const redirectTo=location.origin+location.pathname;
$('authForm').onsubmit=e=>{e.preventDefault();run($('authSubmit'),async()=>{const email=$('email').value.trim(),password=$('password').value;if(mode==='signup'){const data=check(await db.auth.signUp({email,password,options:{emailRedirectTo:redirectTo,data:{role:$('role').value,name:$('name').value.trim()}}}));notify(data.session?'Compte créé.':'Si votre adresse est admissible, vérifiez votre e-mail pour confirmer le compte.')}else{check(await db.auth.signInWithPassword({email,password}));notify('Connexion réussie.')} $('password').value=''})};
$('resetPassword').onclick=()=>run($('resetPassword'),async()=>{if(!$('email').checkValidity()){$('email').reportValidity();return}check(await db.auth.resetPasswordForEmail($('email').value.trim(),{redirectTo}));notify('Si le compte existe, un lien de réinitialisation sera envoyé.')});
$('recoveryForm').onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{check(await db.auth.updateUser({password:$('newPassword').value}));recovery=false;$('newPassword').value='';notify('Mot de passe mis à jour.');await refreshSession()})};
$('signout').onclick=()=>run($('signout'),async()=>{check(await db.auth.signOut());notify('Déconnecté.');await refreshSession()});
$('refresh').onclick=()=>run($('refresh'),refreshSession);
const directory=window.HelpNowDirectory;
let directorySequence=0,directoryAbort=null,directoryCurrent=null,directoryTimer=null;
const directoryCache=new Map();
function scheduleSearch(){
 loadProviders().catch(err=>notify(errorText(err)));
 clearTimeout(directoryTimer);
 // No API calls while typing. A selected search or submit is debounced.
 directoryTimer=setTimeout(()=>searchDirectory(1),450);
}
async function searchDirectory(page=1){
 const generation=++directorySequence;directoryAbort?.abort();directoryAbort=null;
 const cat=$('category').value,raw=$('location').value.trim(),loc=directory.parseLocation(raw||'France entière');
 const status=$('directoryStatus'),target=$('directoryResults'),controls=$('directoryControls');
 target.replaceChildren();controls.hidden=true;
 if(!loc){status.textContent='Saisissez une commune, un code postal à 5 chiffres, un département ou « France entière ».';return}
 directoryCurrent={cat,loc,page};const requestUrl=directory.url(cat,loc,page);
 status.textContent='Recherche dans l’annuaire public…';
 try{
  let data=directoryCache.get(requestUrl);
  if(!data||Date.now()-data.time>120000){
   const controller=new AbortController();directoryAbort=controller;
   const timeout=setTimeout(()=>controller.abort(),12000);
   try{
    const response=await fetch(requestUrl,{signal:controller.signal,headers:{Accept:'application/json'},credentials:'omit',referrerPolicy:'no-referrer'});
    if(response.status===429)throw new Error('QUOTA');
    if(!response.ok)throw new Error('HTTP '+response.status);
    const rawData=await response.json();if(!Array.isArray(rawData?.results))throw new Error('Format API inattendu');
    data={time:Date.now(),result:directory.extract(rawData,cat,loc)};directoryCache.set(requestUrl,data);
    if(directoryCache.size>25)directoryCache.delete(directoryCache.keys().next().value);
   }finally{clearTimeout(timeout)}
  }
  if(generation!==directorySequence)return;
  const {items,totalPages}=data.result;
  status.textContent=items.length?items.length+' entreprise(s) affichée(s) — '+(loc.kind==='department'?'département '+loc.value:loc.value)+'. Coordonnées et disponibilité non vérifiées.':'Aucune entreprise active et diffusable correspondant exactement au lieu sur cette page. Essayez la page suivante ou un code postal proche.';
  for(const item of items){
   const card=node('article',undefined,'card directory-card'),head=node('div',undefined,'cardhead'),avatar=node('div','E','avatar'),info=node('div');
   info.append(node('h3',item.name),node('div',item.city+' '+item.postcode,'muted'));head.append(avatar,info);
   const actions=node('div',undefined,'directory-actions'),official=node('a','Consulter la fiche officielle','secondary'),contact=node('a','Rechercher les coordonnées','primary'),invite=node('button','Partager une invitation à HelpNow','invite');
   official.href=directory.companyUrl(item);contact.href=directory.contactUrl(item);
   for(const a of [official,contact]){a.target='_blank';a.rel='noopener noreferrer'}
   invite.type='button';invite.onclick=async()=>{const phrase='Bonjour, découvrez HelpNow pour présenter gratuitement votre activité et recevoir des demandes de devis : '+location.origin+location.pathname;try{if(navigator.share){await navigator.share({title:'Invitation HelpNow',text:phrase})}else if(navigator.clipboard){await navigator.clipboard.writeText(phrase);notify('Invitation copiée. À vous de choisir le destinataire.')}else{notify('Partagez le lien HelpNow à ce professionnel.')}}catch(e){if(e.name!=='AbortError')notify('Le partage a échoué. Vous pouvez partager le lien HelpNow.') } };
   actions.append(contact,official);if(item.allowInvitation)actions.append(invite);card.append(head,node('span','Annuaire public · partenariat non vérifié','badge external'),node('p',item.activity),node('p','SIREN '+item.siren+' · APE '+item.ape,'directory-meta'),actions);target.append(card)
  }
  controls.hidden=totalPages<=1&&page===1;$('directoryPage').textContent='Page '+page+' / '+totalPages;$('directoryPrev').disabled=page<=1;$('directoryNext').disabled=page>=totalPages;
 }catch(error){
  if(generation!==directorySequence)return;
  status.textContent=error.message==='QUOTA'?'L’annuaire public est temporairement saturé. Patientez avant de relancer.':'Annuaire temporairement indisponible. Relancez la recherche dans quelques instants.';
  const link=node('a','Consulter l’Annuaire officiel des Entreprises','secondary');link.href='https://annuaire-entreprises.data.gouv.fr/';link.target='_blank';link.rel='noopener noreferrer';target.append(link)
 }
}
$('directoryPrev').onclick=()=>{if(directoryCurrent?.page>1)searchDirectory(directoryCurrent.page-1)};
$('directoryNext').onclick=()=>{if(directoryCurrent)searchDirectory(directoryCurrent.page+1)};

$('searchForm').onsubmit=e=>{e.preventDefault();scheduleSearch()};
$('category').onchange=()=>scheduleSearch();
async function loadProviders(){
 const cat=$('category').value,loc=directory.parseLocation($('location').value.trim());
 [...$('categories').children].forEach((el,i)=>el.classList.toggle('active',categories[i][0]===cat));
 if(!db)return;
 let query=db.from('providers').select('id,name,category,city,postcode,description').eq('approved',true).order('name').limit(100);
 if(cat)query=query.eq('category',cat);
 // Supabase partners use city, postal code or department prefix; national is unfiltered.
 if(loc?.kind==='postal')query=query.eq('postcode',loc.value);
 else if(loc?.kind==='department')query=query.ilike('postcode',(loc.value==='2A'||loc.value==='2B'?'20':loc.value)+'%');
 else if(loc?.kind==='city'){const safe=loc.value.replace(/[^\p{L}\p{N}\s'’\-]/gu,'').trim();if(safe)query=query.ilike('city','%'+safe+'%')}
 const rows=check(await query);$('resultsLabel').textContent=rows.length+' résultat(s)'+(rows.length===100?' · 100 premiers':'');
 $('providers').replaceChildren();if(!rows.length){empty($('providers'),'Aucun partenaire HelpNow inscrit avec ces critères. Consultez l’annuaire public ci-dessous.');return}
 for(const p of rows){
   const card=node('article',undefined,'card'),head=node('div',undefined,'cardhead'),avatar=node('div',categories.find(c=>c[0]===p.category)?.[1]||'🛠️','avatar'),info=node('div');
   info.append(node('h3',p.name),node('div',p.category+' · '+p.city+' '+p.postcode,'muted'));head.append(avatar,info);
   const button=node('button','Demander un devis','primary');button.type='button';button.onclick=()=>openQuote(p);
   card.append(head,node('span','Partenaire HelpNow','badge'),node('p',p.description),button);$('providers').append(card)
 }
}
function openQuote(p){if(!user){notify('Connectez-vous avec un compte particulier.');location.hash='account';return}if(profile?.role!=='client'){notify('Les demandes sont réservées aux comptes particuliers.');return}selectedProvider=p;$('targetPro').textContent=p.name+' · '+p.category;$('quoteCity').value=p.city;$('quoteDescription').value='';$('quoteDialog').showModal()}
$('closeDialog').onclick=()=>$('quoteDialog').close();
$('quoteForm').onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{if(!selectedProvider||profile?.role!=='client')return;check(await db.from('requests').insert({client_id:user.id,provider_id:selectedProvider.id,city:$('quoteCity').value.trim(),description:$('quoteDescription').value.trim()}));$('quoteDialog').close();notify('Votre demande a été envoyée.');await loadRequests();location.hash='account'})};
$('profileForm').onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{check(await db.from('profiles').update({name:$('profileName').value.trim()}).eq('id',user.id));notify('Profil enregistré.');await refreshSession()})};
$('proForm').onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{const values={id:user.id,name:$('proName').value.trim(),category:$('proCategory').value,city:$('proCity').value.trim(),postcode:$('proPostcode').value.trim(),description:$('proDescription').value.trim()};const existing=check(await db.from('providers').select('id').eq('id',user.id).maybeSingle());if(existing){const {id,...fields}=values;check(await db.from('providers').update(fields).eq('id',id))}else{check(await db.from('providers').insert(values))}notify('Fiche enregistrée. Elle doit être validée avant publication.');await refreshSession()})};
async function loadPro(){const p=check(await db.from('providers').select('*').eq('id',user.id).maybeSingle());$('approval').textContent=p?.approved?'Votre fiche est publiée. Toute modification nécessite une nouvelle validation.':'Votre fiche n’est pas publique : validation manuelle par le responsable après vérification.';if(p){$('proName').value=p.name;$('proCategory').value=p.category;$('proCity').value=p.city;$('proPostcode').value=p.postcode;$('proDescription').value=p.description}else{$('proForm').reset()}}
async function transition(id,action,amount=null,message=null){check(await db.rpc('transition_request',{p_id:id,p_action:action,p_amount:amount,p_message:message}));notify('Demande mise à jour.');await loadRequests()}
function actionButton(label,action,r){const b=node('button',label,'secondary');b.type='button';b.onclick=()=>{if(action==='accept'&&!confirm('Accepter cette proposition ? Aucun paiement ni réservation ferme n’est effectué.'))return;run(b,()=>transition(r.id,action))};return b}
async function loadRequests(){
 const target=$('requests');if(!user||!profile){target.replaceChildren();return}
 const current=user.id;
 const rows=check(await db.from('requests').select('*,providers(name)').order('created_at',{ascending:false}).limit(100));
 if(user?.id!==current)return;
 target.replaceChildren();if(!rows.length){empty(target,'Aucune demande pour le moment.');return}
 for(const r of rows){
  const card=node('article',undefined,'request');const who=profile.role==='pro'?'Demande client':r.providers?.name||'Professionnel';
  card.append(node('span',labels[r.status]||r.status,'badge'),node('h3',who+' · '+r.city),node('div',new Date(r.created_at).toLocaleString('fr-FR'),'muted'),node('p',r.description));
  if(r.quote_cents!=null){card.append(node('strong',new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(r.quote_cents/100)),node('p',r.quote_message||''))}
  const actions=node('div',undefined,'actions');
  if(profile.role==='client'&&r.status==='quoted')actions.append(actionButton('Accepter','accept',r),actionButton('Refuser','decline',r));
  if(profile.role==='client'&&['pending','quoted'].includes(r.status))actions.append(actionButton('Annuler','cancel',r));
  if(profile.role==='pro'&&r.status==='pending'){
   const form=node('form',undefined,'form'),amount=node('input'),message=node('textarea'),la=node('label','Montant proposé (€ TTC)'),lm=node('label','Détail de votre proposition'),submit=node('button','Envoyer la proposition','primary');
   amount.type='number';amount.min='0.01';amount.max='1000000';amount.step='0.01';amount.required=true;message.maxLength=1500;message.required=true;la.append(amount);lm.append(message);form.append(la,lm,submit);
   form.onsubmit=e=>{e.preventDefault();run(submit,()=>transition(r.id,'quote',Math.round(Number(amount.value)*100),message.value.trim()))};card.append(form);actions.append(actionButton('Refuser la demande','decline',r))
  }
  card.append(actions);target.append(card)
 }
}
async function refreshSession(){
 const generation=++refreshToken;
 const session=check(await db.auth.getSession()).session;
 if(generation!==refreshToken)return;
 user=session?.user||null;profile=null;if(!user&&$('quoteDialog').open){$('quoteDialog').close();selectedProvider=null;}
 // Remove private UI immediately when session changes.
 $('member').hidden=true;$('requests').replaceChildren();$('proForm').reset();$('guest').hidden=!!user||recovery;$('recovery').hidden=!recovery;$('signout').hidden=!user;$('accountLink').textContent=user?'Mon espace':'Connexion';
 if(!user||recovery){$('accountSubtitle').textContent=recovery?'Choisissez un nouveau mot de passe.':'Connectez-vous pour envoyer ou recevoir des demandes.';await loadProviders();return}
 const current=user.id;
 const p=check(await db.from('profiles').select('id,role,name').eq('id',current).single());
 if(generation!==refreshToken||user?.id!==current)return;profile=p;
 $('member').hidden=false;$('accountSubtitle').textContent='Gérez votre profil et vos demandes.';$('memberName').textContent=p.name||'Bienvenue';$('memberRole').textContent=p.role==='pro'?'Professionnel':'Particulier';$('profileName').value=p.name;$('proSection').hidden=p.role!=='pro';$('requestsHeading').textContent=p.role==='pro'?'Demandes reçues':'Mes demandes';
 if(p.role==='pro')await loadPro();await loadRequests();await loadProviders();
}
function legacyAnon(key){try{return JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'}catch{return false}}
function validConfig(c){if(!c||typeof c.url!=='string'||typeof c.publishableKey!=='string')return false;try{const u=new URL(c.url);return u.protocol==='https:'&&u.hostname.endsWith('.supabase.co')&&(c.publishableKey.startsWith('sb_publishable_')||legacyAnon(c.publishableKey))}catch{return false}}
try{const config=window.HELPNOW_CONFIG;if(validConfig(config)&&window.supabase){db=window.supabase.createClient(config.url,config.publishableKey);db.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY'){recovery=true;location.hash='account'}if(event==='SIGNED_OUT')recovery=false;setTimeout(()=>refreshSession().catch(e=>notify(errorText(e))),0)});refreshSession().catch(e=>notice(errorText(e)))}else{notice('Configuration requise : HelpNow V3 n’est pas encore relié à son projet Supabase. Aucun compte ou devis réel ne peut être créé pour le moment.');empty($('providers'),'Les professionnels apparaîtront après activation et validation de leur fiche.');for(const form of [$('authForm')])form.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);$('loginTab').disabled=$('signupTab').disabled=true}}
catch(e){notice('Impossible de démarrer la connexion à Supabase. Vérifiez la configuration.')}
let installPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null}else notify('Depuis votre navigateur, ouvrez le menu puis choisissez Ajouter à l’écran d’accueil. Sur iPhone : Safari → Partager.')};
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
