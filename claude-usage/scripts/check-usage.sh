#!/bin/bash
# Check Claude Relay Service API usage
# Usage: ./check-usage.sh <api-key> [base-url]
#
# Examples:
#   ./check-usage.sh cr_xxx
#   ./check-usage.sh cr_xxx http://10.151.179.151:4500

API_KEY="${1:?Usage: $0 <api-key> [base-url]}"
BASE_URL="${2:-http://10.151.179.151:4500}"

# Step 1: Get key ID
KEY_ID=$(curl -s --max-time 10 -X POST \
  -H "Content-Type: application/json" \
  -d "{\"apiKey\":\"${API_KEY}\"}" \
  "${BASE_URL}/apiStats/api/get-key-id" | python3 -c "import json,sys; print(json.load(sys.stdin)['data']['id'])" 2>/dev/null)

if [ -z "$KEY_ID" ]; then
  echo '{"error": "Failed to get key ID. Check API key and base URL."}'
  exit 1
fi

# Step 2: Get user stats
echo "=== USER_STATS ==="
curl -s --max-time 10 -X POST \
  -H "Content-Type: application/json" \
  -d "{\"apiId\":\"${KEY_ID}\"}" \
  "${BASE_URL}/apiStats/api/user-stats"

echo ""
echo "=== MODEL_STATS ==="
# Step 3: Get model breakdown
curl -s --max-time 10 -X POST \
  -H "Content-Type: application/json" \
  -d "{\"apiId\":\"${KEY_ID}\",\"period\":\"daily\"}" \
  "${BASE_URL}/apiStats/api/user-model-stats"
