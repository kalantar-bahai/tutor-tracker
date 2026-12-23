// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { holdScroll, useScrollPosition, useViewState } from './viewState';

function Search() {
  const [text, setText] = useViewState('search', '');
  return <input aria-label="search" value={text} onChange={e => setText(e.target.value)} />;
}

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState(null, '');
});
afterEach(cleanup);

const type = (value: string) => act(() => {
  const input = screen.getByLabelText('search') as HTMLInputElement;
  // React listens for the native setter plus an input event.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});

test('coming back to the same history entry brings the value back', () => {
  const first = render(<Search />);
  type('ana');
  first.unmount();
  render(<Search />);
  expect((screen.getByLabelText('search') as HTMLInputElement).value).toBe('ana');
});

test('a new history entry starts afresh', () => {
  const first = render(<Search />);
  type('ana');
  first.unmount();
  window.history.pushState(null, '');
  render(<Search />);
  expect((screen.getByLabelText('search') as HTMLInputElement).value).toBe('');
});

test("the entry's id sits beside the state already there", () => {
  window.history.replaceState({ __NA: true }, '');
  render(<Search />);
  expect(window.history.state).toMatchObject({ __NA: true, tutorTrackerView: expect.any(String) });
});

function Scrolled() {
  useScrollPosition();
  return null;
}

test('the scroll position comes back once held work is done', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  try {
    const first = render(<Scrolled />);
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(20);
    first.unmount();

    const release = holdScroll();
    render(<Scrolled />);
    vi.advanceTimersByTime(100);
    expect(scrollTo).not.toHaveBeenCalled();
    release();
    vi.advanceTimersByTime(20);
    expect(scrollTo).toHaveBeenCalledWith(0, 640);
  } finally {
    vi.useRealTimers();
    scrollTo.mockRestore();
  }
});
