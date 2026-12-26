/* HelpNow: public company directory. No account data is transmitted, no results
   are stored in Supabase, no private address or officer details are displayed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HelpNowDirectory=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const codes={
 'Électricité':['43.21A','43.21G'],
 'Plomberie':['43.22A','43.22G'],
 'Ménage':['81.21Z','81.21Y'],
 'Bricolage':['43.39Z','43.35Y','43.32A','43.32G'],
 'Jardinage':['81.30Z','81.30Y'],
 'Déménagement':['49.42Z','49.42Y']
};
// Use the currently accepted NAF 2008 filter; keep NAF 2025 labels for later responses.
const currentCodes={'Électricité':['43.21A'],'Plomberie':['43.22A'],'Ménage':['81.21Z'],'Bricolage':['43.39Z','43.32A'],'Jardinage':['81.30Z'],'Déménagement':['49.42Z']};
const labels={
 '43.21A':'Installation électrique dans les locaux','43.21G':'Installation électrique dans les locaux','43.22A':'Installation d’eau et de gaz','43.22G':'Installation d’eau et de gaz','81.21Z':'Nettoyage courant des bâtiments','81.21Y':'Nettoyage courant des bâtiments','43.39Z':'Autres travaux de finition','43.35Y':'Autres travaux de finition','43.32A':'Menuiserie bois et PVC','43.32G':'Menuiserie bois et PVC','81.30Z':'Aménagement paysager','81.30Y':'Aménagement paysager','49.42Z':'Services de déménagement','49.42Y':'Services de déménagement'
};
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const departments=Object.fromEntries([
 ['01','Ain'],['02','Aisne'],['03','Allier'],['04','Alpes-de-Haute-Provence'],['05','Hautes-Alpes'],['06','Alpes-Maritimes'],['07','Ardèche'],['08','Ardennes'],['09','Ariège'],['10','Aube'],['11','Aude'],['12','Aveyron'],['13','Bouches-du-Rhône'],['14','Calvados'],['15','Cantal'],['16','Charente'],['17','Charente-Maritime'],['18','Cher'],['19','Corrèze'],['2A','Corse-du-Sud'],['2B','Haute-Corse'],['21','Côte-d’Or'],['22','Côtes-d’Armor'],['23','Creuse'],['24','Dordogne'],['25','Doubs'],['26','Drôme'],['27','Eure'],['28','Eure-et-Loir'],['29','Finistère'],['30','Gard'],['31','Haute-Garonne'],['32','Gers'],['33','Gironde'],['34','Hérault'],['35','Ille-et-Vilaine'],['36','Indre'],['37','Indre-et-Loire'],['38','Isère'],['39','Jura'],['40','Landes'],['41','Loir-et-Cher'],['42','Loire'],['43','Haute-Loire'],['44','Loire-Atlantique'],['45','Loiret'],['46','Lot'],['47','Lot-et-Garonne'],['48','Lozère'],['49','Maine-et-Loire'],['50','Manche'],['51','Marne'],['52','Haute-Marne'],['53','Mayenne'],['54','Meurthe-et-Moselle'],['55','Meuse'],['56','Morbihan'],['57','Moselle'],['58','Nièvre'],['59','Nord'],['60','Oise'],['61','Orne'],['62','Pas-de-Calais'],['63','Puy-de-Dôme'],['64','Pyrénées-Atlantiques'],['65','Hautes-Pyrénées'],['66','Pyrénées-Orientales'],['67','Bas-Rhin'],['68','Haut-Rhin'],['69','Rhône'],['70','Haute-Saône'],['71','Saône-et-Loire'],['72','Sarthe'],['73','Savoie'],['74','Haute-Savoie'],['75','Paris'],['76','Seine-Maritime'],['77','Seine-et-Marne'],['78','Yvelines'],['79','Deux-Sèvres'],['80','Somme'],['81','Tarn'],['82','Tarn-et-Garonne'],['83','Var'],['84','Vaucluse'],['85','Vendée'],['86','Vienne'],['87','Haute-Vienne'],['88','Vosges'],['89','Yonne'],['90','Territoire de Belfort'],['91','Essonne'],['92','Hauts-de-Seine'],['93','Seine-Saint-Denis'],['94','Val-de-Marne'],['95','Val-d’Oise'],['971','Guadeloupe'],['972','Martinique'],['973','Guyane'],['974','La Réunion'],['976','Mayotte'],['975','Saint-Pierre-et-Miquelon'],['977','Saint-Barthélemy'],['978','Saint-Martin'],['986','Wallis-et-Futuna'],['987','Polynésie française'],['988','Nouvelle-Calédonie']
].map(([code,name])=>[normal(name),code]));
const text=s=>typeof s==='string'?s.trim():'';
function parseLocation(value){
 const t=text(value);
 if(!t)return null;
 if(['france','france entiere','toute la france','national'].includes(normal(t)))return{kind:'national',value:'France entière'};
 if(Object.hasOwn(departments,normal(t)))return{kind:'department',value:departments[normal(t)]};
 if(/^[0-9]{5}$/.test(t))return{kind:'postal',value:t};
 if(/^(?:[0-9]{2}|97[1-8]|98[4-8]|2[AB])$/i.test(t))return{kind:'department',value:t.toUpperCase()};
 if(/^[\p{L}\s'’.-]{2,100}$/u.test(t))return{kind:'city',value:t};
 return null;
}
function makeParams(category,loc,page=1){
 if(!loc)throw new Error('Choisissez une commune, un code postal ou un département.');
 if(category&&!Object.hasOwn(codes,category))throw new Error('Catégorie inconnue.');
 const p=new URLSearchParams({activite_principale:(category?currentCodes[category]:Object.values(currentCodes).flat()).join(','),etat_administratif:'A',per_page:'20',page:String(Math.max(1,Math.trunc(page))),limite_matching_etablissements:'10'});
 if(loc.kind==='postal')p.set('code_postal',loc.value);
 else if(loc.kind==='department')p.set('departement',loc.value);
 else if(loc.kind==='city')p.set('q',loc.value);
 return p;
}
function locate(est,loc){
 const postcode=text(est.code_postal),city=text(est.libelle_commune),department=text(est.departement).toUpperCase();
 if(loc.kind==='national')return true;
 if(loc.kind==='postal')return postcode===loc.value;
 if(loc.kind==='department'){
  if(department)return department===loc.value;
  if(loc.value==='2A'||loc.value==='2B')return text(est.commune).toUpperCase().startsWith(loc.value);
  return postcode.startsWith(loc.value);
 }
 return normal(city)===normal(loc.value);
}
const isPublic=s=>!['P','N'].includes(String(s||'').toUpperCase());
function extract(data,category,loc){
 const valid=new Set(category?codes[category]:Object.values(codes).flat()),items=[],seen=new Set();
 for(const r of Array.isArray(data?.results)?data.results:[]){
  if(!r||r.etat_administratif!=='A'||!isPublic(r.statut_diffusion_unite_legale||r.statut_diffusion))continue;
  const siren=text(r.siren),name=text(r.nom_complet)||text(r.nom_raison_sociale);
  if(!/^\d{9}$/.test(siren)||!name||/prot[eé]g[eé]|non.diffus/i.test(name)||seen.has(siren))continue;
  const main=text(r.activite_principale).toUpperCase();
  if(!valid.has(main))continue;
  const establishments=[...(Array.isArray(r.matching_etablissements)?r.matching_etablissements:[]),r.siege].filter(Boolean);
  const local=establishments.find(e=>e.etat_administratif==='A'&&isPublic(e.statut_diffusion_etablissement||e.statut_diffusion)&&locate(e,loc)&&(!text(e.activite_principale)||valid.has(text(e.activite_principale).toUpperCase())));
  if(!local)continue;
  const city=text(local.libelle_commune),postcode=text(local.code_postal),siret=text(local.siret);
  if(!city||!/^\d{5}$/.test(postcode)||!/^\d{14}$/.test(siret))continue;
  seen.add(siren);items.push({siren,siret,name,city,postcode,activity:labels[main]||main,ape:main,allowInvitation:r.opposition_diffusion_commerciale===false});
 }
 return {items,totalPages:Math.max(1,Math.min(500,Number(data?.total_pages)||1))};
}
function url(category,loc,page){return 'https://recherche-entreprises.api.gouv.fr/search?'+makeParams(category,loc,page).toString()}
function companyUrl(item){return 'https://annuaire-entreprises.data.gouv.fr/entreprise/'+encodeURIComponent(item.siren)}
function contactUrl(item){return 'https://www.google.com/search?'+new URLSearchParams({q:item.name+' '+item.city+' '+item.postcode+' contact professionnel'}).toString()}
return{codes,parseLocation,makeParams,extract,url,companyUrl,contactUrl};
});
