---
title: Rappels SMS
description: Rappel des rendez-vous par SMS, automatique ou à la demande, et règles de confidentialité
sidebar_position: 5
---

# Rappels SMS

Un SMS rappelle au client son rendez-vous. Il part **automatiquement** la veille, ou **à la demande**.

:::caution Envois simulés
Tant qu'aucun fournisseur de SMS n'est configuré, l'application affiche **Envois simulés** : tout fonctionne à l'écran,
mais **aucun SMS ne part**. Les envois réels passent par OVHcloud (réglage du serveur, décrit dans le `README.md`).
:::

![Rappels du lendemain](./img/Canicoif-Rappels.png)

## Mode de chaque client

Sur la fiche client, carte **Rappels SMS** :

| Mode | Effet |
|---|---|
| **Automatique** | le rappel part la veille, à l'heure des paramètres |
| **À la demande** (par défaut) | le rappel attend dans la page **Rappels SMS**, un clic l'envoie |
| **Jamais** | aucun rappel, même à la demande : à choisir quand un client le refuse |

La carte indique aussi si le mobile est valide, et liste les rappels envoyés depuis 12 mois. Seuls les mobiles français
(06 et 07) reçoivent des rappels.

## Page Rappels SMS

Elle montre les rendez-vous du prochain jour ouvré. Les flèches changent de jour.

- Les rappels **à envoyer** sont déjà cochés : **Envoyer la sélection** les envoie ensemble.
- **Envoyer maintenant** avance un rappel automatique ; il ne repartira pas à l'heure prévue.
- **Renvoyer** envoie un second SMS, après confirmation.

| État | Signification |
|---|---|
| Prévu à 15:00 | partira tout seul |
| À envoyer | attend un clic |
| Envoyé, Reçu | parti ; « Reçu » quand le fournisseur le confirme |
| Envoyé pour 10:45 | le rendez-vous a changé d'heure **après** l'envoi : renvoyer le rappel si besoin |
| Échec | refusé par le fournisseur, la raison est affichée : **Réessayer** |
| Non joignable | pas de mobile, ou numéro non valide : l'ajouter ou appeler |
| Ne veut pas de SMS | client en mode **Jamais** |

L'état et le bouton d'envoi sont aussi dans le rendez-vous ouvert depuis l'agenda. Dans la semaine, une bulle signale un
rappel envoyé ou prévu ; sur téléphone, les étiquettes sont **Prévenu** et **Sans mobile**.

## Règles d'envoi

- **Un seul SMS par client et par jour**, même pour plusieurs animaux : il donne l'heure du premier rendez-vous.
- Rendez-vous **supprimé** ou **passé**, animal **décédé** : rien ne part.
- Rendez-vous **déplacé à un autre jour** : un nouveau rappel est prévu pour ce jour.
- Rendez-vous **du lundi** : rappel le vendredi (ou le dimanche, au choix dans les paramètres).
- Rendez-vous pris **après l'heure d'envoi** pour le lendemain : rien ne part tout seul, le rappel reste **à envoyer**.
- Un échec n'est jamais réessayé tout seul.
- Si l'application est arrêtée à l'heure d'envoi, les rappels partent à son retour dans les 10 minutes. Après une coupure
  plus longue ou une restauration de sauvegarde, rien ne part tout seul ce jour-là, pour ne pas prévenir les clients deux
  fois : les rappels restent **à envoyer**.

## Paramètres (admin)

**Paramètres** → **Rappels SMS** :

| Paramètre | Effet | Au départ |
|---|---|---|
| Envoi automatique | coupe tous les envois automatiques ; l'envoi à la demande reste possible | désactivé |
| Heure d'envoi | la veille, heure de Paris, entre 8:00 et 20:00 | 15:00 |
| Rendez-vous du lundi | rappel le vendredi ou le dimanche | vendredi |
| Mode des nouveaux clients | modifiable ensuite sur chaque fiche | à la demande |
| Plafond mensuel | nombre de SMS au-delà duquel plus rien ne part ; un bandeau prévient l'administrateur | 150 |
| Message | texte, avec les champs `{animal}`, `{jour}`, `{date}`, `{heure}`, `{telephone}` et `{salon}` | |

L'aperçu donne le nombre de SMS facturés. Un SMS contient 160 caractères ; ê, ç, û ou un emoji feraient tomber cette limite
à 70 : ils sont remplacés (ê devient e) ou retirés.

Le **téléphone du salon** (section **Salon et horaires**) doit être renseigné si le message le contient.

## Envoi par OVHcloud

- Les SMS sont débités du pack acheté chez OVHcloud : une fois le pack vide, les envois échouent.
- Le client **ne peut pas répondre** à un expéditeur nominatif : laisser le téléphone du salon (`{telephone}`) dans le
  message.
- Un SMS qui n'a pas pu être remis dans les 12 heures est abandonné.

## Confidentialité (RGPD)

- **Ce qui sort de l'application** : pour chaque rappel, le numéro de mobile et le texte du message sont transmis au
  fournisseur de SMS (OVHcloud). Rien d'autre : ni adresse, ni commentaire, ni historique.
- **Informer les clients**, par exemple par une affichette et à la prise du numéro : « Votre numéro sert à vous rappeler
  vos rendez-vous par SMS. Vous pouvez le refuser à tout moment, auprès du salon. »
- **Refus** : passer le client en mode **Jamais**.
- **Usage** : rappels de rendez-vous seulement. Un SMS publicitaire demanderait l'accord préalable du client.
- **Conservation** : les rappels envoyés (numéro, texte, état) sont effacés 12 mois après le dernier envoi, et aussitôt si le
  client est supprimé.
- **Sous-traitance** : le contrat avec le fournisseur doit contenir les clauses de l'article 28 du RGPD (la plupart les
  publient sous le nom « DPA »), et le traitement figurer dans le registre du salon.
