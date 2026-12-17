# Bookmarkly — Netlify business bookmarks

A responsive, standalone HTML/CSS/JavaScript business bookmarking directory. It includes account registration and sign-in, a rich-text description editor, keyword chips, clean custom slugs, public bookmark pages/links, search and filters. Netlify Functions handle API requests, passwords are stored as salted scrypt hashes, and records persist in Netlify Blobs.

## Deploy to Netlify

1. Download/unzip this folder and push the complete folder to a GitHub repository, or upload it to Netlify using a deployment method that supports Functions and npm dependencies. For the simplest reliable setup, connect the repository in Netlify (**Add new site → Import an existing project**).
2. Netlify detects `netlify.toml`, installs `@netlify/blobs`, and deploys the function. Netlify Blobs is the app's database; it is created/used by the function on the first request, with strong consistency.
3. In **Site configuration → Environment variables**, add `JWT_SECRET` with a long random value. Generate one with `openssl rand -base64 48`. Do not commit the secret into source control. Redeploy after adding it.
4. Open the deployed site, create an account, and publish a test business. Signup is immediate; there is no email verification or admin approval. Passwords are hashed on the server and a signed session token is held in the browser.
5. Optional: buy/connect your domain in Netlify and point the domain's DNS to the site. The clean business URLs will be `https://yourdomain.com/your-business-slug`.

### Local development

Install Node.js and Netlify CLI, then run `npm install`, set `JWT_SECRET` to a random local value, and run `npx netlify dev`. Netlify's local emulator supplies Blobs context to the function.

## Brand and contact

The project name **Bookmarkly** and custom bookmark-mark SVG are original starting assets; check domain and trademark availability before committing to the name. The footer and support link use `support.hyperplay.arcade@gmail.com`. To change it, edit the `EMAIL` value in your page footers (`index.html` and `directories.html`).

The open graph image and favicon are `/brand-mark.svg`. The title, description, color theme, and support link are in `index.html`; visual styles are in `style.css`.

## Notes

- The slug is generated from the business title (e.g. `Cigar Bandz` → `/cigar-bandz`). If that exact slug is taken, the server reports the conflict and the owner can edit it, e.g. `cigar-bandz-business`. No numeric suffix is added automatically.
- Public listings are visible to everyone. This build has no moderation queue, per your request.
- It is a straightforward directory MVP, not a search-engine ranking guarantee. Replace example-style promotional copy with your own final policies/terms before operating publicly. Consider adding rate limiting, abuse reporting, and backups if the directory grows.
- Netlify Functions and persistent Blobs require a Netlify deployment; opening `index.html` directly from disk will show the interface but cannot run the API.

## Pages

- `/` (`index.html`): homepage. Shows only the 10 latest listings (or the 10 best matches for a search or keyword filter), plus long-form content and FAQ.
- `/directories` (`directories.html`): every listing, 12 per page with pagination, search, keyword filters and sorting. Supports `?tag=Design&page=2&q=term`.
- Reserved slugs that users cannot take: `directories`, `api`, `index`, `admin` and a few others (see `RESERVED` in `netlify/functions/api.mjs`).

## Tracking

Google Search Console verification meta tag and the Google Tag Manager container (`GTM-KFNBD4H4`) are in the `<head>` of both pages, with the GTM `noscript` fallback right after `<body>`.

## Public business profiles and sitemap

Each new listing can include an optional direct HTTP(S) logo/image URL. It is displayed on listing cards and the public profile at `https://yourdomain.com/your-business-slug`. Existing listings without an image URL try the business website's favicon via Google's favicon service; if it cannot load, the business initial is shown. Image URLs must be publicly accessible and allow embedding; the application does not host or upload images. Signed-in listing owners can use “Edit logo URL” on their own cards to add or change the image for existing listings, or clear it to use the favicon fallback.

`/sitemap.xml` is generated from the current published listings in Netlify Blobs on each request, so new public slugs appear automatically. Profiles are rendered on the server with a canonical URL, description and Open Graph metadata; missing profiles return HTTP 404. The public profile displays the saved description as plain text. Set the optional `SITE_URL` environment variable to your preferred canonical site origin (for example `https://example.com`) if using a custom domain; otherwise Netlify's `URL` is used. Submit `https://yourdomain.com/sitemap.xml` to Google Search Console after deployment. Netlify Functions and Blobs are required for profiles and the sitemap.

## Guest posts

Open `/guest-posts.html` to browse guest posts or sign in and publish one. The guest-post editor supports text formatting, headings, lists, image URLs and at most **four links in the article content**. Cover images and in-content images use externally hosted HTTP(S) URLs (the site does not upload or host them). Each post accepts up to **eight keywords**, an SEO meta title, meta description, and a category. Authors can select a shared existing category or create one by publishing a post; other authors can then select it. Categories can also be filtered on the public posts page.

Posts and business listings share one slug namespace. Each guest post has a unique public URL at `/<slug>`, a server-rendered article with per-post title, description, keyword and Open Graph tags, and an entry in the dynamic sitemap. Article links are emitted as direct links without a `rel` attribute. Published posts appear immediately; this version does not include moderation or a post-editing workflow. Netlify deployment must install the updated `@netlify/blobs` dependency; conditional writes are used to reserve slugs and update public indexes safely. Deploy to Netlify and test using real Blobs before launching.

## Business directory categories

When publishing a business, choose an existing public directory category or add a new one for other authors to select. The homepage and directory have category filters, and the search also matches category names. Business profile categories link back to the filtered directory. Listing owners can change the category from their own card. Older listings without an explicit category continue to use their first keyword, or “Business” if they have none; owners may update them. Directory and guest-post category lists are maintained separately.

For guest posts, the featured image URL has a preview in the editor and the image appears on the guest-post card, homepage card, and public article. Use a direct, publicly accessible HTTP(S) image URL; sites that block image embedding may not display it.
