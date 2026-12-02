# Rabot Energy

Prix dynamiques de l'électricité et Rabot Charge de Rabot Energy : le prix de votre contrat, quart d'heure par quart d'heure, dans Gladys. L'intégration utilise le **cloud** Rabot (internet requis) et s'adresse aux clients Rabot Energy en **Allemagne**.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Rabot Energy** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Numéro de contrat** et **Jeton d'accès** : ceux de votre compte Rabot Energy (le jeton est celui de l'intégration Home Assistant officielle de Rabot, voir son [README](https://github.com/rabotcharge/ha-rabot-energy)). Le jeton est stocké comme un secret et jamais journalisé.
- **Seuils de prix bas / élevé** (ct/kWh, TTC) : les niveaux qui déclenchent les scènes.
- **Intervalle de rafraîchissement** : fréquence des appels à Rabot (5 minutes minimum, 30 par défaut). Le prix actuel suit les quarts d'heure sans appel supplémentaire.

Utilisez **Tester la connexion** pour vérifier le jeton et le contrat, puis enregistrez. Allez à l'écran de découverte et ajoutez l'appareil **Rabot <numéro de contrat>**.

## Utilisation

L'appareil a quatre capteurs en lecture seule, en EUR/kWh (TTC) : **prix actuel**, **prix suivant**, **prix le plus bas à venir** et **prix le plus haut à venir**. Les prix actuel et suivant gardent un historique pour les graphiques.

## Scènes et tableaux de bord

**Déclencheurs**

- **Prix bas atteint** : le prix vient de tomber au seuil bas ou en dessous.
- **Prix élevé atteint** : le prix vient de monter au seuil élevé ou au-dessus.

Ils partent une fois par changement de niveau (pas à chaque interrogation, ni au démarrage). Variables : `price` (ct/kWh) et `ends_at` (fin du quart d'heure, UTC).

**Actions**

- **Actualiser les prix** : récupère le dernier aperçu maintenant. Sorties : `current_price`, `lowest_price`, `highest_price` (ct/kWh).
- **Trouver la période la moins chère** : pour une durée en heures (par exemple pour charger une voiture), trouve la période continue la moins chère. Sorties : `found`, `starts_at`, `ends_at` (UTC), `starts_in_minutes`, `average_price` (ct/kWh).

**Widget** : **Prix Rabot** affiche le prix actuel en direct, les prix suivant, plus bas et plus haut à venir (heures en UTC) et un bouton d'actualisation.

## Limites

Rabot publie un aperçu des prix à venir, dont la portée dépend de Rabot. L'intégration ne pilote pas le matériel Rabot Charge : elle lit les prix.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-rabot-energy/issues).
