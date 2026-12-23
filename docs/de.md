# MeshCentral

Bringt deine **MeshCentral**-Computer in Gladys: welche online sind, wer angemeldet ist, ihr
Betriebssystem, wann sie zuletzt gesehen wurden, und Befehle zum Aufwecken, Neustarten und
Herunterfahren für deine Szenen.

Keine Verbindung zu MeshCentral oder seinen Autoren. Getestet mit einem echten **MeshCentral 1.3.3**
und einem echten Linux-MeshAgent; Windows-Sitzungen und Wake-on-LAN in einem echten Netz nicht:
Rückmeldungen sind willkommen.

## Überblick

- **Computer**: ein Gladys-Gerät pro Computer deiner Gerätegruppen: online (sein MeshAgent ist
  verbunden), Benutzersitzung offen, angemeldete Benutzer, Betriebssystem, zuletzt gesehen,
  Betriebszeit.
- **MeshCentral-Übersicht**: ein Gerät mit den Computern online und offline.
- **Szenenauslöser**: ein Computer geht offline, ein Computer ist wieder online (mit der Dauer
  seiner Abwesenheit).
- **Befehle** (standardmäßig aus): einen Computer aufwecken (Wake-on-LAN über MeshCentral), neu
  starten, herunterfahren.
- **Dashboard-Widget**: Computer online und offline, offene Sitzungen und die Liste der Computer,
  die offline sind.

Die Integration hält eine Verbindung zu MeshCentral offen: Ein Computer, der sich verbindet oder
trennt, erscheint in Gladys innerhalb von Sekunden.

## Voraussetzungen

- Ein **MeshCentral**-Server, den Gladys erreicht (selbst gehostet, mit Docker oder ohne).
- Ein MeshCentral-**Konto**, das die zu überwachenden Gerätegruppen sieht. Am besten ein eigenes
  Konto mit nur den nötigen Rechten („Zurücksetzen / Ausschalten“ und „Geräte wecken“ für die Befehle).
- Ein Konto mit **Zwei-Faktor-Authentifizierung** kann sich nicht nur mit dem Passwort anmelden:
  Lege stattdessen ein **Login-Token** an (Mein Konto → Login-Tokens) und nutze den Benutzernamen
  (`~t:...`) und das Passwort, die MeshCentral dir gibt.

## Konfiguration

| Feld                                    | Was eingeben                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------ |
| MeshCentral-Adresse                     | Die Adresse, mit der du MeshCentral öffnest, z. B. `https://mesh.example.com`. |
| Benutzername                            | Das MeshCentral-Konto oder der Benutzername eines Login-Tokens.                |
| Passwort                                | Sein Passwort.                                                                 |
| Überwachte Gruppen                      | Namen der Gruppen, durch Kommas getrennt. Leer: alle, die das Konto sieht.     |
| Selbstsigniertes Zertifikat akzeptieren | MeshCentral erstellt eines bei der Installation: nur für deinen Server.        |
| Aktualisierungsintervall                | 1 bis 10 Minuten. Verbindungen und Trennungen kommen ohnehin sofort an.        |
| Energieaktionen erlauben                | Standardmäßig aus. Wecken, Neustart und Herunterfahren.                        |
| Sprache der Funktionsnamen              | Beim Hinzufügen eines Geräts festgelegt; gilt auch für die Meldungen.          |

Mit mehreren Domänen ergänze den Domänenpfad in der Adresse (`https://mesh.example.com/kunde1/`).
Nutze dann **Verbindung testen**: Es zeigt die Zahl der überwachten Computer, in wie vielen Gruppen
und wie viele online sind — oder den Grund des Fehlers.

## Geräte

Öffne den Tab **Erkennung** der Integration und füge die Computer hinzu, die du überwachen willst.

| Funktion              | Einheit | Hinweise                                                     |
| --------------------- | ------- | ------------------------------------------------------------ |
| Online                | ja/nein | Der MeshAgent des Computers ist mit MeshCentral verbunden.   |
| Benutzersitzung offen | ja/nein | Mindestens ein Benutzer ist angemeldet, laut MeshAgent.      |
| Angemeldete Benutzer  | Text    | Die Namen (`DOMÄNE\Benutzer` unter Windows) oder „Niemand“.  |
| Betriebssystem        | Text    | So, wie MeshCentral es anzeigt.                              |
| Zuletzt gesehen       | Text    | „Jetzt“, wenn online, sonst Datum und Uhrzeit der Trennung.  |
| Betriebszeit          | Stunden | Seit dem letzten Start des Computers, solange er online ist. |
| Computer online       | Zahl    | Übersichtsgerät, nur überwachte Gruppen.                     |
| Computer offline      | Zahl    | Übersichtsgerät, nur überwachte Gruppen.                     |

