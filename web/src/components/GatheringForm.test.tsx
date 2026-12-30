// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';

const { push, refresh, saveGatheringAction, addNoteAction } = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), saveGatheringAction: vi.fn(), addNoteAction: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('@/app/actions', () => ({ saveGatheringAction, addNoteAction, deleteGatheringAction: vi.fn() }));

import GatheringForm from './GatheringForm';

const member = (key: string, displayName: string) => ({ attendeeKey: `k-${key}`, individualId: key, displayName, role: 'participant' as const, studiedCount: null, inSrp: true, possibleMatch: false, completed: null });
const circle = {
  id: 'c', title: 'Riverside Book 10', book: { key: '10', number: 10, title: 'Made up' }, unitNumber: null, sections: [],
  place: { id: 'p', kind: 'nucleus' as const, clusterName: null }, canChangePeople: false, deleteOffered: false, editOffered: false, canRecord: true, canAddNote: true, rosterOthers: 0, completed: false, suspended: false, gatheringNotes: [], studiedSectionIds: [], gatherings: [],
  summary: { id: 'c', title: 'c', completed: false, suspended: false, book: null, unitNumber: null, place: 'Nucleus A', placeId: 'n', startedOn: null, tutors: [], participantCount: 0, sectionsDone: 0, sectionTotal: 0, lastGatheringOn: null, completedOn: null, startedOnPrecision: null, completedOnPrecision: null, participantsCompleted: null, participantsOnLastBook: null },
  roster: [member('ana', 'Ana Example'), member('ben', 'Ben Sample')],
};

let view: ReturnType<typeof render>;
const form = (c: typeof circle) => <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC"><GatheringForm circle={c} /></NextIntlClientProvider>;
// Waits for the button to be there and enabled first. A save's message can show one render before its transition
// ends, while the button still reads "Saving…" and is disabled; clicking in that gap misses (#32).
async function click(name: string) {
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(button);
}
const noteBox = () => screen.queryByLabelText('Note') as HTMLTextAreaElement | null;

beforeEach(() => {
  vi.resetAllMocks();
  saveGatheringAction.mockResolvedValue(null);
  addNoteAction.mockResolvedValue(null);
  view = render(form(circle));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Ana Example' }));
});
afterEach(cleanup);

async function typeNote(text: string) {
  await click('Note about one participant');
  fireEvent.change(screen.getByLabelText('About'), { target: { value: 'ben' } });
  fireEvent.change(noteBox()!, { target: { value: text } });
}

describe('saving a gathering with a note about a participant still open', () => {
  test('an unsaved note stops the save, is pointed to and is kept', async () => {
    await typeNote('Led the prayers.');
    await click('Save gathering');
    expect(screen.getByRole('alert').textContent).toContain('Save this note or cancel it');
    expect(document.activeElement).toBe(noteBox());
    expect(noteBox()!.value).toBe('Led the prayers.');
    expect(saveGatheringAction).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  test('once the note is saved, the gathering saves', async () => {
    await typeNote('Led the prayers.');
    await click('Save gathering');
    await click('Save note');
    await screen.findByText('Note saved.');
    expect(screen.queryByRole('alert')).toBeNull();
    await click('Save gathering');
    await waitFor(() => expect(push).toHaveBeenCalledWith('/circles/c?saved=1'));
    expect(addNoteAction).toHaveBeenCalledTimes(1);
  });

  test('a failed note save still stops the gathering', async () => {
    addNoteAction.mockResolvedValue('failed');
    await typeNote('Led the prayers.');
    await click('Save note');
    await screen.findByText(/your note is still here/);
    await click('Save gathering');
    expect(saveGatheringAction).not.toHaveBeenCalled();
    expect(noteBox()!.value).toBe('Led the prayers.');
  });

  test('cancelling discards the note, and the gathering saves', async () => {
    await typeNote('Led the prayers.');
    await click('Cancel');
    await click('Note about one participant');
    expect(noteBox()!.value).toBe('');
    await click('Save gathering');
    await waitFor(() => expect(push).toHaveBeenCalled());
  });
});

test('a failed gathering save says so, stays and keeps what was entered', async () => {
  saveGatheringAction.mockRejectedValue(new Error('offline'));
  const note = screen.getByLabelText(/Note on the gathering/) as HTMLTextAreaElement;
  fireEvent.change(note, { target: { value: 'Good discussion' } });
  await click('Save gathering');
  expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
  expect(note.value).toBe('Good discussion');
  expect(push).not.toHaveBeenCalled();
});

test('STALE: says a co-tutor saved first, keeps what was entered, and can load theirs to save over', async () => {
  saveGatheringAction.mockResolvedValue('stale');
  const note = screen.getByLabelText(/Note on the gathering/) as HTMLTextAreaElement;
  fireEvent.change(note, { target: { value: 'Mine' } });
  await click('Save gathering');
  expect((await screen.findByRole('alert')).textContent).toContain('A co-tutor saved changes');
  expect(note.value).toBe('Mine');
  await click('Keep mine, then save again to replace theirs');
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(note.value).toBe('Mine');
});

test('NOT_ON_ROSTER: reloads the roster, keeps the rest, and names who needs ticking again', async () => {
  saveGatheringAction.mockResolvedValue('notOnRoster');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Ben Sample' }));
  await click('Save gathering');
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  // The reloaded roster gives Ana a new key.
  view.rerender(form({ ...circle, roster: [{ ...circle.roster[0], attendeeKey: 'k-ana-2' }, circle.roster[1]] }));
  expect(screen.getByRole('alert').textContent).toContain('tick them again: Ana Example');
  expect((screen.getByRole('checkbox', { name: 'Ana Example' }) as HTMLInputElement).checked).toBe(false);
  expect((screen.getByRole('checkbox', { name: 'Ben Sample' }) as HTMLInputElement).checked).toBe(true);
  saveGatheringAction.mockResolvedValue(null);
  await click('Save gathering');
  await waitFor(() => expect(push).toHaveBeenCalled());
  expect(saveGatheringAction.mock.calls.at(-1)![0].attendeeKeys).toEqual(['k-ben']);
});

test('a note whose earlier text was saved: says so, keeps this text, and saves it as a new note', async () => {
  addNoteAction.mockResolvedValueOnce('noteAlreadySaved');
  await typeNote('Second thoughts.');
  await click('Save note');
  expect((await screen.findByRole('alert')).textContent).toContain('earlier text of this note was already saved');
  expect(noteBox()!.value).toBe('Second thoughts.');
  await click('Save note');
  await screen.findByText('Note saved.');
  const [first, second] = addNoteAction.mock.calls.map(c => c[0].clientKey);
  expect(second).not.toBe(first);
});
