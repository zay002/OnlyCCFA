const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

const source = fs.readFileSync("js/scholar.js", "utf8");
let fallbackCopied = false;
const fakeSearchResultsTarget = {};
const fakeDocument = {
  addEventListener() {},
  body: {
    appendChild(child) {
      child.parentNode = this;
    },
  },
  createElement(tagName) {
    return {
      tagName,
      className: "",
      children: [],
      select() {},
      remove() {},
      appendChild(child) {
        this.children.push(child);
        child.parentNode = this;
      },
    };
  },
  execCommand(command) {
    fallbackCopied = command === "copy";
    return fallbackCopied;
  },
  querySelectorAll() {
    return [];
  },
  querySelector(selector) {
    return selector === "#gs_res_ccl_mid" ? fakeSearchResultsTarget : null;
  },
};
const fakeNavigator = {
  clipboard: {
    writeText() {
      return Promise.reject(new Error("Document is not focused."));
    },
  },
};
const fakeFilter = { managedEntries: [] };
const apiCacheStore = new Map();
let observedSearchResults = null;
let lastAuthorContext = null;
const context = {
  console,
  URL,
  URLSearchParams,
  setTimeout,
  clearTimeout,
  MutationObserver: class {
    constructor(callback) {
      this.callback = callback;
    }
    observe(target, config) {
      observedSearchResults = { target, config, callback: this.callback };
    }
  },
  document: fakeDocument,
  navigator: fakeNavigator,
  filter: fakeFilter,
  apiCache: {
    getItem(key) {
      return apiCacheStore.has(key) ? apiCacheStore.get(key) : null;
    },
    setItem(key, value) {
      apiCacheStore.set(key, value);
    },
  },
  authorSources: {
    resolveAuthors(authors, authorContext) {
      lastAuthorContext = authorContext;
      return authors.includes("姚期智")
        ? [{ source: "casAcademician", matchedName: "姚期智" }]
        : [];
    },
    getTagSpan(tag) {
      return { className: "rank-source", textContent: tag.source };
    },
  },
  ccf: {
    getRankSpan(refine, type) {
      assert.strictEqual(refine, "/journals/corr/corr");
      assert.strictEqual(type, "url");
      return { className: "ccf-rank ccf-p", textContent: "Preprint" };
    },
    resolveVenueText(venue) {
      return /Computer Vision and Pattern Recognition/.test(venue)
        ? { refine: "CVPR", type: "abbr" }
        : null;
    },
    getVenueDisplayName() {
      return "IEEE/CVF Conference on Computer Vision and Pattern Recognition";
    },
  },
  $(target) {
    return {
      append(child) {
        if (target && Array.isArray(target.children)) {
          target.children.push(child);
          if (child) {
            child.parentNode = target;
          }
        } else {
          this.children = this.children || [];
          this.children.push(child);
        }
      },
    };
  },
};
const scholar = vm.runInNewContext(`${source}; scholar;`, context);

function fakeLink(href, textContent = "") {
  return {
    href,
    textContent,
    getAttribute(name) {
      return name === "href" ? href : "";
    },
  };
}

assert.strictEqual(
  scholar.extractVenue(
    "A Vaswani, N Shazeer - Advances in neural information processing systems, 2017 - papers.nips.cc",
  ),
  "Advances in neural information processing systems",
);

assert.strictEqual(
  scholar.extractVenue(
    "R Girshick - Proceedings of the IEEE international conference on computer vision, 2015 - openaccess.thecvf.com",
  ),
  "Proceedings of the IEEE international conference on computer vision",
);

assert.strictEqual(
  scholar.extractVenue(
    "H Wang, Y Liu, Z Dong, W Wang Proceedings of the 30th ACM International Conference on Multimedia, 2022 dl.acm.org",
  ),
  "Proceedings of the 30th ACM International Conference on Multimedia",
);
assert.strictEqual(
  scholar.extractVenue(
    "H Wang, Y Liu, Z Dong, W WangProceedings of the 30th ACM International Conference on Multimedia, 2022 dl.acm.org",
  ),
  "Proceedings of the 30th ACM International Conference on Multimedia",
);

assert.strictEqual(
  scholar.extractVenue(
    "J Li, BM Chen, GH Lee - Proceedings of the IEEE …, 2018 - openaccess.thecvf.com",
    "https://openaccess.thecvf.com/content_cvpr_2018/html/Li_SO-Net_Self-Organizing_Network_CVPR_2018_paper.html",
  ),
  "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
);

assert.strictEqual(
  scholar.inferVenueFromUrl(
    "https://openaccess.thecvf.com/content/CVPR2023W/NTIRE/html/Li_NTIRE_2023_Challenge_on_Efficient_Super-Resolution_CVPRW_2023_paper.html",
  ),
  "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
);
assert.strictEqual(
  scholar.isWorkshopVenue(
    "",
    "https://openaccess.thecvf.com/content/CVPR2023W/NTIRE/html/Li_NTIRE_2023_Challenge_on_Efficient_Super-Resolution_CVPRW_2023_paper.html",
  ),
  true,
);
assert.strictEqual(
  scholar.isWorkshopVenue(
    "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
    "https://openaccess.thecvf.com/content/CVPR2023/html/Li_Regular_CVPR_2023_paper.html",
  ),
  false,
);
assert.strictEqual(
  scholar.isWorkshopVenue(
    "International Conference on Machine Learning Workshops",
    "",
  ),
  true,
);
assert.strictEqual(
  scholar.isWorkshopVenue(
    "International Conference on Machine Learning",
    "https://icml.cc/virtual/2026/workshop/12345",
  ),
  true,
);
assert.strictEqual(
  scholar.isWorkshopVenue(
    "International Conference on Learning Representations",
    "ICLR2026W",
  ),
  true,
);
assert.strictEqual(
  scholar.isWorkshopVenue("International Conference on Machine Learning", ""),
  false,
);
assert.strictEqual(
  scholar.isWorkshopVenue("The Web Conference (WWW)", ""),
  false,
);

assert.strictEqual(
  scholar.inferVenueFromUrl(
    "https://proceedings.mlr.press/v202/michel23a.html",
  ),
  "International Conference on Machine Learning",
);
assert.strictEqual(
  scholar.inferVenueFromUrl("https://proceedings.mlr.press/v48/amodei16.html"),
  "International Conference on Machine Learning",
);

