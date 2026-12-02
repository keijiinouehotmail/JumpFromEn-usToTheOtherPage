import assert from "node:assert/strict";
import test from "node:test";
import { mock } from "node:test";
import { LOCALES } from "../src/locales.js";

function setup(t, stored = {}) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const elements = new Map();
  const listeners = new Map();
  const errors = [];
  const data = { ...stored };
  const calls = [];
  const actionCalls = [];
  const menuCalls = [];
  const element = (id) => {
    if (!elements.has(id)) {
      elements.set(id, {
        value: "", checked: false, disabled: true, textContent: "", options: [],
        add(option) { this.options.push(option); },
        addEventListener(event, callback) { listeners.set(`${id}:${event}`, callback); },
      });
    }
    return elements.get(id);
  };
  const document = {
    documentElement: {},
    getElementById: element,
    querySelectorAll: () => [],
    addEventListener(event, callback) { listeners.set(event, callback); },
  };
  const chrome = {
    i18n: { getUILanguage: () => "ja", getMessage: (key) => key },
    runtime: { onInstalled: { addListener(callback) { listeners.set("installed", callback); } } },
    contextMenus: {
      removeAll(callback) { menuCalls.push({ type: "removeAll" }); callback(); },
      create(properties, callback) { menuCalls.push({ type: "create", ...properties }); callback(); },
      onClicked: { addListener(callback) { listeners.set("menu:click", callback); } },
    },
    action: {
      async setTitle(details) { actionCalls.push({ type: "title", ...details }); },
      async setBadgeText(details) { actionCalls.push({ type: "badge", ...details }); },
    },
    storage: { sync: {
      async get() { return { ...data }; },
      async set(value) { Object.assign(data, value); },
      async remove(key) { delete data[key]; },
    } },
    tabs: {
      async query() { return [{ id: 42, url: "https://example.com/en-us/API?Token=AbC" }]; },
      async update(id, options) { calls.push({ type: "update", id, ...options }); },
      async create(options) { calls.push({ type: "create", ...options }); },
    },
  };
  const previous = {
    document: globalThis.document,
    chrome: globalThis.chrome,
    Option: globalThis.Option,
  };
  Object.assign(globalThis, {
    document,
    chrome,
    Option: class { constructor(text, value) { this.text = text; this.value = value; } },
  });
  mock.method(console, "error", (error) => errors.push(error));
  t.after(() => {
    mock.restoreAll();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete globalThis[key];
      } else {
        globalThis[key] = value;
      }
    }
  });
  return { element, listeners, errors, data, calls, actionCalls, menuCalls, chrome };
}

let importId = 0;
async function openPage(name, env) {
  await import(`../src/${name}.js?test=${importId++}`);
  await env.listeners.get("DOMContentLoaded")();
}

test("popup uses migrated settings, preserves case, and updates the captured tab", async (t) => {
  const env = setup(t, { locale: "es-es" });
  await openPage("popup", env);
  assert.deepEqual(env.calls, [{
    type: "update", id: 42, url: "https://example.com/es-es/API?Token=AbC",
  }]);
  assert.equal(env.element("status").textContent, "openInCurrentTab");
  assert.equal(env.data.localeTo, "es-es");
});

test("popup creates a new tab only when configured", async (t) => {
  const env = setup(t, { newTab: true });
  await openPage("popup", env);
  assert.deepEqual(env.calls, [{
    type: "create", url: "https://example.com/ja-jp/API?Token=AbC",
  }]);
  assert.equal(env.element("status").textContent, "openedInNewTab");
});

for (const [name, tabs, expected] of [
  ["missing tab", [], "tabUnavailable"],
  ["unavailable URL", [{ id: 42 }], "tabUnavailable"],
  ["unsupported protocol", [{ id: 42, url: "chrome://settings" }], "unsupportedProtocol"],
  ["invalid URL", [{ id: 42, url: "invalid" }], "invalidUrl"],
  ["unmatched URL", [{ id: 42, url: "https://example.com/" }], "languageUnknown"],
]) {
  test(`popup reports ${name} without navigating`, async (t) => {
    const env = setup(t);
    env.chrome.tabs.query = async () => tabs;
    await openPage("popup", env);
    assert.equal(env.element("status").textContent, expected);
    assert.deepEqual(env.calls, []);
  });
}

