export const LOCALES = Object.freeze([
  "ar-sa", "bg-bg", "bs-cyrl-ba", "bs-latn-ba", "ca-es", "cs-cz", "da-dk",
  "de-AT", "de-CH", "de-de", "el-gr", "en-AU", "en-CA", "en-GB", "en-IE",
  "en-IN", "en-MY", "en-NZ", "en-SG", "en-us", "en-ZA", "es-es", "es-MX",
  "et-ee", "eu-es", "fi-fi", "fil-ph", "fr-BE", "fr-CA", "fr-CH", "fr-fr",
  "ga-ie", "gl-es", "he-il", "hi-in", "hr-hr", "hu-hu", "id-id", "is-is",
  "it-CH", "it-it", "ja-jp", "kk-kz", "ko-kr", "lb-lu", "lt-lt", "lv-lv",
  "ms-my", "mt-mt", "nb-NO", "nl-BE", "nl-nl", "pl-pl", "pt-BR", "pt-pt",
  "ro-ro", "ru-ru", "sk-sk", "sl-si", "sr-cyrl-rs", "sr-latn-rs", "sv-se",
  "th-th", "tr-tr", "uk-ua", "vi-vn", "zh-CN", "zh-hk", "zh-tw",
]);

export function normalizeLocale(value) {
  if (typeof value !== "string") {
    return undefined;
  }
  return LOCALES.find((locale) => locale.toLowerCase() === value.toLowerCase());
}

export function getDefaultSettings(uiLanguage) {
  const language = uiLanguage.toLowerCase();
  const destination = normalizeLocale(language)
    ?? LOCALES.find((locale) => locale.split("-")[0] === language.split("-")[0])
    ?? "ja-jp";
  return {
    newTab: false,
    localeFrom: "en-us",
    localeTo: destination === "en-us" ? "ja-jp" : destination,
  };
}