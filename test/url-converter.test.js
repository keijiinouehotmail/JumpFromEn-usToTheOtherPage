import assert from "node:assert/strict";
import test from "node:test";
import { convertUrl } from "../src/url-converter.js";

const settings = { localeFrom: "en-us", localeTo: "ja-jp" };
const cases = [
  ["regional path", "/en-us/Guide", "/ja-jp/Guide", "en-us", "ja-jp"],
  ["reverse regional path", "/JA-JP/Guide", "/en-us/Guide", "ja-jp", "en-us"],
  ["language path", "/en/API", "/ja/API", "en", "ja"],
  ["reverse language path", "/ja/API", "/en/API", "ja", "en"],
  ["path ending in locale", "/en-us?x=A#B", "/ja-jp?x=A#B", "en-us", "ja-jp"],
  ["short path ending in locale", "/en", "/ja", "en", "ja"],
  ["case and encoding preservation", "/EN-US/API%2fData?Token=AbC&x=%2f#SectionA",
    "/ja-jp/API%2fData?Token=AbC&x=%2f#SectionA", "en-us", "ja-jp"],
  ["first query parameter", "/Docs?hl=en&Token=AbC#A",
    "/Docs?hl=ja&Token=AbC#A", "en", "ja"],
  ["later query parameter", "/Docs?x=A%20B&hl=en#A",
    "/Docs?x=A%20B&hl=ja#A", "en", "ja"],
  ["reverse query parameter", "/Docs?hl=JA", "/Docs?hl=en", "ja", "en"],
  ["regional query parameter", "/Docs?hl=en-US", "/Docs?hl=ja-jp", "en-us", "ja-jp"],
  ["encoded query parameter", "/Docs?%68l=%65n&x=%2f",
    "/Docs?%68l=ja&x=%2f", "en", "ja"],
  ["repeated query parameter", "/Docs?hl=en&x=A&hl=en",
    "/Docs?hl=ja&x=A&hl=ja", "en", "ja"],
  ["filename", "/Guide/API_en.html?Token=AbC#SectionA",
    "/Guide/API_ja.html?Token=AbC#SectionA", "en", "ja"],
  ["reverse filename", "/Guide/API_ja.htm", "/Guide/API_en.htm", "ja", "en"],
  ["filename extension case", "/Guide/API_EN.HTML", "/Guide/API_ja.HTML", "en", "ja"],
  ["path priority", "/en/Guide?hl=en", "/ja/Guide?hl=en", "en", "ja"],
];

for (const [name, input, output, langFrom, langTo] of cases) {
  test(name, () => {
    assert.deepEqual(convertUrl(`https://Example.com${input}`, settings), {
      status: "converted",
      url: `https://Example.com${output}`,
      langFrom,
      langTo,
    });
  });
}

for (const path of [
  "/Docs?hl=english", "/Docs?next=/en-us/Guide", "/Docs#/en-us/Guide",
  "/en-us-extra/Guide", "/Docs?other=en", "/Guide_en.html/more", "/Docs?HL=en",
]) {
  test(`does not convert unrelated content: ${path}`, () => {
    assert.deepEqual(convertUrl(`https://example.com${path}`, settings), {
      status: "unsupported", reason: "no-match",
    });
  });
}

test("regional differences take precedence over shared language", () => {
  const pair = { localeFrom: "en-us", localeTo: "en-GB" };
  assert.equal(convertUrl("https://example.com/en-us/Guide", pair).url,
    "https://example.com/en-GB/Guide");
  assert.deepEqual(convertUrl("https://example.com/en/Guide", pair), {
    status: "unsupported", reason: "no-match",
  });
});

test("fallback converts either configured source to a chosen supported locale", () => {
  const pair = { localeFrom: "en-us", localeTo: "pt-pt" };
  for (const [input, expected] of [
    ["/pt-pt/Guide?x=AbC#A", "/pt-BR/Guide?x=AbC#A"],
    ["/en-us/Guide", "/pt-BR/Guide"],
    ["/Docs?hl=pt-PT&x=1", "/Docs?hl=pt-BR&x=1"],
    ["/Guide_pt.html", "/Guide_en.html"],
  ]) {
    const target = input.includes("_pt.html") ? "en-us" : "pt-BR";
    assert.equal(convertUrl(`https://example.com${input}`, pair, target).url,
      `https://example.com${expected}`);
  }
});

test("fallback reports identical and indistinguishable destinations", () => {
  const pair = { localeFrom: "en-us", localeTo: "pt-pt" };
  assert.deepEqual(convertUrl("https://example.com/en-us/Guide", pair, "en-us"),
    { status: "unsupported", reason: "same-locale" });
  assert.deepEqual(convertUrl("https://example.com/pt/Guide", pair, "pt-BR"),
    { status: "unsupported", reason: "same-language" });
  assert.deepEqual(convertUrl("https://example.com/other/Guide", pair, "pt-BR"),
    { status: "unsupported", reason: "no-match" });
  assert.deepEqual(convertUrl("https://example.com/pt-pt/Guide", pair, "invalid"),
    { status: "invalid", reason: "settings" });
});

test("preserves authority and empty query/fragment delimiters", () => {
  assert.equal(convertUrl("https://User:Pass@Example.com:443/en-us?#", settings).url,
    "https://User:Pass@Example.com:443/ja-jp?#");
});

test("distinguishes malformed URLs, unsupported protocols and invalid settings", () => {
  for (const input of ["not a url", "/en-us/Guide", undefined]) {
    assert.deepEqual(convertUrl(input, settings), { status: "invalid", reason: "url" });
  }
  for (const input of ["chrome://settings/en-us", "file:///en-us/Guide", "javascript:alert(1)"]) {
    assert.deepEqual(convertUrl(input, settings), { status: "unsupported", reason: "protocol" });
  }
  for (const pair of [
    { localeFrom: "unknown", localeTo: "ja-jp" },
    { localeFrom: "en-us", localeTo: "EN-US" },
  ]) {
    assert.deepEqual(convertUrl("https://example.com/en-us/", pair),
      { status: "invalid", reason: "settings" });
  }
});
