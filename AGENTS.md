<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## FileKit

- Preserve existing public URLs and keep the catalog, static routes, metadata and sitemap aligned.
- Keep discovery, instructions and metadata in Server Components. Keep local file access in Client Components and import heavy processors on demand.
- Use the shared design tokens and form controls. Preserve keyboard access, visible focus and readable status messages.
- Treat files as untrusted. Check relevant signatures and resource limits, escape user content, and release workers, canvases and object URLs.
- Keep file bytes, filenames and extracted text on the device. Any network-backed workflow requires a separately documented design and explicit consent.
- Only list usable workflows in the catalog. Verify real output formats and disclose processing limits.
- Run tests, lint, TypeScript and the production export. Exercise changed browser workflows with synthetic fixtures and record status in TASKS.md.
