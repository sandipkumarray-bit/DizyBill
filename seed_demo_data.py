"""
DigiBill demo-data seeder.

Calls the live backend (http://localhost:5050) to populate every table:
  Users (Shopkeeper + Supplier), Suppliers, Products, Bills + BillItems,
  Payments (cash + OTP-verified, UPI), Sales + SaleItems,
  SupplierLinks (Pending + Active), Notifications,
  LedgerLocks (pending + locked), Digital invoices (IsDigital bills).

Re-run safe: it skips users that already exist (409) and continues.
"""
from __future__ import annotations
import random
import sys
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import urllib.request
import urllib.error
import json

API = "http://localhost:5050/api"
HEADERS_JSON = {"Content-Type": "application/json"}


# ───────── HTTP helpers ─────────
def _req(method: str, path: str, *, token: Optional[str] = None, body: Any = None) -> Any:
    url = f"{API}{path}"
    data = None
    headers = dict(HEADERS_JSON)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if body is not None:
        data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        try:
            parsed = json.loads(raw)
        except Exception:
            parsed = {"raw": raw}
        return {"_status": e.code, **(parsed if isinstance(parsed, dict) else {"body": parsed})}


def post(path, token=None, body=None): return _req("POST", path, token=token, body=body)
def get(path, token=None):             return _req("GET", path, token=token)
def put(path, token=None, body=None):  return _req("PUT", path, token=token, body=body)
def delete(path, token=None):          return _req("DELETE", path, token=token)


def data_of(r):
    if r is None: return None
    if isinstance(r, dict) and "data" in r: return r["data"]
    return r


# ───────── Auth ─────────
def register_or_login(name, email, phone, shop, role) -> str:
    body = {
        "name": name, "email": email, "phoneNumber": phone,
        "password": "Demo@1234", "shopName": shop, "role": role
    }
    r = post("/auth/register", body=body)
    if isinstance(r, dict) and r.get("_status") == 409:
        # exists → login
        r = post("/auth/login", body={"emailOrPhone": email, "password": "Demo@1234"})
    if isinstance(r, dict) and r.get("success") and r.get("data", {}).get("token"):
        return r["data"]["token"]
    print(f"  ! auth failed for {email}:", r); sys.exit(1)


def login(email, password="Demo@1234") -> str:
    r = post("/auth/login", body={"emailOrPhone": email, "password": password})
    if not isinstance(r, dict) or not r.get("success"):
        # try previously-seeded test password
        r = post("/auth/login", body={"emailOrPhone": email, "password": "Test@1234"})
    return r["data"]["token"]


# ───────── Seeders ─────────
SUPPLIER_DEFS = [
    {"name": "Reliance Rice & Atta", "contactPerson": "Mr Sharma", "phoneNumber": "9810000001",
     "email": "sharma@reliancerice.in", "category": "Staples", "address": "APMC Market, Vashi"},
    {"name": "Mumbai Beverages Pvt Ltd", "contactPerson": "Mrs Iyer", "phoneNumber": "9810000002",
     "email": "iyer@mumbev.in", "category": "Beverages", "address": "Andheri East"},
    {"name": "Patel Wholesale Mart", "contactPerson": "Mr Patel", "phoneNumber": "9810000003",
     "category": "Mixed", "address": "Dadar West"},
    {"name": "Sunrise Snacks Distributor", "contactPerson": "Mr Khan", "phoneNumber": "9810000004",
     "category": "Snacks", "address": "Kurla"},
    {"name": "Farm Direct Dairy", "contactPerson": "Mr Yadav", "phoneNumber": "9810000005",
     "category": "Dairy", "address": "Bhandup"},
]

