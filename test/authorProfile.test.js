const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const document = {
  createElement: () => ({}),
};
const { authorProfile, AuthorProfilePanel } = vm.runInNewContext(
  `${fs.readFileSync("js/authorProfile.js", "utf8")}; ({authorProfile, AuthorProfilePanel});`,
  { document, onlyccfaI18n: { t: (_language, key) => key } },
);

function scholarPaper(title, names) {
  return {
    querySelector(selector) {
      if (selector === ".gsc_a_t .gs_gray") return { textContent: names };
      if (selector === ".gsc_a_at") {
        return {
          textContent: title,
          after: (badge) => {
            if (badge.className === "onlyccfa-profile-byline")
              this.byline = badge;
            else this.badge = badge;
          },
        };
      }
      return null;
    },
  };
}

function dblpPaper(names) {
  return {
    querySelectorAll() {
      return names.map(([id, name]) => ({
        textContent: name,
        querySelector(selector) {
          return selector.includes("href")
            ? { getAttribute: () => `https://dblp.org/pid/${id}.html` }
            : { textContent: name };
        },
      }));
    },
  };
}

const scholarOwner = { key: "alice chen" };
const dblpOwner = { key: "alice chen", id: "12/3456" };

assert.equal(authorProfile.dblpId("/pid/12/3456-2.html#2025"), "12/3456-2");
assert.equal(authorProfile.dblpId("/search?q=author"), "");
assert.equal(
  authorProfile.readAuthors(
    dblpPaper([
      ["98/7654", "Alice Chen"],
      ["12/3456", "A. Chen"],
    ]),
    dblpOwner,
    true,
  ).position,
  "other",
);
assert.equal(
  authorProfile.readAuthors(
    dblpPaper([
      ["12/3456", "A. Chen"],
      ["98/7654", "Alice Chen"],
    ]),
    dblpOwner,
    true,
  ).position,
  "first",
);
assert.equal(
  authorProfile.readAuthors(
    dblpPaper([["98/7654", "Alice Chen"]]),
    dblpOwner,
    true,
  ).position,
  "unknown",
);
for (const [names, expected] of [
  ["Alice Chen, Bob Li, …", "first"],
  ["A Chen, Bob Li", "first"],
  ["Bob Li, Alice Chen", "other"],
  ["Bob Li, Alice C…", "unknown"],
  ["Bob Li, …", "unknown"],
  ["Alice Chen, Alice Chen", "unknown"],
  ["Alice Chen …", "unknown"],
]) {
  const paper = scholarPaper("", names);
  assert.equal(
    authorProfile.readAuthors(paper, scholarOwner, false).position,
    expected,
  );
}

for (const [profile, names, expected] of [
  ["Ashish Vaswani", "A Vaswani, N Shazeer, N Parmar, ...", "first"],
  ["Ashish Vaswani", "P Shaw, J Uszkoreit, A Vaswani", "unknown"],
  ["Daniel S. Weld", "DS Weld, Bob Li", "first"],
  ["Daniel S. Weld", "D Weld, Bob Li", "first"],
  ["Daniel S. Weld", "D J Weld, Bob Li", "unknown"],
  ["José García", "J Garcia, Bob Li", "first"],
  ["Kaiming He 何恺明", "K He, X Zhang", "first"],
  ["何恺明（Kaiming He）", "He K, X Zhang", "first"],
  ["何恺明（Kaiming He）", "何恺明, X Zhang", "first"],
  ["Alice Chen", "Bob Chen, Pat Ng", "unknown"],
  ["Alice Chen", "A Chen, Alice Chen", "other"],
]) {
  assert.equal(
    authorProfile.readAuthors(
      scholarPaper("", names),
      { keys: authorProfile.scholarNameKeys(profile) },
      false,
    ).position,
    expected,
    `${profile}: ${names}`,
  );
}

const first = scholarPaper(
  "Low-resource retrieval on MMLU-Pro",
  "Alice Chen, Bob Li",
);
const second = scholarPaper(
  "Low-resource retrieval with MMLU-Pro",
  "Alice Chen, Bob Li",
);
const third = scholarPaper(
  "Low-resource retrieval and HumanEval+",
  "Rob Park, Alice Chen",
);
const abbreviated = scholarPaper("A study on glue", "A Chen, Ki Xu");
const fourth = scholarPaper("Urban motion on KITTI", "Alice Chen, Sara Ng");
const panel = new AuthorProfilePanel(scholarOwner, false, () => {});
panel.panel = {};
panel.render = (state) => (panel.last = state);

