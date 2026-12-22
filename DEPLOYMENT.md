# Deploying Orvexa for free

| Part | Service | Good to know |
|---|---|---|
| Web app (`frontend`) | **Vercel** Hobby | Deploys on every push to `main` |
| API (`backend`) | **Render** free web service | Sleeps after 15 quiet minutes; waking takes about a minute |
| Redis | **Render Key Value** free | One per workspace, kept in memory only |
| PostgreSQL | **Neon** free | Render's own free database is deleted after 30 days |
| Photos and files | **Cloudinary** free | Render's disk is wiped on every restart |
| Sign-in | **Google OAuth** | |

The steps assume the names `orvexa-api` (Render) and `orvexa` (Vercel). If a name is taken you get a slightly different address: use the real one wherever these appear.

## 1. Code

Everything to deploy must be on `main` on GitHub.

## 2. Database: Neon

1. Create a project in the region **AWS Asia Pacific (Singapore)**, next to the Render region in `render.yaml`.
2. Open **Connect**, turn **Connection pooling** off, and copy the address. It looks like `postgresql://user:password@ep-….aws.neon.tech/neondb?sslmode=require`.

## 3. Uploads: Cloudinary

Copy the **cloud name**, **API key** and **API secret** from the dashboard.

## 4. API: Render

1. **New → Blueprint**, and pick this repository. Render reads [`render.yaml`](render.yaml).
2. Fill in what it asks for:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | the Neon address |
   | `CLIENT_URLS` | `https://orvexa.vercel.app` (no slash at the end) |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from your Google OAuth client |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | from Cloudinary |

   `JWT_SECRET` and `REDIS_URL` are filled in for you.
3. Press **Apply**. When it is live, `https://orvexa-api.onrender.com/health` answers `{"status":"ok"}`.

### Redis

If Render says you already have a free Key Value (another project uses it), create a free Redis database elsewhere, for example at Upstash. In `render.yaml`, remove the `orvexa-redis` service and replace the `fromService` block of `REDIS_URL` with `sync: false`, push, and paste the `rediss://…` address when asked.

## 5. Web app: Vercel

1. **Add New → Project**, and import this repository.
2. Set **Root Directory** to `frontend`. Vercel detects Next.js; leave the build settings alone.
3. Add the environment variables:

   ```
   NEXT_PUBLIC_API_URL = https://orvexa-api.onrender.com
   NEXT_PUBLIC_WS_URL  = wss://orvexa-api.onrender.com/ws
   ```

4. Press **Deploy**. These two are built into the app, so redeploy after changing them.

## 6. Google sign-in

In Google Cloud Console → **APIs & Services → Credentials → your OAuth client**, add this **Authorized redirect URI** and keep the localhost one for development:

```
https://orvexa-api.onrender.com/api/auth/google/callback
```

While the OAuth consent screen is in **Testing**, only the test users listed there can sign in. Publish it to let anyone in.

## 7. Connect the two

If Vercel gave you another address than the one in `CLIENT_URLS`, correct it under **orvexa-api → Environment**. Render restarts the API by itself.

Then check: sign in, send a message from two accounts, upload a photo, and open the site on a phone.

## When something is wrong

| What you see | What to do |
|---|---|
| Google says `redirect_uri_mismatch` | The address in step 6 must match exactly, including `https` |
| After sign-in you land on the wrong site | `CLIENT_URLS` must start with the Vercel address |
| Browser console mentions CORS | `CLIENT_URLS` must equal the site's address: `https://`, no slash at the end |
| "Reconnecting…" never goes away | `NEXT_PUBLIC_WS_URL` must start with `wss://` and end in `/ws`; redeploy Vercel |
| The first visit takes a minute | The API was asleep. This is how the free plan works |
| Render log: "Missing or invalid environment variables" | It lists the names; add them under Environment |
| Render log: migration errors | Use Neon's direct address (pooling off) |

All free web services in a Render workspace share 750 hours a month. That covers one that never sleeps, so keep-awake pings for several projects will use the hours up.
