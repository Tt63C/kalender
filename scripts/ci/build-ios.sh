#!/usr/bin/env bash
# Builds an unsigned .ipa for sideloading with a free Apple ID (PROMPT.md §9).
# Used by .github/workflows/ios-build.yml and codemagic.yaml (fallback). Runs on macOS only.
#
# Inputs (environment):
#   APP_VARIANT   dev | release   (dev = development client, release = bundled JS)
#   OUTPUT_DIR    where the .ipa is written (default: ./build-output)
#   EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY  required for release
set -euo pipefail

APP_VARIANT="${APP_VARIANT:-dev}"
OUTPUT_DIR="${OUTPUT_DIR:-$PWD/build-output}"
MIN_XCODE_MAJOR=26
MIN_XCODE_MINOR=4 # Expo SDK 58 requires Xcode >= 26.4

case "$APP_VARIANT" in
  dev) CONFIGURATION=Debug ;;
  release) CONFIGURATION=Release ;;
  *) echo "APP_VARIANT must be dev or release, got '$APP_VARIANT'" >&2; exit 1 ;;
esac

if [[ "$APP_VARIANT" == "release" ]]; then
  if [[ -z "${EXPO_PUBLIC_SUPABASE_URL:-}" || -z "${EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-}" ]]; then
    echo "Release builds embed the JS bundle and need EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY." >&2
    exit 1
  fi
fi

echo "::group::Select Xcode"
# GitHub's macos-26 image ships several Xcodes; pick the newest stable 26.x.
# Elsewhere (Codemagic) the Xcode chosen by the platform config is used.
shopt -s nullglob
candidates=(/Applications/Xcode_26*.app)
shopt -u nullglob
if (( ${#candidates[@]} > 0 )); then
  XCODE_APP="$(printf '%s\n' "${candidates[@]}" | grep -vi beta | sort -V | tail -n 1)"
  sudo xcode-select -s "$XCODE_APP/Contents/Developer"
fi
xcodebuild -version
XCODE_VERSION="$(xcodebuild -version | awk 'NR==1 {print $2}')"
XCODE_MAJOR="${XCODE_VERSION%%.*}"
XCODE_MINOR="$(echo "$XCODE_VERSION" | cut -d. -f2)"
if (( XCODE_MAJOR < MIN_XCODE_MAJOR || (XCODE_MAJOR == MIN_XCODE_MAJOR && ${XCODE_MINOR:-0} < MIN_XCODE_MINOR) )); then
  echo "Xcode $XCODE_VERSION is too old; Expo SDK 58 needs >= $MIN_XCODE_MAJOR.$MIN_XCODE_MINOR" >&2
  exit 1
fi
echo "::endgroup::"

echo "::group::Install JS dependencies"
npm ci
echo "::endgroup::"

echo "::group::Generate native iOS project (variant: $APP_VARIANT)"
APP_VARIANT="$APP_VARIANT" npx expo prebuild -p ios --clean
echo "::endgroup::"

echo "::group::Check entitlements (free Apple ID)"
node scripts/check-entitlements.mjs ios
echo "::endgroup::"

WORKSPACE="$(ls -d ios/*.xcworkspace | head -n 1)"
SCHEME="$(basename "$WORKSPACE" .xcworkspace)"
ARCHIVE_PATH="$(mktemp -d)/Kalender.xcarchive"

echo "::group::Archive $SCHEME ($CONFIGURATION, unsigned)"
APP_VARIANT="$APP_VARIANT" xcodebuild \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration "$CONFIGURATION" \
  -sdk iphoneos \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE_PATH" \
  -quiet \
  archive \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY=""
echo "::endgroup::"

echo "::group::Package .ipa"
APP_PATH="$(ls -d "$ARCHIVE_PATH"/Products/Applications/*.app | head -n 1)"
STAGING="$(mktemp -d)"
mkdir -p "$STAGING/Payload" "$OUTPUT_DIR"
cp -R "$APP_PATH" "$STAGING/Payload/"
IPA_NAME="Kalender-${APP_VARIANT}.ipa"
(cd "$STAGING" && zip -qry "$OUTPUT_DIR/$IPA_NAME" Payload)
ls -lh "$OUTPUT_DIR/$IPA_NAME"
echo "::endgroup::"

echo "IPA_PATH=$OUTPUT_DIR/$IPA_NAME"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "ipa_path=$OUTPUT_DIR/$IPA_NAME" >> "$GITHUB_OUTPUT"
  echo "xcode_version=$XCODE_VERSION" >> "$GITHUB_OUTPUT"
fi
