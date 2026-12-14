<h1 align="center">
  <img src="./onlyccfa_logo.png" width="48" height="48" alt="OnlyCCFA logo" valign="middle">
  OnlyCCFA
</h1>

<p align="center">
  <a href="https://github.com/zay002/OnlyCCFA">
    <img alt="OnlyCCFA version" src="https://img.shields.io/badge/OnlyCCFA-v0.8.5.2-EA4AAA?logo=github&logoColor=%23EA4AAA">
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

OnlyCCFA 把论文来源标签、作者主页分析和文献整理工具放进学术网站。检索时按 CCF 和其他来源筛论文，进入作者主页后只看一作、排除合作者，再把选中的结果导出为 BibTeX。

## 现有功能

- **只看一作**。在 Google Scholar 和 DBLP 作者主页按首位署名筛论文，支持姓名缩写，并可叠加 CCF 筛选。
- **排除高频合作者**。点击合作者姓名隐藏共同署名的论文，再次点击恢复，查看剩余论文和研究线索。
- **研究线索与 Benchmark**。聚合标题中重复出现的主题短语，标记可识别的 Benchmark 或数据集名称，点击分组查看对应论文。
- **预印本大神**。作者主页已加载至少 **3 篇**论文且全部被识别为预印本时显示。判断覆盖筛选前的全部已加载条目，加载到正式发表论文后会自动移除标签。
- **多来源标签与筛选**。展示 CCF A/B/C、CORE/ICORE、JCR、中科院分区、SCI、EI、TH-CPL、中文核心、SWJTU 目录、方向 TOP，以及公开作者身份标签。Google Scholar、Semantic Scholar 和 IEEE Xplore 支持侧边筛选面板。
- **深度筛选与文献整理**。Google Scholar 支持分批继续加载检索结果、按引用数重排当前结果、单篇或批量导出 BibTeX，并让 Zotero Connector 获取筛选后的搜索结果。

主页分析基于当前已加载的条目。点击网站的加载更多后，筛选与统计随之更新。一作采用首位署名口径，共一与通讯信息可在论文原文中查看。研究线索与 Benchmark 分组使用标题中的文字。

## 功能展示

### 作者主页

![一作筛选与预印本大神标签的功能示意](./img/demo-author-profile.svg)

_功能示意图，使用示例作者和论文数据。_

打开 Google Scholar 或 DBLP 作者主页，点击「只看一作」，再按需要组合 CCF 等标签或排除合作者。面板会显示当前可见数和已加载总数。

### 检索与整理

| 组合来源标签筛论文                                                                               | 分批深度筛选                                                                                              |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| <img src="./img/demo-advanced-source-filters.png" alt="组合 CCF 和其他来源筛选条件" width="420"> | <img src="./img/demo-deep-filter-workflow.png" alt="Google Scholar 分批加载与深度筛选结果池" width="420"> |

| 方向 TOP 与中文科研标签                                                                   | Zotero 与 BibTeX                                                                                         |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| <img src="./img/demo-field-top-venues.png" alt="方向 TOP 与中文科研标签展示" width="420"> | <img src="./img/demo-zotero-filtered-connector.png" alt="Zotero Connector 获取筛选后的论文" width="420"> |

## 安装

从 Chrome Web Store 安装商店版本，后续通过浏览器自动更新。[Chrome Web Store](https://chromewebstore.google.com/detail/onlyccfa/cgbjdimlhdcjinagiacapnkmhpjkeabh)

当前 GitHub 版本为 **0.8.5.2**，包含上述作者主页功能。下载 ZIP 并解压，在 `chrome://extensions` 开启开发者模式，点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。[下载 0.8.5.2](https://github.com/zay002/OnlyCCFA/releases/download/v0.8.5.2/OnlyCCFA-0.8.5.2.zip)

## 数据来源

OnlyCCFA 使用可审计、可回滚的数据文件维护标签来源，包括 CCF、CORE/ICORE、JCR 2025、中科院升级版 2025、TH-CPL、中文核心、SWJTU 目录和公开作者身份名单。作者身份信号优先使用 CAS/CAE/NSFC 等官方或可复核来源，第三方页面只作为 seed。JCR 更新参考 [hitfyd/ShowJCR](https://github.com/hitfyd/ShowJCR)，CORE/ICORE 采集方式参考 [benkeks/icore-ranks](https://github.com/benkeks/icore-ranks)。

所有标签都是检索辅助信息，不替代学校、学院、基金或期刊会议官方标准。

## 隐私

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
