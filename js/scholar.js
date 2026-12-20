/**
 * MIT License
 *
 * Copyright (c) 2019-2023 WenyanLiu (https://github.com/WenyanLiu/CCFrank4dblp), mra42 (https://github.com/mra42)
 */

const scholar = {};

scholar.rankSpanList = [];
scholar.deepTargetCount = 55;
scholar.deepPageSize = 20;
scholar.deepRequestDelay = 800;
scholar.deepLoading = false;
scholar.deepState = null;
scholar.defaultResultOrder = null;
scholar.bibtexConcurrency = 2;
scholar.bibtexCache = new Map();
scholar.citationDetailVenueCache = new Map();
scholar.searchResultVenueCache = new Map();
scholar.searchResultVenueInflight = new Map();
scholar.searchResultVenueConcurrency = 4;
scholar.searchResultVenueActiveCount = 0;
scholar.searchResultVenueQueue = [];
scholar.searchResultVenueTimeout = 2500;
scholar.googleCitationCooldownUntil = 0;
scholar.searchResultsObserverStarted = false;
scholar.cvfVenueHints = [
  {
    pattern: /(^|\s)CVPR(?:W?(?:19|20)\d{2}|(?:19|20)\d{2}W?)?(\s|$)/i,
    venue: "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
  },
  {
    pattern: /(^|\s)ICCV(?:W?(?:19|20)\d{2}|(?:19|20)\d{2}W?)?(\s|$)/i,
    venue: "International Conference on Computer Vision",
  },
  {
    pattern: /(^|\s)ECCV(?:W?(?:19|20)\d{2}|(?:19|20)\d{2}W?)?(\s|$)/i,
    venue: "European Conference on Computer Vision",
  },
  {
    pattern: /(^|\s)WACV(?:W?(?:19|20)\d{2}|(?:19|20)\d{2}W?)?(\s|$)/i,
    venue: "IEEE/CVF Winter Conference on Applications of Computer Vision",
  },
];
scholar.pmlrVolumeVenues = {
  v32: "International Conference on Machine Learning",
  v37: "International Conference on Machine Learning",
  v48: "International Conference on Machine Learning",
  v70: "International Conference on Machine Learning",
  v80: "International Conference on Machine Learning",
  v97: "International Conference on Machine Learning",
  v119: "International Conference on Machine Learning",
  v139: "International Conference on Machine Learning",
  v162: "International Conference on Machine Learning",
  v202: "International Conference on Machine Learning",
  v235: "International Conference on Machine Learning",
  v267: "International Conference on Machine Learning",
};
scholar.knownTitleVenueHints = {
  "see and think embodied agent in virtual environment":
    "European Conference on Computer Vision",
};

scholar.run = function () {
  let url = window.location.pathname;
  if (url == "/scholar") {
    scholar.appendRank();
    scholar.observeSearchResults();
  } else if (url == "/citations") {
    scholar.appendRanks(scholar.getCitationEntries());
    scholar.observeCitations();
    scholar.startProfileExpansion();
  }
};

scholar.observeSearchResults = function (
  doc = typeof document === "undefined" ? null : document,
) {
  if (
    scholar.searchResultsObserverStarted ||
    typeof MutationObserver === "undefined"
  ) {
    return;
  }

  const target = doc?.querySelector?.("#gs_res_ccl_mid");
  if (!target) {
    return;
  }

  scholar.searchResultsObserverStarted = true;
  let timer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => scholar.appendRank(), 80);
  });
  observer.observe(target, {
    childList: true,
    subtree: true,
    characterData: true,
  });
};

