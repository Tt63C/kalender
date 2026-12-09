# Installation & Betrieb (Windows, 0 €)

Diese Anleitung führt dich einmalig durch die Einrichtung und erklärt den Alltag (Neusignieren, Entwickeln, Backups).
Alle Befehle sind für **PowerShell** im Projektordner `L:\Kalender-App`. Keine Kreditkarte, keine Abos.

> Reihenfolge: 1 → 2 → 3 → 4 → 5 → 6 → 7. Ab Schritt 8 ist es Alltag.

---

## 1. Voraussetzungen prüfen

```powershell
node -v    # erwartet: v26.x
git --version
```

Fehlt Node 26: https://nodejs.org → „LTS“ (26.x) installieren, PowerShell neu öffnen.

Danach einmalig die Abhängigkeiten installieren und prüfen:

```powershell
cd L:\Kalender-App
npm ci
npm run typecheck; npm run lint; npm test
```

---

## 2. GitHub-Repository anlegen und hochladen

1. https://github.com/new öffnen.
2. Name: `kalender` · Sichtbarkeit: **Public** · **keine** README/.gitignore/Lizenz anhaken → „Create repository“.
3. In PowerShell:

```powershell
cd L:\Kalender-App
git remote add origin https://github.com/Tt63C/kalender.git
git push -u origin main
```

Beim ersten Push öffnet sich ein Browserfenster zur GitHub-Anmeldung („Git Credential Manager“) – bestätigen.

> Das Repo ist öffentlich: Code ist sichtbar, **Daten und Schlüssel nie** (`.env` ist ausgeschlossen, Secrets liegen in GitHub).
> Öffentliche Repos haben unbegrenzte kostenlose macOS-Build-Minuten.

---

## 3. Supabase (Datenbank, Login, Dateien)

### 3.1 Projekt anlegen

1. https://supabase.com → „Start your project“ → mit GitHub anmelden (kostenlos).
2. „New project“: Name `kalender`, **Region: Central EU (Frankfurt)**, Datenbank-Passwort erzeugen und **sicher notieren**
   (Passwortmanager). Plan: **Free**.
3. Warten, bis das Projekt bereit ist (1–2 Minuten).

### 3.2 Schema einspielen

```powershell
cd L:\Kalender-App
npx supabase@3.5.0 login                              # öffnet den Browser, Zugriff bestätigen
npx supabase@3.5.0 link --project-ref DEINE-PROJECT-REF
npx supabase@3.5.0 db push --remote                   # --remote: ohne zielt CLI 3.x auf lokales Docker
```

Die `project-ref` steht in der Projekt-URL im Dashboard (`https://supabase.com/dashboard/project/<ref>`).
`link` fragt nach dem Datenbank-Passwort aus 3.1. `db push --remote` zeigt die Migration `20261207120000_init.sql` an → mit `Y` bestätigen.

### 3.3 Login per Code einrichten

Supabase lässt die Mail-Vorlagen nur mit **eigenem SMTP** bearbeiten („Set up custom SMTP to edit templates“). Ohne eigene
Vorlage käme ein Link statt eines Codes. Kostenlos per Gmail:

**a) Gmail-App-Passwort:** https://myaccount.google.com/security → „Bestätigung in zwei Schritten“ muss **an** sein →
https://myaccount.google.com/apppasswords → Name `Supabase Kalender` → „Erstellen“ → 16-stelliges Passwort im
Passwortmanager speichern (wird nur einmal angezeigt).

**b) SMTP in Supabase:** Dashboard → **Authentication → Emails → SMTP Settings** → „Enable custom SMTP“ an:

| Feld                 | Wert                                            |
| -------------------- | ----------------------------------------------- |
| Sender email address | deine Gmail-Adresse                             |
| Sender name          | `Kalender`                                      |
| Host                 | `smtp.gmail.com`                                |
| Port number          | `465` (falls Login-Mails nicht ankommen: `587`) |
| Username             | deine vollständige Gmail-Adresse                |
| Password             | App-Passwort, **ohne Leerzeichen**              |

„Save changes“. Das App-Passwort steht **nur** bei Supabase – nie in GitHub oder in der App.

**c) Anmeldung und Vorlagen:** Dashboard → **Authentication**:

