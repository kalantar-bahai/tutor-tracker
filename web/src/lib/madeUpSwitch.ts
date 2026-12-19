/**
 * The one switch for running without cluster-notebook and without Clerk, for local development only.
 * It controls the made-up data AND the sign-in bypass together, and request() refuses while it is on,
 * so a bypassed sign-in can never reach a real cluster-notebook.
 *
 * Both conditions must hold. `next build` replaces NODE_ENV, so in a production build this is always
 * false; scripts/check-build.mjs checks that neither the switch nor the data is in the build output.
 */
export function madeUpData(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.MADE_UP_DATA === '1';
}
