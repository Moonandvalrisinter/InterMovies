# Intermovies

InterMovies est une bibliothèque cinéma conçue avec React, Vite et Electron. Elle utilise `electron/tmdb-credentials.local.json` pour son accès TMDB par défaut. L’interface ne permet pas aux utilisateurs de saisir ou remplacer des clés. Dans **Paramètres > Catalogue & TMDB**, ils peuvent voir l’état de la connexion et actualiser les titres populaires, notes, affiches et bannières.

Ce fichier local est ignoré par Git. La configuration Electron inclut toutefois les fichiers du dossier `electron` dans le paquet portable : les amis qui reçoivent l’application peuvent extraire le jeton. C’est adapté à une distribution privée où ce risque est accepté, mais pas à une application publique. Pour le développement, `INTERMOVIES_TMDB_ACCESS_TOKEN` (jeton Bearer TMDB) ou `INTERMOVIES_TMDB_API_KEY` (clé API v3) défini dans l’environnement du processus Electron remplace la configuration locale.

La lecture vidéo et les comptes ne sont pas connectés. Sans identifiants TMDB côté application, les visuels de démonstration sont chargés depuis Unsplash.

L’onglet **Paramètres > Apparence** propose des thèmes sombres prédéfinis ou personnalisés, des couleurs d’accent et de boutons, la densité et le format des affiches, leur arrondi, le style des titres, la saturation des visuels, les animations et l’ambiance cinéma. Ces préférences sont enregistrées localement.

## Développement

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
npm run app
```

Pour créer l’application portable Windows :

```sh
npm run dist
```

La liste personnelle est enregistrée localement dans le navigateur.
