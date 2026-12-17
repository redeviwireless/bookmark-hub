# Bookmark Hub — Netlify directory and guest posts

Business directory, browser-saved bookmarks, and guest posts. Public directory profiles and guest posts do not require a login. Authors sign in to create, edit, or delete their own content. A listing's website counts as one of the directory's four permitted links, along with links in its description. Directory descriptions are limited to 1,000 text characters; guest posts are limited to 2,000 words. The API enforces the limits too.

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
- New category and optional image URL fields are available on both content types. Use images you have permission to display. The work images are credited to XPS and Austin Distel on Unsplash; it is illustrative, not a claim about any listing.
- Records from the original ZIP with no type are treated as directories. Ownership uses the existing `ownerId`. Data from other schemas may need a migration.
- Unmoderated user-generated content can be abused. Add abuse reporting, moderation, rate limiting, email verification, regular backups, and an account-recovery process before a public launch. Public URLs and search visibility are not ranking guarantees.
