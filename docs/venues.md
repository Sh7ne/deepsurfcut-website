# Venue map maintenance

The map is published through the existing `Sh7ne/deepsurfcut-website` repository
and Cloudflare Pages project. All editions use `/RapidSurfingMap`
without a trailing slash, generated as the root `RapidSurfingMap.html`. The
English, Chinese, and German homepages link to the map from desktop navigation,
the mobile menu, and the footer. Europe offers an English/German language switch.
The About dialog links back to the localized homepage; the map retains a compact provider-logo overlay. Existing links to
`/venues/`, `/zh/venues/`, and `/de/venues/` redirect permanently to the unified entry. The two retired regional paths redirect to
the same entry with a region query. Pages Functions use Cloudflare's request
country to choose an edition. China, Canada, and the United States use their local editions, and
other or missing country values default to Europe in English. A region query
overrides that choice. Europe uses English unless `lang=de` is selected.
Each edition declares its stable region query as its canonical URL. The German
edition includes `lang=de`. Only the two European translations declare reciprocal
`en`/`de` language alternatives, with English as `x-default`; other regions have
different directories. Share links include the region and, when selected, German,
so the same venue opens for recipients elsewhere. The unqualified entry retains
country-based selection and points to the selected edition's canonical URL.

## Data and generated pages

`content/venues.json` is the reviewed public source. The initial directory contains
11 physical venues in China, including three seasonal outdoor venues. The Europe
and North America editions use `content/venues-europe.json` and `content/venues-north-america.json`
respectively. English and German venue copy lives in each venue’s `i18n` object. Keep private follow-up research in the separate workbook. It excludes closed,
unverified, non-deep-water, and natural-river entries from the earlier research.
Do not claim that this is a live or exhaustive list of all operating venues.

After reviewing a change:

1. Update the existing stable venue ID, copy, address, source URLs, and source date.
2. Preserve the distinction between a venue position, a containing site position,
   and an approximate position. An address or nearby park point does not verify
   the exact entrance. Never silently upgrade position accuracy.
3. Keep seasonal schedules independent per venue. An approximate operating season
   does not establish whether the venue is open on a particular day.
4. Run `npm run venues:generate`, then `npm test` and `npm run build`.
5. Verify search, filters, saved venues, map/list selection, links, share URLs,
   denied/unavailable geolocation, unavailable tiles, keyboard use, reduced motion,
   no-JavaScript content, and iPhone/desktop layouts before publication.

The main venue card and map marker select a location. On phones, selection lowers
the panel and frames the pin above the selected-venue preview. More info opens the
details, and closing them returns focus to that action. Merchant emails use their
original addresses and standard mailto links. Product contact pages retain their
separate email protection.

`npm run test:venues-browser` checks selection, unobstructed touch targets, native
and fallback double-tap zoom, single-finger panning and pinch zoom. Opening and closing
details must not accumulate empty browser-history entries. The location button
centers the visitor's position even when the saved list is empty. Empty results
and their reset button belong inside the scrollable list so they remain reachable
on small screens.

`scripts/render-venues.mjs` owns `RapidSurfingMap.html`, `venues/editions/*.txt`,
`venues/data.json`, and the generated venue pages under `rapid-surf-map/venues/`
with their `zh/` and `de/` equivalents. The edition files are static rendering inputs served
through the Pages Function and marked noindex at their asset paths.
Shared JavaScript, CSS, and provider assets remain under `venues/`; the three old
locale `venues/index.html` files must remain absent. Canonical metadata and shared
venue map links use `https://deepsurf.app/RapidSurfingMap`, with the selected view query and venue hash.
Venue shares use their localized static information pages; those pages link back
to the same region and selected map marker. Older hash links remain supported.
The sitemap lists the four stable views and generated venue pages, not the variable unqualified entry.
`scripts/venue-map-guide.mjs` maintains the localized scope, usage, source and
position explanations shown in a native disclosure in the scrollable directory.
Keep this usable without JavaScript. Update the page modification date in the
renderer and sitemap for substantive copy changes; never replace venue check
dates with a website publication date.
The build checks generated output against the source. Public assets are copied
through the existing allowlist; source data, research, scripts, tests, and local
configuration remain outside `dist/`.

`scripts/venue-pages.mjs` renders each information page from the same localized
record and reviewed contact/photo extras. Venue IDs remain unique across regions.
The 32 venues produce 46 pages because the 14 European venues have English and
German translations. Their `Place` entity IDs are shared across those translations;
page URLs, titles, canonicals and breadcrumbs identify the individual language.
Source dates, original addresses, phone ownership and position accuracy stay intact.
Do not add ratings, inferred opening hours, or exact coordinates to the markup.