scholar.searchResultsObserverStarted = false;
scholar.observeSearchResults();
assert.strictEqual(observedSearchResults.target, fakeSearchResultsTarget);
assert.strictEqual(observedSearchResults.config.characterData, true);

scholar.copyText("fallback BibTeX").then(() => {
  assert.strictEqual(fallbackCopied, true);
});

assert.strictEqual(
  scholar.inferVenueFromUrl(
    "https://proceedings.neurips.cc/paper_files/paper/2026/hash/ac-dit.html",
  ),
  "Conference on Neural Information Processing Systems",
);

assert.strictEqual(
  scholar.extractVenue(
    "S Chen, J Liu, S Qian - Advances in ..., 2026 - proceedings.neurips.cc",
    "https://proceedings.neurips.cc/paper_files/paper/2026/hash/ac-dit.html",
  ),
  "Conference on Neural Information Processing Systems",
);

assert.strictEqual(
  scholar.extractVenue(
    "G Michel, G Nikolentzos, JF Lutzeyer - International ..., 2023 - proceedings.mlr.press",
    "https://proceedings.mlr.press/v202/michel23a.html",
  ),
  "International Conference on Machine Learning",
);
assert.strictEqual(
  scholar.extractVenue(
    "D Amodei, S Ananthanarayanan - ... machine learning, 2016 - proceedings.mlr.press",
    "https://proceedings.mlr.press/v48/amodei16.html",
  ),
  "International Conference on Machine Learning",
);

assert.strictEqual(
  scholar.extractVenue(
    "Y Li, J Zhang - Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern ..., 2023 - openaccess.thecvf.com",
    "https://openaccess.thecvf.com/content/CVPR2023W/NTIRE/html/Li_NTIRE_2023_Challenge_on_Efficient_Super-Resolution_CVPRW_2023_paper.html",
  ),
  "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
);

assert.strictEqual(
  scholar.extractVenue("A Author, B Author - arXiv preprint arXiv:2401.00001"),
  "arXiv preprint arXiv:2401.00001",
);

assert.strictEqual(
  JSON.stringify(scholar.getDeepPageStarts(0, 10, 55)),
  JSON.stringify([10, 20, 30, 40, 50]),
);
assert.strictEqual(
  JSON.stringify(scholar.getDeepPageStarts(20, 10, 55)),
  JSON.stringify([30, 40, 50, 60, 70]),
);
assert.strictEqual(
  scholar.getCitationCount({
    textContent: "保存 引用 被引用次数：1,234 相关文章",
  }),
  1234,
);
assert.strictEqual(
  scholar.getCitationCount({ textContent: "Save Cite Cited by 56 Related" }),
  56,
);
{
  const originalQuerySelector = fakeDocument.querySelector;
  const originalQuerySelectorAll = fakeDocument.querySelectorAll;
  const entries = [
    { id: "low", textContent: "Cited by 3", querySelector: () => ({}) },
    { id: "zero", textContent: "No citations", querySelector: () => ({}) },
    { id: "high", textContent: "被引用次数：12", querySelector: () => ({}) },
  ];
  const container = {
    children: entries.slice(),
    appendChild(entry) {
      this.children = this.children.filter((child) => child !== entry);
      this.children.push(entry);
    },
  };
  fakeDocument.querySelector = (selector) =>
    selector === "#gs_res_ccl_mid" ? container : null;
  fakeDocument.querySelectorAll = (selector) =>
    selector === "#gs_res_ccl_mid > div" ? container.children : [];
  fakeFilter.managedEntries = entries.slice();

  assert.strictEqual(scholar.sortCurrentPageByCitations("desc"), true);
  assert.deepStrictEqual(
    container.children.map((entry) => entry.id),
    ["high", "low", "zero"],
  );
  assert.strictEqual(
    JSON.stringify(fakeFilter.managedEntries.map((entry) => entry.id)),
    JSON.stringify(["high", "low", "zero"]),
  );
  assert.strictEqual(scholar.sortCurrentPageByCitations("asc"), true);
  assert.deepStrictEqual(
    container.children.map((entry) => entry.id),
    ["zero", "low", "high"],
  );
  assert.strictEqual(
    JSON.stringify(fakeFilter.managedEntries.map((entry) => entry.id)),
    JSON.stringify(["zero", "low", "high"]),
  );
  entries[0].querySelector = () => ({
    textContent: "Smith - Journal, " + new Date().getFullYear(),
  });
  entries[2].querySelector = () => ({ textContent: "Smith - Journal, 2010" });
  assert.equal(scholar.sortCurrentPageByCitations("annual"), true);
  assert.deepEqual(
    container.children.map((entry) => entry.id),
    ["low", "high", "zero"],
  );
  assert.strictEqual(scholar.sortCurrentPageByCitations("default"), true);
  assert.deepStrictEqual(
    container.children.map((entry) => entry.id),
    ["low", "zero", "high"],
  );
  assert.strictEqual(
    JSON.stringify(fakeFilter.managedEntries.map((entry) => entry.id)),
    JSON.stringify(["low", "zero", "high"]),
  );

  fakeDocument.querySelector = originalQuerySelector;
  fakeDocument.querySelectorAll = originalQuerySelectorAll;
  fakeFilter.managedEntries = [];
}
assert.strictEqual(
  scholar.getCurrentStart(
    "https://scholar.google.com/scholar?q=robot+learning",
  ),
  0,
);
assert.strictEqual(
  scholar.getCurrentStart(
    "https://scholar.google.com/scholar?q=robot+learning&start=40",
  ),
  40,
);

assert.strictEqual(
  scholar.withStartParam(
    "https://scholar.google.com/scholar?q=robot+learning&hl=en&start=10",
    30,
  ),
  "https://scholar.google.com/scholar?q=robot+learning&hl=en&start=30",
);

function fakeResult(title, href) {
  return {
    querySelector(selector) {
      if (selector === "h3 a") {
        return { textContent: title, href };
      }
      return null;
    },
  };
}

assert.strictEqual(
  scholar.getResultKey(
    fakeResult(
      "  A Survey of Embodied AI  ",
      "https://scholar.google.com/scholar?q=related:abc",
    ),
  ),
  "https://scholar.google.com/scholar?q=related:abc",
);
assert.strictEqual(
  scholar.getResultKey(fakeResult("  A Survey of Embodied AI  ", "")),
  "a survey of embodied ai",
);

