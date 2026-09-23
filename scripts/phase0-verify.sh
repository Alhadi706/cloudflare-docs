#!/bin/bash
# ──────────────────────────────────────────────────────────────────────────────
# PHASE 0 Verification Script
# Tests that frozen systems return 403 and active systems are ready
# ──────────────────────────────────────────────────────────────────────────────

set -e

BASE_URL="${BASE_URL:-http://localhost:3000}"
OWNER_EMAIL="${OWNER_EMAIL:-alhadiasd@gmail.com}"
OWNER_PASSWORD="${OWNER_PASSWORD:-}"
DEV_PORTAL_ENABLED="${DEV_PORTAL_ENABLED:-1}"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "PHASE 0 — Verification Test Suite"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ─ Test 1: Google OAuth Start should return 403 ─────────────────────────────
echo "[TEST 1] Google OAuth Start (/api/auth/google/owner/start)"
RESPONSE=$(curl -s -X POST "$BASE_URL/api/auth/google/owner/start" \
  -H "Content-Type: application/json" \
  -w "\n%{http_code}")
HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "403" ]; then
  echo "✅ PASS: Returns 403 Forbidden"
  echo "   Message: $(echo "$BODY" | jq -r '.detail // "N/A"' 2>/dev/null)"
else
  echo "❌ FAIL: Expected 403, got $HTTP_CODE"
  echo "   Response: $BODY"
fi
echo ""

# ─ Test 2: Google OAuth Callback should return 403 ──────────────────────────
echo "[TEST 2] Google OAuth Callback (/api/auth/google/owner/callback)"
RESPONSE=$(curl -s -X GET "$BASE_URL/api/auth/google/owner/callback" \
  -w "\n%{http_code}")
HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "403" ]; then
  echo "✅ PASS: Returns 403 Forbidden"
  echo "   Message: $(echo "$BODY" | jq -r '.detail // "N/A"' 2>/dev/null)"
else
  echo "❌ FAIL: Expected 403, got $HTTP_CODE"
fi
echo ""

# ─ Test 3: Device Activation should return 403 ───────────────────────────────
echo "[TEST 3] Device Activation (/api/auth/device-activate)"
RESPONSE=$(curl -s -X POST "$BASE_URL/api/auth/device-activate" \
  -H "Content-Type: application/json" \
  -d '{}' \
  -w "\n%{http_code}")
HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "403" ]; then
  echo "✅ PASS: Returns 403 Forbidden"
  echo "   Message: $(echo "$BODY" | jq -r '.detail // "N/A"' 2>/dev/null)"
else
  echo "❌ FAIL: Expected 403, got $HTTP_CODE"
fi
echo ""

# ─ Test 4: Open Registration should return 403 ───────────────────────────────
echo "[TEST 4] Open Registration (/api/auth/register)"
RESPONSE=$(curl -s -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"full_name": "Test", "email": "test@example.com"}' \
  -w "\n%{http_code}")
HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "403" ]; then
  echo "✅ PASS: Returns 403 Forbidden"
  echo "   Message: $(echo "$BODY" | jq -r '.detail // "N/A"' 2>/dev/null)"
else
  echo "❌ FAIL: Expected 403, got $HTTP_CODE"
fi
echo ""

# ─ Test 5: Dev Quick Login should return 200 if DEV_PORTAL_ENABLED=1 ────────
echo "[TEST 5] Dev Quick Login (/api/auth/dev-quick-login)"
RESPONSE=$(curl -s -X POST "$BASE_URL/api/auth/dev-quick-login" \
  -H "Content-Type: application/json" \
  -w "\n%{http_code}")
HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$DEV_PORTAL_ENABLED" = "1" ]; then
  if [ "$HTTP_CODE" = "200" ]; then
    echo "✅ PASS: Returns 200 OK (dev portal enabled)"
    echo "   Token issued: $(echo "$BODY" | jq -r '.token' 2>/dev/null | head -c 20)..."
  else
    echo "❌ FAIL: Expected 200 (dev enabled), got $HTTP_CODE"
  fi
else
  if [ "$HTTP_CODE" = "403" ]; then
    echo "✅ PASS: Returns 403 Forbidden (dev portal disabled)"
  else
    echo "⚠️  WARNING: Expected 403 (dev disabled), got $HTTP_CODE"
  fi
fi
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Verification Complete"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