scholar.normalizeUrlForVenueHint = function (url) {
  return decodeURIComponent(String(url || ""))
    .replace(/[^A-Za-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

scholar.isWorkshopVenue = function (venue, url) {
  const normalizedText = `${scholar.normalizeUrlForVenueHint(
    venue,
  )} ${scholar.normalizeUrlForVenueHint(url)}`;
  return (
    /\bworkshops?\b/i.test(normalizedText) ||
    /\b[A-Z][A-Z0-9]{2,12}W(?:\d{2,4})?\b/.test(normalizedText) ||
    /\b[A-Z][A-Z0-9]{1,12}(?:\d{2,4}W|W\d{2,4})\b/.test(normalizedText)
  );
};

scholar.getRegularVenueForRank = function (venue) {
  return String(venue || "")
    .replace(/\b([A-Z][A-Z0-9]{2,12})W(?:\d{2,4})?\b/g, "$1")
    .replace(/\b([A-Z][A-Z0-9]{1,12})(\d{2,4})W\b/g, "$1 $2")
    .replace(/\bworkshops?\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
};

scholar.getWorkshopBadge = function (
  doc = typeof document === "undefined" ? null : document,
) {
  if (!doc?.createElement) {
    return null;
  }

  const badge = doc.createElement("span");
  badge.className = "rank-source rank-source-workshop";
  badge.textContent = "Workshop (not main)";
  badge.dataset = badge.dataset || {};
  badge.dataset.rankSource = "venueKind";
  badge.dataset.rankValue = "Workshop (not main)";
  if (badge.setAttribute) {
    badge.setAttribute("data-rank-source", "venueKind");
    badge.setAttribute("data-rank-value", "Workshop (not main)");
    badge.setAttribute(
      "title",
      "Workshop paper, not the main conference track",
    );
  }
  return badge;
};

scholar.appendWorkshopBadge = function (node, entry) {
  const badge = scholar.getWorkshopBadge();
  if (!badge) {
    return;
  }
  scholar.appendRankBadge(node, badge, entry);
};

scholar.inferVenueFromUrl = function (url) {
  const normalizedUrl = scholar.normalizeUrlForVenueHint(url);
  if (/(^|\s)openaccess\s+thecvf\s+com(\s|$)/i.test(normalizedUrl)) {
    const match = scholar.cvfVenueHints.find((hint) =>
      hint.pattern.test(normalizedUrl),
    );
    return match ? match.venue : "";
  }

  if (/(^|\s)proceedings\s+mlr\s+press(\s|$)/i.test(normalizedUrl)) {
    const volume = (normalizedUrl.match(/(^|\s)(v\d+)(\s|$)/i) || [])[2];
    return scholar.pmlrVolumeVenues[volume?.toLowerCase()] || "";
  }

  if (/(^|\s)proceedings\s+neurips\s+cc(\s|$)/i.test(normalizedUrl)) {
    return "Conference on Neural Information Processing Systems";
  }

  return "";
};

scholar.isTruncatedVenue = function (venue) {
  return /…|\.\.\./.test(String(venue || ""));
};

scholar.isGenericSearchResultVenue = function (venue) {
  return /^lecture notes in computer science$/i.test(
    String(venue || "").trim(),
  );
};

scholar.hasWorkshopSignal = function (...texts) {
  const text = texts.map((value) => String(value || "")).join(" ");
  return (
    /\bworkshops?\b/i.test(text) ||
    /\b[A-Z][A-Z0-9]{2,12}W(?:\d{2,4})?\b/.test(text) ||
    /\b[A-Z][A-Z0-9]{1,12}(?:\d{2,4}W|W\d{2,4})\b/.test(text)
  );
};

scholar.cleanExtractedVenue = function (venue) {
  const yearMatch = String(venue || "").match(/,\s*(19|20)\d{2}\b/);
  return (yearMatch ? venue.substring(0, yearMatch.index) : venue).trim();
};

scholar.extractEmbeddedProceedingsVenue = function (metadata) {
  const match = String(metadata || "").match(/Proceedings\s+of\b/i);
  return match ? scholar.cleanExtractedVenue(metadata.slice(match.index)) : "";
};

scholar.extractVenue = function (metadata, url) {
  const parts = (metadata || "").split(/\s[-–—]\s/);
  if (parts.length < 2) {
    return scholar.extractEmbeddedProceedingsVenue(metadata);
  }

  let venue = scholar.cleanExtractedVenue(parts[1]);

  const inferredVenue = scholar.inferVenueFromUrl(url);
  if (inferredVenue && scholar.isTruncatedVenue(venue)) {
    return inferredVenue;
  }

  return venue.trim();
};

scholar.getBaseUrl = function () {
  if (typeof window !== "undefined" && window.location) {
    return window.location.href;
  }

  return "https://scholar.google.com/scholar";
};

scholar.getCurrentStart = function (url) {
  return (
    Number(new URL(url, scholar.getBaseUrl()).searchParams.get("start")) || 0
  );
};

scholar.getDeepPageStarts = function (currentStart, pageSize, targetCount) {
  const starts = [];

  for (let loaded = pageSize; loaded < targetCount; loaded += pageSize) {
    starts.push(currentStart + loaded);
  }

  return starts;
};

scholar.withStartParam = function (url, start) {
  return scholar.withPageParams(url, start, null);
};

scholar.withPageParams = function (url, start, num) {
  const nextUrl = new URL(url, scholar.getBaseUrl());
  nextUrl.searchParams.set("start", String(start));
  if (num) {
    nextUrl.searchParams.set("num", String(Math.min(Number(num), 20)));
  }
  return nextUrl.toString();
};

scholar.getSearchKey = function (url) {
  const searchUrl = new URL(url, scholar.getBaseUrl());
  searchUrl.searchParams.delete("start");
  searchUrl.searchParams.delete("num");
  return `${searchUrl.origin}${searchUrl.pathname}?${searchUrl.searchParams.toString()}`;
};

scholar.wait = function (ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
};

scholar.collectResultEntries = function (doc) {
  return Array.from(doc.querySelectorAll("#gs_res_ccl_mid > div")).filter(
    (entry) => entry.querySelector("h3 a"),
  );
};

scholar.getCitationCount = function (entry) {
  const text = entry?.textContent || "";
  const match = text.match(/(?:被引用次数：|被引用次数:|Cited by\s+)([\d,]+)/i);
  return match ? Number(match[1].replace(/,/g, "")) || 0 : 0;
};

scholar.annualCitations = function (
  entry,
  currentYear = new Date().getFullYear(),
) {
  const year = Number(
    scholar.extractYear(entry.querySelector(".gs_a")?.textContent),
  );
  return year && year <= currentYear
    ? scholar.getCitationCount(entry) / (currentYear - year + 1)
    : -1;
};

scholar.sortCurrentPageByCitations = function (direction = "desc") {
  const container = document.querySelector("#gs_res_ccl_mid");
  if (!container) {
    return false;
  }

  const entries = scholar.collectResultEntries(document);
  const queryKey = scholar.getSearchKey(scholar.getBaseUrl());
  if (
    !scholar.defaultResultOrder ||
    scholar.defaultResultOrder.key !== queryKey
  ) {
    scholar.defaultResultOrder = { key: queryKey, entries: entries.slice() };
  }

  const known = new Set(scholar.defaultResultOrder.entries);
  scholar.defaultResultOrder.entries.push(
    ...entries.filter((entry) => !known.has(entry)),
  );
  if (direction === "default") {
    scholar.applyResultOrder(
      container,
      scholar.defaultResultOrder.entries.filter((entry) =>
        entries.includes(entry),
      ),
    );
    return true;
  }

  const multiplier = direction === "asc" ? 1 : -1;
  const sortedEntries = entries
    .map((entry, index) => ({
      entry,
      index,
      citations:
        direction === "annual"
          ? scholar.annualCitations(entry)
          : scholar.getCitationCount(entry),
    }))
    .sort(
      (left, right) =>
        multiplier * (left.citations - right.citations) ||
        left.index - right.index,
    )
    .map(({ entry }) => entry);

  scholar.applyResultOrder(container, sortedEntries);
  return true;
};

scholar.applyResultOrder = function (container, sortedEntries) {
  sortedEntries.forEach((entry) => container.appendChild(entry));

  if (typeof filter !== "undefined" && Array.isArray(filter.managedEntries)) {
    const sortedSet = new Set(sortedEntries);
    filter.managedEntries = sortedEntries.concat(
      filter.managedEntries.filter((entry) => !sortedSet.has(entry)),
    );
  }
};

scholar.getResultKey = function (entry) {
  const titleLink = entry.querySelector("h3 a");
  if (!titleLink) {
    return "";
  }

  const href = (titleLink.href || "").trim();
  if (href) {
    return href;
  }

  return titleLink.textContent.replace(/\s+/g, " ").trim().toLowerCase();
};

scholar.decodeHtmlAttribute = function (value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&ndash;/g, "–")
    .replace(/&hellip;/g, "…")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, function (_match, code) {
      return String.fromCodePoint(parseInt(code, 16));
    })
    .replace(/&#(\d+);/g, function (_match, code) {
      return String.fromCodePoint(parseInt(code, 10));
    });
};

scholar.cleanHtmlText = function (value) {
  return scholar
    .decodeHtmlAttribute(String(value || "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
};

scholar.getCitationDetailFields = function (html) {
  const source = String(html || "");
  const fields = [];

  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(source, "text/html");
    Array.from(doc.querySelectorAll(".gsc_oci_field")).forEach((fieldNode) => {
      const valueNode = fieldNode.nextElementSibling;
      if (!valueNode?.classList?.contains("gsc_oci_value")) {
        return;
      }
      fields.push({
        field: scholar.cleanHtmlText(fieldNode.textContent || ""),
        value: scholar.cleanHtmlText(valueNode.textContent || ""),
      });
    });
    if (fields.length > 0) {
      return fields;
    }
  }

  const pairPattern =
    /<div\b[^>]*class=(["'])[^"']*\bgsc_oci_field\b[^"']*\1[^>]*>([\s\S]*?)<\/div>\s*<div\b[^>]*class=(["'])[^"']*\bgsc_oci_value\b[^"']*\3[^>]*>([\s\S]*?)<\/div>/gi;
  let match = pairPattern.exec(source);
  while (match) {
    fields.push({
      field: scholar.cleanHtmlText(match[2]),
      value: scholar.cleanHtmlText(match[4]),
    });
    match = pairPattern.exec(source);
  }
  return fields;
};

scholar.isCitationDetailVenueField = function (field) {
  const normalized = scholar.cleanProfileText(field).toLowerCase();
  return /^(source|journal|conference|book|book title|publication|published in|proceedings|venue|来源|期刊|会议|书籍|图书|书名|出版物|发表在|论文集)$/.test(
    normalized,
  );
};

scholar.extractCitationDetailVenue = function (html) {
  const fields = scholar.getCitationDetailFields(html);
  const venueField = fields.find(function (item) {
    return item.value && scholar.isCitationDetailVenueField(item.field);
  });
  return venueField ? venueField.value : "";
};

scholar.getCitationDetailUrl = function (entry) {
  const titleLink =
    entry?.querySelector?.("a.gsc_a_at") ||
    entry?.querySelector?.("td.gsc_a_t > a");
  const href = titleLink?.getAttribute?.("href") || titleLink?.href || "";
  if (!href) {
    return "";
  }

  const detailUrl = new URL(href, scholar.getBaseUrl());
  if (
    detailUrl.pathname !== "/citations" ||
    detailUrl.searchParams.get("view_op") !== "view_citation"
  ) {
    return "";
  }
  return detailUrl.toString();
};

scholar.shouldFetchCitationDetailVenue = function (venue) {
  return scholar.isTruncatedVenue(venue);
};

scholar.fetchCitationDetailVenue = function (entry) {
  const detailUrl = scholar.getCitationDetailUrl(entry);
  if (!detailUrl) {
    return Promise.resolve("");
  }

  if (scholar.citationDetailVenueCache.has(detailUrl)) {
    return scholar.citationDetailVenueCache.get(detailUrl);
  }

  const request = scholar
    .fetchText(detailUrl)
    .then(function (html) {
      return scholar.extractCitationDetailVenue(html);
    })
    .catch(function () {
      return "";
    });

  scholar.citationDetailVenueCache.set(detailUrl, request);
  return request;
};

scholar.getCitationUrl = function (entry) {
  const citationLink = entry.querySelector('a[href*="output=cite"]');
  if (citationLink?.href && !citationLink.href.startsWith("javascript:")) {
    return new URL(citationLink.href, scholar.getBaseUrl()).toString();
  }

  const cid =
    entry.dataset?.cid || entry.querySelector("[data-cid]")?.dataset?.cid || "";
  if (!cid) {
    return "";
  }

  const citationUrl = new URL("/scholar", scholar.getBaseUrl());
  citationUrl.searchParams.set("q", `info:${cid}:scholar.google.com/`);
  citationUrl.searchParams.set("output", "cite");
  citationUrl.searchParams.set("scirp", "0");
  return citationUrl.toString();
};

scholar.extractBibtexHref = function (html, baseUrl) {
  const source = String(html || "");
  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(source, "text/html");
    const bibtexLink =
      Array.from(doc.querySelectorAll("a")).find((link) =>
        /bibtex/i.test(link.textContent || ""),
      ) || doc.querySelector('a[href*="scholar.bib"]');
    if (bibtexLink?.getAttribute("href")) {
      return new URL(bibtexLink.getAttribute("href"), baseUrl).toString();
    }
  }

  const textLinkMatch = source.match(
    /<a\b[^>]*href=(["'])(.*?)\1[^>]*>\s*BibTeX\s*<\/a>/i,
  );
  const hrefMatch =
    textLinkMatch || source.match(/href=(["'])([^"']*scholar\.bib[^"']*)\1/i);
  if (!hrefMatch) {
    return "";
  }

  return new URL(scholar.decodeHtmlAttribute(hrefMatch[2]), baseUrl).toString();
};

scholar.getDirectBibtexUrl = function (entry) {
  const links = Array.from(entry.querySelectorAll?.("a") || []);
  const bibtexLink = links.find((link) => {
    const href = link.getAttribute?.("href") || link.href || "";
    const text = link.textContent || "";
    return /scholar\.bib|output=citation/i.test(href) || /bibtex/i.test(text);
  });

  if (!bibtexLink) {
    return "";
  }

  const href = bibtexLink.getAttribute?.("href") || bibtexLink.href || "";
  return href ? new URL(href, scholar.getBaseUrl()).toString() : "";
};

scholar.extractDoiFromText = function (text) {
  const match = String(text || "").match(/\b10\.\d{4,9}\/[^\s"'<>]+/i);
  if (!match) {
    return "";
  }

  return match[0].replace(/[),.;\]]+$/g, "");
};

scholar.extractArxivIdFromText = function (text) {
  const source = String(text || "");
  const match = source.match(
    /(?:arxiv:\s*|arxiv\.org\/(?:abs|pdf)\/)([0-9]{4}\.[0-9]{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/[0-9]{7}(?:v\d+)?)/i,
  );
  return match ? match[1].replace(/\.pdf$/i, "") : "";
};

scholar.buildCrossrefBibtexUrl = function (doi) {
  return `https://api.crossref.org/works/${encodeURIComponent(
    doi,
  )}/transform/application/x-bibtex`;
};

scholar.getArxivPreprintBadge = function (entry, venue, url, metadata = "") {
  if (entry.querySelector?.(".ccf-rank.ccf-p")) return null;
  // A sidebar PDF can point to arXiv even for a published paper.
  const explicit = /^(?:arxiv\b|corr\b)/i.test(venue?.trim());
  const primary =
    /^https?:\/\/(?:[a-z0-9-]+\.)?arxiv\.org\/(?:abs|pdf|html)\//i.test(url) ||
    / - arxiv\.org\s*$/i.test(metadata);
  if (!explicit && (venue?.trim() || !primary)) return null;
  return ccf.getRankSpan("/journals/corr/corr", "url");
};

scholar.addPublicationLookup = function (entry) {
  const host = entry.querySelector(".onlyccfa-result-actions");
  if (!host || host.querySelector(".onlyccfa-publication")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "onlyccfa-publication";
  button.textContent = scholar.t("findPublication");
  host.append(button);
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = scholar.t("checkingPublication");
    try {
      const { title, authors, year } = scholar.getResultData(entry);
      const surname = authors[0]?.split(/\s+/).at(-1);
      let info = null;
      if (surname && title !== "Untitled") {
        const json = await scholar.fetchText(dblpSearchUrl(title, surname));
        info = selectDblpPublication(
          JSON.parse(json).result?.hits,
          title,
          surname,
          year,
          true,
        );
      }
      if (!info) {
        button.textContent = scholar.t("noPublication");
        return;
      }
      const link = document.createElement("a");
      link.className = button.className;
      link.href = info.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent =
        scholar.t("publishedAt") +
        " " +
        (info.venue || "DBLP") +
        " " +
        info.year +
        " ↗";
      // A possible publication must not change the original record's filters.
      const venue = info.venue && ccf.resolveVenueText?.(String(info.venue));
      const rank = venue && ccf.getRankInfo(venue.refine, venue.type).ranks[0];
      if (["A", "B", "C"].includes(rank)) link.textContent += " · CCF " + rank;
      button.replaceWith(link);
    } catch {
      button.textContent = scholar.t("retryPublication");
    } finally {
      button.disabled = false;
    }
  });
};

scholar.buildArxivApiUrl = function (arxivId) {
  const url = new URL("https://export.arxiv.org/api/query");
  url.searchParams.set("id_list", arxivId);
  return url.toString();
};

scholar.normalizeTitleForMatch = function (title) {
  return String(title || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\u4E00-\u9FFF]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

scholar.isCrossrefTitleMatch = function (expected, candidate) {
  const expectedTitle = scholar.normalizeTitleForMatch(expected);
  const candidateTitle = scholar.normalizeTitleForMatch(candidate);
  if (!expectedTitle || !candidateTitle) {
    return false;
  }
  if (expectedTitle === candidateTitle) {
    return true;
  }

  const expectedTokens = new Set(expectedTitle.split(" ").filter(Boolean));
  const candidateTokens = new Set(candidateTitle.split(" ").filter(Boolean));
  const overlap = Array.from(expectedTokens).filter((token) =>
    candidateTokens.has(token),
  ).length;
  const denominator = Math.max(expectedTokens.size, candidateTokens.size, 1);
  return overlap / denominator >= 0.86;
};

scholar.isAcceptableYearMatch = function (expectedYear, candidateYear) {
  if (!expectedYear || !candidateYear) {
    return true;
  }

  return Math.abs(Number(expectedYear) - Number(candidateYear)) <= 1;
};

scholar.getCrossrefItemYear = function (item) {
  return String(item?.issued?.["date-parts"]?.[0]?.[0] || "");
};

scholar.isShortContainerAcronym = function (text) {
  return /^[A-Z][A-Z0-9&-]{1,10}$/.test(String(text || "").trim());
};

scholar.normalizeCrossrefContainerTitle = function (title) {
  const text = String(title || "").trim();
  if (/computer vision\s*[-–]\s*eccv\s+\d{4}\s+workshops?/i.test(text)) {
    return "European Conference on Computer Vision Workshops";
  }
  if (/computer vision\s*[-–]\s*eccv\s+\d{4}\b/i.test(text)) {
    return "European Conference on Computer Vision";
  }
  return text;
};

scholar.getCrossrefContainerTitle = function (item) {
  const containerTitle = (item?.["container-title"] || [])
    .map((title) => scholar.normalizeCrossrefContainerTitle(title))
    .find((title) => title && !scholar.isGenericSearchResultVenue(title));
  if (!containerTitle) {
    return "";
  }

  const shortTitle = (item?.["short-container-title"] || [])
    .find((title) => scholar.isShortContainerAcronym(title))
    ?.trim();
  if (!shortTitle) {
    return containerTitle;
  }

  const normalizedContainer = scholar.normalizeTitleForMatch(containerTitle);
  const normalizedShort = scholar.normalizeTitleForMatch(shortTitle);
  if (
    !normalizedShort ||
    ` ${normalizedContainer} `.includes(` ${normalizedShort} `)
  ) {
    return containerTitle;
  }

  return `${containerTitle} (${shortTitle})`;
};

scholar.shouldFetchSearchResultVenue = function (data) {
  if (
    !data?.title ||
    !data.year ||
    (!scholar.isTruncatedVenue(data.venue) &&
      !scholar.isGenericSearchResultVenue(data.venue))
  ) {
    return false;
  }

  return !/\barxiv\b/i.test(String(data.venue || ""));
};

scholar.fetchCrossrefVenueByTitle = async function (title, year) {
  if (!title) {
    return "";
  }

  const url = new URL("https://api.crossref.org/works");
  url.searchParams.set("rows", "5");
  url.searchParams.set("query.title", title);
  url.searchParams.set(
    "select",
    "title,issued,container-title,short-container-title",
  );

  const text = await scholar.fetchText(url.toString());
  const data = JSON.parse(text);
  const items = data.message?.items || [];
  const match = items.find((item) => {
    const candidateTitle = (item.title || [])[0] || "";
    const issuedYear = scholar.getCrossrefItemYear(item);
    return (
      scholar.isAcceptableYearMatch(year, issuedYear) &&
      scholar.isCrossrefTitleMatch(title, candidateTitle) &&
      scholar.getCrossrefContainerTitle(item)
    );
  });

  return match ? scholar.getCrossrefContainerTitle(match) : "";
};

scholar.withTimeout = function (promise, timeout, fallback = "") {
  return Promise.race([
    promise,
    new Promise((resolve) => {
      setTimeout(() => resolve(fallback), timeout);
    }),
  ]);
};

scholar.getSearchResultVenueCacheKey = function (title, year) {
  return `searchVenueV2|${scholar.normalizeTitleForMatch(title)}|${year || ""}`;
};

scholar.getCachedSearchResultVenue = function (title, year) {
  const key = scholar.getSearchResultVenueCacheKey(title, year);
  if (scholar.searchResultVenueCache.has(key)) {
    return scholar.searchResultVenueCache.get(key);
  }

  if (typeof apiCache !== "undefined" && apiCache.getItem) {
    const cached = apiCache.getItem(key);
    if (cached !== null && cached !== undefined) {
      scholar.searchResultVenueCache.set(key, cached || "");
      return cached || "";
    }
  }

  return null;
};

scholar.setCachedSearchResultVenue = function (title, year, venue) {
  const key = scholar.getSearchResultVenueCacheKey(title, year);
  const value = venue || "";
  scholar.searchResultVenueCache.set(key, value);
  if (typeof apiCache !== "undefined" && apiCache.setItem) {
    apiCache.setItem(key, value);
  }
};

scholar.runNextSearchResultVenueLookup = function () {
  if (
    scholar.searchResultVenueActiveCount >= scholar.searchResultVenueConcurrency
  ) {
    return;
  }

  const next = scholar.searchResultVenueQueue.shift();
  if (!next) {
    return;
  }

  scholar.searchResultVenueActiveCount += 1;
  Promise.resolve()
    .then(next.lookup)
    .then(next.resolve, next.reject)
    .finally(function () {
      scholar.searchResultVenueActiveCount -= 1;
      scholar.runNextSearchResultVenueLookup();
    });
};

scholar.enqueueSearchResultVenueLookup = function (lookup) {
  return new Promise((resolve, reject) => {
    scholar.searchResultVenueQueue.push({ lookup, resolve, reject });
    scholar.runNextSearchResultVenueLookup();
  });
};

scholar.fetchSearchResultVenue = async function (data) {
  if (!scholar.shouldFetchSearchResultVenue(data)) {
    return "";
  }

  const key = scholar.getSearchResultVenueCacheKey(data.title, data.year);
  const cachedVenue = scholar.getCachedSearchResultVenue(data.title, data.year);
  if (cachedVenue !== null) {
    return cachedVenue;
  }
  if (scholar.searchResultVenueInflight.has(key)) {
    return scholar.searchResultVenueInflight.get(key);
  }

  const urlVenue =
    data.url && !scholar.hasWorkshopSignal(data.url, data.venue, data.title)
      ? scholar.inferVenueFromUrl(data.url)
      : "";
  if (urlVenue) {
    scholar.setCachedSearchResultVenue(data.title, data.year, urlVenue);
    return urlVenue;
  }

  const hintedVenue =
    scholar.knownTitleVenueHints[scholar.normalizeTitleForMatch(data.title)];
  if (hintedVenue) {
    scholar.setCachedSearchResultVenue(data.title, data.year, hintedVenue);
    return hintedVenue;
  }

  const lookup = scholar
    .enqueueSearchResultVenueLookup(() =>
      scholar.withTimeout(
        scholar.fetchCrossrefVenueByTitle(data.title, data.year),
        scholar.searchResultVenueTimeout,
        "",
      ),
    )
    .then((venue) => {
      scholar.setCachedSearchResultVenue(data.title, data.year, venue || "");
      scholar.searchResultVenueInflight.delete(key);
      return venue || "";
    })
    .catch((error) => {
      scholar.searchResultVenueInflight.delete(key);
      throw error;
    });

  scholar.searchResultVenueInflight.set(key, lookup);
  return lookup;
};

scholar.mapWithConcurrency = async function (items, limit, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(Number(limit) || 1, items.length));

  async function worker() {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await mapper(items[currentIndex], currentIndex);
    }
  }

  await Promise.all(
    Array.from({ length: workerCount }, function () {
      return worker();
    }),
  );

  return results;
};

scholar.findBibtexValueEnd = function (source, start) {
  if (source[start] === "{") {
    let depth = 0;
    for (let index = start; index < source.length; index += 1) {
      if (source[index] === "{") {
        depth += 1;
      } else if (source[index] === "}") {
        depth -= 1;
        if (depth === 0) {
          return index + 1;
        }
      }
    }
    return source.length;
  }

  if (source[start] === '"') {
    for (let index = start + 1; index < source.length; index += 1) {
      if (source[index] === '"' && source[index - 1] !== "\\") {
        return index + 1;
      }
    }
    return source.length;
  }

  let index = start;
  while (index < source.length && source[index] !== ",") {
    index += 1;
  }
  return index;
};

scholar.parseBibtexFields = function (body) {
  const fields = [];
  let index = 0;

  while (index < body.length) {
    while (index < body.length && /[\s,]/.test(body[index])) {
      index += 1;
    }

    const nameMatch = body.slice(index).match(/^([A-Za-z][A-Za-z0-9_-]*)\s*=/);
    if (!nameMatch) {
      break;
    }

    const name = nameMatch[1];
    index += nameMatch[0].length;
    while (index < body.length && /\s/.test(body[index])) {
      index += 1;
    }

    const valueStart = index;
    const valueEnd = scholar.findBibtexValueEnd(body, valueStart);
    fields.push({
      name,
      value: body.slice(valueStart, valueEnd).trim(),
    });
    index = valueEnd;
  }

  return fields;
};

scholar.normalizeBibtexValue = function (value) {
  const trimmed = String(value || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!trimmed) {
    return "{}";
  }

  if (trimmed.startsWith("{") || trimmed.startsWith('"')) {
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      return `{${trimmed.slice(1, -1)}}`;
    }
    return trimmed;
  }

  return `{${trimmed}}`;
};

scholar.formatBibtexEntry = function (entry) {
  const source = String(entry || "").trim();
  const header = source.match(/^@\s*([A-Za-z]+)\s*[{(]\s*([^,\s]+)\s*,/);
  if (!header) {
    return source;
  }

  const type = header[1];
  const key = header[2];
  const bodyStart = header[0].length;
  const bodyEnd = Math.max(source.lastIndexOf("}"), source.lastIndexOf(")"));
  const body = bodyEnd > bodyStart ? source.slice(bodyStart, bodyEnd) : "";
  const fields = scholar.parseBibtexFields(body);
  if (fields.length === 0) {
    return source;
  }

  const lines = fields.map(function (field, index) {
    const suffix = index === fields.length - 1 ? "" : ",";
    return `  ${field.name} = ${scholar.normalizeBibtexValue(field.value)}${suffix}`;
  });

  return [`@${type}{${key},`, ...lines, "}"].join("\n");
};

scholar.splitBibtexEntries = function (bibtex) {
  const source = String(bibtex || "").trim();
  const entries = [];
  let index = 0;

  while (index < source.length) {
    const start = source.indexOf("@", index);
    if (start === -1) {
      break;
    }

    const openIndex = source.slice(start).search(/[({]/);
    if (openIndex === -1) {
      entries.push(source.slice(start).trim());
      break;
    }

    const absoluteOpen = start + openIndex;
    const openChar = source[absoluteOpen];
    const closeChar = openChar === "{" ? "}" : ")";
    let depth = 0;
    let end = source.length;
    for (let cursor = absoluteOpen; cursor < source.length; cursor += 1) {
      if (source[cursor] === openChar) {
        depth += 1;
      } else if (source[cursor] === closeChar) {
        depth -= 1;
        if (depth === 0) {
          end = cursor + 1;
          break;
        }
      }
    }

    entries.push(source.slice(start, end).trim());
    index = end;
  }

  return entries;
};

scholar.formatBibtex = function (bibtex) {
  return scholar
    .splitBibtexEntries(bibtex)
    .map(scholar.formatBibtexEntry)
    .filter(Boolean)
    .join("\n\n");
};

scholar.escapeBibtexValue = function (value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[{}]/g, "");
};

scholar.getArxivText = function (entry, selector) {
  const node = entry.querySelector(selector);
  return (node?.textContent || "").replace(/\s+/g, " ").trim();
};

scholar.getArxivLink = function (entry, rel) {
  const links = Array.from(entry.querySelectorAll?.("link") || []);
  const link = links.find((item) => item.getAttribute("rel") === rel);
  return link?.getAttribute("href") || "";
};

scholar.buildArxivCitationKey = function (authors, year, arxivId) {
  const firstAuthor = (authors[0] || "arxiv")
    .split(/\s+/)
    .pop()
    .replace(/[^A-Za-z0-9]/g, "");
  return `${firstAuthor || "arxiv"}_${year || "arxiv"}_${arxivId.replace(
    /[^A-Za-z0-9]/g,
    "",
  )}`;
};

scholar.buildArxivBibtexFromXml = function (xmlText, fallbackArxivId) {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  const entry = doc.querySelector("entry");
  if (!entry) {
    return "";
  }

  const idUrl = scholar.getArxivText(entry, "id");
  const arxivId =
    fallbackArxivId || scholar.extractArxivIdFromText(idUrl) || "";
  const title = scholar.getArxivText(entry, "title");
  const published = scholar.getArxivText(entry, "published");
  const year = (published.match(/\b(19|20)\d{2}\b/) || [])[0] || "";
  const authors = Array.from(entry.querySelectorAll("author > name"))
    .map((node) => scholar.escapeBibtexValue(node.textContent))
    .filter(Boolean);
  const primaryCategoryNode =
    entry.getElementsByTagName("arxiv:primary_category")[0] ||
    entry.getElementsByTagName("primary_category")[0];
  const primaryCategory = primaryCategoryNode?.getAttribute("term") || "";
  const pdfUrl = scholar.getArxivLink(entry, "related");
  const citationKey = scholar.buildArxivCitationKey(authors, year, arxivId);
  const lines = [
    `@misc{${citationKey},`,
    `  title={${scholar.escapeBibtexValue(title)}},`,
    `  author={${authors.join(" and ")}},`,
    year ? `  year={${year}},` : "",
    arxivId ? `  eprint={${arxivId.replace(/v\d+$/i, "")}},` : "",
    "  archivePrefix={arXiv},",
    primaryCategory ? `  primaryClass={${primaryCategory}},` : "",
    `  url={${scholar.escapeBibtexValue(idUrl || pdfUrl)}}`,
    "}",
  ].filter(Boolean);

  return lines.join("\n");
};

scholar.fetchText = async function (url) {
  const requestUrl = new URL(url, scholar.getBaseUrl());
  const sameOrigin =
    typeof window !== "undefined" && window.location
      ? requestUrl.origin === window.location.origin
      : requestUrl.hostname.includes("scholar.google.");
  try {
    const response = await fetch(url, {
      credentials: sameOrigin ? "include" : "omit",
    });
    if (!response.ok) {
      throw new Error(`${url} returned ${response.status}`);
    }
    return (await response.text()).trim();
  } catch (error) {
    if (
      typeof chrome === "undefined" ||
      !chrome.runtime?.sendMessage ||
      !chrome.runtime?.id
    ) {
      throw error;
    }
  }

  const response = await new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { type: "onlyccfaFetchText", url },
      (message) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(message);
      },
    );
  });

  if (!response?.ok) {
    throw new Error(response?.error || `${url} returned ${response?.status}`);
  }

  return String(response.text || "").trim();
};

scholar.waitFor = function (predicate, timeout = 5000, interval = 100) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      const value = predicate();
      if (value) {
        clearInterval(timer);
        resolve(value);
        return;
      }

      if (Date.now() - started >= timeout) {
        clearInterval(timer);
        reject(
          new Error("Timed out waiting for Google Scholar citation dialog"),
        );
      }
    }, interval);
  });
};

