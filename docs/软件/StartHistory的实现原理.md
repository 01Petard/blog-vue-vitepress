进场光顾Gituhb的一定会看到下面那种涨star的图，这种图到底是怎么做的呢？为什么能实时更新呢？我研究了下：

**Star History**通过动态 SVG 图片实现 GitHub Star 数量的自动追踪和趋势展示。这种方式非常轻量，不需要自己编写脚本、配置 GitHub Actions、部署后端服务，也不需要在仓库中存储历史数据。

## **1. 示例仓库的实现方式**

以下是该仓库 README 中的实际代码：

```http
## Star History

<a href="https://www.star-history.com/#twobirdsfly/Hentai-Park&amp;Date">
  <picture>
    <source media="(prefers-color-scheme: dark)"
            srcset="https://api.star-history.com/svg?repos=twobirdsfly/Hentai-Park&amp;type=Date&amp;theme=dark">
    <source media="(prefers-color-scheme: light)"
            srcset="https://api.star-history.com/svg?repos=twobirdsfly/Hentai-Park&amp;type=Date">
    <img alt="Star 数量随日期变化"
         src="https://api.star-history.com/svg?repos=twobirdsfly/Hentai-Park&amp;type=Date">
  </picture>
</a>
```

除了动态加载 Star 趋势图，它还通过 `picture` 和 `prefers-color-scheme` 实现了浅色、深色主题的自动适配。

<a href="https://www.star-history.com/#twobirdsfly/Hentai-Park&amp;Date">
  <picture>
    <source media="(prefers-color-scheme: dark)"
            srcset="https://api.star-history.com/svg?repos=twobirdsfly/Hentai-Park&amp;type=Date&amp;theme=dark">
    <source media="(prefers-color-scheme: light)"
            srcset="https://api.star-history.com/svg?repos=twobirdsfly/Hentai-Park&amp;type=Date">
    <img alt="Star 数量随日期变化"
         src="https://api.star-history.com/svg?repos=twobirdsfly/Hentai-Park&amp;type=Date">
  </picture>
</a>

## **2. 自动追踪的底层原理**

Star History 的服务端会获取 GitHub 的历史 Star 数据，计算累计数量，并生成 SVG 图片。其后端采用 Hono、TypeScript、D3.js 等技术。

> https://github.com/star-history/star-history/blob/main/README.md

值得注意的是，**2026 年 9 月 GitHub 已经推出专门的 Star 历史查询 API**，Star History 也已经完成了适配。

> https://www.star-history.com/blog/new-github-star-history-api

现在可以直接调用：

```shell
curl -H "Accept: application/vnd.github+json" \
  "https://api.github.com/repos/twobirdsfly/Hentai-Park/stargazers/history"
```

返回的数据结构类似：

```json
[
  {
    "week": 1754784000,
    "total": 19,
    "days": [0, 12, 7, 0, 0, 0, 0]
  }
]
```

其中：

| 字段    | 含义                       |
| ------- | -------------------------- |
| `week`  | 当周起始时间戳             |
| `total` | 当周 Star 数量             |
| `days`  | 从周日开始的每日 Star 数量 |

公开仓库支持无鉴权查询，并且能够追溯至仓库创建所在周。因此，即使一个仓库之前没有接入 Star History，现在接入也能获取已有的历史数据。

> https://docs.github.com/en/rest/activity/starring

## **3. 如何在自己的仓库中使用**

例如，你的 `01Petard/E-Hentai-Fetcher` 仓库，只需要在 README.md 末尾添加以下代码即可。

### **方案一：最简 Markdown 版本**

```markdown
## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Date)](https://www.star-history.com/#01Petard/E-Hentai-Fetcher&Date)
```

### **方案二：支持深浅色主题（推荐）**

```http
## Star History

<a href="https://www.star-history.com/#01Petard/E-Hentai-Fetcher&Date">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Date&theme=dark"
    />
    <source
      media="(prefers-color-scheme: light)"
      srcset="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Date"
    />
    <img
      alt="Star History Chart"
      src="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Date"
    />
  </picture>
</a>
```

### **方案三：多个仓库的 Star 趋势对比**

还可以通过逗号分隔仓库名称，在一张图中展示多个项目的增长趋势，适合放在 GitHub 个人主页 README 中。

```markdown
## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=01Petard/RepoTime,01Petard/FocusMask,01Petard/PageSentinel&type=Date)](https://www.star-history.com/#01Petard/RepoTime&01Petard/FocusMask&01Petard/PageSentinel&Date)
```

## **4. 在线生成 README 代码**

## **Star History 代码生成器**

```http
## Star History（Date — 实际日期）

<a href="https://www.star-history.com/#01Petard/E-Hentai-Fetcher&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Date" />
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Date" />
  </picture>
</a>
```

```http
## Star History（Timeline — 相对时间线）

<a href="https://www.star-history.com/#01Petard/E-Hentai-Fetcher&Timeline">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Timeline&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Timeline" />
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=01Petard/E-Hentai-Fetcher&type=Timeline" />
  </picture>
</a>
```

## **5. 是否需要额外维护？**

| 项目                          | 是否需要 |
| ----------------------------- | -------- |
| 安装项目依赖                  | 否       |
| 配置 GitHub Actions           | 否       |
| 配置 GitHub Token（公开仓库） | 否       |
| 部署后端服务                  | 否       |
| 定时更新 README               | 否       |
| 自行存储历史数据              | 否       |
| 依赖第三方服务                | 是       |
| 自动更新图表                  | 是       |

需要注意，自动更新不等于严格实时更新。Star History 服务端和 GitHub 图片代理均可能存在缓存，因此新增 Star 后不一定立即反映在图表上。

本次已核实原仓库的 README 源码及 Star History 的最新 API 机制，未对你的仓库进行任何修改。

## **6. 官方项目地址**

- 官方网站：[star-history.com](https://www.star-history.com/?utm_source=chatgpt.com)
- 开源仓库：[star-history/star-history](https://github.com/star-history/star-history?utm_source=chatgpt.com)
- GitHub 官方接口：[REST API — Starring](https://docs.github.com/en/rest/activity/starring?utm_source=chatgpt.com)