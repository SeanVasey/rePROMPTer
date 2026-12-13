# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The existing `chatgpt-5` target now routes to GPT-6.1 Terra (`openai/gpt-6.1-terra` on AI Gateway; `gpt-6.1-terra` on the direct OpenAI path), replacing `openai/gpt-5-mini` ahead of the Dec 11, 2026 shutdown. `OPENAI_MODEL` (allowlist: `gpt-6.1-terra`, `gpt-6-luna`) is resolved per request. Empty or `finish_reason=length` gateway completions return 502 and do not bill the direct path, even when fallback is on. `AI_GATEWAY_FALLBACK=false` forces the gateway path for smoke tests. The success payload adds an additive `route` field.

## [2.4.3] - 2026-06-12

### Fixed

- **Top safe-area scrim** — The iOS status bar / notch / Dynamic Island region is now an exact, fully opaque match of the app background, and page content scrolls cleanly under it:
  - The sticky header (the element that owns the top edge) extends its own background through `env(safe-area-inset-top)` via a `.safe-area-top::before` strip filled with the new `--app-bg` token — no separate scrim layer, no layout shift, inset padding still applied exactly once
  - Previously the header's `#0A0A0F/95 → transparent` glass gradient let scrolled content faintly ghost through behind the system clock and status icons; the opaque strip guarantees full masking while the existing gradient immediately below continues to provide the blend into the page
  - App background promoted to a `--app-bg: #0a0a0f` custom property (single source of truth alongside `theme-color` and the manifest); `html`/`body`/`#root` now reference it
- Service worker cache version bumped to `reprompter-v2.4.3`

### Changed

- Version bumped from v2.4.2 to v2.4.3

---

## [2.4.2] - 2026-06-12

### Fixed

- **Mobile safe-area rendering** — Audited and fixed iOS notch / Dynamic Island and home-indicator regions so they render as a seamless continuation of the app background:
  - `html`/`body`/`#root` now carry the app background (`#0A0A0F`) so overscroll and safe-area regions never expose the default white browser background (required by `apple-mobile-web-app-status-bar-style: black-translucent`)
  - `manifest.json` `theme_color`/`background_color` corrected from `#0A0A0C` to `#0A0A0F` to match the actual app background and `theme-color` meta — fixes the mismatched status-bar strip in installed PWA mode
  - `.safe-area-top` now composes the header's 2rem rhythm with `env(safe-area-inset-top)` (was `max(1.25rem, …)`, which collapsed desktop padding and left content flush against the notch)
  - Copy toast offset by `env(safe-area-inset-bottom)` so it never sits under the home indicator
- Service worker cache version bumped to `reprompter-v2.4.2` so installed clients refetch the corrected manifest

### Security

- **Resolved all 7 `npm audit` findings (1 critical, 3 high, 3 moderate)** via in-range lockfile updates — no breaking changes:
  - `vitest` (critical — arbitrary file read/execution via UI server, GHSA-5xrq-8626-4rwp)
  - `vite` (high — path traversal in optimized-deps `.map` handling GHSA-4w7w-66w2-5vf9; arbitrary file read via dev-server WebSocket GHSA-p9ff-h696-f583)
  - `picomatch` (high — method injection in POSIX character classes GHSA-3v7f-55p6-f55p; ReDoS via extglob quantifiers GHSA-c2c7-rcm5-vvqj)
  - `flatted` (high — unbounded recursion DoS and prototype pollution in `parse()`, GHSA-25h7-pfq9-p65f / GHSA-rf6f-7fwh-wjgh)
  - `postcss` (moderate — XSS via unescaped `</style>` in stringify output, GHSA-qx2v-qp2m-jg93)
  - `brace-expansion` (moderate — process hang / memory exhaustion, GHSA-f886-m6hf-6m8v)
  - `ws` (moderate — uninitialized memory disclosure, GHSA-58qx-3vcg-4xpx)

### Changed

- Version bumped from v2.4.1 to v2.4.2

---

## [2.4.1] - 2026-03-13

### Changed

- **CLAUDE.md replaced with v2** — Streamlined structure; expanded security section (auth, input validation, API access control, supply chain, production hardening); added CI/CD with deployment targets (Vercel primary, GitHub Pages when applicable); added project structure reference; added README.md spec with badge row, logo header, and contributing section requirements
- **README.md updated to match new spec** — Added centered logo with alt text, shields.io badge row (CI status, latest release, license), and Contributing section with link to Code of Conduct
- **CI pipeline hardened** — Added `npm audit --audit-level=high` step to GitHub Actions to fail on high/critical vulnerabilities
- **Gateway fallback logging** — `api/enhance.js` now logs a warning when AI Gateway fails before falling back to provider SDK (previously silent)
- **`.claude/` directory scaffolded** — Added `settings.json` for Claude Code configuration