1. **Sign In / Providers → Email**: „Enable Email provider“ an, „Confirm email“ an. **Email OTP Length: 6**. Speichern.
2. **Emails → Templates** (bzw. „Email Templates“): In **beiden** Vorlagen **„Magic link“** und **„Confirm signup“** den
   gesamten Inhalt ersetzen durch:

   ```html
   <h2>Dein Anmeldecode</h2>
   <p>Gib diesen Code in der Kalender-App ein: <strong>{{ .Token }}</strong></p>
   <p>Der Code ist eine Stunde gültig.</p>
   ```

   Betreff z. B. `Dein Kalender-Code`. Speichern.

3. **URL Configuration**: nichts ändern (die App nutzt keine Links).

> Mit eigenem SMTP begrenzt Supabase auf 30 Mails pro Stunde (Authentication → Rate Limits) – für einen Nutzer reicht das.
> Pro E-Mail-Adresse kann nur **ein Code pro 60 Sekunden** angefordert werden.

### 3.4 Schlüssel notieren

Dashboard → **Project Settings → API Keys**:

- **Project URL** (z. B. `https://abcd.supabase.co`) → `EXPO_PUBLIC_SUPABASE_URL`
- **Publishable key** (`sb_publishable_…`) → `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Den **Secret key** brauchst du nicht – nie in die App oder in GitHub eintragen.

Dashboard → **Connect** (oben) → **Session pooler** → Verbindungs-URI kopieren und `[YOUR-PASSWORD]` durch das Passwort
aus 3.1 ersetzen → `SUPABASE_DB_URL` (nur für das Backup). **Nicht** „Direct connection“ nehmen – GitHub-Runner haben kein IPv6.

### 3.5 Lokale `.env`

```powershell
cd L:\Kalender-App
Copy-Item .env.example .env
notepad .env
```

Beide Werte aus 3.4 eintragen, speichern. Die Datei wird nie committet.

### 3.6 Nach dem ersten erfolgreichen Login (Schritt 7)

Dashboard → **Authentication → Sign In / Providers** → **„Allow new users to sign up“ ausschalten**.
Danach kann sich niemand außer dir mehr ein Konto anlegen.

---

## 4. Cloudflare Pages (Web-App für den PC)

1. https://dash.cloudflare.com/sign-up → kostenloses Konto anlegen, E-Mail bestätigen.
2. **Account ID**: Dashboard → rechts unter „Account details“ bzw. „Workers & Pages“ → „Account ID“ kopieren.
3. **API-Token**: Profil-Symbol → **My Profile → API Tokens → Create Token → Custom token**:
   - Name: `kalender-pages-deploy`
   - Permissions: **Account → Cloudflare Pages → Edit**
   - Account Resources: dein Konto → „Continue to summary“ → „Create Token“ → Token kopieren (wird nur einmal angezeigt).
4. Pages-Projekt anlegen:

```powershell
$env:CLOUDFLARE_API_TOKEN = 'DEIN-TOKEN'
$env:CLOUDFLARE_ACCOUNT_ID = 'DEINE-ACCOUNT-ID'
npx wrangler@4 pages project create kalender --production-branch=main
Remove-Item Env:CLOUDFLARE_API_TOKEN, Env:CLOUDFLARE_ACCOUNT_ID
```

Ist der Name `kalender` schon vergeben, einen anderen wählen (z. B. `kalender-tt63c`) und ihn in Schritt 5 als
**Variable** `CLOUDFLARE_PAGES_PROJECT` hinterlegen. Die Adresse der Web-App steht in der Ausgabe („available at …“). Ist die Subdomain schon vergeben, hängt Cloudflare ein Kürzel an – bei uns `https://kalender-eov.pages.dev` (**nicht** `kalender.pages.dev`, das ist eine fremde Seite). Vor dem ersten Deploy antwortet sie mit Fehler 522.

---

## 5. GitHub-Secrets eintragen

GitHub → Repository `kalender` → **Settings → Secrets and variables → Actions → New repository secret**:

