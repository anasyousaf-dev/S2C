# S2C — System Model & Business Rules

> **Status:** Working model decided in discussion on **14 December 2026** (Abdullah + Muse).
> **Purpose:** One source of truth for how S2C works, so development follows the model — not assumptions.
> **Rule:** Implementation prompts are paused until this model is scenario-free. When a new scenario is decided, update this file first, then implement.

**Legend used in this document**

- ✅ **DECIDED** — final decision, implement exactly like this.
- 🟡 **PROPOSED** — suggested and discussed, needs Abdullah/Anas confirmation before implementation.
- ❓ **OPEN** — not decided yet. Do not invent a rule in code; ask first.

---

## 1. What S2C is

✅ **DECIDED**

- S2C = **Seller to Customer**. A same-city delivery platform for small startups/brands in **Lahore first** (other cities later).
- Problem being solved: big couriers (PostEx/TCS style) overcharge small startups, deliver late, and sometimes mark **fake returns** without attempting delivery while still charging the seller.
- S2C differentiation: **proof-based delivery** (no fake returns), **zone-based fast batches**, **transparent money flow**, and **quick payout** to companies.
- Customers do **not** install an app. They get a tracking link + delivery code (WhatsApp/SMS).

## 2. Actors

| Actor | Role |
|---|---|
| **Company / Seller / Startup** | Registers, creates orders + invoices in the app, hands parcels to rider, receives COD money from S2C, pays weekly invoice |
| **Rider** | Registers, deposits security, picks up a batch, delivers in route order, collects COD cash, transfers it to S2C, gets paid end of day |
| **Customer** | Receives parcel, pays COD (cash or digital), gives delivery code/OTP |
| **S2C (platform/admin)** | Holds money in the middle, verifies proof, pays rider daily, pays company in 2–3 days, sends weekly invoice, resolves disputes |

## 3. Registration — real flow, no demo accounts

✅ **DECIDED**

- **No hardcoded demo riders/suppliers** in seed or `.env`. Testing must follow the real flow: a seller registers themselves, a rider registers themselves.
- Seed is allowed only for: admin account, system settings/pricing. Automated-test fixtures live inside tests only, never as product accounts.
- Registration/login OTP is sent through an integrated **WhatsApp or SMS service**, configured via `.env` (provider keys never in code).
  - Testing phase: free options (e.g. wa.me click-to-chat links with prefilled tracking/code, Gmail SMTP for email).
  - Production: paid WhatsApp Business API / SMS gateway, transactional email provider. Switching must be an `.env` change, not a code rewrite.
- Rider verification documents: CNIC, driving licence, vehicle details, bank/JazzCash/Easypaisa account. 🟡 Guarantor requirement still to confirm.

## 4. Zones and batches

✅ **DECIDED**

- Lahore is divided into **zones** so a rider's route stays within roughly **8–10 km**.
- A company gives a rider a **batch of 5–10 orders**. **Minimum 5** so the rider's time is not wasted.
- The app builds a **map timeline/route** starting from the company/warehouse: nearest order first, farthest last. (Implementation may use proper route optimization, but the rider always sees one clear ordered stop list.)
- A rider works inside his zone. If he finishes a batch and a new batch is available on the same side of the city, he can take it **without returning** — money moves online (see §8), not by physically coming back.
- ❓ OPEN: exact zone boundaries; whether orders from multiple companies in one zone can be combined into one rider batch (density) or a batch is always single-company.

## 5. Security deposit and rider limit (core safety rule)

✅ **DECIDED**

- Every rider deposits a **security deposit** before taking orders. Working example: **PKR 10,000**.
- The deposit is the rider's **limit**: the total value of orders in his hands at any time can never exceed his available limit.
  - Example: deposit PKR 10,000, average order PKR 3,000 → rider gets **3 orders** (≈ PKR 9,000), even if the company has 10 orders waiting.
  - After those are delivered and settled, he can take the next batch — from the same company or another company — again within his limit.
- This caps S2C/company loss: if a rider runs away with parcels/cash, loss ≤ his deposit, and the deposit is deducted.
- **Trust growth** 🟡: as a rider completes clean deliveries, his limit can increase above the deposit in tiers (e.g. deposit 10k → limit 15k → 25k). Exact tiers ❓ OPEN.
- **Deposit deduction option** ✅: if a rider has collected cash but cannot transfer it online (e.g. he holds PKR 10,000 cash and has no online balance), he may ask S2C to **deduct that amount from his security deposit**. His limit drops accordingly. When he wants to work again at full limit, he **re-deposits** the amount and his limit is restored.
- If a rider runs away with S2C/company money, the amount is deducted from his deposit; he cannot take new orders until the deposit is topped back up.

