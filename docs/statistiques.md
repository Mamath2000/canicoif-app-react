---
title: Statistiques
description: Chiffres clés, activité, remplissage du planning et clients à relancer
sidebar_position: 6
---

# Statistiques

L'entrée **Statistiques** du menu apparaît pour les comptes que l'administrateur a autorisés (voir
[Administration](./administration.md#gestion-des-utilisateurs-admin)).

![Statistiques de l'année](./img/Canicoif-Statistiques.png)

## Choisir la période

**Mois**, **Trimestre** ou **Année**, puis la période dans la liste. Elle est comparée à la **même période de l'année
précédente**. Si elle est en cours, les chiffres clés s'arrêtent à aujourd'hui des deux côtés : le 27 décembre 2026, 2026 est
comparée à 2025 jusqu'au 27 décembre 2025.

## Chiffres clés

| Chiffre | Calcul |
|---|---|
| Rendez-vous | rendez-vous associés à un animal ; les rendez-vous libres (pause, fournisseur) sont exclus |
| Chiffre d'affaires | somme des **tarifs saisis** : ce n'est pas de la comptabilité |
| Panier moyen | chiffre d'affaires divisé par le nombre de rendez-vous **qui ont un tarif** |
| Nouveaux clients | clients dont le tout premier rendez-vous est dans la période |

La part des rendez-vous sans tarif est indiquée sous les chiffres : plus elle est grande, plus le chiffre d'affaires est
sous-estimé.

## Activité

- **Année** : par mois ou par semaine. Les semaines sont celles du calendrier (S1 à S52, ou S53 les années qui en ont une) :
  du 1er au 3 janvier 2027, on est encore dans la semaine 53 de 2026.
- **Trimestre** : par mois.
- **Mois** : par tranches de 7 jours, qui contiennent autant de lundis, de mardis… d'une année à l'autre.

La bascule montre les rendez-vous ou le chiffre d'affaires. Toucher une colonne affiche ses valeurs. Contrairement aux
chiffres clés, le graphique comprend les rendez-vous déjà pris pour les jours à venir.

## Rendez-vous par taille et espèce

Part de chaque espèce, avec la taille pour les chiens. L'activité est un texte libre : il n'y a pas de répartition par
prestation.

## Remplissage du planning

Part de chaque heure occupée, par jour de la semaine, par quarts d'heure. Les rendez-vous libres comptent ; deux
rendez-vous en même temps comptent une fois. Un jour sans aucun rendez-vous (férié, congés) n'entre pas dans la moyenne.

## Clients à relancer

Clients en retard sur leur rythme, à ce jour, quelle que soit la période affichée :

- au moins **3 visites** du même animal ; le rythme est l'écart médian entre deux visites ;
- retard d'au moins **2 semaines** et d'au moins **un quart** du rythme ;
- aucun rendez-vous pris, pour aucun animal du client ;
- clients archivés, animaux décédés et clients non revus depuis 2 ans exclus.

Un clic ouvre la fiche, pour appeler ou prendre rendez-vous.

## Exporter en CSV

Le fichier contient tout ce que montre la page et s'ouvre dans Excel ou LibreOffice. Il contient les noms et téléphones des
clients à relancer : ne pas le diffuser, et le supprimer après usage.