Run `npm run venues:generate` after changing records or templates. It also maintains
the venue sitemap entries and removes obsolete generated venue folders only when
they contain the single owned `index.html`. Unexpected contents stop generation.
Edit data or templates rather than generated venue HTML. Root-level pages are
included by the `rapid-surf-map` build allowlist; translated pages use the existing
`zh` and `de` trees. Venue pages are static assets and do not expand Function or
map-SDK permissions.

Maps and venue information pages use the dedicated 1200 × 630 sharing image
`assets/rapid-surf-map-social-20261118.png`. Its abstract artwork does not represent
a real venue or geographic boundary. The SVG in `design/` and optional export
script in `scripts/` stay outside the published build.

Use Rapid Surfing as the sport category in the map and venue search metadata and
visible introductions. Rapid Surf Map is the map name; deep-water standing waves
describe the narrower venue scope. Preserve each venue name as its H1 and retain
reviewed technical summaries, check dates and source records. Generic labels such
as Venue details are useful for controls, but do not replace the sport category in
search titles. Export a new dated sharing asset when its public artwork changes;
the assets directory uses immutable caching.


## Websites, contacts, and photos

Add verified operator websites, public business contact channels, and photo
links to `content/venue-directory-details.json` by venue ID. A park or host
reception number must be identified as such. Keep a source for each contact.
Publish a local WebP in `venues/photos/` only when the photo depicts the venue
or its actual host site and permission or a reuse license is documented. Keep
the source, creator, license link, and the type of view in the record.
Link to the original gallery when an image cannot be republished.
List thumbnails live in `venues/thumbnails/` as small square WebP files. Record
the source page and use photos that show the listed venue, its wave, or the
building that contains it.

## Map providers and local configuration

China prioritizes Baidu JavaScript API 4.0, with a locally vendored
Leaflet 1.9.4 client and OpenStreetMap tiles as an alternative. Amap JS API 2.0 is
retained but paused until quota is available and it is explicitly enabled.
The browser remembers a successful
provider choice. Without a saved choice, it selects configured Baidu, then configured
Amap, then OpenStreetMap. Provider changes retain the directory filters, saved
venues, selected venue, and any location already shared by the visitor. Only the
selected provider's SDK is loaded; the directory and external navigation links
remain usable when a provider cannot load.

Use Node.js 22 or later and `npm run dev` for a full local preview. Copy
`.dev.vars.example` to the ignored `.dev.vars` file if it does not already exist,
then configure these values without committing them:

| Variable | Purpose |
| --- | --- |
| `BAIDU_MAP_AK` | Baidu browser JavaScript API key |
| `AMAP_MAP_ENABLED` | Opt-in switch: only `true` enables Amap; omitted or `false` keeps it paused |
| `AMAP_MAP_KEY` | Amap browser JavaScript API key |
| `AMAP_SECURITY_JSCODE` | Amap security code, available only to the server |

`GET /api/maps/config` returns enabled providers' browser keys and availability.
Browser keys are necessarily visible in browser requests; configure the appropriate
JavaScript application and allowed website domains in each provider's console.
Amap is enabled only when `AMAP_MAP_ENABLED=true` and both its browser key and
server security code are set. While paused, config returns an empty Amap key and
the proxy returns `503 map_service_disabled` without contacting Amap. Keep the
switch off while its quota is unavailable; setting credentials alone does not
resume it. Restart the local preview after changing the switch.
Baidu needs its browser key. A plain static server has no configuration endpoint,
so it offers OpenStreetMap while preserving the full static directory.

`npm run dev -- --port 4173` builds the site, copies the public `dist/` assets to
ignored `.wrangler/preview-assets/`, and starts Wrangler on `127.0.0.1`. Baidu's
worker chooses HTTP resources on an HTTP localhost page. The preview copy adds
only `http://api.map.baidu.com` and `http://*.bdimg.com` to `script-src` and
`connect-src` for `/RapidSurfingMap`, matching its existing HTTPS origins.
This exception is local-only: source `_headers` and production `dist/_headers`
keep their HTTPS allowlist. Logs stay under `.wrangler/logs/`, telemetry is disabled,
and private configuration is never copied into the preview assets. Restart
`npm run dev` after changing source assets or policies to refresh the local copy.

The Amap adapter sets `_AMapSecurityConfig.serviceHost` to the same-origin
`/api/maps/amap/_AMapService` endpoint before loading the SDK. The `/_AMapService`
suffix is part of the configured host. The Cloudflare Pages Function appends the
configured key and security code on the server. It accepts same-origin GET requests
only, bounds request and response sizes, and allows these fixed upstream paths:

| Proxy path after `/_AMapService` | Upstream origin |
| --- | --- |
| `/v4/maps` | `https://restapi.amap.com` |
| `/v4/map/styles` | `https://webapi.amap.com` |
| `/v3/assistant/coordinate/convert` | `https://restapi.amap.com` |

