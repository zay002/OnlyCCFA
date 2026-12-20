# OnlyCCFA 隐私权政策

# OnlyCCFA Privacy Policy

OnlyCCFA 是一个用于深度筛选 Google 学术结果、显示论文来源等级并导出文献条目的浏览器扩展。本隐私权政策说明扩展会读取哪些页面内容、如何使用这些内容，以及是否会共享数据。

OnlyCCFA is a browser extension that deep-filters Google Scholar results, displays publication-rank badges and exports bibliography items. This Privacy Policy explains what page content the extension reads, how that content is used, and whether any data is shared.

## 收集的信息 / Information processed

OnlyCCFA 会在受支持的网站中读取当前页面上已经显示的论文标题、作者、年份、期刊或会议名称等搜索结果文本。

OnlyCCFA reads paper titles, authors, years, journal names, conference names, result links and rank badges that are already visible on supported search-result pages.

学术主页透视在浏览器内使用 Google Scholar 或 DBLP 作者主页已加载的作者姓名、公开作者链接和论文标题计算筛选结果。此功能在本地运行，筛选状态只在当前页面保留。

Author profile insights use public author names, profile links and titles from records already loaded on Google Scholar or DBLP profiles. This feature runs locally in the browser and keeps its filter state on the current page.

Supported sites include dblp, Google Scholar, Connected Papers, Semantic Scholar and Web of Science.

## 使用方式 / How the information is used

OnlyCCFA 使用这些页面文本在本地匹配 CCF、SCI/JCR、中科院、EI、中文核心和方向 TOP 标签，并根据用户选择筛选 Google 学术结果。用户主动点击深度筛选时，OnlyCCFA 会顺序请求后续 Google 学术结果页，并把结果合并到当前页面的本地结果池。用户主动导出 BibTeX 时，OnlyCCFA 会优先请求对应 Google 学术结果的原生引用页面和 BibTeX 链接；如果 Google 学术不可用，才会用 DOI、arXiv ID 或严格标题匹配请求 Crossref / arXiv 的公开引用接口。为了让 Zotero Connector 只看到用户当前筛选后的结果，OnlyCCFA 会把被筛掉的 Google 学术结果临时移出页面结果容器；这不会向 Zotero 或 OnlyCCFA 服务器发送任何数据。

OnlyCCFA uses this page text locally to match CCF, SCI/JCR, CAS, EI, Chinese core journal and field TOP badges, then filters Google Scholar results according to the user's settings. When the user explicitly starts deep filtering, OnlyCCFA requests later Google Scholar result pages and merges them into a local result pool on the current page. When the user explicitly exports BibTeX, OnlyCCFA first requests the corresponding Google Scholar citation page and BibTeX link; if Google Scholar is unavailable, it may request Crossref or arXiv public citation endpoints by DOI, arXiv ID or strict title match. To let Zotero Connector see only the user's currently filtered results, OnlyCCFA temporarily moves filtered-out Google Scholar results out of the result container. This does not send data to Zotero or to an OnlyCCFA server.

## 数据共享 / Data sharing

OnlyCCFA 不收集、出售、出租或上传个人数据到 OnlyCCFA 自有服务器。

OnlyCCFA does not collect, sell, rent or upload personal data to any OnlyCCFA-owned server.

When local page text is not enough to identify a paper source, OnlyCCFA may request the dblp search API with paper title and author keywords to find the publication venue. Clicking Find publication on a Google Scholar preprint also sends its title and first-author surname to dblp to identify a possible published version. Year and coauthor groups are computed locally.

打开 Google 学术公开作者主页时，插件自动分批加载后续论文，优先使用原生按钮，缺少按钮时请求同一作者的后续页面。可随时在作者面板暂停。

On public Google Scholar author profiles, OnlyCCFA automatically loads more records in batches using the site’s control or, when absent, subsequent pages for the same profile. You can pause in the profile panel.

在 Google 学术预印本旁点击“查正式版”时，插件会将论文标题和首位作者姓氏发送至 dblp 查询正式发表候选记录。年份和合作者分组在本地计算。

如果 Google 学术无法提供 BibTeX，且用户主动点击 BibTeX 导出，OnlyCCFA 可能会把 DOI 或论文标题发送到 `api.crossref.org`，或把 arXiv ID 发送到 `export.arxiv.org`，仅用于获取公开 BibTeX 引用数据。

If Google Scholar cannot provide BibTeX and the user explicitly clicks BibTeX export, OnlyCCFA may send a DOI or paper title to `api.crossref.org`, or an arXiv ID to `export.arxiv.org`, only to retrieve public BibTeX citation data.

## 存储 / Storage

OnlyCCFA may store your filter preferences, such as the language, default rank, selected source badges, deep-filter batch size and whether unmatched results should be hidden, in the browser's local site storage. These preferences remain on your device.

OnlyCCFA may cache dblp lookup results in the browser's local storage to reduce repeated requests. Cached entries are stored locally in your browser and expire automatically.

## Contact

For privacy questions, please open an issue at:

https://github.com/zay002/OnlyCCFA/issues
