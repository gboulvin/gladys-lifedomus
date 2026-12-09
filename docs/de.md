# Lifedomus

Steuern Sie Ihre Lifedomus-Hausautomationsbox (Delta Dore) lokal aus Gladys: Lichter, Dimmer, Rollläden, Sensoren und Melder.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Lifedomus** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Gladys und die Box müssen im selben lokalen Netzwerk sein. Nichts läuft über das Internet.

1. Geben Sie die **Adresse** der Box ein (IP-Adresse oder Name) und speichern Sie.
2. Klicken Sie auf **Standorte und Benutzer auflisten**: Die Meldung zeigt den Schlüssel jedes Standorts (`SITE_…`) und jedes Benutzers (`USER_…`).
3. Kopieren Sie den **Standortschlüssel**, den **Benutzerschlüssel** und das **Passwort** des Benutzers und speichern Sie.
4. Klicken Sie auf **Verbindung testen**: Es werden die Version der Box und die Anzahl der gefundenen Geräte angezeigt.

Optionale Felder:

- **Zertifikat-Fingerabdruck**: Die Box nutzt ein selbstsigniertes Zertifikat. Leer lassen, um dem bei der ersten Verbindung gesehenen Zertifikat zu vertrauen (es wird danach bei jeder Anfrage geprüft, bis die Integration neu startet), oder den SHA-256-Fingerabdruck einfügen, um es dauerhaft festzulegen.
- **Aktualisierungsintervall**: Wie oft die Box gelesen wird (standardmäßig 60 Sekunden, mindestens 30).

## Nutzung

Unter **Integrationen → Lifedomus → Erkennung** erscheinen die Geräte der Box. Fügen Sie die gewünschten hinzu.

| Familie der Box                      | In Gladys                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| Lichter, Steckdosen                  | Ein/Aus. Dimmer haben zusätzlich eine Helligkeit. RGB-Streifen nur Ein/Aus.        |
| Motoren (Rollläden, Jalousien, Tore) | Öffnen / Schließen / Stopp und Position (100 % = offen).                           |
| Sensoren                             | Temperatur, Feuchtigkeit, Helligkeit, CO₂, Druck. Andere Modelle werden ignoriert. |
| Melder                               | Bewegung, Anwesenheit, Öffnung, Leck, Rauch, Kohlenmonoxid.                        |

Die Zustände werden bei jedem Aktualisierungsintervall gelesen. Ein Befehl aus Gladys wird sofort gesendet. Änderungen mit den Fernbedienungen der Box erscheinen bei der nächsten Aktualisierung.

## Szenen und Dashboards

**Auslöser**

- **Melder ausgelöst**: Ein Melder wechselt von ruhig zu ausgelöst. Nach Melder filtern; die Szene erhält den Namen des Melders und seinen Raum. Eine Erkennung, die kürzer als das Aktualisierungsintervall ist, kann verpasst werden.
- **Verbindung zur Box geändert**: Die Box ist nicht mehr erreichbar oder antwortet wieder.

**Aktionen**

- **Lifedomus-Geräte aktualisieren**: Liest die Box sofort (Ausgaben: gelesene Geräte, Box erreichbar).
- **Lifedomus-Licht schalten**: Schaltet ein Licht ein oder aus.
- **Lifedomus-Rollladen steuern**: Öffnet, schließt oder stoppt einen Rollladen.

**Widget**: **Lifedomus-Box** zeigt die Verbindung, die Anzahl der Lichter, Rollläden, Sensoren und Melder sowie eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Ticket im [GitHub-Repository](https://github.com/gboulvin/gladys-lifedomus/issues). Das Protokoll der Box wurde von der Community-Integration [hassio-lifedomus](https://github.com/svalsemey/hassio-lifedomus) dokumentiert.
