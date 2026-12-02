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
  if (typeof settings.newTab !== "boolean" || !localeFrom || !localeTo
      || localeFrom === localeTo) {
    throw new InvalidSettingsError();
  }
  return { newTab: settings.newTab, localeFrom, localeTo };
}

export async function loadSettings(
  storage = chrome.storage.sync,
  uiLanguage = chrome.i18n.getUILanguage(),
) {
  const stored = await storage.get(["newTab", "localeFrom", "localeTo", "locale"]);
  const defaults = getDefaultSettings(uiLanguage);
  const settings = validateSettings({
    newTab: stored.newTab === undefined ? defaults.newTab : stored.newTab,
    localeFrom: stored.localeFrom === undefined ? defaults.localeFrom : stored.localeFrom,
    localeTo: stored.localeTo !== undefined ? stored.localeTo
      : stored.locale !== undefined ? stored.locale : defaults.localeTo,
  });
  if (stored.localeTo === undefined && stored.locale !== undefined) {
    await storage.set(settings);
    await storage.remove("locale");
  }
  return settings;
}

export async function saveSettings(settings, storage = chrome.storage.sync) {
  await storage.set(validateSettings(settings));
  await storage.remove("locale");
}