assert.strictEqual(
  scholar.extractBibtexHref(
    '<a href="/scholar.bib?q=info:abc&amp;output=citation">BibTeX</a>',
    "https://scholar.google.com/scholar?q=info:abc&output=cite",
  ),
  "https://scholar.google.com/scholar.bib?q=info:abc&output=citation",
);

assert.strictEqual(
  scholar.getCitationUrl({
    querySelector(selector) {
      if (selector === 'a[href*="output=cite"]') {
        return {
          href: "/scholar?q=info:abc:scholar.google.com/&output=cite",
        };
      }
      return null;
    },
  }),
  "https://scholar.google.com/scholar?q=info:abc:scholar.google.com/&output=cite",
);

assert.strictEqual(
  scholar.getCitationUrl({
    dataset: { cid: "abc123" },
    querySelector() {
      return null;
    },
  }),
  "https://scholar.google.com/scholar?q=info%3Aabc123%3Ascholar.google.com%2F&output=cite&scirp=0",
);

assert.strictEqual(
  scholar.getDirectBibtexUrl({
    querySelectorAll(selector) {
      assert.strictEqual(selector, "a");
      return [
        fakeLink("/scholar?q=info:abc&output=cite", "Cite"),
        fakeLink(
          "/scholar.bib?q=info:abc&output=citation",
          "Import into BibTeX",
        ),
      ];
    },
  }),
  "https://scholar.google.com/scholar.bib?q=info:abc&output=citation",
);

assert.strictEqual(
  scholar.extractDoiFromText("Published as doi:10.1109/TRO.2024.1234567."),
  "10.1109/TRO.2024.1234567",
);

assert.strictEqual(
  scholar.buildCrossrefBibtexUrl("10.1109/TRO.2024.1234567"),
  "https://api.crossref.org/works/10.1109%2FTRO.2024.1234567/transform/application/x-bibtex",
);

assert.strictEqual(
  scholar.extractArxivIdFromText("arXiv preprint arXiv:2103.02690, 2021"),
  "2103.02690",
);

assert.strictEqual(
  scholar.extractArxivIdFromText("https://arxiv.org/abs/2103.02690v2"),
  "2103.02690v2",
);

assert.strictEqual(
  scholar.buildArxivApiUrl("2103.02690"),
  "https://export.arxiv.org/api/query?id_list=2103.02690",
);

assert.strictEqual(scholar.isAcceptableYearMatch("2020", "2021"), true);
assert.strictEqual(scholar.isAcceptableYearMatch("2020", "2024"), false);

assert.strictEqual(
  scholar.isCrossrefTitleMatch(
    "Learning force-aware manipulation for contact-rich robotics",
    "Learning force aware manipulation for contact rich robotics",
  ),
  true,
);

assert.strictEqual(
  scholar.isCrossrefTitleMatch(
    "Learning force-aware manipulation for contact-rich robotics",
    "A survey of wireless communications",
  ),
  false,
);
assert.strictEqual(
  scholar.getCrossrefItemYear({
    issued: { "date-parts": [[2026, 1, 1]] },
  }),
  "2026",
);
assert.strictEqual(
  scholar.getCrossrefContainerTitle({
    "container-title": ["IEEE International Conference on Image Processing"],
    "short-container-title": ["ICIP"],
  }),
  "IEEE International Conference on Image Processing (ICIP)",
);
assert.strictEqual(
  scholar.getCrossrefContainerTitle({
    "container-title": [
      "Lecture Notes in Computer Science",
      "Computer Vision – ECCV 2020",
    ],
  }),
  "European Conference on Computer Vision",
);
assert.strictEqual(
  scholar.getCrossrefContainerTitle({
    "container-title": [
      "Lecture Notes in Computer Science",
      "Computer Vision – ECCV 2020 Workshops",
    ],
  }),
  "European Conference on Computer Vision Workshops",
);
assert.strictEqual(
  scholar.getSearchResultVenueCacheKey("AIM 2020 Challenge", "2020"),
  "searchVenueV2|aim 2020 challenge|2020",
);
assert.strictEqual(
  scholar.shouldFetchSearchResultVenue({
    title: "Deep learning-based point cloud registration",
    year: "2026",
    venue: "International Journal of ...",
  }),
  true,
);
assert.strictEqual(
  scholar.shouldFetchSearchResultVenue({
    title:
      "Pathnet: Evolution channels gradient descent in super neural networks",
    year: "2017",
    venue: "arXiv preprint arXiv ...",
  }),
  false,
);

assert.strictEqual(scholar.buildScholarBibtexSettingsUrl, undefined);
assert.strictEqual(scholar.enableScholarBibtexLinks, undefined);

function fakeScholarEntry() {
  const entry = { dataset: {}, rankHost: null };
  const title = {
    insertAdjacentElement(position, node) {
      assert.strictEqual(position, "afterend");
      entry.rankHost = node;
    },
  };

  entry.querySelector = function (selector) {
    if (selector === ".onlyccfa-rank-badges") {
      return entry.rankHost;
    }
    if (selector === "h3") {
      return title;
    }
    return null;
  };

  return entry;
}

function fakeCitationEntry() {
  const entry = { dataset: {}, rankHost: null, style: { display: "" } };
  const titleLink = {
    textContent: "A profile paper",
    href: "https://example.org/profile-paper",
    insertAdjacentElement(position, node) {
      assert.strictEqual(position, "afterend");
      entry.rankHost = node;
    },
    closest(selector) {
      return selector.includes("tr.gsc_a_tr") ? entry : null;
    },
    getAttribute(name) {
      return name === "href" ? this.href : "";
    },
  };
  const titleCell = {
    insertAdjacentElement(position, node) {
      assert.strictEqual(position, "afterend");
      entry.rankHost = node;
    },
  };
  const authors = { textContent: "A Author, B Researcher" };
  const venue = {
    textContent: "Journal of Machine Learning Research 11, 2079-2107, 2010",
  };
  const year = { textContent: "2010" };

  entry.querySelector = function (selector) {
    if (selector === ".onlyccfa-rank-badges") {
      return this.rankHost;
    }
    if (selector === "h3" || selector === "h3 a" || selector === ".gs_a") {
      return null;
    }
    if (selector === "a.gsc_a_at" || selector === "td.gsc_a_t > a") {
      return titleLink;
    }
    if (selector === "td.gsc_a_t") {
      return titleCell;
    }
    if (selector === "td.gsc_a_y" || selector === "td.gsc_a_y span") {
      return year;
    }
    return null;
  };
  entry.querySelectorAll = function (selector) {
    if (selector === ".gs_gray") {
      return [authors, venue];
    }
    if (selector === "a") {
      return [titleLink];
    }
    return [];
  };

  return entry;
}

