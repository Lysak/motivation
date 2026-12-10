# Changelog

This file records repository changes. New work should be added under
`Unreleased`; after publication, record the released version and date.
Documentation is not included in the extension package.

## Unreleased

### Added

- Added an option to reset the date of birth and enter it again.
- Updated the working manifest version to `0.7.2026.1210`.
- Added English and Ukrainian extension messages, with English as the default
  for unsupported browser languages.
- Added Vitest coverage for page visibility, snow, settings, and localization.
- Added `update-version.sh` to set the manifest version from the local date.
- Added `update-fonts.py` to check and download the selected Ubuntu font files.

### Changed

- Replace the previous settings status when another save completes, so rapid
  changes display only one message at a time.
- Keep open settings pages in sync, including changes received while settings
  are loading or a write is pending.
- Pause background animations if their saved preference cannot be read; later
  preference changes still apply to open tabs.
- Handle settings read failures without hiding the saved age or starting snow;
  show the error and keep settings controls disabled until the page is reopened.
- Increased the contrast of the settings-saved message on the dark background.
- Restore the checkbox after a failed settings write and prevent repeat clicks
  while that write is pending.
- Updated the new-tab and settings copy and redesigned the settings popup.
- Made the snow and background-animation settings independent and apply changes
  to already open tabs. The snow setting is visible only in winter.
- Disabled settings controls until their saved values have been restored, so an
  early click cannot overwrite other stored preferences.
- Save only the changed setting, report storage errors, and wait for the saved
  snow preference before starting snow on a visibility change.
- Paused age updates, snow frames, and background animations while the page is
  hidden; age is recalculated from the current clock when the page resumes.
- Used local calendar dates for age calculations, including February 29, and
  rejected future birth dates. The selected birth date remains in local storage.
- Cached each snowflake's color between resets without changing its opacity or
  animation frame rate.
- Updated the bundled Ubuntu fonts from v20 to v21 WOFF2 files.
- Changed the build to package an explicit set of runtime files, including the
  locale files, while excluding documentation and development tools.
- Updated the working manifest version to `0.7.2026.1206`.

### Verification

- Settings synchronization and animation read-error coverage passed in all
  three time zones on 2026-12-06: 27 tests using simulated browser APIs.
- On 2026-12-06, all 26 tests passed in UTC, America/Los_Angeles, and
  Pacific/Kiritimati using simulated browser APIs; Chrome and Firefox testing
  remains pending.
- `npm test`: 14 tests passed on 2026-12-06. These use simulated browser APIs.
- After the startup-race fix, `npm test` passed 15 tests on 2026-12-06.
- The additional reverse-order startup-race test also passed (16 tests total).
- The settings initialization test passed (17 tests total).
- After review, 19 tests passed in each of UTC, America/Los_Angeles, and
  Pacific/Kiritimati; the calendar tests use simulated browser APIs and clock.
- Added regression coverage for concurrent settings pages, failed saves, each
  setting in both states, and delayed snow-preference reads.
- After those fixes, all 24 tests passed in UTC, America/Los_Angeles, and
  Pacific/Kiritimati on 2026-12-06.
- The current `extension.zip` contains 19 files that match the working runtime
  files byte for byte. It contains no documentation or development tools.
- The Ubuntu v21 WOFF2 files matched the public font service at the time checked.

### Open items before release

- Review fixes for settings writes, failed saves, and delayed snow-preference
  reads are covered by simulated API tests; browser verification is pending.
- Verify the unpacked extension and the release package in Chrome and Firefox,
  including Ukrainian, English, fallback language, accessibility, options,
  season changes, time zone changes, and sleep/wake behavior.
- Measure actual CPU and battery use on representative systems. Tests do not
  establish energy consumption or prove OS-level minimize and sleep behavior.
- Resolve a modeled startup race: a delayed initial settings read may overwrite
  a newer settings-change event. Check both animation and age-rate settings.
  Fixed in code and covered by a simulated delayed-read test; browser testing
  is still pending.
- Check Firefox data-collection declarations against browser-managed
  `storage.sync` and confirm Chrome privacy disclosures and policy are accurate.
- Update the store listings, descriptions, translations, and screenshots, then
  submit the package for review. Publication has not been performed.
- Confirm the version is greater than the latest version in both stores. Two
  releases on the same date currently receive the same generated version.
  One release per day is the intended workflow, so the version format remains
  unchanged.
- Review the existing staged changes, including removal of the v20 font files,
  before committing. No commit has been created by the assistant.
