# Local Expo module (PROMPT.md §7.2): EventKit access that expo-calendar does not offer.
# Layout follows the expo-calendar 58 podspec (ExpoModulesCore dependency, static framework).
Pod::Spec.new do |s|
  s.name           = 'CalendarExt'
  s.version        = '1.0.0'
  s.summary        = 'EventKit external identifiers, occurrence edits and change events'
  s.description    = 'EventKit external identifiers, occurrence edits and change events for the Kalender app'
  s.license        = 'UNLICENSED'
  s.author         = 'Kalender'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '26.0' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