PRODUCT_DEFS = [
    {"name": "Basmati Rice 5kg",   "sku": "RICE-5",  "category": "Staples",   "unit": "bag",  "stockQuantity": 30,  "reorderLevel": 10, "sellingPrice": 520, "lastPurchasePrice": 480},
    {"name": "Atta 10kg",          "sku": "ATTA-10", "category": "Staples",   "unit": "bag",  "stockQuantity": 22,  "reorderLevel": 8,  "sellingPrice": 460, "lastPurchasePrice": 420},
    {"name": "Sunflower Oil 5L",   "sku": "OIL-5",   "category": "Staples",   "unit": "tin",  "stockQuantity": 14,  "reorderLevel": 5,  "sellingPrice": 720, "lastPurchasePrice": 680},
    {"name": "Toor Dal 1kg",       "sku": "DAL-1",   "category": "Staples",   "unit": "kg",   "stockQuantity": 50,  "reorderLevel": 15, "sellingPrice": 145, "lastPurchasePrice": 130},
    {"name": "Salt 1kg",           "sku": "SALT-1",  "category": "Staples",   "unit": "kg",   "stockQuantity": 90,  "reorderLevel": 30, "sellingPrice": 22,  "lastPurchasePrice": 18},
    {"name": "Sugar 1kg (Demo)",   "sku": "SUG-D",   "category": "Staples",   "unit": "kg",   "stockQuantity": 4,   "reorderLevel": 10, "sellingPrice": 52,  "lastPurchasePrice": 48},  # LOW stock
    {"name": "Tea Powder 250g",    "sku": "TEA-250", "category": "Beverages", "unit": "pack", "stockQuantity": 26,  "reorderLevel": 10, "sellingPrice": 165, "lastPurchasePrice": 145},
    {"name": "Coca-Cola 2L",       "sku": "COKE-2L", "category": "Beverages", "unit": "btl",  "stockQuantity": 18,  "reorderLevel": 12, "sellingPrice": 95,  "lastPurchasePrice": 78},
    {"name": "Maggi 280g",         "sku": "MAG-280", "category": "Snacks",    "unit": "pack", "stockQuantity": 35,  "reorderLevel": 12, "sellingPrice": 65,  "lastPurchasePrice": 56},
    {"name": "Britannia Biscuits", "sku": "BIS-100", "category": "Snacks",    "unit": "pack", "stockQuantity": 60,  "reorderLevel": 20, "sellingPrice": 28,  "lastPurchasePrice": 22},
    {"name": "Amul Butter 500g",   "sku": "BUT-500", "category": "Dairy",     "unit": "pack", "stockQuantity": 8,   "reorderLevel": 10, "sellingPrice": 285, "lastPurchasePrice": 260},  # LOW
    {"name": "Lifebuoy Soap",      "sku": "SOAP-LB", "category": "Personal",  "unit": "bar",  "stockQuantity": 40,  "reorderLevel": 15, "sellingPrice": 38,  "lastPurchasePrice": 32},
]