| Name                                   | Wert                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`             | Project URL (3.4)                                                               |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (3.4)                                                           |
| `CLOUDFLARE_API_TOKEN`                 | Token aus 4.3                                                                   |
| `CLOUDFLARE_ACCOUNT_ID`                | Account ID aus 4.2                                                              |
| `SUPABASE_DB_URL`                      | Session-Pooler-URI mit Passwort (3.4)                                           |
| `BACKUP_PASSPHRASE`                    | Langes Passwort (≥ 20 Zeichen) **nur** für Backups – im Passwortmanager sichern |

Nur falls der Pages-Name nicht `kalender` ist: Reiter **Variables** → `CLOUDFLARE_PAGES_PROJECT` = dein Projektname.

Danach: **Actions** → Workflow **„CI“** → „Run workflow“. Ist CI grün, startet **„Web deploy“** automatisch.
Die Web-App ist danach unter `https://kalender-eov.pages.dev` erreichbar.

---

## 6. iPhone vorbereiten und Dev-Client installieren

### 6.1 Einmalig am PC

1. **iTunes von apple.com** installieren – **nicht** aus dem Microsoft Store:
   https://www.apple.com/de/itunes/ → „Windows-Version herunterladen“ (64-Bit). Danach iPhone per USB anschließen,
   auf dem iPhone „Diesem Computer vertrauen“ bestätigen.
2. **Sideloadly** installieren: https://sideloadly.io

### 6.2 Auf dem iPhone

- **Entwicklermodus**: Einstellungen → Datenschutz & Sicherheit → **Entwicklermodus** → an → Neustart → bestätigen.
  (Der Punkt erscheint evtl. erst nach dem ersten Sideload.)

### 6.3 Dev-Client bauen

GitHub → **Actions → „iOS build“ → Run workflow → variant: `dev`** → „Run workflow“.
Dauer ca. 20–40 Minuten. Danach im Lauf unten unter **Artifacts** `Kalender-dev-<nr>` herunterladen und entpacken →
`Kalender-dev.ipa`. Die Zusammenfassung des Laufs zeigt die verbrauchten Minuten (öffentliches Repo: kostenlos).

### 6.4 Installieren

1. Sideloadly öffnen, iPhone ist oben ausgewählt.
2. `.ipa` in das Fenster ziehen, **deine Apple-ID** eintragen (kostenlose ID genügt) → **Start** → Apple-ID-Passwort / 2FA.
3. Erster Start: iPhone → Einstellungen → Allgemein → **VPN & Geräteverwaltung** → deine Apple-ID → **Vertrauen**.

> Grenzen der kostenlosen Apple-ID: max. **3** selbst installierte Apps gleichzeitig (Kalender Dev + Kalender + ggf. SideStore)
> und max. **10 App-IDs pro 7 Tage**. Die Bundle-IDs `de.elkalender.app` / `de.elkalender.app.dev` ändern sich nie.

---

## 7. Erster Start & Login (Dev-Client)

### 7.1 Windows-Firewall freigeben (einmalig)

PowerShell **als Administrator**:

```powershell
New-NetFirewallRule -DisplayName "Expo Metro (Kalender)" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow -Profile Private
```

Dein WLAN muss in Windows als **privates Netzwerk** eingestuft sein (Einstellungen → Netzwerk → WLAN → Eigenschaften → „Privat“).
Wenn Windows beim ersten Start von Node nach Zugriff fragt: „Private Netzwerke“ erlauben.

### 7.2 Entwicklungsserver starten

```powershell
cd L:\Kalender-App
npm start
```

iPhone und PC im **selben WLAN**. „Kalender Dev“ auf dem iPhone öffnen → der Server erscheint unter „Development servers“
(oder den QR-Code im Terminal mit der iPhone-Kamera scannen). Die Frage nach **lokalem Netzwerk** mit „Erlauben“ beantworten.

### 7.3 Anmelden

E-Mail-Adresse eingeben → **Code senden** → 6-stelligen Code aus der Mail eingeben (iOS schlägt ihn über der Tastatur vor)
→ du landest auf „Heute“. Danach **3.6** erledigen.

### 7.4 Kalender einrichten (ab Phase 1)

1. **Menü** (unten links) → **Einstellungen** → **iCloud-Kalender** → „Zugriff erlauben“ → **Vollzugriff**.
2. Jedem Kalender einen **Bereich** zuordnen, nicht benötigte **ausblenden**, optional einen Kalender als
   **Schreibziel** eines Bereichs wählen (neue Termine dieses Bereichs landen dann in iCloud).
