import { navigate } from "./navigation.js";

const fallbackMenuId = "fallbackLocale";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    if (chrome.runtime.lastError) {
      console.error(chrome.runtime.lastError.message);
      return;
    }
    chrome.contextMenus.create({
      id: fallbackMenuId,
      title: chrome.i18n.getMessage("fallbackButton"),
      contexts: ["action"],
    }, () => {
      if (chrome.runtime.lastError) {
        console.error(chrome.runtime.lastError.message);
      }
    });
  });
});

export async function openFallback(tab) {
  const result = await navigate(tab, true);
  const target = Number.isInteger(tab?.id) ? { tabId: tab.id } : {};
  try {
    await chrome.action.setTitle({
      ...target,
      title: chrome.i18n.getMessage(result.success ? "defaultTitle" : result.key),
    });
    await chrome.action.setBadgeText({ ...target, text: result.success ? "" : "!" });
  } catch (error) {
    console.error(error);
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === fallbackMenuId) {
    return openFallback(tab);
  }
});
