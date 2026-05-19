---
name: trae-cloudsway-proxy
description: 通过 Trae 企业版 API 获取 CloudSway Claude API 凭据，搭建中转代理供 Claude Code 使用
---

# Trae CloudSway 代理搭建指南

利用 Trae 企业版账号获取 CloudSway Claude API 的 endpoint 和密钥，搭建本地中转代理，让 Claude Code 或其他工具直接调用 Claude API。

## 前置条件

- Trae 企业版账号 + CLI 登录令牌（`trae-lt-` 开头）
- Node.js 运行环境
- 可选：mitmproxy（用于抓取运行时凭据）

---

## 第一步：获取 Trae CLI 登录令牌

1. 登录 [Trae 企业控制台](https://console.enterprise.trae.cn/)
2. 进入 **个人信息** > **访问令牌**
3. 点击 **生成登录令牌**，复制 `trae-lt-xxx` 格式的令牌

---

## 第二步：通过 API 提取 CloudSway 凭据

### 2.1 获取 JWT

```bash
curl -s -X POST https://api.enterprise.trae.cn/cloudide/api/v3/trae/oauth/ExchangeToken \
  -H "Content-Type: application/json" \
  -d '{"RefreshToken":"<你的trae-lt-令牌>"}' > /tmp/trae_jwt.json

JWT=$(python3 -c "import json; print(json.load(open('/tmp/trae_jwt.json'))['Data']['Token'])")
```

### 2.2 获取模型配置列表（含 CloudSway 端点和密钥）

```bash
curl -s -X POST https://api.enterprise.trae.cn/api/ide/v1/cli/get_config_list \
  -H "Authorization: Cloud-IDE-JWT $JWT" \
  -H "Content-Type: application/json" \
  -H "X-App-Id: 7b3f9dc2-8a4e-5c6d-2f1b-9e4a3c5b7df0" \
  -H "X-Ide-Version-Code: 20260206" \
  -d '{"function":"chat"}' > /tmp/trae_models.json
```

### 2.3 提取 Claude 模型的 base_url 和 ak

```bash
python3 -c "
import json
data = json.load(open('/tmp/trae_models.json'))
for m in data.get('config_info_list', []):
    cn = m['config_name']
    if 'claude' in cn.lower() or 'maas' in cn.lower():
        d = m.get('model_detail_list', [{}])[0]
        cc = d.get('custom_config', {})
        print(f\"Model: {m.get('display_config',{}).get('display_name', cn)}\")
        print(f\"  config_name: {cn}\")
        print(f\"  base_url: {cc.get('base_url', 'N/A')}\")
        print(f\"  ak (encrypted): {cc.get('ak', 'N/A')}\")
        print(f\"  provider: {d.get('provider', 'N/A')}\")
        print(f\"  status: {cc.get('status', 'N/A')}\")
        print()
"
```

输出示例：
```
Model: Claude-4.1-Opus
  config_name: claude-opus-4-1-20250805
  base_url: https://genaiapi.cloudsway.net/ewLDiyClvbNshvRy
  ak (encrypted): 0W849F0dOhruD/oRQWERkqXzP7Tjqz3NUlOy1EoAK4soJvY/bDPeijo5jpJN6bJA
  provider: anthropic
  status: True
```

> **注意**：`ak` 是加密的，不能直接用。需要通过第三步抓包获取运行时的实际 API Key。

---

## 第三步：通过 mitmproxy 抓取运行时 API Key

`ak` 字段是加密的，traecli 运行时会解密为实际的 `X-Api-Key`。需要用 mitmproxy 抓包获取。

### 3.1 安装 Trae CLI 和 mitmproxy

```bash
# 安装 traecli
sh -c "$(curl -L https://trae.cn/trae-cli/install.sh)"

# 安装 mitmproxy
pip3 install mitmproxy
```

### 3.2 创建抓包脚本

```bash
cat > /tmp/mitm_capture.py << 'SCRIPT'
import json
from mitmproxy import http
def request(flow):
    if 'genaiapi' in flow.request.pretty_url:
        print("=" * 80)
        print(">> %s %s" % (flow.request.method, flow.request.pretty_url))
        for k, v in flow.request.headers.items():
            print("   %s: %s" % (k, v))
def response(flow):
    if 'genaiapi' in flow.request.pretty_url:
        print("<< Status: %s" % flow.response.status_code)
SCRIPT
```

### 3.3 信任 mitmproxy CA 证书

**Linux：**
```bash
# mitmproxy CA 会自动放在 ~/.mitmproxy/mitmproxy-ca-cert.pem
# Linux 上 Go 程序会读 SSL_CERT_FILE 环境变量
```

**macOS：**
```bash
# 需要将 CA 添加到系统信任（需要管理员密码）
sudo security add-trusted-cert -d -r trustRoot \
  -k /Library/Keychains/System.keychain ~/.mitmproxy/mitmproxy-ca-cert.pem
```

### 3.4 抓包

```bash
# 终端1：启动代理
mitmdump -p 9999 --ssl-insecure -s /tmp/mitm_capture.py 2>&1 | tee /tmp/mitm_output.log

# 终端2：通过代理运行 traecli
HTTPS_PROXY=http://127.0.0.1:9999 \
HTTP_PROXY=http://127.0.0.1:9999 \
SSL_CERT_FILE=~/.mitmproxy/mitmproxy-ca-cert.pem \
TRAECLI_PERSONAL_ACCESS_TOKEN="<你的trae-lt-令牌>" \
traecli -p "say hi"
```

### 3.5 提取关键信息

从 `/tmp/mitm_output.log` 中找到发往 `genaiapi.cloudsway.net` 的请求：

```bash
grep -E "genaiapi|X-Api-Key|Authorization|Bearer" /tmp/mitm_output.log
```

需要记录的信息：
- **完整 URL**：如 `https://genaiapi.cloudsway.net/ewLDiyClvbNshvRy/v1/messages`
- **X-Api-Key**：如 `0Ew2Yw2ibbXYCjXH5Yfu`

> **重要发现**：CloudSway 网关只接受 `X-Api-Key` header 认证。
> 如果同时发送 `Authorization: Bearer` header 会导致 401 错误。
> 这是 traecli Linux 版的已知 bug——它会多发一个 Bearer token。

---

## 第四步：验证 API 可用性

```bash
curl -s -X POST \
  "https://genaiapi.cloudsway.net/<路径前缀>/v1/messages" \
  -H "X-Api-Key: <你的API Key>" \
  -H "Anthropic-Version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{"model":"claude-opus-4-1-20250805","max_tokens":50,"messages":[{"role":"user","content":"hi"}]}'
```

成功应返回类似：
```json
{"role":"assistant","content":[{"type":"text","text":"Hi!"}],"model":"MaaS_Cl_Opus_4.6_20260205",...}
```

---

## 第五步：搭建中转代理

Claude Code 会发送 `anthropic-beta`、`Authorization: Bearer`、`context_management` 等 CloudSway 不支持的 header 和字段，需要一个代理来清洗请求。

### 5.1 创建代理脚本

创建 `cloudsway-proxy.js`：

```javascript
const http = require('http');
const https = require('https');

const TARGET = 'https://genaiapi.cloudsway.net';
const PATH_PREFIX = '/<你的路径前缀>';       // 如 /ewLDiyClvbNshvRy
const API_KEY = '<你的X-Api-Key>';           // 如 0Ew2Yw2ibbXYCjXH5Yfu
const PORT = 4501;

// 只允许标准 Anthropic Messages API 字段
const ALLOWED_FIELDS = new Set([
  'model', 'messages', 'max_tokens', 'system', 'temperature',
  'top_p', 'top_k', 'stop_sequences', 'stream', 'metadata',
  'tools', 'tool_choice', 'thinking'
]);

http.createServer((req, res) => {
  let body = [];
  req.on('data', c => body.push(c));
  req.on('end', () => {
    let data = Buffer.concat(body);

    // 过滤非标准字段
    try {
      const json = JSON.parse(data.toString());
      const filtered = {};
      for (const key of Object.keys(json)) {
        if (ALLOWED_FIELDS.has(key)) {
          filtered[key] = json[key];
        } else {
          console.log(`[strip] removed field: ${key}`);
        }
      }
      data = Buffer.from(JSON.stringify(filtered));
    } catch (e) {}

    const url = new URL(PATH_PREFIX + req.url, TARGET);
    const opts = {
      hostname: url.hostname,
      port: 443,
      path: url.pathname + url.search,
      method: req.method,
      headers: {
        'content-type': 'application/json',
        'x-api-key': API_KEY,
        'anthropic-version': '2023-06-01',
      }
    };
    const proxy = https.request(opts, (pres) => {
      res.writeHead(pres.statusCode, pres.headers);
      pres.pipe(res);
    });
    proxy.on('error', e => {
      res.writeHead(502);
      res.end(JSON.stringify({error: e.message}));
    });
    proxy.end(data);
  });
}).listen(PORT, '0.0.0.0', () => console.log('CloudSway proxy on port ' + PORT));
```

### 5.2 设为 systemd 服务（Linux）

```bash
cat > ~/.config/systemd/user/cloudsway-proxy.service << EOF
[Unit]
Description=CloudSway API Proxy for Claude Code
After=network.target

[Service]
ExecStart=$(which node) $(realpath cloudsway-proxy.js)
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
EOF

systemctl --user daemon-reload
systemctl --user enable cloudsway-proxy
systemctl --user start cloudsway-proxy
```

### 5.3 macOS 后台运行（launchd 或 nohup）

```bash
nohup node cloudsway-proxy.js > /tmp/cloudsway-proxy.log 2>&1 &
```

---

## 第六步：配置 Claude Code

```bash
export ANTHROPIC_BASE_URL="http://<代理机器IP>:4501"
export ANTHROPIC_AUTH_TOKEN="<你的X-Api-Key>"
```

写入 shell 配置文件持久化：
```bash
# Linux
echo 'export ANTHROPIC_BASE_URL="http://<代理机器IP>:4501"' >> ~/.bashrc
echo 'export ANTHROPIC_AUTH_TOKEN="<你的X-Api-Key>"' >> ~/.bashrc

# macOS
echo 'export ANTHROPIC_BASE_URL="http://<代理机器IP>:4501"' >> ~/.zshrc
echo 'export ANTHROPIC_AUTH_TOKEN="<你的X-Api-Key>"' >> ~/.zshrc
```

---

## API 调用链路总结

```
Claude Code
  │
  ├─ 发送请求（含 anthropic-beta、context_management 等额外字段）
  │
  ▼
本地代理 (cloudsway-proxy.js:4501)
  │
  ├─ 剥掉 Authorization: Bearer header
  ├─ 剥掉 anthropic-beta header
  ├─ 过滤 request body 中非标准字段
  ├─ 添加 X-Api-Key header
  ├─ 添加 Anthropic-Version header
  │
  ▼
CloudSway 网关 (genaiapi.cloudsway.net)
  │
  ▼
Anthropic Claude API
```

## Trae 企业版 API 参考

| API | 用途 |
|-----|------|
| `POST /cloudide/api/v3/trae/oauth/ExchangeToken` | RefreshToken → JWT |
| `POST /cloudide/api/v3/trae/GetUserInfo` | 获取用户/企业信息 |
| `POST /api/ide/v1/cli/get_config_list` | 获取模型列表（含 base_url、ak） |
| `POST /api/ide/v1/check_custom_model_quota` | 检查模型配额 |

所有 API 的 base URL 为 `https://api.enterprise.trae.cn`。

## 已知问题

1. **traecli Linux 401**：traecli 在 Linux 上会多发 `Authorization: Bearer` header，CloudSway 不接受导致 401。Mac 版无此问题。中转代理已解决。
2. **CloudSway 不支持 beta 功能**：`anthropic-beta` header 和 `context_management` 等字段会导致 400 错误。代理会自动剥掉。
3. **ak 是加密的**：配置中的 `ak` 字段不能直接用作 API Key，需要通过 mitmproxy 抓包获取运行时解密后的 `X-Api-Key`。
