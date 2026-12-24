# dnsglobe 使用指南

## 1. 工具介绍

[dnsglobe](https://github.com/514-labs/dnsglobe) 是一个使用 Rust 编写的全球 DNS 解析传播检测工具，提供终端交互界面（TUI）和单次查询模式（CLI）。它并行查询内置的 34 个公共 DNS 解析器，比较不同服务器的解析结果，并通过世界地图或 3D 地球展示解析一致性。

可以将其理解为 DNSChecker、What's My DNS 的终端版本，适合域名配置、服务器迁移、CDN 部署、证书验证和 DNS 故障排查等场景。

- GitHub：https://github.com/514-labs/dnsglobe
- 官方演示：https://github.com/514-labs/dnsglobe/blob/main/demo/demo.gif
- 开源协议：MIT

## 2. 安装

### macOS / Linux（Homebrew）

```bash
brew install 514-labs/tap/dnsglobe
```

更新：

```bash
brew upgrade dnsglobe
```

### 其他安装方式

```bash
# Rust Cargo
cargo install dnsglobe

# Arch Linux（源码构建）
yay -S dnsglobe

# Arch Linux（预编译版本）
yay -S dnsglobe-bin

# Nix
nix run github:514-labs/dnsglobe
```

也可以从 [GitHub Releases](https://github.com/514-labs/dnsglobe/releases) 下载对应平台的预编译二进制文件。

## 3. 核心功能

| 功能 | 说明 |
| --- | --- |
| 多 DNS 并行查询 | 同时查询内置的 34 个公共 DNS 解析器 |
| 传播一致性检测 | 比较解析结果，标记与多数结果不一致的解析器 |
| 持续监测 | 每 30 秒重新查询，直至传播一致性达到 100% |
| 地图可视化 | 支持平面世界地图和旋转的 3D 地球 |
| 响应延迟检测 | 展示 DNS 查询的往返耗时（RTT） |
| TTL 检测 | 展示记录剩余 TTL 和缓存过期倒计时 |
| 多种记录类型 | 支持 A、AAAA、CNAME、MX、NS、TXT、SOA |
| ECS 查询 | 携带指定客户端子网信息，辅助检查 GeoDNS 和 CDN 分流 |
| 自定义解析器 | 通过 TOML 配置添加或替换内置 DNS 服务器 |
| 单次查询 | 无需进入 TUI，输出查询结果后退出，适用于脚本和 CI/CD |
| Anycast 节点识别 | 对支持识别的解析器展示实际响应节点的位置 |

## 4. 基本用法

### 4.1 交互式查询

```bash
# 启动后手动输入域名
dnsglobe

# 直接查询域名并持续监测（默认 A 记录）
dnsglobe example.com

# 查询指定记录类型
dnsglobe example.com TXT
```

进入界面后，可以通过 Tab 切换记录类型，通过 Enter 开始查询和持续监测。

### 4.2 查询不同 DNS 记录

| 记录类型 | 命令 | 用途 |
| --- | --- | --- |
| A | `dnsglobe example.com A` | IPv4 地址 |
| AAAA | `dnsglobe example.com AAAA` | IPv6 地址 |
| CNAME | `dnsglobe example.com CNAME` | 域名别名 |
| MX | `dnsglobe example.com MX` | 邮件服务器 |
| NS | `dnsglobe example.com NS` | 权威 DNS 服务器 |
| TXT | `dnsglobe example.com TXT` | 域名验证、SPF 等文本记录 |
| SOA | `dnsglobe example.com SOA` | DNS 区域管理信息 |

### 4.3 单次查询

```bash
dnsglobe --once example.com A
```

直接输出结果并退出，不进入交互界面，适合自动化脚本。

### 4.4 切换可视化模式

```bash
# 平面地图
dnsglobe example.com --view map

# 3D 地球
dnsglobe example.com --view globe

# 根据终端宽度自动选择（默认）
dnsglobe example.com --view auto
```

自动模式下，终端宽度达到 157 列时显示平面地图，131～156 列时显示 3D 地球，更窄时主要展示表格。

### 4.5 ECS 客户端子网查询

```bash
# 指定客户端子网
dnsglobe example.com --ecs 203.0.113.0/24

# 单次检测多个客户端子网
dnsglobe --once example.com --ecs 203.0.113.0/24,198.51.100.0/24
```

ECS（EDNS Client Subnet）允许在 DNS 请求中携带客户端子网信息，用于检查支持 ECS 的 GeoDNS 或 CDN 是否针对不同网络返回不同结果。交互模式下可通过 `Ctrl + N` 切换子网。

以上 CIDR 为文档保留示例网段，实际使用时应替换为目标客户端网段。不支持或忽略 ECS 的解析器会标记为 `NO ECS`，不计入相应子网的传播一致性比例。

## 5. 查询结果说明

| 字段 / 状态 | 含义 |
| --- | --- |
| Propagation | 与多数解析结果一致的解析器比例 |
| Resolver | DNS 解析器名称及地址 |
| Loc | 解析器位置；带箭头的代码表示识别出的实际响应节点 |
| RTT / Ping | DNS 请求往返耗时 |
| TTL | DNS 记录剩余生存时间 |
| Expiry | 缓存过期倒计时 |
| Answer | 实际返回的 DNS 记录 |
| 绿色 / ✓ | 与多数解析结果一致 |
| 紫红色 / ≠ | 与多数解析结果不一致 |
| 红色 | 查询错误 |
| 黄色 | 查询进行中 |

工具会对存在共同记录的答案进行分组，减少轮询 DNS 导致的误判。

## 6. 常用快捷键

| 快捷键 | 功能 |
| --- | --- |
| Enter | 开始查询并持续监测 |
| Tab / Shift + Tab | 切换 DNS 记录类型 |
| Ctrl + R | 暂停或恢复监测 |
| Ctrl + O | 切换平面地图和 3D 地球 |
| Ctrl + S | 切换表格排序方式 |
| Ctrl + N | 切换已配置的 ECS 客户端子网 |
| Ctrl + U | 清空域名 |
| ↑ / ↓、Page Up / Page Down | 移动解析器列表选中项 |
| + | 临时添加解析器 |
| Ctrl + X | 临时删除选中的解析器 |
| Esc / Ctrl + C | 退出程序 |

## 7. 自定义 DNS 解析器

创建配置文件：

```bash
mkdir -p ~/.config/dnsglobe
nano ~/.config/dnsglobe/config.toml
```

示例配置：

```toml
# false：追加解析器；true：替换内置解析器
replace = false
view = "auto"

[[resolvers]]
name = "AliDNS"
ip = "223.5.5.5"
location = "CN"

[[resolvers]]
name = "Tencent DNSPod"
ip = "119.29.29.29"
location = "CN"

[[resolvers]]
name = "114 DNS"
ip = "114.114.114.114"
location = "CN"
```

`name` 和 `ip` 为必填字段，`location`、`lat`、`lon` 为可选字段。解析器通过 53 端口查询；如需标注地图位置，应同时配置 `lat` 和 `lon`。示例中的服务器可能已包含于内置列表，可按需去重。

重新启动工具即可加载配置。也可以指定其他配置文件：

```bash
DNSGLOBE_CONFIG=./config.toml dnsglobe example.com
```

## 8. 实际使用场景

| 场景 | 命令 |
| --- | --- |
| 服务器迁移后检查 IP | `dnsglobe example.com A` |
| 检查自定义域名绑定 | `dnsglobe www.example.com CNAME` |
| 更换 DNS 托管服务商 | `dnsglobe example.com NS` |
| ACME DNS-01 证书验证 | `dnsglobe _acme-challenge.example.com TXT` |
| 邮箱服务器配置 | `dnsglobe example.com MX` |
| 部署流水线查询 | `dnsglobe --once example.com A` |

## 9. 注意事项

- 传播一致性达到 100% 仅表示参与统计的解析器结果一致，不代表结果一定正确，也不保证所有全球用户均已获得新记录。
- dnsglobe 从本机直接请求公共 DNS 解析器，而非通过 34 台分布式探测节点发起请求。Anycast 解析器可能由距离本机较近的节点响应。
- CDN、GeoDNS、轮询 DNS 返回不同地址可能是正常行为，不应仅凭一致性比例判断故障。
- 网络环境、DNS 端口限制及解析器访问策略可能影响查询结果。
- dnsglobe 适合多解析器对比和传播监测；深入分析 DNS 委派链、权威服务器及协议细节时，仍可配合 `dig` 使用。

---

参考：[dnsglobe 官方 README](https://github.com/514-labs/dnsglobe/blob/main/README.md)。本文根据官方文档整理，未实际执行安装或查询命令。
