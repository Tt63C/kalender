# Entscheidungen

Format: Datum · Entscheidung · Begründung · geprüfte Version · Doku-Link.

## 2026-12-07 – Projektgrundlagen (Phase 0)

### Bundle-ID `de.elkalender.app`

- Dev-Client: `de.elkalender.app.dev`, Release: `de.elkalender.app`.
- Vom Nutzer als `de.ElKalender.app` angegeben, auf Kleinschreibung festgelegt (manche Tools normalisieren; eine
  geänderte ID würde nach dem 7-Tage-Neusignieren die App-Daten kosten). **Nie ändern.**

### Öffentliches GitHub-Repo

- Begründung: Öffentliche Repos haben unbegrenzte GitHub-Actions-Minuten, auch auf macOS-Runnern → 0 € sicher.
  Secrets (`.env`, Supabase-/Cloudflare-/Gemini-Keys) liegen nie im Repo.
- Commit-Identität: GitHub-noreply-Adresse (private E-Mail bleibt verborgen).

### PWA-Hosting: Cloudflare Pages

- Begründung: Vorgabe in PROMPT.md, kostenlos, Deploy per GitHub Action.

### Expo SDK 58

- Version: `expo ~58.1.1`, `react-native 0.88.1`, `react 19.3.0`, `typescript ~6.0.3`, `expo-router ~58.0.34`
  (aus Template `default@sdk-58`).
- SDK 58 stabil seit 15.10.2026, unterstützt Node 22.13+/24.3+/26+ (lokal: Node 26.14.0). Mindest-Xcode 26.4.
- Nur New Architecture (Legacy seit SDK 55 entfernt).
- Links: https://expo.dev/changelog/sdk-58 · https://docs.expo.dev/versions/v58.0.0/

### Routen in `/app` statt `src/app`

- Template legt Routen in `src/app` ab; PROMPT.md §4 verlangt `/app`. expo-router unterstützt beide; wir folgen der Spezifikation.

### Web-Output statisch

- SDK 58 setzt `web.output` im Template auf `server`. Cloudflare Pages hostet statische Dateien → `web.output: "single"`
  (eine `index.html`, Client-Routing). Kein Server-Rendering nötig (Daten liegen hinter Login).

### Deployment Target über `ios.deploymentTarget` (nicht expo-build-properties)

- In SDK 58 ist `ios.deploymentTarget` eine eingebaute App-Config-Eigenschaft; die Option in expo-build-properties ist
  laut Doku seit SDK 56 veraltet. Abweichung von PROMPT.md §9 (dort expo-build-properties), Ergebnis identisch: iOS 26.0.
- Links: https://docs.expo.dev/versions/v58.0.0/config/app/ · https://docs.expo.dev/versions/v58.0.0/sdk/build-properties/

### Supabase-Schema

- Supabase CLI 3.5.0 per `npx supabase@3.5.0` (kein globales Install, kein Docker nötig). Konfiguration jetzt `supabase/config.jsonc`.
- **Explizite Grants:** Neue Supabase-Projekte geben Tabellen in `public` nicht mehr automatisch für die Data API frei
  (Default seit 30.05.2026). Die Migration vergibt `select/insert/update/delete` an `authenticated` und entzieht `anon` alles.
  Link: https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically
- **RLS-Policies** nur für `authenticated`, Muster `(select auth.uid()) = user_id` (von Supabase empfohlen, Auswertung einmal pro Query).
  Link: https://supabase.com/docs/guides/database/postgres/row-level-security
- **Keine Fremdschlüssel zwischen synchronisierten Tabellen:** Offline-Client pusht in beliebiger Reihenfolge, Soft-Deletes
  dürfen Kinder nicht blockieren. Integrität sichern die Repositories. Nur `user_id → auth.users` mit `on delete cascade`.
- **`server_updated_at` per `clock_timestamp()`** statt `now()` (PROMPT.md §5 nennt `now()`): `now()` liefert in einer
  Transaktion für alle Zeilen denselben Wert – bei Batch-Upserts würde Paging per `> cursor` Zeilen überspringen.
  Gleichstände bleiben trotzdem möglich → **Sync-Engine (Phase 1) paginiert per Keyset `(server_updated_at, id)`**,
  Index `<tabelle>_sync_idx (user_id, server_updated_at, id)` existiert.
- **Cursor als String speichern:** Postgres hat Mikrosekunden, JS-`Date` nur Millisekunden – ein Cursor als `Date` würde
  Zeilen doppelt oder gar nicht liefern.
- Eindeutigkeit zusätzlich zu §5: `checkins (user_id, day)`, `briefings (user_id, day, kind)`,
  `calendar_mappings (user_id, ical_calendar_id)`, `external_event_mirror (user_id, external_key)`.
- **Tests ohne Docker:** `supabase/tests/migrations.test.mjs` führt alle Migrationen in PGlite 0.6.2 (Postgres als WASM)
  mit minimalen Stubs für `auth`/`storage` aus und prüft RLS, Trigger, Grants, Storage-Policies und `ping()`.
  Link: https://pglite.dev/docs/

### Lokale DB: expo-sqlite + Drizzle (stabil), Modelle mit zod 4

- Versionen: `expo-sqlite ~58.0.18`, `expo-crypto ~58.0.9`, `drizzle-orm 0.45.4`, `drizzle-kit 0.31.11`, `zod 4.6.7`,
  `babel-plugin-inline-import 3.0.0`.
- Die Drizzle-Doku zeigt für Expo die 1.0-RC (`drizzle-orm@rc`). Gewählt ist die **neueste stabile** Version (npm `latest`);
  das Expo-Setup ist identisch (`driver: 'expo'`, `.sql` per inline-import, Metro `sourceExts += sql`, `useMigrations`).
  Link: https://orm.drizzle.team/docs/connect-expo-sqlite
- **Spaltennamen = Property-Namen (snake_case)** in zod, Drizzle und Postgres: Zeilen gehen ohne Umbenennung zwischen
  Supabase und SQLite hin und her; Fehlerquelle „Mapping“ entfällt. Booleans (0/1) und JSON-Text mappt Drizzle.
- Migrationen: `npm run db:generate` → `src/db/migrations/` (generiert, von Prettier/ESLint ausgenommen).
- Web hat keine lokale SQLite (`DatabaseProvider.web.tsx`), gemäß PROMPT.md §4 (WebRepository direkt gegen Supabase).
- Tests: `schema-parity.test.ts` prüft Tabellen, Spalten und Nullbarkeit zwischen zod ↔ Drizzle ↔ Supabase-SQL;
  `tests/node/sqlite-migrations.test.mjs` führt die generierten Migrationen in echtem SQLite (`node:sqlite`) aus.
  Link: https://zod.dev/api

### Login: E-Mail-OTP (6-stelliger Code)

- Versionen: `@supabase/supabase-js 2.120.0`, `@react-native-async-storage/async-storage 2.2.0`,
  `expo-secure-store ~58.0.3`, `aes-js 3.1.2`, `react-native-url-polyfill 4.0.0`.
- `signInWithOtp({ email, options: { shouldCreateUser: true } })` + `verifyOtp({ email, token, type: 'email' })`.
  E-Mail-Templates „Magic link or OTP“ **und** „Confirm sign up“ müssen `{{ .Token }}` statt Link enthalten.
  Keine Magic Links → keine Associated Domains, `detectSessionInUrl: false`.
  Link: https://supabase.com/docs/guides/auth/auth-email-passwordless
- *(Ersetzt in Phase 2, siehe „Anmeldung übersteht Neuinstallation“.)* **Session-Speicher iOS:** Muster „LargeSecureStore“ aus der Supabase-Expo-Anleitung (AES-256-CTR, Schlüssel im Keychain,
  Chiffrat in AsyncStorage; pro Schreibvorgang neuer Schlüssel). Zufall über `expo-crypto.getRandomBytes` statt
  `react-native-get-random-values`. Web: Standard-`localStorage` von supabase-js.
  Link: https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native
- Token-Refresh nur im Vordergrund (`startAutoRefresh`/`stopAutoRefresh` über `AppState`).
- Abmelden mit `scope: 'local'` (funktioniert auch offline).
- Env-Variablen: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (neuer Publishable Key `sb_publishable_…`;
  statt des Legacy-Anon-Keys). Fehlen sie, zeigt die App einen deutschen Einrichtungshinweis statt abzustürzen.
