# MeshCentral

Amène vos ordinateurs **MeshCentral** dans Gladys : lesquels sont en ligne, qui y est connecté, leur
système d'exploitation, quand ils ont été vus pour la dernière fois, et des commandes de réveil, de
redémarrage et d'extinction pour vos scènes.

Sans lien avec MeshCentral ni ses auteurs. Testée contre un vrai serveur **MeshCentral 1.3.3** avec un
vrai MeshAgent Linux ; les sessions Windows et le Wake-on-LAN sur un vrai réseau ne l'ont pas été : vos
retours sont les bienvenus.

## Vue d'ensemble

- **Ordinateurs** : un appareil Gladys par ordinateur de vos groupes d'appareils : en ligne (son
  MeshAgent est connecté), session utilisateur ouverte, utilisateurs connectés, système
  d'exploitation, vu pour la dernière fois, temps de fonctionnement.
- **Synthèse MeshCentral** : un appareil avec les ordinateurs en ligne et hors ligne.
- **Déclencheurs de scène** : un ordinateur passe hors ligne, un ordinateur revient en ligne (avec la
  durée de son absence).
- **Commandes** (désactivées par défaut) : réveiller un ordinateur (Wake-on-LAN par MeshCentral), le
  redémarrer, l'éteindre.
- **Widget de tableau de bord** : ordinateurs en ligne et hors ligne, sessions ouvertes, et la liste
  des ordinateurs hors ligne.

L'intégration garde une connexion ouverte avec MeshCentral : un ordinateur qui se connecte ou se
déconnecte apparaît dans Gladys en quelques secondes.

## Prérequis

- Un serveur **MeshCentral** joignable depuis Gladys (auto-hébergé, avec Docker ou non).
- Un **compte** MeshCentral qui voit les groupes d'appareils à suivre. Un compte dédié est
  préférable, avec seulement les droits utiles (« Réinitialiser / Éteindre » et « Réveil d'appareils » pour les commandes).
- Un compte avec **double authentification** ne peut pas se connecter avec son seul mot de passe :
  créez plutôt un **jeton de connexion** (Mon compte → Jetons de connexion) et utilisez le nom
  d'utilisateur (`~t:...`) et le mot de passe que MeshCentral vous donne.

## Configuration

| Champ                                | Que saisir                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------ |
| Adresse de MeshCentral               | L'adresse avec laquelle vous ouvrez MeshCentral, par ex. `https://mesh.example.com`. |
| Nom d'utilisateur                    | Le compte MeshCentral, ou le nom d'utilisateur d'un jeton de connexion.              |
| Mot de passe                         | Son mot de passe.                                                                    |
| Groupes suivis                       | Noms des groupes, séparés par des virgules. Vide : tous ceux que voit le compte.     |
| Accepter un certificat auto-signé    | MeshCentral en crée un à l'installation : à n'activer que pour votre serveur.        |
| Intervalle de rafraîchissement       | De 1 à 10 minutes. Connexions et déconnexions arrivent de toute façon aussitôt.      |
| Autoriser les actions d'alimentation | Désactivé par défaut. Réveil, redémarrage et extinction.                             |
| Langue des noms de fonctionnalités   | Fixée à l'ajout d'un appareil dans Gladys ; sert aussi aux messages.                 |

Avec plusieurs domaines, ajoutez le chemin du domaine à l'adresse
(`https://mesh.example.com/client1/`). Puis utilisez **Tester la connexion** : elle donne le nombre
d'ordinateurs suivis, dans combien de groupes, et combien sont en ligne — ou la raison de l'échec.

## Appareils

Ouvrez l'onglet **Découverte** de l'intégration et ajoutez les ordinateurs à suivre.

| Fonctionnalité              | Unité   | Remarques                                                             |
| --------------------------- | ------- | --------------------------------------------------------------------- |
| En ligne                    | oui/non | Le MeshAgent de l'ordinateur est connecté à MeshCentral.              |
| Session utilisateur ouverte | oui/non | Au moins un utilisateur est connecté, d'après le MeshAgent.           |
| Utilisateurs connectés      | texte   | Leurs noms (`DOMAINE\utilisateur` sous Windows), ou « Personne ».     |
| Système d'exploitation      | texte   | Tel que MeshCentral l'affiche.                                        |
| Vu pour la dernière fois    | texte   | « Maintenant » en ligne, sinon la date et l'heure de sa déconnexion.  |
| Temps de fonctionnement     | heures  | Depuis le dernier démarrage de l'ordinateur, tant qu'il est en ligne. |
| Ordinateurs en ligne        | nombre  | Appareil de synthèse, groupes suivis seulement.                       |
| Ordinateurs hors ligne      | nombre  | Appareil de synthèse, groupes suivis seulement.                       |

Seuls les groupes « gérés par un agent logiciel » sont lus : les groupes Intel AMT seul, les
appareils sans agent et les ports IP-KVM n'ont pas de MeshAgent pour dire s'ils sont en ligne.

## Widget

Le widget **Ordinateurs MeshCentral** montre les ordinateurs en ligne et hors ligne, les sessions
ouvertes, et la liste des ordinateurs hors ligne, sous le nom que vous leur avez donné dans Gladys.
Deux réglages masquent les sessions et la liste.

## Déclencheurs de scène

- **Ordinateur MeshCentral hors ligne** : son MeshAgent se déconnecte (ordinateur éteint, en veille ou
  hors réseau). Tout ordinateur des groupes suivis, ajouté à Gladys ou non. Variables : nom de
  l'ordinateur, groupe d'appareils, système d'exploitation.
- **Ordinateur MeshCentral de retour en ligne** : mêmes variables, plus les minutes passées hors
  ligne.

Les deux peuvent être limités à un ordinateur. Ils ne se déclenchent que sur un changement : un
redémarrage de Gladys, de l'intégration ou de MeshCentral ne les déclenche jamais (au retour de MeshCentral, l'intégration laisse 3 minutes aux agents pour se reconnecter).

