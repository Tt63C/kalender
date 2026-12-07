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

### iOS-Build-Runner `macos-26`

- GitHub-hosted Runner `macos-26` (arm64) ist GA (26.02.2026), Default-Xcode 26.6 → erfüllt Xcode ≥ 26.4.
- Links: https://github.blog/changelog/2026-02-26-macos-26-is-now-generally-available-for-github-hosted-runners/ ·
  https://github.com/actions/runner-images