for (const [stage, expected] of [
  ["query", "tabReadFailed"], ["storage", "settingsLoadFailed"],
  ["update", "navigationFailed"], ["create", "navigationFailed"],
]) {
  test(`popup surfaces ${stage} failures`, async (t) => {
    const env = setup(t, { newTab: stage === "create" });
    const fail = async () => { throw new Error("API failed"); };
    if (stage === "storage") {
      env.chrome.storage.sync.get = fail;
    } else {
      env.chrome.tabs[stage] = fail;
    }
    await openPage("popup", env);
    assert.equal(env.element("status").textContent, expected);
    assert.equal(env.errors.length, 1);
  });
}

test("popup reports invalid settings without navigation", async (t) => {
  const env = setup(t, { localeTo: "invalid" });
  await openPage("popup", env);
  assert.equal(env.element("status").textContent, "invalidSettings");
  assert.deepEqual(env.calls, []);
});

test("initial pair persistence failures prevent navigation and options saving", async (t) => {
  const env = setup(t);
  env.chrome.storage.sync.set = async () => { throw new Error("write failed"); };
  await openPage("popup", env);
  assert.equal(env.element("status").textContent, "settingsLoadFailed");
  assert.deepEqual(env.calls, []);
  await openPage("options", env);
  assert.equal(env.element("status").textContent, "settingsLoadFailed");
  assert.equal(env.element("save").disabled, true);
});

test("the popup persists the initial pair for options after a browser language change", async (t) => {
  const env = setup(t);
  env.chrome.i18n.getUILanguage = () => "pt-BR";
  await openPage("popup", env);
  assert.equal(env.calls[0].url, "https://example.com/pt-BR/API?Token=AbC");
  env.chrome.i18n.getUILanguage = () => "fr-FR";
  await openPage("options", env);
  assert.equal(env.element("localeSelect").value, "pt-BR");
});

test("fallback manually reopens the current destination tab even when new-tab mode is enabled", async (t) => {
  const env = setup(t, {
    newTab: true, localeFrom: "en-us", localeTo: "pt-pt", fallbackLocale: "pt-BR",
  });
  await openPage("popup", env);
  assert.deepEqual(env.calls, [{
    type: "create", url: "https://example.com/pt-pt/API?Token=AbC",
  }]);

  await import(`../src/background.js?test=${importId++}`);
  env.listeners.get("installed")();
  assert.deepEqual(env.menuCalls, [
    { type: "removeAll" },
    { type: "create", id: "fallbackLocale", title: "fallbackButton", contexts: ["action"] },
  ]);
  await env.listeners.get("menu:click")(
    { menuItemId: "fallbackLocale" }, { id: 99, url: "https://example.com/pt-pt/API?Token=AbC" },
  );
  assert.deepEqual(env.calls[1], {
    type: "update", id: 99, url: "https://example.com/pt-BR/API?Token=AbC",
  });
  assert.deepEqual(env.actionCalls, [
    { type: "title", tabId: 99, title: "defaultTitle" },
    { type: "badge", tabId: 99, text: "" },
  ]);
});

test("fallback reports a no-op and ambiguous language-only URL", async (t) => {
  const env = setup(t, {
    localeFrom: "en-us", localeTo: "pt-pt", fallbackLocale: "pt-BR",
  });
  await import(`../src/background.js?test=${importId++}`);
  await env.listeners.get("menu:click")(
    { menuItemId: "fallbackLocale" }, { id: 42, url: "https://example.com/pt/API" },
  );
  assert.deepEqual(env.actionCalls.slice(-2), [
    { type: "title", tabId: 42, title: "indistinguishableLocale" },
    { type: "badge", tabId: 42, text: "!" },
  ]);
  env.data.fallbackLocale = "pt-pt";
  await env.listeners.get("menu:click")(
    { menuItemId: "fallbackLocale" }, { id: 42, url: "https://example.com/pt-pt/API" },
  );
  assert.deepEqual(env.actionCalls.slice(-2), [
    { type: "title", tabId: 42, title: "alreadyFallbackLocale" },
    { type: "badge", tabId: 42, text: "!" },
  ]);
  assert.deepEqual(env.calls, []);
});

