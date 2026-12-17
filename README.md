# BHK2 Mambo

Upload all files below to the same GitHub repository directory (no subfolders):

- `index.html`
- `style.css`
- `app.js`
- `scripts.js`
- `BHK2-cover.png`
- `Hitbox-cover.png`

## Updates in this build
- Preserves the original Script page, its two script cards, cover art and script code.
- Keeps the top hamburger menu with only two tabs: `สคริป` and `Icon`.
- Changes the interface to a black-and-white theme without rebuilding the page layout.
- The Icon tab stays empty on first open. It does not run a default search.
- Thai phrase aliases include `สมัครไอดี`, `สมัครสมาชิก`, `สร้างไอดี`, `ลงทะเบียน`, `บัญชีผู้ใช้`, `เข้าสู่ระบบ`, `ไมค์`, `บ้าน`, and many other common UI concepts.
- English queries are supported too. Additions include signup/register/account synonyms and Google Material icon-set filtering when the query includes Google / กูเกิล.
- Search requests are debounced, repeated responses are cached in memory, thumbnails are lazy-loaded, and results are capped per search session to reduce load on phones.
- Clicking an icon opens a preview, color selector and transparent PNG export.

## Icon search service
Search and icon images use the public Iconify API. An internet connection is required. Thai phrases are translated through the built-in local synonym dictionary before calling the API; very uncommon Thai expressions may need a simpler synonym or an English term. The Iconify search API supports query, limit, start and prefix parameters. Each icon set has its own license; check it before redistributing downloaded icons.

## Visual upgrade
The visual layer was refined in `style.css` while preserving the existing HTML structure, script records, and JavaScript search/icon behavior. Upload all files to the repository root.


## Creator / UI update
- Header status label is `SCRIPT` (Icon tab shows `ICON`).
- Removed the collection kicker and script count label.
- Removed the two script description lines from cards and detail view.
- Creator footer now shows: ผู้สร้าง / YouTube: BHK2 Mambo / TikTok: FORTUNE HUB.
- BHK2 wordmark uses solid white text rather than clipped gradient text for reliable contrast.
- Added short, reduced-motion-aware transitions when switching views and opening details.
