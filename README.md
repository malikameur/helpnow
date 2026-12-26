# HelpNow — prototype PWA

Prototype front-end de validation, installable comme application web (PWA) sur navigateurs compatibles.

## Démarrer
Ouvrir `index.html` dans un navigateur pour tester l'interface. Pour l'installation PWA et le mode hors ligne, publier le dossier sur un hébergement HTTPS statique (par exemple GitHub Pages).

## Limites importantes
- Les profils de professionnels affichés sont fictifs et signalés comme tels.
- Les demandes et profils créés sont stockés uniquement dans le stockage local du navigateur (`localStorage`).
- Il n'y a pas encore de comptes sécurisés, de synchronisation multi-utilisateur, de géolocalisation réelle, de paiement, de réservation confirmée ni de notifications.
- Ne pas utiliser cette version pour traiter de vraies données personnelles ou des paiements.
- Avant un lancement public : backend sécurisé, authentification, modération, vérification des professionnels, CGU/CGV, politique de confidentialité, conformité RGPD, gestion des litiges et intégration de paiement marketplace.

## Fichiers
- `index.html` : interface et interactions locales
- `manifest.webmanifest` : métadonnées PWA
- `sw.js` : cache hors ligne de base
- `icon.svg` : icône
