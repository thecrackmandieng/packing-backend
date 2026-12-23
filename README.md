# Parking : API

API de gestion de parkings : places, véhicules, réservations et suivi de l'occupation en temps réel.

L'interface web est dans un dépôt séparé : [parking](https://github.com/thecrackmandieng/parking).

## Fonctionnalités

- Inscription et connexion par jeton JWT, mots de passe hachés avec bcrypt
- Deux rôles : client et administrateur
- Gestion des parkings (avec image), des places et des véhicules
- Réservation sur un créneau, refusée si le parking est complet, et annulation
- Entrées et sorties de véhicules, diffusées en temps réel avec Socket.IO
- Statistiques d'occupation et réservations de la semaine

## Technique

Node.js, Express 5, MongoDB (Mongoose), Socket.IO, Multer

## Lancer le projet

Prérequis : Node.js et MongoDB.

```bash
npm ci
cp .env.example .env   # puis renseigner JWT_SECRET
npm run serve
```

L'API est disponible sur http://localhost:3000.

Pour créer le premier administrateur, inscrire un compte, puis :

```bash
npm run promote-admin -- adresse@exemple.com
```

## Tests

`npm test` lance les tests d'intégration sur une base séparée, `parkingDB_test`, vidée à chaque exécution.

## Routes principales

| Préfixe | Rôle | Accès |
|---|---|---|
| `/api/auth` | Inscription, connexion, déconnexion | Public |
| `/api/parking` | Parkings et places disponibles | Lecture : connecté ; modification : administrateur |
| `/api/place` | Places d'un parking | Administrateur |
| `/api/car` | Véhicules | Ajout : connecté ; liste et suppression : administrateur |
| `/api/reservation` | Réservations | Client : les siennes ; administrateur : toutes |
| `/api/sensor` | Entrées (`/entry`) et sorties (`/exit`) de véhicules | En-tête `x-sensor-key` |
| `/api/dashboard` | Statistiques | Administrateur |

## Événements Socket.IO

`carEntry` et `carExit` signalent l'arrivée et le départ d'un véhicule. La connexion demande un jeton administrateur (`auth.token`).

## Limites connues

- Deux réservations envoyées au même instant pour la dernière place peuvent être acceptées toutes les deux.
- Le nombre de tentatives de connexion n'est pas limité.
- La lecture directe d'un Arduino par le port série est présente dans `server.js`, mais désactivée.
