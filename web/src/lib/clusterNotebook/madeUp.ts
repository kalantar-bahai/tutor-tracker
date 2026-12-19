import { ClusterNotebookCodedError } from './request';
import type {
  Book, BookName, Circle, Gathering, GatheringInput, Note, NoteInput, RosterPerson, SectionRef, TutorData,
} from './types';

// Made-up people, circles and section counts for local development. Loaded only through index.ts when
// madeUpData() is on. Every id starts with "made-up-": scripts/check-build.mjs looks for that in builds.
// Saves live in memory until the dev server restarts. Saving a text that contains "fail!" fails, to see that state.

interface StoredGathering { id: string; circleId: string; date: string; attendeeIds: string[]; sectionIds: string[]; note: string; version: number; clientKey?: string }
interface StoredCircle { id: string; bookId: string; placeName: string; tutorId: string; participantIds: string[] }
interface StoredNote { id: string; personId: string; authorId: string; date: string; circleId: string | null; sectionId: string | null; text: string; clientKey?: string }

const ME = 'made-up-sam';

const NAMES: Record<string, string> = {
  'made-up-ana': 'Ana Example',
  'made-up-ben': 'Ben Sample',
  'made-up-cara': 'Cara Placeholder',
  'made-up-dev': 'Dev Fictional',
  'made-up-eli': 'Eli Madeup',
  'made-up-fay': 'Fay Invented',
  'made-up-lee': 'Lee Othertutor',
  [ME]: 'Sam Tutor',
};

function book(key: string, name: string, title: string, counts: number[]): Book {
  return {
    id: `made-up-${key}`, name, title,
    units: counts.map((count, i) => ({
      id: `made-up-${key}-u${i + 1}`,
      number: i + 1,
      title: null,
      sections: Array.from({ length: count }, (_, n) => ({ id: sectionId(key, i + 1, n + 1), number: n + 1 })),
    })),
  };
}

const sectionId = (key: string, unit: number, section: number) => `made-up-${key}-u${unit}-s${section}`;
const run = (key: string, unit: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => sectionId(key, unit, from + i));

const BOOKS = [
  book('b1', 'Book 1', 'Reflections on the Life of the Spirit', [11, 11, 11]),
  book('b3', 'Book 3', 'Teaching Children’s Classes, Grade 1', [15, 15]),
  book('b10', 'Book 10', 'Building Vibrant Communities', []),
];

const CIRCLES: StoredCircle[] = [
  { id: 'made-up-riverside', bookId: 'made-up-b1', placeName: 'Riverside', tutorId: ME, participantIds: ['made-up-ana', 'made-up-ben', 'made-up-cara', 'made-up-dev', 'made-up-eli'] },
  { id: 'made-up-oak-hill', bookId: 'made-up-b3', placeName: 'Oak Hill', tutorId: ME, participantIds: ['made-up-ana', 'made-up-cara', 'made-up-eli'] },
  { id: 'made-up-online', bookId: 'made-up-b10', placeName: 'Online', tutorId: ME, participantIds: ['made-up-dev'] },
  // Another tutor's circle: its records show in Ana's progress, without the other participants.
  { id: 'made-up-maple-court', bookId: 'made-up-b1', placeName: 'Maple Court', tutorId: 'made-up-lee', participantIds: ['made-up-ana', 'made-up-fay'] },
];

