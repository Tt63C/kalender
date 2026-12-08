# Kalender – Arbeitsregeln für Claude Code

Vollständige Spezifikation: `PROMPT.md` (verbindlich). Diese Datei ist die Kurzfassung.
Ergänzung 1 (Seitenmenü, Inbox, Vorlagen, Papierkorb, Suche, freie Slots, Abend-Flow, Phase 5) ist `PROMPT.md` §13 und hat Vorrang.

## Ziel

Persönliche Kalender- & Tages-App für **einen** Nutzer, privat + beruflich (Film/Creator).
iPhone (Hauptgerät, offline-first) + Windows-PC (PWA) auf denselben Daten.

## Stack

Expo SDK 58 (React Native 0.88, New Architecture), TypeScript strict, expo-router (Routen in `/app`),
expo-sqlite + Drizzle (iOS lokal), Supabase Free (Postgres, Auth E-Mail-OTP, Storage, Edge Functions),
Zustand, TanStack Query (nur Web), zod, date-fns v4 + @date-fns/tz, rrule, Open-Meteo, Gemini (nur via Edge Function),
lucide-react-native, Jest (jest-expo) + Testing Library, GitHub Actions, PWA auf Cloudflare Pages.

## Harte Regeln (PROMPT.md §2) – nicht verhandelbar

- **0 € Kosten.** Nur Free Tiers. Was Geld kostet → stoppen, Alternativen nennen, fragen.
- **Kein Mac.** Entwicklung unter Windows; iOS-Builds nur in GitHub Actions (`macos-26`), Fallback Codemagic Free.
- **Kostenlose Apple-ID / Sideloading.** Bundle-ID `de.elkalender.app` (Dev: `de.elkalender.app.dev`) **nie ändern**.
- **Verboten:** APNs-Push, App Groups, iCloud/CloudKit, Sign in with Apple, Associated Domains,
  **jede App Extension** (Widgets, Share Ext., Live Activities, Notification Service Ext.), Foundation Models.
- **Erlaubt:** lokale Notifications, EventKit, AlarmKit (nur feste Alarme), Kamera, Fotos, Standort, Kontakte, Netzwerk, MapKit, Vision, PDFKit.
- Deployment Target **iOS 26.0**.
- **Offline-first** auf dem iPhone; Sync sobald Netz da ist.
- **AI-Datenschutz:** An Cloud-AI nur Habit-, Kleiderschrank- (ohne Fotos) und Wetterdaten. Nie Termine, Personen, Notizen, Listen,
  Dateien, Bereichsnamen o. Ä. Payload nur in `src/features/ai/payload.ts`, zod `.strict()`.
- UI-Texte **Deutsch**; Code, Bezeichner, Kommentare **Englisch**.
- Zeiten in UTC speichern, Anzeige `Europe/Berlin`.

## Arbeitsweise

- Phasenweise (`docs/ROADMAP.md`). Vor jeder Phase Plan im Plan Mode → auf „OK“ warten.
- **Keine API/Version aus dem Gedächtnis:** offizielle Doku prüfen (Expo: `https://docs.expo.dev/versions/v58.0.0/`,
  Index `https://docs.expo.dev/llms.txt`), Version + Link in `docs/DECISIONS.md` notieren.
- Pakete mit nativen Teilen immer über `npx expo install <paket>` installieren.
- `ios/` und `android/` werden generiert (CNG) – nie von Hand bearbeiten; nativ nur über Config-Plugins (`/plugins`) und Expo Modules (`/modules`).
- Nach jedem Teilschritt: `npm run typecheck`, `npm run lint`, `npm test` grün → kleiner Commit (Conventional Commits).
- Nichts als fertig melden mit Stubs, TODOs, Mock-Daten oder auskommentiertem Code.
- Ende jeder Phase: PowerShell-Anleitung, iPhone-Testcheckliste, Liste des nicht selbst Getesteten.
- Bei Unklarheiten fragen statt raten.

## Befehle

```powershell
npm install                 # Abhängigkeiten
npm run typecheck           # tsc --noEmit
npm run lint                # ESLint
npm test                    # Jest
npm run format              # Prettier
npx expo start --dev-client # JS für den Dev-Client per WLAN
npm run web:export          # PWA-Export nach dist/
```

## Struktur

`/app` Routen · `/src/features/<feature>` · `/src/db` Drizzle/SQLite · `/src/shared` zod-Modelle, Theme, Utils ·
`/modules` Swift-Module · `/plugins` Config-Plugins · `/supabase` Migrationen + Edge Functions ·
`/.github/workflows` CI/Builds · `/docs` ROADMAP, DECISIONS, INSTALL.
