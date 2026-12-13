# Proposed client API v1

Requires agreement with the backend developer. Base URL includes the version prefix, for example https://api.example.invalid/v1. The command names in packages/shared/contracts.ts (Operations) are the exact paths beneath it. All current requests use POST with JSON, including snapshot and tracking reads to keep tracking tokens out of API query strings. Successful results use 200 with the indicated JSON object or 204 for void. Every server handler must authorize object ownership, validate the command and sanitize output.

| Route | Caller and request | Result |
| --- | --- | --- |
| auth/login | Public Phone, Password, Role | Native token or secure web cookie |
| auth/otp | Public Phone, Role | Send single-use challenge, rate limit and bind to flow |
| auth/register | Public Name, Phone, Email, Password, Role, OTP, Terms plus business and pickup or verified document references | Account created |
| auth/reset | Public Phone, Role, OTP, Password | Invalidate prior sessions |
| auth/logout, auth/delete | Signed in, empty object | Revoke session or start deletion process |
| account/state | Signed in, empty object | Role-scoped Snapshot |
| account/profile | Signed in, allowlisted profile changes | Updated |
| account/pickup | Seller, action Save or Remove, label plus address and pin on save | Update named pickup list on Account |
| rider/availability | Approved rider, online as string true or false | Re-evaluate eligibility |
| rider/location | Rider, numeric latitude and longitude | Validate, timestamp and store per retention policy |
| rider/evidence | Rider, id and reference to scanned upload | Attach privately |
| pricing/quote | Seller, booking fields | Quote with id, km, minutes, expires, fee and earnings where authorized |
| delivery/book | Seller, fields plus quote and optional replacing | Confirm payment and return id |
| delivery/update | Owner Cancel or assigned rider Next or Fail, id, Code, Evidence, Collected or Reason as needed | Validate transition |
| assignment/respond | Invited rider, id, action Accept or Decline | Success only after atomic decision |
| assignment/retry | Owner, id | New dispatch attempt |
| tracking/view | Public opaque token | PublicTrack projection only |
| payment/method | Account owner, Bank | Save masked payout reference |
| cod/deposit | Rider, id | Deposit pending review |
| settlement/update | Finance admin, id, action Settle, Notes | Settlement decision |
| notification/device | Signed in, platform and token | Bind device to current session |
| notification/read | Signed in, empty object | Acknowledge inbox |
| support/report | Owner with id or public token, Type, Details | Create complaint |
| admin/update | Authorized operator, group and numeric fields or id, action, Notes, optional rider, Evidence and Compensation | Commit and audit |

The demo namespace is local only. Use TLS. Web uses HttpOnly Secure cookies with appropriate SameSite, CSRF token and origin checks. Native sends Authorization Bearer. No tokens in URLs except the opaque, short-lived public tracking capability. Block referrer leakage and redact paths in logs.

## Request examples

Pricing and booking use the following provisional field names. String form inputs are intentional. Convert explicitly at the API boundary. Bind quotes to the validated route, service, weight, seller and time. Never use a client-submitted fee.

```json
{"Pickup address":"Liberty Market, Gulberg","Pickup pin":"31.5101,74.344","Contact person":"Maha Ali","Contact number":"03000000001","Customer name":"Ali Shah","Customer phone":"03000000000","Delivery address":"B Block, Model Town","Destination pin":"31.487,74.323","Weight":"1.5","Category":"Clothing","Description":"Shirt","Declared value":"500","Payment":"COD","COD amount":"500","Service":"Instant","Payment method":"Per delivery"}
```

```json
{"id":"quote-1","km":6.4,"minutes":28,"expires":1800000000000,"fee":29000,"earnings":20300}
```

Append quote equal to quote-1 to book. Return `{"id":"S2C-9001"}`. Use integer paisa in responses and the ledger. Explicit PKR form inputs and pricing settings are major units. Times are UTC Unix milliseconds, displayed in Asia/Karachi. Normalize Pakistani mobile numbers to +923XXXXXXXXX. Validate Lahore serviceability, coordinates, length limits, positive weight, COD and declared value, eligibility, document references and OTP expiry server-side. Reject privileged fields and never serialize raw private documents. Demo authentication and string fields require backend review.

## State and concurrency

The exact delivery sequence is the stages array in contracts.ts. Scheduled waits for dispatch. No rider available can retry. Failed delivery can enter Returning to seller then Returned. Cancelled is terminal. Offers transition from invited to declined, expired, withdrawn, confirmed or conflict. A reversal requires an explicit revocation. Payment may be pending, paid, failed or reversed. The current client projects paid as a boolean. COD uses Pending, Collected, Deposit pending, Reconciled, Settled, Failed or Prepaid. Track payout separately as Pending or Paid. Expand these projections before handling real reversals.

Current clients page and filter a scoped snapshot locally. Proposed scale-up uses cursor, limit, search, status, from and to with items and nextCursor per collection. Add revision, offer ID and assignment attempt to commands before live concurrency. Use Idempotency-Key scoped to actor, operation and payload hash. Replay the committed response, reject mismatches, and enforce unique indexes and transactions for booking, assignment and money. Do not automatically retry writes. Query state after unknown outcomes.

Return errors such as `{"code":"OFFER_EXPIRED","message":"Request expired","requestId":"trace-1","retryable":false}`. Use 401 session, 403 forbidden, 409 conflict, 410 expired, 422 validation, 429 rate limit, 503 unavailable. Client displays controlled messages. A production adapter should map stable codes and field errors.

## Events

See Events in packages/shared/index.ts. Use delivery.request with id and expires, request.expired, request.withdrawn, assignment.confirmed, assignment.failed, assignment.reassigned, notification.received and financial.updated with id, delivery.status with id and status, rider.location with coordinates and rider.availability with online. Scope rooms by server authorization. Add eventId, entity revision, timestamp and offer expiry to final envelopes. Events trigger fresh reads. Push through FCM or APNs with unique notification ID, type, jobId where applicable, expiry and generic display copy. No private addresses, OTP, tokens or balances in notifications. Verify current state after taps and reconnect.
