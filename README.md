# Bookmark Hub — Netlify directory and guest posts

Business directories, browser-saved bookmarks, and guest posts. Public pages need no login. One registered account can publish **both** guest posts and directories, as many of each as it wants (**Create** menu in the header).

**Guest posts** — title (becomes the page's H1), featured image URL, short description for the blog-style card, and a rich editor: H2–H5 headings, bold/italic/underline, bullet, numbered (1.), lettered (a. / A.) and roman (i.) lists, quotes, images from URLs anywhere in the text (max 20), and up to 4 links per post (put them on keywords). No website field. Max 2,000 words.

**Directories** — business website (directories only), address, zip code, contact number, business email, services (shown as tags), optional logo/photo, and a description editor with bold only. Links are not allowed inside the description. Max 1,000 characters.

## Deploy and retain existing listings

1. Back up your current Netlify site, Netlify Blobs store, configuration, and code first. This ZIP was revised from the supplied source; if your live site runs a different version or uses a different data store/schema, test against a backup or staging site before replacing it. It cannot automatically migrate unknown systems.
2. Push the complete project (including `netlify.toml`, `package-lock.json`, `netlify/`, and `public/`) to the repository connected to the **existing** Netlify site. Use Git-based deployment so Netlify installs dependencies and builds Functions. Do not upload only the static `public/` folder or drag-and-drop this ZIP: that will not reliably build the server functions.
3. Keep the **same site and original `JWT_SECRET`** to preserve existing sessions. Netlify must have Blobs enabled and available to Functions; the code retains the `bookmarkly-data` store and reads the original `bookmark-index`, `bookmark:*`, `slug:*`, `user:*`, and `email:*` records. If there is no secret, set a long random `JWT_SECRET` in Netlify's environment variables and redeploy. Never put a secret in source control.
4. The canonical sitemap defaults to `https://bookmark-hub.netlify.app`. If the production domain changes, set `SITE_URL` to the canonical HTTPS origin and redeploy. `/sitemap.xml` is generated from existing records, so successful deletions no longer appear; `/robots.txt` advertises the sitemap. Search engines may retain an old URL in their index temporarily.
5. In a private/incognito browser, verify the list pages, existing public URLs (e.g. `/hireva`), new directory and guest-post URLs, sign-in, owner editing with prefilled fields, owner deletion, and `/sitemap.xml`. Test that another user cannot modify or delete your content. Inspect Netlify function logs if the service returns 503. No one can guarantee that the supplied ZIP's storage matches the live site without a real deployment check.

## Local development

Install Node.js 20 or later. Run `npm ci`, set `JWT_SECRET`, then run `npx netlify dev` with an authenticated Netlify CLI and linked site. Netlify's local Blobs context is required. Opening the HTML directly cannot run the API. Do not commit `node_modules`, secrets, or deployment credentials.

## Details

- Edit controls appear on your own cards on the directory/home or guest-post page. All form fields are prefilled. A changed slug makes the old URL unavailable.
- A deleted record disappears from the app and dynamic sitemap without needing a new Netlify deployment. Netlify itself hosts the functions and site; deletion removes the stored record, not the whole deployment. Search-engine caches are outside the site's control.
- Favorites are stored in the current browser, not synchronized across devices or accounts.
- Category, keywords and image URL fields are available on both types (for guest posts the image is the featured image). Use images you have permission to display.
- Records from the original ZIP with no type are treated as directories. Ownership uses the existing `ownerId`. Data from other schemas may need a migration.
- Unmoderated user-generated content can be abused. Add abuse reporting, moderation, rate limiting, email verification, regular backups, and an account-recovery process before a public launch. Public URLs and search visibility are not ranking guarantees.

## SEO, logo and sitemap (v4)

- **Logo / favicon:** `public/favicon.ico`, `favicon-48x48.png`, `favicon-96x96.png`, `favicon-192x192.png`, `apple-touch-icon.png`, `logo-512.png` and `brand-mark.svg` are linked from every page, including dynamic post and listing pages. Google reads the search-result icon from these `<link rel="icon">` tags (48x48 multiples) and from `WebSite` structured data with the name "Bookmark Hub"; it can take days or weeks to refresh.
- **Dynamic pages:** each post or listing is served by `netlify/functions/public-page.mjs`. Its `<title>` is the post title, its meta description is the post's short description (falls back to the start of the text), and its meta keywords come from the post keywords (plus services/category for directories). Directories now have an optional short description field too.
- **Sitemap:** `/sitemap.xml` lists the home page, directories, guest posts and every record with `lastmod`, plus the logo and each record's image (image sitemap). `/robots.txt` points to it.
- **Images:** local illustrations live in `public/img/`. Replace any file with a photo of your own using the same name (or edit the `<img>` tags).
- `_old-unused/` holds outdated root-level files from the earlier ZIP; Netlify publishes only `public/`.
- If you use a custom domain, set `SITE_URL` in Netlify and replace `https://bookmark-hub.netlify.app` in the three HTML files in `public/`.

## Images and links (v6)

- Pages now use only a few local graphic illustrations from `public/img/` (no Unsplash/Pexels hotlinks, so no photo credits are needed). Replace any file with your own using the same name.
- Outbound links in directories and guest posts are **dofollow**: no `rel` attribute is added, and any `rel` a user types is stripped by the sanitizer. Links still open in a new tab (`target="_blank"`).

## Advertising setup and checks

The published site is `public/`. Main pages include three labelled standard banners and a native unit. On the homepage the two 320×50 banners are positioned at the top of the main content and immediately after the hero section. Sign-in/sign-up has a separate 320×50 banner after the form; the directory and guest-post creation/editing form includes separate 300×250 and 320×50 placements, as well as the optional Sponsored link. These use the existing supplied banner codes; no new publisher ID was invented. The native unit stays in its original page location rather than moving an already-loaded ad between containers. Form banner scripts are requested once when their slots come into view, sequentially to avoid collisions in `atOptions`, without a wrapper iframe or automatic refresh. Public guest posts have a small banner after the header and a medium banner in sufficiently long articles; directory profiles have one after their description. Short articles are not split. Ads are not added to error pages, robots.txt or sitemap.xml. The code does not filter visitors by referring website.

**Delivery troubleshooting:** our direct server-side check returned an empty HTTP 200 JavaScript response for the supplied provider URLs. That is not proof of a configuration error: availability, domain approval, region, device, frequency limits, consent, blocking and provider demand can all matter. Code cannot force an ad or revenue when the network sends an empty response. In Adsterra, verify the exact deployed domain and each ad unit are approved and active; obtain fresh Get Code snippets if needed. Inspect the ad script response and dashboard impressions on the approved live domain, without clicking your own ads. Ask Adsterra to confirm the form/modal placements and that its banner script supports insertion after page load. Do not wrap provider tags in another iframe without required permission. Test genuine Google/social visits, devices and required consent; no delivery or earnings are guaranteed.

Open Graph and Twitter sharing images now use the site's 512×512 logo. The logo favicon and organization structured data remain in place. Record-specific images remain available to search engines in Article/LocalBusiness structured data.

Ad tags load automatically without a consent prompt. Obtain legal advice and install a compliant consent management platform before deployment where applicable privacy laws or the ad network require consent. Third-party scripts can access the page and visitor data; verify you trust the ad provider and its domains before deploying. Deploy only to an approved domain, verify all placements with the ad network, and use genuine traffic. Ad blockers, browsers, consent, social in-app browsers, network approval and provider rules can affect delivery. No placement guarantees fill, CPM, revenue, or account approval. Do not click your own ads or generate artificial traffic.


## Smartlink and ad-block notice

An optional link labelled Sponsored appears on the directory and guest-post index pages, the create/edit form, and public profile/post pages (the standalone homepage link was removed), and opens the supplied Smartlink in a new tab only when a visitor chooses to click it. It never automatically clicks, redirects a visitor, or replaces a visitor's intended destination. Confirm the placement with Adsterra before deployment.

`public/access-check.js` uses a cosmetic-filter bait check to show a blocking notice if an ad blocker appears active. It checks again automatically and offers a Check again button; after the check clears, the page reloads. This is best-effort, not proof that ads or payments are working. Network failures, DNS filtering, mobile/social in-app browsers and privacy tools can block ads without triggering it, and some extensions can produce false positives. Ad delivery and impression counts depend on the provider and browser. No bypass or special-case for social referrers is used. Test with real extensions and on approved staging traffic before production. Privacy/consent obligations still apply.
