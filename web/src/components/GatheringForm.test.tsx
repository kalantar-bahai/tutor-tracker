// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import messages from '../../messages/en.json';

const { push, saveGatheringAction, addNoteAction } = vi.hoisted(() => ({ push: vi.fn(), saveGatheringAction: vi.fn(), addNoteAction: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/app/actions', () => ({ saveGatheringAction, addNoteAction }));

import GatheringForm from './GatheringForm';

const member = (key: string, displayName: string) => ({ attendeeKey: `k-${key}`, individualId: key, displayName, role: 'participant' as const });
const circle = {
  id: 'c', title: 'Riverside Book 10', book: { key: '10', number: 10, title: 'Made up' }, unitNumber: null, sections: [],
  canRecord: true, canAddNote: true, rosterOthers: 0, studiedSectionIds: [], gatherings: [],
  roster: [member('ana', 'Ana Example'), member('ben', 'Ben Sample')],
};

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const noteBox = () => screen.queryByLabelText('Note') as HTMLTextAreaElement | null;

beforeEach(() => {
  vi.resetAllMocks();
  saveGatheringAction.mockResolvedValue(null);
  addNoteAction.mockResolvedValue(null);
  render(<NextIntlClientProvider locale="en" messages={messages} timeZone="UTC"><GatheringForm circle={circle} /></NextIntlClientProvider>);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Ana Example' }));
});
afterEach(cleanup);

function typeNote(text: string) {
  click('Note about one participant');
  fireEvent.change(screen.getByLabelText('About'), { target: { value: 'ben' } });
  fireEvent.change(noteBox()!, { target: { value: text } });
}

describe('saving a gathering with a note about a participant still open', () => {
  test('an unsaved note stops the save, is pointed to and is kept', async () => {
    typeNote('Led the prayers.');
    click('Save gathering');
    expect(screen.getByRole('alert').textContent).toContain('Save this note or cancel it');
    expect(document.activeElement).toBe(noteBox());
    expect(noteBox()!.value).toBe('Led the prayers.');
    expect(saveGatheringAction).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  test('once the note is saved, the gathering saves', async () => {
    typeNote('Led the prayers.');
    click('Save gathering');
    click('Save note');
    await screen.findByText('Note saved.');
    expect(screen.queryByRole('alert')).toBeNull();
    click('Save gathering');
    await waitFor(() => expect(push).toHaveBeenCalledWith('/?saved=1'));
    expect(addNoteAction).toHaveBeenCalledTimes(1);
  });

  test('a failed note save still stops the gathering', async () => {
    addNoteAction.mockResolvedValue('failed');
    typeNote('Led the prayers.');
    click('Save note');
    await screen.findByText(/your note is still here/);
    click('Save gathering');
    expect(saveGatheringAction).not.toHaveBeenCalled();
    expect(noteBox()!.value).toBe('Led the prayers.');
  });

  test('cancelling discards the note, and the gathering saves', async () => {
    typeNote('Led the prayers.');
    click('Cancel');
    click('Note about one participant');
    expect(noteBox()!.value).toBe('');
    click('Save gathering');
    await waitFor(() => expect(push).toHaveBeenCalled());
  });
});

test('a failed gathering save says so, stays and keeps what was entered', async () => {
  saveGatheringAction.mockRejectedValue(new Error('offline'));
  const note = screen.getByLabelText(/Note on the gathering/) as HTMLTextAreaElement;
  fireEvent.change(note, { target: { value: 'Good discussion' } });
  click('Save gathering');
  expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
  expect(note.value).toBe('Good discussion');
  expect(push).not.toHaveBeenCalled();
});