scholar.getBibtexUrlFromCitationDialog = async function (entry) {
  const citeButton = entry.querySelector(".gs_or_cit");
  if (!citeButton) {
    return "";
  }

  citeButton.click();
  const bibtexLink = await scholar.waitFor(() => {
    const dialog = document.querySelector("#gs_cit");
    return Array.from(dialog?.querySelectorAll("a") || []).find((link) =>
      /bibtex/i.test(link.textContent || ""),
    );
  });
  const href = bibtexLink?.getAttribute("href") || bibtexLink?.href || "";
  document.querySelector("#gs_cit-x")?.click();
  return href ? new URL(href, scholar.getBaseUrl()).toString() : "";
};

scholar.isGoogleCitationInCooldown = function () {
  return Date.now() < scholar.googleCitationCooldownUntil;
};

scholar.rememberGoogleCitationLimit = function () {
  scholar.googleCitationCooldownUntil = Date.now() + 5 * 60 * 1000;
};

scholar.isGoogleCitationLimitError = function (error) {
  return /\b(403|429|rate|captcha|unusual traffic|restricted)\b/i.test(
    error?.message || "",
  );
};

scholar.fetchGoogleScholarBibtex = async function (entry, options = {}) {
  if (
    options.allowGoogleCitationFetch === false ||
    scholar.isGoogleCitationInCooldown()
  ) {
    return "";
  }

  const directUrl = scholar.getDirectBibtexUrl(entry);
  if (directUrl) {
    try {
      return await scholar.fetchText(directUrl);
    } catch (error) {
      if (scholar.isGoogleCitationLimitError(error)) {
        scholar.rememberGoogleCitationLimit();
      }
      throw error;
    }
  }

  const citationUrl = scholar.getCitationUrl(entry);
  if (!citationUrl) {
    try {
      const dialogBibtexUrl =
        await scholar.getBibtexUrlFromCitationDialog(entry);
      return dialogBibtexUrl ? scholar.fetchText(dialogBibtexUrl) : "";
    } catch (error) {
      return "";
    }
  }

  try {
    const citationHtml = await scholar.fetchText(citationUrl);
    const bibtexUrl = scholar.extractBibtexHref(citationHtml, citationUrl);
    if (!bibtexUrl) {
      try {
        const dialogBibtexUrl =
          await scholar.getBibtexUrlFromCitationDialog(entry);
        return dialogBibtexUrl ? scholar.fetchText(dialogBibtexUrl) : "";
      } catch (error) {
        return "";
      }
    }

    return await scholar.fetchText(bibtexUrl);
  } catch (error) {
    if (scholar.isGoogleCitationLimitError(error)) {
      scholar.rememberGoogleCitationLimit();
    }
    throw error;
  }
};