- Empfehlung nach dem ersten Login: im Dashboard „Allow new users to sign up“ ausschalten (Single-User).
- Routen-Schutz mit `Stack.Protected` (expo-router 58).

### PWA

- `web.output: "single"` + eigenes `public/index.html` (Manifest-Link, SW-Registrierung nicht auf localhost).
- Service Worker mit `workbox-cli 7.4.1` (`generateSW`, SPA-Fallback auf `/index.html`, `skipWaiting`/`clientsClaim`),
  wie im Expo-PWA-Guide. Link: https://docs.expo.dev/guides/progressive-web-apps/
- `public/_headers`: `sw.js`, `index.html`, `manifest.json` immer revalidieren; gehashte Bundles 1 Jahr cachen.
- **Icons einzeln importieren** (`lucide-react-native/icons/<name>` über `src/shared/ui/icons.ts`, per ESLint erzwungen):
  Metro hat kein Tree-Shaking, der Barrel-Import brachte alle Icons ins Bundle (Precache 5,5 → 3,2 MB).
- Cloudflare Pages statt Workers Static Assets: Cloudflare empfiehlt für neue Projekte Workers, Pages ist aber weiter
  unterstützt und kostenlos, braucht keine `wrangler.toml` und liefert für SPAs ohne `404.html` automatisch `index.html`.
  Link: https://developers.cloudflare.com/pages/ · https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/

### CI / Workflows

- Node 26 (LTS seit Oktober 2026) über `.nvmrc`. Link: https://nodejs.org/en/blog/release/v26.0.0
- Actions (Stand 07.12.2026): `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`,
  `cloudflare/wrangler-action@v4` (Test prüft die Majors).
- iOS-Build in `scripts/ci/build-ios.sh` – genutzt von GitHub Actions **und** `codemagic.yaml` (Fallback, `mac_mini_m2`).
  Wählt die neueste stabile Xcode-26.x auf dem Runner, bricht bei Xcode < 26.4 ab. Dev-Variante = Debug (Dev-Client),
  Release = Release (JS gebündelt, braucht Supabase-Secrets).
  Link: https://docs.codemagic.io/yaml-basic-configuration/yaml-getting-started/
- **Backup verschlüsselt:** Im öffentlichen Repo kann jeder angemeldete GitHub-Nutzer Artefakte laden. Der Dump wird mit
  GPG (AES-256, Passphrase-Secret ≥ 20 Zeichen) verschlüsselt, Klartext vor dem Upload gelöscht. Entschlüsseln unter Windows
  mit dem GPG aus Git for Windows (getestet). Storage-Dateien sind nicht enthalten.
- `SUPABASE_DB_URL` muss der **Session-Pooler**-String sein (GitHub-Runner haben kein IPv6, die Direktverbindung ist IPv6).
- Workflows ohne konfigurierte Secrets überspringen sich mit Hinweis statt rot zu werden.
- Keepalive ruft `ping()` per REST mit dem Publishable Key. GitHub deaktiviert Zeitpläne in öffentlichen Repos nach 60 Tagen
  ohne Repo-Aktivität (Hinweis in INSTALL.md).

### iOS-Build-Runner `macos-26`

- GitHub-hosted Runner `macos-26` (arm64) ist GA (26.02.2026), Default-Xcode 26.6 → erfüllt Xcode ≥ 26.4.
- Links: https://github.blog/changelog/2026-02-26-macos-26-is-now-generally-available-for-github-hosted-runners/ ·
  https://github.com/actions/runner-images

## 2026-12-08 – Ergänzung 1 eingearbeitet

### Ergänzung 1 = `PROMPT.md` §13

- Inhalt von `PROMPT-Ergaenzung-1.md` als Abschnitt 13 angehängt (Vorrang bei Widersprüchen), Querverweise in §7.1, §7.2,
  §7.7, §7.16 und §10. Die Einzeldatei ist danach entfernt → eine einzige Quelle.

### Seitenmenü ersetzt Tabs erst in Phase 1

- Phase 0 behält das Tab-Gerüst, damit die laufende Abnahme (Sideload, Login, PWA) nicht verändert wird.
  Der Drawer (expo-router) kommt mit Phase 1; Version und Doku-Link werden dann hier notiert.

### Neue Tabellen/Spalten nur per neuer Migration, in ihrer Phase

- `inbox_items`, `trash_external`, `travel_mode` (Phase 1); `templates`, `template_id`, `lists.target_type/target_ref` (Phase 2);
  Habit-Felder `preferred_*`, `mini_*`, `habit_logs.status 'mini'` (Phase 3); `briefings.kind 'weekly'` (Phase 5).
- Jeweils neue Supabase-Migration + neue Drizzle-Migration; `20261207120000_init.sql` bleibt unverändert, auch solange sie
  noch nicht eingespielt ist (Regel aus Ergänzung 1, Schritt 4). Schema-Paritätstest deckt die neuen Spalten mit ab.

### Ein gemeinsamer Parser für Schnelleingabe (§7.2) und Inbox-Erkennung (§13.2)

- Beide Funktionen parsen deutschen Freitext lokal mit chrono-node. Ein Parser, eine Testsuite (≥ 30 Sätze), statt zwei
  getrennter Implementierungen mit abweichendem Verhalten.

### Abend-Flow ersetzt standardmäßig die Abendvorschau

- §13.10 hat Vorrang vor §7.7: Standard ist ein gemeinsamer Abend-Flow zur smarten Check-in-Zeit; Einstellung „getrennt“
  stellt die separate Abendvorschau-Benachrichtigung wieder her.

### URL-Schema für Schnellerfassung

- Bereits in `app.config.ts` vorhanden: `kalender` (Release) / `kalender-dev` (Dev). §13.3 nutzt `kalender://capture`.
  Keine Entitlements, kein Siri, keine Extension.

### Offen: MKDirections-Verkehrsmittel (Phase 4)

- Welche Transporttypen MKDirections für ETA unterstützt, wird vor der Umsetzung in der Apple-Doku geprüft und hier mit Link
  nachgetragen. Nicht unterstützte Modi nutzen den manuellen Standardwert aus den Einstellungen.

## 2026-12-08 – Mailversand für den Login-Code

### Eigenes SMTP über Gmail (App-Passwort)

- Das Supabase-Dashboard sperrt das Bearbeiten der Mail-Vorlagen ohne eigenes SMTP („Set up custom SMTP to edit templates“).
  Die Standardvorlage schickt einen Link statt `{{ .Token }}`; die App braucht den 6-stelligen Code.
- Gewählt: Gmail-SMTP (`smtp.gmail.com:465`) mit App-Passwort – 0 €, keine Domain, kein weiterer Dienst; Absender = Empfänger.
  Verworfen: Brevo Free (zusätzliches Konto, Gmail-Absender eher Spam), Resend (braucht eigene Domain),
  Umbau auf Magic Link (Deep Links in App und PWA, schlechtere Bedienung).
- Das App-Passwort liegt nur in Supabase. Supabase-Grenze mit eigenem SMTP: 30 Mails/Stunde, 1 Code pro 60 s.
- Links: https://supabase.com/docs/guides/auth/auth-smtp · https://supabase.com/docs/guides/auth/auth-email-passwordless

## 2026-12-08 – Phase 1

### Datenmodell Phase 1 (`20261208120000_phase1.sql`, Drizzle `0001_phase1`)

- `travel_mode` (`car|transit|bike|walk`, null = Standard aus den Einstellungen) in `events` und `external_event_meta`.
- `inbox_items`: zusätzlich zu §13.2 eine Spalte **`area_id` (null)**, weil „Wischen nach rechts → Bereich zuweisen“
  den Bereich am Eintrag speichern muss, bevor er umgewandelt wird.
- `trash_external.snapshot jsonb` (nur Objekte). Ein Eintrag ist „im Papierkorb“, solange `deleted_at` null ist;
  Wiederherstellen oder endgültiges Löschen setzt `deleted_at`. Bereinigung nach 30 Tagen wie bei allen Tabellen.
- Lokal-only-Tabelle `sync_state` (Cursor je Tabelle als Keyset `cursor_server_updated_at` + `cursor_id`, beide als Text).
- Der Paritätstest liest jetzt auch `alter table … add column` aus späteren Migrationen.

### Pakete Phase 1 (geprüft 08.12.2026)