## 6. Orders and invoice/label generation

✅ **DECIDED**

- The company creates each order **inside the S2C app**. The system generates an **invoice/label PDF** (like a Daraz parcel label) that the company prints and attaches to the parcel.
- Label/invoice contains at minimum: order number, customer name, address, phone, email (if given), amount, and **PAID or COD** clearly marked.
- Because every order is created in the app, S2C always has the record: how many orders a company gave, how many delivered, how many returned, and all amounts. This data feeds the weekly invoice (§9) — no manual counting.
- **Prepaid orders** make life easy: no cash changes hands at the door; S2C pays the rider and charges the company through the weekly invoice.
- Map pin for the customer address should be mandatory 🟡 (text addresses in Pakistan are unreliable).

## 7. Delivery, proof, and anti-scam rules

✅ **DECIDED** (problem + direction), details below.

**The scam to prevent:** a rider takes 5 orders, does not actually attempt delivery, marks them returned, and still collects per-km + return money. The mirror scam: a company refuses to accept a genuine return, or claims damage, to avoid charges.

**Proof bundle for every stop:**

1. **Live location tracking** of the rider during the batch; the system confirms he actually reached each stop's area (geofence).
2. **Delivery code/OTP** from the customer to mark a delivery successful.
3. **Photo evidence**: parcel at doorstep on delivery; house/door photo on a failed attempt; sealed-parcel photo at pickup and again at return (damage disputes).
4. **Call/message record**: rider calls/messages the customer from inside the app flow; attempts are logged (working rule discussed: up to 3 calls/messages before marking failed).
5. **Time/speed sanity**: attempts marked impossibly fast or far apart in seconds are flagged as fake attempts automatically 🟡.

**Failed attempt / return flow:**

- A failed attempt is only valid with the full proof bundle (location + call log + house photo). **No proof = no return payment.**
- Before an order becomes a return, the customer gets a WhatsApp/SMS rescue message 🟡: "Rider came; reschedule or fix address?" (This is the NDR-rescue step used in India; it prevents most returns.)
- Return parcels stay with the rider; at end of day he brings them back to the company. Return-trip km and return charges are paid by the company (see §8) — but only for **verified** attempts.
- If the company refuses to take a return back: return charges are **held from the company's wallet in advance** 🟡 so the rider's money is never stuck, and the sealed-parcel photos + proof bundle decide the dispute. Exact dispute window ❓ OPEN.

## 8. Rider pay and cash flow

✅ **DECIDED**

**Rider earnings**

- **Per-kilometre pay** for the total route distance (example: 8 orders, 40 km route → paid for 40 km).
- **Bonus per successful delivery**: PKR 20–30 range discussed; exact amount ❓ OPEN.
- **Return pay**: return-trip km (e.g. 5–10 km back to the company) + return charges, paid by the company — only on verified attempts.
- **Incentive rule** 🟡: successful-delivery earnings must always be worth more than return earnings, otherwise fake returns pay better than real deliveries.
- Exact per-km rate ❓ OPEN (repo demo settings — base PKR 80, PKR 25/km, 70% rider share — are placeholders, not final policy).

**Cash handling — the golden rule**

- **The rider never deducts his own pay from collected cash.** He transfers the **full collected amount** to S2C.
- Transfer channel: **JazzCash / Easypaisa business account** (everyone in Pakistan uses these). S2C opens a business account and uses its **API** so payments reconcile automatically.
- Flow: rider finishes deliveries → taps **Pay Now** in the app → redirected to the JazzCash payment page → pays the total collected amount → API callback confirms → system matches amount against the batch's expected total and marks those orders **paid/settled** automatically.
- Small mismatch tolerance discussed: if the paid amount differs by up to **PKR 20–50**, accept and mark paid — but record the difference in the ledger as an adjustment, never silently lose it 🟡.
- Rider's earnings for the day show in his app wallet as **pending payable by S2C**; **S2C pays the rider at end of day** (all km pay + bonuses + verified return pay).
- This solves the cash-conversion bottleneck: the rider does not need to physically return to the company or convert cash daily at a shop; if he truly cannot transfer, the deposit-deduction option (§5) covers it.

**Worked example (decided scenario)**

1. Rider deposit: PKR 10,000 → limit PKR 10,000.
2. Company gives 5 orders × PKR 2,000 = PKR 10,000 (within limit).
3. Rider delivers 4, 1 verified return. Collected cash: PKR 8,000. One unpaid parcel returns with him.
4. Rider earnings: PKR 400 (delivery km + bonus) + PKR 200 (return km/charges) = **PKR 600**.
5. Rider transfers the **full PKR 8,000** to S2C via JazzCash (he does not cut his 600 from it).
6. End of day: S2C pays rider **PKR 600**. Return parcel goes back to the company with proof.
7. Company side is settled through §9.

