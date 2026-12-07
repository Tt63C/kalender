# Roadmap

Quelle: `PROMPT.md` §10. Abhaken erst, wenn die Definition of Done (§11) erfüllt ist.

## Phase 0 – Fundament

- [x] Repo, `CLAUDE.md`, `docs/` (ROADMAP, DECISIONS)
- [x] Expo-Projekt (SDK 58, TypeScript strict, iOS + Web, Varianten dev/release)
- [x] ESLint, Prettier, Jest
- [x] Theme / Design-Tokens (12 Bereichsfarben, Kontrast-Test)
- [x] Navigationsgerüst (expo-router)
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
- [ ] Schnelleingabe (lokaler Parser, ≥ 30 Testsätze)
- [ ] Weiterleitung PC → iCloud
- [ ] Release-IPA, iPhone-Testcheckliste

## Phase 3 – Morgen

- [ ] AlarmKit-Modul + Smart Wake (`computeSmartWake()` ≥ 15 Tests)
- [ ] Wetter (Open-Meteo, Cache)
- [ ] Morning Hub
- [ ] Briefings + Morgen-/Abend-Notifications
- [ ] Edge Function `ai-coach` (Datenschutz-Test)
- [ ] Reaktivierungsfragen
- [ ] Release-IPA, iPhone-Testcheckliste

## Phase 4 – Extras

- [ ] Kleiderschrank + Freistellung (Vision) + Outfit-Regeln
- [ ] Dispo-Import (PDFKit/Vision-OCR, Parser ≥ 8 Test-Dispos)
- [ ] MapKit-Fahrzeit
- [ ] Release-IPA, iPhone-Testcheckliste