test("fallback reports settings and navigation failures on the originating tab", async (t) => {
  const env = setup(t, {
    localeFrom: "en-us", localeTo: "pt-pt", fallbackLocale: "pt-BR",
  });
  await import(`../src/background.js?test=${importId++}`);
  const click = () => env.listeners.get("menu:click")(
    { menuItemId: "fallbackLocale" }, { id: 42, url: "https://example.com/pt-pt/API" },
  );
  const get = env.chrome.storage.sync.get;
  env.chrome.storage.sync.get = async () => { throw new Error("read failed"); };
  await click();
  assert.deepEqual(env.actionCalls.slice(-2), [
    { type: "title", tabId: 42, title: "settingsLoadFailed" },
    { type: "badge", tabId: 42, text: "!" },
  ]);
  env.chrome.storage.sync.get = get;
  env.chrome.tabs.update = async () => { throw new Error("navigation failed"); };
  await click();
  assert.deepEqual(env.actionCalls.slice(-2), [
    { type: "title", tabId: 42, title: "navigationFailed" },
    { type: "badge", tabId: 42, text: "!" },
  ]);
  assert.equal(env.errors.length, 2);
});

test("fallback menu registration reports Chrome API errors", async (t) => {
  const env = setup(t);
  env.chrome.runtime.lastError = { message: "menu registration failed" };
  await import(`../src/background.js?test=${importId++}`);
  env.listeners.get("installed")();
  assert.deepEqual(env.menuCalls, [{ type: "removeAll" }]);
  assert.deepEqual(env.errors, ["menu registration failed"]);
});

test("options restore migrated selections and save the canonical destination", async (t) => {
  const env = setup(t, { newTab: true, locale: "es-es" });
  await openPage("options", env);
  assert.equal(env.element("localeSelect").value, "es-es");
  assert.equal(env.element("newTabInput").checked, true);
  assert.equal(env.element("localeSelect").options.length, LOCALES.length);
  env.element("localeSelect").value = "pt-BR";
  env.element("fallbackLocaleSelect").value = "fr-CA";
  await env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  assert.equal(env.data.localeTo, "pt-BR");
  assert.equal(env.data.fallbackLocale, "fr-CA");
  assert.equal(env.data.locale, undefined);
  assert.equal(env.element("status").textContent, "optionSaved");
  assert.equal(env.element("save").disabled, true);
  await openPage("options", env);
  assert.equal(env.element("fallbackLocaleSelect").value, "fr-CA");
});

test("options enable saving only for differences from the last saved settings", async (t) => {
  const env = setup(t);
  await openPage("options", env);
  assert.equal(env.element("save").disabled, true);
  let writes = 0;
  const set = env.chrome.storage.sync.set;
  env.chrome.storage.sync.set = async (value) => { writes++; await set(value); };
  await env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  assert.equal(writes, 0);
  for (const [id, property, changed] of [
    ["newTabInput", "checked", true],
    ["localeFromSelect", "value", "es-es"],
    ["localeSelect", "value", "pt-BR"],
    ["fallbackLocaleSelect", "value", "fr-CA"],
  ]) {
    const original = env.element(id)[property];
    env.element(id)[property] = changed;
    env.listeners.get("optionsForm:input")();
    assert.equal(env.element("save").disabled, false);
    env.element(id)[property] = original;
    env.listeners.get("optionsForm:change")();
    assert.equal(env.element("save").disabled, true);
  }
  env.element("newTabInput").checked = true;
  env.listeners.get("optionsForm:change")();
  await env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  assert.equal(writes, 1);
  assert.equal(env.element("save").disabled, true);
  env.element("newTabInput").checked = false;
  env.listeners.get("optionsForm:change")();
  assert.equal(env.element("save").disabled, false);
});

test("locale lists align native names without changing locale values", async (t) => {
  const env = setup(t);
  await openPage("options", env);
  const codeWidth = Math.max(...LOCALES.map((locale) => locale.length));
  for (const id of ["localeFromSelect", "localeSelect", "fallbackLocaleSelect"]) {
    const options = env.element(id).options;
    assert.deepEqual(options.map((option) => option.value), LOCALES);
    for (const option of options) {
      const [code, name] = option.text.split(" — ");
      assert.equal(code.length, codeWidth);
      assert.equal(code.replace(/\u00a0/g, ""), option.value);
      const nativeName = new Intl.DisplayNames([option.value], { type: "language" }).of(option.value);
      assert.equal(name, `\u2068${nativeName}\u2069`);
    }
  }
});