---

## [2.4.0] - 2026-03-04

### Changed

- **Updated app icon to finalized design** — Replaced previous 159 KB icon with new optimized 12 KB SVG featuring stylized "R" with geometric decorative elements in crimson (#fa5d60) palette
- **Regenerated all PWA icons** — Full icon set (72–512px standard + maskable + apple-touch-icon) regenerated from new source SVG
- **Aligned glow effect colors** — Updated `CustomLogoIcon` glow and drop-shadow from `#E63946` to `#fa5d60` to match new icon's color scheme
- **Cleaned up root-level SVG files** — Removed legacy `rPr Icon.svg`, `rPr Icon update 2.svg`, and `reprompter_icon_new.svg` from repository root
- Service worker cache version bumped to `reprompter-v2.4.0`
- Version bumped from v2.3.1 to v2.4.0

---

## [2.3.1] - 2026-02-26

### Fixed

- **Inline style replaced with Tailwind arbitrary value** — Removed `style={{ animationDuration: '3s' }}` from logo pulse orb in `App.tsx`, replaced with `[animation-duration:3s]` Tailwind class for consistency and maintainability (closes #16)
- **`tailwindcss-animate` moved to devDependencies** — Build-time Tailwind plugin was incorrectly listed under `dependencies`; moved to `devDependencies` alongside other build tools (closes #17)

### Changed

- Version bumped from v2.3.0 to v2.3.1
- Test assertion updated for new version string

---

## [2.3.0] - 2026-02-26

### Added

- **Claude Haiku 4.5 model** — Fourth target model added to frontend and backend (`claude-haiku-4-5-20251001`), with full AI Gateway + fallback support
- **Frontend design overhaul** — Redesigned glassmorphism UI with enhanced visual effects:
  - Darker background palette (`#050505`)
  - Redesigned logo icon with crimson glow effect (no container square)
  - Enhanced glass-panel CSS (deeper blur, hover glow with crimson accent, smooth cubic-bezier transitions)
  - Three animated background orbs with `drift` parallax animation
  - Enhance button with continuous `shine` gradient sweep animation
  - Mode button hover effects with scoped group scaling
  - Select dropdown focus/hover styling with crimson accent
  - Output section slide-in entry animation
  - Error section fade-in zoom animation
  - Image overlay zoom-in entry animation
  - Textarea focus placeholder transition
- **`tailwindcss-animate`** dependency for entry animation utilities (`animate-in`, `fade-in`, `slide-in-from-bottom-*`, `zoom-in-*`)
- Custom Tailwind keyframes: `drift` (parallax orbs) and `shine` (button gradient sweep)

### Fixed

- **Hardcoded model IDs in provider functions** — `callAnthropic`, `callOpenAI`, and `callGoogle` now use `modelConfig.modelId` instead of hardcoded strings, enabling correct multi-model-per-provider routing
- Updated `api/enhance.js` to use Vercel AI Gateway as the primary routing path for all target models, with automatic fallback to provider-native SDK calls when gateway calls fail and provider keys are configured
- Added explicit server configuration handling so enhancement requests now fail fast with actionable errors when neither AI Gateway nor provider credentials are available

### Changed

- Version bumped from v2.2.0 to v2.3.0
- Model count increased from 3 to 4 (re-added Claude Haiku as a lightweight option)
- Test suite updated for 4-model assertions (16/16 tests passing)

---

## [2.2.1] - 2026-02-24

### Changed

- CLAUDE.md updated with workflow orchestration section (plan mode, subagent strategy, self-improvement loop, task management, autonomous bug fixing)
- Guiding principles refined: replaced "boring is beautiful" with "demand elegance, but stay practical" and added staff engineer approval check
- Added task tracking directory specification (tasks/todo.md, tasks/lessons.md) to repository completeness standards
- Updated "What Good Looks Like" section with lessons.md reference

### Added

- `tasks/` directory with `todo.md` (active task plan) and `lessons.md` (accumulated patterns)

---

## [2.2.0] - 2026-02-22

### Added

- React 19 + TypeScript + Vite 6 frontend rebuilt from scratch
- Three-model targeting: Anthropic Claude Sonnet 4.6, OpenAI ChatGPT-5.2, Google Gemini 3.0 Pro
- Vercel serverless API route (`api/enhance.js`) with Anthropic, OpenAI, and Google AI SDK integration
- OpenAI SDK dependency for ChatGPT-5.2 support
- Server-side input validation (prompt length, image size, mode/model whitelisting)
- Server-side MIME type detection from magic bytes
- Glassmorphic dark UI with responsive design
- Image upload with preview for visual context
- Clipboard copy with async API and fallback
- Component and API client tests (Vitest + React Testing Library)
- GitHub Actions CI pipeline (lint, typecheck, test, build)
- Security headers in Vercel config (CSP, X-Frame-Options, etc.)
- PWA support: web app manifest, service worker, full icon set (72–512px + maskable)
- iOS home screen installation support (apple-touch-icon, meta tags)
- Icon generation script (`scripts/generate-icons.mjs`) using sharp

### Changed

- Model lineup reduced from 4 to 3 (removed Claude Haiku and Gemini Flash; added OpenAI ChatGPT-5.2)
- API contract now uses lowercase mode IDs and short model IDs (`claude-sonnet`, `chatgpt-5`, `gemini-3`)
- Environment variables now include `OPENAI_API_KEY`

---

## [2.0.0] - 2026-02-22

### Removed

- All application source code (React frontend, Vercel serverless backend, tests, components)
- Build tooling (Vite, TypeScript configs, Tailwind, PostCSS, ESLint)
- CI/CD workflows (GitHub Actions)
- PWA assets (icons, manifest, service worker)
- npm dependencies (package.json, package-lock.json)
- Deployment configs (vercel.json, index.html)

### Changed

- README.md rewritten as a product specification for rebuilding the application from scratch
- SECURITY.md simplified to policy-only (implementation details removed pending rebuild)
- CHANGELOG.md updated with full version history preserved below

### Retained

- CLAUDE.md (engineering standards and guidelines)
- README.md (product spec: features, modes, models, API contract, architecture)
- CHANGELOG.md (version history)
- SECURITY.md (vulnerability reporting policy)
- LICENSE (Apache 2.0)
- CODE_OF_CONDUCT.md
- .editorconfig
- .env.example
- .gitignore

---

## Previous Releases (v1.x — removed)

### [1.4.1] - 2026-02-21

#### Fixed

- Updated expired Google Gemini preview model IDs (`gemini-2.5-pro-preview-05-06`, `gemini-2.5-flash-preview-05-20`) to stable GA versions (`gemini-2.5-pro`, `gemini-2.5-flash`)
- Updated Anthropic model IDs to current versions: Claude Sonnet 4.6 (`claude-sonnet-4-6-20260217`) and Claude Haiku 4.5 (`claude-haiku-4-5-20251001`)

#### Changed

- Icon colors updated to match the app's red accent color scheme
- Model display names corrected to match actual model versions
- Regenerated all PWA icons from updated SVG

### [1.4.0] - 2026-02-21

#### Added

- GitHub Pages deployment workflow
- Comprehensive README with enhancement modes, supported models, feature flags, API reference, architecture diagram, and deployment guides

#### Changed

- Asset paths changed from absolute to relative for cross-deployment compatibility
- Service worker registration uses `import.meta.env.BASE_URL` for base-path-aware scope
- Upgraded Vitest from v2 to v4, ESLint plugins to latest compatible versions

#### Fixed

- GitHub Pages blank page resolved with relative asset references

### [1.3.0] - 2026-02-20

#### Added

- PWA support: web app manifest, service worker, installable on mobile and desktop
- Full PWA icon set generated from source SVG
- Image media-type auto-detection in API (PNG, JPEG, GIF, WebP)
- Image payload size validation (5 MB limit)

#### Changed

- Security headers added to Vercel config (CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy)
- API error responses no longer leak internal SDK error messages

### [1.2.4] - 2026-02-20

#### Added

- React 19 + TypeScript + Vite 6 frontend application
- Tailwind CSS 3 dark-themed UI with responsive design
- Four enhancement modes: Enhance, Expand, Clarify, Rewrite
- Multi-model targeting: Claude Sonnet 4.6 / Haiku 4.5, Gemini 2.5 Pro / Flash
- Image upload with preview for visual context
- Vercel serverless API route with Anthropic and Google AI SDK integration
- Secure zero-trust architecture
- Preview mode fallback
- Clipboard copy with fallback
- Accessible UI with ARIA attributes and keyboard navigation
- Component and API client tests (Vitest + React Testing Library)
- GitHub Actions CI pipeline
- Complete project documentation
