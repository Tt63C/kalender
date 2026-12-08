# Projekt-Prompt: Persönliche Kalender- & Tages-App (Arbeitstitel „Kalender“)

> Für Claude Code. Lege diese Datei als `PROMPT.md` ins leere Projektverzeichnis und starte mit:
> „Lies PROMPT.md vollständig und beginne mit Abschnitt 12.“

---

## 0. So arbeitest du – lies das zuerst

1. Lies dieses Dokument komplett, bevor du irgendetwas tust.
2. Lege als Erstes an:
   - `CLAUDE.md` – Kurzfassung: Ziel, Stack, harte Regeln (Abschnitt 2), wichtigste Befehle.
   - `docs/ROADMAP.md` – alle Phasen aus Abschnitt 10 als Checkbox-Liste.
   - `docs/DECISIONS.md` – jede technische Entscheidung mit Datum, Begründung, geprüfter Version und Doku-Link.
3. Arbeite strikt phasenweise. Vor jeder Phase: Plan (betroffene Dateien, Schritte, Risiken, offene Fragen) im Plan Mode → **warte auf mein „OK“**.
4. Nach jedem Teilschritt müssen `npm run typecheck`, `npm run lint` und `npm test` grün sein. Dann committen (Conventional Commits, kleine Commits).
5. **Keine API, Version oder Parameternamen aus dem Gedächtnis.** Prüfe vor dem Schreiben die aktuelle offizielle Doku (Expo SDK, expo-calendar, expo-notifications, expo-sqlite, Drizzle, AlarmKit, Vision, Supabase, Open-Meteo, Gemini API, GitHub Actions Runner-Images). Notiere die verwendete Version in `docs/DECISIONS.md`.
6. Ich kann Code lesen, aber nicht selbst schreiben. Am Ende jeder Phase lieferst du:
   - eine Anleitung mit kopierbaren **PowerShell**-Befehlen,
   - eine **iPhone-Testcheckliste** (Schritt für Schritt, mit erwartetem Ergebnis),
   - eine ehrliche Liste dessen, was du nicht selbst testen konntest (alles iOS-Native).
7. Nichts als „fertig“ melden, das Stubs, TODOs, Mock-Daten oder auskommentierten Code enthält.
8. Wenn etwas nur mit Kosten oder unter Verletzung von Abschnitt 2 umsetzbar ist: **stoppen**, Alternativen nennen, mich entscheiden lassen.
9. Bei Unklarheiten fragen statt raten.

---

## 1. Ziel

Eine persönliche Kalender- und Tages-App für **genau einen Nutzer (mich)**, gleichwertig **privat und beruflich** (Film/Creator: Kamera, Creative Direction, Postproduktion).
Hauptgerät: iPhone. Am Windows-PC habe ich Zugriff auf dieselben Daten.

Kern: Kalender mit selbst erstellbaren Bereichen und Farben · Erinnerungen und echte Wecker mit Smart Wake · Habits mit Streaks · Morning Hub (Termine, Wetter, Outfit, Habits) · Listen · Notizen · Personen · Dateianhänge · abendlicher Check-in · zuschaltbares Film-Modul · digitaler Kleiderschrank.

---

## 2. Harte Rahmenbedingungen (nicht verhandelbar)

- **Kosten: 0 €.** Keine kostenpflichtigen Dienste, keine Abos, keine Kreditkarte. Nur Free Tiers.
- **Kein Mac.** Entwicklung unter Windows 11 (PowerShell, Git for Windows, Node LTS). iOS-Builds ausschließlich in der Cloud (GitHub-Actions-macOS-Runner; Fallback Codemagic Free).
- **Kein bezahlter Apple-Developer-Account.** Installation per Sideloading mit kostenloser Apple-ID (Sideloadly unter Windows oder SideStore). Konsequenzen, die der Code einhalten muss:
  - Signatur läuft 7 Tage → App wird neu signiert. App-Daten müssen das überleben → **Bundle-ID nie ändern**.
  - Max. 3 sideloaded Apps pro Gerät, max. 10 App-IDs pro 7 Tage.
  - **Nicht verfügbar** (darf nicht benutzt werden): Push über APNs, App Groups, iCloud/CloudKit, Sign in with Apple, Associated Domains, **App Extensions** (Widgets, Share Extension, Live Activities, Notification Service Extension).
  - Erlaubt: lokale Notifications, EventKit, AlarmKit (nur feste Alarme), Kamera, Fotos, Standort, Kontakte, Netzwerk, MapKit, Vision, PDFKit.
- **Gerät:** iPhone 14 Pro mit iOS 26 → Deployment Target **iOS 26.0**. **Kein Apple Intelligence** → keine Foundation Models.
- **Single-User.** Kein Teilen, keine Multi-User-Logik, aber sauberes Auth und Row Level Security.
- **Offline-first auf dem iPhone:** Alles muss ohne Netz lesbar und änderbar sein; Sync läuft, sobald Netz da ist.
- **Datenschutz-Regel für AI (strikt):** An eine Cloud-AI dürfen **nur** Habit-Daten, Kleiderschrank-Daten (ohne Fotos) und Wetterdaten. **Niemals** Termine, Termintitel, Zeiten, Orte, Personen, Notizen, Listen, Dateien, Bereichsnamen oder daraus abgeleitete Informationen. Technisch erzwingen (Abschnitt 7.9).
- UI-Sprache **Deutsch**. Code, Bezeichner und Kommentare **Englisch**.

---

## 3. Tech-Stack

| Ebene | Wahl |
|---|---|
| App | Expo (neueste stabile SDK, New Architecture), React Native, TypeScript `strict`, expo-router; Plattformen iOS + Web |
| Native Erweiterungen | Lokale Expo Modules in Swift unter `/modules` |
| Lokale DB (iOS) | expo-sqlite + Drizzle ORM (Migrationen laut Drizzle-Doku für Expo) |
| Backend | Supabase Free: Postgres, Auth (E-Mail-OTP-Code), Storage, Edge Functions |
| State | Zustand (UI-State); TanStack Query nur im Web |
| Validierung | zod |
| Datum/Zeit | date-fns v4 + @date-fns/tz; Wiederholungen: rrule |
| Wetter | Open-Meteo (kostenlos, ohne Key) |
| AI | Gemini API Free Tier, ausschließlich über Supabase Edge Function |
| Windows-PC | Expo-Web-Export als **PWA**, kostenlos gehostet (Cloudflare Pages bevorzugt), in Microsoft Edge als App installiert |
| Icons | lucide-react-native |
| Tests | Jest (jest-expo) + @testing-library/react-native |
| CI | GitHub Actions (Linux für Tests, macOS für iOS-Build) |

