import { localizePage, showStatus } from "./i18n.js";
import { getDefaultSettings, LOCALES } from "./locales.js";
import { InvalidSettingsError, loadSettings, saveSettings } from "./settings.js";

let statusTimeout;
let savedSettings;
let canSave = false;
let saving = false;

function readSettings() {
  return {
    newTab: document.getElementById("newTabInput").checked,
    localeFrom: document.getElementById("localeFromSelect").value,
    localeTo: document.getElementById("localeSelect").value,
    fallbackLocale: document.getElementById("fallbackLocaleSelect").value,
  };
}

function updateSaveButton() {
  const settings = readSettings();
  document.getElementById("save").disabled = !canSave || saving
    || (settings.newTab === savedSettings.newTab
      && settings.localeFrom === savedSettings.localeFrom
      && settings.localeTo === savedSettings.localeTo
      && settings.fallbackLocale === savedSettings.fallbackLocale);
}

function applySettings(settings) {
  document.getElementById("newTabInput").checked = settings.newTab;
  document.getElementById("localeFromSelect").value = settings.localeFrom;
  document.getElementById("localeSelect").value = settings.localeTo;
  document.getElementById("fallbackLocaleSelect").value = settings.fallbackLocale;
}

async function saveOptions(event) {
  event.preventDefault();
  updateSaveButton();
  if (document.getElementById("save").disabled) {
    return;
  }
  clearTimeout(statusTimeout);
  const settings = readSettings();
  saving = true;
  updateSaveButton();
  showStatus("savingOptions");
  try {
    await saveSettings(settings);
    savedSettings = settings;
    showStatus("optionSaved");
    statusTimeout = setTimeout(() => {
      document.getElementById("status").textContent = "";
    }, 1500);
  } catch (error) {
    console.error(error);
    showStatus(error instanceof InvalidSettingsError ? "invalidSettings" : "settingsSaveFailed");
  } finally {
    saving = false;
    updateSaveButton();
  }
}

export async function initializeOptions() {
  localizePage("optionsTitle");
  const fromSelect = document.getElementById("localeFromSelect");
  const toSelect = document.getElementById("localeSelect");
  const fallbackSelect = document.getElementById("fallbackLocaleSelect");
  const codeWidth = Math.max(...LOCALES.map((locale) => locale.length));
  for (const locale of LOCALES) {
    const name = new Intl.DisplayNames([locale], { type: "language" }).of(locale);
    // Preserve column spacing in native options and isolate right-to-left names.
    const label = `${locale.padEnd(codeWidth, "\u00a0")} — \u2068${name}\u2069`;
    fromSelect.add(new Option(label, locale));
    toSelect.add(new Option(label, locale));
    fallbackSelect.add(new Option(label, locale));
  }
  applySettings(getDefaultSettings(chrome.i18n.getUILanguage()));
  savedSettings = readSettings();
  try {
    savedSettings = await loadSettings();
    applySettings(savedSettings);
    canSave = true;
  } catch (error) {
    console.error(error);
    showStatus(error instanceof InvalidSettingsError ? "invalidSettings" : "settingsLoadFailed");
    // Invalid settings can be replaced; an unreadable store must not be overwritten.
    canSave = error instanceof InvalidSettingsError;
  }
  updateSaveButton();
  const form = document.getElementById("optionsForm");
  form.addEventListener("input", updateSaveButton);
  form.addEventListener("change", updateSaveButton);
  form.addEventListener("submit", saveOptions);
}

document.addEventListener("DOMContentLoaded", initializeOptions);