- Per `npx expo install`: `expo-calendar ~58.0.8`, `expo-notifications ~58.1.11`, `@react-native-community/netinfo 12.0.1`,
  `expo-file-system ~58.0.16`, `expo-sharing ~58.0.24`, `expo-haptics ~58.0.8`.
- npm: `rrule 2.8.1` (Vorgabe §3; letzte Version 2023, wird nur für RFC-5545-Expansion genutzt, Zeitzonen machen wir selbst),
  `date-fns 4.4.0`, `@date-fns/tz 1.5.0`, `zustand 5.1.0`, `@tanstack/react-query 5.108.7` +
  `@tanstack/react-query-persist-client` + `@tanstack/query-async-storage-persister` (5.108.7) mit `idb-keyval 6.3.0`
  als IndexedDB-Speicher (Web), `uuid 14.0.3` (UUID v5 für die Standardbereiche).
- **expo-calendar** liefert in SDK 58 (neue objektorientierte API) **keine** `calendarItemExternalIdentifier`, keinen
  Änderungs-Listener und kein dokumentiertes Ändern/Löschen einzelner Vorkommen → eigenes Swift-Modul `/modules/calendar-ext`
  (§7.2). expo-calendar bleibt für Berechtigung und Kalenderliste. Plugin-Texte deutsch (`calendarPermission`,
  `remindersPermission` – das Plugin schreibt den Erinnerungen-Text immer).
  Link: https://docs.expo.dev/versions/v58.0.0/sdk/calendar/
- **expo-notifications** mit `enableRemoteNotifications: false` → kein APNs-Entitlement. Entitlement-Plugin bleibt zweite Sicherung.
  Link: https://docs.expo.dev/versions/v58.0.0/sdk/notifications/
- **expo-sharing ohne Config-Plugin:** Das Plugin richtet nur das _Empfangen_ (Share Extension + App Group) ein – beides
  mit kostenloser Apple-ID verboten. `shareAsync(fileUri)` zum Senden braucht es nicht.
  Link: https://docs.expo.dev/versions/v58.0.0/sdk/sharing/
- **Drawer:** in expo-router 58 enthalten (`expo-router/drawer`, basiert auf react-native-drawer-layout), kein
  `@react-navigation/drawer`. Link: https://docs.expo.dev/router/advanced/drawer/
- **Netzstatus:** `NetInfo.addEventListener`. Link: https://docs.expo.dev/versions/v58.0.0/sdk/netinfo/

### Kalenderlogik: Wandzeit statt UTC-Arithmetik

- Tage, Wochen und Wiederholungen rechnen in **Berliner Wandzeit** (`src/shared/utils/wallTime.ts`, `@date-fns/tz` `TZDate`).
  Gespeichert wird weiter UTC. So bleibt eine Serie „Mo 07:00“ nach der Zeitumstellung bei 07:00, ganztägige Termine
  bleiben Mitternacht bis Mitternacht. Link: https://github.com/date-fns/tz
- `events.rrule` = RRULE-Wert ohne `RRULE:`/DTSTART, nur `FREQ` (DAILY/WEEKLY/MONTHLY/YEARLY), `INTERVAL`, `BYDAY`, `COUNT`, `UNTIL`.
  `UNTIL` = Ende (23:59:59) des letzten lokalen Tages in Wandzeit. `exdates` = Original-Startzeiten (UTC-ISO) entfernter Vorkommen.
- „Dieser und folgende“: alte Serie endet am Vortag (`UNTIL`), neue Serie ab dem Vorkommen; ein Rest-`COUNT` wird übertragen
  (RFC 5545: ausgeschlossene Vorkommen zählen mit). Ganztägige Termine: `start_at` = lokale Mitternacht, `end_at` = Mitternacht
  nach dem letzten Tag (exklusiv).
- Woche beginnt Montag; Monatsansicht in vollen Wochen (4–6).
- `uuid` 14 ist reines ESM → in `jest.transformIgnorePatterns` aufgenommen (Muster sonst identisch zu jest-expo).

### Last-Write-Wins auch auf dem Server

- §6 sieht für den Push ein einfaches Upsert vor. Dann würde eine alte Offline-Änderung vom iPhone eine neuere Änderung vom
  PC überschreiben. Trigger `keep_newer_row` (BEFORE UPDATE, auf allen synchronisierten Tabellen) verwirft Updates mit
  älterem `updated_at`. Der Client bekommt die neuere Zeile beim anschließenden Pull. Neue Tabellen späterer Migrationen
  rufen `private.add_lww_guard(...)` auf.
- Damit können auch die Standardbereiche mit festem altem Zeitstempel (2000-01-01) „gesät“ werden: Eine echte Serverversion
  (z. B. umbenannt) gewinnt immer.

### Datenschicht: ein Store-Interface, Repositories mit Domänenlogik

- `DataStore` (`src/data/DataStore.ts`) mit drei Implementierungen: SQLite (iOS, setzt `_dirty`), Supabase (Web), Memory (Tests).
  Die Repositories (`src/features/*/repository.ts`) enthalten die Logik einmal für beide Plattformen und sind ohne Gerät
  testbar. Das erfüllt §4 (Repository-Interface pro Entität; Native/Web unterscheiden sich nur im Speicher).
- Jede Änderung läuft über `commit()`: zod-Validierung, Speichern, Änderungs-Event, und ein `ChangeSet` mit den
  Vorversionen → Grundlage für Rückgängig (§13.6), auch am PC.
- Kein hartes Löschen im Client: „endgültig löschen“ datiert `deleted_at` zurück, die 30-Tage-Bereinigung entfernt die
  Zeile überall. Funktioniert offline und synchronisiert wie jede Änderung.
- Feste IDs (UUID v5, `stableId`) für Zeilen mit fachlichem Schlüssel: Einstellungen, Kalender-Zuordnung, Overlay, Mirror,
  Standardbereiche → keine Unique-Konflikte zwischen iPhone und PC.
- Zeitstempel werden lokal im `toISOString()`-Format gespeichert (Text-Vergleich in SQLite korrekt), nur
  `server_updated_at` bleibt der exakte Server-String.
- `useData(tables, key, load)`: iOS lädt neu bei Änderungs-Events; Web nutzt TanStack Query (`networkMode: offlineFirst`,
  `refetchInterval` 60 s, Cache 7 Tage in IndexedDB über `idb-keyval`, `buster` = User-ID). Loader liefern nur JSON-taugliche
  Daten, weil der Web-Cache serialisiert wird. Persister-API aus den Typdefinitionen von 5.108.7 geprüft.
  Link: https://tanstack.com/query/v5/docs/framework/react/plugins/persistQueryClient
- Modus und Kalenderansicht: Zustand-Stores mit `persist` (AsyncStorage, im Web localStorage), pro Gerät.

### Sync-Engine (Phase 1, PROMPT.md §6)

- Kern `src/features/sync/engine.ts` hängt nur an `LocalSyncStore`/`RemoteSyncStore` → in Jest mit In-Memory-Server
  getestet (Konflikt, Offline-Warteschlange, Löschung, Paging mit Gleichständen, Abbruch, ungültige Zeilen, Purge).
- **Push:** dirty-Zeilen je Tabelle in Batches à 100 (Keyset über `id`). Scheitert ein Batch, wird zeilenweise
  wiederholt: Eine vom Server abgelehnte Zeile blockiert die anderen nicht, bleibt dirty und erscheint in den
  Sync-Details. Scheitern alle → Netzfehler → Abbruch + Backoff. `_dirty` wird nur gelöscht, wenn `updated_at` noch dem
  gesendeten Stand entspricht (Änderung während des Push bleibt dirty).
- **Pull:** Keyset `(server_updated_at, id)` à 500 über PostgREST-`or()`; Cursor nach jeder Seite gespeichert → ein
  abgebrochener Sync macht dort weiter. Jede Zeile: Zeitstempel normalisieren, zod prüfen; ungültige Zeilen werden
  übersprungen, geloggt und in den Einstellungen angezeigt (sonst bliebe der Sync dauerhaft hängen).
  LWW-Prüfung (`shouldApply`) läuft in derselben SQLite-Transaktion wie das Schreiben.
- **Endgültig löschen:** RPC `public.purge_deleted()` (security invoker, nur `authenticated`) löscht eigene Zeilen mit
  `deleted_at` älter als 30 Tage in allen Tabellen mit `user_id` + `deleted_at`; das iPhone ruft sie höchstens einmal am Tag
  auf und bereinigt lokal nicht-dirty Zeilen genauso. Zeitpunkt in `sync_state` unter dem Schlüssel `$purge`.
