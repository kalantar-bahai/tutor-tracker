// Which commit is deployed, for the owner's checks. No sign-in (proxy.ts only attaches Clerk; pages ask
// for sign-in themselves), and no call to cluster-notebook, so it answers even when that is down.
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ service: 'tutor-tracker', commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null });
}
