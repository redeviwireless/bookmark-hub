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

The project name **Bookmarkly** and custom bookmark-mark SVG are original starting assets; check domain and trademark availability before committing to the name. The footer currently uses `support@yourdomain.com` as a placeholder. After purchasing your domain, replace this address in `index.html` with a real mailbox/forwarder you configure with your email provider. A custom domain does not automatically create an email inbox.

The open graph image and favicon are `/brand-mark.svg`. The title, description, color theme, and support link are in `index.html`; visual styles are in `style.css`.

## Notes

- The slug is generated from the business title (e.g. `Cigar Bandz` → `/cigar-bandz`). If that exact slug is taken, the server reports the conflict and the owner can edit it, e.g. `cigar-bandz-business`. No numeric suffix is added automatically.
- Public listings are visible to everyone. This build has no moderation queue, per your request.
- It is a straightforward directory MVP, not a search-engine ranking guarantee. Replace example-style promotional copy with your own final policies/terms before operating publicly. Consider adding rate limiting, abuse reporting, and backups if the directory grows.
- Netlify Functions and persistent Blobs require a Netlify deployment; opening `index.html` directly from disk will show the interface but cannot run the API.