Keine schweren Kalender-UI-Bibliotheken: Tag-, 3-Tage-, Wochen-, Monats- und Agenda-Ansicht als **eigene Komponenten**, damit iOS und Web identisch funktionieren.

---

## 4. Architektur

```
/app                         expo-router Screens
/src/features/<feature>/     calendar, areas, habits, checkin, lists, notes, people,
                             attachments, hub, alarms, weather, wardrobe, ai, film,
                             settings, sync
/src/db                      Drizzle-Schema (SQLite), Migrationen, Repositories
/src/shared                  zod-Modelle, Theme/Design-Tokens, Utils
/modules/alarm-kit           Swift: AlarmKit
/modules/calendar-ext        Swift: nur falls expo-calendar externe IDs nicht liefert
/modules/doc-text            Swift: PDFKit-Text + Vision-OCR            (Phase 4)
/modules/subject-lift        Swift: Vision-Freistellung                 (Phase 4)
/modules/travel-eta          Swift: MapKit-Fahrzeit                     (Phase 4)
/plugins                     Expo Config Plugins
/supabase/migrations         SQL – Source of Truth für den Server
/supabase/functions/ai-coach Edge Function
/.github/workflows           CI, iOS-Build, Keepalive, Backup, Web-Deploy
/docs                        ROADMAP, DECISIONS, INSTALL
```

**Datenzugriff** über ein `Repository`-Interface pro Entität. Die UI kennt nur das Interface.
- `NativeRepository` (iOS): liest/schreibt ausschließlich lokal in SQLite; die Sync-Engine gleicht mit Supabase ab.
- `WebRepository` (PWA): direkt gegen Supabase; TanStack-Query-Cache in IndexedDB persistiert (Offline-Lesen am PC).

---

## 5. Datenmodell

**Gemeinsame Spalten jeder synchronisierten Tabelle:**
`id uuid` (vom Client erzeugt, expo-crypto `randomUUID`), `user_id uuid` (default `auth.uid()`), `created_at`, `updated_at` (Client setzt bei jeder Änderung, UTC), `server_updated_at` (nur Server, per Trigger `now()`), `deleted_at` (Soft Delete, sonst `null`).
Lokal zusätzlich: `_dirty integer` (0/1).
Zeiten immer in UTC speichern, Anzeige in `Europe/Berlin`.

| Tabelle | Spalten (zusätzlich) |
|---|---|
| `areas` (Bereiche) | name, color `#RRGGBB`, icon, scope `'work'\|'private'`, film_enabled bool, default_occasion `'casual'\|'smart'\|'set'\|'sport'`, sort_order, archived bool |
| `events` (nur in der App) | area_id, title, start_at, end_at, all_day, rrule null, exdates text[], location_text, notes, travel_minutes null, prep_minutes null, smart_wake bool default true, film_status `'fix'\|'option_1'\|'option_2'\|'cancelled'` null, call_at null, wrap_at null, shoot_day_no null, shoot_day_total null, pending_ical_export bool default false |
| `external_event_meta` (Overlay für iCloud-Termine) | external_key (unique pro user), area_id, travel_minutes, prep_minutes, smart_wake, film_status, call_at, wrap_at, shoot_day_no, shoot_day_total |
| `external_event_mirror` (Kopie für den PC, nur lesen) | external_key, calendar_title, title, start_at, end_at, all_day, location_text, last_seen_at |
| `calendar_mappings` | ical_calendar_id, calendar_title, area_id, include bool, is_write_target bool |
| `reminders` | target_type `'event'\|'external_event'`, target_ref, offset_minutes, kind `'notification'\|'alarm'` |
| `people` | name, emails text[], phones text[], role, device_contact_id null, notes |
| `event_people` | target_type, target_ref, person_id |
| `lists` | area_id, title, kind `'checklist'\|'list'`, sort_order |
| `list_items` | list_id, text, done bool, sort_order, due_date null |
| `notes` | area_id null, title, body_md, target_type null, target_ref null |
| `attachments` | owner_type `'event'\|'external_event'\|'area'\|'note'\|'list'`, owner_ref, storage_path, file_name, mime_type, size_bytes, pinned_offline bool |
| `habits` | area_id null, title, icon, color, schedule_type `'daily'\|'weekdays'\|'times_per_week'`, weekdays int[] (1=Mo…7=So), target_per_week null, streak_mode `'strict'\|'freeze'\|'weekly_target'`, freezes_per_week default 1, reminder_time `'HH:MM'` null, active bool |
| `habit_logs` | habit_id, day `'YYYY-MM-DD'` (lokales Datum), status `'done'\|'skipped'\|'freeze'`; unique(habit_id, day) |
| `checkins` | day, rating 1–5 null, text null |
| `wardrobe_items` | name, category `'top'\|'bottom'\|'outer'\|'shoes'\|'accessory'\|'onepiece'`, colors text[], warmth 1–5, rain_ok bool, occasions text[], photo_path null, last_worn_at null |
| `outfit_logs` | day, item_ids uuid[], source `'rule'\|'ai'\|'manual'` |
| `briefings` | day, kind `'morning'\|'evening'`, body_md, ai_body_md null |
| `settings` | key, value jsonb; unique(user_id, key) |

- SQLite: Arrays und JSON als JSON-Text, Booleans als 0/1. Mapping zentral in den Repositories.
- Supabase: RLS auf **allen** Tabellen – select/insert/update/delete nur wenn `user_id = auth.uid()`. Trigger setzt `server_updated_at`. Storage-Bucket `attachments` privat, Policies auf Pfadpräfix `<user_id>/`.
- zod-Schemas in `/src/shared/models` sind die Referenz. Test `schema-parity.test.ts` prüft zod-Keys gegen Drizzle-Spalten. Die Sync-Engine validiert jede gepullte Zeile mit zod und loggt Abweichungen deutlich.

---

## 6. Sync-Engine (nur iOS)

