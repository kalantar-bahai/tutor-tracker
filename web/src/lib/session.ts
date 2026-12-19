import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { madeUpData } from './madeUpSwitch';

export async function isSignedIn(): Promise<boolean> {
  if (madeUpData()) return true;
  return Boolean((await auth()).userId);
}

/** For pages: sends a signed-out visitor to sign-in. */
export async function requireSignedIn(): Promise<void> {
  if (!(await isSignedIn())) redirect('/sign-in');
}
