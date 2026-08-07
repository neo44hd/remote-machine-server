#!/bin/bash

# Warp Remote Client Validation Script
set -e

echo "🔧 Warp Remote Client - Integration Validation"
echo "=================================================="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Utility function to test endpoint
test_endpoint() {
  local method=$1
  local endpoint=$2
  local data=$3
  local expected_code=$4
  local token=$5

  echo -n "Testing $method $endpoint... "

  if [ -z "$token" ]; then
    if [ -z "$data" ]; then
      response=$(curl -s -w "\n%{http_code}" -X $method "http://localhost:3333$endpoint")
    else
      response=$(curl -s -w "\n%{http_code}" -X $method "http://localhost:3333$endpoint" \
        -H "Content-Type: application/json" \
        -d "$data")
    fi
  else
    if [ -z "$data" ]; then
      response=$(curl -s -w "\n%{http_code}" -X $method "http://localhost:3333$endpoint" \
        -H "Authorization: Bearer $token")
    else
      response=$(curl -s -w "\n%{http_code}" -X $method "http://localhost:3333$endpoint" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $token" \
        -d "$data")
    fi
  fi

  http_code=$(echo "$response" | tail -n 1)
  body=$(echo "$response" | head -n -1)

  if [ "$http_code" == "$expected_code" ]; then
    echo -e "${GREEN}✓ HTTP $http_code${NC}"
    TESTS_PASSED=$((TESTS_PASSED + 1))
  else
    echo -e "${RED}✗ HTTP $http_code (expected $expected_code)${NC}"
    echo "  Response: $body"
    TESTS_FAILED=$((TESTS_FAILED + 1))
  fi
}

# Start server if not running
echo "🚀 Starting server..."
if lsof -Pi :3333 -sTCP:LISTEN -t >/dev/null 2>&1 ; then
  echo "   Server already running on port 3333"
else
  echo "   Launching npm start in background..."
  cd "$(dirname "$0")/.."
  npm start > /tmp/warp-server.log 2>&1 &
  SERVER_PID=$!
  echo "   Waiting for server to start..."
  sleep 3

  if ! lsof -Pi :3333 -sTCP:LISTEN -t >/dev/null 2>&1 ; then
    echo -e "${RED}✗ Server failed to start${NC}"
    cat /tmp/warp-server.log | tail -20
    exit 1
  fi
fi

echo ""
echo "📝 Running Tests..."
echo "==================="
echo ""

# 1. Health Check
test_endpoint "GET" "/health" "" "200"

# 2. API Info
test_endpoint "GET" "/api" "" "200"

# 3. Warp Status (public)
test_endpoint "GET" "/warp/status" "" "200"

# 4. Terminal Session Creation (protected)
test_endpoint "POST" "/warp/terminal/session" "" "401"

# 5. Auth Login
test_endpoint "POST" "/warp/auth/login" '{"secretKey":"wrong"}' "403"

# 6. Get auth token with correct secret
echo -n "Testing auth login with correct secret... "
auth_response=$(curl -s -X POST "http://localhost:3333/warp/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"secretKey":"default-warp-secret"}')

if echo "$auth_response" | grep -q "token"; then
  AUTH_TOKEN=$(echo "$auth_response" | grep -o '"token":"[^"]*' | sed 's/"token":"//')
  echo -e "${GREEN}✓ Token obtained${NC}"
  TESTS_PASSED=$((TESTS_PASSED + 1))
else
  echo -e "${RED}✗ Failed to get token${NC}"
  echo "Response: $auth_response"
  TESTS_FAILED=$((TESTS_FAILED + 1))
  AUTH_TOKEN=""
fi

echo ""

# 7. Test protected endpoints with token
if [ ! -z "$AUTH_TOKEN" ]; then
  test_endpoint "POST" "/warp/terminal/session" "" "200" "$AUTH_TOKEN"
  test_endpoint "GET" "/warp/agents" "" "200" "$AUTH_TOKEN"
  test_endpoint "GET" "/warp/history" "" "200" "$AUTH_TOKEN"
fi

echo ""
echo "=================================================="
echo "✅ Tests Summary"
echo "=================================================="
echo -e "Passed: ${GREEN}$TESTS_PASSED${NC}"
echo -e "Failed: ${RED}$TESTS_FAILED${NC}"
echo ""

# Check database
echo "📊 Database Check"
echo "=================="
if [ -f "./src/data/warp-history.db" ]; then
  echo -e "${GREEN}✓ History database exists${NC}"
else
  echo -e "${YELLOW}⚠ History database not yet created (will be created on first session)${NC}"
fi

echo ""
echo "📍 Access Points"
echo "================="
echo "🌐 Web Terminal: http://localhost:3333/warp-terminal"
echo "📡 API Status:   http://localhost:3333/warp/status"
echo "🔑 Auth Login:   POST http://localhost:3333/warp/auth/login"
echo "📝 WebSocket:    ws://localhost:3333/warp/terminal/ws?token=<YOUR_TOKEN>"

echo ""
if [ $TESTS_FAILED -eq 0 ]; then
  echo -e "${GREEN}✅ All tests passed! Warp Remote Client is ready.${NC}"
  exit 0
else
  echo -e "${RED}❌ Some tests failed. Check the output above.${NC}"
  exit 1
fi
