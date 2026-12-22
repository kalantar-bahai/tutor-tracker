// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';

vi.mock('next/server', () => ({ connection: async () => {} }));
vi.mock('next-intl/server', () => ({
  getTranslations: async (ns: 'legal') => (key: keyof typeof messages.legal) => messages[ns][key],
}));

import { legalContact } from '@/lib/legalContact';
import LegalContact from './LegalContact';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('LEGAL_CONTACT', () => {
  test.each([
    ['unset', undefined, null],
    ['blank', '  ', null],
    ['no email', 'The cluster secretary', { before: 'The cluster secretary', email: null, after: '' }],
    ['with an email', 'Pat Example, pat@example.com.', { before: 'Pat Example, ', email: 'pat@example.com', after: '.' }],
    ['email in angle brackets', 'Pat Example <pat@example.com>', { before: 'Pat Example <', email: 'pat@example.com', after: '>' }],
  ])('%s', (_case, value, expected) => {
    expect(legalContact(value)).toEqual(expected);
  });

  test('unset: the page still says the contact is to be added', async () => {
    vi.stubEnv('LEGAL_CONTACT', undefined);
    render(await LegalContact());
    expect(screen.getByText(messages.legal.contactPending)).toBeTruthy();
  });

  test('set: the text is shown, its email as a mailto: link', async () => {
    vi.stubEnv('LEGAL_CONTACT', 'Pat Example, pat@example.com');
    const { container } = render(<p>{await LegalContact()}</p>);
    expect(container.textContent).toBe('Pat Example, pat@example.com');
    expect(screen.getByRole('link').getAttribute('href')).toBe('mailto:pat@example.com');
  });
});
