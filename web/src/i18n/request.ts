import { getRequestConfig } from 'next-intl/server';

// English only for now. Every user-visible string is a key in messages/<locale>.json, so adding
// Spanish later is a new messages file plus choosing the locale here.
export const DEFAULT_LOCALE = 'en';

export default getRequestConfig(async () => ({
  locale: DEFAULT_LOCALE,
  // Only calendar days are shown; a fixed zone keeps server and browser text the same.
  timeZone: 'UTC',
  messages: (await import(`../../messages/${DEFAULT_LOCALE}.json`)).default,
}));