def seed_for_shopkeeper(token, shop_label):
    print(f"\n── Seeding shopkeeper {shop_label!r} ──")

    # Suppliers ───
    existing = {s["name"]: s for s in (data_of(get("/suppliers", token)) or [])}
    suppliers = []
    for d in SUPPLIER_DEFS:
        if d["name"] in existing:
            suppliers.append(existing[d["name"]]); print(f"  supplier exists: {d['name']}"); continue
        r = post("/suppliers", token, d)
        if isinstance(r, dict) and r.get("success"):
            suppliers.append(r["data"]); print(f"  + supplier {d['name']}")
        else:
            print(f"  ! supplier failed {d['name']}:", r)

    # Products ───
    existing_p = {p["name"]: p for p in (data_of(get("/products", token)) or [])}
    products = []
    for d in PRODUCT_DEFS:
        if d["name"] in existing_p:
            products.append(existing_p[d["name"]]); print(f"  product exists: {d['name']}"); continue
        r = post("/products", token, d)
        if isinstance(r, dict) and r.get("success"):
            products.append(r["data"]); print(f"  + product {d['name']} (stock {d['stockQuantity']})")
        else:
            print(f"  ! product failed {d['name']}:", r)

    # Bills spread across last 8 months ───
    print("  seeding bills…")
    random.seed(42)
    now = datetime.now(timezone.utc)
    created_bills = []
    for offset_months in range(8, 0, -1):
        bill_date = now.replace(day=1) - timedelta(days=offset_months * 28)
        # 2-4 bills per month, varied
        for _ in range(random.randint(2, 4)):
            supplier = random.choice(suppliers)
            # Pick 1-4 random products
            pickset = random.sample(PRODUCT_DEFS, k=random.randint(1, 4))
            items = []
            for p in pickset:
                qty = random.randint(1, 8)
                unit_price = (p.get("lastPurchasePrice") or p["sellingPrice"]) * random.uniform(0.95, 1.05)
                items.append({
                    "productName": p["name"],
                    "unit": p["unit"],
                    "quantity": qty,
                    "unitPrice": round(unit_price, 2),
                })
            d = bill_date + timedelta(days=random.randint(0, 25))
            body = {
                "supplierId": supplier["id"],
                "billNumber": f"DEMO-{d:%Y%m%d}-{random.randint(100,999)}",
                "billDate": d.isoformat(),
                "dueDate": (d + timedelta(days=30)).isoformat(),
                "taxAmount": round(random.uniform(0, 80), 2),
                "discountAmount": 0,
                "notes": random.choice([None, "Bulk order", "Festive stock", "Refill", "Monthly order"]),
                "isScanned": random.random() < 0.3,
                "items": items,
            }
            r = post("/bills", token, body)
            if isinstance(r, dict) and r.get("success"):
                created_bills.append(r["data"])
    print(f"  + {len(created_bills)} bills created")

    # Payments — mark ~60% as paid (UPI verified), ~20% partial UPI, ~20% cash with OTP ───
    print("  recording payments…")
    paid_count = 0
    otp_count = 0
    for bill in created_bills:
        outstanding = float(bill["amountDue"])
        if outstanding <= 0: continue
        r_state = random.random()
        if r_state < 0.6:
            # full UPI payment
            body = {
                "billId": bill["id"],
                "amount": outstanding,
                "paymentDate": bill["billDate"],
                "paymentMethod": 1,  # UPI
                "referenceNumber": f"UPI-{random.randint(100000,999999)}",
                "notes": "Demo seed",
            }
            r = post("/payments", token, body)
            if isinstance(r, dict) and r.get("success"): paid_count += 1
        elif r_state < 0.8:
            # partial UPI
            amt = round(outstanding * random.uniform(0.3, 0.7), 2)
            r = post("/payments", token, {
                "billId": bill["id"], "amount": amt, "paymentDate": bill["billDate"],
                "paymentMethod": 1, "referenceNumber": f"UPI-{random.randint(100000,999999)}",
                "notes": "Partial settle"
            })
        else:
            # cash with OTP
            amt = round(outstanding, 2)
            r = post("/payments", token, {
                "billId": bill["id"], "amount": amt, "paymentDate": bill["billDate"],
                "paymentMethod": 0, "notes": "Cash on delivery"
            })
            if isinstance(r, dict) and r.get("success"):
                otp_count += 1
                otp_payload = r["data"]
                # verify ~half of them so we have both states
                if random.random() < 0.5 and otp_payload.get("otp"):
                    post("/payments/verify", token, {
                        "paymentId": otp_payload["otp"]["paymentId"],
                        "otp": otp_payload["otp"]["otp"],
                    })
    print(f"  + ~{paid_count} bills fully paid (UPI), {otp_count} cash w/ OTP")

    # Sales (POS) ───
    print("  recording sales (decrements stock)…")
    fresh_products = data_of(get("/products", token)) or []
    name_to_product = {p["name"]: p for p in fresh_products}
    sales_made = 0
    for _ in range(8):
        # pick 1-3 product lines with available stock
        candidates = [p for p in fresh_products if (p.get("stockQuantity") or 0) > 1]
        if not candidates: break
        picked = random.sample(candidates, k=min(len(candidates), random.randint(1, 3)))
        items = []
        for p in picked:
            qty = min(int(p["stockQuantity"]), random.randint(1, 3))
            items.append({
                "productId": p["id"],
                "productName": p["name"],
                "unit": p.get("unit"),
                "quantity": qty,
                "unitPrice": p["sellingPrice"],
            })
        r = post("/sales", token, {
            "saleDate": (now - timedelta(days=random.randint(0, 14))).isoformat(),
            "customerName": random.choice([None, "Walk-in", "Mrs Singh", "Mr Khan", "Local school"]),
            "customerPhone": random.choice([None, "9876543210"]),
            "paymentMethod": random.choice([0, 1]),
            "taxAmount": 0,
            "discountAmount": 0,
            "items": items,
        })
        if isinstance(r, dict) and r.get("success"):
            sales_made += 1
            # refresh local stock cache
            fresh_products = data_of(get("/products", token)) or []
    print(f"  + {sales_made} sales recorded")

    # Generate reminders (creates LowStock / DueReminder notifications) ───
    rem = post("/notifications/generate-reminders", token)
    if isinstance(rem, dict) and rem.get("success"):
        print(f"  + reminders generated: {rem['data']['created']}")

    return suppliers, created_bills