- **Länger als 30 Tage nicht gepullt:** voller Pull der Tabelle; lokale nicht-dirty Zeilen, die der Server nicht mehr hat
  (inzwischen endgültig gelöscht), werden entfernt.
- **Auslöser** (`scheduler.ts`): App-Start/Vordergrund (`AppState`), alle 5 min im Vordergrund, 2 s Debounce nach lokaler
  Änderung (`onDataChange` mit Herkunft `local`), Netz zurück (`NetInfo`; `isInternetReachable === null` zählt als online).
  Backoff 5 s · 2ⁿ, max. 5 min; nach einem Fehler wartet der nächste Lauf den Backoff ab, auch wenn neue Änderungen kommen.
- Web: keine Engine (`useSyncEngine.ts` ist leer); die PWA schreibt direkt in Supabase.

### iCloud über EventKit (Phase 1, PROMPT.md §7.2)

- `expo-calendar` 58 liefert kein `calendarItemExternalIdentifier`, kein `occurrenceDate`, keine Änderungsmeldung und kein
  dokumentiertes Bearbeiten einzelner Vorkommen → lokales Expo-Modul **`modules/calendar-ext`** (Swift). Berechtigung
  (`requestCalendarPermissions`) und Kalenderliste (`getCalendars(EntityTypes.EVENT)`) kommen weiter aus `expo-calendar`.
  - Aufbau (Podspec, `expo-module.config.json`, `Exception`/`GenericException`, `OnStartObserving(event)`,
    `.runOnQueue(...)`, `EKRecurrenceRule`-Konstruktion) nach dem installierten `expo-calendar` 58 / `expo-modules-core`
    übernommen, weil die Expo-Doku keine Vorlage zeigt. Autolinking geprüft mit `npx expo-modules-autolinking resolve
--platform apple`. Links: https://docs.expo.dev/modules/module-api/ , https://docs.expo.dev/modules/get-started/
  - EventKit (Apple-Doku): `calendarItemExternalIdentifier` ist für alle Vorkommen einer Serie gleich und kann in mehreren
    Kalendern doppelt vorkommen → Auswahl über die Kalender-ID. `occurrenceDate` bleibt beim Verschieben eines Vorkommens
    gleich → stabiler `external_key`. `calendarItems(withExternalIdentifier:)` liefert erste Vorkommen;
    `predicateForEvents` max. 4 Jahre. Änderungen: `EKEventStoreChanged`. Alle Aufrufe auf einer seriellen Queue.
    Link: https://developer.apple.com/documentation/eventkit/ekcalendaritem/calendaritemexternalidentifier
  - „Alle“ bei Serien: EventKit kennt nur `.thisEvent`/`.futureEvents` → Änderung am ersten Vorkommen mit `.futureEvents`,
    Zeitverschiebung des gewählten Vorkommens wird übertragen.
- Kalender ohne Zuordnung werden angezeigt (ohne Bereich), bis sie in den Einstellungen ausgeblendet werden. Ein Schreibziel
  pro Bereich; ausgeblendet oder ohne Bereich → kein Schreibziel.
- Overlay pro Vorkommen (`external_key`), Bereich dort nur als Abweichung von der Kalender-Zuordnung („Wie Kalender“).
  Erinnerungen an iCloud-Terminen hängen an der externen ID (`target_type 'external_event'`) und gelten wie bei App-Terminen
  für alle Vorkommen.
- Rückgängig bei iCloud-Terminen: nur Einzeländerungen (EventKit-Werte werden zurückgeschrieben); Serienänderungen
  („folgende“/„alle“) lassen sich nicht verlässlich zurückdrehen → keine Rückgängig-Leiste.
- Mirror: bei jedem Sync −30/+180 Tage (Berliner Tage), nur geänderte Zeilen werden geschrieben, verschwundene
  soft-deleted. Fehler beim Mirror stoppen den Sync der App-Daten nicht.
- iPhone liest iCloud-Termine direkt aus EventKit (`useExternalItems.native.ts`), der PC aus dem Mirror (schreibgeschützt).

### Bereichsfarben: 24 statt 12

- Auf Wunsch des Nutzers (08.12.2026) erweitert: PROMPT.md §7.1 nennt eine 12er-Palette, jetzt 24 Farben.
  Jede Farbe hat ≥ 4,5:1 Kontrast auf `colors.surface`, und je zwei Farben unterscheiden sich um ΔE (CIE76) ≥ 12
  (`theme.test.ts`). Bestehende Bereiche behalten ihre Farbe (gespeichert als Hex-Wert).

### Lokale Erinnerungen (Phase 1, PROMPT.md §7.3)

- `expo-notifications ~58.1.11`, nur lokal (`enableRemoteNotifications: false`). APIs aus den installierten Typen geprüft:
  `setNotificationHandler` (`shouldShowBanner`/`shouldShowList`), `scheduleNotificationAsync` mit
  `SchedulableTriggerInputTypes.DATE`, `getAllScheduledNotificationsAsync`, `addNotificationResponseReceivedListener`,
  `getLastNotificationResponse`. Link: https://docs.expo.dev/versions/v58.0.0/sdk/notifications/
- Planer (`reminders/planner.ts`, rein, getestet): Termine der nächsten 60 Tage, Erinnerungen in der Zukunft, abgesagte
  Drehs ausgenommen, sortiert nach Zeitpunkt, **max. 50** (64 iOS-Limit − 14 Reserve für Smart-Wake-Fallback, Check-in,
  Morgen/Abend aus späteren Phasen, die laut §7.3 Vorrang haben).
- Abgleich statt Neuaufbau: Kennung `event|<item-key>|<offset>`, Inhalt + Zeitpunkt als Signatur in `data` → nur
  Geänderte werden gelöscht/neu geplant; fremde Mitteilungen (spätere Phasen) bleiben unberührt.
- Neu planen: App-Start, Vordergrund, jede Änderung an Terminen/Erinnerungen/Overlay/Zuordnung (auch durch den Sync),
  EventKit-Änderung; 1 s Debounce, Läufe nacheinander.
- Berechtigung wird erst gefragt, wenn es etwas zu erinnern gibt; Status und Button in den Einstellungen.
- Tippen öffnet per `data.url` den Termin (`/event/<id>?start=` bzw. `/external/<key>`), auch beim Kaltstart.
- Web: keine Mitteilungen (PWA), Hinweis in den Einstellungen.

### Papierkorb & gelöschte iCloud-Termine (Phase 1, PROMPT.md §13.6)

- Papierkorb zeigt gelöschte Termine, Inbox-Einträge und Snapshots gelöschter iCloud-Termine der letzten 30 Tage.
  „Endgültig löschen“ (mit Rückfrage) setzt `deleted_at` 31 Tage zurück und `updated_at` auf jetzt: Die Zeile
  verschwindet sofort aus der Liste, synchronisiert wie jede Änderung und wird von der täglichen Bereinigung
  (`purge_deleted`) überall entfernt – auch offline möglich.
- Ein Termin kommt mit den Erinnerungen zurück, die mit ihm gelöscht wurden (gleicher `deleted_at`).
- Ein einzelnes gelöschtes Vorkommen einer App-Serie ist ein `exdate`, kein gelöschter Datensatz: Es lässt sich
  über „Rückgängig“ zurückholen, erscheint aber nicht im Papierkorb.
- **iCloud:** Vor dem Löschen über EventKit speichert die App einen Snapshot in `trash_external`
  (`trash/icloudSnapshot.ts`, zod `.strict()`, getestet): Felder, Kalender, Regel, Overlay-Zeilen, Erinnerungen.
  - „Nur dieser“ → kommt als Einzeltermin zurück; „dieser und folgende“ → neue Serie ab dem Vorkommen
    (Rest-COUNT über `continuationRule`); „alle“ → Serie ab dem ersten Vorkommen.
  - Regeln, die die App nicht nachbauen kann (z. B. „jeden 2. Dienstag im Monat“), werden als `ruleLost`
    markiert: Wiederherstellen bringt dann nur den ersten Termin zurück.
  - Wiederherstellen legt den Termin neu an und hängt Overlay und Erinnerungen an die neue ID.
  - „Rückgängig“ nach dem Löschen stellt aus dem Snapshot wieder her.
  - Dafür liefert `calendar-ext` jetzt `recurrence`, `seriesStartMs` und `seriesEndMs`
    (`EKRecurrenceRule`, wie expo-calendar 58 sie in `Conversions.swift` liest). Ohne neuen Build fehlen diese
    Felder; dann gilt eine Serie als `ruleLost`.
  - Am PC sind iCloud-Snapshots nur sichtbar und endgültig löschbar; wiederhergestellt wird am iPhone.
