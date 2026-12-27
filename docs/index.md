---
title: Présentation
description: Canicoif, application de gestion des rendez-vous d'un salon de toilettage
sidebar_position: 1
---

# Canicoif

Canicoif est une application web de gestion des rendez-vous pour un salon de toilettage :
agenda, fiches clients et animaux, historique des soins, rappels par SMS, statistiques. Elle s'utilise sur PC et sur téléphone.

Les données (clients, animaux, rendez-vous) restent dans une base MongoDB **locale**, hébergée
avec l'application. Seule exception, quand un fournisseur de SMS est branché : le numéro et le texte de chaque rappel lui
sont transmis (voir [Rappels SMS](./rappels-sms.md#confidentialité-rgpd)).

![Agenda de la semaine](./img/Canicoif-Accueil.png)

## Principes

- **Accès par navigateur**, après connexion avec un compte utilisateur (voir [Administration](./administration.md)).
- **Un animal appartient à un client** ; un client peut avoir plusieurs animaux.
- **Un rendez-vous est un créneau de l'agenda**, associé de préférence à un animal : il reprend alors
  l'activité et le tarif habituels, et affiche le nom de l'animal, celui du client et le comportement.
- **Rien ne se perd** : un client qui ne vient plus est *archivé*, un animal disparu est marqué *décédé*.
  Ils restent consultables mais sont masqués par défaut dans les recherches.

## Se repérer sur PC

| Zone | Contenu |
|---|---|
| Menu de gauche | **Agenda**, **Clients et animaux**, **Rappels SMS**, **Statistiques** (si autorisées) |
| Sous le menu | mini-calendrier (un clic affiche la semaine), **animaux récents** (derniers modifiés, un clic ouvre la fiche du client) |
| En bas à gauche | nom du compte et version (un clic ouvre **Mon compte**), réglages (administrateurs), déconnexion |

## Se repérer sur téléphone

![Agenda, rendez-vous et fiche client sur téléphone](./img/Canicoif-Telephone.png)

La barre du bas donne l'agenda, les clients, les animaux, les rappels et les statistiques. L'icône de personne, en haut de l'agenda, ouvre
**Mon compte**, la déconnexion et, pour les administrateurs, les paramètres.

### Installer l'application

- **Android (Chrome)** : menu ⋮, puis **Installer l'application** ou **Ajouter à l'écran d'accueil**.
- **iPhone (Safari)** : bouton de partage, puis **Sur l'écran d'accueil**.

L'application installée s'ouvre en plein écran. Elle a besoin du réseau : aucun client ni rendez-vous n'est gardé sur
l'appareil, et une page « Pas de connexion » s'affiche hors ligne.

## Si le réseau coupe

Un enregistrement qui échoue affiche un message et garde la saisie : il suffit de recommencer. Recommencer ne crée pas
de doublon. Quitter une page avec une saisie non enregistrée demande confirmation.

Un bandeau rouge **VERSION DE TEST** s'affiche en haut d'une instance de test : les données n'y sont pas celles du salon.

## Sommaire

- [Agenda et rendez-vous](./agenda.md)
- [Clients et animaux](./clients-animaux.md)
- [Recherche](./recherche.md)
- [Rappels SMS](./rappels-sms.md)
- [Statistiques](./statistiques.md)
- [Administration](./administration.md) : connexion, double authentification, utilisateurs, paramètres, journal