- Reihenfolge: erst **Push**, dann **Pull**.
- **Push:** je Tabelle alle Zeilen mit `_dirty = 1`, Upsert in Batches à 100; bei Erfolg `_dirty = 0`. Fehler → Retry mit exponentiellem Backoff. Niemals Daten verwerfen.
- **Pull:** je Tabelle Zeilen mit `server_updated_at > cursor` (lokale Tabelle `sync_state`), sortiert, Seiten à 500. Lokal übernehmen, wenn die lokale Zeile nicht dirty ist **oder** `remote.updated_at > local.updated_at` (Last-Write-Wins). Cursor = größtes `server_updated_at`.
- **Auslöser:** App-Start, App kommt in den Vordergrund, 2 s nach lokaler Änderung (debounced), alle 5 min im Vordergrund, Netz kommt zurück.
- **Löschen** = `deleted_at` setzen; endgültig entfernen nach 30 Tagen.
- **Sync-Status** sichtbar (synchron / ausstehend / offline / Fehler) + Details in den Einstellungen.
- **Tests:** Konflikt, Offline-Warteschlange, Löschung, Paging, Abbruch mitten im Sync.

---

## 7. Funktionen im Detail

### 7.1 Bereiche & Modus
- Bereiche frei erstellbar: Name, Farbe (12er-Palette für Dark Mode), Icon, Scope Arbeit/Privat, Film-Modul an/aus, Standard-Anlass für Outfits.
- Beim ersten Start anlegen: „Arbeit“ (work, Film an) und „Privat“ (private).
- Bereichsseite mit Tabs: **Termine · Listen · Notizen & Dateien · Habits**.
- Navigation der App: Seitenmenü statt Tab-Bar, Bereiche direkt im Menü → **siehe 13.1**.
- Globaler **Modus-Umschalter** (im Seitenmenü, siehe 13.1): Alle / Arbeit / Privat. Filtert Kalender, Hub und Listen. Zustand bleibt gespeichert.
- Termine erscheinen in der Farbe ihres Bereichs.

### 7.2 Kalender
- Ansichten: Tag, 3 Tage, Woche, Monat, Agenda. Wischen zwischen Zeiträumen, „Heute“-Button, Linie für die aktuelle Uhrzeit, Anzeige von Überschneidungen.
- Eigene Termine: anlegen, bearbeiten, löschen, ganztägig, Wiederholung (täglich / wöchentlich an Tagen / monatlich / jährlich; Ende nach Datum oder Anzahl), Ausnahmen (einzelnes Vorkommen ändern/löschen).
- **iCloud (Hybrid):** iCloud-Kalender lesen/schreiben über EventKit (expo-calendar, Full-Access-Berechtigung). In den Einstellungen wird jeder iCloud-Kalender einem Bereich zugeordnet oder ausgeblendet. Ein Bereich kann einen iCloud-Kalender als **Schreibziel** haben (Standard: „Arbeit“ → iCloud-Kalender meiner Wahl; „Privat“ → nur App).
- **Overlay:** Zusatzdaten für iCloud-Termine (Bereich, Film-Status, Call-Time, Fahrzeit, Personen, Anhänge, Erinnerungen) liegen in `external_event_meta`.
  `external_key` = `<calendarItemExternalIdentifier>|<Start des Vorkommens als ISO>` bei Wiederholungen, sonst `<calendarItemExternalIdentifier>`.
  Prüfe, ob expo-calendar diese ID liefert; falls nicht, Modul `/modules/calendar-ext` (Swift). Die gerätelokale `eventIdentifier` nie als Sync-Schlüssel verwenden.
- **Mirror für den PC:** Bei jedem Sync schreibt das iPhone iCloud-Termine von −30 bis +180 Tagen in `external_event_mirror`; nicht mehr vorhandene werden soft-deleted. Am PC sind iCloud-Termine schreibgeschützt (Hinweis „Bearbeiten am iPhone“).
- **Weiterleitung (Phase 2):** Am PC in einem Bereich mit iCloud-Schreibziel angelegte Termine bekommen `pending_ical_export = true`; das iPhone legt sie beim nächsten Sync per EventKit in iCloud an, übernimmt die Zusatzdaten ins Overlay und löscht den App-Termin.
- **Schnelleingabe (Phase 2):** Textfeld, z. B. „Do 7 Uhr Dreh Offenbach 10h“ → Vorschau → Speichern. Lokaler Parser (chrono-node, deutsche Locale + eigene Regeln), **keine AI**. Tests mit mind. 30 deutschen Beispielsätzen.
  → Wird mit der Inbox-Erkennung (13.2) zu **einem** gemeinsamen Parser zusammengeführt.

### 7.3 Erinnerungen (lokale Notifications)
- Pro Termin mehrere Erinnerungen (Vorlagen: 0, 5, 15, 30, 60 min, 1 Tag, eigene).
- expo-notifications, **nur lokale** Notifications, kein APNs.
- iOS hält max. 64 geplante lokale Notifications. Der Scheduler plant immer nur die nächsten fälligen (Priorität: Smart-Wake-Fallback → Check-in → Morgen/Abend → Termine nach Zeit) und plant bei jedem App-Start und Sync neu.
- Tippen auf eine Notification öffnet den passenden Screen (Deep Link über expo-router).

### 7.4 Wecker & Smart Wake (AlarmKit)
- Natives Modul `/modules/alarm-kit` (Swift, iOS 26) mit JS-API:
  `getAuthorizationStatus()`, `requestAuthorization()`, `scheduleFixedAlarm({ id, date, title, snoozeMinutes })`, `cancelAlarm(id)`, `listAlarms()`.
  Info.plist: `NSAlarmKitUsageDescription` (deutsch). **Nur feste Alarme**, keine Countdown-Alarme (die brauchen eine Live Activity = Extension = nicht erlaubt).
  Alarm-UI: Stopp + Schlummern + zweiter Button „Hub öffnen“, der die App auf dem Morning Hub öffnet (App Intent; prüfe die aktuelle AlarmKit-Doku). Falls das nicht geht: lokale Notification 1 min nach dem Alarm, die den Hub öffnet.
- **Smart Wake** berechnet die Weckzeit für morgen:
  - Anker = erster Termin morgen mit `smart_wake = true` und Status ≠ `cancelled`; `option_2` zählt nicht. Bei Film-Terminen `call_at`, falls gesetzt, sonst `start_at`.
  - Weckzeit = Anker − Fahrzeit − Vorbereitung − Puffer.
  - Fahrzeit: Wert am Termin › (Phase 4) MapKit-ETA ab Zuhause › Standard aus Einstellungen (30 min). Vorbereitung Standard 45 min, Puffer 10 min.
  - Grenzen: nie früher als „frühestens“ (Standard 04:00), nie später als der Standardwecker des Wochentags. Kein Termin → Standardwecker des Wochentags oder keiner (Einstellung pro Wochentag).
