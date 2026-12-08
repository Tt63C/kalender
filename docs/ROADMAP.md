# Roadmap

Quelle: `PROMPT.md` §10 und §13.13 (Ergänzung 1). Abhaken erst, wenn die Definition of Done (§11) erfüllt ist.

## Phase 0 – Fundament

- [x] Repo, `CLAUDE.md`, `docs/` (ROADMAP, DECISIONS)
- [x] Expo-Projekt (SDK 58, TypeScript strict, iOS + Web, Varianten dev/release)
- [x] ESLint, Prettier, Jest
- [x] Theme / Design-Tokens (12 Bereichsfarben, Kontrast-Test)
- [x] Navigationsgerüst (expo-router) – Tabs; werden in Phase 1 durch das Seitenmenü ersetzt (§13.1)
- [x] Supabase: Migrationen, RLS, Trigger, Storage-Bucket, `ping()` (lokal in PGlite getestet; Einspielen: INSTALL 3.2)
- [x] zod-Modelle + Drizzle-Schema + Schema-Parität-Test
- [ ] Login per E-Mail-OTP (6-stelliger Code) – Code fertig + getestet, echter Login braucht Supabase-Projekt
- [x] Entitlement-Plugin + CI-Prüfung
- [ ] CI (Tests), iOS-Build-Workflow (Dev-Client), Keepalive, Backup, Web-Deploy – Workflows fertig, erster Lauf nach Push + Secrets
- [ ] PWA-Grundgerüst (Manifest, Service Worker) + Deploy auf Cloudflare Pages – Grundgerüst fertig, Deploy braucht Cloudflare-Account
- [x] `docs/INSTALL.md`
- [ ] **Abnahme:** Dev-Client läuft per Sideload auf dem iPhone, Login per Code klappt, Web-Version erreichbar und in Edge installierbar

## Phase 1 – Kalender-Kern & Sync

- [ ] Bereiche (anlegen, Farben, Icons, Scope, Film-Modul, Standard-Anlass), Standardbereiche „Arbeit“/„Privat“
- [ ] Eigene Termine inkl. Wiederholung und Ausnahmen
- [ ] Ansichten: Tag, 3 Tage, Woche, Monat, Agenda
- [ ] Modus-Umschalter Alle / Arbeit / Privat
- [ ] iCloud über EventKit + Kalender-Zuordnung + Overlay + Mirror
- [ ] Lokale Erinnerungen (Scheduler, 64er-Limit, Deep Links)
- [ ] Sync-Engine (Push/Pull, LWW, Soft Delete, Status) + Tests
- [ ] Export (JSON + Dateiliste)
- [ ] Seitenmenü-Navigation statt Tabs (Drawer, Button unten links, Bereiche im Menü, Plus unten rechts, Lupe oben rechts, PWA-Seitenleiste ab 1024 px) (§13.1)
- [ ] Inbox-Basis: Plus-Sheet, Inbox-Screen (Wischen: Bereich / Löschen, Tippen: umwandeln), Tabelle `inbox_items` (§13.2)
- [ ] Rückgängig-Leiste (6 s, Stapel der letzten 10) + Papierkorb (30 Tage) + `trash_external` für iCloud-Termine (§13.6)
- [ ] Globale Suche: Termine (eigene + iCloud), FTS5 auf iOS, Supabase am PC (§13.7)
- [ ] `travel_mode` im Datenmodell (`events`, `external_event_meta`) + Standard in Einstellungen (§13.12)
- [ ] Release-IPA, iPhone-Testcheckliste
- [ ] **Abnahme:** Flugmodus → Termin anlegen → Netz an → Termin am PC; iCloud-Termin am iPhone bearbeitbar, am PC schreibgeschützt

## Phase 2 – Alltag

- [ ] Habits + Streaks (3 Modi) + Heatmap
- [ ] Abend-Check-in
- [ ] Listen & Checklisten
- [ ] Notizen (Markdown, Volltextsuche)
- [ ] Personen (Kontakte-Import, Schnellaktionen)
- [ ] Dateianhänge + Offline-Vorhaltung
- [ ] Film-Modul (Optionen, Call/Wrap, Drehtage)
- [ ] Schnelleingabe + Inbox-Erkennung: **ein** lokaler Parser (chrono-node de), Typ-Chip, `#` `@` `!` `-`/`[]`, ≥ 30 Testsätze (§7.2, §13.2)
- [ ] Liste „Aufgaben“ automatisch je Bereich (§13.2)
- [ ] URL-Schema `kalender://capture` (+ `?text=`), auch bei Kaltstart; Back-Tap-/Diktat-Anleitung in INSTALL.md (§13.3)
- [ ] Vorlagen (`templates`, `template_id`, „Als Vorlage speichern“, Chips im Plus-Sheet, Habit-Verknüpfung) (§13.4)
- [ ] Packlisten je Termin (`lists.target_type/target_ref`, Instanz pro Termin, manuelle Checkliste) (§13.5)
- [ ] Globale Suche komplett (Notizen, Personen, Listenpunkte, Inbox, Bereiche, Anhang-Dateinamen; < 150 ms bei 5.000) (§13.7)
- [ ] Weiterleitung PC → iCloud
- [ ] Release-IPA, iPhone-Testcheckliste

## Phase 3 – Morgen

- [ ] AlarmKit-Modul + Smart Wake (`computeSmartWake()` ≥ 15 Tests)
- [ ] Wetter (Open-Meteo, Cache)
- [ ] Morning Hub
- [ ] Briefings + Morgen-/Abend-Notifications
- [ ] Edge Function `ai-coach` (Datenschutz-Test)
- [ ] Reaktivierungsfragen
- [ ] `findFreeSlots()` (≥ 15 Tests) + Screen „Freie Zeit“ – nur lokal (§13.8)
- [ ] Habit-Slot-Vorschlag (`preferred_duration_min`, `preferred_window`) (§13.8)
- [ ] Mini-Version an vollen Tagen (`mini_title`, `mini_counts_for_streak`, Status `mini`, `isFullDay()` + Tests, `computeStreak()`) (§13.9)
- [ ] Abend-Flow (Karten: Heute, Wecker, Packlisten, Morgen auf einen Blick; ersetzt Abendvorschau, Option „getrennt“) (§13.10)
- [ ] Release-IPA, iPhone-Testcheckliste

## Phase 4 – Extras

- [ ] Kleiderschrank + Freistellung (Vision) + Outfit-Regeln
- [ ] Dispo-Import (PDFKit/Vision-OCR, Parser ≥ 8 Test-Dispos)
- [ ] MapKit-Fahrzeit je Verkehrsmittel (unterstützte MKDirections-Typen prüfen, sonst manueller Standard) (§13.12)
- [ ] Outfit-Schritt im Abend-Flow (§13.10)
- [ ] Release-IPA, iPhone-Testcheckliste

## Phase 5 – Rückblick

- [ ] Wochenrückblick sonntags (lokal, Benachrichtigung + Screen, `briefings.kind = 'weekly'`, optional AI-Kommentar nur auf Habit-Daten) (§13.11)
- [ ] Release-IPA, iPhone-Testcheckliste
- [ ] Review des Ideen-Parkplatzes mit dir

## Ideen-Parkplatz (nicht umsetzen)

- Verfügbarkeit als Text kopieren (für Produktionen)
- Wetter-schlauer Wecker (Frost/Regen → früher wecken)
- Text aus anderen Apps über Kurzbefehl im Teilen-Menü in die Inbox
- „Heute vor einem Jahr“
- Personen-Notiz 15 min vor einem Termin
- Tagessatz- & Stundentracking
- Golden Hour / Sonnenstand