## Commandes

**Réveiller un ordinateur**, **Redémarrer un ordinateur** et **Éteindre un ordinateur**, en boutons de
la page de l'intégration et en actions de scène. Désactivées par défaut : activez « Autoriser les
actions d'alimentation ».

- Le compte MeshCentral doit avoir le droit **« Réveil d'appareils »** sur le groupe pour réveiller, et le droit **« Réinitialiser / Éteindre »** pour redémarrer ou éteindre. L'intégration
  les vérifie d'abord : MeshCentral accepterait la commande sans rien faire.
- Redémarrer et éteindre demandent un ordinateur en ligne ; les sessions ouvertes sont fermées sans
  demander, le travail non enregistré est perdu.
- Le Wake-on-LAN est envoyé par les MeshAgents en ligne de vos groupes et par le serveur : il faut un
  ordinateur que MeshCentral a déjà vu (il connaît sa carte réseau), le Wake-on-LAN activé dans son
  firmware, et un autre agent sur le même réseau.

## Exemples de scènes

- Quand un ordinateur MeshCentral passe hors ligne, envoyer un message : « {{triggerEvent.data.device_name}} ({{triggerEvent.data.group}}) est hors ligne ».
- Chaque jour de semaine à 7 h 30, réveiller l'ordinateur du bureau.
- À 23 h, quand « Session utilisateur ouverte » de l'ordinateur des enfants vaut « non », l'éteindre.

## Dépannage

| Message                                  | Que faire                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------- |
| Nom d'utilisateur ou mot de passe refusé | Vérifiez-les ; l'intégration ne réessaie qu'à l'enregistrement ou au test.            |
| Double authentification                  | Créez un jeton de connexion dans MeshCentral et utilisez son nom et son mot de passe. |
| Bloqué après trop d'échecs               | MeshCentral bloque 10 minutes par défaut : patientez, puis testez à nouveau.          |
| Certificat refusé                        | Activez « Accepter un certificat auto-signé », ou donnez un vrai certificat.          |
| Ne répond pas comme MeshCentral          | Vérifiez l'adresse, et le chemin du domaine si votre serveur en a plusieurs.          |
| Aucun groupe suivi                       | Vérifiez « Groupes suivis » et que le compte voit ces groupes.                        |

## Limites

- Testée contre un vrai MeshCentral 1.3.3 avec un vrai MeshAgent Linux (en conteneur) ; les sessions
  Windows, le Wake-on-LAN et l'effet du redémarrage et de l'extinction sur un vrai ordinateur ne l'ont
  pas été : vos retours sont les bienvenus sur le forum.
- Les utilisateurs connectés sont ceux que remonte le MeshAgent ; un ordinateur hors ligne affiche
  « Personne ».
- Un mauvais mot de passe n'est pas réessayé tout seul, pour que MeshCentral ne bloque pas l'adresse
  de Gladys.
- Les ordinateurs des groupes sans agent ne sont pas affichés, ni un ordinateur partagé avec le compte sans son groupe.
- Un serveur qui pagine la liste des appareils (`maxDeviceView`) n'en donne que la première page.
