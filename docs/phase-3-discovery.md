# Phase 3 · Tool discovery, SEO, and accessibility

## Implementation

- Establish a tool catalog with stable routes, names, descriptions, and supported formats. Add category pages and relevant cross-links when enough tools are available.
- Build route-specific titles, descriptions, social metadata, and canonical URLs. Derive absolute URLs from the configured public origin and generate sitemap and robots files for deployment.
- Add accessible document structure, keyboard navigation, and usable file selection and error announcements. Review small-screen layouts, text zoom, and contrast.

## Architecture

Keep tool descriptions and navigation in prerendered HTML. Keep only the interactive workflow behind a client boundary. Reuse the global design tokens and existing components across routes. Generate crawl metadata from the published route inventory so internal navigation and sitemap entries stay aligned.

## Exit criteria

Confirm every published route works from a direct static-host URL and returns useful HTML without JavaScript. Validate metadata and sitemap against the configured origin. Complete keyboard and responsive smoke checks, pass the project quality checks, and record outstanding issues.

## Implementation notes

- The tool catalog provides stable routes, category membership, supported file formats, and related-tool links. The home page and two category pages use the same catalog and cards. Breadcrumbs and related links are in the prerendered HTML.
- Next.js exports canonical and social metadata, crawler files, and a shared PNG preview. The sitemap lists the home page, both categories, and all six tools. `SITE_URL` controls absolute URLs at build time. Preview builds omit public URLs and emit `noindex`, an empty sitemap, and a crawler disallow rule.
- The skip link moves keyboard focus into the main content. Converter controls preserve focus when files are moved or removed. Keyboard jobs move focus to Cancel, then to the download or action button when the job ends. File selection, errors, cancellation, and success have status or alert announcements.
- The app uses the existing palette, spacing, and components. Control borders were strengthened, and narrow layouts allow navigation and file controls to wrap.

## Verification

- All 15 automated tests passed, along with ESLint and the TypeScript check. Production builds passed with a test origin and with no origin. The final local export uses preview metadata because a public deployment origin has not been confirmed.
- Chromium opened all nine public pages directly from the configured static export with JavaScript disabled. It verified unique titles, exact canonical and social URLs, and navigation between home, category, and tool pages. The sitemap contained those nine URLs, robots pointed to it, and the social image was a 1,200 × 630 PNG. The preview export contained no canonical or test-origin URLs, applied `noindex` across the nine pages, and emitted an empty sitemap.
- The nine pages passed the selected axe WCAG 2.0/2.1 A and AA rules, 320px reflow checks, and a 200% root text-size check at 390px. Keyboard smoke testing covered the skip link, file selection, file reordering and removal, error and cancellation focus, and PDF and editable DOCX downloads.
- The browser checks were limited to Chromium. Screen-reader behavior and deployed hosting remain unverified.
