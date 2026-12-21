# Orvexa

Real-time direct and group messaging, built with Next.js, Express, WebSockets, PostgreSQL and Redis.

## What it does

- Sign in with Google, then choose your own name and photo
- Saved messages: a private space for notes, files and messages kept from other chats
- Direct chats and groups; group owners can rename the group and remove people
- Messages with replies, reactions, editing, deleting, photos and files (up to 10 MB, previewed before sending)
- Online status, last seen, typing indicators and read receipts
- Unread counts, in-app notifications and optional desktop notifications
- Reconnects by itself, catches up on what was missed, and offers to resend messages that failed
- Runs on several server instances at once, kept in sync through Redis

## Run it locally

You need Node.js 22, Docker, and a Google OAuth client (type "Web application") with the redirect URI `http://localhost:3000/api/auth/google/callback`.

**1. Configure.** Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`, then fill in the Google credentials and `JWT_SECRET`.

**2. Start the backend** on port 3000:

```bash
cd backend
npm install
docker compose up -d --wait postgres redis
npx prisma migrate deploy
npx prisma generate
npm run dev
```

**3. Start the frontend** on port 3001, in a second terminal:

```bash
cd frontend
npm install
npm run dev -- -p 3001
```

Open http://localhost:3001.

If port 5432 or 6379 is already taken, set `POSTGRES_PORT` or `REDIS_PORT` before `docker compose up`, and use the same port in `DATABASE_URL` or `REDIS_URL`.

Uploads are stored in `backend/uploads` unless the Cloudinary variables are set.

## Test

The smoke test runs two real clients through the whole product: groups, messaging, receipts, presence, permissions, uploads and reconnecting. With the backend running:

```bash
cd backend
npm run db:seed
npm run smoke:multiuser
```

The seed creates two test users, which never appear in the app's people list and cannot be created in production. Neither may be connected elsewhere while the test runs. To check that instances stay in sync, start a second backend on another port and set `SMOKE_API_URL_B` to its address. If the server stores uploads in Cloudinary, set `SMOKE_SKIP_UPLOAD=1` so that the test does not leave files there.

GitHub Actions runs the builds, linting and both smoke tests on every pull request.

## How it is organised

```
backend/src
  modules/     one folder per feature: routes > controller > service > repository
  socket/      WebSocket server
    handlers/    one per incoming event
    emitters/    outgoing events
    schemas/     validation of incoming events
    managers/    connections, room membership and presence
    utils/       includes passing events between instances through Redis
  database/    Prisma schema and migrations

frontend/src
  components/  interface
  store/       client state (Zustand)
  services/    HTTP calls
  lib/socket/  connection, reconnecting, and applying events to the stores
```

Permissions are checked in the services, so HTTP and WebSocket requests follow the same rules.

## Deploy

**Backend on Render.** Create a PostgreSQL database, a Key Value (Redis) instance, and a Docker web service with the root directory `backend`. Set the variables from `backend/.env.example`:

- `CLIENT_URLS`: the Vercel address
- `GOOGLE_CALLBACK_URL`: `https://<render-address>/api/auth/google/callback`, also added to the Google OAuth client
- the three Cloudinary variables; Render's disk is cleared on every deploy, so local uploads would be lost

Migrations are applied when the container starts.

**Frontend on Vercel.** Import the repository with the root directory `frontend` and set:

- `NEXT_PUBLIC_API_URL`: `https://<render-address>`
- `NEXT_PUBLIC_WS_URL`: `wss://<render-address>/ws`

These two are read at build time, so redeploy after changing them.

## Interface components

Dialogs, menus, buttons and tooltips come from [coss ui](https://coss.com/ui), loaders from [Dot Matrix](https://dotmatrix.zzzzshawn.cloud), the sign-in background (Silk) from [React Bits](https://reactbits.dev), and the chat background, typing shimmer, photo-preview beam, sign-in button, theme switch and entrance animation from [Magic UI](https://magicui.design), and icons from [Phosphor](https://phosphoricons.com). Their source is in `frontend/src/components/ui`; `components.json` lists the registries for adding more.
