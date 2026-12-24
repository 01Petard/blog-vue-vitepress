# 代码港湾
VitePress 1.6.4 + Vue 3 + pnpm 11

- docs/ 保存知识库文章与静态资源。
- [docs/.vitepress/](docs/.vitepress/AGENTS.md) 定义站点、主题和全文 RSS。
- [scripts/](scripts/AGENTS.md) 校验 RSS 并提供备忘录脚本。
- .github/workflows/deploy.yml 使用完整 Git 历史构建并发布 Pages，每日刷新 RSS。

运行 `pnpm build` 构建站点。RSS 根据 Git 首次提交日期补齐缺失日期。
