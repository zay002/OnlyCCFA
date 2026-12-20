/**
 * MIT License
 *
 * Copyright (c) 2019-2026 WenyanLiu (https://github.com/WenyanLiu/CCFrank4dblp), FlyingFog (https://github.com/FlyingFog), mra42 (https://github.com/mra42), dozed (https://github.com/dozed), MarkLee131 (https://github.com/MarkLee131)
 */

// PACM PL conference mapping - centralized configuration
const PACM_PL_CONFERENCE_MAP = {
  oopsla: "/conf/oopsla/oopsla",
  oopsla1: "/conf/oopsla/oopsla",
  oopsla2: "/conf/oopsla/oopsla",
  popl: "/conf/popl/popl",
  pldi: "/conf/pldi/pldi",
  icfp: "/conf/icfp/icfp",
};

/**
 * Process PACM PL journal entries to determine the actual conference URL.
 * PACM PL conferences (OOPSLA, POPL, PLDI, ICFP) are published in PACMPL journal
 * but should be recognized as conferences for CCF ranking purposes.
 * @param {Object} resp - DBLP API response hits object
 * @returns {string} DBLP URL for the conference or default PACMPL journal URL
 */
function processPacmPlJournal(resp) {
  let number_raw = resp.hit[0]?.info?.number;
  let number = number_raw ? number_raw.toString().toLowerCase() : "";

  // Handle missing number - traverse resp.hit array to find an element with number info
  if (number === "") {
    for (let i = 0; i < resp["@sent"]; i++) {
      let hit_number = resp.hit[i]?.info?.number;
      if (hit_number) {
        number = hit_number.toString().toLowerCase();
        break;
      }
    }
  }

  // Map to conference URL using centralized config, fallback to PACMPL journal
  return PACM_PL_CONFERENCE_MAP[number] || "/journals/pacmpl/pacmpl";
}

function appendRankSpan(node, rankSpan, site) {
  if (site && typeof site.appendRankBadge == "function") {
    site.appendRankBadge(node, rankSpan);
    return;
  }

  $(node).after(rankSpan);
}

function appendRankSourceSpans(node, venueText, site) {
  if (
    !venueText ||
    typeof rankSources == "undefined" ||
    !rankSources.resolveVenueText
  ) {
    return;
  }

  const tags = rankSources.resolveVenueText(venueText);
  tags.forEach(function (tag) {
    appendRankSpan(node, rankSources.getTagSpan(tag), site);
  });
}

function getDblpVenueText(refine, type) {
  if (typeof ccf == "undefined") {
    return refine || "";
  }

  if (type == "url") {
    return ccf.rankFullName?.[refine] || "";
  }

  if (type == "abbr" || type == "meeting") {
    return ccf.abbrFull?.[refine] || refine || "";
  }

  return refine || "";
}

function appendRankSourceSpansForDblpRef(node, refine, type, site) {
  appendRankSourceSpans(node, getDblpVenueText(refine, type), site);
}

function getDblpVenueDisplayName(refine, type) {
  const fallback = getDblpVenueText(refine, type);
  const match =
    typeof ccf != "undefined" && typeof ccf.resolveVenueText == "function"
      ? ccf.resolveVenueText(fallback || refine)
      : null;
  if (match && typeof ccf.getVenueDisplayName == "function") {
    return ccf.getVenueDisplayName(match.refine, match.type, fallback);
  }
  if (
    typeof ccf != "undefined" &&
    typeof ccf.getVenueDisplayName == "function"
  ) {
    return ccf.getVenueDisplayName(refine, type, fallback);
  }
  return fallback;
}

function setDblpVenueName(node, refine, type, site) {
  if (!site || typeof site.setVenueName != "function") {
    return;
  }

  const entry =
    typeof site.getEntryFromRankAnchor == "function"
      ? site.getEntryFromRankAnchor(node)
      : typeof site.getEntryFromNode == "function"
        ? site.getEntryFromNode(node)
        : null;
  if (entry) {
    site.setVenueName(entry, getDblpVenueDisplayName(refine, type));
  }
}

function applyFilterAfterRankUpdate() {
  if (
    typeof filter != "undefined" &&
    filter.siteConfig?.site !== "scholarCitations" &&
    typeof filter.applyFilter == "function"
  ) {
    filter.applyFilter();
  }
}

function appendDblpRank(node, refine, type, site) {
  for (let getRankSpan of site.rankSpanList) {
    appendRankSpan(node, getRankSpan(refine, type), site);
  }
  appendRankSourceSpansForDblpRef(node, refine, type, site);
  setDblpVenueName(node, refine, type, site);
  applyFilterAfterRankUpdate();
}

