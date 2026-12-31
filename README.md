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
`MADE_UP_VIEWER` picks who is signed in: unset, Sam tutors circles and also has the Accompanying tab (every made-up
circle is in their areas); `tutor` has no Accompanying tab; `accompanier` tutors no circle, so home opens on Accompanying.
"Circles I tutored before" (closed at first) lists two finished circles Sam tutored, with no gatherings, so their sections count in My study with no gathering, and one has no end date recorded (#72). Opening My study asks for a check of Sam's own SRP record ("Looking for additional records…"), done 5 s later and seen at the next read, 15 s on; it then adds a Grade 2 circle at another locality, a Book 4 of no activity, Book 1 tutored in Aug 2015, and two records matching no book, under the squares. A square opens its book below (`?book=`), with what Sam studied (blue) and tutored (orange) (#87). A person's page (`/people/made-up-ana`) shows their study the same way, and asks for their own SRP check when it opens; Ivy's (`/people/made-up-ivy`) is held by SRP's daily limit, so it says it continues tomorrow and isn't read again. Starting a study circle ("+ Add" on a card) offers Sam four places, and two Areas that lead to some of them (#68); `MADE_UP_CREATE_PLACES=one` or `none` shows one, or
none. A start dated before 2000 is refused, to show that state. On Sam's open circles, the Tutors and Participants cards have
a "−" on each row and their own "+ Add": an add or removal shows on the roster at once while it waits for SRP. A waiting add's "−" takes it back for its first 20 s; then it is "being sent", with no "−". Riverside has one change SRP refused, to dismiss. At the bottom of Sam's open circles, a Danger Zone deletes one (`MADE_UP_VIEWER=tutor` has none): it then waits for SRP, and nothing else is offered on it. As one who accompanies (`MADE_UP_VIEWER=tutor` has none), Sam edits any circle (#130): an ended one's people ("+ Add", and a bin that asks first), each person's Completed checkbox (#135) and its dates ("Change dates"), an open one's start date; each waits for SRP, drawn on the page, and another change is refused meanwhile. As a tutor (`MADE_UP_VIEWER=tutor`), Sam changes their open circles' start date ("Change dates"), and corrects the participants' Completed marks on Aspen, which ended ten days ago (#144). On Sam's own open circles each person's Current checkbox takes them off or puts them back; someone unticked stays listed, greyed. Their bin deletes someone added by mistake (it asks first); it waits for SRP, and they leave the roster at once. Under the Participants card, "Complete <book>" and Suspend end the
circle (as cluster-notebook will offer them, #60); the ending then waits for SRP, and nothing else changes it meanwhile. A name the search doesn't find can be added ("Add “name”…"), in either place: the tutor's person
form, with "Where" one of Sam's places. The person is kept here only (the red dot) until an administrator sends them to
SRP; a first name with `fail!` fails, to show that state.

The screens for starting a study circle and changing its people come from [activity-ui](https://github.com/kalantar-bahai/activity-ui), shared
with nucleus-assistant: a git dependency pinned to a release tag. They call cluster-notebook through this app's routes
under `web/src/app/api/activity`.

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

Checks: `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` (which runs `npm run check-build` after `next build`). The tests check every GraphQL document
the app sends against `../cluster-notebook/schema.graphql`. Set `CLUSTER_NOTEBOOK_SCHEMA` to point elsewhere.
The check is skipped when there is no checkout (as in CI), because cluster-notebook is private.

## To do: production (owner steps, not done yet)

Vercel:
- [ ] A Vercel project from this repository, with Root Directory `web`. The Next.js defaults are fine: `npm run build`
  already runs the made-up-data check, so no build command needs to be set.
- [ ] Production branch `main`. Preview deploys off, because there is no non-production cluster-notebook to point them at.
- [ ] Production environment variables: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` (the live keys of the Clerk
  instance nucleus-assistant uses), `CLUSTER_NOTEBOOK_URL`, `LEGAL_CONTACT` (below) and `CLERK_DISABLE_AUTO_PROXY=true`.
  Never set `MADE_UP_DATA`.
- [ ] `CLERK_DISABLE_AUTO_PROXY=true`, because @clerk/nextjs 7.15 otherwise proxies Clerk through `/__clerk` whenever Vercel's
  production URL is a `.vercel.app` one, but serves that path only on `.vercel.app` hosts, so sign-in on the custom domain loops
  to "no page". Without the proxy the app uses the Clerk instance's own Frontend API, shared with nucleus-assistant. Some pages
  are built ahead, so redeploy after setting it.
- Not needed: `NEXT_PUBLIC_CLERK_SIGN_IN_URL` and `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`. The app sets the sign-in
  page (`/sign-in`) and where to go after sign-in (`/`) in code, on ClerkProvider, which wins over them. Setting them to those
  values does no harm.

Domain and Clerk:
- [ ] A production domain: a subdomain of nucleus-assistant's domain, so that the same live Clerk instance serves it
  (another root domain would need Clerk's satellite domains).
- [ ] In the live Clerk instance: that origin allowed, and redirects to `/` and `/sign-in/*` if redirect URLs are restricted.

cluster-notebook (on Render):
- [ ] The exact origin (`https://` and the domain, no trailing slash) added to `CLERK_AUTHORIZED_PARTIES`. No CORS change is needed:
  the app calls cluster-notebook only from its server.
- [x] `admin load-study-sections` run in production. Run it again (preview, then `--apply`) when a read brings a new study item;
  until then, that circle shows "Sections not set up".
- [ ] Each tutor linked to their person, and the current tutor of an open circle. Anyone who uses nucleus-assistant is already
  linked (same Clerk instance). Others get an Administrator's invitation, with `admin link-account` as the fallback.

The app:
- [x] The privacy text approved (#17).
- [ ] `LEGAL_CONTACT` set in Vercel: the contact for the privacy and terms pages, as free text such as a name and an email.
  An email in it becomes a `mailto:` link. It is read when a page is requested, so it is never in the repository or the build.
  Unset, the pages say "[contact information to be added]".
- [ ] After the first deploy: `GET /api/health` returns the deployed commit (`{"service":"tutor-tracker","commit":"..."}`).
  Then sign in and record a gathering on a real phone, and try a screen reader.
