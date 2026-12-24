# Website development

Preserve the English, Chinese and German static website and its existing Cloudflare Pages deployment.
Do not publish source, tests, private material, or local configuration into `dist/`.

## App UI media

- When a public release changes visible UI, review the homepage, tutorials and
  social previews together. Use authentic captures of publicly available features,
  version asset URLs, and update dimensions and alternative text to match.
- Use Chinese app captures on Chinese pages and English captures on English and
  German pages. Do not fabricate a German app interface or paint controls into UI.
- Preserve the approved Space Black iPhone Air bezel. Keep capture evidence private
  and never use an unverified prerelease interface as the current public product.

## App update history

- Prepare English, Simplified Chinese and German together from the first draft of
  every version, including incoming release-task handoffs and cumulative submission
  notes. Translate missing German for a provisional draft without waiting for a
  reminder. Once formal What's New exists, use the exact six localized texts from
  the release task. Never retranslate them or approve a fingerprint from a draft.
- Before writing store metadata and again after independent API read-back, run
  the [private handoff checks](docs/release-cloud-sync.md#private-handoff-checks)
  in a clean checkout of the current website `origin/main`. Reconcile any drift
  before review submission. Use the final store text for scoped functional
  approvals. Never commit the private inputs or infer availability from a pass.
- Keep prerelease drafts private with empty release dates. The existing GitHub
  workflow synchronizes each independently verified public platform release in all
  three languages; do not create another local monitoring task. Website or store
  localization must not imply a German app interface.

- Maintain the same `/updates/`, `/zh/updates/` and `/de/updates/` pages for future app releases.
- `content/releases.json` contains reviewed public copy only. Generate all three pages
  with `npm run updates:generate`; never edit generated pages directly.
- Key entries by platform and marketing version. Build-only changes do not create
  another public entry. Correct or extend an existing entry instead of duplicating it.
- Verify the current public App Store listing and history separately for iOS and
  macOS. Never copy one platform's history, release date, or availability to the other.
- Include only publicly released versions. Review approval or pending release is
  not public availability. Website maintenance never authorizes releasing an app.
- Preserve the source release timestamp and display dates consistently in UTC.
  Missing historical notes must stay explicitly unavailable, not reconstructed.
- Review incoming trilingual, per-platform notes and status before publication.
  Public App Store text is evidence, not automatically approved website copy.
- Unless the user explicitly approves it for the specific publication, omit all
  country, region, city, and named-venue references from new public copy, metadata,
  structured data, and data files. Generalize location-specific examples. Language
  switch labels may remain English, 中文 and Deutsch.
- Do not publish internal notes, prompts, conversations, logs, implementation
  branding, or unapproved performance figures. Do not add prices or trial promises.
- Validate all three languages, platform switching, deep links, keyboard access,
  no-JavaScript reading, and mobile/desktop layouts. Run the test suites, deploy
  through the existing repository, and verify the actual production pages.
