// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';
import type { BookRef, MyCircle, MyStudy, MyStudyBook, MyStudyCircle } from '@/lib/clusterNotebook/types';

const { setMySectionNoteAction } = vi.hoisted(() => ({ setMySectionNoteAction: vi.fn() }));
vi.mock('@/app/actions', () => ({ setMySectionNoteAction }));

import { MyCircleGatherings, MyCircleRoster } from './MyCircle';
import MyNote, { SAVE_AFTER_MS } from './MyNote';
import { AllBooks, BookPanel, BookSections } from './MyStudy';

const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">{ui}</NextIntlClientProvider>);
afterEach(cleanup);

const book = (key: string, number = Number.parseInt(key, 10)): BookRef => ({ key, number, title: `Title ${key}` });
const studyBook = (key: string, studied: boolean[], number?: number): MyStudyBook => ({
  book: book(key, number), records: [],
  sections: studied.map((s, i) => ({ id: `${key}-${i + 1}`, unitNumber: 1, unitTitle: null, number: i + 1, retired: false, studied: s, occasions: [], fromRecords: false, record: null })),
});
const circle = (id: string, more: Partial<MyStudyCircle> = {}): MyStudyCircle => ({
  id, title: id, completed: false, book: book('2'), unitNumber: null, place: 'Northside', placeId: 'n', startedOn: null, tutors: [],
  participantCount: 0, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, role: 'participant', current: true, completedOn: null, startedOnPrecision: null, completedOnPrecision: null, participantsCompleted: null, participantsOnLastBook: null, ...more,
});

