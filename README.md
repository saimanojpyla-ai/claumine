# CLAUMINE — APK Download Website

A responsive dark-professional Android app directory with a Supabase-powered admin dashboard.

## Included
- Public app directory with search and category filters
- App cards with icon, category, version, description and APK download
- Admin email/password sign-in
- Admin-only upload, edit, publish/unpublish and delete
- Database and Storage Row Level Security policies
- Mobile-friendly layout

## Free setup and important limits
This starter uses:
- **GitHub Pages** for free static website hosting
- **Supabase Free** for authentication, app metadata and APK storage

Current Supabase Free limits include **1 GB file storage**, **50 MB maximum per file**, and **5 GB cached + 5 GB uncached egress**. Free projects may pause after one week of inactivity. These are service limits, not a promise of unlimited downloads. Check the provider's current terms before launch.

## Step 1 — Create Supabase project
1. Open https://supabase.com/ and create a free account/project.
2. Give the project a name such as `claumine`.
3. Wait for it to finish provisioning.
4. In Project Settings → API, copy:
   - Project URL
   - Publishable key (or legacy anon public key)
5. Do **not** copy or publish the `service_role` / secret key.

## Step 2 — Create database and storage policies
1. In Supabase, open SQL Editor.
2. Create a new query.
3. Open `supabase-setup.sql` from this ZIP, copy all its contents, and paste into SQL Editor.
4. Run it. It creates the app table, profiles table, storage bucket and security policies.

## Step 3 — Create your admin account
1. In Supabase, open Authentication → Users.
2. Add a user with your admin email and a strong password (or use the signup flow if enabled).
3. Copy that user's UUID from the Users table.
4. In SQL Editor, run this command after replacing the placeholder:
   `update public.profiles set is_admin = true where id = 'YOUR-USER-UUID';`
5. Keep the password private. Do not share it with anyone.

## Step 4 — Connect CLAUMINE
1. Open `app.js` in a code editor.
2. At the top, replace:
   - `PASTE_YOUR_SUPABASE_PROJECT_URL`
   - `PASTE_YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY`
3. Save the file. The publishable/anon key is designed for browser use; the SQL security policies protect admin operations. Never place a secret/service-role key in this file.

## Step 5 — Test before publishing
1. Open `index.html` in a local web server or deploy it to GitHub Pages.
2. Open the website and tap **Admin**.
3. Sign in with the account you promoted to admin.
4. Upload an APK under 50 MB, add its details, and choose whether to publish it.
5. Open the public home page and test the download link.

## Step 6 — Free GitHub Pages hosting
1. Sign in to GitHub and create a new **public** repository named `claumine`.
2. Upload all files from this folder (`index.html`, `styles.css`, `app.js`, `supabase-setup.sql`, `README.md`).
3. In the repository, open Settings → Pages.
4. Under Build and deployment, choose **Deploy from a branch**.
5. Select `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to publish. Your site address will appear on the Pages screen.

## Notes
- This project is a frontend starter; it is not live until you connect Supabase and deploy it.
- APK uploads are limited to 50 MB on the Supabase Free plan. Storage is limited to 1 GB, and download bandwidth is limited. If you need larger files or heavy traffic, a different storage plan/provider will be required.
- Only upload APKs you own or are authorized to distribute. Check files and app permissions before publishing. Users should install only apps they trust.
- Use HTTPS hosting. Do not weaken the SQL security policies or expose private keys.
