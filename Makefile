# Canicoif - Makefile
MONGO_CONTAINER ?= mongodb
# Production : conteneur "mongo" du CT Proxmox 174 (PROD_SSH = nœud qui héberge le CT)
PROD_SSH ?= pve2.lo
PROD_CT ?= 174
# Compte admin lu dans l'environnement du conteneur mongo ; vide tant que la base est sans authentification
PROD_AUTH = \$${MONGO_INITDB_ROOT_USERNAME:+-u \$$MONGO_INITDB_ROOT_USERNAME -p \$$MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase admin}

HOMELAB ?= $(HOME)/homelab
PILOT_DIR = $(HOMELAB)/sites/canicoif/canicoif-app
PREPROD_REFRESH = $(PILOT_DIR)/scripts/preprod-refresh.sh

.PHONY: deploy db-pull preprod-refresh version-minor version-major help install dev prod admin-pwd docker-build docker-up check setup-env start-mongo stop-mongo clean quick-start

help:
	@echo "🐕 Canicoif - Application de gestion de RDV pour Salon de Toilétage"
	@echo ""
	@echo "⚡ COMMANDES PRINCIPALES:"
	@echo "  make quick-start    - Installation et démarrage complet"
	@echo "  make install        - Installer les dépendances"
	@echo "  make dev            - Lancer en mode développement"
	@echo "  make prod           - Lancer en mode production"
	@echo "  make admin-pwd      - Générer mot de passe admin"
	@echo ""
	@echo "🔧 CONFIGURATION:"
	@echo "  make check          - Vérifier la configuration"
	@echo "  make setup-env      - Créer fichier .env"
	@echo "  make start-mongo    - Démarrer MongoDB"
	@echo "  make stop-mongo     - Arrêter MongoDB"
	@echo "  make db-pull        - Remplacer la base locale par celle de production"
	@echo "  make preprod-refresh - Remplacer la base de préprod par celle de production"
	@echo ""
	@echo "🐳 DOCKER:"
	@echo "  make docker-build   - Construire image Docker"
	@echo "  make docker-up      - Lancer avec Docker Compose"
	@echo "  make version-minor  - Prochaine image en version mineure (3.2.4 → 3.3.0)"
	@echo "  make version-major  - Prochaine image en version majeure (3.2.4 → 4.0.0)"
	@echo "  make deploy         - Déployer une image publiée en production (VERSION=x.y.z, demandée si absente)"
	@echo ""
	@echo "🧹 MAINTENANCE:"
	@echo "  make clean          - Nettoyer fichiers temporaires"

install:
	@echo "🔧 Installation des dépendances..."
	@cd backend && npm install
	@cd frontend && npm install
	@echo "✅ Installation terminée!"

dev: check
	@echo "🚀 Lancement en mode développement..."
	@echo "Frontend: http://localhost:5173"
	@echo "Backend: http://localhost:8000"
	@echo "Appuyez sur Ctrl+C pour arrêter"
	@echo ""
	@(cd backend && npx nodemon server.js) & \
	(cd frontend && npm run dev) & \
	wait

prod: check
	@echo "🏗️ Build et lancement en mode production..."
	@cd frontend && npm run build
	@echo "Application: http://localhost:8000"
	@cd backend && npm start

admin-pwd: check
	@echo "🔑 Génération du mot de passe administrateur..."
	@cd backend && node initAdmin.js

docker-build:
	@echo "🐳 Construction de l'image Docker..."
	@if [ -f "./build-docker-image.sh" ]; then \
		chmod +x ./build-docker-image.sh && ./build-docker-image.sh; \
	else \
		docker build -t canicoif-app .; \
	fi
	@echo "✅ Image Docker construite!"

# Version de la prochaine image, lue par docker-build dans frontend/package.json (docker-build passe ensuite au patch suivant).
# Ni commit, ni tag git, ni publication.
version-minor version-major:
	@cd frontend && old=$$(node -p "require('./package.json').version") && \
	npm version $(@:version-%=%) --no-git-tag-version >/dev/null && \
	echo "🏷️  Version $$old → $$(node -p "require('./package.json').version") (publiée au prochain make docker-build)"