describe('my study', () => {
  const books = [studyBook('1', [true, true]), studyBook('2', [true, false, false, false]), studyBook('3', [false]), studyBook('3-BR1', [], 3)];

  const study = (more: Partial<MyStudy> = {}): MyStudy => ({ books, notes: [], unmatched: [], circles: [], ...more });

  test('all books: a square each, labelled and filled by how much is studied, each opening its book below', () => {
    show(<AllBooks study={study()} />);
    const squares = screen.getAllByRole('link');
    expect(squares.map(s => s.textContent)).toEqual(['1', '2', '3', '3·1']);
    expect(squares.map(s => s.getAttribute('aria-label'))).toEqual([
      'Book 1: Title 1: studied', 'Book 2: Title 2: 1 of 4 sections', 'Book 3: Title 3: not started', 'Book 3: Title 3-BR1: not set up yet',
    ]);
    expect(squares[1].getAttribute('style')).toContain('25%');
    expect(squares[0].getAttribute('style')).toBeNull();
    expect(squares[3].getAttribute('href')).toBe('/?tab=study&book=3-BR1');
    expect(squares.some(s => s.hasAttribute('aria-current'))).toBe(false);
  });

  test('the open book\'s square is ringed and closes it; the others open theirs', () => {
    show(<AllBooks study={study()} chosen="2" />);
    const [one, two] = screen.getAllByRole('link');
    expect(two.getAttribute('aria-current')).toBe('true');
    expect(two.className).toContain('ring-2');
    expect(two.getAttribute('href')).toBe('/?tab=study');
    expect(one.getAttribute('href')).toBe('/?tab=study&book=1');
  });

  test('a dot on a book they are on now: blue studying, orange tutoring (tutoring first), named in the label and legend', () => {
    const circles = [circle('a'), circle('t', { book: book('1'), role: 'tutor' }), circle('p', { book: book('1') }),
      circle('done', { book: book('3'), completed: true }), circle('gone', { book: book('3'), current: false })];
    const { container } = show(<AllBooks study={study({ circles })} />);
    expect(screen.getAllByRole('link').slice(0, 3).map(s => s.getAttribute('aria-label'))).toEqual([
      'Book 1: Title 1: studied, tutoring now', 'Book 2: Title 2: 1 of 4 sections, studying now', 'Book 3: Title 3: not started',
    ]);
    const dots = [...container.querySelectorAll('li > span')].map(d => d.className.match(/bg-\[#\w+\]/)?.[0]);
    expect(dots).toEqual(['bg-[#c05621]', 'bg-[#2b6cb0]']);
    expect(container.querySelector('.legend')?.textContent).toContain('studying nowtutoring now');
  });

  test('an open book: its name with × to close, its progress, sections and history', () => {
    show(<BookPanel study={study()} book={books[1]} />);
    expect(screen.getByRole('heading', { name: 'Book 2: Title 2' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Close Book 2: Title 2' }).getAttribute('href')).toBe('/?tab=study');
    expect(screen.getByText('1 of 4 sections')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /^Section / })).toHaveLength(4);
  });

  test('a book: sections studied are dark, those with your note marked', () => {
    show(<BookSections book={books[1]} notes={[{ sectionId: '2-3', text: 'Remember this', updatedAt: '' }]} />);
    const cells = screen.getAllByRole('link');
    expect(cells.map(c => c.getAttribute('aria-label'))).toEqual([
      'Section 1, studied', 'Section 2, not yet', 'Section 3, not yet, has a note', 'Section 4, not yet',
    ]);
    expect(cells[0].getAttribute('href')).toBe('/study/sections/2-1');
  });
});

describe('my circle', () => {
  const myCircle: MyCircle = {
    summary: circle('c'), rosterOthers: 2,
    roster: [
      { displayName: 'Ana Example', role: 'participant', inSrp: true, isYou: false },
      { displayName: 'Sam Tutor', role: 'participant', inSrp: true, isYou: true },
      { displayName: 'Lee Othertutor', role: 'tutor', inSrp: true, isYou: false },
      { displayName: 'Nia Newcomer', role: 'participant', inSrp: false, isYou: false },
    ],
    gatherings: [
      { date: '2026-12-20', sections: [{ id: 's4', unitNumber: 3, unitTitle: null, number: 4, retired: false }], youCame: true, attendeesOthers: 1,
        attendees: [{ displayName: 'Lee Othertutor', role: 'tutor', isYou: false }, { displayName: 'Sam Tutor', role: 'participant', isYou: true }] },
      { date: '2026-12-13', sections: [], youCame: false, attendeesOthers: 0, attendees: [{ displayName: 'Ana Example', role: 'participant', isYou: false }] },
    ],
  };

  test('the roster: tutors first, the caller as "you", those not in SRP dotted, others counted', () => {
    show(<MyCircleRoster circle={myCircle} />);
    expect(screen.getAllByRole('listitem').map(li => li.textContent)).toEqual(['Lee Othertutor · tutor', 'Ana Example', 'you', 'Nia Newcomer']);
    expect(within(screen.getAllByRole('listitem')[3]).getByRole('img', { name: 'Not linked to SRP yet' })).toBeTruthy();
    expect(screen.getByText('And 2 others you can’t see by name.')).toBeTruthy();
  });

  test('gatherings: ✓ where the caller came, and who came', () => {
    show(<MyCircleGatherings circle={myCircle} />);
    const items = screen.getAllByRole('listitem');
    expect(within(items[0]).getByRole('img', { name: 'You were there' }).textContent).toBe('✓');
    expect(within(items[0]).getByText('There: Lee Othertutor, you, and 1 other')).toBeTruthy();
    expect(within(items[1]).getByRole('img', { name: 'You weren’t there' })).toBeTruthy();
    expect(items[0].textContent).toContain('Sun, Dec 20, 2026');
  });
});

describe('your note', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setMySectionNoteAction.mockReset();
    setMySectionNoteAction.mockResolvedValue(null);
  });
  afterEach(() => vi.useRealTimers());

  const box = () => screen.getByRole('textbox', { name: 'Your notes on this section' });
  const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
  const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  test('saves once typing pauses, and says only you see it', async () => {
    show(<MyNote sectionId="s1" initial="" />);
    expect(screen.getByText('Only you see your notes.')).toBeTruthy();
    type('A');
    type('Ab');
    await wait(SAVE_AFTER_MS - 10);
    expect(setMySectionNoteAction).not.toHaveBeenCalled();
    await wait(20);
    expect(setMySectionNoteAction.mock.calls).toEqual([[{ sectionId: 's1', text: 'Ab' }]]);
    expect(screen.getByRole('status').textContent).toBe('Saved');
  });

  test('leaving the box saves at once; unchanged text is not sent', async () => {
    show(<MyNote sectionId="s1" initial="Kept" />);
    fireEvent.blur(box());
    await wait(0);
    expect(setMySectionNoteAction).not.toHaveBeenCalled();
    type('Kept, and more');
    fireEvent.blur(box());
    await wait(0);
    expect(setMySectionNoteAction.mock.calls).toEqual([[{ sectionId: 's1', text: 'Kept, and more' }]]);
  });

  test('one save at a time: text typed meanwhile goes next, never before', async () => {
    let finish: (v: null) => void = () => {};
    setMySectionNoteAction.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    show(<MyNote sectionId="s1" initial="" />);
    type('one');
    fireEvent.blur(box());
    type('one two');
    fireEvent.blur(box());
    await wait(SAVE_AFTER_MS * 2);
    expect(setMySectionNoteAction).toHaveBeenCalledTimes(1);
    await act(async () => finish(null));
    await wait(0);
    expect(setMySectionNoteAction.mock.calls.map(c => c[0].text)).toEqual(['one', 'one two']);
  });

  test('clearing the box deletes the note', async () => {
    show(<MyNote sectionId="s1" initial="Old" />);
    type('');
    fireEvent.blur(box());
    await wait(0);
    expect(setMySectionNoteAction.mock.calls).toEqual([[{ sectionId: 's1', text: '' }]]);
    expect(screen.getByRole('status').textContent).toBe('Note deleted');
  });

  test('a failed save says so, keeps the text, and the next try sends it again', async () => {
    setMySectionNoteAction.mockResolvedValueOnce('failed');
    show(<MyNote sectionId="s1" initial="" />);
    type('Words');
    fireEvent.blur(box());
    await wait(0);
    expect(screen.getByRole('status').textContent).toContain('Not saved');
    expect((box() as HTMLTextAreaElement).value).toBe('Words');
    fireEvent.blur(box());
    await wait(0);
    expect(setMySectionNoteAction).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status').textContent).toBe('Saved');
  });
});