const rankHostEntry = fakeScholarEntry();
const rankHost = scholar.getRankBadgeHost(rankHostEntry, {
  createElement(tagName) {
    return {
      tagName,
      className: "",
      children: [],
      querySelectorAll(selector) {
        if (selector === ".ccf-rank") {
          return this.children.filter((child) =>
            String(child.className || "").includes("ccf-rank"),
          );
        }
        if (selector === ".rank-source") {
          return this.children.filter((child) =>
            String(child.className || "").includes("rank-source"),
          );
        }
        if (selector === ".ccf-rank, .rank-source") {
          return this.children.filter((child) => {
            const className = String(child.className || "");
            return (
              className.includes("ccf-rank") ||
              className.includes("rank-source")
            );
          });
        }
        return [];
      },
    };
  },
});
assert.strictEqual(rankHost.tagName, "div");
assert.strictEqual(rankHost.className, "onlyccfa-rank-badges");
assert.strictEqual(scholar.getRankBadgeHost(rankHostEntry), rankHost);

scholar.appendRankBadge(
  {},
  {
    className: "ccf-rank ccf-c",
    dataset: { rankSource: "ccf", rankValue: "CCF C" },
    textContent: "CCF C",
  },
  rankHostEntry,
);
scholar.appendRankBadge(
  {},
  {
    className: "ccf-rank ccf-c",
    dataset: { rankSource: "ccf", rankValue: "CCF C" },
    textContent: "CCF C",
  },
  rankHostEntry,
);
scholar.appendRankBadge(
  {},
  {
    className: "rank-source rank-source-school",
    dataset: { rankSource: "swjtuScai", rankValue: "C类" },
    textContent: "西南交大计算机C类",
  },
  rankHostEntry,
);
scholar.appendRankBadge(
  {},
  {
    className: "rank-source rank-source-sci",
    dataset: { rankSource: "sci", rankValue: "" },
    textContent: "SCI",
  },
  rankHostEntry,
);
scholar.appendRankBadge(
  {},
  {
    className: "rank-source rank-source-sci",
    dataset: { rankSource: "sci", rankValue: "" },
    textContent: "SCI",
  },
  rankHostEntry,
);
scholar.appendRankBadge(
  {},
  {
    className: "rank-source rank-source-school",
    dataset: { rankSource: "swjtuScai", rankValue: "C类" },
    textContent: "西南交大计算机C类",
  },
  rankHostEntry,
);
assert.deepStrictEqual(
  rankHost.children.map((child) => child.textContent),
  ["CCF C", "西南交大计算机C类", "SCI"],
);

scholar.appendRankBadge(
  {},
  {
    className: "ccf-rank ccf-a",
    dataset: { rankSource: "ccf", rankValue: "CCF A" },
    textContent: "CCF A",
  },
  rankHostEntry,
);
assert.deepStrictEqual(
  rankHost.children.map((child) => child.textContent),
  ["CCF A", "西南交大计算机C类", "SCI"],
);
scholar.appendRankBadge(
  {},
  {
    className: "ccf-rank ccf-c",
    dataset: { rankSource: "ccf", rankValue: "CCF C" },
    textContent: "CCF C",
  },
  rankHostEntry,
);
assert.deepStrictEqual(
  rankHost.children.map((child) => child.textContent),
  ["CCF A", "西南交大计算机C类", "SCI"],
);
assert.strictEqual(
  scholar.hasResultRankBadges({ querySelectorAll: () => [] }),
  false,
);
assert.strictEqual(
  scholar.hasResultRankBadges({
    querySelectorAll: () => rankHost.children,
  }),
  true,
);

{
  const originalDollar = context.$;
  const originalAppendVenueRank = scholar.appendVenueRank;
  const originalAppendResultActions = scholar.appendResultActions;
  const originalAppendAuthorBadges = scholar.appendAuthorBadges;
  const originalScheduleSearchResultVenueRank =
    scholar.scheduleSearchResultVenueRank;
  const rankedSearchEntry = {
    classes: new Set(["ccf-ranked"]),
    querySelectorAll(selector) {
      if (selector === ".ccf-rank, .rank-source") {
        return [
          {
            className: "ccf-rank ccf-c",
            dataset: { rankSource: "ccf", rankValue: "CCF C" },
            textContent: "CCF C",
          },
        ];
      }
      return [];
    },
  };
  const titleSelection = {
    length: 1,
    0: {
      href: "https://dl.acm.org/doi/10.1145/3503161.3547781",
    },
    text() {
      return "You only hypothesize once: Point cloud registration with rotation-equivariant descriptors";
    },
  };
  const metadata =
    "H Wang, Y Liu, Z Dong, W Wang Proceedings of the 30th ACM International Conference on Multimedia, 2022 dl.acm.org";
  let directVenue = "";
  let fallbackScheduled = false;

  context.$ = function (target) {
    if (target === "#gs_res_ccl_mid > div > div.gs_ri") {
      return {
        each(callback) {
          callback.call(rankedSearchEntry, 0);
        },
      };
    }
    if (target === rankedSearchEntry) {
      return {
        hasClass(className) {
          return rankedSearchEntry.classes.has(className);
        },
        addClass(className) {
          rankedSearchEntry.classes.add(className);
          return this;
        },
        find(selector) {
          if (selector === "h3 > a") {
            return titleSelection;
          }
          if (selector === "div.gs_a") {
            return {
              text() {
                return metadata;
              },
            };
          }
          return {
            length: 0,
            text() {
              return "";
            },
          };
        },
      };
    }
    return originalDollar(target);
  };
  scholar.appendResultActions = function () {};
  scholar.appendAuthorBadges = function () {};
  scholar.appendVenueRank = function (_node, venue, entry) {
    assert.strictEqual(entry, rankedSearchEntry);
    directVenue = venue;
    return true;
  };
  scholar.scheduleSearchResultVenueRank = function () {
    fallbackScheduled = true;
    return true;
  };

  scholar.appendRank();
  assert.strictEqual(
    directVenue,
    "Proceedings of the 30th ACM International Conference on Multimedia",
  );
  assert.strictEqual(fallbackScheduled, false);

  context.$ = originalDollar;
  scholar.appendVenueRank = originalAppendVenueRank;
  scholar.appendResultActions = originalAppendResultActions;
  scholar.appendAuthorBadges = originalAppendAuthorBadges;
  scholar.scheduleSearchResultVenueRank = originalScheduleSearchResultVenueRank;
}

