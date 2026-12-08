# Deploy FileKit to Cloudflare Pages

FileKit builds to a static `out/` directory. The Pages project serves that directory and the browser performs file conversions. No Pages Functions, server runtime, or OpenNext adapter are required.

## Build settings

Import the existing GitHub repository into a **Pages** project and use the following settings. The repository’s current branch is `main`.

| Setting | Value |
| --- | --- |
| Framework preset | Next.js (Static HTML Export) |
| Production branch | `main` |
| Root directory | Leave blank to use the repository root |
| Build system version | Version 3 |
| Build command | `npm ci && npm run build` |
| Build output directory | `out` |
| Node.js | `24.20.0` from the committed `.node-version` |

`npm run build` prepares all worker assets, runs the Next.js export, and checks the Pages file count, per-file size, required worker files, and legacy redirects. Use the build command above so npm lifecycle scripts run. Cloudflare’s preset supplies a different default command. [Static Next.js preset](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/) · [Build image and version overrides](https://developers.cloudflare.com/pages/configuration/build-image/) · [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

## Build environment variables

| Name | Production | Preview |
| --- | --- | --- |
| `SKIP_DEPENDENCY_INSTALL` | `1`. The explicit build command runs `npm ci`. | `1` |
| `SITE_URL` | `https://filekit-89x.pages.dev`. Use the exact public HTTPS origin without a path, query, or fragment. Required for indexing. | Leave unset. Cloudflare builds of branches other than `main` ignore it. |
| `CONTACT_EMAIL` | Set to the approved public support address before launch. | Optional |
| `GOOGLE_SITE_VERIFICATION` | Optional. Use Google’s tag content only if verifying a URL-prefix property by HTML tag. | Leave unset |
| `BING_SITE_VERIFICATION` | Optional. Use Bing’s HTML tag content if using that verification method. | Leave unset |
| `FILEKIT_AD_FRAME_URL` | Leave unset. Reserved for a future approved guide ad setup. | Leave unset |
| `NEXT_TELEMETRY_DISABLED` | Optional. Set to `1` to disable Next.js build telemetry. | Same |
| `NODE_VERSION` | Optional. If set in the dashboard, use `24.20.0` to match the repository. | Same |
| `NPM_VERSION` | Optional. Use `11.19.0` to match the local verification environment. | Same |

Cloudflare provides `CF_PAGES` and `CF_PAGES_BRANCH`. Keep their platform values and keep the Pages production branch aligned with the app’s `main` check. FileKit does not infer its canonical origin from `CF_PAGES_URL`. [Pages environment variables](https://developers.cloudflare.com/pages/configuration/build-configuration/#environment-variables)

For local verification, `FILEKIT_TEST_PORT` overrides the loopback port. Set `PLAYWRIGHT_CHANNEL=chrome` for installed Chrome. Set `PLAYWRIGHT_BROWSER=firefox` or `webkit` after installing that Playwright browser, with `PLAYWRIGHT_CHANNEL` unset. These variables are for local tests.

## Custom domain and indexing

1. The current production site uses `https://filekit-89x.pages.dev`. Leave `SITE_URL` unset in Preview. The export adds `X-Robots-Tag: noindex` only to branch and hash hostnames such as `<branch>.filekit-89x.pages.dev`. Cloudflare also applies that header by default to preview deployments. Use Cloudflare Access for previews that require restricted access. [Pages headers](https://developers.cloudflare.com/pages/configuration/headers/) · [Preview access and indexing](https://developers.cloudflare.com/pages/configuration/preview-deployments/)
2. When moving to a custom domain, use **Custom domains** in Pages to associate the new hostname. For a root domain, use an active Cloudflare zone and its assigned nameservers. For a subdomain with external DNS, create the CNAME to the assigned project hostname after adding the domain in Pages. Wait for the domain and HTTPS certificate to be active. [Cloudflare custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
3. Update Production `SITE_URL` to the new HTTPS origin and rebuild `main`. Verify HTTPS and redirect any alternate custom hostnames to the chosen hostname.
4. Redirect the old production Pages hostname to the new domain using a Cloudflare Bulk Redirect once the new origin is ready. Use a 301. Enable subpath matching, preserve the path suffix and query string, and leave Include subdomains off so branch and hash previews remain usable. [Redirect the Pages hostname](https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/)

The indexable build publishes **64 sitemap URLs** from the actual route inventory. It lists 50 canonical tools, five categories, five guides, the homepage, All tools, About and Blog. The six old tool URLs send permanent redirects to their counterparts under `/tools/`. The current crawl inventory excludes HEIC-to-JPG, contact and policy draft pages, 404 pages and legacy URLs.

The production `robots.txt` permits crawling and points to the HTTPS sitemap. A build without a confirmed origin has no canonical URLs, emits `noindex` metadata, and leaves its sitemap empty. Its `robots.txt` omits the sitemap directive and lets crawlers read the `noindex` tag. [Google’s noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing)

### Search Console reports an X-Robots-Tag error

Deploy the revision whose exported `_headers` applies `X-Robots-Tag: noindex` only to the two-label Pages preview pattern. In Cloudflare, check that the successful **Production** deployment uses that revision and the current Production `SITE_URL`. Verify the homepage and a tool return HTTP 200 with no `X-Robots-Tag: noindex`, and confirm that a branch or hash preview still returns the header. If the old directive persists on the new production revision, inspect any additional Cloudflare response header rules.

```powershell
curl.exe -fsS -D - -o NUL https://filekit-89x.pages.dev/
curl.exe -fsS -D - -o NUL https://filekit-89x.pages.dev/tools/pdf-to-word/
curl.exe -fsS https://filekit-89x.pages.dev/robots.txt
```

Once the live headers are correct, use **URL Inspection → Test live URL** in Search Console. When it reports that indexing is allowed, request indexing. [Google URL Inspection](https://support.google.com/webmasters/answer/9012289)

## Headers, caching and static assets

- `public/_headers` and `public/_redirects` are copied to the export root for Pages to read. `out/404.html` is served for missing pages and assets with HTTP 404.
- Security headers include nosniff, frame protection, a referrer policy, and a Content Security Policy. The policy permits same-origin worker assets and fonts, Blob workers and previews, and browser execution of WebAssembly. Inline scripts and styles support the static Next.js output and UI controls. External frames are disabled.
- Fingerprinted Next.js assets and versioned PDF.js and QPDF assets use one-year immutable caching. Pages’ default revalidation applies to HTML and other mutable routes. Crawler files and unversioned worker entries explicitly revalidate. Keep the default Pages caching behavior for those files when adding zone cache rules.
- Serve `.js` and `.mjs` as JavaScript, `.wasm` as `application/wasm`, and fonts as `font/woff2`. Serve the sitemap as XML, robots as plain text, and the social preview as PNG. Validate these on the custom host before launch. [Serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- The local export contained 582 files. The largest file was QPDF’s 2,200,791-byte WASM, followed by the 1,271,915-byte PDF.js worker. Both are below the 25 MiB asset limit. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

## Post-deployment verification

1. On the custom HTTPS domain, open the homepage, `/all-tools/`, `/tools/pdf-to-word/`, `/tools/compress-pdf/`, and a blog guide. Inspect the HTML for the matching custom-domain canonical, social metadata, and breadcrumbs. Open `/share-image.png`.
2. Check `/sitemap.xml` for 64 URLs and `/robots.txt` for its HTTPS sitemap directive. Check that an old route such as `/pdf-to-word/?source=bookmark` sends a 301 to `/tools/pdf-to-word/?source=bookmark`. Verify an unknown URL returns the custom HTTP 404.
3. Check response headers on a preview and on `/pdfjs/6.5.438/pdf.worker.min.mjs`, `/qpdf/0.1.2/qpdf-core.wasm`, and `/pdf-compression-worker.js`. Compare MIME types, cache directives and CSP with the expected rules above. Worker version paths follow the installed dependencies. Check previews remain non-indexable and the production hostname lacks a `noindex` HTTP header.
4. In a fresh browser profile, convert a synthetic PDF to Word, compress a PDF, extract a ZIP, and convert an image. Open the downloads and use the Network panel to verify that requests remain same-origin, with file bytes and filenames absent from requests. Test a mobile viewport.
5. If a deployment breaks, use **Deployments → All deployments → Rollback to this deployment** on the last verified production deployment. Recheck the origin and crawler behavior after rolling back. Keep the previous Git revision and its settings so you can rebuild it if Pages no longer retains it. [Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)

## Local performance

The homepage used to prefetch nearby tool pages, including their static route payloads, while loading. Tool cards now fetch their destination on navigation. The homepage still exposes ordinary links in static HTML.

Lighthouse 13.7.0 ran once per route before and after the change with mobile emulation against the Windows loopback server. The earlier score of 85 came from a different run. This pass’s starting homepage run scored 94.

| Route | Performance before → after | LCP before → after | CLS | Total blocking time before → after | Initial script transfer after |
| --- | --- | --- | --- | --- | --- |
| Home | 94 → 100 | 1.19 s → 1.01 s | 0 | 293 ms → 54 ms | 504 KiB |
| PDF to Word | 95 → 100 | 0.93 s → 0.91 s | 0 | 269 ms → 67 ms | 571 KiB |

On the homepage the measured route-prefetch traffic fell from 88 KiB to 26 KiB. Initial JavaScript transfer was essentially unchanged. The measured homepage scripts totaled 500 KiB on disk and 153 KiB when locally gzipped. PDF to Word used 565 KiB on disk and 175 KiB when gzipped. The gzip figures are calculated from the assets. The loopback transfer values were measured without CDN compression. Real-user Core Web Vitals and Cloudflare CDN performance remain unmeasured.

## Local release verification

- `npm ci`, ESLint, TypeScript, 39 Node tests, and the production export passed. The npm audit reported zero known vulnerabilities. The lockfile includes the Linux x64 native packages needed by the Pages build. The actual Cloudflare build and edge responses still need a deployed check.
- Chrome passed all 19 tests. Browser-level fixtures exercised lossless PDF compression, editable Word generation, ZIP extraction, real image output, and same-origin asset requests with local files. The build with a fixture origin verified all canonical URLs. A branch preview that inherited that origin and the final originless export both returned an empty sitemap and emitted `noindex` metadata.
- Playwright Firefox passed 17 of 19 tests in the final full run. Both WebP converters emitted valid WebP MIME, container signatures and dimensions in Firefox, but Playwright’s Windows Firefox download event timed out for those files. Treat Firefox WebP saving as unverified.
- Playwright WebKit passed 18 tests on the first attempt and the remaining PDF range test on retry. A focused run passed after waiting for the preview thumbnails before interacting with the range controls.
- Real Safari and LibreOffice were unavailable here. Playwright WebKit is a separate test engine. Windows Narrator is installed and a manual interactive pass remains open. Keyboard checks in Playwright cover focus and activation on the tested paths.

## Search engine ownership and submission

1. In Google Search Console, create a **Domain** property and use the DNS record Google gives you. If you prefer a **URL-prefix** property, enter the exact HTTPS origin and select HTML tag verification. Copy only the tag’s `content` value into Production `GOOGLE_SITE_VERIFICATION`, rebuild, and complete verification in Search Console. [Google ownership verification](https://support.google.com/webmasters/answer/9008080)
2. After the live sitemap check, submit `sitemap.xml` in Search Console’s **Sitemaps** report and inspect the homepage and one canonical tool in **URL Inspection**. Sitemap submission helps discovery. Indexing decisions remain with the search engine. [Google sitemap submission](https://support.google.com/webmasters/answer/7451001)
3. In Bing Webmaster Tools, verify the same domain using Bing’s offered verification options. For the HTML tag option, put its `msvalidate.01` content into Production `BING_SITE_VERIFICATION` and rebuild. Submit the same HTTPS sitemap. Verification tags are static metadata and do not load trackers. [Bing verification](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b)

## Monetization

Keep Cloudflare Web Analytics, Zaraz, AdSense, Google Analytics and the guide ad frame disabled at launch. Before enabling a provider, review its eligibility and placement rules, use only approved account identifiers, arrange any required consent, and update the policies and CSP. Test that file workflows still make no third-party requests or disclosures. [Commercial readiness](docs/commercial-readiness.md)

## Changed files

| Area | Files |
| --- | --- |
| Hosting and documentation | `public/_headers`, `public/_redirects`, `.node-version`, `.env.example`, `CLOUDFLARE_DEPLOYMENT.md`, `README.md`, `TASKS.md`, `docs/phase-4-release.md` |
| Build and tests | `package.json`, `.github/workflows/ci.yml`, `scripts/verify-export.mjs`, `scripts/serve-export.mjs`, `playwright.config.ts`, `tests/site-metadata.test.ts`, `tests/e2e/filekit.spec.ts` |
| SEO | `src/lib/site-metadata.ts`, `src/app/layout.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/[tool]/page.tsx`, and the About, All tools, Blog, guide, Contact, and three policy pages |
| Shared UI | `src/components/breadcrumbs.tsx`, `src/components/category-page.tsx`, `src/components/tool-list.tsx`, `src/components/tool-form.tsx` |
