# Canicoif

Application web de gestion des rendez-vous pour salon de toilettage : agenda hebdomadaire,
fiches clients et animaux, historique des soins, statistiques, sur PC et téléphone. Données dans une base
MongoDB locale.

![Agenda de la semaine](docs/img/Canicoif-Accueil.png)

**Documentation d'utilisation : [`docs/`](docs/index.md)**

## Stack

React (TypeScript, Vite, MUI) + Express + MongoDB, sessions en base et double authentification. Distribuée en image Docker
(`mathmath350/canicoif`) ; [`docker-compose.yml`](docker-compose.yml) donne un déploiement type
(secret `TOTP_ENC_KEY` à fournir dans `canicoif.env`).

## Développement

```bash
make help   # commandes disponibles
make dev    # backend :8000 + frontend Vite :5173
```

Tests, sur des bases MongoDB jetables (`canicoif-…-test`) de `localhost:27017` :

```bash
cd backend && npm test                          # API
cd frontend && npm test && npm run lint         # front
cd frontend && npm run build && cd ../e2e && npm install && npx playwright install chromium && npm test   # navigateur
```

Les clés d'accès et l'installation sur téléphone demandent HTTPS ou `localhost`. Pour essayer une instance de
développement distante : `ssh -L 5173:localhost:5173 <serveur>`, puis `http://localhost:5173`.

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `TOTP_ENC_KEY` | chiffre les secrets de double authentification : `openssl rand -hex 32`. Sans elle, la 2FA n'est pas proposée ; dès qu'un compte l'a activée, l'app refuse de démarrer sans cette clé. À sauvegarder |
| `APP_ORIGIN` | adresse de l'app dans le navigateur (`https://…`), à laquelle les clés d'accès sont liées. Vide : pas de clés d'accès |
| `COOKIE_SECURE` | `false` : accepte une connexion en HTTP simple, **pour le développement seulement** |
| `MONGO_URI` | base MongoDB |
| `TRUST_PROXY` | adresses des reverse proxies dont `X-Forwarded-For` est accepté (défaut `192.168.100.180`, vide = aucun) |
| `TEST_BANNER` | `true` : bandeau « VERSION DE TEST » |
| `CLIENTS_LIMIT`, `ANIMAUX_LIMIT` | nombre maximal de résultats de recherche |

Les règles métier (jours, semaines, statistiques) sont calculées à l'heure de Paris, quel que soit le fuseau du serveur.

## Passage de la 2.2 à la 3.0

Aucune migration : démarrer la 3.0 sur la même base. L'interface est nouvelle, le serveur et les données sont les mêmes.
Retour arrière : redémarrer l'image 2.2.x sur la même base.

## Passage de la 2.1 à la 2.2

1. Sauvegarder la base, puis ajouter `TOTP_ENC_KEY` à `canicoif.env` et `APP_ORIGIN` à l'environnement. Garder
   `JWT_SECRET` : il ne sert plus, sauf en cas de retour à la 2.1.
2. Démarrer la 2.2. Les mots de passe ne changent pas ; chacun se reconnecte une fois.
3. **L'application ne s'utilise plus que par son adresse HTTPS** (ou `localhost`) : en HTTP simple, le navigateur
   refuse le cookie de session.
4. Chaque utilisateur active sa double authentification depuis **Sécurité**, quand il le souhaite.
5. Quand tous les comptes l'ont activée, l'admin peut la rendre obligatoire dans **Paramètres**.

Retour arrière : redémarrer l'image 2.1.x sur la même base. Les champs et collections de la 2.2 sont ignorés, la
connexion redevient par mot de passe seul.
