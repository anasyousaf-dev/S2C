# Screen inventory

| Entry | Implemented surfaces |
| --- | --- |
| Mobile guest | Configured splash, welcome, roles, role login, seller and rider registration steps, phone code, reset flow, terms and privacy previews |
| Seller Home | Business, active and pending work, completed and failed deliveries, COD summaries, recent records |
| New Delivery | Pickup and destination with coordinate entry and native pin selector, parcel, service quote, review and payment simulation |
| Deliveries | Search, status filter, more records, details, search radius, assignment, scheduled and unavailable states, tracking, receipt and support |
| Payments | COD stages, fee history, receipt and masked account |
| Rider Home | Availability, verification gate, location, earnings, capacity, offer countdown, accept or decline, active job |
| Rider delivery | Navigation, contact actions, pickup code, condition sample, collection, delivery code, failure and return |
| Earnings and Cash | Period totals, payouts, outstanding cash, record deposit and verification status |
| Profile | Personal and business or vehicle edits, primary and named saved pickups, bank, appearance, notifications, support history, deletion and logout |
| Development only | Demo tools, verification simulations, gallery, reset |
| Admin | Login, Dashboard, Live Operations, Deliveries, Sellers, Riders, Rider Verification, Payments, COD Management, Settlements, Pricing, Assignment Settings, Complaints, Reports, Notifications, Settings and Audit Logs |
| Public | /track/:trackingToken with status, time, schematic, limited rider, COD, timeline, support and error states |

Mobile modules share screen state and sheet components. Admin uses reusable record and confirmation views. Reports reuse operational aggregates and filtered CSV. Integrated uploads, payouts, external contact, authoritative live maps, customer tracking and push remain dependent on services. See DEVELOPMENT_PROGRESS.md for gaps.
