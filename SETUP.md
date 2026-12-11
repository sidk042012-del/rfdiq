# OffFlow setup guide

About 45 minutes. Do the steps in order. Everything starts free. Stripe only charges you a fee when someone pays.

## 1. Create the database and logins (Supabase)

1. Go to supabase.com, sign up, click **New project**. Name it `rfdiq`, set a database password (save it somewhere), pick the closest region. Wait about 2 minutes.
2. Left menu, **SQL Editor**, **New query**. Open `supabase/schema.sql` from this folder, copy everything, paste it in, click **Run**. You should see "Success".
3. Left menu, **Authentication**, **Sign In / Providers**, make sure **Email** is on. While testing you can turn **Confirm email** off, which skips the confirmation email. Turn it back on before you launch.

## 2. Put your Supabase keys in config.js

1. In Supabase, **Project Settings**, **API** (or **API Keys**).
2. Copy the **Project URL** and the **anon / public** key.
3. Open `config.js` in this folder with any text editor (Notepad is fine) and replace `https://YOUR-PROJECT.supabase.co` and `YOUR-ANON-KEY`. Save.

The anon key is meant to be public. Never paste the **service_role** key anywhere in this folder.

## 3. Put the site online

The site lives on GitHub and deploys to Cloudflare by itself.

1. Put these files in a GitHub repository (the `supabase` folder, `SETUP.md` and `tabroom-worker.js` are for you, not the website, and `.assetsignore` keeps them off the public site).
2. In Cloudflare, go to **Workers and Pages**, **Create**, **Import a repository**, and pick your repo. Name the project, leave **Build command** empty and click **Deploy**.
3. Open the project's **Settings**, **Domains and Routes**, and switch on the `workers.dev` address. That is your site link.

Then tell Supabase the address: **Authentication**, **URL Configuration**. Set **Site URL** to your link (no trailing slash) and add the same link under **Redirect URLs**, with `/**` on the end too.

At this point signup, login, password reset and private ballots all work, and the free limit is enforced. Test it with two different emails and confirm each only sees its own data.

## 4. Turn on payments (Stripe)

Stay in **test mode** (toggle at the top of the Stripe dashboard) until step 6.

1. Sign up at stripe.com.
2. **Product catalog**, **Add product**: name `OffFlow Pro`. Add a **recurring** price of $8 per month. Add a second recurring price of $80 per year. (Match `proPrice` and `annualMonths` in `index.html` if you change them.) Copy each price's ID (starts with `price_`).
3. **Developers**, **API keys**: copy the **Secret key** (`sk_test_...`).
4. **Settings**, **Billing**, **Customer portal**: click **Activate** so people can cancel and update cards.

## 5. Deploy the payment functions

In Supabase, left menu **Edge Functions**.

1. **Deploy a new function**, **Via Editor**. Name it exactly `create-checkout`. Paste the contents of `supabase/functions/create-checkout/index.ts`. Deploy.
2. Repeat for `billing-portal`.
3. Repeat for `stripe-webhook`. After deploying, open it, go to its settings, and turn **Verify JWT** OFF. Copy its URL.
4. **Edge Functions**, **Secrets**, add these:
   - `STRIPE_SECRET_KEY` = your `sk_test_...` key
   - `STRIPE_PRICE_MONTHLY` = the monthly `price_...` ID
   - `STRIPE_PRICE_YEARLY` = the yearly `price_...` ID
   - `SITE_URL` = your site link (no trailing slash)
   - `STRIPE_WEBHOOK_SECRET` = filled in at the next step
5. In Stripe: **Developers**, **Webhooks**, **Add endpoint**. Paste the `stripe-webhook` URL. Select events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Save, then copy the **Signing secret** (`whsec_...`) into the `STRIPE_WEBHOOK_SECRET` secret in Supabase.

## 6. Test a payment

Log in, go to Pricing, choose Pro, Continue to payment. Use card `4242 4242 4242 4242`, any future date, any CVC. You should land back on OffFlow and see "Pro" next to your name within a few seconds. Try **Manage billing** on your account page and cancel; it should return to Free.

To go live: finish Stripe's business verification, flip Stripe to live mode, and repeat steps 4 and 5 with the **live** keys, price IDs and a new live webhook. Turn **Confirm email** back on in Supabase. Fill in the brackets in `privacy.html` and `terms.html`.

## 7. Auto-fetch Tabroom paradigms (optional)

Deploy `tabroom-worker.js` as a Worker like you did before, then paste its link into `TABROOM_WORKER_URL` in `config.js` and commit the change. Everyone's Auto-fetch then works with no setup of their own.

## Changing things later

- **Free ballot limit:** edit `lim int := 15` in the SQL (run `schema.sql` again) and `freeBallots` in `index.html`.
- **Prices:** make new prices in Stripe and update the two price secrets, plus `proPrice` in `index.html`.
- **Updating the site:** change the files in GitHub. Cloudflare redeploys by itself in about a minute.

## Not built yet

Team plans (still a waitlist), a "delete my account" button (for now, delete the user in Supabase, Authentication, Users; their data goes with them), and admin tools.