- Neu berechnen bei: App-Start, Sync, Terminänderung, Abendvorschau. Alarm-ID stabil `smartwake-YYYY-MM-DD`; erst canceln, dann neu planen.
- Der Hub zeigt die Herleitung, z. B. „Wecker 05:40 = Call 07:00 − 35 Fahrt − 45 Vorbereitung“. Manuelle Überschreibung pro Tag möglich.
- **Bekanntes AlarmKit-Problem:** Zwei Alarme in derselben Minute können stumm bleiben → eigene Alarme nie in dieselbe Minute legen; Hinweis in den Einstellungen, keinen Wecker der Uhr-App in dieselbe Minute zu legen.
- Fallback, wenn AlarmKit nicht autorisiert ist: lokale Notification mit Ton + deutliche Warnung im Hub.
- Reine Funktion `computeSmartWake()` mit mind. 15 Unit-Tests (inkl. Sommer-/Winterzeit, kein Termin, Termin nach Mitternacht, ganztägiger Termin).

### 7.5 Abend-Check-in (Journey, smart)
- Zeit = max(Fensterbeginn 20:00, Ende des letzten Termins heute + 30 min), höchstens 23:00. Alle Werte einstellbar.
- Lokale Notification `checkin-YYYY-MM-DD`, bei Änderungen neu geplant.
- Check-in-Screen: heutige Habits abhaken, Bewertung 1–5, Freitext → `checkins`.
- Reine Funktion `computeCheckinTime()` + Tests.

### 7.6 Habits & Streaks
- Habit: Titel, Icon, Farbe, Bereich (optional), Rhythmus (täglich / bestimmte Wochentage / X-mal pro Woche), Erinnerungszeit (optional).
- **Streak-Modus pro Habit einstellbar:**
  - streng – ein fälliger, nicht erledigter Tag setzt auf 0,
  - Joker – N Freeze-Tage pro Woche werden automatisch verbraucht,
  - Wochenziel – die Serie zählt Wochen mit erreichtem Ziel.
- Anzeige: aktuelle Serie, Rekord, Heatmap (letzte 26 Wochen), Wochenfortschritt.
- **Reaktivierung:** Habit seit X Tagen (Standard 7) nicht erledigt → Frage im Hub, z. B. „Lesen seit 9 Tagen nicht – heute wieder?“ mit Buttons *Heute einplanen / Pausieren / Archivieren*.
- Vorschläge für neue Habits kommen vom AI-Coach (7.9), immer nur nach Bestätigung.
- Reine Funktionen `computeStreak()` und `weeklyProgress()` mit Tests für alle 3 Modi.

### 7.7 Morning Hub & Briefings
- Startscreen am Morgen (Standard bis 12:00, danach Tages-Zeitstrahl auf demselben Screen „Heute“, siehe 13.1): Datum · Weckzeit / „Losfahren um“ · Wetter (jetzt, Min/Max, stündlich bis abends, Regenwahrscheinlichkeit, Wind) · Outfit-Vorschlag · Termine heute (nach Modus gefiltert) · Habits heute zum Abhaken · heute fällige Listenpunkte · Reaktivierungsfragen · AI-Coach-Hinweis.
- Der Briefing-Text zu den Terminen wird **lokal aus Vorlagen** erzeugt, keine AI. Beispiel:
  „Heute 3 Termine. Erster: 07:00 Dreh (Call), 35 min Fahrt – losfahren 06:25. 4–9 °C, Regen ab 14 Uhr (70 %). Gym: 1/3 diese Woche.“
- **Morgen-Push:** lokale Notification 2 min nach der Weckzeit mit Kurzfassung.
- **Abendvorschau:** lokale Notification zur eingestellten Zeit (Standard 21:00): erster Termin morgen, Weckzeit, Wetter, Outfit-Idee.
  → Standardmäßig ersetzt durch den Abend-Flow (13.10); Einstellung „getrennt“ stellt dieses Verhalten wieder her.
- Beide werden bei jeder Datenänderung mit aktuellem Inhalt neu geplant.
- Briefings in `briefings` speichern, damit der PC sie anzeigen kann.

### 7.8 Wetter
- Open-Meteo Forecast-API. Standort per expo-location, Fallback „Zuhause“ aus den Einstellungen.
- Stündlich: Temperatur, gefühlte Temperatur, Niederschlagswahrscheinlichkeit, Niederschlag, Wettercode, Wind. Täglich: Min/Max, Sonnenauf-/-untergang. Parameternamen in der aktuellen Doku prüfen.
- Lokaler Cache (offline anzeigbar, mit Zeitstempel). Abruf beim Öffnen, höchstens alle 30 min.

### 7.9 AI-Coach (Gemini Free Tier) – Datenschutz technisch erzwingen
- Nur über Supabase Edge Function `ai-coach`. API-Key ausschließlich als Function-Secret, nie in der App.
- Modellname als Secret `GEMINI_MODEL` (aktuelles Flash-Modell des Free Tiers).
- Der Payload wird nur in `src/features/ai/payload.ts` gebaut; zod-Schema mit `.strict()`. **Erlaubt sind ausschließlich:**
  - Habits: Titel, Rhythmus, Streak-Werte, letzte erledigte Tage, Statistik,
  - Kleiderschrank: Name, Kategorie, Farben, Wärme, rain_ok, Anlässe, last_worn_at (keine Fotos),
  - Wetter: Zahlenwerte.
- Die Edge Function validiert dasselbe Schema und lehnt alles andere mit 400 ab.
- Ein Test beweist, dass Felder aus events, external_*, people, notes, lists, attachments und areas den Payload nie erreichen können.
- Aufgaben:
  - (a) Coach-Hinweis morgens (max. 2 Sätze, deutsch),
  - (b) Vorschläge für neue oder vernachlässigte Habits,
  - (c) Stil-Bewertung der 3 lokal erzeugten Outfit-Vorschläge.
- Antworten als strukturiertes JSON, mit zod validiert. Höchstens 1 Coach- und 1 Outfit-Aufruf pro Tag, Ergebnis gecacht. Bei Fehler, Limit oder offline: Bereich still ausblenden.
- Jede Änderung, die aus einem AI-Vorschlag folgt, passiert erst nach meiner Bestätigung.
- Hinweis in den Einstellungen: Im Gratis-Tier kann Google die Eingaben zur Produktverbesserung nutzen.