- Snapshots älter als 30 Tage verlassen beim App-Start den Papierkorb (`trash.expire()`).

### Suche, Phase 1: Termine (PROMPT.md §13.7)

- **iPhone:** SQLite-FTS5-Tabelle `events_fts` (Drizzle-Migration `0002_events_fts`, „custom“) als External-Content-
  Index über `events.title/location_text/notes`, gepflegt per Trigger. `expo-sqlite ~58.0.18` baut FTS5 ein
  (`enableFTS` Standard `true`; https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/). Tokenizer `unicode61
remove_diacritics 2` („cafe“ findet „Café“), Präfix-Index 2/3 für Suche beim Tippen. Alle Schreibzugriffe sind
  Upserts/DELETE (kein `INSERT OR REPLACE`), daher sehen die Trigger jede Änderung – geprüft mit `node:sqlite`
  inkl. `integrity-check` (`tests/node/sqlite-migrations.test.mjs`).
- Anfrage: jedes Wort als `"wort"*`, alle müssen vorkommen; Operatoren aus der Eingabe werden zu normalen Wörtern.
- iCloud-Termine: EventKit −1/+1 Jahr, einmal pro Such-Screen geladen, lokal nach Titel und Ort gefiltert.
- **PC:** Supabase `ilike` auf das längste Wort (Vorfilter, max. 500), dann dieselbe Alle-Wörter-Regel;
  iCloud aus dem Mirror (−30/+180 Tage).
- Serien erscheinen einmal (nächstes Vorkommen, sonst das letzte). Gruppen „Termine“ / „iCloud-Termine“,
  Treffer hervorgehoben, „Zuletzt gesucht“ (8) nur auf dem Gerät.
- Zugang: Lupe oben rechts auf jedem Hauptscreen, am PC im Kalender die Taste `/`.

### Einstellungen & Export (Phase 1, PROMPT.md §7.16)

- Neu in den Einstellungen: Bereiche (Reihenfolge per ↑/↓, Tippen = bearbeiten, archivierte am Ende),
  Anreise (Standard-Verkehrsmittel + manuelle Fahrzeit je Verkehrsmittel, §13.12), Standard-Erinnerungen, Export.
  Im Termin zeigt der Chip „Standard (Auto)“, was gerade Standard ist; `travel_mode = null` heißt „Standard“.
