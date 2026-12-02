# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary Explorers — Indonesian School-Age Children (7–14 years):** Browse Indonesian flora and fauna across provinces and habitats, submit catalog entries with photos, leave comments, and interact within safety boundaries.
- **Active Guardians — Verified Parents:** Bidirectionally linked to a child's Solid Pod (`Child linked`), able to review child activity (likes, comments, direct messages) and manage parental approval. Verified by uploading a KTP inspected by an Admin; the KTP file is auto-deleted on the applicant's next login.
- **Catalog Stewards — Admins:** Configured via `VITE_NATFUN_ADMIN_WEBID` to review parent verification requests, manage catalog moderation status, and handle community reports.

## Product Purpose

Deliver a decentralized, child-safe, Indonesian-language digital catalog for documenting and exploring Indonesia's flora and fauna across 34 provinces, 7 habitat types, and 9 IUCN conservation statuses—combining joyful nature discovery for children with personal data ownership in each user's Solid Pod instead of a centralized database.

## Positioning

- **Core Differentiator:** Personal data sovereignty via Solid-OIDC/LDP/WAC combined with explicit parental oversight for minors, without centralizing user profiles or media on an application database.
- **Release Posture:** Currently positioned as a demo-ready academic/research prototype rather than a full commercial public release.

## Operating Context

- **Language & Geography:** Indonesian (`lang="id"`), tailored to Indonesia's 34 provinces and local ecological habitats.
- **Devices & Network:** Browser-based SPA across tablets, low-to-mid-range mobile devices, and desktops in home or school settings, requiring lightweight payloads that hold up on slower connections.
- **Identity Providers:** Supports Solid-OIDC providers (`solidcommunity.net`, `inrupt.net`, and dev-only local Community Solid Server).

## Capabilities and Constraints

- **No Backend / No Database:** Pure static SPA (`React 19`, `TypeScript`, `Vite`, `Tailwind CSS v4`) storing user and official catalog data in Solid Pods.
- **Zero Trackers & Strict CSP:** No third-party analytics or external script/font CDNs; `index.html` enforces `default-src 'self'` and `script-src 'self'`.
- **Upload Hygiene:** Client-side upload validation caps files at 5 MB (JPEG, PNG, WebP) and strips EXIF/GPS metadata via HTML Canvas before upload.
- **Known Prototype Limitations (Must Remain Transparent):**
  - Automated image/content validation (`FR-VAL-01/02`) is currently a local `file-check-v1` stub, not an ML classifier.
  - Moderation changes catalog discoverability rather than revoking underlying Solid Pod read permissions.
  - Direct messages (DMs) stored in Solid Pods are not end-to-end encrypted.

## Brand Commitments

- **Indonesian-First Identity:** UI copy, taxonomy filters, province maps, and onboarding remain grounded in Indonesian language and biodiversity.
- **Child Privacy First:** Keep data in user-controlled Pods, avoid third-party tracking, and auto-purge sensitive parent KTP verification files once resolved.
- **Technical Honesty:** Never overstate security or moderation guarantees beyond what the Solid Pod architecture and prototype validator actually enforce.

## Evidence on Hand

- `README.md` — System architecture, Solid Pod storage model, and prototype constraints.
- `docs/ROLES.md` — Fail-closed `resolveRole` precedence (`Admin` -> `Parent` -> `Child`) and 4-role permission matrix.
- `docs/NatFun_PRD.md` & `docs/NatFun_SRS.md` — Product requirements and system architecture specifications.
- `UIColorPallette.jpeg` & `public/seed/photos/` — Six-swatch Botanical Coastal reference palette and 36+ Wikimedia Commons Indonesian flora & fauna seed photos.

## Product Principles

- **Cheerful Discovery for Kids, Calm Clarity for Guardians:** Specimen browsing, province maps, and interactive nature feedback should delight 7–14-year-old learners, while parent monitoring, KTP review, and admin moderation stay structured, legible, and restrained.
- **Fail-Closed Access Control:** Unlinked or unapproved accounts default to the strictest Child permissions; parent-child links require mutual consent.
- **Lightweight Resilience:** Rely on local assets and zero external runtime script dependencies so school and home browsers render predictably.

## Accessibility & Inclusion

- Meet **WCAG 2.1 AA** contrast, focus-visibility, keyboard navigation, and semantic HTML (`lang="id"`) standards.
- Provide child- and tablet-friendly touch targets (`>= 44px` minimum interactive size) and clear text/icon pairing so status is never communicated by color alone.
- Respect reduced-motion accessibility preferences while keeping interactive animations lightweight on lower-end hardware.
