const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const document = {
  createElement: () => ({}),
};
const { authorProfile, AuthorProfilePanel } = vm.runInNewContext(
  `${fs.readFileSync("js/authorProfile.js", "utf8")}; ({authorProfile, AuthorProfilePanel});`,
  { document },
);

function scholarPaper(title, names) {
  return {
    querySelector(selector) {
      if (selector === ".gsc_a_t .gs_gray") return { textContent: names };
      if (selector === ".gsc_a_at") {
        return { textContent: title, after: (badge) => (this.badge = badge) };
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
  ["A Chen, Bob Li", "possible"],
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
const possible = scholarPaper("A study on glue", "A Chen, Ki Xu");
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

const entries = [first, second, third, possible, fourth];
assert.deepEqual(show(entries), entries);
assert.equal(first.badge.textContent, "MMLU-Pro");
assert.equal(third.badge.textContent, "HumanEval+");
assert.equal(possible.badge, undefined);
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
assert.deepEqual(show(entries), [first, second, fourth]);
assert.deepEqual(show(entries, [second, third]), [second]);
panel.role = "possible";
assert.deepEqual(show(entries), [possible]);

panel.role = "all";
panel.selectedGroup = { key: "mmlu-pro", type: "benchmark" };
assert.deepEqual(show(entries), [first, second]);
panel.excluded = "bob li";
assert.deepEqual(show(entries), [third, possible, fourth]);
assert.equal(panel.selectedGroup, null);
panel.excluded = "";
assert.deepEqual(
  show([...entries, scholarPaper("New paper", "Alice Chen")]).length,
  6,
);
console.log("Author profile tests passed.");