scholar.fetchCrossrefBibtexByDoi = async function (doi) {
  if (!doi) {
    return "";
  }

  return scholar.fetchText(scholar.buildCrossrefBibtexUrl(doi));
};

scholar.fetchArxivBibtexById = async function (arxivId) {
  if (!arxivId) {
    return "";
  }

  const xml = await scholar.fetchText(scholar.buildArxivApiUrl(arxivId));
  return scholar.buildArxivBibtexFromXml(xml, arxivId);
};

scholar.fetchCrossrefBibtexByTitle = async function (title, year) {
  if (!title) {
    return "";
  }

  const url = new URL("https://api.crossref.org/works");
  url.searchParams.set("rows", "5");
  url.searchParams.set("query.title", title);
  url.searchParams.set("select", "DOI,title,issued,score");
  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Crossref title search returned ${response.status}`);
  }

  const data = await response.json();
  const items = data.message?.items || [];
  const match = items.find((item) => {
    const candidateTitle = (item.title || [])[0] || "";
    const issuedYear = String(item.issued?.["date-parts"]?.[0]?.[0] || "");
    return (
      scholar.isAcceptableYearMatch(year, issuedYear) &&
      scholar.isCrossrefTitleMatch(title, candidateTitle)
    );
  });

  return match?.DOI ? scholar.fetchCrossrefBibtexByDoi(match.DOI) : "";
};

scholar.getMetadataBibtexForEntry = async function (entry) {
  const resultData = scholar.getResultData(entry);
  const doi = scholar.extractDoiFromText(
    `${resultData.title} ${resultData.url} ${resultData.metadata || ""} ${
      resultData.snippet || ""
    }`,
  );
  const arxivId = scholar.extractArxivIdFromText(
    `${resultData.title} ${resultData.url} ${resultData.pdfUrl || ""} ${
      resultData.metadata || ""
    } ${resultData.snippet || ""}`,
  );

  try {
    const doiBibtex = await scholar.fetchCrossrefBibtexByDoi(doi);
    if (doiBibtex) {
      return doiBibtex;
    }
  } catch (error) {
    // Fall through to strict title lookup.
  }

  try {
    const titleBibtex = await scholar.fetchCrossrefBibtexByTitle(
      resultData.title,
      resultData.year,
    );
    if (titleBibtex) {
      return titleBibtex;
    }
  } catch (error) {
    // Fall through to arXiv lookup.
  }

  try {
    const arxivBibtex = await scholar.fetchArxivBibtexById(arxivId);
    if (arxivBibtex) {
      return arxivBibtex;
    }
  } catch (error) {
    // Keep export conservative rather than fabricating citation fields.
  }

  return "";
};

scholar.getReliableBibtexForEntry = async function (entry, options = {}) {
  const metadataBibtex = await scholar.getMetadataBibtexForEntry(entry);
  if (metadataBibtex) {
    return metadataBibtex;
  }

  try {
    return await scholar.fetchGoogleScholarBibtex(entry, options);
  } catch (error) {
    return "";
  }
};

// Keep the URL key for the BibTeX cache. Only deep search folds mirrors.
scholar.deepKeys = function (entry) {
  const key = scholar.getResultKey(entry);
  if (!key) return [];
  const keys = [key];
  const title = entry
    .querySelector("h3 a")
    ?.textContent?.normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.$/, "");
  const metadata = entry.querySelector(".gs_a")?.textContent;
  const author = scholar.extractAuthors(metadata)[0]?.toLowerCase();
  if (title?.length >= 20 && author && !/…|\.{3}/.test(author))
    keys.push("paper:" + JSON.stringify([title, author]));
  const arxiv = scholar.extractArxivIdFromText(key);
  const doi = scholar.extractDoiFromText(key.split(/[?#]/)[0]);
  if (doi) keys.push("doi:" + doi.toLowerCase());
  if (arxiv) keys.push("arxiv:" + arxiv.replace(/v\d+$/i, ""));
  return keys;
};

scholar.getExistingResultKeys = function () {
  const entries =
    typeof filter !== "undefined" && filter.getFilterEntries
      ? filter.getFilterEntries()
      : scholar.collectResultEntries(document);
  return new Set(entries.flatMap((entry) => scholar.deepKeys(entry)));
};

scholar.t = function (key, params) {
  const language =
    typeof filter !== "undefined" && filter.settings?.language
      ? filter.settings.language
      : "zh";
  if (typeof onlyccfaI18n !== "undefined") {
    return onlyccfaI18n.t(language, key, params);
  }
  return key;
};

scholar.setDeepSearchState = function (status, isLoading) {
  const statusNode = document.querySelector(".ccf-filter-deep-status");
  if (statusNode) {
    statusNode.textContent = status || "";
  }

  const button = document.querySelector('[data-action="deep-search"]');
  if (button) {
    button.disabled = Boolean(isLoading);
  }
};

scholar.importDeepEntry = function (entry) {
  const imported = document.importNode(entry, true);
  imported.classList.add("onlyccfa-deep-result");
  imported.dataset.onlyccfaDeepResult = "true";
  return imported;
};

scholar.createDeepState = function () {
  return {
    queryKey: scholar.getSearchKey(window.location.href),
    nextStart:
      scholar.getCurrentStart(window.location.href) +
      scholar.collectResultEntries(document).length,
    seen: scholar.getExistingResultKeys(),
    scanned: scholar.collectResultEntries(document).length,
    appended: 0,
  };
};

scholar.getDeepState = function () {
  const queryKey = scholar.getSearchKey(window.location.href);
  if (!scholar.deepState || scholar.deepState.queryKey !== queryKey) {
    scholar.deepState = scholar.createDeepState();
  }
  return scholar.deepState;
};

scholar.clearDeepResults = function () {
  const entries =
    typeof filter !== "undefined" && filter.getFilterEntries
      ? filter.getFilterEntries()
      : Array.from(document.querySelectorAll(".onlyccfa-deep-result"));

  entries
    .filter((entry) => entry.dataset?.onlyccfaDeepResult === "true")
    .forEach((entry) => {
      entry.remove();
    });

  if (typeof filter !== "undefined" && Array.isArray(filter.managedEntries)) {
    filter.managedEntries = filter.managedEntries.filter(
      (entry) => entry.dataset?.onlyccfaDeepResult !== "true",
    );
  }

  document.querySelectorAll(".onlyccfa-deep-result").forEach((entry) => {
    entry.remove();
  });
  scholar.deepState = null;
  scholar.setDeepSearchState(scholar.t("deepCleared"), false);
  if (typeof filter !== "undefined") {
    filter.applyFilter();
  }
};

scholar.loadDeepResults = async function (targetCount) {
  if (scholar.deepLoading) {
    return;
  }

  const container = document.querySelector("#gs_res_ccl_mid");
  if (!container) {
    scholar.setDeepSearchState(scholar.t("noScholarResults"), false);
    return;
  }

  scholar.deepLoading = true;
  const state = scholar.getDeepState();
  const batchTarget = Number(targetCount) || scholar.deepTargetCount;
  const targetScanned = state.scanned + batchTarget;
  const batchStartScanned = state.scanned;
  const batchStartAppended = state.appended;

  scholar.setDeepSearchState(scholar.t("loading"), true);

  try {
    for (let index = 0; state.scanned < targetScanned; index += 1) {
      if (index > 0 || state.scanned > batchStartScanned) {
        await scholar.wait(scholar.deepRequestDelay);
      }

      const url = scholar.withPageParams(
        window.location.href,
        state.nextStart,
        scholar.deepPageSize,
      );
      const response = await fetch(url, { credentials: "include" });
      if (!response.ok) {
        throw new Error(`Google Scholar returned ${response.status}`);
      }

      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const entries = scholar.collectResultEntries(doc);
      if (entries.length === 0) {
        break;
      }

      for (const entry of entries) {
        if (state.scanned >= targetScanned) {
          break;
        }

        state.scanned += 1;
        const keys = scholar.deepKeys(entry);
        if (!keys.length || keys.some((key) => state.seen.has(key))) {
          continue;
        }

        keys.forEach((key) => state.seen.add(key));
        container.appendChild(scholar.importDeepEntry(entry));
        state.appended += 1;
      }

      state.nextStart += entries.length || scholar.deepPageSize;
      scholar.setDeepSearchState(
        scholar.t("deepProgress", {
          appended: state.appended - batchStartAppended,
          scanned: state.scanned - batchStartScanned,
          target: batchTarget,
        }),
        true,
      );

      scholar.appendRank();
      if (typeof filter !== "undefined") {
        filter.applyFilter();
      }

      if (entries.length < Math.min(scholar.deepPageSize, 20)) {
        break;
      }
    }

    scholar.appendRank();
    if (typeof filter !== "undefined") {
      filter.applyFilter();
    }
    const sort = document.querySelector('[data-setting="citationSort"]')?.value;
    if (sort && sort !== "default") scholar.sortCurrentPageByCitations(sort);
    scholar.setDeepSearchState(
      scholar.t("deepDone", {
        scanned: state.scanned - batchStartScanned,
        appended: state.appended - batchStartAppended,
      }),
      false,
    );
  } catch (error) {
    scholar.setDeepSearchState(
      scholar.t("deepStopped", { message: error.message || "request failed" }),
      false,
    );
  } finally {
    scholar.deepLoading = false;
  }
};

scholar.extractAuthors = function (metadata) {
  const authorText = (metadata || "").split(/\s[-–—]\s/)[0] || "";
  return authorText
    .split(",")
    .map((author) => author.trim())
    .filter(Boolean);
};

scholar.cleanProfileText = function (text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .trim();
};

scholar.extractCitationVenue = function (metadata) {
  return scholar
    .cleanProfileText(metadata)
    .replace(/,?\s*\b(19|20)\d{2}\b\s*$/g, "")
    .replace(/,\s*\d[\d\s,–-]*(?:,\s*)?$/g, "")
    .replace(/\s+\d+(?:\s*\([^)]*\)|\s*\[[^\]]*\])?\s*$/g, "")
    .replace(/\s*,\s*$/g, "")
    .trim();
};

scholar.extractYear = function (metadata) {
  // arXiv:2001.12345 is an identifier, not the publication year.
  const years = (metadata || "")
    .replace(/\b\d{4}\.\d{4,5}(?:v\d+)?\b/gi, "")
    .match(/\b(?:19|20)\d{2}\b/g);
  return years?.at(-1) || "";
};

scholar.getResultTags = function (entry) {
  return Array.from(entry.querySelectorAll?.(".ccf-rank, .rank-source") || [])
    .map((node) => node.textContent.trim())
    .filter(Boolean);
};

scholar.hasResultRankBadges = function (entry) {
  return scholar.getResultTags(entry).length > 0;
};

scholar.getPdfUrl = function (entry) {
  const pdfLink =
    entry.querySelector(".gs_or_ggsm a") ||
    Array.from(entry.querySelectorAll?.("a") || []).find((link) =>
      /\.pdf(\?|#|$)/i.test(link.href || link.getAttribute?.("href") || ""),
    );
  const href = pdfLink?.href || pdfLink?.getAttribute?.("href") || "";
  return href ? new URL(href, scholar.getBaseUrl()).toString() : "";
};

scholar.getResultData = function (entry) {
  const titleLink =
    entry.querySelector("h3 a") || entry.querySelector("a.gsc_a_at");
  const citationMeta = Array.from(entry.querySelectorAll?.(".gs_gray") || []);
  const citationAuthorText = citationMeta[0]?.textContent || "";
  const citationVenueText = citationMeta[1]?.textContent || "";
  const metadata =
    entry.querySelector(".gs_a")?.textContent ||
    (citationVenueText
      ? `${scholar.cleanProfileText(citationAuthorText)} - ${scholar.cleanProfileText(
          citationVenueText,
        )}`
      : scholar.cleanProfileText(citationAuthorText));
  const snippet = entry.querySelector(".gs_rs")?.textContent || "";
  const citationYear =
    entry.querySelector("td.gsc_a_y span")?.textContent ||
    entry.querySelector("td.gsc_a_y")?.textContent ||
    "";
  const venue = citationVenueText
    ? scholar.extractCitationVenue(citationVenueText)
    : scholar.extractVenue(metadata, titleLink?.href || "");
  return {
    title: titleLink?.textContent?.replace(/\s+/g, " ").trim() || "Untitled",
    url: titleLink?.href || "",
    pdfUrl: scholar.getPdfUrl(entry),
    authors: scholar.extractAuthors(citationAuthorText || metadata),
    year: scholar.extractYear(citationYear || metadata),
    venue,
    metadata,
    snippet,
    tags: scholar.getResultTags(entry),
  };
};

scholar.getSelectedEntries = function () {
  return Array.from(
    document.querySelectorAll(".onlyccfa-select-result:checked"),
  )
    .map((input) => input.closest("#gs_res_ccl_mid > div, tr.gsc_a_tr"))
    .filter(Boolean);
};

scholar.getCitationEntries = function (
  doc = typeof document === "undefined" ? null : document,
) {
  return Array.from(doc?.querySelectorAll?.("#gsc_a_b tr.gsc_a_tr") || []);
};

scholar.getVisibleEntries = function () {
  const citationEntries = scholar.getCitationEntries();
  if (citationEntries.length > 0) {
    return citationEntries.filter((entry) => entry.style.display !== "none");
  }

  return scholar.collectResultEntries(document).filter((entry) => {
    return entry.style.display !== "none";
  });
};

scholar.getManagedEntries = function () {
  if (
    typeof filter !== "undefined" &&
    ["scholar", "scholarCitations"].includes(filter.siteConfig?.site) &&
    typeof filter.getFilterEntries === "function"
  ) {
    return filter.getFilterEntries();
  }

  return scholar.collectResultEntries(document);
};

scholar.getPoolEntries = function () {
  return scholar.getManagedEntries().filter((entry) => {
    return entry.dataset.onlyccfaDeepResult === "true";
  });
};

scholar.getEntriesForExport = function (scope) {
  if (scope === "selected") {
    return scholar.getSelectedEntries();
  }
  if (scope === "pool") {
    return scholar.getPoolEntries();
  }
  return scholar.getVisibleEntries();
};

scholar.getBibtexCacheKey = function (entry, options = {}) {
  const mode =
    options.allowGoogleCitationFetch === false ? "metadata" : "with-google";
  return `${mode}:${scholar.getResultKey(entry) || scholar.getResultData(entry).title}`;
};

scholar.getCachedReliableBibtexForEntry = async function (entry, options = {}) {
  const key = scholar.getBibtexCacheKey(entry, options);
  if (key && scholar.bibtexCache.has(key)) {
    return scholar.bibtexCache.get(key);
  }

  const request = scholar
    .getReliableBibtexForEntry(entry, options)
    .then(scholar.formatBibtex);
  if (key) {
    scholar.bibtexCache.set(key, request);
  }

  try {
    const formattedBibtex = await request;
    if (key) {
      scholar.bibtexCache.set(key, formattedBibtex);
    }
    return formattedBibtex;
  } catch (error) {
    if (key) {
      scholar.bibtexCache.delete(key);
    }
    throw error;
  }
};

scholar.buildBibtexForEntries = function (entries) {
  return scholar
    .buildBibtexResultForEntries(entries)
    .then((result) => result.bibtex);
};

scholar.buildBibtexResultForEntries = async function (entries) {
  const results = await scholar.mapWithConcurrency(
    entries,
    scholar.bibtexConcurrency,
    async function (entry) {
      try {
        const bibtex = await scholar.getCachedReliableBibtexForEntry(entry, {
          allowGoogleCitationFetch: false,
        });
        return {
          bibtex,
          failed: bibtex ? 0 : 1,
        };
      } catch (error) {
        return {
          bibtex: "",
          failed: 1,
        };
      }
    },
  );

  return {
    bibtex: results
      .map((result) => result.bibtex)
      .filter(Boolean)
      .join("\n\n"),
    exported: results.filter((result) => result.bibtex).length,
    failed: results.reduce((count, result) => count + result.failed, 0),
  };
};

scholar.downloadText = function (filename, content) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

scholar.copyText = function (content) {
  const copyWithTextarea = () => {
    const textarea = document.createElement("textarea");
    textarea.value = content;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  };

  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(content).catch(() => {
      copyWithTextarea();
    });
  }

  copyWithTextarea();
  return Promise.resolve();
};

scholar.setExportStatus = function (message) {
  const node = document.querySelector(".ccf-filter-export-status");
  if (node) {
    node.textContent = message || "";
  }
};

scholar.exportBibtex = async function (scope) {
  const entries = scholar.getEntriesForExport(scope);
  if (entries.length === 0) {
    scholar.setExportStatus(scholar.t("noResults"));
    return "";
  }

  scholar.setExportStatus(scholar.t("bibtexFetching"));
  const result = await scholar.buildBibtexResultForEntries(entries);
  const bibtex = result.bibtex;
  if (!bibtex) {
    scholar.setExportStatus(scholar.t("bibtexUnavailable"));
    return "";
  }

  scholar.downloadText(`onlyccfa-${scope}.bib`, bibtex);
  scholar.setExportStatus(
    scholar.t("bibtexDone", {
      count: result.exported,
      failed: result.failed,
    }),
  );
  return bibtex;
};

scholar.getRankBadgeHost = function (
  entry,
  doc = typeof document === "undefined" ? null : document,
) {
  if (!entry) {
    return null;
  }

  const existing = entry.querySelector(".onlyccfa-rank-badges");
  if (existing) {
    return existing;
  }

  if (!doc?.createElement) {
    return null;
  }

  const title = entry.querySelector("h3") || entry.querySelector("a.gsc_a_at");
  if (!title) {
    return null;
  }

  const host = doc.createElement("div");
  host.className = "onlyccfa-rank-badges";
  title.insertAdjacentElement("afterend", host);
  return host;
};

scholar.getEntryFromRankAnchor = function (anchor) {
  const node = anchor?.jquery ? anchor[0] : anchor;
  return node?.closest?.("div.gs_ri, tr.gsc_a_tr") || null;
};

scholar.getBadgeNode = function (badge) {
  return badge?.jquery ? badge[0] : badge;
};

scholar.getNodeClassName = function (node) {
  const className = node?.className || "";
  return typeof className === "string" ? className : className.baseVal || "";
};

scholar.getBadgeRankSource = function (badge) {
  const node = scholar.getBadgeNode(badge);
  return (
    node?.dataset?.rankSource || node?.getAttribute?.("data-rank-source") || ""
  );
};

scholar.getBadgeRankValue = function (badge) {
  const node = scholar.getBadgeNode(badge);
  return (
    node?.dataset?.rankValue ||
    node?.getAttribute?.("data-rank-value") ||
    String(node?.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
  );
};

scholar.isCcfRankBadge = function (badge) {
  const node = scholar.getBadgeNode(badge);
  return (
    scholar.getBadgeRankSource(node) === "ccf" ||
    scholar.getNodeClassName(node).split(/\s+/).includes("ccf-rank")
  );
};

scholar.getCcfRankPriority = function (badge) {
  const value = scholar.getBadgeRankValue(badge);
  const text = String(value || scholar.getBadgeNode(badge)?.textContent || "");
  const rank = (text.match(/\bCCF\s+([ABC])\b/i) || [])[1]?.toUpperCase();
  return { A: 300, B: 200, C: 100 }[rank] || (value === "Preprint" ? 1 : 0);
};

scholar.removeBadgeNode = function (node) {
  if (!node) {
    return;
  }

  if (typeof node.remove === "function") {
    node.remove();
    return;
  }

  if (Array.isArray(node.parentNode?.children)) {
    const index = node.parentNode.children.indexOf(node);
    if (index >= 0) {
      node.parentNode.children.splice(index, 1);
    }
  }
};

scholar.insertBadgeBefore = function (host, badge, referenceNode) {
  const node = scholar.getBadgeNode(badge);
  if (!host || !node || !referenceNode) {
    return false;
  }

  if (typeof host.insertBefore === "function" && node.nodeType) {
    host.insertBefore(node, referenceNode);
    return true;
  }

  if (Array.isArray(host.children)) {
    const index = host.children.indexOf(referenceNode);
    if (index >= 0) {
      host.children.splice(index, 0, node);
      node.parentNode = host;
      return true;
    }
  }

  return false;
};

scholar.reconcileCcfRankBadge = function (host, badge) {
  if (!host?.querySelectorAll || !scholar.isCcfRankBadge(badge)) {
    return false;
  }

  const incomingPriority = scholar.getCcfRankPriority(badge);
  const allBadges = Array.from(host.querySelectorAll(".ccf-rank"));
  if (scholar.getBadgeRankValue(badge) === "Preprint") {
    return allBadges.some(
      (existing) => scholar.getBadgeRankValue(existing) === "Preprint",
    );
  }
  const existingBadges = allBadges.filter(
    (existing) => scholar.getBadgeRankValue(existing) !== "Preprint",
  );
  const strongestExisting = existingBadges.reduce(
    (best, node) => Math.max(best, scholar.getCcfRankPriority(node)),
    0,
  );

  if (strongestExisting >= incomingPriority) {
    return strongestExisting > 0;
  }

  const firstExisting = existingBadges[0];
  if (scholar.insertBadgeBefore(host, badge, firstExisting)) {
    existingBadges.forEach(scholar.removeBadgeNode);
    return true;
  }

  existingBadges.forEach(scholar.removeBadgeNode);
  return false;
};

scholar.isRankSourceBadge = function (badge) {
  const node = scholar.getBadgeNode(badge);
  return scholar.getNodeClassName(node).split(/\s+/).includes("rank-source");
};

scholar.getBadgeDedupKey = function (badge) {
  const node = scholar.getBadgeNode(badge);
  const rankValue = scholar.getBadgeRankValue(badge);
  if (scholar.isCcfRankBadge(node)) {
    return rankValue ? `ccf|${rankValue}` : "";
  }

  if (scholar.isRankSourceBadge(node)) {
    const rankSource = scholar.getBadgeRankSource(node);
    const text = String(node?.textContent || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!rankSource && !rankValue && !text) {
      return "";
    }
    return `rank-source|${rankSource}|${rankValue}|${text}`;
  }

  return "";
};

scholar.hasDuplicateRankBadge = function (host, badge) {
  if (!host?.querySelectorAll) {
    return false;
  }

  const dedupKey = scholar.getBadgeDedupKey(badge);
  if (!dedupKey) {
    return false;
  }

  return Array.from(host.querySelectorAll(".ccf-rank, .rank-source")).some(
    (existing) => scholar.getBadgeDedupKey(existing) === dedupKey,
  );
};

scholar.appendRankBadge = function (anchor, badge, entry) {
  const host = scholar.getRankBadgeHost(
    entry || scholar.getEntryFromRankAnchor(anchor),
  );
  if (host) {
    if (scholar.reconcileCcfRankBadge(host, badge)) {
      return;
    }
    if (scholar.hasDuplicateRankBadge(host, badge)) {
      return;
    }
    $(host).append(badge);
    return;
  }

  $(anchor).after(badge);
};

scholar.appendResultActions = function (entry) {
  if (entry.querySelector(".onlyccfa-result-actions")) {
    return;
  }

  const title = entry.querySelector("h3") || entry.querySelector("a.gsc_a_at");
  if (!title) {
    return;
  }

  const actions = document.createElement("div");
  actions.className = "onlyccfa-result-actions";
  actions.innerHTML = `
    <label>
      <input class="onlyccfa-select-result" type="checkbox">
      <span>${scholar.t("selectResult")}</span>
    </label>
    <button type="button" data-action="copy-entry-bibtex">${scholar.t(
      "copyBibtex",
    )}</button>
  `;
  title.insertAdjacentElement("afterend", actions);
};

scholar.setVenueName = function (entry, venueName) {
  if (!entry || !venueName || entry.querySelector(".onlyccfa-venue-name")) {
    return;
  }

  const anchor =
    entry.querySelector(".onlyccfa-result-actions") ||
    entry.querySelector(".onlyccfa-rank-badges") ||
    entry.querySelector("h3") ||
    entry.querySelector("a.gsc_a_at");
  if (!anchor?.insertAdjacentElement) {
    return;
  }

  const venue = document.createElement("div");
  venue.className = "onlyccfa-venue-name";
  venue.textContent = `${scholar.t("matchedVenue")}: ${venueName}`;
  anchor.insertAdjacentElement("afterend", venue);
};

scholar.appendBadgeToHost = function (host, badge) {
  if (!host || !badge) {
    return;
  }

  if (badge.jquery && badge[0] && host.appendChild) {
    host.appendChild(badge[0]);
    return;
  }

  if (badge.nodeType && host.appendChild) {
    host.appendChild(badge);
    return;
  }

  $(host).append(badge);
};

scholar.appendAuthorBadges = function (entry) {
  if (
    !entry ||
    entry.dataset?.onlyccfaAuthorRanked === "true" ||
    typeof authorSources === "undefined"
  ) {
    return false;
  }

  const resultData = scholar.getResultData(entry);
  const tags = authorSources.resolveAuthors(resultData.authors, resultData);
  entry.dataset.onlyccfaAuthorRanked = "true";
  if (tags.length === 0) {
    return false;
  }

  const host = scholar.getRankBadgeHost(entry);
  tags.forEach((tag) => {
    scholar.appendBadgeToHost(host, authorSources.getTagSpan(tag));
  });
  return true;
};

scholar.appendVenueRank = function (node, venue, entry, context = {}) {
  if (!venue) {
    return false;
  }

  let matched = false;
  const isWorkshop = scholar.isWorkshopVenue(
    venue,
    `${context.url || node?.href || node?.[0]?.href || ""} ${
      context.workshopText || ""
    }`,
  );
  const rankVenue = scholar.getRegularVenueForRank(venue);
  let resolvedRankVenue = rankVenue;

  if (isWorkshop) {
    scholar.appendWorkshopBadge(node, entry);
  }

  if (ccf.resolveVenueText) {
    let venueMatch = ccf.resolveVenueText(rankVenue);
    if (venueMatch) {
      for (let getRankSpan of scholar.rankSpanList) {
        scholar.appendRankBadge(
          node,
          getRankSpan(venueMatch.refine, venueMatch.type),
          entry,
        );
      }
      const displayName =
        typeof ccf.getVenueDisplayName === "function"
          ? ccf.getVenueDisplayName(venueMatch.refine, venueMatch.type, venue)
          : venueMatch.refine || venue;
      resolvedRankVenue = displayName;
      scholar.setVenueName(entry, displayName);
      matched = true;
    }
  }

  if (typeof rankSources != "undefined" && rankSources.resolveVenueText) {
    const tags = rankSources.resolveVenueText(resolvedRankVenue);
    if (tags.length > 0) {
      tags.forEach((tag) => {
        scholar.appendRankBadge(node, rankSources.getTagSpan(tag), entry);
      });
      scholar.setVenueName(
        entry,
        tags.find((tag) => tag.matchedTitle)?.matchedTitle || venue,
      );
      matched = true;
    }
  }

  return matched;
};

scholar.appendResolvedSearchResultVenueRank = async function (
  node,
  entry,
  data,
  fallback,
) {
  try {
    const resolvedVenue = await scholar.fetchSearchResultVenue(data);
    if (!resolvedVenue) {
      if (typeof fallback === "function") {
        fallback();
      }
      return false;
    }
    scholar.setVenueName(entry, resolvedVenue);
    const matched = scholar.appendVenueRank(node, resolvedVenue, entry, {
      url: data.url,
    });
    if (matched && typeof filter !== "undefined" && filter.applyFilter) {
      filter.applyFilter();
    }
    return matched;
  } catch (error) {
    if (typeof fallback === "function") {
      fallback();
    }
    return false;
  }
};

scholar.scheduleSearchResultVenueRank = function (node, entry, data, fallback) {
  if (
    !scholar.shouldFetchSearchResultVenue(data) ||
    entry.dataset?.onlyccfaSearchVenueLookupStarted === "true"
  ) {
    return false;
  }

  entry.dataset.onlyccfaSearchVenueLookupStarted = "true";
  scholar.appendResolvedSearchResultVenueRank(node, entry, data, fallback);
  return true;
};

scholar.appendRank = function () {
  let elements = $("#gs_res_ccl_mid > div > div.gs_ri");
  elements.each(function (index) {
    scholar.appendResultActions(this);
    scholar.appendAuthorBadges(this);

    const hasExistingRankBadges =
      $(this).hasClass("ccf-ranked") && scholar.hasResultRankBadges(this);

    let node = $(this).find("h3 > a");
    if (node.length) {
      if (this.querySelector?.(".onlyccfa-publication")) return;
      let title = node.text();
      let metadata = $(this).find("div.gs_a").text();
      let venue = scholar.extractVenue(metadata, node[0]?.href || "");
      const preprintBadge = scholar.getArxivPreprintBadge(
        this.closest?.("#gs_res_ccl_mid > div") || this,
        venue,
        node[0]?.href,
        metadata,
      );
      if (preprintBadge) {
        scholar.appendRankBadge(node, preprintBadge, this);
        scholar.addPublicationLookup(this);
        $(this).addClass("ccf-ranked");
        return;
      }
      $(this).addClass("ccf-ranked");
      if (
        scholar.appendVenueRank(node, venue, this, {
          url: node[0]?.href || "",
        })
      ) {
        return;
      }
      if (hasExistingRankBadges || this.dataset.onlyccfaLookupQueued) {
        return;
      }

      const author = scholar.extractAuthors(metadata)[0]?.split(/\s+/).at(-1);
      const year = scholar.extractYear(metadata);
      this.dataset.onlyccfaLookupQueued = "true";
      const fetchFallbackRank = function () {
        fetchRank(node, title, author, year, scholar);
      };
      if (
        scholar.scheduleSearchResultVenueRank(
          node,
          this,
          {
            title,
            year,
            venue,
            url: node[0]?.href || "",
          },
          function () {
            setTimeout(fetchFallbackRank, 100 * index);
          },
        )
      ) {
        return;
      }
      setTimeout(fetchFallbackRank, 100 * index);
    }
  });
};

if (typeof document !== "undefined") {
  document.addEventListener("click", function (event) {
    if (event.target?.dataset?.action !== "copy-entry-bibtex") {
      return;
    }

    const entry = event.target.closest("#gs_res_ccl_mid > div, tr.gsc_a_tr");
    if (!entry) {
      return;
    }

    scholar.setExportStatus(scholar.t("bibtexFetching"));
    scholar
      .getCachedReliableBibtexForEntry(entry, {
        allowGoogleCitationFetch: true,
      })
      .then((bibtex) => {
        if (!bibtex) {
          scholar.setExportStatus(scholar.t("bibtexUnavailable"));
          return;
        }
        scholar.copyText(bibtex).then(() => {
          scholar.setExportStatus(scholar.t("copied"));
        });
      })
      .catch(() => {
        scholar.setExportStatus(scholar.t("bibtexUnavailable"));
      });
  });
}

// Prefer Scholar's own pagination. Only request the next public profile page
// when the original list has no pagination control.
scholar.profilePageUrl = function (offset) {
  const url = new URL(window.location.href);
  url.searchParams.set("cstart", String(offset));
  url.searchParams.set("pagesize", "100");
  url.hash = "";
  return url;
};

scholar.profilePaperId = function (row) {
  const href = row.querySelector("a.gsc_a_at")?.getAttribute("href");
  return (
    href &&
    new URL(href, window.location.href).searchParams.get("citation_for_view")
  );
};

scholar.fetchProfilePage = async function (rows, signal) {
  const base =
    Number(new URL(window.location.href).searchParams.get("cstart")) || 0;
  const url = scholar.profilePageUrl(base + rows.length);
  const response = await fetch(url, {
    signal,
    credentials: "same-origin",
    redirect: "error",
  });
  if (!response.ok) throw new Error("Profile request failed");
  const doc = new DOMParser().parseFromString(
    await response.text(),
    "text/html",
  );
  const incoming = scholar.getCitationEntries(doc);
  const table = document.getElementById("gsc_a_b");
  if (!incoming.length && !doc.getElementById("gsc_a_b"))
    throw new Error("Missing Scholar results");
  if (
    !incoming.length ||
    !table ||
    signal.aborted ||
    document.getElementById("gsc_bpf_more")
  )
    return false;
  const seen = new Set(
    scholar.getCitationEntries().map(scholar.profilePaperId),
  );
  const fragment = document.createDocumentFragment();
  for (const row of incoming) {
    const id = scholar.profilePaperId(row);
    if (!id?.startsWith(url.searchParams.get("user") + ":") || seen.has(id))
      continue;
    seen.add(id);
    // Only copy text, presentation classes and same-origin Scholar links.
    const copy = document.createElement("tr");
    copy.className = "gsc_a_tr";
    for (const cell of row.querySelectorAll("td")) {
      const td = document.createElement("td");
      td.className = cell.className;
      for (const child of cell.children) {
        const item = document.createElement(
          child.tagName === "A"
            ? "a"
            : child.tagName === "DIV"
              ? "div"
              : "span",
        );
        item.className = child.className;
        item.textContent = child.textContent;
        if (child.tagName === "A" && child.hasAttribute("href")) {
          const link = new URL(child.getAttribute("href"), url);
          if (
            link.origin === url.origin &&
            ["/citations", "/scholar"].includes(link.pathname)
          )
            item.href = link.href;
        }
        td.append(item);
      }
      copy.append(td);
    }
    fragment.append(copy);
  }
  if (!fragment.childElementCount) return false;
  table.append(fragment);
  const next = doc.getElementById("gsc_bpf_more");
  return next ? !next.disabled : incoming.length === 100;
};

scholar.startProfileExpansion = function () {
  const url = new URL(window.location.href);
  if (
    !url.searchParams.get("user") ||
    !["", "list_works"].includes(url.searchParams.get("view_op") || "")
  )
    return;
  const rows = scholar.getCitationEntries();
  const native = document.getElementById("gsc_bpf_more");
  if (!rows.length || native?.disabled || (!native && rows.length < 20)) return;
  const state = { status: "running", timer: null, controller: null };
  scholar.profileExpansion = state;
  const change = (status) => {
    clearTimeout(state.timer);
    state.controller?.abort();
    state.status = status;
    if (typeof filter !== "undefined") filter.applyFilter();
  };
  const schedule = () => {
    state.timer = setTimeout(step, 1800);
  };
  state.toggle = () => {
    if (state.status === "running") change("paused");
    else {
      change("running");
      schedule();
    }
  };
  async function step() {
    if (state.status !== "running") return;
    if (document.hidden) {
      schedule();
      return;
    }
    const button = document.getElementById("gsc_bpf_more");
    const current = scholar.getCitationEntries();
    if (!current.length || button?.disabled || (native && !button))
      return change("done");
    if (document.querySelector("#gs_captcha_f, #captcha-form, .g-recaptcha"))
      return change("stalled");
    const controller = new AbortController();
    state.controller = controller;
    const timeout = setTimeout(() => {
      if (!controller.signal.aborted) change("stalled");
    }, 15000);
    try {
      let more;
      if (button) {
        button.click();
        while (
          !controller.signal.aborted &&
          scholar.getCitationEntries().length <= current.length
        ) {
          await scholar.wait(400);
        }
        const next = document.getElementById("gsc_bpf_more");
        more = Boolean(next && !next.disabled);
      } else {
        more = await scholar.fetchProfilePage(current, controller.signal);
      }
      if (controller.signal.aborted) return;
      if (more) schedule();
      else change("done");
    } catch {
      if (!controller.signal.aborted) change("stalled");
    } finally {
      clearTimeout(timeout);
      if (state.controller === controller) state.controller = null;
    }
  }
  schedule();
};

scholar.observeCitations = function () {
  const tableBody = document.getElementById("gsc_a_b");
  if (!tableBody) {
    return;
  }

  const observer = new MutationObserver((mutations) => {
    const addedRows = mutations.flatMap(({ addedNodes }) =>
      Array.from(addedNodes).filter((node) => node.matches?.("tr.gsc_a_tr")),
    );
    if (addedRows.length > 0) {
      scholar.appendRanks(addedRows);
    }
  });
  observer.observe(tableBody, { childList: true });
};

scholar.rankedCitationRows = new WeakSet();

scholar.appendRanks = async function (entries) {
  for (const [index, entry] of entries.entries()) {
    if (index % 4 === 0) {
      await scholar.wait(0);
    }
    if (entry.isConnected && !scholar.rankedCitationRows.has(entry)) {
      scholar.appendCitationRank(entry, index);
    }
  }
};

scholar.appendCitationRank = function (entry, index) {
  const node = $(entry).find("td.gsc_a_t > a.gsc_a_at, td.gsc_a_t > a").first();
  if (!node.length) {
    return;
  }
  scholar.rankedCitationRows.add(entry);
  scholar.appendResultActions(entry);
  scholar.appendAuthorBadges(entry);

  const data = scholar.getResultData(entry);
  const preprintBadge = scholar.getArxivPreprintBadge(
    entry,
    data.venue,
    data.url,
  );
  if (preprintBadge) {
    scholar.appendRankBadge(node, preprintBadge, entry);
    scholar.addPublicationLookup(entry);
    $(entry).addClass("ccf-ranked");
    return;
  }
  const fetchFallbackRank = function () {
    const author = (data.authors[0] || "").split(/\s+/).pop() || "";
    setTimeout(function () {
      fetchRank(node, data.title, author, data.year, scholar);
    }, 100 * index);
  };

  $(entry).addClass("ccf-ranked");
  if (
    scholar.appendVenueRank(node, data.venue, entry, {
      url: data.url,
    })
  ) {
    return;
  }
  if (
    scholar.shouldFetchCitationDetailVenue(data.venue) &&
    scholar.getCitationDetailUrl(entry)
  ) {
    scholar.fetchCitationDetailVenue(entry).then(function (detailVenue) {
      if (!entry.isConnected) {
        return;
      }
      const preprintBadge = scholar.getArxivPreprintBadge(
        entry,
        detailVenue,
        data.url,
      );
      if (preprintBadge) {
        scholar.appendRankBadge(node, preprintBadge, entry);
        scholar.addPublicationLookup(entry);
        $(entry).addClass("ccf-ranked");
        return;
      }
      if (
        detailVenue &&
        scholar.appendVenueRank(node, detailVenue, entry, {
          url: data.url,
          workshopText: data.venue,
        })
      ) {
        return;
      }
      fetchFallbackRank();
    });
    return;
  }

  fetchFallbackRank();
};
