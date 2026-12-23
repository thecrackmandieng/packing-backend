# Parking : API

API de gestion de parkings : places, véhicules, réservations et suivi de l'occupation en temps réel.

L'interface web est dans un dépôt séparé : [parking](https://github.com/thecrackmandieng/parking).

## Fonctionnalités

- Inscription et connexion, mots de passe hachés avec bcrypt
- Gestion des parkings (avec image), des places et des véhicules
- Création et annulation de réservations
- Entrées et sorties de véhicules, diffusées en temps réel avec Socket.IO
- Statistiques d'occupation et réservations de la semaine

## Technique

Node.js, Express 5, MongoDB (Mongoose), Socket.IO, Multer

## Lancer le projet

Prérequis : Node.js et MongoDB en local, sur le port 27017.

```bash
npm ci
npm run serve
```

L'API est disponible sur http://localhost:3000.

## Routes principales

| Préfixe | Rôle |
|---|---|
| `/api/auth` | Inscription, connexion, déconnexion |
| `/api/parking` | Parkings et places disponibles |
| `/api/place` | Places d'un parking |
| `/api/car` | Véhicules |
| `/api/reservation` | Réservations |
| `/api/sensor` | Entrées (`/entry`) et sorties (`/exit`) de véhicules |
| `/api/dashboard` | Statistiques |

## Événements Socket.IO

`carEntry` et `carExit` signalent l'arrivée et le départ d'un véhicule.

## Limites connues

- La clé JWT et l'adresse de MongoDB sont écrites dans le code, et les routes ne vérifient pas encore le jeton : ne pas déployer en l'état.
- La lecture directe d'un Arduino par le port série est présente dans `server.js`, mais désactivée.
