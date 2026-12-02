import { localizePage, showStatus } from "./i18n.js";
import { navigate } from "./navigation.js";

export async function initializePopup() {
  localizePage("popupTitle");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const result = await navigate(tab);
    showStatus(result.key, result.substitutions);
  } catch (error) {
    console.error(error);
    showStatus("tabReadFailed");
  }
}

document.addEventListener("DOMContentLoaded", initializePopup);
