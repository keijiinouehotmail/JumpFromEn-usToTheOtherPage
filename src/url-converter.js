import { normalizeLocale } from "./locales.js";

function getPairs(localeFrom, localeTo) {
  const from = normalizeLocale(localeFrom);
  const to = normalizeLocale(localeTo);
  return [
    [from, to],
    [to, from],
    [from.split("-")[0], to.split("-")[0]],
    [to.split("-")[0], from.split("-")[0]],
  ].filter(([source, destination]) => source !== destination);
}

export function convertUrl(input, { localeFrom, localeTo }, targetLocale) {
  if (!normalizeLocale(localeFrom) || !normalizeLocale(localeTo)
      || localeFrom.toLowerCase() === localeTo.toLowerCase()
      || (targetLocale !== undefined && !normalizeLocale(targetLocale))) {
    return { status: "invalid", reason: "settings" };
  }
  if (typeof input !== "string") {
    return { status: "invalid", reason: "url" };
  }
  let parsed;
  try {
    parsed = new URL(input);
  } catch (error) {
    if (!(error instanceof TypeError)) {
      throw error;
    }
    return { status: "invalid", reason: "url" };
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { status: "unsupported", reason: "protocol" };
  }

  // Keep the original spelling and encoding outside the matched locale.
  const parts = input.match(/^(https?:\/\/[^/?#]+)([^?#]*)(\?[^#]*)?(#.*)?$/i);
  if (!parts) {
    return { status: "invalid", reason: "url" };
  }
  const [, origin, pathname, search = "", hash = ""] = parts;
  const target = targetLocale === undefined ? undefined : normalizeLocale(targetLocale);
  const pairs = getPairs(localeFrom, localeTo).map(([source, destination]) => [
    source, target === undefined ? destination : source.includes("-") ? target : target.split("-")[0],
  ]);
  const segments = pathname.split("/");
  for (const [source, destination] of pairs) {
    const index = segments.findIndex((segment) => segment.toLowerCase() === source.toLowerCase());
    if (index !== -1) {
      segments[index] = destination;
      return converted(`${origin}${segments.join("/")}${search}${hash}`, source, destination);
    }
  }

  const parameters = search.slice(1).split("&");
  for (const [source, destination] of pairs) {
    let matched = false;
    const updated = parameters.map((parameter) => {
      const entries = [...new URLSearchParams(parameter)];
      if (entries.length !== 1) {
        return parameter;
      }
      const [[key, value]] = entries;
      if (key !== "hl" || value.toLowerCase() !== source.toLowerCase()) {
        return parameter;
      }
      matched = true;
      return `${parameter.slice(0, parameter.indexOf("=") + 1)}${destination}`;
    });
    if (matched) {
      return converted(`${origin}${pathname}?${updated.join("&")}${hash}`, source, destination);
    }
  }

  const suffix = pathname.match(/_([a-z]{2,3})(\.html?)$/i);
  if (suffix) {
    const pair = pairs.find(([source]) => source.toLowerCase() === suffix[1].toLowerCase());
    if (pair) {
      const [source, destination] = pair;
      const updated = pathname.slice(0, suffix.index) + `_${destination}${suffix[2]}`;
      return converted(`${origin}${updated}${search}${hash}`, source, destination);
    }
  }
  return { status: "unsupported", reason: "no-match" };
}

function converted(url, langFrom, langTo) {
  if (langFrom.toLowerCase() === langTo.toLowerCase()) {
    return { status: "unsupported", reason: langFrom.includes("-") ? "same-locale" : "same-language" };
  }
  return { status: "converted", url, langFrom, langTo };
}