## 9. Company settlement and weekly invoice

✅ **DECIDED**

- S2C pays the company its COD money **within 2–3 days** of delivery (not daily — too much manual work; not weekly — too long a wait for the company).
- **Weekly invoice**: sent **Sunday night 12:00**, covering Monday–Sunday: total orders, delivered, returned, and charges.
- The invoice shows **one combined charge: delivery fees + system fees**. It does **not** show the rider's individual pay split. Reason: S2C's margin and operating costs come from this combined fee; if the company sees "rider got 500, S2C kept 500," companies will argue and leave. Rider pay is between S2C and the rider.
- The invoice appears in the company's app: "You have to pay PKR X." Company taps **Pay**, pays via JazzCash, API confirms, invoice is marked **clear**, and the next week continues smoothly.
- For prepaid orders, the same invoice logic applies: S2C pays the rider, company pays S2C the combined fee weekly.
- ❓ OPEN: what happens if a company does not pay the weekly invoice (pause new batches? deduct from pending COD payout? grace days?).

## 10. What existing products do (research, 14 Dec 2026)

Used as reference for the rules above:

- **Shadowfax (India)** — rider pay = base fare + per-km + peak-hour multiplier + weekly incentives; identity/background verification before onboarding; sellers use a wallet, zone-based rates, COD remitted in ~2 days; franchise model uses a **refundable security deposit** for COD/parcel safety instead of taking full parcel value. → Supports our per-km + bonus, verification, wallet, and deposit model.
  - https://shadowfax.in/delivery-partners
  - https://www.shadowfax.in/blogs/shadowfax-courier-earnings-guide
- **Borzo (India)** — multi-stop batching for small businesses with algorithmic route optimization; growth strategy is delivery **density** (more orders per area = cheaper per drop, more rider earnings). → Supports zones + batches.
  - https://cxotoday.com/corner-office/delivering-the-future-how-borzo-is-redefining-logistics-for-smes-and-emerging-markets/
- **Delhivery / XpressBees (India)** — up to 3 delivery attempts, OTP-confirmed COD delivery; failed attempt triggers automatic customer call/SMS (NDR management) before return. → Supports OTP proof + WhatsApp rescue before return.
  - https://www.apnacourier.com/blog/guide/delhivery-vs-xpressbees-vs-ecom-express-comparison/
- **PostEx (Pakistan)** — upfront/early COD payout to sellers; doorstep **Raast QR** cashless payment to reduce cash handling risk. → Supports 2–3 day company payout; Raast QR as a future cash-reduction option 🟡.
- **Bykea (Pakistan)** — same-city instant delivery, cash-to-wallet model. → Closest local reference for intra-city rider work.

## 11. Technical direction (already agreed earlier)

✅ **DECIDED**

- Own backend (no Supabase/BaaS): **Node.js + Express + TypeScript**, **PostgreSQL** (orders, batches, COD, wallet, settlements are relational and need transactions; PostGIS for geo), Socket.IO for live events, Expo React Native app for seller + rider, admin web, public tracking web.
- Everything runs **locally/free during testing**; production upgrades (paid WhatsApp/SMS, email provider, maps routing, payment gateway/JazzCash API, push notifications, cloud hosting) come later via `.env` configuration.
- Money must be a **ledger**, not loose balance fields: every transfer (rider→S2C, S2C→rider, S2C→company, company→S2C, deposit in/deduct/top-up) is a recorded entry tied to orders/batch/invoice. Payment callbacks must be **idempotent** (a duplicate JazzCash callback never double-credits).
- Phase-by-phase implementation with a report after each phase. **No phase prompt runs until the model questions for that phase are decided in this file.**

## 12. Open questions (decide before implementing the related part)

1. Exact rider per-km rate and per-delivery bonus; who ultimately bears the delivery fee — company, customer, or split?
2. Final security deposit amount and trust-tier limit increases.
3. Zone boundaries in Lahore; single-company batches only, or cross-company zone batches?
4. Return charge amount; failed-delivery charge to customer/company, if any.
5. Company non-payment of weekly invoice: grace period, batch pause, deduction from COD payout?
6. Dispute rules: damage claims, company refusing returns, customer claiming non-delivery despite OTP — evidence standard and decision time.
7. JazzCash/Easypaisa business API availability, fees, and settlement time; Raast QR option timing.
8. Rider documents/guarantor final list; insurance/liability for parcels.
9. Legal: terms, privacy policy, account deletion, tax/invoicing compliance.

---

*Next step: Abdullah + Anas review this file, mark 🟡 items as ✅ or change them, and answer §12 items one by one. Only then do implementation phase prompts resume.*
