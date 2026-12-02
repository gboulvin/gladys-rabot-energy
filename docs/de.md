# Rabot Energy

Dynamische Strompreise und Rabot Charge von Rabot Energy: der Preis Ihres Vertrags, Viertelstunde für Viertelstunde, in Gladys. Die Integration nutzt die Rabot-**Cloud** (Internet erforderlich) und richtet sich an Rabot-Energy-Kunden in **Deutschland**.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Rabot Energy** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und tragen Sie ein:

- **Vertragsnummer** und **Zugriffstoken**: die Daten Ihres Rabot-Energy-Kontos (das Token ist das der offiziellen Rabot-Home-Assistant-Integration, siehe deren [README](https://github.com/rabotcharge/ha-rabot-energy)). Das Token wird als Geheimnis gespeichert und nie protokolliert.
- **Schwelle für günstigen / hohen Preis** (ct/kWh, brutto): die Stufen, die die Szenen-Auslöser feuern.
- **Aktualisierungsintervall**: wie oft Rabot abgefragt wird (mindestens 5 Minuten, standardmäßig 30). Der aktuelle Preis folgt den Viertelstunden ohne weitere Abfragen.

Mit **Verbindung testen** prüfen Sie Token und Vertrag, dann speichern. Öffnen Sie die Geräteerkennung und fügen Sie das Gerät **Rabot <Vertragsnummer>** hinzu.

## Nutzung

Das Gerät hat vier schreibgeschützte Sensoren in EUR/kWh (brutto): **aktueller Preis**, **nächster Preis**, **niedrigster kommender Preis** und **höchster kommender Preis**. Aktueller und nächster Preis behalten einen Verlauf für Diagramme.

## Szenen und Dashboards

**Auslöser**

- **Günstiger Preis erreicht**: Der Preis ist gerade auf die günstige Schwelle oder darunter gefallen.
- **Hoher Preis erreicht**: Der Preis ist gerade auf die hohe Schwelle oder darüber gestiegen.

Sie feuern einmal pro Stufenwechsel (nicht bei jeder Abfrage und nicht beim Start). Variablen: `price` (ct/kWh) und `ends_at` (Ende der Viertelstunde, UTC).

**Aktionen**

- **Preise aktualisieren**: ruft jetzt die neueste Vorschau ab. Ausgaben: `current_price`, `lowest_price`, `highest_price` (ct/kWh).
- **Günstigstes Zeitfenster finden**: findet für eine Dauer in Stunden (z. B. zum Laden eines Autos) den günstigsten zusammenhängenden Zeitraum. Ausgaben: `found`, `starts_at`, `ends_at` (UTC), `starts_in_minutes`, `average_price` (ct/kWh).

**Widget**: **Rabot-Preise** zeigt den aktuellen Preis live, den nächsten, niedrigsten und höchsten kommenden Preis (Zeiten in UTC) und einen Aktualisierungsknopf.

## Grenzen

Rabot veröffentlicht eine Vorschau der kommenden Preise; wie weit sie reicht, bestimmt Rabot. Die Integration steuert keine Rabot-Charge-Hardware: Sie liest Preise.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-rabot-energy/issues).