function initialStore() {
  const gathering = (n: number, circleId: string, date: string, attendeeIds: string[], sectionIds: string[], note = ''): StoredGathering =>
    ({ id: `made-up-g${n}`, circleId, date, attendeeIds, sectionIds, note, version: 1 });
  const ana = 'made-up-ana', ben = 'made-up-ben', cara = 'made-up-cara', dev = 'made-up-dev', eli = 'made-up-eli';
  return {
    gatherings: [
      gathering(1, 'made-up-riverside', '2026-10-27', [ana, ben, cara, ME], run('b1', 1, 1, 3)),
      gathering(2, 'made-up-riverside', '2026-11-03', [ana, ben, dev, ME], run('b1', 1, 4, 6)),
      gathering(3, 'made-up-riverside', '2026-11-10', [ana, cara, dev, ME], run('b1', 1, 7, 9)),
      gathering(4, 'made-up-riverside', '2026-11-17', [ana, ben, dev, eli, ME], run('b1', 1, 10, 11)),
      gathering(5, 'made-up-riverside', '2026-12-01', [ana, ben, cara, ME], run('b1', 2, 1, 2)),
      gathering(6, 'made-up-riverside', '2026-12-08', [ana, ben, dev, ME], run('b1', 2, 3, 4)),
      gathering(7, 'made-up-riverside', '2026-12-15', [ana, ben, dev, ME], run('b1', 2, 4, 6), 'Good discussion on prayer; reviewed section 4 again for Ben.'),
      gathering(8, 'made-up-oak-hill', '2026-12-05', [ana, cara, ME], run('b3', 1, 1, 8)),
      gathering(9, 'made-up-oak-hill', '2026-12-12', [ana, eli, ME], run('b3', 1, 9, 11)),
      gathering(10, 'made-up-maple-court', '2026-11-07', [ana, 'made-up-fay', 'made-up-lee'], [...run('b1', 2, 4, 4), ...run('b1', 3, 1, 6)]),
    ],
    notes: [
      { id: 'made-up-n1', personId: ana, authorId: 'made-up-lee', date: '2026-11-07', circleId: 'made-up-maple-court', sectionId: null, text: 'Missed sections 7–8 of Unit 3; worth revisiting.' },
      { id: 'made-up-n2', personId: ana, authorId: ME, date: '2026-12-15', circleId: 'made-up-riverside', sectionId: sectionId('b1', 2, 4), text: 'Asked to memorize the passage on prayer; came back with it the next week.' },
      { id: 'made-up-n3', personId: ana, authorId: ME, date: '2026-12-15', circleId: 'made-up-riverside', sectionId: null, text: 'Ready to help as a co-tutor for Unit 1 next cycle.' },
    ] as StoredNote[],
  };
}

// On globalThis: the dev server loads this module more than once (pages, actions, hot reload).
const store = ((globalThis as { madeUpStore?: ReturnType<typeof initialStore> }).madeUpStore ??= initialStore());

const notFound = () => new ClusterNotebookCodedError('made-up: not found', 'NOT_FOUND', 'Not found');
function find<T>(items: T[], match: (item: T) => boolean): T {
  const item = items.find(match);
  if (!item) throw notFound();
  return item;
}

const nameOnly = ({ id, name, title }: Book): BookName => ({ id, name, title });
const bookOf = (circle: StoredCircle) => find(BOOKS, b => b.id === circle.bookId);
const circleOf = (id: string) => find(CIRCLES, c => c.id === id);
const myCircles = () => CIRCLES.filter(c => c.tutorId === ME);
const gatheringsOf = (circleId: string) =>
  store.gatherings.filter(g => g.circleId === circleId).sort((a, b) => b.date.localeCompare(a.date));
const unique = (ids: string[]) => [...new Set(ids)];

function sectionRef(id: string): SectionRef & { bookId: string; bookName: string } {
  for (const b of BOOKS) {
    for (const u of b.units) {
      const s = u.sections.find(section => section.id === id);
      if (s) return { id, unitNumber: u.number, number: s.number, bookId: b.id, bookName: b.name };
    }
  }
  throw notFound();
}

function roster(circle: StoredCircle): RosterPerson[] {
  return [
    ...circle.participantIds.map(id => ({ id, displayName: NAMES[id], role: 'participant' as const })),
    { id: circle.tutorId, displayName: NAMES[circle.tutorId], role: 'tutor' as const },
  ];
}

function notesAbout(personId: string): Note[] {
  return store.notes.filter(n => n.personId === personId).reverse().sort((a, b) => b.date.localeCompare(a.date)).map(n => ({
    id: n.id, authorName: NAMES[n.authorId], date: n.date, text: n.text,
    placeName: n.circleId ? circleOf(n.circleId).placeName : null,
    section: n.sectionId ? sectionRef(n.sectionId) : null,
  }));
}

function myParticipant(id: string): string {
  if (!myCircles().some(c => c.participantIds.includes(id))) throw notFound();
  return NAMES[id];
}

function failIfAsked(text: string) {
  if (text.includes('fail!')) throw new Error('made-up: a failed save');
}

