# Jump from en-us to the other page

This is a repository for source code of the Chrome extension "Jump from en-us to the other page" or "en-us ページから ja-jp ページに素早くジャンプ".

- Chrome Web Store  
    [https://chromewebstore.google.com/detail/jump-from-en-us-to-the-ot/ahpbgefcefglpdficedlffmalcdcekic](https://chromewebstore.google.com/detail/jump-from-en-us-to-the-ot/ahpbgefcefglpdficedlffmalcdcekic)

## Development

Requires Node.js 22.13 or later and Chrome 109 or later. The extension uses
`contextMenus` for the manual fallback, in addition to `activeTab` and `storage`.
From this directory:

```powershell
npm ci
npm run check
```

`npm run check` runs ESLint, Node's built-in regression tests, and the ZIP build.
Individual commands are `npm run lint`, `npm test`, and `npm run build`.
The build produces `dist/JumpFromEn-usToTheOtherPage_v<version>.zip`.
The repository's GitHub Actions workflow runs the same checks on pushes and pull
requests and uploads the ZIP. CI definitions live in the repository's
`.github/workflows` directory; copy that workflow too when maintaining another
repository from this extension directory.

### Structure

- `src/url-converter.js`: browser-independent, bidirectional URL conversion.
- `src/settings.js`: shared validation, persistence, and legacy setting migration.
- `src/locales.js`: the single list of supported locales and shared defaults.
- `src/i18n.js`: localized page titles, labels, and status messages.
- `src/navigation.js`: shared normal and fallback navigation.
- `src/background.js`: fallback context menu and error indicator.
- `src/popup.js` / `src/options.js`: Chrome API and UI integration.
- `test/`: URL, migration, persistence failure, and UI integration regressions.

The extension interface is localized in English (`en`), Spanish (`es`), Japanese
(`ja`), Simplified Chinese (`zh_CN`), Traditional Chinese (`zh_TW`), Brazilian
Portuguese (`pt_BR`), European Portuguese (`pt_PT`), and French (`fr`). These
`_locales` identifiers are separate from the URL locales in `src/locales.js`.

### Conversion and settings behavior

HTTP and HTTPS URLs support locale path segments (`/en-us/`, `/en/`, including
the final segment), exact `hl` query values in any position, and filename
suffixes (`_en.html`, `_en.htm`). Both directions are supported. Path segments
take precedence over query parameters, which take precedence over filename
suffixes. Regional matches take precedence over language-only matches.
Only one rule is applied per invocation; all duplicate matching `hl` values
are updated together. Different regions of the same language can be switched
only when the URL contains a regional locale.

Matching ignores locale case. Replacement uses the supported locale spelling,
while unrelated path text, query parameters, encoding, and fragments retain
their original spelling. Locale-like strings inside unrelated query values
or fragments are not treated as paths. Missing pages are not checked over the
network; URL conversion does not guarantee that the translated page exists.

Settings use `newTab`, `localeFrom`, `localeTo`, and `fallbackLocale`. The fallback
locale defaults to `en-us` and can match either language in the pair. The old
`locale` destination is migrated to `localeTo` before the old key is removed. An existing `localeTo`
takes precedence. Migration or persistence failures are reported, not shown as
successful saves.

Both pages share browser-language defaults: case-insensitive exact locale match,
then a representative locale for French, Spanish, Portuguese, or Chinese,
then the first matching language, then Japanese. When there is no exact match,
Chinese script subtags take precedence over region when choosing between
Simplified and Traditional Chinese; without a script, Taiwan, Hong Kong, and
Macao select Traditional Chinese.
If the destination would equal the default source `en-us`, Japanese is used
instead. Missing locale-pair settings are saved on first load, so later browser
language changes do not change the pair. Existing settings take precedence.
Invalid stored settings are reported;
the options page allows replacing them with two different supported locales.
Read failures disable saving to avoid accidentally overwriting unread settings.

All locale selectors use a monospaced, padded code column to align native
language names, including locales with longer script and region codes.
The options page labels them as language (locale) 1 and 2, with a heading and
description explaining that switching works in both directions, plus an
explanation of how to use the fallback locale. Clicking the extension icon
switches languages; right-clicking it offers a menu item to reopen the current
tab in the fallback locale. Normal switching respects the new-tab setting;
fallback always reopens the current tab. If fallback cannot run, a `!` appears
on the icon; hover over it to see the reason. The URL must be readable as HTTP or HTTPS and
contain one of the configured pair's locales. A language-only URL cannot
distinguish regions of the same language. Browser error pages or redirects that
hide or replace the original URL may therefore prevent fallback.
The destination-opening and locale-pair settings are separate groups with
equal-level headings. One Save button applies both groups. The save-success
message clears after 1.5 seconds; saving and error messages remain visible.
Save is disabled until settings differ from the loaded or last successfully
saved values, and while saving. Reverting changes disables Save again.

### Manual browser verification

1. Open `chrome://extensions`, enable Developer mode, and load `src` as an
   unpacked extension (or reload an already loaded copy).
2. Select English and Spanish as the two languages in Options, save, reopen Options, and confirm the
   selection persists. Try identical locales and verify the validation message.
   Open the locale lists and check that native language names align for short
   codes (such as `en-us`) and long codes (such as `bs-cyrl-ba`).
   Confirm both settings groups have equal-level headings and the save-success
   message disappears after 1.5 seconds without shifting the layout.
   Check that Save is disabled initially and after saving, enabled by changes,
   and disabled again when changes are reverted.
3. On a suitable HTTP/HTTPS page, click the extension icon to
   verify forward and reverse path conversion, `?x=1&hl=en`, and
   `_en.html?x=AbC#SectionA`. Confirm unrelated case is preserved.
4. Repeat with the new-tab option on and off. Select a fallback locale in
   Options, right-click the extension icon on the destination page, and verify
   that the fallback menu item opens it in the current tab. On an unsupported
   page, select the fallback menu item and check the icon's error badge and tooltip.
   Open the popup on `chrome://extensions` and confirm it reports the unavailable URL
   or unsupported protocol.
5. To test migration, run the following in the extension options page DevTools,
   reload Options, and confirm Spanish is selected and `localeTo` was persisted:

   ```js
   await chrome.storage.sync.remove("localeTo");
   await chrome.storage.sync.set({ localeFrom: "en-us", locale: "es-es" });
   ```

Automated UI tests mock Chrome APIs; this manual check covers actual extension
permissions and browser lifecycle behavior.

## Release history

- v2.5.4 (prepared; not yet released)
  - Use consistent French wording for the fallback locale.
- v2.5.3 (prepared; not yet released)
  - Restore one-click switching and move the fallback action to the extension's context menu.
  - Explain the fallback locale in Options.
- v2.5.2 (prepared; not yet released)
  - Add manual locale switching and a configurable fallback locale without page-existence checks.
- v2.5.1 (prepared; not yet released)
  - Persist the initially inferred locale pair and improve representative locale selection.
- v2.5.0
  - Added Simplified Chinese, Traditional Chinese, Brazilian Portuguese, European Portuguese, and French interface localizations.
- v2.4.8
  - Fixed destination language settings not being applied; existing settings are migrated automatically.
  - Preserved unrelated URL casing, encoding, parameters, and fragments when switching languages.
  - Added support for trailing locale path segments and `hl` parameters in any position, and fixed unintended conversion of non-locale text.
  - Improved settings display and validation, and added error messages for settings and page-switching failures.
- v2.4.7
  -Support for URLs like https://www.example.com/sub1/43_ja.html
- v2.4.6
  - Support for Spanish ('es-es')
- v2.4.5
  - Changed icon
- v2.4.2
  - Support for Google Cloud websites with `?hl=en` or `?hl=ja` in the URL string
- v2.4.0
  - Updated to support Manifest V3
  - Release only for chrome web store
- v2.3.1
  - Changed app name as "en-us ページから ja-jp ページに素早くジャンプ" for "ja" locale
- v2.3
  - You can choose language (locale) for both of FROM and TO. For example, you can jump from 'en-GB' to 'ja-jp', and switch.
- v2.2
  - You can choose language (locale) to the page from 'en-us' page.
