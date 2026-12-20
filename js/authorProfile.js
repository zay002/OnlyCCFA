const authorProfile = {
  benchmarkPattern:
    /\b(?:SWE-bench (?:Pro|Verified|Lite)|SWE-bench|MMLU-Pro|MMLU|GSM8K|HumanEval\+?|ImageNet(?:-1[Kk]|-21[Kk])?|MS COCO|CIFAR-(?:10|100)|Cityscapes|SQuAD(?: ?2\.0)?|SuperGLUE|GLUE|KITTI|nuScenes|MS MARCO|BEIR)(?![\w-])/gi,
  titleStopWords: new Set(
    (
      "a an the for of on in to from via by with without and or at under into " +
      "using based toward towards through learning approach framework method " +
      "novel effective efficient improved new study analysis applications " +
      "一种 基于 面向 方法 研究 系统 分析 模型 用于 学习 新型"
    ).split(/\s+/),
  ),

  nameKey(value) {
    return (
      value
        .normalize("NFC")
        .toLowerCase()
        .match(/[\p{L}\p{M}\p{N}]+/gu)
        ?.join(" ") || ""
    );
  },

  scholarNameKeys(value) {
    const keys = new Set([this.nameKey(value)]);
    const latin = value.replace(/[^\p{Script=Latin}\p{M}\s.'’-]+/gu, " ");
    const han = value.match(/\p{Script=Han}+/gu)?.join("") || "";
    if (han) {
      keys.add(this.nameKey(latin));
      keys.add(han);
    }
    return Array.from(keys).filter(Boolean);
  },

  dblpId(value) {
    return (
      value?.match(/(?:^|\/)pid\/([\w/-]+?)(?:\.html)?\/?(?:[?#].*)?$/)?.[1] ||
      ""
    );
  },

  isAbbreviatedMatch(name, owner) {
    const fold = (key) =>
      key.normalize("NFD").replace(/(\p{Script=Latin})\p{M}+/gu, "$1");
    const normalizedName = fold(name);
    const normalizedOwner = fold(owner);
    if (normalizedName === normalizedOwner) return true;
    const candidate = normalizedName.split(" ");
    const full = normalizedOwner.split(" ");
    if (candidate.length < 2 || full.length < 2) return false;

    const givenNamesMatch = (short, long) => {
      const knownInitials = long.map((part) => part[0]).join("");
      if (short.length === 1 && /^[a-z]{1,3}$/.test(short[0])) {
        if (short[0] === knownInitials) return true;
      }
      let index = 0;
      return short.every((part, position) => {
        while (index < long.length) {
          const known = long[index++];
          if (
            part === known ||
            (/^[a-z]$/.test(part) && known.startsWith(part))
          ) {
            return true;
          }
          // Both lists must establish the first given name before skipping a middle name.
          if (position === 0) return false;
        }
        return false;
      });
    };
    const orientations = (parts) => [
      [parts.at(-1), parts.slice(0, -1)],
      [parts[0], parts.slice(1)],
    ];
    return orientations(candidate).some(
      ([surname, given]) =>
        surname.length > 1 &&
        orientations(full).some(
          ([otherSurname, otherGiven]) =>
            surname === otherSurname &&
            (givenNamesMatch(given, otherGiven) ||
              givenNamesMatch(otherGiven, given)),
        ),
    );
  },

  readAuthors(entry, owner, isDblp) {
    const source = isDblp
      ? ""
      : entry.querySelector(".gsc_a_t .gs_gray")?.textContent || "";
    const authors = isDblp
      ? Array.from(
          entry.querySelectorAll('cite [itemprop="author"]'),
          (node) => ({
            name:
              node.querySelector('[itemprop="name"]')?.textContent.trim() ||
              node.textContent.trim(),
            id: this.dblpId(
              node.querySelector('a[href*="/pid/"]')?.getAttribute("href"),
            ),
          }),
        )
      : source.split(",").map((name) => ({ name: name.trim(), id: "" }));
    const ownerKeys = owner.keys || [owner.key];
    const isOwner = (author) =>
      Boolean(
        author.id && owner.id
          ? author.id === owner.id
          : author.key && ownerKeys.includes(author.key),
      );
    const resemblesOwner = (author) =>
      !isDblp &&
      ownerKeys.some((key) => this.isAbbreviatedMatch(author.key, key));
    const slots = authors.map((author) => ({
      ...author,
      key: this.nameKey(author.name),
    }));
    const matches = slots.filter(isOwner);
    const first = slots[0];
    let position = "unknown";
    if (first?.key && !/…|\.{2,}/.test(first.name)) {
      if (matches.length === 1) {
        position = first === matches[0] ? "first" : "other";
      } else if (!isDblp && matches.length === 0 && resemblesOwner(first)) {
        position = "first";
      }
    }
    const coauthors = new Map();
    for (const person of slots) {
      if (
        !person.key ||
        isOwner(person) ||
        resemblesOwner(person) ||
        /…|\.{2,}|^et al\b/i.test(person.name)
      )
        continue;
      coauthors.set(person.id || person.key, person.name);
    }
    return { position, coauthors };
  },

  titlePhrases(title) {
    const words = title.toLowerCase();
    const blocks = words.split(/[^\p{L}\p{M}\p{N}\s-]+/u);
    const phrases = new Set();
    for (const block of blocks) {
      const tokens = /\p{Script=Han}/u.test(block)
        ? Array.from(
            new Intl.Segmenter("zh", { granularity: "word" }).segment(block),
          )
            .filter(({ isWordLike }) => isWordLike)
            .map(({ segment }) => segment)
        : block.trim().split(/[\s-]+/);
      for (let index = 0; index < tokens.length - 1; index += 1) {
        const pair = tokens.slice(index, index + 2);
        if (
          pair.every(
            (word) =>
              word.length >= 2 &&
              !/^\d+$/.test(word) &&
              !this.titleStopWords.has(word),
          )
        ) {
          phrases.add(
            pair.join(
              pair.every((word) => /\p{Script=Han}/u.test(word)) ? "" : " ",
            ),
          );
        }
      }
    }
    return phrases;
  },

  readPaper(entry, owner, isDblp) {
    const titleNode = entry.querySelector(isDblp ? "cite .title" : ".gsc_a_at");
    const title = titleNode?.textContent.trim() || "";
    const benchmarks = new Map();
    for (const [name] of title.matchAll(this.benchmarkPattern)) {
      if (!/^(glue|beir)$/i.test(name) || name === name.toUpperCase()) {
        benchmarks.set(name.toLowerCase(), name);
      }
    }
    if (titleNode && benchmarks.size) {
      const badge = document.createElement("span");
      badge.className = "onlyccfa-profile-benchmark";
      badge.textContent = Array.from(benchmarks.values()).join(" · ");
      titleNode.after(badge);
    }
    const authors = this.readAuthors(entry, owner, isDblp);
    return {
      benchmarks,
      year: this.readYear(entry, isDblp),
      phrases: this.titlePhrases(title),
      ...authors,
    };
  },

  readYear(entry, isDblp) {
    const field = entry.querySelector(
      isDblp ? 'cite [itemprop="datePublished"]' : ".gsc_a_y",
    );
    const value =
      field?.getAttribute?.("content") ||
      field?.textContent ||
      (isDblp ? entry.getAttribute?.("data-year") : "");
    return value?.match(/\b(?:19|20)\d{2}\b/)?.[0] || "";
  },

  profileStats(papers, year = new Date().getFullYear()) {
    const stats = { A: 0, B: 0, C: 0, firstA: 0, recentA: 0 };
    for (const paper of papers) {
      if (!paper.rank) continue;
      stats[paper.rank]++;
      if (paper.rank === "A") {
        if (paper.position === "first") stats.firstA++;
        if (paper.year >= year - 4 && paper.year <= year) stats.recentA++;
      }
    }
    return stats;
  },

  isPreprint(entry, isDblp) {
    if (isDblp) {
      return Boolean(entry.querySelector('cite a[href*="/db/journals/corr/"]'));
    }
    const venue =
      entry.querySelectorAll?.(".gsc_a_t .gs_gray")?.[1]?.textContent.trim() ||
      "";
    return /^(?:(?:arxiv|biorxiv|medrxiv|chemrxiv)(?:\b|:)|CoRR\b|(?:SSRN\s+)?preprint\b|预印本)/i.test(
      venue,
    );
  },

  allPreprints(entries, isDblp) {
    return (
      entries.length >= 3 &&
      entries.every((entry) => this.isPreprint(entry, isDblp))
    );
  },

  summarize(papers, getGroups) {
    const groups = new Map();
    papers.forEach((paper) => {
      for (const [key, name] of new Map(getGroups(paper))) {
        if (!groups.has(key)) groups.set(key, { key, name, papers: [] });
        groups.get(key).papers.push(paper);
      }
    });
    return Array.from(groups.values()).sort(
      (left, right) =>
        right.papers.length - left.papers.length ||
        left.name.localeCompare(right.name),
    );
  },

  mount(config, onChange) {
    const isDblp =
      config.site === "dblp" && Boolean(this.dblpId(window.location.pathname));
    if (!isDblp && config.site !== "scholarCitations") return null;
    const profileName = document.querySelector(
      isDblp ? "#headline h1, h1" : "#gsc_prf_in",
    );
    const name =
      profileName?.querySelector(".name")?.textContent ||
      profileName?.textContent ||
      "";
    const owner = {
      key: this.nameKey(name),
      keys: isDblp ? undefined : this.scholarNameKeys(name),
      id: isDblp ? this.dblpId(window.location.pathname) : "",
    };
    if (!owner.id && !owner.key) return null;
    return new AuthorProfilePanel(owner, isDblp, onChange);
  },
};

class AuthorProfilePanel {
  constructor(owner, isDblp, onChange) {
    this.owner = owner;
    this.isDblp = isDblp;
    this.onChange = onChange;
    this.cache = new WeakMap();
    this.openSections = new Map();
    this.role = "all";
    this.selectedGroup = null;
  }

  apply(visibility, language) {
    if (!visibility.length && !this.panel) return;
    const papers = visibility.map(({ entry }) => {
      if (!this.cache.has(entry)) {
        this.cache.set(
          entry,
          authorProfile.readPaper(entry, this.owner, this.isDblp),
        );
      }
      const paper = this.cache.get(entry);
      // Badges can arrive after the author and title have been cached.
      const labels = Array.from(
        entry.querySelectorAll?.(".ccf-rank") || [],
        (node) => node.textContent,
      ).join(" ");
      paper.rank = labels.match(/\bCCF ([ABC])\b/)?.[1] || "";
      return paper;
    });
    if (!this.panel) {
      const first = visibility[0].entry;
      const anchor = this.isDblp
        ? first.closest("#publ-section") || first.closest("ul")
        : first.closest("table");
      if (!anchor) return;
      this.panel = document.createElement("section");
      this.panel.className = "onlyccfa-profile";
      this.panel.addEventListener("click", (event) => this.handleClick(event));
      anchor.before(this.panel);
    }

    const cohort = papers.filter((_, index) => visibility[index].shouldShow);
    const roleMatches = cohort.filter((paper) => this.matchesRole(paper));
    const groups = [
      ...authorProfile
        .summarize(roleMatches, (paper) =>
          paper.year ? [[paper.year, paper.year]] : [],
        )
        .sort((a, b) => b.key.localeCompare(a.key))
        .map((group) => ({ ...group, type: "year" })),
      ...authorProfile
        .summarize(roleMatches, (paper) => paper.coauthors)
        .filter((group) => group.papers.length >= 2)
        .slice(0, 6)
        .map((group) => ({ ...group, type: "coauthor" })),
      ...authorProfile
        .summarize(roleMatches, (paper) => paper.benchmarks)
        .filter((group) => group.papers.length > 1)
        .slice(0, 5)
        .map((group) => ({ ...group, type: "benchmark" })),
      ...authorProfile
        .summarize(roleMatches, (paper) =>
          Array.from(paper.phrases, (phrase) => [phrase, phrase]),
        )
        .filter((group) => group.papers.length > 1)
        .slice(0, 5)
        .map((group) => ({ ...group, type: "topic" })),
    ];
    const selected = groups.find(
      ({ key, type }) =>
        key === this.selectedGroup?.key && type === this.selectedGroup?.type,
    );
    this.selectedGroup = selected || null;
    const visible = new Set(selected?.papers || roleMatches);
    visibility.forEach((item, index) => {
      item.shouldShow = visible.has(papers[index]);
    });
    this.render({
      allPreprints: authorProfile.allPreprints(
        visibility.map(({ entry }) => entry),
        this.isDblp,
      ),
      papers,
      cohort,
      groups,
      visible,
      language,
    });
  }

  matchesRole(paper) {
    return this.role === "all" || paper.position === this.role;
  }

  handleClick(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const { action, value } = button.dataset;
    if (action === "expand") {
      scholar.profileExpansion?.toggle();
      return;
    }
    if (action === "role") {
      this.role = value;
      this.selectedGroup = null;
    } else {
      this.selectedGroup =
        this.selectedGroup?.type === action && this.selectedGroup.key === value
          ? null
          : { type: action, key: value };
    }
    this.onChange();
  }

  render({ allPreprints, papers, cohort, groups, visible, language }) {
    const t = (key, params) => onlyccfaI18n.t(language, key, params);
    const roles = {
      all: cohort.length,
      first: 0,
      other: 0,
      unknown: 0,
    };
    cohort.forEach((paper) => {
      roles[paper.position] += 1;
    });
    const firstFilteredOut =
      this.role === "first" && !roles.first
        ? papers.filter((paper) => this.matchesRole(paper)).length
        : 0;
    const expansion =
      !this.isDblp &&
      typeof scholar !== "undefined" &&
      scholar.profileExpansion;
    const stats = authorProfile.profileStats(visible);
    const signature = JSON.stringify([
      stats,
      expansion?.status,
      allPreprints,
      language,
      papers.length,
      visible.size,
      firstFilteredOut,
      roles,
      this.role,
      groups.map(({ key, name, papers, type }) => [
        key,
        name,
        papers.length,
        type,
      ]),
      this.selectedGroup?.type,
      this.selectedGroup?.key,
    ]);
    if (signature === this.signature) return;
    this.signature = signature;

    const focused = this.panel.contains(document.activeElement)
      ? document.activeElement
      : null;
    this.panel.querySelectorAll("details").forEach((item) => {
      this.openSections.set(item.dataset.section, item.open);
    });
    const create = (tag, text) => {
      const element = document.createElement(tag);
      element.textContent = text || "";
      return element;
    };
    const button = (action, value, label, pressed) => {
      const element = create("button", label);
      element.type = "button";
      element.dataset.action = action;
      element.dataset.value = value;
      element.setAttribute("aria-pressed", String(pressed));
      return element;
    };
    const section = (key, label, content, description) => {
      const details = create("details");
      details.dataset.section = key;
      details.open =
        this.openSections.get(key) ?? (key !== "year" || content.length <= 10);
      details.append(create("summary", label));
      if (description) details.append(create("small", description));
      const actions = create("div");
      actions.className = "onlyccfa-profile-actions";
      actions.append(...content);
      details.append(actions);
      return details;
    };

    const heading = create("h2", t("profileTitle"));
    const status = create(
      "p",
      t("profileCoverage", { visible: visible.size, loaded: papers.length }),
    );
    status.setAttribute("aria-live", "polite");
    if (expansion && expansion.status !== "done") {
      if (expansion.status === "stalled")
        status.append(" · " + t("profileStalled"));
      const control = button(
        "expand",
        "",
        t(expansion.status === "running" ? "profilePause" : "profileResume"),
        false,
      );
      control.removeAttribute("aria-pressed");
      status.append(" ", control);
    }
    const roleButtons = create("div");
    roleButtons.className = "onlyccfa-profile-actions";
    const roleKeys = {
      all: "profileAll",
      first: "profileFirst",
      other: "profileOther",
      unknown: "profileUnknown",
    };
    for (const [key, count] of Object.entries(roles)) {
      roleButtons.append(
        button("role", key, `${t(roleKeys[key])} ${count}`, this.role === key),
      );
    }
    this.panel.replaceChildren(heading, status, roleButtons);
    const summary = create("div");
    summary.className = "onlyccfa-profile-stats";
    for (const [label, count] of [
      ["CCF A", stats.A],
      ["CCF B", stats.B],
      ["CCF C", stats.C],
      [t("profileFirstA"), stats.firstA],
      [t("profileRecent") + " · A", stats.recentA],
    ]) {
      const item = create("span", label + " ");
      item.append(create("strong", String(count)));
      summary.append(item);
    }
    this.panel.append(summary, create("small", t("profileScope")));
    if (allPreprints) {
      const badge = create("span", t("profilePreprintStar"));
      badge.className = "onlyccfa-profile-preprint-star";
      badge.title = t("profilePreprintStarNote", { count: papers.length });
      heading.append(" ", badge);
    }
    if (firstFilteredOut) {
      this.panel.append(
        create(
          "small",
          t("profileFirstFilteredOut", { count: firstFilteredOut }),
        ),
      );
    }
    for (const [type, label, note] of [
      ["year", "profileYears"],
      ["coauthor", "profileCoauthors"],
      ["topic", "profileTopics", "profileTopicsNote"],
      ["benchmark", "profileBenchmarks", "profileBenchmarksNote"],
    ]) {
      const matches = groups.filter((group) => group.type === type);
      if (!matches.length) continue;
      const peak = Math.max(...matches.map((group) => group.papers.length));
      this.panel.append(
        section(
          type,
          t(label),
          matches.map(({ key, name, papers }) => {
            const item = button(
              type,
              key,
              `${name} · ${papers.length}`,
              this.selectedGroup?.type === type &&
                this.selectedGroup.key === key,
            );
            if (type === "year")
              item.style.setProperty(
                "--share",
                (100 * papers.length) / peak + "%",
              );
            return item;
          }),
          note ? t(note) : "",
        ),
      );
    }
    this.panel.append(create("small", t("profileRoleNote")));
    if (focused) {
      const replacement = Array.from(
        this.panel.querySelectorAll("button, summary"),
      ).find(
        (element) =>
          element.tagName === focused.tagName &&
          (element.tagName === "SUMMARY"
            ? element.parentElement.dataset.section ===
              focused.parentElement?.dataset.section
            : element.dataset.action === focused.dataset.action &&
              element.dataset.value === focused.dataset.value),
      );
      (replacement || roleButtons.firstElementChild).focus({
        preventScroll: true,
      });
    }
  }
}
