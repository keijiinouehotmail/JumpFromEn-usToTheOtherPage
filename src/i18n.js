export function localizePage(titleKey) {
  document.title = chrome.i18n.getMessage(titleKey);
  document.documentElement.lang = chrome.i18n.getUILanguage();
  for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = chrome.i18n.getMessage(element.dataset.i18n);
  }
}

export function showStatus(messageKey, substitutions) {
  document.getElementById("status").textContent =
    chrome.i18n.getMessage(messageKey, substitutions);
}