### 7.10 Listen & Checklisten
- Pro Bereich. Punkte mit optionaler Fälligkeit, Abhaken, Sortieren per Drag, erledigte einklappen.

### 7.11 Notizen
- Markdown-Notizen (Editor + Vorschau), optional verknüpft mit Bereich, Termin oder Person.
- Lokale Volltextsuche (SQLite FTS5, falls in expo-sqlite aktivierbar, sonst LIKE).

### 7.12 Personen
- Name, mehrere E-Mail-Adressen/Telefonnummern, Rolle, Notiz. Import einzelner Kontakte aus dem iPhone (expo-contacts).
- Schnellaktionen: Anrufen (`tel:`), Mail (`mailto:`), WhatsApp (`https://wa.me/<Nummer>`).
- Verknüpfung mit Terminen; die Personenseite zeigt kommende und vergangene gemeinsame Termine.
- **Keine** „lange nicht gesprochen“-Erinnerungen.

### 7.13 Dateianhänge
- An Termine, iCloud-Termine (Overlay), Bereiche, Notizen, Listen. Quellen: Dateien (expo-document-picker), Fotos/Kamera (expo-image-picker).
- Bilder vor dem Upload verkleinern (max. 1600 px Kantenlänge, JPEG 0.8). Upload nach Supabase Storage.
- Offline: Anhänge von Terminen der nächsten 48 h und alle „offline angehefteten“ werden lokal gespeichert. PDF-Anzeige in der App (react-native-webview), Bilder mit expo-image.
- Speicheranzeige in den Einstellungen, Warnung ab 800 MB (Free-Limit 1 GB).

### 7.14 Film-Modul (pro Bereich zuschaltbar)
- **Optionen-System:** Fix / 1. Option / 2. Option / Abgesagt. Optionen schraffiert (diagonale Streifen in Bereichsfarbe) mit Label „1. Opt.“ / „2. Opt.“, Abgesagt grau und durchgestrichen. Filter „nur Fix“.
- Zusatzfelder: Call-Time, Wrap, Drehtag X/Y, Motiv/Location.
- **Dispo-Import (Phase 4):** PDF oder Foto wählen → Text lokal extrahieren (`/modules/doc-text`: PDFKit; ohne Textebene Vision-OCR de-DE/en-US) → Parser sucht Datum, Call/Treffpunkt/Drehbeginn, Wrap/Drehende, Motiv/Adresse, Projekttitel → Bestätigungsmaske (alle Felder editierbar) → neuen Termin anlegen oder bestehendem Termin am selben Tag zuordnen, PDF anhängen, Smart Wake neu berechnen. **Alles lokal, keine AI.**
- Parser als reine Funktion mit Tests an mind. 8 synthetischen deutschen Dispos (verschiedene Layouts).

### 7.15 Digitaler Kleiderschrank & Outfit (Phase 4)
- Erfassung von 20–30 Kernteilen: Foto → Freistellung lokal mit Apple Vision (`VNGenerateForegroundInstanceMaskRequest`, Modul `/modules/subject-lift`) → Tags (Kategorie, Farben, Wärme 1–5, regenfest, Anlässe).
- **Outfit-Regeln lokal**, nach gefühlter Temperatur im Tageszeitraum:
  - ≥ 22 °C: Top,
  - 15–22 °C: Top + leichte Jacke optional,
  - 8–15 °C: Jacke mit Wärme ≥ 2,
  - 0–8 °C: Wärme ≥ 4,
  - < 0 °C: Wärme 5 + Accessoires.
  - Regenwahrscheinlichkeit ≥ 50 % → Jacke `rain_ok` Pflicht, Schuhe `rain_ok` bevorzugt.
  - Der Anlass kommt aus dem Standard-Anlass des Bereichs des ersten Termins (lokal ermittelt, **nicht** an die AI).
  - In den letzten 2 Tagen getragene Teile vermeiden, länger nicht getragene bevorzugen. Bis zu 3 Kombinationen.
- Die AI bewertet optional nur diese Kombinationen anhand von Kleiderschrank- und Wetterdaten.
- Button „Getragen“ → `outfit_logs` + `last_worn_at`.

### 7.16 Einstellungen
Bereiche · Zuordnung der iCloud-Kalender (inkl. Schreibziel) · Standardwecker pro Wochentag · Smart-Wake-Werte · Check-in-Fenster · Zeit der Abendvorschau · Zuhause-Standort · Modus · AI an/aus · Film-Modul · Speicher · Sync-Status · Export (JSON aller Tabellen + Dateiliste) · Abmelden.
Ergänzt durch 13.x: Standard-Verkehrsmittel + manuelle Fahrzeit je Verkehrsmittel (13.12) · Abend-Flow gemeinsam/getrennt (13.10) · Schwelle „voller Tag“ (13.9) · Zeit des Wochenrückblicks (13.11).

### 7.17 Windows-PC (PWA)
- `npx expo export -p web`, PWA-Manifest + Service Worker (Workbox) für Offline-Lesen. Kostenloses Hosting (Cloudflare Pages bevorzugt, Deploy per GitHub Action). Anleitung zur Installation als App in Microsoft Edge.
- Desktop-Layout ab 1024 px: Seitenleiste (Bereiche, Modus, Mini-Monat) + große Wochenansicht. Tastenkürzel: `N` neu, `T` heute, `1–5` Ansicht, `/` Suche.
- Kann alles anzeigen und bearbeiten, außer: iCloud-Termine (nur lesen, Weiterleitung siehe 7.2), Wecker und Notifications (nur iPhone).

---

## 8. Design

- **Minimal Dark.** Tokens in `/src/shared/theme.ts`:
  Hintergrund `#0B0B0C`, Fläche `#151517`, Fläche 2 `#1E1E21`, Linie `#2A2A2E`, Text `#F2F2F3`, Text gedämpft `#9A9AA0`, Akzent `#7C9CFF` (änderbar).
  12 Bereichsfarben mit Kontrast ≥ 4.5:1 auf „Fläche“.
- Systemschrift, 4-pt-Raster, Touch-Ziele ≥ 44 pt, Haptik beim Abhaken (expo-haptics), dezente Animationen (reanimated), Icons aus lucide-react-native, keine Emojis als UI-Icons.
- Leere Zustände mit kurzer Handlungsaufforderung.

