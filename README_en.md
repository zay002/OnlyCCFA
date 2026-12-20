<h1 align="center">
  <img src="./onlyccfa_logo.png" width="48" height="48" alt="OnlyCCFA logo" valign="middle">
  OnlyCCFA
</h1>

<p align="center">
  <a href="https://github.com/zay002/OnlyCCFA">
    <img alt="OnlyCCFA version" src="https://img.shields.io/badge/OnlyCCFA-v0.9.0-EA4AAA?logo=github&logoColor=%23EA4AAA">
  </a>
  <a href="https://chromewebstore.google.com/detail/onlyccfa/cgbjdimlhdcjinagiacapnkmhpjkeabh">
    <img alt="Chrome Web Store" src="https://img.shields.io/badge/Chrome%20Web%20Store-OnlyCCFA-4285F4?logo=googlechrome&logoColor=white">
  </a>
</p>

<p align="center">
  <img alt="Chrome Web Store user trend" src="./assets/cws-users.svg">
</p>

<p align="center">
  <a href="./README.md">中文</a> | English
</p>

OnlyCCFA brings venue badges, author profile insights and bibliography tools into academic websites. Filter papers by CCF and other sources, inspect first-author papers and research topics, then export your selection as BibTeX.

## Why OnlyCCFA exists

**Our long-term goal is to accelerate the evolution of the academic system and expose deceptive practices by academic brokers.**

When someone claims a paper was accepted at a top conference or lists it as a first-author publication, readers should be able to check the claim. OnlyCCFA helps them trace a preprint to a possible published version and compare the venue and author list with the original paper.

Rankings, publication counts and coauthorship patterns alone cannot establish misconduct. Check the underlying records before drawing conclusions.

## Features

### New in 0.9.0

- **Automatic loading**. Google Scholar author profiles load additional records in batches. Pause or resume in the profile panel. Counts reflect loaded records. Loading stops on a timeout or verification challenge.
- **Author profiles**. Google Scholar and DBLP show CCF A/B/C, first-author A and CCF A counts for the current and previous four calendar years for the filtered records. Select a year or frequent coauthor to filter. Select again to clear. Author lists can be truncated and abbreviations can be ambiguous.
- **Find publication**. On Google Scholar preprints, look up a potential publication on DBLP by title and first-author surname. Check the linked candidate before citing it. The original record and BibTeX stay unchanged.
- **Annual citations and deduplication**. Sort by citations divided by calendar years since publication, including the publication year. Unknown years sort last. Deep search keeps the first match by URL, DOI, arXiv ID or long title and first author.

### More features

- **First-author filtering**. On Google Scholar and DBLP author profiles, keep papers where the profile owner is listed first. Matching supports abbreviated names and works with CCF filters.
- **Research topics and benchmarks**. Explore recurring phrases in paper titles and filter by recognized benchmark or dataset names.
- **Preprint superstar**. A profile receives this badge when it has at least **3 loaded papers** and all are identified as preprints. The rule uses every loaded record before filtering. Loading a formally published paper removes the badge.
- **Multiple badge sources and filters**. View CCF A/B/C, CORE/ICORE, JCR, CAS, SCI, EI, TH-CPL, Chinese core journals, SWJTU lists, field TOP and public research-identity badges. Google Scholar, Semantic Scholar and IEEE Xplore include a side panel for combined filters.
- **Deep filtering and bibliography tools**. On Google Scholar, continue loading search results in batches, sort current results by citation count, export single or multiple BibTeX entries, and pass filtered search results to Zotero Connector.

Profile insights cover currently loaded records. Loading more papers updates the filters and counts. First-author filtering uses the first author in the list. Consult the paper for joint first and corresponding authorship. Topic and benchmark groups use text from paper titles.

## Preview

### Author profiles

![OnlyCCFA first-author filter and Preprint superstar badge on a Google Scholar profile](./img/demo-author-profile.png)