function dblpWords(value) {
  return String(value || "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Never infer a venue from the first hit alone.
function selectDblpPublication(hits, title, author, year, formalOnly = false) {
  const expected = dblpWords(title),
    surname = dblpWords(author).split(" ").at(-1);
  if (!expected || !surname || !Array.isArray(hits?.hit)) return null;
  const candidates = [];
  for (const { info } of hits.hit) {
    if (
      !info ||
      dblpWords(info.title) !== expected ||
      !/^https:\/\/dblp\.org\/rec\/(conf|journals)\/[\w.-]+\/[\w.-]+$/.test(
        info.url,
      )
    )
      continue;
    const raw = info.authors?.author;
    const first = Array.isArray(raw) ? raw[0] : raw;
    const names = dblpWords(first?.text ?? first)
      .replace(/ \d{4}$/, "")
      .split(" ");
    if (names.at(-1) !== surname) continue;
    const informal =
      info.type === "Informal Publications" ||
      info.url.includes("/journals/corr/");
    const delta = Number(info.year) - Number(year);
    if (
      !/^\d{4}$/.test(info.year) ||
      (year &&
        (!Number.isFinite(delta) || delta < -1 || delta > (formalOnly ? 4 : 1)))
    )
      continue;
    if (formalOnly && informal) continue;
    candidates.push({
      info,
      score: (informal ? 10 : 0) + (year ? Math.abs(delta) : 0),
    });
  }
  candidates.sort((a, b) => a.score - b.score);
  if (!candidates.length || candidates[0].score === candidates[1]?.score)
    return null;
  return candidates[0].info;
}

function dblpSearchUrl(title, author) {
  return (
    "https://dblp.org/search/publ/api?q=" +
    encodeURIComponent(title + "  author:" + author) +
    "&format=json&app=OnlyCCFA_" +
    chrome.runtime.getManifest().version
  );
}

function fetchRank(node, title, authorA, year, site) {
  if (!title || !authorA) return;
  const url = dblpSearchUrl(title, authorA);
  const cached = apiCache.getItem(url + "#" + year);
  if (cached) fetchFromCache(cached, node, title, authorA, year, site);
  else fetchFromDblpApi(url, node, title, authorA, year, site);
}

function fetchFromCache(cached, node, title, authorA, year, site) {
  let dblp_url = cached.dblp_url;
  let resp = cached.resp;
  let resp_flag = cached.flag;
  if (resp_flag === false) {
    return;
  }
  if (!dblp_url) {
    const info = resp?.hit?.[0]?.info;
    if (typeof info?.venue === "string")
      appendDblpRank(node, info.venue, "abbr", site);
  } else if (dblp_url == "/journals/pacmpl/pacmpl") {
    // Process PACM PL conferences using centralized helper function
    dblp_url = processPacmPlJournal(resp);

    appendDblpRank(node, dblp_url, "url", site);
  } else {
    appendDblpRank(node, dblp_url, "url", site);
  }
}

const pendingDblp = new Map();
function fetchFromDblpApi(url, node, title, author, year, site) {
  const key = url + "#" + year;
  const apply = (record) =>
    fetchFromCache(record, node, title, author, year, site);
  if (pendingDblp.has(key)) {
    pendingDblp.get(key).push(apply);
    return;
  }
  const callbacks = [apply];
  const xhr = new XMLHttpRequest();
  xhr.open("GET", url, true);
  xhr.timeout = 12000;
  xhr.onreadystatechange = () => {
    if (xhr.readyState !== 4) return;
    pendingDblp.delete(key);
    if (xhr.status < 200 || xhr.status >= 300) return;
    let hits;
    try {
      hits = JSON.parse(xhr.responseText).result?.hits;
    } catch {
      return;
    }
    if (!hits) return;
    const info = selectDblpPublication(hits, title, author, year);
    const record = info
      ? {
          flag: true,
          dblp_url:
            ccf.rankDb?.[
              info.url.slice(
                info.url.indexOf("/rec/") + 4,
                info.url.lastIndexOf("/"),
              )
            ],
          resp: { "@sent": 1, hit: [{ info }] },
        }
      : { flag: false };
    apiCache.setItem(key, record);
    callbacks.forEach((fn) => fn(record));
  };
  pendingDblp.set(key, callbacks);
  try {
    xhr.send();
  } catch {
    pendingDblp.delete(key);
  }
}