# Cible du hub homelab : confirmation, dump de sécurité, changement du tag sur le CT de production, attente du healthcheck.
# Déploie une image déjà publiée (make docker-build) ; ne construit rien.
deploy:
	@[ -f "$(PILOT_DIR)/Makefile" ] || { echo "❌ $(PILOT_DIR) introuvable (HOMELAB=<dossier du hub>)"; exit 1; }
	@$(MAKE) --no-print-directory -C "$(PILOT_DIR)" deploy VERSION="$(VERSION)"

docker-up:
	@echo "🐳 Lancement avec Docker Compose..."
	@if [ -f "./build-and-up.sh" ]; then \
		chmod +x ./build-and-up.sh && ./build-and-up.sh; \
	else \
		docker compose up --build; \
	fi

check:
	@echo "🔍 Vérification de la configuration..."
	
	@echo "📦 Vérification des dépendances système..."
	@command -v node >/dev/null 2>&1 || { echo "❌ Node.js n'est pas installé"; exit 1; }
	@command -v npm >/dev/null 2>&1 || { echo "❌ npm n'est pas installé"; exit 1; }
	@command -v docker >/dev/null 2>&1 || { echo "⚠️ Docker n'est pas installé (optionnel)"; }
	@echo "✅ Node.js: $$(node --version)"
	@echo "✅ npm: $$(npm --version)"
	@if command -v docker >/dev/null 2>&1; then \
		echo "✅ Docker: $$(docker --version)"; \
	fi
	@echo "📝 Vérification du fichier .env..."
	@if [ ! -f "backend/.env" ]; then \
		echo "❌ Fichier .env manquant dans backend/"; \
		echo "Créez le fichier avec : make setup-env"; \
		exit 1; \
	fi
	@if ! grep -q "MONGO_URI" "backend/.env"; then \
		echo "❌ Variable MONGO_URI manquante dans .env"; \
		exit 1; \
	fi
	@echo "✅ Fichier .env présent et valide"
	
	@echo "🍃 Vérification de la connexion MongoDB..."
	@[ -d backend/node_modules ] || { echo "❌ Dépendances manquantes : make install"; exit 1; }
	@cd backend && node -e "require('dotenv').config(); require('mongoose').connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 3000 }).then((m) => m.disconnect()).catch((e) => { console.error(e.message); process.exit(1); })" || { \
		echo "❌ Impossible de se connecter à MongoDB (MONGO_URI de backend/.env)"; \
		echo "Démarrez MongoDB avec: make start-mongo"; \
		exit 1; \
	}
	@echo "✅ MongoDB répond correctement"
	
	@echo "✅ Toutes les vérifications sont passées!"

setup-env:
	@echo "📝 Création du fichier .env..."
	@if [ ! -f "backend/.env" ]; then \
		echo "MONGO_URI=mongodb://localhost:27017/canicoif" > backend/.env; \
		echo "TOTP_ENC_KEY=$$(openssl rand -hex 32)" >> backend/.env; \
		echo "APP_ORIGIN=http://localhost:5173" >> backend/.env; \
		echo "COOKIE_SECURE=false" >> backend/.env; \
		echo "NODE_ENV=development" >> backend/.env; \
		echo "PORT=8000" >> backend/.env; \
		echo "✅ Fichier .env créé dans backend/"; \
		echo "Modifiez MONGO_URI si nécessaire"; \
	else \
		echo "⚠️ Fichier .env existe déjà"; \
	fi

start-mongo:
	@echo "🚀 Démarrage de MongoDB (conteneur $(MONGO_CONTAINER))..."
	@docker start $(MONGO_CONTAINER) >/dev/null 2>&1 || \
		docker run -d --name $(MONGO_CONTAINER) -p 27017:27017 -v $(MONGO_CONTAINER)-data:/data/db mongo:8 >/dev/null
	@echo "✅ MongoDB démarré!"