export const madeUp: TutorData = {
  getMe: async () => ({ id: ME, firstName: 'Sam', familyName: 'Tutor', nickname: null }),

  getMyCircles: async () => myCircles().map(c => {
    const last = gatheringsOf(c.id)[0];
    return {
      id: c.id, book: nameOnly(bookOf(c)), placeName: c.placeName, participantCount: c.participantIds.length,
      lastGathering: last ? { date: last.date, sections: last.sectionIds.map(sectionRef) } : null,
    };
  }),

  getMyParticipants: async () => unique(myCircles().flatMap(c => c.participantIds))
    .map(id => ({ id, displayName: NAMES[id], circles: myCircles().filter(c => c.participantIds.includes(id)).map(c => ({ id: c.id, placeName: c.placeName })) }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName)),

  getCircle: async (id): Promise<Circle> => {
    const c = find(myCircles(), circle => circle.id === id);
    const gatherings = gatheringsOf(id);
    return {
      id, book: bookOf(c), placeName: c.placeName, roster: roster(c),
      studiedSectionIds: unique(gatherings.flatMap(g => g.sectionIds)),
      gatherings: gatherings.map(g => ({ id: g.id, date: g.date, sections: g.sectionIds.map(sectionRef) })),
    };
  },

  getGathering: async (id): Promise<Gathering> => {
    const g = find(store.gatherings, gathering => gathering.id === id);
    const c = find(myCircles(), circle => circle.id === g.circleId);
    return {
      id, circleId: c.id, date: g.date, sectionIds: g.sectionIds, note: g.note, version: String(g.version),
      attendees: g.attendeeIds.map(personId => ({ id: personId, displayName: NAMES[personId], role: personId === c.tutorId ? 'tutor' : 'participant' })),
      otherStudiedSectionIds: unique(gatheringsOf(c.id).filter(other => other.id !== id).flatMap(other => other.sectionIds)),
      // One that can't be edited, to see that state.
      canEdit: id !== 'made-up-g1',
    };
  },

  getProgress: async personId => {
    const displayName = myParticipant(personId);
    const circles = CIRCLES.filter(c => c.participantIds.includes(personId));
    const studied = unique(store.gatherings.filter(g => g.attendeeIds.includes(personId)).flatMap(g => g.sectionIds));
    const notes = notesAbout(personId);
    const noted = unique(notes.flatMap(n => (n.section ? [n.section.id] : [])));
    return {
      id: personId, displayName, notes,
      myCircleCount: circles.filter(c => c.tutorId === ME).length,
      books: BOOKS.filter(b => circles.some(c => c.bookId === b.id)).map(b => {
        const inBook = (id: string) => b.units.some(u => u.sections.some(s => s.id === id));
        return { book: b, studiedSectionIds: studied.filter(inBook), notedSectionIds: noted.filter(inBook) };
      }),
    };
  },

  getSectionDetail: async (personId, id) => {
    const displayName = myParticipant(personId);
    return {
      displayName, section: sectionRef(id),
      times: store.gatherings.filter(g => g.attendeeIds.includes(personId) && g.sectionIds.includes(id))
        .sort((a, b) => b.date.localeCompare(a.date))
        .map(g => {
          const c = circleOf(g.circleId);
          return {
            gatheringId: g.id, date: g.date, placeName: c.placeName, tutorNames: [NAMES[c.tutorId]],
            withNames: c.tutorId === ME ? g.attendeeIds.filter(a => a !== personId && a !== c.tutorId).map(a => NAMES[a]) : null,
          };
        }),
      notes: notesAbout(personId).filter(n => n.section?.id === id),
    };
  },

  saveGathering: async (input: GatheringInput) => {
    failIfAsked(input.note);
    const c = find(myCircles(), circle => circle.id === input.circleId);
    const { date, attendeeIds, sectionIds, note, clientKey } = input;
    if (input.id) {
      const g = find(store.gatherings, gathering => gathering.id === input.id && gathering.circleId === c.id);
      Object.assign(g, { date, attendeeIds, sectionIds, note, version: g.version + 1 });
    } else if (!store.gatherings.some(g => g.clientKey === clientKey)) {
      store.gatherings.push({ id: `made-up-g${store.gatherings.length + 1}`, circleId: c.id, date, attendeeIds, sectionIds, note, version: 1, clientKey });
    }
  },

  addNote: async (input: NoteInput) => {
    failIfAsked(input.text);
    myParticipant(input.personId);
    if (store.notes.some(n => n.clientKey === input.clientKey)) return;
    const { personId, circleId, sectionId: section, text, clientKey } = input;
    store.notes.push({
      id: `made-up-n${store.notes.length + 1}`, personId, authorId: ME, date: new Date().toISOString().slice(0, 10),
      circleId, sectionId: section, text, clientKey,
    });
  },
};
