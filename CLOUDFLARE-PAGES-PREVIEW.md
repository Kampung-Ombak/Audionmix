# Cloudflare Pages — Isolated Preview Setup

This file documents the isolated Cloudflare Pages Preview project for AUDIONMIX.

## Scope and safety
- Source repository: `Kampung-Ombak/Audionmix`
- Source branch: `preview/cloudflare-origin-isolation`
- This branch was created from `main` for origin isolation only.
- No application code, UI, lyrics storage, service worker, or authentication code is changed by this setup.
- Do not merge this branch into `main` as part of the Preview setup.
- Do not configure a custom domain, Worker binding, production API secret, or Production resource.
- Keep the existing GitHub Pages site unchanged.

## Cloudflare Pages project settings
- Suggested project name: `songnmfy-audionmix-preview`
- Git provider: GitHub
- Repository: `Kampung-Ombak/Audionmix`
- Project production branch: `preview/cloudflare-origin-isolation` (this is the isolated branch for this new Preview-only Pages project; it is not the repository's `main` branch)
- Framework preset: None
- Build command: leave blank (static HTML; no build step)
- Build output directory: `.` (repository root, where `index.html`, `manifest.json`, and `sw.js` are located)
- Root directory: `/` or leave the default repository root
- Environment variables: none
- Custom domains: none; use only the unique `*.pages.dev` hostname

## Validation after the Pages project is created
1. Confirm the deployed URL is a unique `*.pages.dev` hostname.
2. Confirm the page title and AUDIONMIX interface load.
3. Confirm lyrics storage still works after a reload.
4. Confirm the service worker registers under the new origin and remains scoped to this app.
5. Confirm the existing GitHub Pages URL still works and has not changed.
6. Do not integrate app-scoped CORE session tokens until the separate origin has been verified.

Cloudflare reference: https://developers.cloudflare.com/pages/get-started/git-integration/
