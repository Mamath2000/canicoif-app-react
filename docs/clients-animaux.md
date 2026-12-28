---
title: Clients et animaux
description: Fiches clients, animaux et historique des rendez-vous
sidebar_position: 3
---

# Clients et animaux

## Fiche client

Ouverte depuis la [recherche](./recherche.md), un rendez-vous ou les animaux récents.

![Fiche client](./img/Canicoif-ficheClient.png)

| Champ | Remarque |
|---|---|
| Nom | **obligatoire** |
| Prénom, Rue, Code postal, Ville | |
| Mobile, Téléphone fixe | espaces, points et tirets acceptés, retirés à l'enregistrement. [Plusieurs mobiles](#plusieurs-mobiles) possibles, 6 au maximum |
| Email | |
| Commentaire | note libre |

- Sur PC, les coordonnées se modifient sur place : **Enregistrer** apparaît au premier changement.
- Sur téléphone, la fiche s'ouvre en lecture, avec **Appeler**, **SMS** et **Rendez-vous** ; le crayon ouvre la
  modification.
- **Archiver** : pour un client qui ne vient plus. Il est masqué par défaut dans les recherches, rien n'est supprimé.
- **Prendre rendez-vous** ouvre un nouveau rendez-vous pour l'animal choisi.

### Plusieurs mobiles

**Ajouter un mobile** ajoute un numéro, par exemple celui du conjoint. Chaque numéro peut avoir un **libellé** (M., Mme,
Famille, Travail ou un texte libre) ; sans libellé, il s'affiche « Mobile 1 », « Mobile 2 »…

- Le numéro **coché** est le principal : placé en premier, il est appelé par défaut et reçoit les
  [rappels SMS](./rappels-sms.md). Les autres n'en reçoivent pas.
- Les autres numéros s'affichent en dessous, sur la fiche en lecture (téléphone) et dans le rendez-vous : un appui les
  appelle.
- La croix retire un numéro. Si le numéro principal est vidé, le suivant prend sa place.
- La recherche par téléphone trouve le client avec n'importe lequel de ses numéros.

## Doublons

Deux fiches se ressemblent quand :

- leurs clients **et** un de leurs animaux ont un nom proche. Accents, majuscules, une ou deux lettres et l'orthographe
  d'un même son (-ault, -aud, -eau) ne comptent pas, ni ce qui est entre parenthèses ;
- ou elles ont le **même numéro** de téléphone.

Les fiches archivées et les animaux décédés sont compris.

### Doublon possible

L'étiquette **Doublon possible**, à côté du nom du client, ouvre la liste des fiches qui lui ressemblent. Pour chacune :

- **Fusionner** réunit les deux fiches ;
- **Ouvrir la fiche** permet de vérifier ;
- **Pas un doublon** écarte la paire, sur les deux fiches. Une ligne le rappelle en bas des coordonnées ; sa croix annule
  ce choix.

Pour les passer toutes en revue, cocher **Doublons possibles** dans la [recherche de clients](./recherche.md#clients).

### Fusionner deux fiches

Les deux fiches sont côte à côte. Un clic choisit ce qui est gardé : **ce qui est encadré va sur la fiche finale**,
résumée en bas de la fenêtre.

| Élément | Choix |
|---|---|
| Nom, prénom, email, adresse | un seul des deux |
| Mobiles | un ou plusieurs ; le premier choisi est le principal |
| Fixe | un ou plusieurs ; le second est noté dans le commentaire |
| Commentaires | un ou les deux, mis bout à bout |
| État | active ou archivée, si les deux fiches diffèrent |
| Animaux | tous gardés. Deux noms proches : **Même animal** (réunis, avec leurs rendez-vous) ou **Deux animaux différents** |

- **Laisser vide** ne garde rien pour la ligne.
- Un même animal décédé sur une seule des deux fiches : choisir **Vivant** ou **Décédé**.
- Tous les rendez-vous se retrouvent dans l'historique de la fiche finale.
- Rappels SMS : **Jamais** sur l'une des deux fiches est conservé.

L'autre fiche est supprimée. Aucun bouton n'annule une fusion, mais une copie des deux fiches est gardée 365 jours dans la
base, et la fusion est notée dans le [journal](./administration.md#journal-admin).

### À la création

Si une fiche ressemble au nouveau client ou au nouvel animal, un message la montre avant l'enregistrement. On peut
l'ouvrir, revenir à la saisie ou **créer quand même**. Depuis un rendez-vous, on peut aussi prendre l'animal existant, ou
ajouter le nouvel animal à la fiche trouvée. Une fiche archivée est alors réactivée.

## Animaux

Les animaux sont sur la fiche de leur client, les animaux décédés en dernier. **Ajouter un animal** en crée un, le crayon
en modifie un.

| Champ | Valeurs |
|---|---|
| Nom de l'animal, Espèce | **obligatoires** ; espèce : Chien, Chat, NAC, Autre |
| Race, Couleur, Date de naissance | libres |
| Taille | Nain, Moyen, Grand |
| Comportement | RAS, Agressif, Gueulard, Peureux : signalé dans l'agenda s'il n'est pas RAS |
| Activité habituelle | reprise par défaut dans les nouveaux rendez-vous |
| Tarif habituel (€) | repris par défaut dans les nouveaux rendez-vous |
| Animal décédé | l'animal reste dans l'historique, mais est masqué par défaut dans les recherches |

## Historique

L'historique liste les rendez-vous de tous les animaux du client, du plus récent au plus ancien. L'activité et le tarif
de chacun sont modifiables : utile pour noter ce qui a réellement été fait et facturé.
