// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { CircleOverview, CircleSummary } from '@/lib/clusterNotebook/types';
import type { ShownCreate } from '@/lib/nucleusAssistant';

vi.mock('@/app/actions', () => ({ tutorCirclesAction: vi.fn() }));

import AreaCircles from './AreaCircles';
import CircleList from './CircleList';
import { ChangePeopleLink } from './NucleusAssistant';

const book = { key: '1', number: 1, title: 'Reflections' };
const mine: CircleSummary = { id: 'c', title: 'Riverside', book, unitNumber: null, placeId: 'north', participantCount: 2, unheld: [], lastGathering: null };
const area: CircleOverview = {
  id: 'a', title: 'a', completed: false, book, unitNumber: null, place: 'Northside', placeId: 'north', startedOn: '2026-09-07',
  tutors: [], participantCount: 3, sectionsDone: 4, sectionTotal: 33, lastGatheringOn: null,
};
const create = (more: Partial<ShownCreate> = {}): ShownCreate => ({
  id: 'ch1', status: 'waiting', summary: 'Start Book 1', book: 'Book 1', startDate: '2026-12-20', participantCount: 1, tutorFirstNames: ['Ana'],
  place: { id: 'n1', kind: 'nucleus' }, href: null, ...more,
});
const ADD = 'https://na.example.org/?activities=sc&new=1';
const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);
const startLink = () => screen.queryByRole('link', { name: 'Start a study circle' });

afterEach(cleanup);

describe('starting a study circle on nucleus-assistant', () => {
  test('"+ Add" shows on "Study circles I tutor" only with a place to start one in', () => {
    show(<CircleList circles={[mine]} addHref={ADD} />);
    expect(startLink()?.getAttribute('href')).toBe(ADD);
    expect(startLink()?.textContent).toBe('+ Add');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Study circles I tutor');
    cleanup();
    show(<CircleList circles={[mine]} addHref={null} />);
    expect(startLink()).toBeNull();
  });

  test('"+ Add" shows on "Circles in your areas" the same way', () => {
    show(<AreaCircles circles={[area]} today="2026-12-23" addHref={ADD} />);
    expect(startLink()?.getAttribute('href')).toBe(ADD);
    cleanup();
    show(<AreaCircles circles={[area]} today="2026-12-23" />);
    expect(startLink()).toBeNull();
  });

  test('a start waiting for SRP is a plain row in nucleus-assistant\'s format, with no status words', () => {
    show(<CircleList circles={[mine]} creates={[create(), create({ id: 'ch2', participantCount: 3, tutorFirstNames: ['Ana', 'Bo'] })]} />);
    expect(screen.getByText('Book 1 · since Dec 20, 2026 · 1 participant · Ana')).toBeTruthy();
    expect(screen.getByText('Book 1 · since Dec 20, 2026 · 3 participants · Ana, Bo')).toBeTruthy();
    // Only the circle itself opens.
    expect(screen.getAllByRole('link').map(l => l.getAttribute('href'))).toEqual(['/circles/c']);
    expect(screen.queryByText(/SRP/)).toBeNull();
  });

  test('a refused or failed start says so in nucleus-assistant\'s words, and opens it there to dismiss it', () => {
    const there = 'https://na.example.org/?nucleus=n1&activities=sc';
    show(<AreaCircles circles={[]} today="2026-12-23"
      creates={[create({ status: 'refused', href: there }), create({ id: 'ch2', status: 'failed', summary: 'Start Book 2', href: there })]} />);
    expect(screen.getByText('SRP refused “Start Book 1”. It was undone.')).toBeTruthy();
    expect(screen.getByText('“Start Book 2” couldn’t be sent to SRP. It was undone.')).toBeTruthy();
    expect(screen.getAllByRole('link').map(l => l.getAttribute('href'))).toEqual([there, there]);
  });

  test('changing people: "+ Add" labelled for adding or removing participants', () => {
    show(<ChangePeopleLink href="https://na.example.org/?activity=c" />);
    const link = screen.getByRole('link', { name: 'Add or remove participants' });
    expect([link.textContent, link.getAttribute('href')]).toEqual(['+ Add', 'https://na.example.org/?activity=c']);
  });
});