- Export: JSON aller Tabellen (gelöschte Zeilen inkl., erkennbar an `deleted_at`) + Dateiliste der Anhänge,
  `format: "kalender-export"`, `version: 1`. iPhone: Datei im Cache-Ordner, dann Teilen-Menü
  (`expo-file-system ~58.0.16` `File`/`Paths.cache`, `expo-sharing ~58.0.24` `shareAsync` mit `UTI public.json`;
  Typen der installierten Pakete geprüft, https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/,
  https://docs.expo.dev/versions/v58.0.0/sdk/sharing/). PC: Download per Blob-URL.

## 2026-12-08 – Phase 2

### Design-System Phase 2 (Design-Gespräch, weicht bewusst von PROMPT.md §8 und §13.1 ab)

Entschieden im Design-Gespräch zu Beginn von Phase 2. Die Vorschau mit vier Schrift-Varianten ist das
private Artifact „Kalender – Schrift & Look Vorschau“; gewählt wurde Variante D.

- **Look:** iOS-nativ, aber eigenständig, **immer dunkel** (kein Hellmodus), ausgewogene Dichte. Vorbilder:
  Apple Kalender/Wecker, Things 3, Google Kalender.
- **Schrift statt Systemschrift (§8):** Bricolage Grotesque (400/500/600/700/800) für Überschriften und Text,
  DM Mono (400/500) für Uhrzeiten, Datum und Labels im Timecode-Stil. Quelle: `@expo-google-fonts/bricolage-grotesque 0.4.1`
  und `@expo-google-fonts/dm-mono 0.4.2` (MIT + OFL-1.1, statische TTFs). Import über die Unterpfade je Schnitt,
  damit nur die benutzten Dateien im Bundle landen. Geladen mit `useFonts` aus `expo-font ~58.0.12`
  (https://docs.expo.dev/versions/v58.0.0/sdk/font/), die Dateien liegen im App-Bundle, also auch offline.
  Eigene Schriften wählen den Schnitt über den Familiennamen (`theme.fonts`). Deshalb setzt der Code nie `fontWeight`.
- **Farben (§8 Akzent `#7C9CFF`):** Akzent **Eisblau `#9AD7FF`**. **Orange `#FF6B3D` nur auf dem Plus-Knopf**.
  Ein Test prüft Kontrast ≥ 4.5:1 für Icons auf beiden Farben und einen klaren Abstand zwischen ihnen (ΔE ≥ 40).
- **Navigation (§13.1):** Statt Menü-Knopf unten links, Plus unten rechts und Lupe oben rechts gibt es eine
  **schwebende Glas-Leiste unten mittig** mit Menü · Suche · Plus. Ab 1024 px entfällt der Menü-Knopf, weil die
  Seitenleiste dauerhaft sichtbar ist. Die Leiste bleibt einhändig erreichbar. Wischen vom Rand öffnet weiter das Menü.
  - iOS 26 mit Liquid Glass: `GlassView` aus `expo-glass-effect ~58.0.6`, wenn
    `isLiquidGlassAvailable()` und `isGlassEffectAPIAvailable()` beide true liefern
    (https://docs.expo.dev/versions/v58.0.0/sdk/glass-effect/).
  - Sonst und im Web: `BlurView` aus `expo-blur ~58.0.6` (https://docs.expo.dev/versions/v58.0.0/sdk/blur-view/).
  - Ist „Transparenz reduzieren“ an (`AccessibilityInfo.isReduceTransparencyEnabled` + Event
    `reduceTransparencyChanged`): eine undurchsichtige Fläche. `isLiquidGlassAvailable()` beachtet diese
    Einstellung laut Doku nicht selbst.
- **Film-Details:** Datum über dem Titel als Timecode-Zeile („DI · 08.12.2026 · KW 50“, ISO-Woche), Stundenraster
  und „Jetzt“-Marke in DM Mono, die „Jetzt“-Linie in Akzentfarbe. Die Vorschau zeigte die Uhrzeit mit Sekunden.
  In der App bleibt es bei Minuten, denn sekündliches Neuzeichnen des ganzen Rasters kostet Akku, ohne dass es
  etwas nützt.
- Bedienelemente: Buttons und Segment-Umschalter als Kapsel (iOS 26), Karten mit Radius 20, Abschnittstitel als
  Mono-Label.

### Uhrzeit-Eingabe: Drehrad + Selbstkorrektur (Wunsch aus Phase 1)

- `parseTimeInput()` (`src/shared/utils/timeInput.ts`, 31 Tests): Trennzeichen `:` `.` `,` `h` oder Leerzeichen,
  „Uhr“ am Ende wird ignoriert. Nur Ziffern: 1–2 Stellen sind Stunden, 3–4 Stellen Stunden + Minuten.
  Minuten ≥ 60 laufen in die Stunde über („9:75“ → 10:15). Stunden über 23 werden auf 23 begrenzt, das Ergebnis
  höchstens auf 23:59. Ziffern hinter dem Trennzeichen sind die Minuten selbst („9.5“ → 09:05).
- `TimeField` meldet nur gültige Zeiten. Beim Verlassen des Felds wird korrigiert. Ist der Text gar keine Uhrzeit,
  springt das Feld auf den letzten gültigen Wert zurück. Ein falscher Zustand ist damit unmöglich.
- Drehrad: `@react-native-community/datetimepicker 9.2.1` (Expo-SDK-58-Version, https://docs.expo.dev/versions/v58.0.0/sdk/date-time-picker/),
  `mode="time"`, `display="spinner"`, `timeZoneName="Europe/Berlin"`, `themeVariant="dark"`, `onValueChange`.
  Die Props sind gegen die installierten Typen geprüft, `onChange` ist dort als veraltet markiert. Das Drehrad zeigt
  die Zeit des gewählten Tages in Berliner Zeit, also auch am Tag der Zeitumstellung richtig.
  `@expo/ui` (SwiftUI) wäre die Alternative. Sie wurde verworfen, weil das Community-Paket stabil und mit Expo-Version
  gelistet ist. Im Web gibt es kein Drehrad, nur die korrigierte Texteingabe.

### Datenmodell Phase 2 (§13.4, §13.5, §13.7)

- Neue Tabelle `templates` (Vorlagen), eingerichtet wie jede synchronisierte Tabelle (RLS, Trigger, Sync-Index,
  Last-Write-Wins-Schutz). `reminders` und `checklist_items` sind JSON-Arrays, `film_defaults` ist ein JSON-Objekt
  mit Offsets relativ zum Beginn (`call_before_minutes`, `wrap_after_minutes`) und `film_status`. Die Form legt zod
  fest (`templateReminderSchema`, `templateFilmDefaultsSchema`).
- `template_id` in `events` und `external_event_meta`. Papierkorb-Snapshots aus Phase 1 haben das Feld nicht, sie
  werden mit `template_id = null` gelesen (Test).
- `lists.target_type`/`target_ref` (paarweise gesetzt oder beide null) für Packlisten an einem Termin oder
  iCloud-Termin. Die Liste „Aufgaben“ je Bereich braucht keine eigene Spalte, ihre ID ist deterministisch
  (UUID v5 aus Nutzer, Bereich und „tasks“), wie bei den Standardbereichen.
- Suche auf dem iPhone: FTS5-Tabellen `notes_fts`, `people_fts`, `list_items_fts`, `inbox_items_fts` nach dem Muster
  von `events_fts` (Drizzle-Migration `0004_search_fts`, `drizzle-kit generate --custom`). Bereiche und Dateinamen
  von Anhängen sind wenige und kurz, dafür reicht `LIKE`.
- **Reihenfolge beim Ausrollen:** zuerst `supabase db push`, dann den Code pushen. Sonst findet der Sync die Tabelle
  `templates` nicht.

### Pakete Phase 2 (alle über `npx expo install`, Versionen = SDK-58-Empfehlung)

| Paket | Version | Doku | Hinweis |
|---|---|---|---|
| expo-contacts | ~58.0.12 | https://docs.expo.dev/versions/v58.0.0/sdk/contacts/ | `Contact.presentPicker()` für einen einzelnen Kontakt. Das Notizfeld eines Kontakts wird nicht gelesen, dafür bräuchte es ein Apple-Entitlement. Text: `NSContactsUsageDescription` aus infoPlist. |
| expo-document-picker | ~58.0.5 | https://docs.expo.dev/versions/v58.0.0/sdk/document-picker/ | Plugin **nicht** eingetragen: Es setzt nur iCloud-Container-Entitlements (`ios.usesIcloudStorage`). |
| expo-image-picker | ~58.0.10 | https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/ | Plugin mit deutschen Texten und `microphonePermission: false`, weil nur Fotos gewählt werden. Ohne diesen Eintrag schrieb das automatisch angewendete Plugin einen englischen Mikrofon-Text. |
| expo-image-manipulator | ~58.0.16 | https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/ | `ImageManipulator.manipulate(uri).resize()` → `renderAsync()` → `saveAsync({ compress: 0.8, format: JPEG })`. |
| react-native-webview | 14.0.1 | https://docs.expo.dev/versions/v58.0.0/sdk/webview/ | PDF-Vorschau auf dem iPhone. Im Web öffnet sich ein neuer Tab. |
| expo-glass-effect / expo-blur | ~58.0.6 | siehe Design-System | – |
| @react-native-community/datetimepicker | 9.2.1 | siehe Uhrzeit-Eingabe | – |
| chrono-node | ^2.10.3 (npm, reines JS) | https://github.com/wanasit/chrono | Deutsche Datumserkennung (`chrono.de`) für die Inbox. |

Geprüft mit `APP_VARIANT=release npx expo config --type introspect`: keine Entitlements, alle Berechtigungstexte auf
Deutsch, kein Mikrofon-Text. Die CI-Prüfung der `.entitlements`-Datei nach dem Prebuild bleibt die zweite Sicherung.

### Anmeldung übersteht Neuinstallation (Wunsch, ersetzt „LargeSecureStore“ aus Phase 0)

- **Problem:** Nach jeder Installation mit Sideloadly war der Schlüsselbund-Eintrag weg, die App-Daten blieben aber
  erhalten. Ohne den Schlüssel war die verschlüsselte Sitzung unlesbar, die App verlangte nach jedem Build und alle
  7 Tage beim Neusignieren einen neuen Code.
- **Entscheidung (mit dir abgestimmt):** Die Sitzung liegt jetzt im Speicher der App (AsyncStorage), so wie alle
  Termine. Den schützt iOS in der App-Sandbox mit Data Protection, andere Apps kommen nicht heran. Die
  Supabase-Expo-Anleitung nennt AsyncStorage als Standard-Speicher.
- **Übergang:** Eine alte verschlüsselte Sitzung wird beim ersten Lesen entschlüsselt, im Klartext gespeichert und ihr
  Schlüssel gelöscht. Wer gerade angemeldet ist, bleibt angemeldet. Ohne Schlüssel (nach einer Neuinstallation)
  muss man sich ein letztes Mal anmelden. `src/features/auth/session-storage.ts`, 5 Tests.

### Habits (Schritt 5)

- **Start:** Ein Habit zählt ab dem Tag, an dem es angelegt wurde (Europe/Berlin). Frühere Tage sind leer.
- **Fällig:** täglich → jeden Tag, Wochentage → die gewählten Tage, „pro Woche“ → keine festen Tage, die Woche zählt.
- **Ausgesetzt** (lange drücken) ist eine bewusste Pause: verlängert die Serie nicht und bricht sie nicht.
  Der heutige Tag bricht nie eine Serie, solange er noch offen ist.
- **Streng:** ein fälliger Tag ohne Haken → 0. **Joker:** bis zu N verpasste fällige Tage pro ISO-Woche werden
  automatisch gedeckt (berechnet, nicht gespeichert; N = 1–3). **Wochenziel** und jedes „pro Woche“-Habit: Die Serie
  zählt Wochen mit erreichtem Ziel; die laufende Woche zählt, sobald das Ziel erreicht ist. Eine angebrochene erste
  Woche verlangt nur so viele Tage, wie sie noch hatte.
- **Log-Zeilen:** id = UUID v5 aus (Habit, Tag), damit iPhone und PC dieselbe Zeile schreiben statt an
  unique(habit_id, day) zu scheitern. Zurücksetzen = Soft Delete der Zeile.
- **Erinnerungen:** lokal, nur an fälligen, noch nicht eingetragenen Tagen, für heute bis übermorgen
  (`HABIT_HORIZON_DAYS = 3`), damit Habits die Termin-Erinnerungen nicht verdrängen. Termine und Habits teilen sich
  die 50 Plätze, Neuplanung bei jedem Öffnen. „Pro Woche“ erinnert nicht mehr, sobald das Wochenziel erreicht ist.
- **Heatmap:** 26 Wochen, Spalten = Wochen, Zeilen = Mo–So. Tippen trägt einen vergangenen Tag nach
  (offen → erledigt → ausgesetzt → offen).
- **Noch nicht:** Habit-Karte auf „Heute“ und Reaktivierungsfragen gehören zum Morning Hub (Phase 3), der
  Bereichs-Tab „Habits“ kommt mit den Bereichs-Tabs in Schritt 7.

### Abend-Check-in (Schritt 6)

- `computeCheckinTime()`: max(Fensterbeginn, Ende des letzten Termins heute + Puffer), höchstens „spätestens“, auf
  volle Minuten aufgerundet. Ganztägige und abgesagte Termine zählen nicht; ein Termin über Mitternacht schiebt auf
  „spätestens“. Standard 20:00 / 23:00 / 30 min, einstellbar (Setting `checkin`, Ein/Aus).
- Notification `checkin-YYYY-MM-DD` für heute und morgen, nur solange der Tag keinen Check-in hat. Check-ins nutzen
  die reservierten Plätze (§7.3 Priorität vor Terminen), Termine und Habits teilen sich weiter 50.
- Eine Zeile pro Tag (id aus dem Datum), „Fertig“ speichert und gilt als erledigt; später änderbar.
  Die Karte auf „Heute“ erscheint ab Fensterbeginn.
- Der Abend-Flow mit „Morgen vorbereiten“ (§13.10) bleibt Phase 3.

### Listen (Schritt 7)

- Jeder Bereich hat die Liste „Aufgaben“ mit abgeleiteter id (UUID v5 aus dem Bereich): neu angelegte Bereiche
  bekommen sie im selben Commit, ältere beim ersten Öffnen des Tabs „Listen“. Sie lässt sich umbenennen, nicht löschen.
- Sortieren per Ziehen am Griff (eigene `DragList`, react-native-gesture-handler 3 `usePanGesture`, kein neues
  Paket). Ein Zeile wechselt den Platz, sobald sie die halbe Höhe des Nachbarn überquert. VoiceOver: „Nach oben/unten“.
- Erledigte Punkte klappen ein, „Erledigte löschen“ geht in den Papierkorb. Eine gelöschte Liste nimmt ihre Punkte mit
  (gleicher Zeitstempel) und kommt mit ihnen zurück.
- „Heute“ zeigt offene Punkte, die heute fällig oder überfällig sind, gefiltert nach Modus (Bereich der Liste).
- Bereichs-Tab „Habits“ zeigt die Habits mit diesem Bereich.

### Notizen (Schritt 8)

- **Markdown ohne neues Paket:** eigener kleiner Parser (`src/shared/markdown/parse.ts`) für Überschriften, Absätze,
  Listen mit Aufgaben, nummerierte Listen, Zitate, Code, Trennlinie und **fett**, *kursiv*, ~~durch~~, `code`, Links.
  Darstellung mit nativen Texten (kein WebView, kein HTML). Links öffnen nur `https`, `http`, `mailto`, `tel`.
- Editor: Schreiben/Vorschau, Leiste (Überschrift, fett, kursiv, Aufzählung, Aufgabe), Enter setzt Listen fort.
  Aufgaben lassen sich in der Vorschau abhaken. Speichert 0,7 s nach der letzten Eingabe und beim Verlassen; die
  erste nicht-leere Eingabe legt die Notiz an. Löschen geht in den Papierkorb (mit Rückgängig).
- Verknüpfung: Bereich (Chips) und Termin, iCloud-Serie (externe ID, wie Erinnerungen) oder Person (aus deren Seite).
  Termin-Bearbeitung zeigt „Notizen“ mit „Notiz anlegen“; Bereichs-Tab „Notizen & Dateien“ zeigt die Notizen.
- Suche auf der Notizen-Seite: Titel und Text (LIKE); FTS5 nutzt die globale Suche in Schritt 15.

### Personen (Schritt 9)

- Import: expo-contacts ~58 `Contact.presentPicker()` (System-Auswahl), danach `contact.getDetails([...])` für Name,
  Firma, Position, E-Mails, Telefonnummern. Das Lesen braucht die Kontakte-Freigabe (iOS fragt einmal; „ausgewählte
  Kontakte“ reicht). Das Notizfeld der Kontakte wird nie gelesen (bräuchte ein Apple-Entitlement). Ein zweiter
  Import desselben Kontakts ergänzt nur neue Nummern/Adressen und überschreibt nichts, was in der App geändert wurde.
  Doku: https://docs.expo.dev/versions/v58.0.0/sdk/contacts/ und Typen in `node_modules/expo-contacts/build/types/Contact.d.ts`.
- Schnellaktionen: `tel:`, `mailto:`, `https://wa.me/<Ziffern>`. National geschriebene Nummern („0171 …“) gelten als
  deutsch (+49), `00…` als international.
- Verknüpfung mit Terminen über `event_people` (id aus Termin + Person, App-Termine per id, iCloud per Serie). Die
  Termin-Bearbeitung zeigt „Personen“ (hinzufügen, neu anlegen, aus Kontakten, entfernen). Die Personenseite zeigt je
  10 kommende und vergangene gemeinsame Termine im Fenster ±365 Tage. Am PC sind iCloud-Termine dort nicht sichtbar
  (kein EventKit), App-Termine schon.
- Gelöschte Personen gehen mit ihren Verknüpfungen in den Papierkorb und kommen mit ihnen zurück.

### Dateianhänge (Schritt 10)

- Auswahl: expo-document-picker ~58 `getDocumentAsync({ copyToCacheDirectory: true })` (ohne iCloud-Plugin, siehe
  oben), expo-image-picker ~58 `launchImageLibraryAsync`/`launchCameraAsync`. Fotos werden mit expo-image-manipulator ~58
  (`ImageManipulator.manipulate(uri).resize(...)` → `renderAsync()` → `saveAsync({ compress: 0.8, format: JPEG })`)
  auf höchstens 1600 px Kantenlänge gebracht. Andere Dateien bleiben unverändert, Obergrenze 50 MB (Supabase-Free-Limit
  pro Datei). Doku: https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/,
  https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/, https://docs.expo.dev/versions/v58.0.0/sdk/document-picker/
- Speicherort: privater Bucket `attachments`, Pfad `<user_id>/<anhang_id>/<dateiname>` (Storage-RLS prüft den ersten
  Ordner). Geöffnet wird über signierte Links (1 Stunde).
- iPhone offline-first (expo-file-system ~58, neue API `File`/`Directory`/`Paths`): Eine neue Datei wird nach
  `Dokumente/attachments/<id>/` kopiert, die Zeile sofort gespeichert und der Upload nachgeholt, sobald Netz da ist
  (Warteliste in AsyncStorage). Behalten werden angeheftete Dateien und die von Terminen, die in den nächsten 48 Stunden
  liegen (iCloud-Termine je Serie). Alles andere wird lokal wieder entfernt. Geöffnete, nicht behaltene Dateien landen im
  Cache-Ordner. Am PC erscheint ein am iPhone offline angehängter Anhang schon vor dem Upload; Öffnen meldet dann „noch nicht
  hochgeladen“. Wird ein Anhang vor seinem Upload gelöscht, ist die Datei weg (Wiederherstellen bringt nur den Eintrag).
- Anzeige: Bilder mit expo-image, PDFs auf dem iPhone mit react-native-webview 14.0.1 (WKWebView, auch lokale Dateien),
  im Web als iframe. Andere Dateien: iOS Quick Look (`File.preview()` aus expo-file-system ~58), im Web neuer Tab.
- Speicheranzeige in den Einstellungen: Summe der Anhänge gegen 1 GB, Warnung ab 800 MB, dazu der lokale Platz am iPhone.
- Endgültiges Löschen: Vor `purge_deleted()` entfernt die tägliche Bereinigung die Dateien der Anhänge, die seit mehr als
  30 Tagen gelöscht sind (`sync/remote.ts`). Scheitert das, bleiben die Zeilen und der nächste Tag versucht es erneut.

### Film-Modul (Schritt 11)

- Call und Wrap werden als Zeitpunkte des ersten Vorkommens gespeichert. Jedes Vorkommen einer Serie behält denselben
  Abstand zu seinem eigenen Beginn. Verschieben (Drag, Serie, „ab hier“) nimmt Call und Wrap mit. iCloud-Overlays gelten je
  Vorkommen, dort sind die Zeiten absolut.
- Eingabe: Call am Starttag, Wrap am Endtag. Ein Wrap vor dem Call zählt zum nächsten Tag (Nachtdreh). Drehtag X/Y mit
  X ≤ Y. „Motiv/Location“ ist das vorhandene Ortsfeld (Beschriftung „Motiv / Ort“ in Film-Bereichen).
- Der Film-Abschnitt erscheint in Bereichen mit eingeschaltetem Film-Modul und immer dann, wenn ein Termin schon Film-Daten hat.
- Darstellung: Optionen bekommen diagonale Streifen in Bereichsfarbe (react-native-svg-Pattern, das Paket ist seit Phase 0
  im Build) und das Label „1. Opt.“/„2. Opt.“ in DM Mono. Abgesagt: grau, durchgestrichen. Filter „Nur Fix“ im Kalender
  (blendet Optionen und Abgesagtes aus, gespeichert); er erscheint nur, wenn ein Bereich das Film-Modul nutzt.
- Drehtag-Karte (Klappe) oben auf „Heute“: erster nicht abgesagter Film-Termin von heute oder morgen, der noch nicht
  vorbei ist, Fix vor Optionen. Sie zeigt Call, Wrap, Drehtag X/Y und Motiv.

### Schnelleingabe und Inbox-Erkennung (Schritt 12)

- Ein Parser für beides: `src/features/capture/parse.ts`, chrono-node 2.10.3 (`chrono.de.parse(text, ref, { forwardDate: true })`,
  Typen aus `node_modules/chrono-node/dist/esm/locales/de/index.d.ts`) plus eigene Regeln. 39 deutsche Beispielsätze im Test.
- Zeitzone: chrono rechnet in der Zeitzone des Geräts. Der Parser gibt chrono deshalb ein lokales Datum mit den Berliner
  Uhrzeit-Feldern und baut das Ergebnis aus den erkannten Feldern mit `atLocalTime` (Europe/Berlin) neu auf.
- Eigene Regeln, weil chrono auf Deutsch sonst Fehler macht:
  - „12.12.“ ohne Jahr (chrono erkennt es nicht): dieses Jahr, liegt es zurück, nächstes Jahr.
  - Treffer mitten in einem Wort werden verworfen („früh“ ist nicht „Fr“).
  - Ein Wochentag und eine Uhrzeit, die chrono getrennt meldet („Fr. 19 Uhr“), werden zusammengeführt.
  - „… bis 4 Uhr“ ergibt das Ende. Ein Ende vor dem Beginn zählt zum nächsten Tag.
  - Dauer: „2 Std“, „90 min“ und „für 3 Stunden“ immer. Ein bloßes „10h“ nur dann, wenn sonst eine Uhrzeit dasteht
    („Do 7 Uhr Dreh 10h“), sonst ist es die Uhrzeit („Kino 20h“).
  - Tageszeiten („Dienstag Abend“) übernehmen chronos Vorschlag (18 Uhr), ein bloßer Tag ergibt einen ganztägigen Termin.
- Typen: `-`/`[]` am Anfang → Aufgabe (Liste „Aufgaben“ des Bereichs), `!` → Aufgabe fällig heute, Datum → Termin, sonst
  Notiz in der Inbox. `#name` wählt den Bereich, `@name` verknüpft die Person (der Name bleibt im Titel), jeweils nach exaktem
  Namen oder eindeutigem Anfang, ohne Akzente. Unbekannte Namen werden im Sheet angezeigt.
- Ohne `#` gilt der erste Bereich des aktuellen Modus. Termine laufen über dieselbe Logik wie das Formular (iCloud-Schreibziel
  inklusive). Inbox-Notizen behalten den Text, wie er getippt wurde.
- Inbox: Tippen bietet „Als Termin / Aufgabe / Notiz“ an, der erkannte Typ steht oben. „Als Notiz“ legt eine echte Notiz an.

### URL-Schema und Schnellerfassung (Schritt 13)

- `kalender://capture` (Dev: `kalender-dev://capture`) öffnet die Route `/capture` als Sheet. Mit `?text=` wird der Text
  sofort mit der Quelle `shortcut` in die Inbox gelegt, kurz bestätigt, und das Sheet schließt sich nach 1,5 s.
- Kaltstart: `unstable_settings = { anchor: '(drawer)' }` in `app/(app)/_layout.tsx` (expo-router SDK 58, `anchor`
  ersetzt das veraltete `initialRouteName`, siehe `node_modules/expo-router/build/layoutAnchor.js`). Damit liegt „Heute“
  unter dem Sheet, und Schließen führt dorthin zurück. Ohne Anmeldung zeigt die App zuerst den Login (Stack.Protected).
- Keine Entitlements, keine Extension, kein Siri. Die Anleitung für Kurzbefehle und Back-Tap steht in INSTALL.md §8a.

### Vorlagen und Packlisten (Schritt 14)

- Vorlagen legt nur der Nutzer an: „Als Vorlage speichern“ in jedem bestehenden Termin (übernimmt Dauer, Startzeit,
  Erinnerungen, Anreise, Vorbereitung, Film-Werte relativ zum Beginn und die Punkte der Packliste) oder „Neue Vorlage“ in den
  Einstellungen.
- Verwenden: Vorlagen-Chips im Plus-Sheet öffnen das Termin-Formular mit allen Werten vorbefüllt. Datum und Uhrzeit wählt
  man dort, „Speichern“ legt den Termin an. Ohne Startzeit gilt die nächste volle Stunde. Ganze Tage (Dauer ein Vielfaches von
  1440 Minuten, ohne Startzeit) ergeben einen ganztägigen Termin.
- Beim Anlegen merkt sich der Termin seine Vorlage (`events.template_id`, bei iCloud im Overlay). Hat die Vorlage Punkte,
  bekommt er eine eigene, frische Checkliste „Packliste“ (`lists.target_type/target_ref`). Jedem Termin lässt sich auch von
  Hand eine Checkliste anhängen. Packlisten erscheinen nicht unter den Listen des Bereichs.
- Habit-Verknüpfung: Ist ein Termin aus einer Vorlage mit Habit vorbei (in den letzten 2 Tagen, nicht abgesagt), wird das Habit
  für dessen Tag abgehakt. Geprüft wird beim Start, beim Zurückkehren in die App und alle 10 Minuten. Hat der Tag schon einen
  Eintrag (auch einen im Check-in entfernten), bleibt er unangetastet.
- Der Abend-Check-in zeigt „Packen für morgen“ mit dem Stand jeder Packliste (z. B. „Packliste Drehtag: 3/12“). Den
  vollständigen Abend-Flow baut Phase 5 (§13.10).

### Globale Suche komplett (Schritt 15)

- Neue Gruppen: Notizen, Personen, Listenpunkte, Inbox (nur offene Einträge), Bereiche, Dateinamen von Anhängen. Jede hat ihr
  eigenes Ziel (Notiz, Personenseite, Listenpunkt, Inbox, Bereichsseite, Anhang).
- iPhone: FTS5-Tabellen aus Migration 0004 (`notes_fts`, `people_fts`, `list_items_fts`, `inbox_items_fts`), dieselbe
  Abfrage wie bei Terminen (Präfix je Wort, alle Wörter, `bm25`, höchstens 50). Dateinamen und Bereiche sind wenige, sie laufen
  über LIKE bzw. im Speicher mit derselben Wortregel.
- PC: ILIKE auf das längste Wort (höchstens 500 Kandidaten je Tabelle), danach die Wortregel des iPhones.
- Messung: `tests/node/search-performance.test.mjs` legt 5.000 Einträge in echtem SQLite an (2.000 Termine, 1.000 Notizen,
  500 Personen, 1.000 Listenpunkte, 500 Inbox) und prüft vier Suchen über alle Indizes. Jede braucht unter 150 ms, auf dem
  Entwicklungs-PC einschließlich Anlegen insgesamt rund 130 ms. Auf dem iPhone ist das noch nicht gemessen.

### Weiterleitung PC → iCloud (Schritt 16)

- PC: Ein neuer Termin in einem Bereich mit iCloud-Schreibziel wird in der App gespeichert, mit `pending_ical_export = true`.
  Die Rückmeldung lautet „Termin angelegt · kommt über das iPhone in iCloud“.
- iPhone (`src/features/ical/forward.ts`, ausgelöst durch `useIcloudForward.native.ts`): Läuft beim Start, beim Zurückkehren
  in die App und nach jedem Sync, der Termine oder Kalenderzuordnungen bringt.
  - Legt den Termin per EventKit im Schreibziel-Kalender an, Serien mit Regel.
  - Überträgt Overlay (Anfahrt, Vorbereitung, Film-Felder, Vorlage), Benachrichtigungen, Personen, Notizen, Anhänge und
    Packlisten auf das iCloud-Ereignis.
  - Löscht zum Schluss den App-Termin (Soft Delete).
- Idempotent: Gibt es im Kalender schon ein Ereignis mit gleichem Titel und Start, wird es übernommen statt neu angelegt.
  Ein abgebrochener Lauf erzeugt also keine Dubletten.
- Der gelöschte App-Termin behält `pending_ical_export = true` als Kennzeichen „weitergeleitet“. Der Papierkorb blendet ihn aus.
- Ohne Kalenderzugriff wartet der Termin. Hat der Bereich inzwischen kein Schreibziel mehr, bleibt er normal in der App
  (Kennzeichen wird zurückgesetzt).
- Getestet mit nachgebautem EventKit (Jest). Der echte EventKit-Lauf ist erst auf dem iPhone prüfbar.
