# tutor-tracker
Enable tutors (and those accompanying them) to track and reflect on their efforts.

The app is in `web/`: Next.js (App Router) with React, TypeScript, Tailwind and Vitest. Sign-in is through
Clerk, the same instance nucleus-assistant uses. All data comes from cluster-notebook's GraphQL API and is
called only from the server, as the signed-in user. Every user-visible string is in `web/messages/en.json`
(next-intl).

## Look at the screens with made-up data

`cd web && npm install && npm run dev:made-up`, then open http://localhost:3000. This needs no database, no
cluster-notebook and no Clerk keys: you are signed in as the made-up "Sam Tutor". Saves last until the server
restarts, and saving a text that contains `fail!` fails, to show that state.

One switch (`MADE_UP_DATA=1`, `web/src/lib/madeUpSwitch.ts`) turns on both the made-up data and the sign-in
bypass, and cluster-notebook is never called while it is on. It does nothing in a production build; CI checks
the build output for it (`npm run check-build`). Screenshots: [docs/screens](docs/screens).

In every other mode the app reads from and saves to cluster-notebook. With made-up data, a gathering note
containing "stale!" shows what happens when a co-tutor saved first, and "fail!" a failed save.

## Run locally

Needs: Node 24, local Postgres, and `cluster-notebook` and `srp-client` checked out next to this repository.
Everything runs against made-up data: the local cluster-notebook database `cn_fake` and its stand-in for SRP. Nothing real is read or written.

1. A Clerk **development** instance. Use your own, or the one nucleus-assistant uses for local testing. The app
   and cluster-notebook must use the same instance.
2. Start cluster-notebook with made-up data, following its README ("Made-up data, and an app against the
   local API"):
   - set `CLERK_ISSUER` to the dev instance's issuer;
   - seed `cn_fake` with `seed-local-places`;
   - link your Clerk dev user to a made-up person with `link-account`;
   - run `uvicorn` on port 8000;
   - to see sends to the stand-in, also keep `--serve --fake-srp` running.
3. Put the dev instance's keys in `web/.env.local` (gitignored):

   ```
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...
   CLUSTER_NOTEBOOK_URL=http://localhost:8000/
   ```
4. `cd web && npm install && npm run dev`, then open http://localhost:3000 and sign in. The home page says who
   cluster-notebook thinks you are.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, then `npm run check-build`. The tests check every GraphQL document
the app sends against `../cluster-notebook/schema.graphql`. Set `CLUSTER_NOTEBOOK_SCHEMA` to point elsewhere.
The check is skipped when there is no checkout (as in CI), because cluster-notebook is private.

## To do: production (owner steps, not done yet)

- [ ] A Vercel project for `web/`.
- [ ] A production domain that the live Clerk instance accepts.
- [ ] That domain added to the live Clerk instance, and allowed by cluster-notebook (`CLERK_AUTHORIZED_PARTIES`).
- [ ] Production env in Vercel: live Clerk keys and `CLUSTER_NOTEBOOK_URL`.
- [ ] A contact for the privacy and terms pages (`legal.contactPending` in `web/messages/en.json`).