---

## 9. Build, Installation, Betrieb (0 €)

- **Zwei iOS-Varianten:**
  - Dev-Client: Bundle-ID `<bundleId>.dev`, expo-dev-client, lädt JS per WLAN vom Windows-PC (`npx expo start --dev-client`).
  - Release: Bundle-ID `<bundleId>`, JS gebündelt, für den Alltag.
  - Zusammen mit SideStore = 3 Apps (das Maximum).
- **Bundle-ID:** frag mich nach einer eindeutigen Reverse-Domain-ID.
- **Workflow `.github/workflows/ios-build.yml`** (`workflow_dispatch`, Input `variant = dev|release`):
  checkout → Node LTS → `npm ci` → `npx expo prebuild -p ios --clean` → Xcode 26 auswählen (Runner-Label mit Xcode 26 laut aktueller GitHub-Doku) → `xcodebuild archive … CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=""` → `.app` in `Payload/` packen → als `.ipa` zippen → Artefakt hochladen.
- **Entitlement-Schutz:** Config-Plugin `plugins/withFreeAccountEntitlements` entfernt `aps-environment`, App Groups, iCloud, Sign in with Apple und Associated Domains. Ein CI-Schritt bricht ab, wenn nach dem prebuild eines davon in der `.entitlements`-Datei steht.
- Deployment Target 26.0 über expo-build-properties. Alle Info.plist-Texte deutsch (Kalender Full Access, Kontakte, Standort, Kamera, Fotos, AlarmKit, lokales Netzwerk).
- Native Rebuilds nur, wenn sich nativer Code oder Plugins ändern; JS-Änderungen laufen über den Dev-Client. Ein privates Repo hat begrenzte macOS-Minuten → zeige mir nach jedem Build den Verbrauch. Fallback bei knappen Minuten: Codemagic Free (gleiches Build-Skript).
- **`docs/INSTALL.md` für mich:**
  - Sideloadly unter Windows (iTunes von apple.com, nicht aus dem Microsoft Store),
  - alle 7 Tage mit derselben Apple-ID neu signieren, App **nie löschen**, nur überinstallieren,
  - Alternative SideStore mit automatischem Auffrischen,
  - Windows-Firewall für Node/Metro freigeben, iPhone und PC im selben WLAN.
- **Supabase:**
  - Free-Projekte pausieren nach einer Woche ohne Aktivität → Workflow `keepalive.yml` (täglich, Linux) ruft eine `ping()`-RPC auf.
  - Keine Backups im Free Tier → Workflow `backup.yml` wöchentlich (`supabase db dump`, als Artefakt) + Export in der App.
- **Secrets:** `.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` bzw. Publishable Key) nie committen; `.env.example` anlegen. Gemini-Key nur in Supabase-Secrets.
- **Auth:** Supabase E-Mail-OTP mit 6-stelligem Code (E-Mail-Template auf `{{ .Token }}` umstellen). Keine Magic Links, damit keine Associated Domains nötig sind. Session dauerhaft speichern.

---

## 10. Phasenplan

**Phase 0 – Fundament**
Repo, `CLAUDE.md`/docs, Expo-Projekt, Theme, Navigationsgerüst, Supabase (Migrationen, RLS, Trigger, OTP-Login), Jest/ESLint/Prettier/CI, iOS-Build-Workflow (Dev-Client), Entitlement-Plugin, `INSTALL.md`, PWA-Grundgerüst + Deploy.
✅ Abnahme: Dev-Client läuft per Sideload auf meinem iPhone, Login per Code klappt, Web-Version ist im Browser erreichbar und in Edge installierbar.

**Phase 1 – Kalender-Kern & Sync**
Bereiche, eigene Termine + Wiederholung, alle Ansichten, Modus, Farben, iCloud über EventKit + Zuordnung + Overlay + Mirror, lokale Erinnerungen, Sync-Engine, Export.
✅ Abnahme: Flugmodus → Termin anlegen → Netz an → Termin erscheint am PC. iCloud-Termin ist am iPhone sichtbar und bearbeitbar, am PC schreibgeschützt.

**Phase 2 – Alltag**
Habits + Streaks + Heatmap, Abend-Check-in, Listen, Notizen, Personen, Anhänge + Offline, Film-Modul (Optionen, Call/Wrap), Schnelleingabe, Weiterleitung PC → iCloud.

**Phase 3 – Morgen**
AlarmKit-Modul + Smart Wake, Wetter, Morning Hub, Briefings + Morgen-/Abend-Notifications, Edge Function `ai-coach`, Reaktivierungsfragen.

**Phase 4 – Extras**
Kleiderschrank + Freistellung + Outfit-Regeln, Dispo-Import, MapKit-Fahrzeit.

**Phase 5 – Rückblick** (aus Ergänzung 1)
Wochenrückblick (13.11), danach Review des Ideen-Parkplatzes (13.14).

Die Zuordnung der Ergänzung-1-Funktionen zu den Phasen 1–5 steht in **13.13**.

Nach jeder Phase: Release-IPA bauen, iPhone-Testcheckliste liefern, `ROADMAP.md` abhaken.

---

## 11. Definition of Done (für jedes Feature)

- Funktioniert offline auf dem iPhone und synchronisiert korrekt.
- typecheck, lint und Tests grün; neue Logik hat Unit-Tests.
- Deutsche UI-Texte, keine Platzhalter.
- Keine Verletzung von Abschnitt 2.
- `docs/DECISIONS.md` und `docs/ROADMAP.md` sind aktualisiert.

---

## 12. Erster Auftrag

Starte mit **Phase 0**. Gib mir zuerst den Plan (Plan Mode), stelle deine offenen Fragen – mindestens: Bundle-ID, Repo privat oder öffentlich, Hosting-Wahl für die PWA – und warte auf mein OK.

---

## 13. Ergänzung 1 – Navigation & neue Funktionen

> Eingearbeitet am 2026-12-08. Ergänzt die Abschnitte 1–12 und hat bei Widersprüchen **Vorrang**.
> Alle Regeln aus Abschnitt 0 und 2 gelten weiter (0 €, Gratis-Apple-ID ohne Extensions/Siri, keine Kalenderdaten an die Cloud-AI).
> Neue Tabellen und Spalten nur über **neue** Migrationen (Supabase SQL + Drizzle).