function show(entries, ranked = entries) {
  const visibility = entries.map((entry) => ({
    entry,
    shouldShow: ranked.includes(entry),
  }));
  panel.apply(visibility, "en");
  return visibility
    .filter(({ shouldShow }) => shouldShow)
    .map(({ entry }) => entry);
}

const entries = [first, second, third, abbreviated, fourth];
assert.deepEqual(show(entries), entries);
assert.equal(first.badge.textContent, "MMLU-Pro");
assert.equal(third.badge.textContent, "HumanEval+");
assert.equal(abbreviated.badge, undefined);
assert.ok(
  panel.last.groups.some(
    ({ key, type, papers }) =>
      key === "mmlu-pro" && type === "benchmark" && papers.length === 2,
  ),
);
assert.ok(
  panel.last.groups.some(
    ({ key, type, papers }) =>
      key === "resource retrieval" && type === "topic" && papers.length === 3,
  ),
);

panel.role = "first";
assert.deepEqual(show(entries), [first, second, abbreviated, fourth]);
assert.equal(abbreviated.byline, undefined);
assert.deepEqual(show(entries, [second, third]), [second]);
assert.deepEqual(show(entries, [third]), []);

panel.role = "all";
panel.selectedGroup = { key: "mmlu-pro", type: "benchmark" };
assert.deepEqual(show(entries), [first, second]);
assert.deepEqual(show(entries, [third, abbreviated, fourth]), [
  third,
  abbreviated,
  fourth,
]);
assert.equal(panel.selectedGroup, null);
assert.deepEqual(
  show([...entries, scholarPaper("New paper", "Alice Chen")]).length,
  6,
);
console.log("Author profile tests passed.");

function preprintRecord(venue, corr = false) {
  return {
    querySelector: () => (corr ? {} : null),
    querySelectorAll: () => [{ textContent: "A Chen" }, { textContent: venue }],
  };
}
const preprints = [
  preprintRecord("arXiv preprint arXiv:2401.12345"),
  preprintRecord("bioRxiv"),
  preprintRecord("CoRR abs/2402.12345"),
];
assert.equal(authorProfile.allPreprints([], false), false);
assert.equal(authorProfile.allPreprints(preprints.slice(0, 2), false), false);
assert.equal(authorProfile.allPreprints(preprints, false), true);
assert.equal(
  authorProfile.allPreprints(
    [...preprints, preprintRecord("ICML 2026")],
    false,
  ),
  false,
);
assert.equal(
  authorProfile.allPreprints([...preprints, preprintRecord("")], false),
  false,
);
assert.equal(
  authorProfile.isPreprint(
    preprintRecord("A journal article with arXiv PDF"),
    false,
  ),
  false,
);
assert.equal(
  authorProfile.allPreprints(
    Array.from({ length: 3 }, () => preprintRecord("", true)),
    true,
  ),
  true,
);
assert.equal(
  authorProfile.allPreprints(
    [
      preprintRecord("", true),
      preprintRecord("", true),
      preprintRecord("ICML"),
    ],
    true,
  ),
  false,
);

const allPreprintEntries = entries.slice(0, 3).map((entry) => ({
  ...entry,
  querySelectorAll: () => [
    { textContent: "A Chen" },
    { textContent: "arXiv preprint" },
  ],
}));
panel.role = "first";
show(allPreprintEntries);
assert.equal(panel.last.allPreprints, true);
show([...allPreprintEntries, fourth], allPreprintEntries);
assert.equal(panel.last.allPreprints, false);
console.log("Preprint badge threshold and unfiltered coverage tests passed.");

panel.role = "all";
show(entries);
const collaboration = panel.last.groups.find((g) => g.type === "coauthor");
assert.equal(collaboration.name, "Bob Li");
assert.equal(collaboration.papers.length, 2);
panel.selectedGroup = collaboration;
assert.deepEqual(show(entries), [first, second]);
assert.equal(
  authorProfile.readYear(
    { querySelector: () => ({ textContent: "2023" }) },
    false,
  ),
  "2023",
);
assert.equal(
  authorProfile.readYear(
    { querySelector: () => ({ getAttribute: () => "2022-05-01" }) },
    true,
  ),
  "2022",
);
assert.deepEqual(
  {
    ...authorProfile.profileStats(
      [
        { position: "first", rank: "A", year: "2022" },
        { position: "other", rank: "A", year: "2021" },
        { position: "first", rank: "B", year: "2025" },
        { position: "unknown", rank: "", year: "" },
      ],
      2026,
    ),
  },
  { A: 2, B: 1, C: 0, firstA: 1, recentA: 1 },
);