test("options wait for successful persistence before reporting success", async (t) => {
  const env = setup(t);
  await openPage("options", env);
  env.element("newTabInput").checked = true;
  let finish;
  env.chrome.storage.sync.set = () => new Promise((resolve) => { finish = resolve; });
  const saving = env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  assert.equal(env.element("save").disabled, true);
  assert.equal(env.element("status").textContent, "savingOptions");
  finish();
  await saving;
  assert.equal(env.element("status").textContent, "optionSaved");
  assert.equal(env.element("save").disabled, true);
});

test("options clear the success message after 1.5 seconds and restart the delay on save", async (t) => {
  const env = setup(t);
  await openPage("options", env);
  const submit = () => env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  env.element("newTabInput").checked = true;
  await submit();
  t.mock.timers.tick(1499);
  assert.equal(env.element("status").textContent, "optionSaved");
  env.element("newTabInput").checked = false;
  await submit();
  t.mock.timers.tick(1);
  assert.equal(env.element("status").textContent, "optionSaved");
  t.mock.timers.tick(1498);
  assert.equal(env.element("status").textContent, "optionSaved");
  t.mock.timers.tick(1);
  assert.equal(env.element("status").textContent, "");
});

test("a previous success timeout cannot clear saving or failure messages", async (t) => {
  const env = setup(t);
  await openPage("options", env);
  const submit = () => env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  env.element("newTabInput").checked = true;
  await submit();
  t.mock.timers.tick(1000);
  env.element("newTabInput").checked = false;
  let fail;
  env.chrome.storage.sync.set = () => new Promise((resolve, reject) => { fail = reject; });
  const saving = submit();
  t.mock.timers.tick(5000);
  assert.equal(env.element("status").textContent, "savingOptions");
  fail(new Error("write failed"));
  await saving;
  t.mock.timers.tick(5000);
  assert.equal(env.element("status").textContent, "settingsSaveFailed");
  assert.equal(env.element("save").disabled, false);
  assert.equal(env.errors.length, 1);
});

test("options report save failures and allow retrying", async (t) => {
  const env = setup(t);
  await openPage("options", env);
  env.element("newTabInput").checked = true;
  env.chrome.storage.sync.set = async () => { throw new Error("write failed"); };
  await env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  assert.equal(env.element("status").textContent, "settingsSaveFailed");
  assert.equal(env.element("save").disabled, false);
  assert.equal(env.errors.length, 1);
});

test("unreadable options cannot overwrite saved settings", async (t) => {
  const env = setup(t, { localeTo: "es-es" });
  env.chrome.storage.sync.get = async () => { throw new Error("read failed"); };
  await openPage("options", env);
  assert.equal(env.element("status").textContent, "settingsLoadFailed");
  assert.equal(env.element("save").disabled, true);
  env.element("newTabInput").checked = true;
  env.listeners.get("optionsForm:change")();
  assert.equal(env.element("save").disabled, true);
  await env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  assert.equal(env.data.localeTo, "es-es");
});

test("invalid options can be repaired, while identical locales cannot be saved", async (t) => {
  const env = setup(t, { localeTo: "invalid" });
  await openPage("options", env);
  assert.equal(env.element("status").textContent, "invalidSettings");
  assert.equal(env.element("save").disabled, true);
  env.element("localeSelect").value = "en-us";
  await env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  assert.equal(env.element("status").textContent, "invalidSettings");
  assert.equal(env.data.localeTo, "invalid");
  env.element("localeSelect").value = "ja-jp";
  env.element("newTabInput").checked = true;
  await env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  assert.equal(env.element("status").textContent, "optionSaved");
  assert.equal(env.data.localeTo, "ja-jp");
  assert.equal(env.element("save").disabled, true);
});

test("edits during persistence remain unsaved and keep the save button enabled", async (t) => {
  const env = setup(t);
  await openPage("options", env);
  env.element("newTabInput").checked = true;
  let finish;
  env.chrome.storage.sync.set = () => new Promise((resolve) => { finish = resolve; });
  const saving = env.listeners.get("optionsForm:submit")({ preventDefault() {} });
  env.element("localeSelect").value = "es-es";
  env.listeners.get("optionsForm:change")();
  assert.equal(env.element("save").disabled, true);
  finish();
  await saving;
  assert.equal(env.element("save").disabled, false);
  env.element("localeSelect").value = "ja-jp";
  env.listeners.get("optionsForm:change")();
  assert.equal(env.element("save").disabled, true);
});