### 13.1 Navigation: Seitenmenü statt Tabs (ersetzt jede Tab-Navigation)

- expo-router **Drawer** (Seitenmenü). Keine Tab-Bar.
- **Öffnen:** Menü-Button **unten links** (einhändig erreichbar, nicht oben links) und Wischen vom linken Rand. Das Wischen nur auf Hauptscreens, in Unterseiten bleibt die iOS-Zurück-Geste.
- **Inhalt des Menüs**, von oben nach unten:
  1. Modus-Umschalter Alle / Arbeit / Privat
  2. Heute · Kalender · Inbox (mit Zähler offener Einträge) · Habits
  3. **Bereiche**, direkt als Liste mit Farbpunkt (jeder Bereich ein Eintrag) + „Bereich hinzufügen“
  4. Notizen · Personen · Papierkorb
  5. Einstellungen
- **Startscreen:** „Heute“. Bis 12:00 zeigt er den Morning Hub, danach den Tages-Zeitstrahl (gleicher Screen, anderer Fokus).
- **Plus-Button** unten rechts auf allen Hauptscreens → Universal-Eingabe (13.2). **Suche** als Lupe oben rechts (13.7).
- **Windows-PWA ab 1024 px:** Das Menü ist dauerhaft als Seitenleiste sichtbar (wie in 7.17).

### 13.2 Inbox & Universal-Eingabe

**Phase 1 (Basis):** Der Plus-Button öffnet ein einzeiliges Eingabe-Sheet mit Tastatur-Fokus. „Speichern“ legt einen Inbox-Eintrag an. Im Inbox-Screen:
- Wischen nach rechts → Bereich zuweisen,
- Wischen nach links → löschen (mit Rückgängig),
- Tippen → umwandeln in Termin, Aufgabe oder Notiz.

**Phase 2 (Erkennung, alles lokal, keine AI):**
- Datum/Uhrzeit erkannt (chrono-node, deutsche Locale) → Vorschlag **Termin**
- beginnt mit `-` oder `[]` → **Aufgabe** (Punkt in der Liste „Aufgaben“ des Bereichs)
- `#name` → Bereich, `@name` → Person verknüpfen, `!` → heute fällig
- sonst → **Notiz** in der Inbox
- Ein Chip zeigt den erkannten Typ, ein Tipp wechselt den Typ vor dem Speichern. Vorlagen-Chips (13.4) stehen darunter.
- Jeder Bereich bekommt beim Anlegen automatisch eine Liste „Aufgaben“.

**Tabelle `inbox_items`:** text, source `'app'|'shortcut'|'web'`, processed_at null (+ gemeinsame Sync-Spalten).

Tests: Parser mit mind. 30 deutschen Eingaben.

### 13.3 Schnellerfassung per Back-Tap & Diktat (Phase 2)

- URL-Schema der App (Expo `scheme`):
  - `<scheme>://capture` → öffnet direkt das Eingabe-Sheet,
  - `<scheme>://capture?text=<urlencoded>` → speichert sofort in die Inbox und zeigt eine kurze Bestätigung.
  - Beides muss auch beim Kaltstart funktionieren.
- Keine Entitlements nötig. Kein Siri, keine Extension.
- In `docs/INSTALL.md` eine Schritt-für-Schritt-Anleitung (mit deutschen iOS-Menünamen):
  1. Kurzbefehl „Schnellerfassung“: Aktion „URL öffnen“ mit `<scheme>://capture`.
  2. Kurzbefehl „Diktat in Inbox“: „Text diktieren“ → „URL öffnen“ mit `<scheme>://capture?text=` + Diktat (URL-codiert).
  3. Einstellungen → Bedienungshilfen → Tippen → Auf Rückseite tippen → Doppeltippen = „Schnellerfassung“, Dreifachtippen = „Diktat in Inbox“.

### 13.4 Vorlagen (Phase 2) – keine vorinstallierten, ich lege sie selbst an

- **Vorlage:** Name, Bereich, Dauer, Startzeit optional, Erinnerungen, Verkehrsmittel, Vorbereitungszeit, Film-Standardwerte (falls Film-Bereich), **Packliste** (Liste von Punkten), verknüpftes **Habit** optional.
- „Als Vorlage speichern“ bei jedem Termin.
- Aus einer Vorlage erstellen: Chip im Plus-Sheet → Datum/Uhrzeit wählen → fertig.
- Ist ein Habit verknüpft, wird es nach Ende des Termins für diesen Tag als erledigt markiert (im Check-in korrigierbar).
- **Tabelle `templates`:** area_id, title, duration_min, default_start `'HH:MM'` null, reminders json, travel_mode, prep_minutes null, film_defaults json null, checklist_items json (Text-Array), habit_id null.
- `events` und `external_event_meta` bekommen `template_id` null.

### 13.5 Packlisten je Termin-Typ (Phase 2)

- Wird ein Termin aus einer Vorlage mit Packliste erstellt, entsteht eine **eigene Checkliste für genau diesen Termin** (jede Instanz frisch, nichts wird global abgehakt).
- `lists` bekommt `target_type` null und `target_ref` null, damit eine Liste an einem Termin oder iCloud-Termin hängen kann.
- Jedem Termin kann man auch von Hand eine Checkliste anhängen.
- Der Abend-Flow (13.10) zeigt die Packlisten für morgen: „Packliste Drehtag: 3/12“.

### 13.6 Rückgängig & Papierkorb (Phase 1)

- Jedes Löschen ist ein Soft Delete (existiert schon) → Leiste „Gelöscht · Rückgängig“ für 6 s.
- Rückgängig auch für: Abhaken, Verschieben per Drag, Bereich zuweisen (Session-Stapel der letzten 10 Aktionen).
- **Papierkorb-Screen:** alles, was vor ≤ 30 Tagen gelöscht wurde → Wiederherstellen oder endgültig löschen (mit Rückfrage). Danach automatische Bereinigung (wie in 6).
- **iCloud-Termine:** Löschen über EventKit ist endgültig. Deshalb vorher einen Snapshot speichern (Titel, Zeiten, rrule, Ort, Notizen, Kalender, Overlay-Daten) in der Tabelle `trash_external` (snapshot json). Wiederherstellen legt den Termin neu an und verknüpft das Overlay mit der neuen ID.

### 13.7 Globale Suche

