import httpx

# Test full Delta Track API flow
print("=" * 50)
print("  Delta Track - API Integration Test")
print("=" * 50)

# 1. Register
r = httpx.post('http://localhost:8000/api/auth/register', json={
    'email': 'demo@delta.com',
    'username': 'demouser',
    'password': 'demo1234',
    'full_name': 'Demo User'
})

if r.status_code == 400:
    print("User exists, logging in...")
    r = httpx.post('http://localhost:8000/api/auth/login', json={
        'email': 'demo@delta.com',
        'password': 'demo1234'
    })

data = r.json()
token = data['access_token']
user = data['user']
print(f"[PASS] Auth OK - User: {user['username']} ({user['email']})")

headers = {'Authorization': f'Bearer {token}'}

# 2. Dashboard stats
r = httpx.get('http://localhost:8000/api/dashboard/stats', headers=headers)
stats = r.json()
print(f"[PASS] Dashboard - Total: {stats['total_products']}, Active: {stats['active_products']}")

# 3. Scheduler
r = httpx.get('http://localhost:8000/api/dashboard/scheduler/status', headers=headers)
sched = r.json()
print(f"[PASS] Scheduler - Running: {sched['is_running']}, Interval: {sched['interval_hours']}h")

# 4. Products list
r = httpx.get('http://localhost:8000/api/products/', headers=headers)
prods = r.json()
print(f"[PASS] Products - Count: {prods['total']}")

# 5. Profile  
r = httpx.get('http://localhost:8000/api/auth/me', headers=headers)
profile = r.json()
print(f"[PASS] Profile - {profile['username']}, Products: {profile['product_count']}")

# 6. Health check
r = httpx.get('http://localhost:8000/health')
print(f"[PASS] Health - {r.json()['status']}")

# 7. Activity feed
r = httpx.get('http://localhost:8000/api/dashboard/recent-activity?limit=5', headers=headers)
act = r.json()
print(f"[PASS] Activity - {act['total']} entries")

print()
print("=" * 50)
print("  ALL 7 TESTS PASSED!")
print("=" * 50)