const workshopEntry = fakeScholarEntry();
scholar.rankSpanList = [
  function () {
    return {
      className: "ccf-rank ccf-a",
      dataset: { rankSource: "ccf", rankValue: "CCF A" },
      textContent: "CCF A",
    };
  },
];
assert.strictEqual(
  scholar.appendVenueRank(
    {},
    "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
    workshopEntry,
    {
      url: "https://openaccess.thecvf.com/content/CVPR2023W/NTIRE/html/Li_NTIRE_2023_Challenge_on_Efficient_Super-Resolution_CVPRW_2023_paper.html",
    },
  ),
  true,
);
assert.deepStrictEqual(
  workshopEntry.rankHost.children.map((child) => child.textContent),
  ["Workshop (not main)", "CCF A"],
);

const profileWorkshopEntry = fakeScholarEntry();
assert.strictEqual(
  scholar.appendVenueRank(
    {},
    "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
    profileWorkshopEntry,
    {
      workshopText:
        "CVPR 2026 Workshop on 3D Geometry Generation for Scientific Computing",
    },
  ),
  true,
);
assert.deepStrictEqual(
  profileWorkshopEntry.rankHost.children.map((child) => child.textContent),
  ["Workshop (not main)", "CCF A"],
);
scholar.rankSpanList = [];

assert.strictEqual(typeof scholar.appendAuthorBadges, "function");

const authorBadgeEntry = fakeScholarEntry();
authorBadgeEntry.querySelector = function (selector) {
  if (selector === ".onlyccfa-rank-badges") {
    return this.rankHost;
  }
  if (selector === "h3") {
    return {
      insertAdjacentElement: (_position, node) => {
        this.rankHost = node;
      },
    };
  }
  if (selector === ".gs_a") {
    return {
      textContent: "姚期智, A Researcher - Journal of the ACM, 2025",
    };
  }
  return null;
};
scholar.appendAuthorBadges(authorBadgeEntry);
assert.ok(authorBadgeEntry.rankHost);
assert.strictEqual(authorBadgeEntry.dataset.onlyccfaAuthorRanked, "true");
assert.strictEqual(lastAuthorContext.title, "Untitled");
assert.strictEqual(lastAuthorContext.venue, "Journal of the ACM");
assert.ok(lastAuthorContext.authors.includes("姚期智"));

assert.strictEqual(
  scholar.extractCitationVenue(
    "Journal of Machine Learning Research 11, 2079-2107, 2010",
  ),
  "Journal of Machine Learning Research",
);
assert.strictEqual(
  scholar.extractCitationVenue(
    "IEEE Transactions on Industrial Electronics 71 (4), 4108-4119, 2023",
  ),
  "IEEE Transactions on Industrial Electronics",
);
assert.strictEqual(
  scholar.extractCitationVenue(
    "2023 IEEE/CVF Conference on Computer Vision and Pattern Recognition, 1922-1960, 2023",
  ),
  "2023 IEEE/CVF Conference on Computer Vision and Pattern Recognition",
);
assert.strictEqual(
  scholar.extractCitationVenue(
    "Proceedings of the 30th ACM International Conference on Multimedia, 2022",
  ),
  "Proceedings of the 30th ACM International Conference on Multimedia",
);

assert.strictEqual(
  scholar.extractCitationDetailVenue(`
    <div class="gsc_oci_field">Authors</div>
    <div class="gsc_oci_value">Y Li, Y Zhang, T Li</div>
    <div class="gsc_oci_field">Publication date</div>
    <div class="gsc_oci_value">2023</div>
    <div class="gsc_oci_field">Source</div>
    <div class="gsc_oci_value">
      Proceedings of the IEEE/CVF conference on computer vision and pattern recognition
    </div>
  `),
  "Proceedings of the IEEE/CVF conference on computer vision and pattern recognition",
);

const citationEntry = fakeCitationEntry();
const citationRankHost = scholar.getRankBadgeHost(citationEntry, fakeDocument);
assert.strictEqual(citationRankHost.tagName, "div");
assert.strictEqual(citationRankHost.className, "onlyccfa-rank-badges");

const citationData = scholar.getResultData(citationEntry);
assert.strictEqual(citationData.title, "A profile paper");
assert.strictEqual(citationData.url, "https://example.org/profile-paper");
assert.strictEqual(
  JSON.stringify(citationData.authors),
  JSON.stringify(["A Author", "B Researcher"]),
);
assert.strictEqual(citationData.year, "2010");
assert.strictEqual(citationData.venue, "Journal of Machine Learning Research");
assert.strictEqual(
  scholar.getArxivPreprintBadge(
    citationEntry,
    "arXiv preprint arXiv:2401.12345",
    "",
  ).className,
  "ccf-rank ccf-p",
);
assert.strictEqual(
  scholar.getArxivPreprintBadge(
    {
      querySelectorAll: () => [{ href: "https://arxiv.org/html/2401.12345" }],
    },
    citationData.venue,
    citationData.url,
  ),
  null,
);
assert.strictEqual(
  scholar.getArxivPreprintBadge(
    citationEntry,
    citationData.venue,
    "https://example.org/arxiv.org/abs/2401.12345",
  ),
  null,
);
assert.strictEqual(
  citationData.metadata,
  "A Author, B Researcher - Journal of Machine Learning Research 11, 2079-2107, 2010",
);

const citationAnchorEntry = fakeCitationEntry();
const citationAnchor = citationAnchorEntry.querySelector("a.gsc_a_at");
assert.strictEqual(
  scholar.getEntryFromRankAnchor(citationAnchor),
  citationAnchorEntry,
);

citationAnchor.href =
  "/citations?view_op=view_citation&hl=en&user=CQ1HneMAAAAJ&citation_for_view=CQ1HneMAAAAJ:HqhvjgTjE9cC";
assert.strictEqual(
  scholar.getCitationDetailUrl(citationAnchorEntry),
  "https://scholar.google.com/citations?view_op=view_citation&hl=en&user=CQ1HneMAAAAJ&citation_for_view=CQ1HneMAAAAJ:HqhvjgTjE9cC",
);
assert.strictEqual(
  scholar.shouldFetchCitationDetailVenue(
    "Proceedings of the IEEE/CVF conference on computer vision and pattern …",
  ),
  true,
);