- **Phase 1:** Termine (eigene + iCloud).
- **Phase 2:** zusätzlich Notizen, Personen, Listenpunkte, Inbox, Bereiche, Dateinamen von Anhängen.
- **iOS:** SQLite FTS5 für App-Tabellen (in expo-sqlite aktivieren, siehe Doku). iCloud-Termine über EventKit im Zeitraum −1 bis +1 Jahr, lokal nach Titel und Ort gefiltert.
- **Web:** Supabase-Abfrage (Postgres-Volltextsuche oder `ilike`).
- Ergebnisse nach Typ gruppiert, zuletzt gesucht, Treffer hervorgehoben. Ziel: unter 150 ms bei 5.000 Einträgen.

### 13.8 Freie Slots finden & Habit-Slot-Vorschlag (Phase 3) – nur lokal, keine AI

- Reine Funktion `findFreeSlots({ range, minDurationMin, window, includeOption2 })` mit Tests (mind. 15 Fälle). Sie berücksichtigt:
  - alle Termine (App + iCloud); `cancelled` zählt als frei, `option_1` als belegt, `option_2` einstellbar,
  - Fahrzeit- und Vorbereitungspuffer,
  - Schlafenszeit (aus den Wecker-Einstellungen, Standard 23:00–07:00).
- **Screen „Freie Zeit“:** Dauer (30/60/90/120/eigene), Zeitraum (diese Woche / nächste / eigener), Tageszeit-Filter → Liste der Slots → Tippen legt einen Termin an (optional aus Vorlage).
- **Habit-Slot-Vorschlag:** Habits bekommen `preferred_duration_min` und `preferred_window` `'morning'|'afternoon'|'evening'|'any'`. Liegt ein Habit mit Wochenziel zurück, zeigen Heute und Habits z. B.: „Gym: noch 2× diese Woche – frei: Mi 18:00–19:30, Fr 07:00–08:00“ → „Einplanen“ legt nach Bestätigung einen Termin an (aus der verknüpften Vorlage, falls vorhanden).
- Diese Funktionen nutzen Kalenderdaten und laufen deshalb **ausschließlich lokal**, nie über `ai-coach`.

### 13.9 Mini-Version an vollen Tagen (Phase 3)

- Habits bekommen `mini_title` null (z. B. „5 Seiten lesen“) und `mini_counts_for_streak` bool (Standard true).
- `habit_logs.status` wird um `'mini'` erweitert.
- **Voller Tag** = belegte Zeit zwischen Weckzeit und 22:00 ≥ Schwelle (Standard 8 h, einstellbar) **oder** kein freier Slot ≥ `preferred_duration_min`.
- An vollen Tagen zeigt „Heute“ die Mini-Version statt der vollen. Beide bleiben abhakbar.
- Die Statistik zeigt das Verhältnis voll/mini.
- Reine Funktion `isFullDay()` + Tests; `computeStreak()` berücksichtigt `mini`.

### 13.10 Abend-Flow: Check-in + „Morgen vorbereiten“ (Phase 3, Outfit ab Phase 4)

- **Standard: ein einziger Abend-Flow** statt zwei getrennter Benachrichtigungen. Er kommt zur smarten Check-in-Zeit (7.5) und **ersetzt die separate Abendvorschau-Benachrichtigung**. Einstellung „getrennt“ möglich.
- **Schritte als Karten**, jeder mit „Weiter“, „Überspringen“ jederzeit möglich:
  1. **Heute:** Habits abhaken, Bewertung 1–5, Freitext (der bisherige Check-in)
  2. **Wecker morgen:** Smart-Wake-Zeit mit Herleitung, bestätigen oder anpassen
  3. **Packlisten** für morgen
  4. **Outfit** für morgen (erst ab Phase 4, vorher ausgeblendet)
  5. **Morgen auf einen Blick:** erster Termin, Wetter, Anzahl Termine
- „Fertig“ speichert den Check-in und markiert den Abend als erledigt.

### 13.11 Wochenrückblick sonntags (neue Phase 5)

- Lokal erzeugt, Sonntag zur eingestellten Zeit (Standard 19:00) als lokale Benachrichtigung → Screen:
  - Stunden pro Bereich,
  - Erfüllung je Habit + Serienänderung + voll/mini,
  - Verlauf der Check-in-Bewertungen (7 Tage),
  - bester Tag,
  - Ausblick auf die nächste Woche (erste Termine, Anzahl freier Slots).
- Optional ein AI-Kommentar **nur auf Habit-Daten** (Payload-Regeln aus 7.9).
- Wird in `briefings` gespeichert; `kind` um `'weekly'` erweitern. Der PC zeigt ihn ebenfalls an.

### 13.12 Verkehrsmittel: gemischt, pro Termin wählbar

- Neue Spalte `travel_mode` `'car'|'transit'|'bike'|'walk'` null in `events`, `external_event_meta`, `templates`. Standard aus den Einstellungen, pro Termin überschreibbar (Chip im Termin-Formular).
- Phase 4 (MapKit-ETA): passenden Transporttyp verwenden. Prüfe, welche Typen MKDirections unterstützt. Für nicht unterstützte Modi gilt der manuelle Standardwert pro Verkehrsmittel aus den Einstellungen.

---

### 13.13 Phasen-Zuordnung

| Phase | Neu hinzu |
|---|---|
| 1 | Seitenmenü-Navigation, Inbox-Basis, Rückgängig + Papierkorb, Suche (Termine), `travel_mode` im Datenmodell |
| 2 | Inbox-Erkennung, URL-Schema + Back-Tap/Diktat-Anleitung, Vorlagen, Packlisten, globale Suche komplett |
| 3 | Freie Slots, Habit-Slot-Vorschlag, Mini-Version, Abend-Flow (ohne Outfit) |
| 4 | Outfit-Schritt im Abend-Flow, MapKit-ETA je Verkehrsmittel |
| 5 (neu) | Wochenrückblick, danach Review des Ideen-Parkplatzes mit mir |

### 13.14 Ideen-Parkplatz (**nicht umsetzen**)

- Verfügbarkeit als Text kopieren (für Produktionen)
- Wetter-schlauer Wecker (Frost/Regen → früher wecken)
- Text aus anderen Apps über Kurzbefehl im Teilen-Menü in die Inbox
- „Heute vor einem Jahr“
- Personen-Notiz 15 min vor einem Termin
- Tagessatz- & Stundentracking
- Golden Hour / Sonnenstand