_Screenshot for reference only._

Open a Google Scholar or DBLP author profile and select “First author only.” Combine it with CCF filters. The panel shows both the visible count and the total loaded count.

### Search and bibliography tools

| Combine source filters                                                                                     | Deep filtering in batches                                                                                |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| <img src="./img/demo-advanced-source-filters.png" alt="Combined CCF and other source filters" width="420"> | <img src="./img/demo-deep-filter-workflow.png" alt="Google Scholar deep-filter result pool" width="420"> |

| Field TOP and Chinese research badges                                                               | Zotero and BibTeX                                                                                            |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| <img src="./img/demo-field-top-venues.png" alt="Field TOP and Chinese research badges" width="420"> | <img src="./img/demo-zotero-filtered-connector.png" alt="Zotero Connector with filtered papers" width="420"> |

## Install

Install the store version for automatic browser updates. [Chrome Web Store](https://chromewebstore.google.com/detail/onlyccfa/cgbjdimlhdcjinagiacapnkmhpjkeabh)

[Download OnlyCCFA 0.9.0](https://github.com/zay002/OnlyCCFA/releases/download/v0.9.0/OnlyCCFA-0.9.0.zip) or build from source with `npm run package`. Extract the ZIP in `dist/` and load the folder at `chrome://extensions` in Developer mode. [Published releases](https://github.com/zay002/OnlyCCFA/releases)

## Data

OnlyCCFA keeps its badge data auditable and easy to revert, including CCF, CORE/ICORE, JCR 2025, CAS upgraded partition 2025, TH-CPL, Chinese core journals, SWJTU-derived lists and public author-identity lists. Author identity signals prefer official or reproducible CAS/CAE/NSFC-style sources; third-party pages are used only as seeds. The JCR refresh was informed by [hitfyd/ShowJCR](https://github.com/hitfyd/ShowJCR), and CORE/ICORE collection was informed by [benkeks/icore-ranks](https://github.com/benkeks/icore-ranks).

Badges are search aids, not final academic judgments. Always follow the official standard required by your school, lab, funder or venue.

## Privacy

Automatic loading requests additional records from Google Scholar. Selecting **Find publication** sends the paper title and first author’s surname to DBLP.

OnlyCCFA runs locally in the browser. It does not require an account and does not collect search history. Language, filter preferences and panel position are stored in browser local storage. Batch BibTeX export contacts public metadata sources such as Crossref, arXiv, Google Scholar or Semantic Scholar only after the user starts the export.

## Contributing and Credits

Issues and pull requests are welcome. For data fixes, please include official links, version dates or other reproducible sources whenever possible.

OnlyCCFA is maintained by [Zhaoyang Li](https://github.com/zay002) and grew from [CCFrank / CCFrank4dblp](https://github.com/WenyanLiu/CCFrank4dblp). Thanks to Wenyan Liu, the CCFrank contributors, and everyone who has reported data fixes and matching edge cases.

## Contributors

<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%">
        <a href="https://github.com/zay002">
          <img src="https://avatars.githubusercontent.com/zay002?s=100" width="100px;" alt="Zhaoyang Li"/>
          <br />
          <sub><b>Zhaoyang Li</b></sub>
        </a>
        <br />
        Code, documentation, tests, maintenance
      </td>
      <td align="center" valign="top" width="14.28%">
        <a href="https://github.com/dongyangli-del">
          <img src="https://avatars.githubusercontent.com/dongyangli-del?s=100" width="100px;" alt="dongyangli-del"/>
          <br />
          <sub><b>dongyangli-del</b></sub>
        </a>
        <br />
        Filter panel, TH-CPL badges, tests
      </td>
    </tr>
  </tbody>
</table>

## License

OnlyCCFA is released under the MIT License. Original CCFrank copyright notices are retained. OnlyCCFA modifications are copyright 2026 Zhaoyang Li.