# ───────── Main flow ─────────
def main():
    print("Checking backend…")
    h = get("/auth/me")  # unauthenticated → 401 expected
    if h is None:
        print("Backend not reachable on http://localhost:5050"); sys.exit(1)

    # Re-use existing accounts (they were created with Test@1234 originally)
    shop_token = login("test@digibill.com", "Test@1234")
    print(f"  ✓ shopkeeper login (test@digibill.com)")
    supp_token = login("smoke-supplier@digibill.com", "Test@1234")
    print(f"  ✓ supplier   login (smoke-supplier@digibill.com)")

    # Optionally create a second shopkeeper to broaden the supplier dashboard
    shop2_token = register_or_login(
        "Demo Kirana 2", "demo-shop2@digibill.com", "9810099999",
        "Demo Kirana 2", "Shopkeeper"
    )
    print(f"  ✓ shopkeeper-2 created/loaded (demo-shop2@digibill.com)")

    # Seed each shopkeeper
    s1, b1 = seed_for_shopkeeper(shop_token, "Test Kirana")
    s2, b2 = seed_for_shopkeeper(shop2_token, "Demo Kirana 2")

    # ── Supplier-side: link to shop 2 and send a few digital invoices ──
    print("\n── Supplier flows ──")
    # Find existing links
    my_links = data_of(get("/supplier-links/my", supp_token)) or []
    linked_shop_ids = {l["shopkeeperUserId"]: l for l in my_links if l["statusName"] == "Active"}
    print(f"  supplier already linked to: {len(linked_shop_ids)} shopkeeper(s)")

    # Get shop2 user id by searching for the shop name
    found = data_of(get("/supplier-links/search?q=Demo+Kirana+2", supp_token)) or []
    if found and found[0]["id"] not in linked_shop_ids:
        link_req = post("/supplier-links/request", supp_token,
                        {"shopkeeperUserId": found[0]["id"], "message": "Hello from demo seed"})
        if isinstance(link_req, dict) and link_req.get("success"):
            link_id = link_req["data"]["id"]
            # Accept as shop2
            resp = post(f"/supplier-links/{link_id}/respond", shop2_token, {"accept": True})
            if isinstance(resp, dict) and resp.get("success"):
                print(f"  + link supplier ↔ Demo Kirana 2: Active")

    # Send digital invoices to each linked shopkeeper
    my_links = data_of(get("/supplier-links/my", supp_token)) or []
    digital_count = 0
    for link in my_links:
        if link["statusName"] != "Active": continue
        for i in range(2):
            d = datetime.now(timezone.utc) - timedelta(days=random.randint(2, 40))
            r = post("/supplier-invoices", supp_token, {
                "shopkeeperUserId": link["shopkeeperUserId"],
                "billDate": d.isoformat(),
                "dueDate": (d + timedelta(days=15)).isoformat(),
                "taxAmount": 25,
                "discountAmount": 0,
                "notes": "Digital invoice (demo)",
                "items": [
                    {"productName": "Basmati Rice 5kg", "unit": "bag",
                     "quantity": random.randint(2, 5), "unitPrice": 485},
                    {"productName": "Toor Dal 1kg", "unit": "kg",
                     "quantity": random.randint(5, 15), "unitPrice": 132},
                ],
            })
            if isinstance(r, dict) and r.get("success"):
                digital_count += 1
    print(f"  + {digital_count} digital invoice(s) sent")

    # ── Ledger lock workflow: request from shopkeeper, confirm from supplier ──
    print("\n── Ledger Lock workflow ──")
    my_links = data_of(get("/supplier-links/my", supp_token)) or []
    for link in my_links:
        if link["statusName"] != "Active" or not link.get("supplierEntityId"): continue
        # the shopkeeper for this link:
        sk_token = shop_token if link["shopkeeperUserId"] != found[0]["id"] else shop2_token
        # request lock for prev month
        d = datetime.now(timezone.utc).replace(day=15) - timedelta(days=30)
        req = post("/ledger-locks/request", sk_token, {
            "supplierId": link["supplierEntityId"],
            "year": d.year, "month": d.month,
            "notes": "Monthly reconciliation (demo)"
        })
        if isinstance(req, dict) and req.get("success") and req["data"].get("otp"):
            otp = req["data"]["otp"]; lock_id = req["data"]["id"]
            print(f"  + lock requested for {link['shopkeeperShopName']} ({d:%b %Y}), otp={otp}")
            # confirm half of them to leave both states
            if random.random() < 0.5:
                conf = post("/ledger-locks/confirm", supp_token, {"lockId": lock_id, "otp": otp})
                if isinstance(conf, dict) and conf.get("success"):
                    print("    ↳ supplier confirmed → locked")

    print("\n✅ Done. Open the UI and explore!")
    print("   Shopkeeper 1: test@digibill.com         / Test@1234")
    print("   Shopkeeper 2: demo-shop2@digibill.com   / Demo@1234")
    print("   Supplier:     smoke-supplier@digibill.com / Test@1234")


if __name__ == "__main__":
    main()
