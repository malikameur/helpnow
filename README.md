# HelpNow V2 — bêta connectée

Le dossier est une mise à niveau du prototype HelpNow V1. Il conserve son principe PWA et son hébergement statique. Aucune inscription payante, aucun paiement ni commission ne sont activés. Les anciens profils et demandes fictifs de la V1 ne sont pas importés.

## 1. Projet Supabase déjà créé et connecté
La base HelpNow a été créée dans la région européenne eu-west-3, au coût annoncé de 0 par mois. Le schéma a été appliqué et les tests SQL d'isolation et de transitions de devis ont réussi avec des données synthétiques annulées.
**Ne pas réexécuter schema.sql.** Le fichier config.js contient uniquement la clé publique et l'URL de ce projet.

Dans Supabase > Authentication > URL Configuration, mettre comme Site URL : https://malikameur.github.io/helpnow/ et l'ajouter aux Redirect URLs autorisées. Conserver la confirmation d'adresse e-mail.

## 2. Déploiement sur le dépôt existant
1. Décompresser ce ZIP (les fichiers sont déjà configurés).
2. Aller sur https://github.com/malikameur/helpnow/upload/main. Sélectionner directement tous les fichiers du dossier (pas le ZIP, pas le dossier parent), puis Commit changes. Les fichiers V1 correspondants sont remplacés. Vérifier la branche main et GitHub Pages.
3. Attendre le déploiement puis ouvrir https://malikameur.github.io/helpnow/ dans Chrome. Rafraîchir. Le cache PWA V1 sera remplacé lors de la mise à jour ; si besoin recharger et fermer/rouvrir l'application.

## 3. Bêta privée et validation des comptes
Le service e-mail fourni par défaut par Supabase n'envoie qu'aux adresses des membres de l'équipe de projet et son quota est faible. Pour tester avec deux comptes distincts sans service SMTP tiers, le responsable peut créer manuellement deux utilisateurs confirmés dans Authentication > Users (adresses de test qu'il contrôle, mots de passe distincts). Le déclencheur SQL crée par défaut un profil client. Dans Table Editor > profiles, modifier le champ role de l'un en pro (opération administrateur uniquement). Ne pas désactiver la confirmation e-mail pour ouvrir au public.

- Se connecter au compte pro, remplir la fiche puis enregistrer.
- Dans Table Editor > providers, vérifier les informations, puis mettre approved=true pour **cette fiche test uniquement**. Cela la rend visible. Toute modification de fiche réinitialise approved=false.
- Se connecter depuis un autre navigateur au compte client, rechercher la commune, demander un devis.
- Depuis le compte pro, actualiser les demandes, répondre avec une proposition TTC.
- Depuis le compte client, actualiser et accepter/refuser. Aucun paiement ni réservation juridiquement ferme.
- Tester avec un troisième compte : il ne doit jamais pouvoir lire ni modifier les demandes d'autres utilisateurs. Vérifier également l'accès anonyme, l'interdiction de changer de rôle et de s'auto-approuver.
- Ne pas utiliser de vrais noms de clients, coordonnées privées, adresse précise ou autres données sensibles pendant la bêta.

Pour un lancement public avec inscription e-mail réellement accessible à tous, configurer un SMTP adapté (un quota gratuit peut suffire pour un petit test) ou un fournisseur OAuth, et effectuer les tests end-to-end. Les réinitialisations de mot de passe dépendent également de l'e-mail. Ne pas ajouter de compte de test au rôle administrateur Supabase pour contourner cette restriction.

## 4. Données et droits
- RLS sur les trois tables : profils privés, fiches approuvées publiques, demandes visibles uniquement aux parties.
- Profils professionnel/particulier distincts via le rôle initial, non modifiable depuis l'application.
- Validation manuelle des professionnels, transitions de devis atomiques et autorisées par la base, cache hors ligne limité aux fichiers statiques.
- Pas de géolocalisation GPS : recherche commune/code postal. Pas de messagerie libre, notifications e-mail, avis, fichiers ni paiement. Actualiser pour récupérer les changements.
- Les mots de passe sont gérés par Supabase Auth ; le front ne stocke pas de mot de passe.
- Aucun vrai devis ne doit être traité avant les vérifications de sécurité et confidentialité. Tester la configuration sur un projet neuf avant d'utiliser une base existante. Supabase Free peut mettre les projets peu actifs en pause.
- Avant exploitation réelle : vérification des professionnels, modération et signalement, procédure de suppression des comptes/données, conservation et sauvegardes, sécurité revue, CGU et confidentialité adaptées, antispam, hébergement autorisant l'activité commerciale. GitHub Pages est réservé ici au prototype : ne pas l'utiliser comme hébergement d'une marketplace commerciale.
- Les stores Google Play/App Store nécessitent une étape distincte et leurs comptes développeurs ne sont pas gratuits.

## Fichiers
- index.html, style.css, app.js, config.js : application web.
- schema.sql : tables, droits d'accès, actions autorisées.
- sw.js, manifest.webmanifest, icon.svg : installation PWA.
- README.md : ce guide.

Documentation : https://supabase.com/docs/guides/auth/auth-smtp ; https://supabase.com/docs/guides/database/secure-data ; https://supabase.com/pricing ; https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
