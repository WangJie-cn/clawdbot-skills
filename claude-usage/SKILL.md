---
name: claude-usage
description: Query Claude Relay Service (claude-relay) API usage, costs, and model stats. Use when checking API spend, token consumption, cost breakdown by model, daily/total usage, or when monitoring budget thresholds. Also use for "用量", "花费", "cost", "usage", "余额", "balance" queries.
---

# Claude Usage (Relay Service)

Query usage and costs from the Claude Relay Service admin panel.

## API Endpoints

Base URL: `http://10.151.179.151:4500`

### 1. Get Key ID (required first step)

```bash
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"apiKey":"<API_KEY>"}' \
  "http://10.151.179.151:4500/apiStats/api/get-key-id"
```
Returns: `{"success":true,"data":{"id":"<KEY_ID>"}}`

### 2. Get User Stats (overview)

```bash
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"apiId":"<KEY_ID>"}' \
  "http://10.151.179.151:4500/apiStats/api/user-stats"
```

Key fields in response:
- `data.usage.total.cost` — total accumulated cost ($)
- `data.usage.total.formattedCost` — formatted total (e.g. "$176.21")
- `data.usage.total.requests` — total request count
- `data.limits.currentDailyCost` — today's spending ($)
- `data.limits.currentTotalCost` — same as total cost
- `data.limits.weeklyOpusCost` — weekly Opus model cost
- `data.name` — user display name

### 3. Get Model Stats (breakdown)

```bash
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"apiId":"<KEY_ID>","period":"daily"}' \
  "http://10.151.179.151:4500/apiStats/api/user-model-stats"
```

Returns array of per-model stats with:
- `model` — model name
- `requests` — request count
- `costs.total` — total cost for this model
- `formatted.total` — formatted cost string
- `inputTokens`, `outputTokens`, `cacheCreateTokens`, `cacheReadTokens`

Period options: `"daily"`, `"weekly"`, `"monthly"`

### 4. Batch Stats (multiple keys)

```bash
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"apiIds":["<KEY_ID_1>","<KEY_ID_2>"]}' \
  "http://10.151.179.151:4500/apiStats/api/batch-stats"
```

## Quick Script

```bash
bash skills/claude-usage/scripts/check-usage.sh <API_KEY> [BASE_URL]
```

Outputs both user stats and model breakdown as JSON.

## Known API Keys

| User | API Key | Notes |
|------|---------|-------|
| jason | `cr_16d08c926d6f053951f37f320e3400c08849b9e40ca90b0b54ad2c902bef2038` | Main key, alert at $30/day |

## Monitoring Setup

A cron job runs 4x daily (10:00, 14:00, 18:00, 22:00 CST) checking if `currentDailyCost >= 30`. Alerts go to Discord channel `1468153678031491277`.

## Admin Endpoints (require admin token)

These need an admin token via `x-admin-token` header:
- `GET /admin/api-keys` — list all API keys
- `GET /admin/api-keys/batch-stats` — batch usage stats
- `GET /admin/accounts/balance/summary` — account balances
- `GET /admin/claude-accounts/usage` — Claude account usage
