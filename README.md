# Canicoif

Application web de gestion des rendez-vous pour salon de toilettage : agenda hebdomadaire,
fiches clients et animaux, historique des soins, statistiques. Données dans une base MongoDB
locale.

![Agenda de la semaine](docs/img/Canicoif-Accueil.png)

**Documentation d'utilisation : [`docs/`](docs/index.md)**

## Stack

React (Vite) + Express + MongoDB, authentification JWT. Distribuée en image Docker
(`mathmath350/canicoif`) ; [`docker-compose.yml`](docker-compose.yml) donne un déploiement type
(l'app exige `JWT_SECRET` dans l'environnement).

## Développement

```bash
make help   # commandes disponibles
make dev    # backend :8000 + frontend Vite :5173
```

Tests, sur des bases MongoDB jetables (`canicoif-…-test`) de `localhost:27017` :

```bash
cd backend && npm test                          # API
cd frontend && npm run build && cd ../e2e && npm install && npx playwright install chromium && npm test   # navigateur
```

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `JWT_SECRET` | obligatoire : `openssl rand -hex 32` |
| `MONGO_URI` | base MongoDB |
| `TRUST_PROXY` | adresses des reverse proxies dont `X-Forwarded-For` est accepté (défaut `192.168.100.180`, vide = aucun) |
| `TEST_BANNER` | `true` : bandeau « VERSION DE TEST » |
| `CLIENTS_LIMIT`, `ANIMAUX_LIMIT` | nombre maximal de résultats de recherche |

Les règles métier (jours, semaines, statistiques) sont calculées à l'heure de Paris, quel que soit le fuseau du serveur.
