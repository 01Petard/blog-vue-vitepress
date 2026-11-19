# 配置 Vercel Serverless 执行区域

修改项目中的 `vercel.json`，重新部署后生效。目前尚未修改文件或触发部署。

这个配置控制的是抓取、图片下载等 **API 函数的执行区域**；前端静态文件仍由全球 CDN 分发。如果配置了 `HTTPS_PROXY`，访问源站的最终出口还取决于代理服务器。[区域说明](https://vercel.com/docs/functions/configuring-functions/region)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["hkg1"]
}
```

| 部署位置        | 配置                          |
| --------------- | ----------------------------- |
| 香港            | `"regions": ["hkg1"]`         |
| 欧洲 · 法兰克福 | `"regions": ["fra1"]`         |
| 美国 · 华盛顿   | `"regions": ["iad1"]`         |
| 美国 · 旧金山   | `"regions": ["sfo1"]`         |
| 欧美同时部署    | `"regions": ["fra1", "iad1"]` |

Hobby 套餐可以任选一个区域；同时部署多个区域需要 Pro 或 Enterprise。[官方说明](https://vercel.com/docs/project-configuration/vercel-json#regions)















实测结果：

经过 Vercel 部署的 /api/*（12 次连续请求）

失败率 ~25%，失败时是 Vercel 边缘节点 hkg1 连不上 115.29.215.180:8565，30 秒后放弃。

从香港出口直连源站（同一台机器，不经 Vercel，10 次）

10/10 全部 200，总耗时 33–43 ms

其他确认

- POST /api/system/auth/pwd-login 经 Vercel 能到达源站（返回 {"code":"400","msg":"验证码已过期"}），POST 转发没问题。
- GET /api/system/user/public/info 也能到达（返回 401 JSON）。
- 源站 443 端口被 Headscale 的自签证书（CN=Axiom Headscale CA）占用，不是可用的公网 HTTPS。

所以真正的原因：不是代码、不是 CORS、也不是备案 Host 拦截（成功的响应是真实 JSON，说明 Vercel 转发时 Host 是正常的）。是 Vercel 边缘出口 → 国内裸 IP 非标端口 8565 的跨境链路概率性丢包：约 1/4 的 TCP 连接被黑洞，30 秒超时。

前端把它显示成“无法连接身份服务”，是因为 src/api/iam.ts:26-29：

signal: AbortSignal.timeout(10_000),
}).catch(() => { throw new IamError('无法连接身份服务，请检查网络后重试'); })

客户端 10 秒就先行中断，永远等不到 Vercel 的 30 秒失败，于是被翻译成“网络问题”。而登录  → public/info），失败概率累积到约 1−0.75² ≈44%——这正好对应你偶发“登录不上”、日志里有时有记录有时没有。

关于“之前可以”

这条链路本来就是概率性的，跨境路由、Vercel 出口 IP 段、运营商对高位端口的处理都会变，代码不动也会时好时坏。今天那个 regions: ["hkg1"] 的提交只影响函数区域，和 rewrite
无关，不是它引起的。你可以自己复现：

for i in $(seq 1 10); do curl -s -o /dev/null -w '%{http_code} %{time_total}\n' \
  https://ai-conductor-web.vercel.app/api/captcha/image; done

建议的处理顺序

1. 最彻底：前端静态文件交给国内网关同源托管（nginx 直接发 dist，/api 同源转发），彻底去掉跨境这一跳。登录、业务 SSE 都一起受益。
2. 继续用 Vercel：给网关配一个已备案域名 + 正规证书（现在 443 被 Headscale 占着，要拆开//域名/api/:path*。443 的跨境连通性通常比裸 IP + 高位端口稳定，也能走 CDN/统一出口重试。
3. 短期缓解（代码层）：给 iam.ts 的超时放开到 30s，对幂等 GET（验证码、用户信息）加 1–2 次重试，POST 登录失败时别直接报“网络错误”。只能把 25% 降到个位数，治标。