# Lifedomus

Pilotez en local votre box domotique Lifedomus (Delta Dore) depuis Gladys : lumières, variateurs, volets, capteurs et détecteurs.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le catalogue des intégrations externes.
2. Cherchez **Lifedomus** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Gladys et la box doivent être sur le même réseau local. Rien ne passe par Internet.

1. Saisissez l'**adresse** de la box (adresse IP ou nom) et enregistrez.
2. Cliquez sur **Lister les sites et utilisateurs** : le message affiche la clé de chaque site (`SITE_…`) et de chaque utilisateur (`USER_…`).
3. Recopiez la **clé du site**, la **clé de l'utilisateur** et son **mot de passe**, puis enregistrez.
4. Cliquez sur **Tester la connexion** : elle affiche la version de la box et le nombre d'appareils trouvés.

Champs facultatifs :

- **Empreinte du certificat** : la box utilise un certificat auto-signé. Laissez vide pour faire confiance au certificat vu à la première connexion (il est ensuite vérifié à chaque requête, jusqu'au redémarrage de l'intégration), ou collez son empreinte SHA-256 pour l'épingler définitivement.
- **Intervalle de rafraîchissement** : fréquence de lecture de la box (60 secondes par défaut, 30 au minimum).

## Utilisation

Dans **Intégrations → Lifedomus → Découverte**, les appareils de la box apparaissent. Ajoutez ceux que vous voulez.

| Famille de la box                  | Dans Gladys                                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------------------------------- |
| Lumières, prises                   | Marche/arrêt. Les variateurs ajoutent une luminosité. Les rubans RGB : marche/arrêt seulement. |
| Moteurs (volets, stores, portails) | Ouvrir / fermer / arrêter, et position (100 % = ouvert).                                       |
| Capteurs                           | Température, humidité, luminosité, CO₂, pression. Les autres modèles sont ignorés.             |
| Détecteurs                         | Mouvement, présence, ouverture, fuite, fumée, monoxyde de carbone.                             |

Les états sont lus à chaque intervalle de rafraîchissement. Une commande depuis Gladys part immédiatement. Les changements faits avec les télécommandes de la box apparaissent au rafraîchissement suivant.

## Scènes et tableaux de bord

**Déclencheurs**

- **Détecteur déclenché** : un détecteur passe de calme à déclenché. Filtrez par détecteur ; la scène reçoit le nom du détecteur et sa pièce. Une détection plus courte que l'intervalle de rafraîchissement peut être manquée.
- **Connexion à la box modifiée** : la box devient injoignable, ou répond de nouveau.

**Actions**

- **Rafraîchir les appareils Lifedomus** : lit la box maintenant (sorties : appareils lus, box joignable).
- **Allumer ou éteindre une lumière Lifedomus** : allume ou éteint une lumière.
- **Piloter un volet Lifedomus** : ouvre, ferme ou arrête un volet.

**Widget** : **Box Lifedomus** affiche la connexion, le nombre de lumières, de volets, de capteurs et de détecteurs, et un bouton de rafraîchissement.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-lifedomus/issues). Le protocole de la box a été documenté par l'intégration communautaire [hassio-lifedomus](https://github.com/svalsemey/hassio-lifedomus).
