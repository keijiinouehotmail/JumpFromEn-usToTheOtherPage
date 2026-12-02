import { getDefaultSettings, normalizeLocale } from "./locales.js";

export class InvalidSettingsError extends Error {
  constructor() {
    super("Invalid language settings");
    this.name = "InvalidSettingsError";
  }
}

export function validateSettings(settings) {
  const localeFrom = normalizeLocale(settings.localeFrom);
  const localeTo = normalizeLocale(settings.localeTo);
  const fallbackLocale = normalizeLocale(settings.fallbackLocale);
  if (typeof settings.newTab !== "boolean" || !localeFrom || !localeTo || !fallbackLocale
      || localeFrom === localeTo) {
    throw new InvalidSettingsError();
  }
  return { newTab: settings.newTab, localeFrom, localeTo, fallbackLocale };
}

export async function loadSettings(
  storage = chrome.storage.sync,
  uiLanguage = chrome.i18n.getUILanguage(),
) {
  const stored = await storage.get(["newTab", "localeFrom", "localeTo", "locale", "fallbackLocale"]);
  const defaults = getDefaultSettings(uiLanguage);
  const settings = validateSettings({
    newTab: stored.newTab === undefined ? defaults.newTab : stored.newTab,
    localeFrom: stored.localeFrom === undefined ? defaults.localeFrom : stored.localeFrom,
    localeTo: stored.localeTo !== undefined ? stored.localeTo
      : stored.locale !== undefined ? stored.locale : defaults.localeTo,
    fallbackLocale: stored.fallbackLocale === undefined
      ? defaults.fallbackLocale : stored.fallbackLocale,
  });
  if (stored.localeTo === undefined && stored.locale !== undefined) {
    await storage.set(settings);
    await storage.remove("locale");
  } else if (stored.localeFrom === undefined || stored.localeTo === undefined) {
    const missing = {};
    if (stored.localeFrom === undefined) {
      missing.localeFrom = settings.localeFrom;
    }
    if (stored.localeTo === undefined) {
      missing.localeTo = settings.localeTo;
    }
    await storage.set(missing);
  }
  return settings;
}

export async function saveSettings(settings, storage = chrome.storage.sync) {
  await storage.set(validateSettings(settings));
  await storage.remove("locale");
}