---
name: jason-pc
description: Jason PC (MacBook) 基础设施配置 — SSH 连接、服务清单、远程执��模式。其他 skill 需要访问 jason PC 时引用此配置。
---

# Jason PC 基础设施配置

Jason 的 MacBook，运行多个本地服务，通过 SSH 从开发机访问。

## 连接方式

```
SSH: ssh -i ~/.ssh/id_ed25519 jason@100.115.48.124
用户: jason
IP: 100.115.48.124 (Tailscale 内网)
```

## 运行的服务

| 服务 | 端口 | 说明 |
|------|------|------|
| Outline 知识库 | localhost:3002 | 仅本机可访问 API |
| Outline 公网 | 64.186.229.68:51822 | 通过 VPS 反代暴露 |

## 远程执行模��

jason PC 上的服务只监听 localhost，从开发机访问需要 SSH 执行：

```bash
# 模式 1: 简单命令
ssh -i ~/.ssh/id_ed25519 jason@100.115.48.124 'curl -s http://localhost:3002/api/...'

# 模式 2: 传文件 + 执行脚本
scp -i ~/.ssh/id_ed25519 /tmp/local_file jason@100.115.48.124:/tmp/remote_file
ssh -i ~/.ssh/id_ed25519 jason@100.115.48.124 'python3 /tmp/remote_script.py'

# 模式 3: 复杂 Python（heredoc）
ssh -i ~/.ssh/id_ed25519 jason@100.115.48.124 'python3 << "EOF"
import requests
# ...
EOF'
```

## Outline API 凭据

```
API Base: http://localhost:3002/api  (jason 本机)
Token: ol_api_sVN9XTGHbwwo6buMezXc4retJzgPhF2ZGOrnjy
公网链接前缀: http://64.186.229.68:51822
```

## Collections 清单

| Collection | ID | 用途 |
|------------|---|------|
| 🔥 GitHub 热门项目 | `c0cfb043-7a19-477f-9d6f-7b78ed27e225` | GitHub 趋势 |
| 🛠️ Skill Set | `d995b154-8887-4048-9c9b-849ec25f38a2` | 工具文档、技术方案 |
| 📋 任务看板 | `76191e1c-13b5-4987-9983-a466d2383ca2` | 任务追踪 |
| 💰 商业变现 | `fb9646ab-fd51-4c38-9a8d-360d416e2a92` | 商业相关 |
| 📚 学习笔记 | `72f78ce2-5ee4-4968-8f06-cb455c5337ce` | 学习计划、读书笔记 |
| LangGraph 飞轮编排 | `29ab7804-5d7c-4412-a6cf-7b6a95e032e0` | LangGraph |
| 缠论测试闭环 | `ff0d06e7-a2f2-4d1c-b283-528e60784100` | 缠论 |

## 文件传输路径

```
收件箱: /Users/wangjie8/Documents/llm-wiki/inbox/
临时目录: /tmp/
```

## 注意事项

- VPN 内网 `10.8.0.5` 不一定通，优先用 Tailscale IP `100.115.48.124` + SSH
- API 只能从 jason 本机 localhost 访问，不能从远程直连 3002 端口
- 给用户的链接用公网地址 `http://64.186.229.68:51822`