3. Beim ersten Termin mit Erinnerung fragt iOS nach **Mitteilungen** → „Erlauben“
   (sonst später: Einstellungen → **Erinnerungen**).
4. **Sync** in den Einstellungen zeigt „Synchron“; am PC erscheinen iCloud-Termine danach schreibgeschützt.

---

## 8. Alltag: Release-App, Neusignieren, Updates

- **Release-App** (läuft ohne PC): Actions → „iOS build“ → `release` → `.ipa` wie in 6.4 installieren.
  Benötigt die Supabase-Secrets aus Schritt 5.
- **Alle 7 Tage neu signieren**: Die kostenlose Signatur läuft nach 7 Tagen ab, dann startet die App nicht mehr.
  Sideloadly öffnen, **dieselbe Apple-ID**, dieselbe `.ipa` (oder eine neuere) → Start.
  **Die App nie löschen, immer nur darüber installieren** – sonst sind die lokalen Daten weg.
  Tipp: wöchentliche Erinnerung im Kalender, z. B. sonntags.
- **Alternative SideStore** (erneuert die Signatur auf dem iPhone selbst, ohne PC): https://docs.sidestore.io –
  Einrichtung einmalig mit PC; zählt als eine der 3 Apps.
- **JS-Änderungen** brauchen keinen neuen Build: `npm start`, Dev-Client lädt den neuen Stand.
  Neuer iOS-Build nur bei nativen Änderungen (neue native Pakete, Plugins, `app.config.ts`, `modules/`).
- **Sichern**: Einstellungen → **Export** → „Daten exportieren“ → im Teilen-Menü „In Dateien sichern“
  (am PC landet die Datei im Download-Ordner). Ergänzt das wöchentliche Server-Backup aus Schritt 10.

---

## 8a. Schnellerfassung per Kurzbefehl und Back-Tap (ab Phase 2)

Die App öffnet sich über ihr URL-Schema, ganz ohne Extension oder Siri. Die Release-App nutzt `kalender://`, die
Entwicklungs-App `kalender-dev://`. Die Schritte unten verwenden die Release-App. Für den Dev-Client ersetzt du
`kalender://` durch `kalender-dev://`.

**Kurzbefehl „Schnellerfassung“ (öffnet das Eingabe-Sheet)**

1. App **Kurzbefehle** öffnen → **+** (neuer Kurzbefehl).
2. Oben auf den Namen tippen → **Umbenennen** → `Schnellerfassung`.
3. **Aktion hinzufügen** → nach `URL öffnen` suchen → **URL öffnen** wählen.
4. In das URL-Feld `kalender://capture` eintragen → **Fertig**.
5. Test: Kurzbefehl antippen. Die App öffnet sich mit dem Eingabefeld, auch wenn sie vorher geschlossen war.

**Kurzbefehl „Diktat in Inbox“ (speichert gesprochenen Text direkt in die Inbox)**

1. **Kurzbefehle** → **+** → umbenennen in `Diktat in Inbox`.
2. **Aktion hinzufügen** → `Text diktieren` → **Text diktieren** (Sprache: Deutsch).
3. **Aktion hinzufügen** → `URL-Codierung` suchen → **URL codieren** (Modus: Codieren). Als Eingabe ist automatisch
   „Diktierter Text“ gesetzt.
4. **Aktion hinzufügen** → **URL öffnen**. In das Feld `kalender://capture?text=` tippen und direkt dahinter über
   **Variable auswählen** die Variable **URL-codierter Text** einsetzen → **Fertig**.
5. Test: Kurzbefehl starten, etwas sagen, zum Beispiel „Morgen Akkus laden“. Die App zeigt kurz „In der Inbox“ und
   schließt das Fenster. Der Eintrag steht in der Inbox und kann dort umgewandelt werden.

**Back-Tap (zweimal oder dreimal auf die iPhone-Rückseite tippen)**

1. **Einstellungen** → **Bedienungshilfen** → **Tippen** → ganz unten **Auf Rückseite tippen**.
2. **Doppeltippen** → unter „Kurzbefehle“ **Schnellerfassung** wählen.
3. Zurück → **Dreifachtippen** → **Diktat in Inbox** wählen.

Hinweis: Was du per Diktat-Link speicherst, landet zuerst unverändert in der Inbox. Erkennung (Termin, Aufgabe, `#Bereich`)
passiert beim Umwandeln dort oder direkt im Eingabe-Sheet der Schnellerfassung.