const selectedCitationEntry = fakeCitationEntry();
fakeDocument.querySelectorAll = function (selector) {
  if (selector === ".onlyccfa-select-result:checked") {
    return [
      {
        closest(matchSelector) {
          assert.strictEqual(
            matchSelector,
            "#gs_res_ccl_mid > div, tr.gsc_a_tr",
          );
          return selectedCitationEntry;
        },
      },
    ];
  }
  if (selector === "#gsc_a_b tr.gsc_a_tr") {
    return [selectedCitationEntry, { style: { display: "none" } }];
  }
  return [];
};
assert.strictEqual(scholar.getSelectedEntries()[0], selectedCitationEntry);
assert.strictEqual(scholar.getVisibleEntries()[0], selectedCitationEntry);

const uglyBibtex =
  "@article{Yang_2021, title={TEASER: Fast and Certifiable Point Cloud Registration}, volume={37}, DOI={10.1109/tro.2020.3033695}, month=Apr, pages={314–333} }";
const formattedBibtex = scholar.formatBibtex(uglyBibtex);
assert.strictEqual(
  formattedBibtex,
  [
    "@article{Yang_2021,",
    "  title = {TEASER: Fast and Certifiable Point Cloud Registration},",
    "  volume = {37},",
    "  DOI = {10.1109/tro.2020.3033695},",
    "  month = {Apr},",
    "  pages = {314–333}",
    "}",
  ].join("\n"),
);

