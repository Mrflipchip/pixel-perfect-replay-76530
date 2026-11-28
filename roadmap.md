# Door check in
- [x] Add random guest pass tokens and event door keys.
- [x] Add invite guest passes without changing matching.
- [x] Add capability protected scanner, manual search and undo.
- [x] Add owner protected recent events strip.
- [x] Run tests, verify sample check ins and pass, then reset sample arrivals.
- [ ] Show the unowned sample event in the dashboard scanner strip. Blocked on secure organiser sign in and event ownership; exposing door keys publicly would grant arrival editing to everyone.

# Guest emails F23
- [x] Add event email capability, private outbox, connections and single use OAuth states.
- [x] Add tested email rules, inline pass QR, provider sends and OAuth flows.
- [x] Add separate email centre with previews and copy fallback, leaving existing pages unchanged.
- [x] Verify all four sample previews, clean preview rows and run tests.
- [ ] Enable and verify live Gmail and Outlook connections. Blocked until provider credentials and MAIL_TOKEN_KEY are configured; no secrets requested or added.

# Venue search
- [x] Add private venue shortlist storage and eight fictional NYC sample venues.
- [x] Add tested ranking, marketplace links, enquiry and status rules with safe server operations.
- [x] Add separate venue screen, map preview, enquiry sheet and saved booking details.
- [x] Add one Find venues link to the dashboard Venue panel.
- [x] Verify sample search, shortlist edits, enquiry actions and mobile layout, then run tests.
- [ ] Enable and verify live Google search. Blocked until Google Maps connection and organiser account access are available.