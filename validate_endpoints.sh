#!/bin/bash

# Brain Control Center API Validation Script
# Tests all endpoints and verifies responses

set -e

API_URL="http://localhost:3333"
PASSED=0
FAILED=0
TOTAL=0

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test function
test_endpoint() {
  local method=$1
  local endpoint=$2
  local expected_status=$3
  local description=$4
  local data=$5

  TOTAL=$((TOTAL + 1))
  
  if [ -z "$data" ]; then
    response=$(curl -s -w "\n%{http_code}" -X "$method" "$API_URL$endpoint")
  else
    response=$(curl -s -w "\n%{http_code}" -X "$method" "$API_URL$endpoint" \
      -H "Content-Type: application/json" \
      -d "$data")
  fi

  status_code=$(echo "$response" | tail -n 1)
  body=$(echo "$response" | head -n -1)

  if [ "$status_code" = "$expected_status" ]; then
    echo -e "${GREEN}✓${NC} [$method] $endpoint - $description"
    PASSED=$((PASSED + 1))
    return 0
  else
    echo -e "${RED}✗${NC} [$method] $endpoint - Expected $expected_status, got $status_code"
    echo "  Response: $body"
    FAILED=$((FAILED + 1))
    return 1
  fi
}

echo "=========================================="
echo "Brain Control Center API Validation"
echo "=========================================="
echo ""

# Check if server is running
echo "Checking if server is running..."
if ! curl -s "$API_URL/health" > /dev/null 2>&1; then
  echo -e "${RED}✗ Server is not running!${NC}"
  echo "Start the server with: npm start"
  exit 1
fi
echo -e "${GREEN}✓ Server is running${NC}"
echo ""

# Health & System Endpoints
echo "Testing Health & System Endpoints..."
test_endpoint "GET" "/health" "200" "Health check"
test_endpoint "GET" "/" "200" "Root endpoint"
test_endpoint "GET" "/api" "200" "API documentation"
echo ""

# Dashboard Endpoints
echo "Testing Dashboard Endpoints..."
test_endpoint "GET" "/api/dashboard/health" "200" "Dashboard health"
test_endpoint "GET" "/api/dashboard/status" "200" "Service status"
test_endpoint "GET" "/api/dashboard/widgets" "200" "Widgets"
test_endpoint "GET" "/api/dashboard/commands" "200" "Dashboard commands"
test_endpoint "GET" "/api/dashboard/services" "200" "Services"
test_endpoint "GET" "/api/dashboard/statistics" "200" "Statistics"
echo ""

# Command List Endpoints
echo "Testing Command Endpoints..."
test_endpoint "GET" "/api/command/list" "200" "List all commands"
test_endpoint "GET" "/api/command/list?service=ollama" "200" "List ollama commands"
test_endpoint "GET" "/api/command/list?category=system" "200" "List system commands"
test_endpoint "GET" "/api/command/stats/all" "200" "Command statistics"
echo ""

# Command Details
echo "Testing Command Details..."
test_endpoint "GET" "/api/command/system_status" "200" "Get system_status command"
test_endpoint "GET" "/api/command/system_disk_usage" "200" "Get system_disk_usage command"
test_endpoint "GET" "/api/command/nonexistent_command" "404" "Get nonexistent command"
echo ""

# Command Execution & Validation
echo "Testing Command Execution..."
test_endpoint "POST" "/api/command/validate" "200" "Validate command" \
  '{"commandId": "system_status"}'
test_endpoint "POST" "/api/command/execute" "200" "Execute system_status" \
  '{"commandId": "system_status"}'
test_endpoint "GET" "/api/command/history" "200" "Get command history"
test_endpoint "GET" "/api/command/history?limit=10" "200" "Get history with limit"
echo ""

# Error Cases
echo "Testing Error Cases..."
test_endpoint "GET" "/nonexistent" "404" "Nonexistent endpoint"
test_endpoint "POST" "/api/command/execute" "400" "Execute without commandId" \
  '{}'
echo ""

# Results
echo "=========================================="
echo "Test Results"
echo "=========================================="
echo -e "Total:  $TOTAL"
echo -e "${GREEN}Passed: $PASSED${NC}"
if [ $FAILED -gt 0 ]; then
  echo -e "${RED}Failed: $FAILED${NC}"
else
  echo -e "${GREEN}Failed: $FAILED${NC}"
fi
echo ""

if [ $FAILED -eq 0 ]; then
  echo -e "${GREEN}✓ All tests passed!${NC} 🎉"
  exit 0
else
  echo -e "${RED}✗ Some tests failed${NC}"
  exit 1
fi
