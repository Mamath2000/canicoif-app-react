---
title: Administration
description: Connexion, sécurité du compte, utilisateurs, paramètres et journal
sidebar_position: 7
---

# Administration

## Connexion

- Connexion par nom d'utilisateur (majuscules/minuscules indifférentes) et mot de passe.
- Si le compte a activé la **double authentification**, un code à 6 chiffres est ensuite demandé, sauf sur un appareil
  de confiance.
- **Utiliser l'empreinte ou une clé** connecte sans mot de passe, quand une clé d'accès a été ajoutée au compte.
- La session dure **12 heures**, puis l'application redemande la connexion.
- Déconnexion : icône en bas du menu sur PC, bouton de la page **Mon compte** sur téléphone.
- Après trop d'essais ratés, la connexion est refusée pendant 15 minutes au plus ; le message indique le délai.

## Sécurité du compte

Page **Mon compte**, pour chaque utilisateur : clic sur son nom en bas du menu, ou icône de personne en haut de l'agenda
sur téléphone. Le mot de passe est redemandé avant d'activer ou de
désactiver une protection.

### Double authentification

Facultative, mais conseillée : un mot de passe volé ne suffit plus pour se connecter.

1. **Activer**, puis scanner le QR code avec une application d'authentification (Google Authenticator, Aegis,
   Bitwarden…).
2. Saisir le code à 6 chiffres affiché par cette application.
3. Noter les **10 codes de secours**, affichés une seule fois. Chacun remplace une fois le code du téléphone.

À la connexion, après le code, l'application demande s'il faut **faire confiance à cet appareil**. **Oui** évite de
ressaisir le code pendant 30 jours (durée réglable par l'administrateur). Répondre **Non** sur un appareil partagé.

Téléphone perdu : utiliser un code de secours, ou demander à l'administrateur de réinitialiser la double
authentification.

### Clés d'accès

**Ajouter une clé** enregistre l'empreinte, le visage ou le code de l'appareil. Une clé n'est valable que pour
l'adresse de l'application où elle a été créée.

### Appareils et sessions

La même page liste les appareils de confiance et les sessions ouvertes, avec un bouton **Retirer**. À utiliser
aussitôt si un appareil est perdu.

## Rôles

| Rôle | Droits |
|---|---|
| `user` | agenda, clients, animaux, recherche, rappels SMS, statistiques (si autorisées) |
| `admin` | idem + **Paramètres** (icône de réglages) : salon, rappels SMS, utilisateurs, sécurité, journal |

## Gestion des utilisateurs (admin)

**Paramètres** → **Utilisateurs** :

- **Créer** un utilisateur : nom d'utilisateur, nom affiché (facultatif), mot de passe (12 caractères au moins), rôle ;
- **Modifier le nom** : change le **nom affiché** en bas du menu et dans **Mon compte**. S'il est vide, le nom
  d'utilisateur est affiché. La connexion et le journal utilisent toujours le nom d'utilisateur ;
- **Statistiques** : case qui affiche ou masque les [statistiques](./statistiques.md) pour ce compte, administrateurs
  compris ; décochée pour un nouveau compte ;
- **Supprimer** un utilisateur (avec confirmation) : il est déconnecté aussitôt ;
- **Réinitialiser un mot de passe** : voir ci-dessous.

Le compte `admin` ne peut être ni supprimé ni réinitialisé depuis cet écran : son mot de passe se
régénère côté serveur (opération d'exploitation).

- **Réinit. 2FA** : quand un utilisateur a perdu son téléphone et ses codes de secours. Il se reconnecte avec son seul
  mot de passe ; ses clés d'accès, appareils de confiance et sessions sont supprimés.

Une étiquette **2FA** ou **Sans 2FA** montre quels comptes l'ont activée.

### Mot de passe oublié

1. L'administrateur clique sur **Réinit. mot de passe** en face de l'utilisateur : un **code
   temporaire à 8 chiffres** s'affiche (une seule fois) et le compte porte l'étiquette « Réinitialisation en attente ».
2. Il transmet ce code à l'utilisateur. Le code est valable **24 heures**, pour **une seule connexion**, et
   s'annule après 5 essais ratés : dans ces cas, l'administrateur en génère un nouveau.
3. L'utilisateur se connecte avec son nom et **le code à la place du mot de passe**.
4. L'application lui demande aussitôt de choisir un nouveau mot de passe (12 caractères au moins), dans les
   15 minutes ; il n'a accès à rien d'autre avant. Dès l'étape 1, son ancien mot de passe ne fonctionne plus et
   ses sessions ouvertes sont fermées.

## Paramètres de l'application (admin)

| Paramètre | Effet |
|---|---|
| Nom et téléphone du salon | section **Salon et horaires**. Les horaires du salon y sont affichés pour information : ils ne se modifient pas ici et ne limitent pas l'agenda |
| Rappels SMS | section **Rappels SMS**, voir [Rappels SMS](./rappels-sms.md#paramètres-admin) |
| Double authentification obligatoire | section **Sécurité** : plus personne ne peut la désactiver, et un nouveau compte doit l'activer à sa première connexion. Possible seulement quand tous les comptes l'ont activée |
| Confiance d'un appareil | section **Sécurité** : nombre de jours sans ressaisir le code, de 1 à 90 (30 par défaut) ; s'applique aussi aux appareils déjà enregistrés |

## Journal (admin)

**Paramètres** → **Journal** : connexions, échecs, créations, modifications, suppressions et rappels SMS, avec la date, le compte et
l'adresse. Les valeurs saisies n'y figurent pas, seulement le nom des champs modifiés. Conservation : 12 mois.
