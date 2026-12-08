import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Two iOS variants share one codebase (PROMPT.md §9):
 * - dev:     development client that loads JS over Wi-Fi from the Windows PC
 * - release: bundled JS for daily use
 * The bundle identifiers must never change: free Apple-ID sideloading keeps app data
 * across the weekly re-signing only while the identifier stays identical.
 */
const BUNDLE_ID_RELEASE = 'de.elkalender.app';
const BUNDLE_ID_DEV = `${BUNDLE_ID_RELEASE}.dev`;

type AppVariant = 'dev' | 'release';

function resolveVariant(raw: string | undefined): AppVariant {
  if (raw === undefined || raw === '' || raw === 'dev') return 'dev';
  if (raw === 'release') return 'release';
  throw new Error(`Unknown APP_VARIANT "${raw}". Expected "dev" or "release".`);
}

const variant = resolveVariant(process.env.APP_VARIANT);
const isDev = variant === 'dev';

/** German permission texts for Info.plist (PROMPT.md §9). */
const CALENDAR_PERMISSION =
  'Kalender zeigt deine iCloud-Termine an und legt Termine in den Kalendern an, die du ausgewählt hast.';

const CAMERA_PERMISSION =
  'Kalender nutzt die Kamera für Fotos als Dateianhang, für Dispos und für deinen Kleiderschrank.';
const PHOTOS_PERMISSION =
  'Kalender greift auf deine Fotos zu, damit du Bilder an Termine, Notizen und Listen anhängen kannst.';

const infoPlist = {
  NSCalendarsFullAccessUsageDescription: CALENDAR_PERMISSION,
  NSContactsUsageDescription:
    'Kalender importiert auf deinen Wunsch einzelne Kontakte als Personen, um sie mit Terminen zu verknüpfen.',
  NSLocationWhenInUseUsageDescription:
    'Kalender nutzt deinen Standort für das Wetter am Morgen und zur Berechnung der Fahrzeit.',
  NSCameraUsageDescription: CAMERA_PERMISSION,
  NSPhotoLibraryUsageDescription: PHOTOS_PERMISSION,
  NSAlarmKitUsageDescription:
    'Kalender stellt Wecker für dich – auch den Smart-Wake-Wecker, der sich nach deinem ersten Termin richtet.',
  NSLocalNetworkUsageDescription:
    'Kalender verbindet sich im Entwicklungsmodus mit dem Entwicklungsrechner in deinem WLAN.',
  ITSAppUsesNonExemptEncryption: false,
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: isDev ? 'Kalender Dev' : 'Kalender',
  slug: 'kalender',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: isDev ? 'kalender-dev' : 'kalender',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0B0B0C',
  ios: {
    bundleIdentifier: isDev ? BUNDLE_ID_DEV : BUNDLE_ID_RELEASE,
    deploymentTarget: '26.0',
    supportsTablet: false,
    icon: './assets/images/icon.png',
    infoPlist,
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
    name: 'Kalender',
    shortName: 'Kalender',
    lang: 'de',
    themeColor: '#0B0B0C',
    backgroundColor: '#0B0B0C',
  },
  plugins: [
    // Must stay FIRST: mods registered later run earlier, so this one runs last and
    // removes entitlements that other plugins add (see plugins/withFreeAccountEntitlements.js).
    './plugins/withFreeAccountEntitlements',
    'expo-router',
    [
      'expo-calendar',
      {
        // Same German text as infoPlist; the plugin would otherwise write its English default.
        calendarPermission: CALENDAR_PERMISSION,
        // Reminders are not used, but the plugin always writes this key.
        remindersPermission: 'Kalender greift nicht auf deine Erinnerungen zu.',
      },
    ],
    [
      'expo-notifications',
      {
        // Local notifications only: no APNs entitlement (free Apple ID, PROMPT.md §2).
        enableRemoteNotifications: false,
      },
    ],
    [
      'expo-image-picker',
      {
        // Same German texts as infoPlist; only photos are picked, never video, so no microphone.
        photosPermission: PHOTOS_PERMISSION,
        cameraPermission: CAMERA_PERMISSION,
        microphonePermission: false,
      },
    ],
    // expo-document-picker's plugin is deliberately NOT listed: it only adds iCloud container
    // entitlements (ios.usesIcloudStorage), which a free Apple ID cannot use. Picking files works without it.
    // expo-sharing's config plugin is deliberately NOT used: it only configures *receiving*
    // shares via a Share Extension + App Group, both unavailable to a free Apple ID.
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0B0B0C',
        image: './assets/images/splash-icon.png',
        imageWidth: 96,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    appVariant: variant,
  },
});
