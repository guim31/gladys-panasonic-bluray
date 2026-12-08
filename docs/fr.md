# Panasonic Blu-ray

Suivez et pilotez vos **lecteurs Blu-ray Panasonic** (DMP-BDT, DMP-BBT, DP-UB…) depuis Gladys, sur votre réseau
local, par la télécommande réseau qu'utilisent les applications Panasonic : marche, état et position de lecture,
touches de télécommande, scènes quand un disque démarre ou se termine.

> Développée sans le matériel, d'après les implémentations libres du protocole (Home Assistant, openHAB) : vos
> retours sont les bienvenus sur le forum Gladys.

## Ce que vous obtenez

Un appareil par lecteur, avec :

- **Marche** : allumé / veille. L'allumage depuis la veille demande le **Démarrage rapide** (voir plus bas).
- **État** : ce que fait le lecteur (arrêt, tiroir ouvert, lecture, pause, avance rapide, retour rapide, ralenti,
  veille, éteint).
- **Lecteur de musique de Gladys 5.3** : lecture (lecture, pause, arrêt), durée et position. La boîte « Musique » du
  tableau de bord affiche la barre de progression. Le protocole ne donne ni titre ni déplacement dans la lecture.
- **Touches de télécommande** en boutons : lecture, pause, stop, précédent, suivant, retour rapide, avance rapide,
  flèches, OK, retour, menu principal, menu contextuel, affichage de l'état, quitter.

Le lecteur est interrogé toutes les 5 secondes (de 2 à 60, dans la configuration) ; seul ce qui change est envoyé à
Gladys.

## Configuration

1. Sur le lecteur, dans le menu **Réglages** (Setup) :
   - **Système → Démarrage rapide (Quick Start) : Oui**, pour que le lecteur garde le réseau en veille et puisse
     être allumé depuis Gladys ;
   - modèles DMP-BDT / DMP-BBT : **Réseau → Réglages réseau → Réglages des appareils distants → Utilisation à
     distance (Remote Device Operation) : Oui** (enregistrement automatique) ;
   - modèles DP-UB : **Réseau → Contrôle vocal (Voice Control) : Oui**, sinon le lecteur ne répond pas du tout au
     réseau.
2. Relevez son adresse IP dans **Réseau → Réglages réseau → État du réseau** et réservez-la dans votre box (DHCP). Le
   lecteur ne répond qu'aux appareils de **son sous-réseau**.
3. Dans Gladys, ouvrez la **Configuration** de l'intégration et saisissez l'adresse de trois lecteurs au plus.
4. Modèles DP-UB seulement : ils refusent les touches de télécommande sans une **clé du lecteur** (32 caractères
   hexadécimaux), que Panasonic ne publie pas ; l'état fonctionne sans elle. Si vous l'avez, saisissez-la dans le
   champ clé du lecteur.
5. Choisissez l'intervalle de lecture et la **langue des noms** (fonctionnalités, textes), puis enregistrez. Cliquez
   sur **Tester les lecteurs**.
6. Dans **Découverte**, ajoutez les lecteurs à Gladys.

## Actions

- **Tester les lecteurs** : demande son état à chaque lecteur configuré et l'affiche, ou indique ceux qui ne
  répondent pas.

## Scènes

Déclencheurs :

- **Lecture démarrée** : le lecteur se met à lire un disque ou un fichier, depuis l'arrêt, le menu ou la veille.
  Une pause ou une avance rapide ne termine pas la lecture. Filtre par lecteur. Variable : nom du lecteur.
- **Lecture terminée** : le lecteur quitte la lecture (fin du disque, arrêt, tiroir ouvert, veille). Même filtre et
  même variable.

Actions :

- **Appuyer sur une touche** : envoie une touche de la télécommande Panasonic (allumer, mettre en veille,
  ouvrir/fermer le tiroir, accueil, touches de couleur, audio, sous-titres, Netflix…). L'allumage et la mise en
  veille utilisent les touches dédiées ; un modèle qui les refuse reçoit la bascule marche/arrêt, seulement si le lecteur vient d'être lu dans l'état opposé.

## Tableau de bord

Le widget **Panasonic Blu-ray** affiche l'état du lecteur, la position et la durée, et jusqu'à quatre boutons :
lecture/pause et stop pendant une lecture, éjection et veille. Les boutons d'éjection et de veille peuvent être
masqués dans les réglages du widget.

## Dépannage

- **Éteint (ne répond pas)** : le lecteur est en veille sans Démarrage rapide, débranché, ou son adresse a changé.
  Un lecteur DP-UB sans Contrôle vocal ne répond jamais.
- **HTTP 404 dans le test** : Gladys n'est pas sur le même sous-réseau que le lecteur (autre VLAN, routeur entre
  les deux).
- **« A refusé la commande »** : la touche ne s'applique pas à cet écran, ou le lecteur est un DP-UB sans clé du
  lecteur. Certaines touches n'existent que sur certains modèles (Netflix, sous-titres).
- **Pas de durée** : les modèles DP-UB ne donnent que la position ; les anciens modèles ne donnent la durée que des
  disques Blu-ray.
- Plus de détails dans les journaux : lancez l'intégration avec `LOG_LEVEL=debug`.
