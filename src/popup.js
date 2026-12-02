import { localizePage, showStatus } from "./i18n.js";
import { InvalidSettingsError, loadSettings } from "./settings.js";
import { convertUrl } from "./url-converter.js";

export async function initializePopup() {
  localizePage("popupTitle");
  let errorKey = "tabReadFailed";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !Number.isInteger(tab.id) || typeof tab.url !== "string") {
      showStatus("tabUnavailable");
      return;
    }

    errorKey = "settingsLoadFailed";
    const settings = await loadSettings();
    const result = convertUrl(tab.url, settings);
    if (result.status !== "converted") {
      showStatus(result.status === "invalid" ? "invalidUrl"
        : result.reason === "protocol" ? "unsupportedProtocol" : "languageUnknown");
      return;
    }

    errorKey = "navigationFailed";
    if (settings.newTab) {
      await chrome.tabs.create({ url: result.url });
      showStatus("openedInNewTab");
    } else {
      await chrome.tabs.update(tab.id, { url: result.url });
      showStatus("openInCurrentTab", [result.langFrom, result.langTo]);
    }
  } catch (error) {
    console.error(error);
    showStatus(error instanceof InvalidSettingsError ? "invalidSettings" : errorKey);
  }
}

document.addEventListener("DOMContentLoaded", initializePopup);
