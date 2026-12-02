import { InvalidSettingsError, loadSettings } from "./settings.js";
import { convertUrl } from "./url-converter.js";

export async function navigate(tab, fallback = false) {
  if (!tab || !Number.isInteger(tab.id) || typeof tab.url !== "string") {
    return { key: "tabUnavailable", success: false };
  }

  let errorKey = "settingsLoadFailed";
  try {
    const settings = await loadSettings();
    const result = convertUrl(tab.url, settings, fallback ? settings.fallbackLocale : undefined);
    if (result.status !== "converted") {
      return {
        key: result.status === "invalid" ? "invalidUrl"
          : result.reason === "protocol" ? "unsupportedProtocol"
            : result.reason === "same-locale" ? "alreadyFallbackLocale"
              : result.reason === "same-language" ? "indistinguishableLocale" : "languageUnknown",
        success: false,
      };
    }

    errorKey = "navigationFailed";
    if (settings.newTab && !fallback) {
      await chrome.tabs.create({ url: result.url });
      return { key: "openedInNewTab", success: true };
    }
    await chrome.tabs.update(tab.id, { url: result.url });
    return {
      key: "openInCurrentTab",
      substitutions: [result.langFrom, result.langTo],
      success: true,
    };
  } catch (error) {
    console.error(error);
    return {
      key: error instanceof InvalidSettingsError ? "invalidSettings" : errorKey,
      success: false,
    };
  }
}