This is not a general map-service proxy. Additional SDK features need an explicit
endpoint review. Config and proxy responses use `Cache-Control: no-store`; upstream
errors and credentials are not reflected to the browser. Never place the security
code in generated HTML, public JavaScript, `venues/data.json`, or client storage.
Configure production map variables in the existing Cloudflare Pages project.
After updating bindings, deploy the production site and verify `/api/maps/config`
reports the expected provider availability. Local `.dev.vars` does not configure
production. Keep `AMAP_MAP_ENABLED` unset or `false` while Amap is paused.

Europe and North America use Leaflet and OpenStreetMap without fetching the domestic provider
configuration. Google Maps and Apple Maps are external navigation links. Favorites
are stored separately for each edition.

OpenStreetMap requests ordinary tiles from
`https://tile.openstreetmap.org/{z}/{x}/{y}.png` without an API key. Preserve each
provider's attribution and the browser Referer. For OpenStreetMap, use normal
browser caching; do not add prefetch, tile downloads, offline maps, or a tile-caching
service worker. Its public tile service has no availability guarantee. Access and
speed for every provider depend on the network and provider configuration.

## Coordinates

Public positions and the common adapter interface use WGS84, ordered as
`[latitude, longitude]`. Amap uses its official `AMap.convertFrom(..., 'gps', ...)`
conversion to GCJ-02; Baidu uses `BMap.Convertor.translate(..., 1, 5, ...)` to BD-09.
Conversions happen before placing or projecting a point, are cached only for the
current provider instance, and do not rewrite the public dataset. Leaflet uses
the WGS84 values directly. Do not mix WGS84, GCJ-02, and BD-09, or substitute an
unverified coordinate formula. Data obtained in another coordinate system must
be reviewed and normalized before publication, with provenance retained in
research documentation. For approximate/site-level positions, use a venue-name
search for final navigation rather than implying an exact entrance.

Official references:

- [Leaflet downloads](https://leafletjs.com/download.html)
- [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
- [Amap JavaScript API security proxy](https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode)
- [Amap coordinate conversion](https://developer.amap.com/api/webservice/guide/api/convert)
- [Baidu JavaScript API 4.0](https://lbs.baidu.com/docs/jsapi?title=jsapi4/index)
- [Amap marker URI API](https://developer.amap.com/api/uri-api/guide/mobile-web/point)
- [Baidu Web URI API](https://lbsyun.baidu.com/docs/webapi?title=mapadjustment/uri/web)
- [Apple Maps URLs](https://developer.apple.com/documentation/mapkit/unified-map-urls)

## Browser policy and privacy

Baidu's original copyright statement and filing links are displayed inside the
About dialog. Its native logo floats without a background at the map's lower
right; on mobile it appears when the venue panel is collapsed, above the panel
and separate from the bottom navigation. The adapter moves the original SDK
nodes into these two containers and restores them before retry or destruction.
Do not replace the statement with a hard-coded copy.

Map pages allow the selected providers' JavaScript, tile, and supporting resource
origins in `_headers`, including the exact OpenStreetMap tile origin. They allow
the inline styles and blob workers required by the SDKs. Baidu 4.0's official
`_jsload` / `_evalModuleCode` module loader evaluates the downloaded modules, so
`unsafe-eval` is permitted only on `/RapidSurfingMap`. Inline scripts remain
blocked, and the rest of the site keeps its existing strict policy.
The fallback asset’s route-specific `_headers` rules first detach the inherited CSP and Permissions
Policy, then replace them. Cloudflare otherwise combines matching header values.
The venue policy upgrades document requests to HTTPS. Baidu's worker imports on
HTTP localhost need the separate, local-only preview policy described above.
Restart Wrangler after changing `_headers`; rebuilding assets alone does not
necessarily replace the running preview's header policy.
The Pages Function sends its own edition-specific CSP and disables shared HTML caching. Check the final production response after a deployment; a second inherited CSP
would prevent provider resources from loading.

Geolocation is allowed only on the map page and must be requested after an
explicit user action. Favorites and the selected map provider are stored in the
current browser. The visitor's location stays in page memory for distance sorting
and map placement; it is not saved to local storage or an application database.
When a location is placed on Amap or Baidu, official coordinate conversion sends
that point to the selected provider. Amap conversion passes through the same-origin
proxy, which does not persist or log request coordinates. Switching providers
after sharing a location can send it for the new provider's conversion. Do not
claim that precise coordinates never leave the browser.

Map resources and coordinate conversions make requests to the selected provider;
navigation links open the provider chosen by the visitor. Do not add analytics or
logging of precise coordinates, conversion URLs, or favorite selections.

[Cloudflare custom headers](https://developers.cloudflare.com/pages/configuration/headers/)
