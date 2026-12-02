import assert from "node:assert/strict";
import test from "node:test";
import { getDefaultSettings } from "../src/locales.js";
import { InvalidSettingsError, loadSettings, saveSettings } from "../src/settings.js";

function createStorage(initial) {
  const data = { ...initial };
  const writes = [];
  return {
    data,
    writes,
    async get() { return { ...data }; },
    async set(value) { writes.push(value); Object.assign(data, value); },
    async remove(key) { delete data[key]; },
  };
}

test("migrates the legacy destination without losing other settings", async () => {
  const storage = createStorage({ newTab: true, localeFrom: "en-GB", locale: "es-es" });
  const settings = await loadSettings(storage, "ja");
  assert.deepEqual(settings, { newTab: true, localeFrom: "en-GB", localeTo: "es-es" });
  assert.deepEqual(storage.data, settings);
  await loadSettings(storage, "ja");
  assert.equal(storage.writes.length, 1);
});

test("an explicit localeTo takes precedence over the legacy key", async () => {
  const storage = createStorage({ localeTo: "es-es", locale: "ja-jp" });
  assert.equal((await loadSettings(storage, "ja")).localeTo, "es-es");
});

test("popup and options share normalized browser-language defaults", async () => {
  for (const [language, destination] of [
    ["ja", "ja-jp"], ["PT-br", "pt-BR"], ["es-MX", "es-MX"],
    ["fr-LU", "fr-BE"], ["unknown", "ja-jp"], ["en-US", "ja-jp"],
  ]) {
    const expected = getDefaultSettings(language);
    assert.equal(expected.localeTo, destination);
    assert.deepEqual(await loadSettings(createStorage({}), language), expected);
  }
});

test("saving uses localeTo and removes the obsolete key", async () => {
  const storage = createStorage({ locale: "ja-jp" });
  await saveSettings({ newTab: false, localeFrom: "EN-us", localeTo: "PT-br" }, storage);
  assert.deepEqual(storage.data, { newTab: false, localeFrom: "en-us", localeTo: "pt-BR" });
});

test("invalid saved values are reported rather than silently replaced", async () => {
  for (const invalid of [
    { newTab: "true" }, { newTab: null }, { localeTo: "invalid" },
    { localeTo: null }, { localeFrom: "ja-jp", localeTo: "ja-jp" },
    { locale: "invalid" },
  ]) {
    const storage = createStorage(invalid);
    await assert.rejects(loadSettings(storage, "ja"), InvalidSettingsError);
    assert.equal(storage.writes.length, 0);
  }
});

test("invalid selections cannot overwrite saved settings", async () => {
  const storage = createStorage({ localeTo: "es-es" });
  await assert.rejects(saveSettings({
    newTab: false, localeFrom: "en-us", localeTo: "en-us",
  }, storage), InvalidSettingsError);
  assert.deepEqual(storage.data, { localeTo: "es-es" });
});

test("read, migration, save and cleanup failures are propagated", async () => {
  const failure = new Error("storage failed");
  const readFailure = createStorage({});
  readFailure.get = async () => { throw failure; };
  await assert.rejects(loadSettings(readFailure, "ja"), failure);

  const migration = createStorage({ locale: "es-es" });
  migration.set = async () => { throw failure; };
  await assert.rejects(loadSettings(migration, "ja"), failure);
  assert.equal(migration.data.locale, "es-es");

  const cleanup = createStorage({ locale: "es-es" });
  cleanup.remove = async () => { throw failure; };
  await assert.rejects(loadSettings(cleanup, "ja"), failure);
  assert.equal(cleanup.data.localeTo, "es-es");

  const settings = { newTab: false, localeFrom: "en-us", localeTo: "ja-jp" };
  await assert.rejects(saveSettings(settings, migration), failure);
  await assert.rejects(saveSettings(settings, cleanup), failure);
});
