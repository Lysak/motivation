# Repository Guidelines

## Project Structure & Module Organization
- `manifest.json`: Extension metadata, permissions, and browser-specific settings.
- `index.html` + `app/`: New-tab UI and runtime logic (`app/app.js`, `app/snow.js`).
- `options.html` + `options.js`: Extension settings UI and persisted toggles.
- `css/`: Visual styles (`style.css`, `snow.css`).
- `fonts/` and root image files (`icon-*.png`, `chrome.png`, `firefox.png`): bundled assets.
- `build-extension.sh`: Packaging script that creates `extension.zip`.

Keep feature changes scoped: UI markup in HTML, behavior in `app/` or `options.js`, and styling in `css/`.

## Build, Test, and Development Commands
- `bash build-extension.sh`: Build distributable `extension.zip` (excludes `.git`, `.github`, `.idea`, and existing zip artifacts).
- `open index.html`: Quick visual check of the new-tab layout in a browser.
- Chrome manual test: `chrome://extensions` -> enable Developer mode -> **Load unpacked** -> select repo root.
- Firefox manual test: `about:debugging#/runtime/this-firefox` -> **Load Temporary Add-on** -> select `manifest.json`.

There is no npm/make pipeline in this repository; validation is primarily manual in Chrome and Firefox.

## Coding Style & Naming Conventions
- Match existing style: 4-space indentation in JS/CSS, semicolons, single quotes in JS.
- Use descriptive camelCase for variables/functions (`restore_options`, `disableAllAnimations`).
- Keep file names lowercase and hyphen/underscore patterns consistent with current files (`snow.css`, `build-extension.sh`).
- Do not introduce external dependencies for small changes; this project is plain HTML/CSS/JS.

## Testing Guidelines
- Automated tests are not configured.
- For any logic change, verify:
  1. new tab renders correctly,
  2. age updates continuously,
  3. options persist via `chrome.storage.sync`,
  4. seasonal snow toggle visibility behaves by month.
- Include before/after screenshots for UI changes where possible.

## Commit & Pull Request Guidelines
- Follow existing commit style: concise, imperative subjects (e.g., `Update README.md`, `Fix snow toggle visibility`).
- Keep commits focused (one feature/fix per commit) and include manifest version updates when shipping user-visible changes.
- PRs should include: purpose, tested browsers (Chrome/Firefox), manual test steps, and screenshots for UI-impacting changes.