## 9. Web-App am PC als App installieren (Microsoft Edge)

1. `https://kalender-eov.pages.dev` in **Microsoft Edge** öffnen und anmelden (Code per Mail, wie am iPhone).
2. Menü **⋯ → Apps → „Diese Website als App installieren“** (oder das App-Symbol rechts in der Adressleiste) → „Installieren“.
3. „Kalender“ erscheint im Startmenü und kann an die Taskleiste angeheftet werden.

---

## 10. Backups

- **Automatisch**: jeden Sonntag 03:41 UTC (Workflow „Supabase backup“), 90 Tage aufbewahrt, **verschlüsselt**.
  Manuell: Actions → „Supabase backup“ → Run workflow.
- **Wiederherstellen/Lesen**: Artefakt herunterladen und entpacken, dann in **Git Bash** (kommt mit Git für Windows):

```bash
cd ~/Downloads
gpg --pinentry-mode loopback -o kalender-backup.tar.gz -d kalender-backup-JJJJ-MM-TT.tar.gz.gpg
tar -xzf kalender-backup.tar.gz
```

Die Passphrase ist `BACKUP_PASSPHRASE`. Danach liegen `schema.sql`, `data.sql`, `roles.sql` im Ordner `backup/`.

- Dateianhänge (Storage) sind **nicht** im Backup – sie bleiben in Supabase Storage.

---

## 11. Betrieb im Free-Tier

- **Keepalive**: Supabase pausiert Free-Projekte nach einer Woche ohne Aktivität. Der Workflow „Supabase keepalive“
  pingt täglich. **Achtung:** GitHub deaktiviert Zeitpläne in öffentlichen Repos nach **60 Tagen ohne Repo-Aktivität**
  (du bekommst vorher eine Mail). Dann unter Actions → Workflow → „Enable workflow“ klicken oder einen Commit pushen.
- Ist das Projekt doch pausiert: Supabase-Dashboard → Projekt → „Restore“.
- **Speicher**: Free-Tier 500 MB Datenbank, 1 GB Dateien. Die App warnt ab 800 MB Dateien (ab Phase 2).

---

## 12. Fallback: Codemagic (falls GitHub-macOS-Runner nicht verfügbar sind)

1. https://codemagic.io → mit GitHub anmelden → Repository `kalender` hinzufügen.
2. App-Einstellungen → **Environment variables**: Gruppe `supabase` mit `EXPO_PUBLIC_SUPABASE_URL` und
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` anlegen.
3. Build starten → Workflow `ios-dev` oder `ios-release` (aus `codemagic.yaml`, gleiches Build-Skript wie GitHub).
   Die `.ipa` liegt unter Artifacts. Im Free-Plan ist das Monatskontingent an macOS-Minuten begrenzt.

---

## Fehlerbehebung

| Problem                            | Lösung                                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| App zeigt „Einrichtung fehlt“      | `.env` fehlt/leer (Dev) bzw. GitHub-Secrets fehlen (Release, Web) → Schritt 3.5 / 5, neu starten/bauen     |
| Dev-Client findet den PC nicht     | Gleiches WLAN? Netzwerk „Privat“? Firewall-Regel 7.1? Alternativ `npx expo start --dev-client --tunnel`    |
| „Zu viele Versuche“ beim Code      | 60 Sekunden warten; Supabase begrenzt Mails pro Stunde                                                     |
| App startet nach einer Woche nicht | Signatur abgelaufen → Schritt 8 (Neusignieren), **nicht** löschen                                          |
| Web-Deploy übersprungen            | Cloudflare- oder Supabase-Secrets fehlen (Hinweis im Workflow-Lauf)                                        |
| Keine iCloud-Termine sichtbar      | iOS-Einstellungen → Apps → Kalender Dev/Kalender → Kalender: **Vollzugriff**; Kalender nicht ausgeblendet? |
| Keine Erinnerungen                 | iOS-Einstellungen → Apps → … → Mitteilungen an; in der App unter Einstellungen → Erinnerungen prüfen       |
| `db push` verbindet nicht          | `--remote` vergessen: `npx supabase@3.5.0 db push --remote` (ohne zielt CLI 3.x auf lokales Docker)        |
