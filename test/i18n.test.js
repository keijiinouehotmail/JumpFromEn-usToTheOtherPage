import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const localeCodes = ["zh_CN", "zh_TW", "pt_BR", "pt_PT", "fr"];
const localesDirectory = new URL("../src/_locales/", import.meta.url);
const readMessages = (locale) => JSON.parse(
  readFileSync(new URL(`${locale}/messages.json`, localesDirectory), "utf8"),
);

test("new interface locales define every English message and preserve placeholders", () => {
  const englishMessages = readMessages("en");
  for (const locale of localeCodes) {
    const messages = readMessages(locale);
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(englishMessages).sort(), locale);
    for (const [key, englishMessage] of Object.entries(englishMessages)) {
      assert.equal(typeof messages[key].message, "string", `${locale}.${key}`);
      assert.deepEqual(messages[key].placeholders ?? {}, englishMessage.placeholders ?? {},
        `${locale}.${key} placeholders`);
    }
  }
});
