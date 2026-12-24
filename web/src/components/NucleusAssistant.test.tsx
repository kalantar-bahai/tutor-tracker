// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { CircleCreate, CircleOverview, CircleSummary } from '@/lib/clusterNotebook/types';

const { dismissCircleCreateAction, refresh } = vi.hoisted(() => ({ dismissCircleCreateAction: vi.fn(), refresh: vi.fn() }));
vi.mock('@/app/actions', () => ({ tutorCirclesAction: vi.fn(), dismissCircleCreateAction }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

import AreaCircles from './AreaCircles';
import CircleList from './CircleList';
import { ChangePeopleLink } from './NucleusAssistant';

const book = { key: '1', number: 1, title: 'Reflections' };
const mine: CircleSummary = { id: 'c', title: 'Riverside', book, unitNumber: null, placeId: 'north', participantCount: 2, unheld: [], lastGathering: null };
const area: CircleOverview = {
  id: 'a', title: 'a', completed: false, book, unitNumber: null, place: 'Northside', placeId: 'north', startedOn: '2026-09-07',
  tutors: [], participantCount: 3, sectionsDone: 4, sectionTotal: 33, lastGatheringOn: null,
};
const create = (more: Partial<CircleCreate> = {}): CircleCreate => ({
  id: 'ch1', status: 'waiting', summary: 'New study circle: Book 1', book: 'Book 1', startDate: '2026-12-20', participantCount: 1, tutorFirstNames: ['Ana'], ...more,
});
const ADD = 'https://na.example.org/?activities=sc&new=1';
const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);
const startLink = () => screen.queryByRole('link', { name: 'Start a study circle' });

afterEach(() => { cleanup(); dismissCircleCreateAction.mockReset(); refresh.mockReset(); });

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
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
  });

  test('a refused or failed start says so in nucleus-assistant\'s words, with Dismiss', () => {
    show(<AreaCircles circles={[]} today="2026-12-23" creates={[
      create({ status: 'refused' }), create({ id: 'ch2', status: 'failed', summary: 'New study circle: Book 2' }),
      create({ id: 'ch3', status: 'unknown', summary: 'New study circle: Book 3' }),
    ]} />);
    expect(screen.getByText('SRP refused “New study circle: Book 1”. It was undone.')).toBeTruthy();
    expect(screen.getByText('“New study circle: Book 2” couldn’t be sent to SRP. It was undone.')).toBeTruthy();
    expect(screen.getByText('SRP didn’t answer, so “New study circle: Book 3” may or may not be in SRP. Check SRP, or ask your coordinator, before trying again.')).toBeTruthy();
    const buttons = screen.getAllByRole('button', { name: 'Dismiss' });
    expect(buttons.map(b => b.getAttribute('aria-describedby'))).toEqual(['start-ch1', 'start-ch2', 'start-ch3']);
    expect(screen.queryAllByRole('link')).toEqual([]);
  });

  test('Dismiss asks cluster-notebook, then reads the card again; if it can\'t, it says why', async () => {
    dismissCircleCreateAction.mockResolvedValueOnce(null);
    show(<CircleList circles={[]} creates={[create({ status: 'refused' })]} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Dismiss' })));
    expect(dismissCircleCreateAction).toHaveBeenCalledWith('ch1');
    expect(refresh).toHaveBeenCalledTimes(1);
    dismissCircleCreateAction.mockResolvedValueOnce('failed');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Dismiss' })));
    expect(screen.getByRole('alert').textContent).toBe('Not dismissed. Couldn’t reach the server. Try again in a moment.');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test('changing people: "+ Add" labelled for adding or removing participants', () => {
    show(<ChangePeopleLink href="https://na.example.org/?activity=c" />);
    const link = screen.getByRole('link', { name: 'Add or remove participants' });
    expect([link.textContent, link.getAttribute('href')]).toEqual(['+ Add', 'https://na.example.org/?activity=c']);
  });
});