stop-mongo:
	@echo "🛑 Arrêt de MongoDB..."
	@docker stop $(MONGO_CONTAINER) >/dev/null
	@echo "✅ MongoDB arrêté!"

# Le dump est vérifié avant de toucher à la base locale, et reste dans backup/. La double authentification, les clés
# d'accès et les sessions de la copie sont supprimées : la TOTP_ENC_KEY locale ne déchiffre pas celles de production.
# Les numéros sont d'abord migrés (normalize-phones), puis les contacts neutralisés : mobiles remplacés par
# DB_PULL_MOBILE (backend/.env), fixes et e-mails supprimés. Si une de ces étapes échoue, la base locale est supprimée.
db-pull:
	@set -e; umask 077; \
	db=$$(cd backend && node -e "require('dotenv').config({ quiet: true }); console.log(new URL(process.env.MONGO_URI).pathname.slice(1))"); \
	[ -n "$$db" ] || { echo "❌ Pas de nom de base dans MONGO_URI"; exit 1; }; \
	mobile=$$(cd backend && node -e "require('dotenv').config({ quiet: true }); const p = require('./utils/phone'); const v = process.env.DB_PULL_MOBILE || ''; if (p.phoneKind(v) === 'mobile') console.log(p.toE164(v))"); \
	[ -n "$$mobile" ] || { echo "❌ DB_PULL_MOBILE absent de backend/.env, ou pas un mobile français (06/07)"; exit 1; }; \
	mkdir -p backup;dump=backup/prod-$$(date +%Y%m%d-%H%M%S).archive.gz; \
	echo "⬇️  Dump de la production (ct-$(PROD_CT) via $(PROD_SSH)) dans $$dump..."; \
	ssh $(PROD_SSH) "pct exec $(PROD_CT) -- docker exec mongo sh -c 'mongodump --quiet $(PROD_AUTH) --db canicoif --archive --gzip'" > "$$dump"; \
	gzip -t "$$dump"; \
	echo "♻️  Remplacement de la base locale $$db..."; \
	docker exec $(MONGO_CONTAINER) mongosh --quiet "$$db" --eval 'db.dropDatabase()' >/dev/null; \
	trap 'docker exec $(MONGO_CONTAINER) mongosh --quiet "$$db" --eval "db.dropDatabase()" >/dev/null; echo "❌ Échec : base $$db supprimée"' EXIT; \
	docker exec -i $(MONGO_CONTAINER) mongorestore --quiet --archive --gzip --nsFrom 'canicoif.*' --nsTo "$$db.*" < "$$dump"; \
	echo "📞 Migration des numéros..."; \
	(cd backend && node scripts/normalize-phones.js --apply); \
	echo "🕶️  Neutralisation des contacts des clients..."; \
	docker exec -e MOBILE="$$mobile" $(MONGO_CONTAINER) mongosh --quiet "$$db" --eval "$$(cat scripts/sanitize-copy.js)" >/dev/null; \
	trap - EXIT; \
	echo "✅ Base $$db à jour (comptes et mots de passe de production, sans double authentification, contacts neutralisés)"

# Script du hub homelab (il pilote les CT Proxmox) ; contacts neutralisés comme pour db-pull
preprod-refresh:
	@[ -x "$(PREPROD_REFRESH)" ] || { echo "❌ $(PREPROD_REFRESH) introuvable (HOMELAB=<dossier du hub>)"; exit 1; }
	@APP_SRC="$(CURDIR)" "$(PREPROD_REFRESH)"

clean:
	@echo "🧹 Nettoyage..."
	@rm -rf backend/node_modules 2>/dev/null || true
	@rm -rf frontend/node_modules 2>/dev/null || true
	@rm -rf frontend/dist 2>/dev/null || true
	@echo "✅ Nettoyage terminé!"

quick-start: install setup-env start-mongo admin-pwd dev
