# Conventions
- Strict TypeScript. Identifiers (GTIN, set numbers, phones) are strings. Money is integer minor units + currency.
- Never convert unknown price to 0. Unknown barcode = 404, sold out = 200 with status, authority down = 503.
- Never log phone numbers, OTPs, pickup codes or tokens. No secrets in the mobile bundle.
- Fixtures/fake SMS/scenario switcher must not reach production builds.
- Do not run migrations against any real DB, send real SMS, or deploy without explicit approval.
- Design reference: design/screens/*.png, design/gallery.html.