Nur Gruppen, die „mit einem Software-Agenten verwaltet“ werden, werden gelesen: Gruppen nur mit
Intel AMT, Geräte ohne Agent und IP-KVM-Ports haben keinen MeshAgent, der sagt, ob sie online sind.

## Widget

Das Widget **MeshCentral-Computer** zeigt die Computer online und offline, die offenen Sitzungen und
die Liste der Computer, die offline sind, unter dem Namen, den du ihnen in Gladys gegeben hast. Zwei
Einstellungen blenden die Sitzungen und die Liste aus.

## Szenenauslöser

- **MeshCentral-Computer offline**: Sein MeshAgent trennt sich (Computer aus, im Ruhezustand oder
  ohne Netz). Jeder Computer der überwachten Gruppen, ob in Gladys hinzugefügt oder nicht.
  Variablen: Computername, Gerätegruppe, Betriebssystem.
- **MeshCentral-Computer wieder online**: dieselben Variablen, dazu die Minuten offline.

Beide lassen sich auf einen Computer beschränken. Beide lösen nur bei einer Änderung aus: Ein Neustart
von Gladys, der Integration oder von MeshCentral löst sie nie aus (wenn MeshCentral zurück ist, wartet die Integration 3 Minuten, bis sich die Agenten wieder verbinden).

## Befehle

**Computer aufwecken**, **Computer neu starten** und **Computer herunterfahren**, als Schaltflächen
der Integrationsseite und als Szenenaktionen. Standardmäßig aus: Schalte „Energieaktionen erlauben“
ein.

- Das MeshCentral-Konto braucht das Recht **„Geräte wecken“** in der Gruppe zum Wecken und das Recht **„Zurücksetzen / Ausschalten“** zum Neustarten oder Herunterfahren. Die Integration prüft sie zuerst:
  MeshCentral würde den Befehl annehmen und still nichts tun.
- Neustart und Herunterfahren brauchen einen Computer, der online ist; offene Sitzungen werden ohne
  Rückfrage geschlossen, nicht gespeicherte Arbeit geht verloren.
- Wake-on-LAN wird von den MeshAgents deiner Gruppen, die online sind, und vom Server gesendet: Es
  braucht einen Computer, den MeshCentral schon gesehen hat (es kennt seine Netzwerkkarte),
  Wake-on-LAN in seiner Firmware und einen anderen Agenten im selben Netz.

## Szenenbeispiele

- Wenn ein MeshCentral-Computer offline geht, eine Nachricht senden: „{{triggerEvent.data.device_name}} ({{triggerEvent.data.group}}) ist offline“.
- Jeden Werktag um 7:30 den Bürocomputer aufwecken.
- Um 23:00, wenn „Benutzersitzung offen“ am Kindercomputer „nein“ ist, ihn herunterfahren.

## Fehlerbehebung

| Meldung                               | Was tun                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| Benutzername oder Passwort abgelehnt  | Prüfe sie; die Integration versucht es erst beim Speichern oder Testen erneut. |
| Zwei-Faktor-Authentifizierung         | Lege in MeshCentral ein Login-Token an und nutze dessen Namen und Passwort.    |
| Nach zu vielen Fehlversuchen gesperrt | MeshCentral sperrt standardmäßig 10 Minuten: Warte und teste dann erneut.      |
| Zertifikat abgelehnt                  | Schalte „Selbstsigniertes Zertifikat akzeptieren“ ein oder nutze ein echtes.   |
| Antwortet nicht wie MeshCentral       | Prüfe die Adresse und den Domänenpfad, wenn dein Server mehrere Domänen hat.   |
| Keine überwachte Gruppe               | Prüfe „Überwachte Gruppen“ und ob das Konto diese Gruppen sieht.               |

## Grenzen

- Getestet mit einem echten MeshCentral 1.3.3 und einem echten Linux-MeshAgent (im Container);
  Windows-Sitzungen, Wake-on-LAN und die Wirkung von Neustart und Herunterfahren auf einem echten
  Computer nicht: Rückmeldungen im Forum sind willkommen.
- Die angemeldeten Benutzer sind die, die der MeshAgent meldet; ein Computer, der offline ist,
  zeigt „Niemand“.
- Ein falsches Passwort wird nicht von selbst erneut versucht, damit MeshCentral die Adresse von
  Gladys nicht sperrt.
- Computer aus Gruppen ohne Agent werden nicht angezeigt, ebenso wenig ein Computer, der ohne seine Gruppe mit dem Konto geteilt ist.
- Ein Server, der die Geräteliste seitenweise liefert (`maxDeviceView`), gibt nur die erste Seite.
