# Haushaltsbuch – eigene App einrichten

Mit dieser Anleitung bekommst du deine **eigene** Haushaltsbuch-App mit einer **eigenen, leeren Datenbank**.
Niemand sonst sieht deine Buchungen. Du brauchst keine Programmierkenntnisse, nur etwa 15–20 Minuten.

**Du brauchst:**
- ein kostenloses Konto bei **Supabase** (das ist die Datenbank, dort liegen deine Buchungen)
- ein kostenloses Konto bei **GitHub** (darüber läuft die App im Internet)
- einen Computer mit Browser (das Einrichten geht am Handy nur mühsam)

---

## Schritt 1: App-Dateien herunterladen

1. Lade diese ZIP-Datei herunter: <https://github.com/jacksking85-code/haushaltsbuch/archive/refs/heads/claude/project-thread-j6fwm7.zip>
2. Entpacke sie (Doppelklick bzw. Rechtsklick > „Alle extrahieren“).
   Du bekommst einen Ordner mit Dateien wie `index.html`, `config.js` und dem Ordner `datenbank`.

## Schritt 2: Datenbank anlegen (Supabase)

1. Gehe auf <https://supabase.com> und klicke **Start your project**. Registriere dich (z. B. mit E-Mail).
2. Klicke **New project**:
   - **Name:** z. B. `haushaltsbuch`
   - **Database Password:** auf **Generate a password** klicken. Dieses Passwort brauchst du für die App **nicht**, du kannst es aber sicher notieren.
   - **Region:** **Central EU (Frankfurt)** wählen
   - **Create new project** klicken und 1–2 Minuten warten.
3. Links im Menü **SQL Editor** öffnen, dann **New query** (bzw. das Plus).
4. Öffne aus dem entpackten Ordner die Datei `datenbank/setup.sql` mit dem Editor (Rechtsklick > Öffnen mit > Editor/TextEdit),
   markiere **alles** (Strg+A bzw. Cmd+A), kopiere es und füge es im SQL Editor ein.
5. Klicke **Run**. Falls eine Warnung kommt („destructive operation“), mit **Run this query** bestätigen.
   Unten sollte stehen: **Fertig! Die Datenbank ist eingerichtet.**

## Schritt 3: Deinen Login anlegen

1. Links **Authentication** > **Users** > **Add user** > **Create new user**.
2. E-Mail-Adresse und ein Passwort eintragen, Häkchen bei **Auto Confirm User** setzen, **Create user** klicken.
   Mit diesen Daten meldest du dich später in der App an. Die ganze Familie kann denselben Login verwenden.
   Dein Login bekommt automatisch rund 45 Standard-Kategorien (änderbar in der App unter „Kategorien“).
3. Damit sich niemand Fremder anmelden kann: **Authentication** > **Sign In / Providers** (bzw. Einstellungen)
   > **Allow new users to sign up** ausschalten > **Save**.

## Schritt 4: Verbindungsdaten in die App eintragen

1. In Supabase oben auf **Connect** klicken, oder **Project Settings** > **API Keys** / **Data API** öffnen. Du brauchst zwei Werte:
   - die **Project URL**, sieht aus wie `https://abcdefghijk.supabase.co`
   - den **Publishable key**, beginnt mit `sb_publishable_…`
     (Achtung: **nicht** den „secret“ bzw. „service_role“ Schlüssel verwenden, der darf nie in die App!)
2. Öffne im entpackten Ordner die Datei `config.js` mit dem Editor und ersetze die zwei Platzhalter:
   ```js
   export const SUPABASE_URL = 'https://abcdefghijk.supabase.co';
   export const SUPABASE_KEY = 'sb_publishable_xxxxxxxxxxxx';
   ```
   Die Anführungszeichen `'…'` müssen bleiben. Speichern.

## Schritt 5: App ins Internet stellen (GitHub)

1. Auf <https://github.com> registrieren (falls noch kein Konto).
2. Rechts oben **+** > **New repository**:
   - **Repository name:** z. B. `haushaltsbuch`
   - **Public** auswählen (nötig für die kostenlose Veröffentlichung; deine Buchungen sind trotzdem geschützt, weil sie nur in Supabase liegen)
   - **Create repository** klicken.
3. Auf der neuen Seite auf den Link **uploading an existing file** klicken.
4. **Alle Dateien und den Ordner `datenbank`** aus dem entpackten Ordner in das Fenster ziehen
   (den Inhalt des Ordners, nicht den Ordner selbst). Unten **Commit changes** klicken.
5. Oben **Settings** > links **Pages**. Bei **Branch** `main` und `/ (root)` wählen > **Save**.
6. Nach 1–2 Minuten erscheint dort oben die Adresse deiner App, z. B.
   `https://dein-name.github.io/haushaltsbuch/`. Diese Adresse merken.

## Schritt 6: Adresse in Supabase eintragen

In Supabase: **Authentication** > **URL Configuration** > bei **Site URL** deine App-Adresse aus Schritt 5 eintragen > **Save**.

## Schritt 7: Loslegen

1. Öffne deine App-Adresse und melde dich mit dem Login aus Schritt 3 an.
2. **Am Handy als App speichern:**
   - iPhone (Safari): Teilen-Knopf > **Zum Home-Bildschirm**
   - Android (Chrome): Menü ⋮ > **Zum Startbildschirm hinzufügen** bzw. **App installieren**

---

## Gut zu wissen

- **Kosten:** Supabase und GitHub sind in dieser Größe kostenlos.
- **Pause bei Nicht-Nutzung:** Kostenlose Supabase-Projekte werden nach etwa einer Woche ohne Nutzung pausiert.
  Wer regelmäßig bucht, merkt davon nichts. Falls die App „Fehler beim Laden“ zeigt: bei Supabase anmelden und beim Projekt **Restore** klicken.
- **Beleg scannen:** Unter „Erfassen“ liest „📷 Beleg scannen“ Betrag, Datum und Händler aus einem Foto oder PDF. Die Kategorie schlägt die App vor, sobald beim selben Händler schon einmal gebucht wurde.
- **Kategorien anpassen:** In der App unter **Kategorien** kannst du Kategorien anlegen, umbenennen, verschieben oder ausblenden.
- **„Fast geschafft! … nicht mit deiner Datenbank verbunden“:** Dann stehen in `config.js` noch die Platzhalter.
  Auf GitHub die Datei `config.js` anklicken, rechts auf den Stift klicken, Werte eintragen, **Commit changes**.
- **„Anmeldung fehlgeschlagen“:** E-Mail und Passwort prüfen, und ob beim Anlegen „Auto Confirm User“ angehakt war.
