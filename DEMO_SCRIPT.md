# TripSplit — 2-Minute Winning Demo Video Script

**Target length:** 1 min 55 sec · **Resolution:** 1080p screen recording (open two browser windows side-by-side at `01:25` to prove real-time sync)  
**URL:** `https://tripsplit-chi-topaz.vercel.app`

---

### [0:00 – 0:15] Hook & Landing Page
- **Show:** `https://tripsplit-chi-topaz.vercel.app` landing hero.
- **Say:** *"Group trips always break down in two places: routes change mid-trip, and expense apps unfairly charge friends who joined late or left early. Meet **TripSplit** — a real-time collaborative multi-stop trip planner and mathematically exact expense settlement app built for PromptWars x CodersOfIITP."*
- **Action:** Click **Launch Rajasthan Demo →** (no login friction, backed by live PostgreSQL).

### [0:15 – 0:40] Multi-Stop Route Planning & Live Map
- **Show:** `Route & Map` tab (`Delhi → Jaipur → Ajmer → Pushkar → Udaipur`, 709 km).
- **Say:** *"Here's our live Rajasthan Heritage Circuit. Every leg has its own travel mode, Haversine distance, transit estimate, and synced map line — dashed for train, solid for cab and bus. Notice **Ajmer** was inserted right between Jaipur and Pushkar mid-trip."*
- **Action:**
  1. Click the **`Train`** pill on Delhi→Jaipur briefly to show all 7 travel modes, or drag/tap `↑`/`↓` arrow to show instant reordering.
  2. Click **Local Guide & Food** on Jaipur to flash curated attractions and iconic local dishes.
  3. Toggle **Schematic** ↔ **Map** once on the Route Map to highlight offline-safe vector fallback.

### [0:40 – 1:10] Late-Joiner Fairness, Uneven Rounding & Admin Override
- **Show:** `Expenses` tab.
- **Say:** *"The Participation Timeline Ribbon shows immediately that Aman, Karan, and Riya are here Days 1–6, while **Neha joined late on Day 4**."*
- **Action:**
  1. Expand **Amer Fort Entry (₹1,000)** → point to `₹333.34 + ₹333.33 + ₹333.33 = ₹1,000.00` (*"Exact integer paise arithmetic — zero floating-point drift"*).
  2. Point out the **`Fixed`** + **`Override`** badge on **Udaipur Haveli Advance (₹4,000)**.
  3. Tap **+ Add Expense**, set Date to **Day 2 (8 Dec)**, enter **`1000`** → show the green banner: **"Fairness rule active: Neha (Joined Day 4) is excluded by default."**
  4. Switch active user from **Aman (Admin)** to **Riya (Member)** in the header → show that regular members see a lock icon and *cannot* override Neha, while Admins can.

### [1:10 – 1:35] Optimal Debt Simplification, UPI QR & Live Realtime Sync
- **Show:** `Balances & Settle` tab.
- **Say:** *"All 28 split obligations and 6 pairwise IOUs collapse into just **3 mathematically minimal transfers** using exact bitmask subset-sum dynamic programming — beating naive greedy matching and eliminating circular A→B→C→A debts. You can verify the before-and-after graph right here."*
- **Action:**
  1. Click **UPI QR** on Karan → Aman (`₹4,953.33`) to display the live scannable `upi://pay` QR code.
  2. *(Bonus 5-second wow moment)* Open the same trip in a second tab → notice **`Live · 2 online`** presence badge in the header.

### [1:35 – 1:55] Closed End-of-Trip Analysis Report & Early Leaver
- **Show:** `Analysis Report` tab (plus flash **`GOA2026`** closed trip if time permits).
- **Say:** *"Closing a trip generates a full executive report: category donut, fixed vs. on-trip daily stacked trend, paid vs. consumed comparison, spend by stop, a verified zero-sum ledger, plus one-click Print/PDF, CSV, JSON, and WhatsApp exports. We also seeded **Goa Coastal Escape** to showcase an early leaver (`Kabir`), USD-to-INR conversion, and recorded UPI settlements."*
- **Action:** Click **9/9 Edge Cases** flask icon briefly → end on clean landing shot. *"Every single requirement and all 9 edge cases are verified live and covered by unit tests. Thanks for watching!"*
