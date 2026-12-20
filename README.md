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
  中文 | <a href="./README_en.md">English</a>
</p>

OnlyCCFA 把论文来源标签、作者主页分析和文献整理工具放进学术网站。检索时按 CCF 和其他来源筛论文，进入作者主页后只看一作、查看研究线索，再把选中的结果导出为 BibTeX。

## 为什么做 OnlyCCFA

**OnlyCCFA 的最终目标是加速现有学术体系的进化，打假学术掮客。**

一篇号称“顶会录用”的论文，能否查到正式发表记录？一份简历里列出的“一作”，和论文原文的署名是否一致？我们希望每个人都能方便地核对这些说法。OnlyCCFA 帮助读者从预印本找到可能的正式版本，再对照原文查证发表渠道、作者顺序和贡献声明。

论文等级、发文数量和合作关系只能提供核查线索，单凭这些信息无法认定学术不端。

## 现有功能

### 0.9.0 新增

- **自动展开**。打开 Google Scholar 公开作者主页后，插件逐批加载论文。可在「学术主页透视」暂停或继续。统计仅覆盖已加载条目，页面无响应或出现验证时会停止。
- **作者画像**。Google Scholar 和 DBLP 作者主页显示当前筛选结果的 CCF A/B/C、一作 A 和近五个自然年的 A 类论文数。点击年份或高频合作者筛选，再次点击取消。作者列表可能截断，姓名缩写可能重名。
- **查正式版**。在 Google Scholar 预印本旁点击按钮，按标题和首位作者姓氏查询 DBLP。唯一匹配的候选链接供核对，不改变原条目或 BibTeX。仅含 arXiv 下载链接的正式论文不再因此标成预印本。
- **年均引用排序与去重**。引用次数除以从发表年到今年的自然年数，缺年份的排最后。深度加载按链接、DOI、arXiv 编号或长标题与首位作者去重，保留先出现的条目。

### 其他功能

- **只看一作**。在 Google Scholar 和 DBLP 作者主页按首位署名筛论文，支持姓名缩写，并可叠加 CCF 筛选。
- **研究线索与 Benchmark**。聚合标题中重复出现的主题短语，标记可识别的 Benchmark 或数据集名称，点击分组查看对应论文。
- **预印本大神**。作者主页已加载至少 **3 篇**论文且全部被识别为预印本时显示。判断覆盖筛选前的全部已加载条目，加载到正式发表论文后会自动移除标签。
- **多来源标签与筛选**。展示 CCF A/B/C、CORE/ICORE、JCR、中科院分区、SCI、EI、TH-CPL、中文核心、SWJTU 目录、方向 TOP，以及公开作者身份标签。Google Scholar、Semantic Scholar 和 IEEE Xplore 支持侧边筛选面板。
- **深度筛选与文献整理**。Google Scholar 支持分批继续加载检索结果、按引用数重排当前结果、单篇或批量导出 BibTeX，并让 Zotero Connector 获取筛选后的搜索结果。

主页分析基于当前已加载的条目。每加载一批论文，筛选与统计都会随之更新。一作采用首位署名口径，共一与通讯信息可在论文原文中查看。研究线索与 Benchmark 分组使用标题中的文字。

## 功能展示

### 作者主页

![Google Scholar 作者主页上的 OnlyCCFA 一作筛选与预印本大神标签](./img/demo-author-profile.png)

_截图仅供参考。_

打开 Google Scholar 或 DBLP 作者主页，点击「只看一作」，再按需要组合 CCF 等标签。面板会显示当前可见数和已加载总数。

### 检索与整理

| 组合来源标签筛论文                                                                               | 分批深度筛选                                                                                              |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| <img src="./img/demo-advanced-source-filters.png" alt="组合 CCF 和其他来源筛选条件" width="420"> | <img src="./img/demo-deep-filter-workflow.png" alt="Google Scholar 分批加载与深度筛选结果池" width="420"> |

| 方向 TOP 与中文科研标签                                                                   | Zotero 与 BibTeX                                                                                         |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| <img src="./img/demo-field-top-venues.png" alt="方向 TOP 与中文科研标签展示" width="420"> | <img src="./img/demo-zotero-filtered-connector.png" alt="Zotero Connector 获取筛选后的论文" width="420"> |

## 安装

从 Chrome Web Store 安装商店版本，后续通过浏览器自动更新。[Chrome Web Store](https://chromewebstore.google.com/detail/onlyccfa/cgbjdimlhdcjinagiacapnkmhpjkeabh)

[下载 OnlyCCFA 0.9.0](https://github.com/zay002/OnlyCCFA/releases/download/v0.9.0/OnlyCCFA-0.9.0.zip)。本地构建 可运行 `npm run package`，解压 `dist/` 下的 ZIP，在 `chrome://extensions` 开启开发者模式并加载解压目录。[已发布版本](https://github.com/zay002/OnlyCCFA/releases)

## 数据来源

OnlyCCFA 使用可审计、可回滚的数据文件维护标签来源，包括 CCF、CORE/ICORE、JCR 2025、中科院升级版 2025、TH-CPL、中文核心、SWJTU 目录和公开作者身份名单。作者身份信号优先使用 CAS/CAE/NSFC 等官方或可复核来源，第三方页面只作为 seed。JCR 更新参考 [hitfyd/ShowJCR](https://github.com/hitfyd/ShowJCR)，CORE/ICORE 采集方式参考 [benkeks/icore-ranks](https://github.com/benkeks/icore-ranks)。

所有标签都是检索辅助信息，不替代学校、学院、基金或期刊会议官方标准。

## 隐私

自动展开会向 Google 学术请求后续论文。点击「查正式版」时，插件会将论文标题和首位作者的姓氏发送给 DBLP。

OnlyCCFA 在浏览器本地运行，不需要登录，不收集个人检索记录。语言、筛选偏好和面板位置保存在本地存储中。批量 BibTeX 导出只会在用户主动触发时访问 Crossref、arXiv、Google Scholar 或 Semantic Scholar 等公开元数据入口。

## 贡献与致谢

欢迎通过 issue 或 pull request 提交数据修正、误匹配样例和功能改进。数据贡献请尽量附上官方链接、版本日期或可复核来源。

OnlyCCFA 由 [Zhaoyang Li](https://github.com/zay002) 维护，基于 [CCFrank / CCFrank4dblp](https://github.com/WenyanLiu/CCFrank4dblp) 发展而来。感谢 Wenyan Liu、CCFrank 贡献者，以及所有提供数据修正和测试样例的用户。

## 贡献者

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

OnlyCCFA 使用 MIT License 发布, copyright 2026 Zhaoyang Li。