async function runAsyncTests() {
  const table = {};
  const newRow = {
    isConnected: true,
    matches: (selector) => selector === "tr.gsc_a_tr",
  };
  const originalAppendRanks = scholar.appendRanks;
  const originalAppendCitationRank = scholar.appendCitationRank;
  const processedRows = [];
  let pendingRows;
  fakeDocument.getElementById = (id) => (id === "gsc_a_b" ? table : null);
  scholar.appendCitationRank = (row) => {
    processedRows.push(row);
    scholar.rankedCitationRows.add(row);
  };
  scholar.appendRanks = (rows) => {
    pendingRows = originalAppendRanks(rows);
  };
  scholar.observeCitations();
  assert.strictEqual(observedSearchResults.target, table);
  assert.strictEqual(observedSearchResults.config.subtree, undefined);
  observedSearchResults.callback([{ addedNodes: [{}] }]);
  assert.strictEqual(pendingRows, undefined);
  observedSearchResults.callback([
    { addedNodes: [newRow, {}] },
    { addedNodes: [newRow] },
  ]);
  assert.deepStrictEqual(processedRows, []);
  await pendingRows;
  assert.deepStrictEqual(processedRows, [newRow]);
  delete fakeDocument.getElementById;
  scholar.appendRanks = originalAppendRanks;
  scholar.appendCitationRank = originalAppendCitationRank;

  let running = 0;
  let maxRunning = 0;
  const result = await scholar.mapWithConcurrency(
    [1, 2, 3, 4, 5],
    2,
    async (value) => {
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      return value * 10;
    },
  );

  assert.strictEqual(
    JSON.stringify(result),
    JSON.stringify([10, 20, 30, 40, 50]),
  );
  assert.ok(maxRunning <= 2);

  const originalGetReliableBibtexForEntry = scholar.getReliableBibtexForEntry;
  const originalConcurrency = scholar.bibtexConcurrency;
  scholar.bibtexCache = new Map();
  scholar.bibtexConcurrency = 2;
  scholar.getReliableBibtexForEntry = async function (entry, options = {}) {
    assert.strictEqual(options.allowGoogleCitationFetch, false);
    await new Promise((resolve) => setTimeout(resolve, 20 - entry.id));
    return `@article{paper${entry.id}, title={Paper ${entry.id}}, year={202${entry.id}} }`;
  };

  const batch = await scholar.buildBibtexResultForEntries([
    { id: 1, ...fakeResult("Paper 1", "https://example.org/1") },
    { id: 2, ...fakeResult("Paper 2", "https://example.org/2") },
    { id: 3, ...fakeResult("Paper 3", "https://example.org/3") },
  ]);
  assert.strictEqual(batch.exported, 3);
  assert.strictEqual(batch.failed, 0);
  assert.ok(
    batch.bibtex.indexOf("@article{paper1,") <
      batch.bibtex.indexOf("@article{paper2,"),
  );
  assert.ok(batch.bibtex.includes("\n  title = {Paper 1},\n"));

  scholar.getReliableBibtexForEntry = originalGetReliableBibtexForEntry;
  scholar.bibtexConcurrency = originalConcurrency;

  let googleFetchCount = 0;
  const originalFetchGoogleScholarBibtex = scholar.fetchGoogleScholarBibtex;
  const originalFetchCrossrefBibtexByTitle = scholar.fetchCrossrefBibtexByTitle;
  const originalGetResultData = scholar.getResultData;
  scholar.fetchGoogleScholarBibtex = async function () {
    googleFetchCount += 1;
    return "@article{google, title={Google Scholar}}";
  };
  scholar.fetchCrossrefBibtexByTitle = async function () {
    return "@article{crossref, title={Crossref Metadata}}";
  };
  scholar.getResultData = function () {
    return {
      title: "Crossref Metadata",
      url: "https://example.org/crossref",
      metadata: "A Author - Journal, 2026",
      snippet: "",
      pdfUrl: "",
      year: "2026",
    };
  };

  const metadataFirstBibtex = await scholar.getReliableBibtexForEntry(
    fakeResult("Crossref Metadata", "https://example.org/crossref"),
    { allowGoogleCitationFetch: false },
  );
  assert.ok(metadataFirstBibtex.includes("@article{crossref"));
  assert.strictEqual(googleFetchCount, 0);

  scholar.fetchGoogleScholarBibtex = originalFetchGoogleScholarBibtex;
  scholar.fetchCrossrefBibtexByTitle = originalFetchCrossrefBibtexByTitle;
  scholar.getResultData = originalGetResultData;

  const originalFetchText = scholar.fetchText;
  const originalAppendVenueRank = scholar.appendVenueRank;
  const originalFetchSearchResultVenue = scholar.fetchSearchResultVenue;
  const originalSetVenueName = scholar.setVenueName;
  const ijcvTitle =
    "Deep learning-based point cloud registration: A comprehensive survey and taxonomy";
  const tpamiTitle = "PathNet: Path-selective point cloud denoising";
  const grnetTitle =
    "GRNet: Gridding Residual Network for Dense Point Cloud Completion";
  const maxvitTitle = "MaxViT: Multi-axis Vision Transformer";
  const aimTitle =
    "AIM 2020 Challenge on Learned Image Signal Processing Pipeline";
  const gvnnTitle =
    "gvnn: Neural Network Library for Geometric Computer Vision";
  const medicalTitle =
    "Medical Image Segmentation: A Review of Modern Architectures";
  scholar.searchResultVenueCache = new Map();
  scholar.searchResultVenueInflight = new Map();
  scholar.searchResultVenueQueue = [];
  scholar.searchResultVenueActiveCount = 0;
  scholar.fetchText = async function (url) {
    assert.ok(String(url).startsWith("https://api.crossref.org/works?"));
    const parsed = new URL(url);
    const queryTitle = parsed.searchParams.get("query.title");
    if (queryTitle === ijcvTitle) {
      return JSON.stringify({
        message: {
          items: [
            {
              title: [ijcvTitle],
              issued: { "date-parts": [[2026]] },
              "container-title": ["International Journal of Computer Vision"],
            },
          ],
        },
      });
    }
    if (queryTitle === tpamiTitle) {
      return JSON.stringify({
        message: {
          items: [
            {
              title: [tpamiTitle],
              issued: { "date-parts": [[2024]] },
              "container-title": [
                "IEEE Transactions on Pattern Analysis and Machine Intelligence",
              ],
            },
          ],
        },
      });
    }
    if (queryTitle === grnetTitle || queryTitle === maxvitTitle) {
      return JSON.stringify({
        message: {
          items: [
            {
              title: [queryTitle],
              issued: {
                "date-parts": [[queryTitle === grnetTitle ? 2020 : 2022]],
              },
              "container-title": [
                "Lecture Notes in Computer Science",
                `Computer Vision – ECCV ${queryTitle === grnetTitle ? 2020 : 2022}`,
              ],
            },
          ],
        },
      });
    }
    if (
      queryTitle === aimTitle ||
      queryTitle === gvnnTitle ||
      queryTitle === medicalTitle
    ) {
      return JSON.stringify({
        message: {
          items: [
            {
              title: [queryTitle],
              issued: {
                "date-parts": [
                  [
                    queryTitle === gvnnTitle
                      ? 2016
                      : queryTitle === medicalTitle
                        ? 2023
                        : 2020,
                  ],
                ],
              },
              "container-title": [
                "Lecture Notes in Computer Science",
                `Computer Vision – ECCV ${
                  queryTitle === gvnnTitle
                    ? 2016
                    : queryTitle === medicalTitle
                      ? 2022
                      : 2020
                } Workshops`,
              ],
            },
          ],
        },
      });
    }
    return JSON.stringify({ message: { items: [] } });
  };

  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: ijcvTitle,
      year: "2026",
      venue: "International Journal of ...",
    }),
    "International Journal of Computer Vision",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: tpamiTitle,
      year: "2024",
      venue: "IEEE Transactions on ...",
    }),
    "IEEE Transactions on Pattern Analysis and Machine Intelligence",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: "See and think: Embodied agent in virtual environment",
      year: "2024",
      venue: "Lecture Notes in Computer Science",
    }),
    "European Conference on Computer Vision",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: grnetTitle,
      year: "2020",
      venue: "Lecture Notes in Computer Science",
    }),
    "European Conference on Computer Vision",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: maxvitTitle,
      year: "2022",
      venue: "Lecture Notes in Computer Science",
    }),
    "European Conference on Computer Vision",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: aimTitle,
      year: "2020",
      venue: "Lecture Notes in Computer Science",
    }),
    "European Conference on Computer Vision Workshops",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: gvnnTitle,
      year: "2016",
      venue: "Lecture Notes in Computer Science",
    }),
    "European Conference on Computer Vision Workshops",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: medicalTitle,
      year: "2022",
      venue: "Lecture Notes in Computer Science",
    }),
    "European Conference on Computer Vision Workshops",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: "A CVPR paper from URL",
      year: "2024",
      venue: "Proceedings of ...",
      url: "https://openaccess.thecvf.com/content/CVPR2024/html/example.html",
    }),
    "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
  );
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: "A CVPR workshop paper from URL",
      year: "2024",
      venue: "Proceedings of ...",
      url: "https://openaccess.thecvf.com/content/CVPR2024W/html/example.html",
    }),
    "",
  );

  const originalFetchCrossrefVenueByTitle = scholar.fetchCrossrefVenueByTitle;
  const originalSearchVenueConcurrency = scholar.searchResultVenueConcurrency;
  let activeVenueLookups = 0;
  let maxActiveVenueLookups = 0;
  scholar.searchResultVenueCache = new Map();
  scholar.searchResultVenueInflight = new Map();
  scholar.searchResultVenueQueue = [];
  scholar.searchResultVenueActiveCount = 0;
  scholar.searchResultVenueConcurrency = 4;
  scholar.fetchCrossrefVenueByTitle = async function (title) {
    activeVenueLookups += 1;
    maxActiveVenueLookups = Math.max(maxActiveVenueLookups, activeVenueLookups);
    await new Promise((resolve) => setTimeout(resolve, 10));
    activeVenueLookups -= 1;
    return `${title} venue`;
  };
  await Promise.all(
    ["Lookup A", "Lookup B", "Lookup C", "Lookup D"].map((title, index) =>
      scholar.fetchSearchResultVenue({
        title,
        year: `202${index}`,
        venue: "Proceedings of ...",
      }),
    ),
  );
  assert.ok(maxActiveVenueLookups > 1);

  let timeoutLookupFinished = false;
  scholar.searchResultVenueCache = new Map();
  scholar.searchResultVenueInflight = new Map();
  scholar.searchResultVenueQueue = [];
  scholar.searchResultVenueActiveCount = 0;
  scholar.searchResultVenueTimeout = 1;
  scholar.fetchCrossrefVenueByTitle = async function () {
    await new Promise((resolve) => setTimeout(resolve, 20));
    timeoutLookupFinished = true;
    return "Slow Venue";
  };
  assert.strictEqual(
    await scholar.fetchSearchResultVenue({
      title: "Slow lookup title",
      year: "2026",
      venue: "Proceedings of ...",
    }),
    "",
  );
  assert.strictEqual(timeoutLookupFinished, false);
  scholar.searchResultVenueTimeout = 2500;

  scholar.fetchCrossrefVenueByTitle = originalFetchCrossrefVenueByTitle;
  scholar.searchResultVenueConcurrency = originalSearchVenueConcurrency;

  const resolvedEntry = fakeScholarEntry();
  const resolvedVenues = [];
  const displayedVenues = [];
  let resolvedFilterApplyCount = 0;
  fakeFilter.applyFilter = function () {
    resolvedFilterApplyCount += 1;
  };
  scholar.fetchSearchResultVenue = async function () {
    return "International Journal of Computer Vision";
  };
  scholar.setVenueName = function (entry, venue) {
    assert.strictEqual(entry, resolvedEntry);
    displayedVenues.push(venue);
  };
  scholar.appendVenueRank = function (_node, venue, entry) {
    assert.strictEqual(entry, resolvedEntry);
    resolvedVenues.push(venue);
    return true;
  };
  assert.strictEqual(
    await scholar.appendResolvedSearchResultVenueRank({}, resolvedEntry, {
      title: ijcvTitle,
      year: "2026",
      venue: "International Journal of ...",
    }),
    true,
  );
  assert.deepStrictEqual(resolvedVenues, [
    "International Journal of Computer Vision",
  ]);
  assert.deepStrictEqual(displayedVenues, [
    "International Journal of Computer Vision",
  ]);
  assert.strictEqual(resolvedFilterApplyCount, 1);
  delete fakeFilter.applyFilter;

  let fallbackCount = 0;
  const scheduledResolvedEntry = fakeScholarEntry();
  scholar.setVenueName = function () {};
  scholar.fetchSearchResultVenue = async function () {
    return "ACM International Conference on Mobile Computing and Networking";
  };
  scholar.appendVenueRank = function (_node, venue, entry) {
    assert.strictEqual(entry, scheduledResolvedEntry);
    assert.strictEqual(
      venue,
      "ACM International Conference on Mobile Computing and Networking",
    );
    return true;
  };
  assert.strictEqual(
    scholar.scheduleSearchResultVenueRank(
      {},
      scheduledResolvedEntry,
      {
        title:
          "Deep learning based wireless localization for indoor navigation",
        year: "2020",
        venue: "Proceedings of the 26th ...",
      },
      function () {
        fallbackCount += 1;
      },
    ),
    true,
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.strictEqual(fallbackCount, 0);

  const scheduledFallbackEntry = fakeScholarEntry();
  scholar.fetchSearchResultVenue = async function () {
    return "";
  };
  assert.strictEqual(
    scholar.scheduleSearchResultVenueRank(
      {},
      scheduledFallbackEntry,
      {
        title: "An unresolved truncated venue",
        year: "2026",
        venue: "Proceedings of the 1st ...",
      },
      function () {
        fallbackCount += 1;
      },
    ),
    true,
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.strictEqual(fallbackCount, 1);

  scholar.fetchText = originalFetchText;
  scholar.appendVenueRank = originalAppendVenueRank;
  scholar.fetchSearchResultVenue = originalFetchSearchResultVenue;
  scholar.setVenueName = originalSetVenueName;
}

runAsyncTests().catch((error) => {
  setTimeout(() => {
    throw error;
  }, 0);
});

assert.equal(
  scholar.annualCitations(
    {
      textContent: "Cited by 21",
      querySelector: () => ({ textContent: "Li - Journal, 2024" }),
    },
    2026,
  ),
  7,
);
assert.equal(scholar.annualCitations({ querySelector: () => null }, 2026), -1);
const mirrorKeys = scholar.deepKeys(
  fakeResult("x", "https://arxiv.org/abs/2401.12345v2"),
);
assert.ok(
  scholar
    .deepKeys(fakeResult("x", "https://arxiv.org/pdf/2401.12345.pdf"))
    .some((key) => mirrorKeys.includes(key)),
);
assert.equal(
  scholar.getArxivPreprintBadge(
    citationEntry,
    "CVPR",
    "https://arxiv.org/abs/2401.12345",
  ),
  null,
);

assert.equal(
  scholar.extractYear("A Li - arXiv:2001.12345, 2020 - arxiv.org"),
  "2020",
);
assert.equal(scholar.extractYear("A Li - arXiv:2001.12345"), "");

// Control the profile timer without making requests or waiting in real time.
async function testProfileExpansion() {
  let rows = Array.from({ length: 20 }, () => ({}));
  let clicks = 0;
  const native = {
    disabled: false,
    click() {
      clicks++;
      rows = rows.concat(Array.from({ length: 100 }, () => ({})));
      this.disabled = true;
    },
  };
  const timers = new Map();
  const doc = {
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => rows,
    getElementById: () => native,
  };
  const subject = vm.runInNewContext(source + ";scholar", {
    window: {
      location: { href: "https://scholar.google.com/citations?user=abc" },
    },
    URL,
    AbortController,
    document: doc,
    setTimeout(fn, delay) {
      timers.set(fn, delay);
      return fn;
    },
    clearTimeout(fn) {
      timers.delete(fn);
    },
  });
  const tick = (delay) => {
    const fn = Array.from(timers).find(([, ms]) => ms === delay)?.[0];
    assert.ok(fn);
    timers.delete(fn);
    return fn();
  };
  subject.startProfileExpansion();
  const state = subject.profileExpansion;
  state.toggle();
  assert.equal(timers.size, 0);
  state.toggle();
  await tick(1800);
  assert.equal(clicks, 1);
  assert.equal(rows.length, 120);
  assert.equal(state.status, "done");
  assert.equal(timers.size, 0);

  native.disabled = false;
  native.click = () => clicks++;
  subject.startProfileExpansion();
  const pending = tick(1800);
  tick(15000);
  tick(400);
  await pending;
  assert.equal(subject.profileExpansion.status, "stalled");
  assert.equal(timers.size, 0);
  assert.equal(clicks, 2);

  doc.getElementById = () => null;
  subject.fetchProfilePage = async (current) => {
    assert.equal(current.length, 120);
    return false;
  };
  subject.startProfileExpansion();
  await tick(1800);
  assert.equal(subject.profileExpansion.status, "done");
}
testProfileExpansion().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
