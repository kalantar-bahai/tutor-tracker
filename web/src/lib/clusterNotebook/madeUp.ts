import type { DatePrecision, PersonDetails, WaitingChange } from '@kalantar-bahai/activity-ui';
import { NotFoundError } from './api';
import { DRAWN_KINDS } from '../waitingRoster';
import { ClusterNotebookCodedError, ClusterNotebookForbiddenError } from './request';
import type {
  AccountState, ActivityRoster, AgeCategory, BookRef, Circle, CircleChange, CircleCreate, CircleOverview, CreateArea, CreatePlace, FoundPerson, MySrpCheck, RosterDateHow, MyStudy, StudyRecord, StudyPlaceRef, Contact, Gathering, GatheringInput, Member, MyStudyCircle, StudySummary, Note, NoteInput, SectionRef,
  TutorData,
} from './types';

// Made-up people, circles and section counts for local development. Loaded only through index.ts when
// madeUpData() is on. Every id starts with "made-up-": scripts/check-build.mjs looks for that in builds.
// Saves live in memory until the dev server restarts. Saving a text that contains "fail!" fails, and a gathering
// note that contains "stale!" finds a co-tutor's edit saved first, to see those states.
// MADE_UP_VIEWER picks who is signed in: "both" (the default) tutors circles and accompanies the areas, "tutor" only
// tutors (no Accompanying tab), "accompanier" tutors none. MADE_UP_CREATE_PLACES=one gives the tutor one place to start a
// study circle in rather than four, and none, no place (no "+ Add").

// possibleMatch: kept here only, with the same name and role as someone SRP lists on the circle (#616). left: no longer on
// the roster now; their gatherings still name them.
// marked false: took part in a completed circle and was not marked completed (#652).
interface StoredMember {
  key: string; personId: string | null; name: string; role: Member['role']; possibleMatch?: true; left?: true; marked?: false;
  // Their latest period on the roster (cn #693): when they joined and, once left, stopped; SRP_READ approximate.
  joinedOn?: string; joinedHow?: RosterDateHow; leftOn?: string; leftHow?: RosterDateHow;
}
// others: people on it the caller can't see by name.
interface StoredCircle {
  id: string; title: string; place: string; startedOn: string | null; bookKey: string; unitNumber: number | null; completed: boolean;
  completedOn?: string; members: StoredMember[]; others?: number;
  // Ended by Suspend (cn #703): completed too, with no one marked completed.
  suspended?: boolean;
  // How precisely SRP holds the dates (cn #657); left out: as given.
  startedOnPrecision?: DatePrecision; completedOnPrecision?: DatePrecision;
}
interface StoredGathering { id: string; circleId: string; date: string; attendeeKeys: string[]; sectionIds: string[]; note: string; version: number; clientKey?: string }
interface StoredNote { id: string; personId: string; authorId: string; createdAt: string; circleId: string | null; sectionId: string | null; text: string; clientKey?: string }

const ME = 'made-up-sam';

/** People SRP doesn't have yet, kept on circles here only (cluster-notebook #616). */
const NOT_IN_SRP = new Set(['made-up-nia', 'made-up-ben-2', 'made-up-kim']);
const inSrp = (personId: string | null) => personId === null || (!NOT_IN_SRP.has(personId) && !personId.startsWith('made-up-new-'));

type Viewer = 'both' | 'tutor' | 'accompanier';
const viewer = (): Viewer => {
  const v = process.env.MADE_UP_VIEWER;
  return v === 'tutor' || v === 'accompanier' ? v : 'both';
};
const accompanies = () => viewer() !== 'tutor';
/** Whether Sam may delete a circle (cn #762: an Administrator or a CSO): as one who accompanies, made-up. */
const deletes = () => accompanies();
/** Whether Sam may edit a circle (cn #764: an Administrator, or a CSO, CIC or CIC collaborator of its area): the same. */
const edits = () => accompanies();
/** The edits cluster-notebook offers on an ended circle, and on an open one (#130). */
const ENDED_EDITS = ['ENDED_ADD', 'ENDED_REMOVE', 'ENDED_CURRENT', 'ACTIVITY_DATES', 'CORRECT'];
const OPEN_EDITS = ['ACTIVITY_DATES'];
/**
 * Whether cluster-notebook sends DELETE_PERSON (#782) to SRP yet. Until its first run it offers it only to a cluster
 * administrator, which no made-up viewer is: it isn't offered, and is refused NOT_YET_AVAILABLE (#144, coordinator).
 */
const DELETE_PERSON_SENT = false;
/** The kind each edit is. */
const EDIT_KIND = { dates: 'ACTIVITY_DATES', correct: 'CORRECT', endedAdd: 'ENDED_ADD', endedRemove: 'ENDED_REMOVE', endedCurrent: 'ENDED_CURRENT' } as const;

/** The made-up places: Hilltop is a locality in no nucleus, the others are nuclei. */
const PLACE_KINDS: Record<string, StudyPlaceRef['kind']> = { 'Nucleus A': 'nucleus', Southside: 'nucleus', Eastgate: 'nucleus', Hilltop: 'locality' };
const placeId = (name: string) => `made-up-place-${name.toLowerCase().replace(/\W+/g, '-')}`;
/** The one made-up cluster, by name: where Add person makes someone. */
const CLUSTER = 'Made-up Cluster';
/** Where someone added at a place is placed: a locality itself, a nucleus's own neighbourhood. */
const locationOf = (name: string) => (PLACE_KINDS[name] === 'locality' ? placeId(name) : `made-up-setting-${name.toLowerCase().replace(/\W+/g, '-')}`);
const placeOf = (name: string): CreatePlace =>
  ({ id: placeId(name), name, kind: PLACE_KINDS[name] ?? 'other', locationId: locationOf(name), clusterName: CLUSTER });

/** Where Sam may start a study circle (cluster-notebook #625), by name. */
function createPlaces(): CreatePlace[] {
  const asked = process.env.MADE_UP_CREATE_PLACES;
  if (viewer() === 'accompanier' || asked === 'none') return [];
  const all = Object.keys(PLACE_KINDS).sort().map(placeOf);
  return asked === 'one' ? all.filter(p => p.name === 'Hilltop') : all;
}

/**
 * The made-up Areas (cluster-notebook #650): North Valley, a locality Area, leads to two nuclei and its locality; Made-up
 * Cluster Area, a cluster Area, to one nucleus and the cluster's localities. Only those Sam may start at are listed.
 */
function createAreas(places: CreatePlace[]): CreateArea[] {
  const at = (names: string[]) => names.flatMap(n => places.filter(p => p.name === n));
  return [
    { id: 'made-up-area-north-valley', name: 'North Valley', places: at(['Eastgate', 'Nucleus A', 'Hilltop']) },
    { id: 'made-up-area-cluster', name: 'Made-up Cluster Area', places: at(['Southside', 'Hilltop']) },
  ].filter(a => a.places.length > 0);
}

const NAMES: Record<string, string> = {
  'made-up-ana': 'Ana Example',
  'made-up-ben': 'Ben Sample',
  'made-up-cara': 'Cara Placeholder',
  'made-up-dev': 'Dev Fictional',
  'made-up-eli': 'Eli Madeup',
  'made-up-fay': 'Fay Invented',
  'made-up-lee': 'Lee Othertutor',
  'made-up-kim': 'Kim Newtutor',
  'made-up-ola': 'Ola Notyet',
  'made-up-hal': 'Hal Example',
  'made-up-ivy': 'Ivy Sample',
  'made-up-jo': 'Jo Placeholder',
  // Kept here only: SRP doesn't have them yet (cluster-notebook #616).
  'made-up-nia': 'Nia Newcomer',
  'made-up-ben-2': 'Ben Sample',
  [ME]: 'Sam Tutor',
};

/** Where each made-up person is placed, and their age group, as the person search shows them. */
const PLACED: Record<string, [string, AgeCategory]> = {
  'made-up-ana': ['Nucleus A', 'ADULT'], 'made-up-ben': ['Nucleus A', 'YOUTH'], 'made-up-cara': ['Southside', 'ADULT'],
  'made-up-dev': ['Hilltop', 'YOUTH'], 'made-up-eli': ['Eastgate', 'ADULT'], 'made-up-fay': ['Southside', 'JUNIOR_YOUTH'],
  'made-up-lee': ['Nucleus A', 'ADULT'], 'made-up-kim': ['Hilltop', 'ADULT'], 'made-up-ola': ['Eastgate', 'ADULT'],
  'made-up-hal': ['Southside', 'ADULT'], 'made-up-ivy': ['Eastgate', 'YOUTH'], 'made-up-jo': ['Hilltop', 'ADULT'],
  'made-up-nia': ['Nucleus A', 'YOUTH'], 'made-up-ben-2': ['Hilltop', 'ADULT'], [ME]: ['Nucleus A', 'ADULT'],
};

// Obviously fake: 555 numbers and example.com, which the commit checks let through.
const CONTACTS: Record<string, Contact> = {
  'made-up-ana': { address: '1 Example Street, Sampletown', phones: ['(555) 010-0001'], emails: ['ana@example.com'] },
  'made-up-ben': { address: null, phones: ['(555) 010-0002', '(555) 010-0003'], emails: [] },
};

// Whether each tutor can sign in.
const ACCOUNTS: Record<string, AccountState> = { [ME]: 'hasAccount', 'made-up-lee': 'hasAccount', 'made-up-kim': 'invited' };

interface MadeUpBook extends BookRef { units: { number: number; title: string | null; count: number }[]; retired?: string[] }

const sectionId = (key: string, unit: number, section: number) => `made-up-b${key}-u${unit}-s${section}`;
/** A day this many days before today, for what must stay recent (#101's 30 days after a circle ends). */
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

const run = (key: string, unit: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => sectionId(key, unit, from + i));

const BOOKS: MadeUpBook[] = [
  { key: '1', number: 1, title: 'Reflections on the Life of the Spirit',
    units: [{ number: 1, title: 'Understanding the Bahá’í Writings', count: 11 }, { number: 2, title: 'Prayer', count: 11 }, { number: 3, title: 'Life and Death', count: 11 }],
    // Retired after the first gathering studied it: kept there, not offered for new gatherings.
    retired: [sectionId('1', 1, 3)] },
  { key: '2', number: 2, title: 'Arising to Serve',
    units: [{ number: 1, title: 'The Joy of Teaching', count: 8 }, { number: 2, title: 'Enriching Conversations', count: 8 }, { number: 3, title: 'Introducing Deepening Themes', count: 8 }] },
  { key: '3', number: 3, title: 'Teaching Children’s Classes, Grade 1', units: [{ number: 1, title: null, count: 15 }, { number: 2, title: null, count: 15 }] },
  // The rest of the book list, not set up with sections here.
  ...([
    [4, 'The Twin Manifestations'], [5, 'Releasing the Powers of Junior Youth'], [6, 'Teaching the Cause'],
    [7, 'Walking Together on a Path of Service'], [8, 'The Covenant of Bahá’u’lláh'], [9, 'Gaining an Historical Perspective'],
    [10, 'Building Vibrant Communities'], [11, 'Material Means'], [12, 'Family and the Community'], [13, 'Engaging in Social Action'],
    [14, 'Participating in Public Discourse'],
  ] as const).map(([number, title]) => ({ key: String(number), number, title, units: [] })),
  { key: '3-BR1', number: 3, title: 'Teaching Children’s Classes, Grade 2', units: [{ number: 1, title: null, count: 10 }] },
  { key: '5-BR1', number: 5, title: 'Initial Impulse', units: [] },
];

function sectionsOfBook(b: MadeUpBook, unitNumber: number | null = null): SectionRef[] {
  return b.units.filter(u => unitNumber === null || u.number === unitNumber).flatMap(u =>
    Array.from({ length: u.count }, (_, n) => {
      const id = sectionId(b.key, u.number, n + 1);
      return { id, unitNumber: u.number, unitTitle: u.title, number: n + 1, retired: b.retired?.includes(id) ?? false };
    }));
}

const person = (circleId: string, personId: string, role: Member['role'] = 'participant'): StoredMember =>
  ({ key: `made-up-k-${circleId}-${personId}`, personId, name: NAMES[personId], role });

const CIRCLES: StoredCircle[] = [
  { id: 'made-up-riverside', title: 'Riverside Book 1', place: 'Nucleus A', startedOn: '2026-10-20', bookKey: '1', unitNumber: null, completed: false, members: [
    { ...person('riverside', ME, 'tutor'), joinedOn: '2026-10-20', joinedHow: 'APP' }, ...['made-up-ana', 'made-up-ben', 'made-up-cara', 'made-up-dev', 'made-up-eli', 'made-up-nia'].map(p => person('riverside', p)),
    // Added here, and maybe the Ben Sample SRP lists: the two stay apart.
    { ...person('riverside', 'made-up-ben-2'), possibleMatch: true },
    // On SRP's roster, but cluster-notebook doesn't hold them: no progress page.
    { key: 'made-up-k-riverside-gus', personId: null, name: 'Gus Unheld', role: 'participant' },
  ] },
  { id: 'made-up-oak-hill', title: 'Oak Hill Book 3 Unit 1', place: 'Hilltop', startedOn: '2026-05-02', bookKey: '3', unitNumber: 1, completed: false,
    members: [{ ...person('oak-hill', ME, 'tutor'), joinedOn: '2026-12-05', joinedHow: 'SRP_READ' }, ...['made-up-ana', 'made-up-cara', 'made-up-eli'].map(p => person('oak-hill', p))] },
  { id: 'made-up-online', title: 'Online Book 10', place: 'Nucleus A', startedOn: null, bookKey: '10', unitNumber: null, completed: false,
    members: [person('online', ME, 'tutor'), person('online', 'made-up-dev')] },
  // Another tutor's circle: its records show in Ana's progress, without a way to its gatherings.
  { id: 'made-up-maple-court', title: 'Maple Court Book 1', place: 'Southside', startedOn: '2025-09-14', bookKey: '1', unitNumber: null, completed: false,
    members: [person('maple-court', 'made-up-lee', 'tutor'), person('maple-court', 'made-up-ana'), person('maple-court', 'made-up-fay')] },
  // A finished circle Ana tutored: tutoring counts as studying.
  { id: 'made-up-elm', title: 'Elm Street Book 3', place: 'Southside', startedOn: '2025-11-01', bookKey: '3', unitNumber: 2, completed: true,
    members: [person('elm', 'made-up-ana', 'tutor'), person('elm', 'made-up-fay')] },
  // Seen only through Accompanying: other tutors' circles in the viewer's areas.
  // No gathering yet, with a tutor invited but not yet signed in.
  { id: 'made-up-birch', title: 'Birch Lane Book 1', place: 'Southside', startedOn: '2026-12-01', bookKey: '1', unitNumber: null, completed: false,
    members: [person('birch', 'made-up-kim', 'tutor'), person('birch', 'made-up-lee', 'tutor'), person('birch', 'made-up-jo')] },
  // A tutor with no account, and one cluster-notebook doesn't hold.
  { id: 'made-up-cedar', title: 'Cedar Park Book 3 Unit 1', place: 'Eastgate', startedOn: '2026-03-15', bookKey: '3', unitNumber: 1, completed: false, members: [
    person('cedar', 'made-up-ola', 'tutor'), { key: 'made-up-k-cedar-pat', personId: null, name: 'Pat Unheld', role: 'tutor' },
    person('cedar', 'made-up-hal'), person('cedar', 'made-up-ivy'),
  ] },
  // Sam studied Book 1 here before tutoring it.
  { id: 'made-up-willow', title: 'Willow Book 1', place: 'Eastgate', startedOn: '2025-05-01', bookKey: '1', unitNumber: null, completed: true,
    completedOn: '2025-07-20', members: [person('willow', 'made-up-lee', 'tutor'), person('willow', 'made-up-hal'), person('willow', ME)] },
  // Circles Sam tutored before (#72): one with SRP's end date and one marked not completed; one with no end date
  // recorded. No gatherings were recorded here, so they count from SRP's records.
  // SRP holds Linden's end only to the month (cn #657): given as the 1st, shown as "May 2025".
  { id: 'made-up-linden', title: 'Linden Book 3 Unit 2', place: 'Nucleus A', startedOn: '2025-02-02', bookKey: '3', unitNumber: 2, completed: true,
    completedOn: '2025-05-01', completedOnPrecision: 'MONTH', members: [person('linden', ME, 'tutor'), person('linden', 'made-up-ana'), person('linden', 'made-up-ben'),
      { ...person('linden', 'made-up-cara'), marked: false }] },
  // Ended ten days ago (#101): its past tutor keeps its gatherings for 30 days after.
  { id: 'made-up-aspen', title: 'Aspen Book 1', place: 'Southside', startedOn: '2024-09-01', bookKey: '1', unitNumber: null, completed: true, completedOn: daysAgo(10),
    members: [person('aspen', ME, 'tutor'), person('aspen', 'made-up-dev'), person('aspen', 'made-up-eli')] },
  // Suspended (#103, cn #703): stopped before Book 1 was done; Sam took part, no one completed it.
  { id: 'made-up-maple', title: 'Maple Book 1', place: 'Nucleus A', startedOn: '2026-02-08', bookKey: '1', unitNumber: null, completed: true, suspended: true,
    completedOn: '2026-04-12', members: [person('maple', 'made-up-kim', 'tutor'), { ...person('maple', ME), marked: false }, { ...person('maple', 'made-up-jo'), marked: false }] },
  // Sam's Book 2, in three short camps of one unit each; the last is under way.
  { id: 'made-up-camp-1', title: 'Summer Camp Book 2 Unit 1', place: 'Southside', startedOn: '2026-06-12', bookKey: '2', unitNumber: 1, completed: true,
    completedOn: '2026-06-14', members: [person('camp-1', 'made-up-lee', 'tutor'), person('camp-1', ME), person('camp-1', 'made-up-hal'), person('camp-1', 'made-up-ivy')],
    others: 2 },
  { id: 'made-up-camp-2', title: 'Fall Camp Book 2 Unit 2', place: 'Hilltop', startedOn: '2026-08-21', bookKey: '2', unitNumber: 2, completed: true,
    completedOn: '2026-08-23', members: [person('camp-2', 'made-up-kim', 'tutor'), person('camp-2', ME), person('camp-2', 'made-up-jo')] },
  { id: 'made-up-camp-3', title: 'Winter Camp Book 2 Unit 3', place: 'Eastgate', startedOn: '2026-12-06', bookKey: '2', unitNumber: 3, completed: false,
    members: [person('camp-3', 'made-up-lee', 'tutor'), person('camp-3', ME), person('camp-3', 'made-up-ivy'), person('camp-3', 'made-up-nia')] },
  // An open circle Sam left: not "Studying now".
  { id: 'made-up-grade-2', title: 'Hilltop Grade 2', place: 'Hilltop', startedOn: '2026-09-05', bookKey: '3-BR1', unitNumber: null, completed: false,
    members: [person('grade-2', 'made-up-ola', 'tutor'), { ...person('grade-2', ME), left: true, joinedOn: '2026-09-05', joinedHow: 'SRP_READ', leftOn: '2026-11-03', leftHow: 'SRP_READ' }, person('grade-2', 'made-up-hal')] },
  // Its study item matches no book in the book list.
  { id: 'made-up-reading', title: 'Nucleus A Reading Group', place: 'Nucleus A', startedOn: '2026-08-30', bookKey: 'none', unitNumber: null,
    completed: false, members: [person('reading', 'made-up-ola', 'tutor'), person('reading', 'made-up-ivy')] },
];

const key = (circle: string, p: string) => `made-up-k-${circle}-${p}`;

function initialStore() {
  const gathering = (n: number, circleId: string, date: string, people: string[], sectionIds: string[], note = ''): StoredGathering => {
    const short = circleId.replace('made-up-', '');
    return { id: `made-up-g${n}`, circleId, date, attendeeKeys: people.map(p => key(short, p)), sectionIds, note, version: 1 };
  };
  const ana = 'made-up-ana', ben = 'made-up-ben', cara = 'made-up-cara', dev = 'made-up-dev', eli = 'made-up-eli', fay = 'made-up-fay';
  return {
    gatherings: [
      gathering(1, 'made-up-riverside', '2026-10-27', [ana, ben, cara, ME], run('1', 1, 1, 3), 'Read the first passages slowly; Ben asked what the soul is.'),
      gathering(2, 'made-up-riverside', '2026-11-03', [ana, ben, dev, ME, 'gus'], run('1', 1, 4, 6)),
      gathering(3, 'made-up-riverside', '2026-11-10', [ana, cara, dev, ME], run('1', 1, 7, 9),
        'Met at the library instead of the usual home.\nCara led the closing prayer; Dev asked to read the quotations aloud next time.'),
      gathering(4, 'made-up-riverside', '2026-11-17', [ana, ben, dev, eli, ME], run('1', 1, 10, 11)),
      gathering(5, 'made-up-riverside', '2026-12-01', [ana, ben, cara, ME, 'gus'], run('1', 2, 1, 2), 'Started Unit 2. Gus joined for the first time.'),
      gathering(6, 'made-up-riverside', '2026-12-08', [ana, ben, dev, ME], run('1', 2, 3, 4)),
      gathering(7, 'made-up-riverside', '2026-12-15', [ana, ben, dev, ME], run('1', 2, 4, 6), 'Good discussion on prayer; reviewed section 4 again for Ben.'),
      gathering(8, 'made-up-oak-hill', '2026-12-05', [ana, cara, ME], run('3', 1, 1, 8)),
      gathering(9, 'made-up-oak-hill', '2026-12-12', [ana, eli, ME], run('3', 1, 9, 11)),
      gathering(10, 'made-up-maple-court', '2026-11-07', [ana, fay, 'made-up-lee'], [...run('1', 2, 4, 4), ...run('1', 3, 1, 6)]),
      gathering(11, 'made-up-elm', '2026-09-12', [ana, fay], run('3', 2, 1, 5)),
      gathering(12, 'made-up-cedar', '2026-12-18', ['made-up-ola', 'pat', 'made-up-hal', 'made-up-ivy'], run('3', 1, 1, 4)),
      gathering(13, 'made-up-willow', '2025-06-10', ['made-up-lee', 'made-up-hal', ME], run('1', 1, 1, 11)),
      gathering(14, 'made-up-willow', '2025-07-20', ['made-up-lee', 'made-up-hal', ME], [...run('1', 2, 1, 11), ...run('1', 3, 1, 5)],
        'Not shown to participants: gathering notes are the tutors’.'),
      gathering(15, 'made-up-camp-1', '2026-06-12', ['made-up-lee', ME, 'made-up-hal', 'made-up-ivy'], run('2', 1, 1, 3)),
      gathering(16, 'made-up-camp-1', '2026-06-13', ['made-up-lee', ME, 'made-up-ivy'], run('2', 1, 4, 6)),
      gathering(17, 'made-up-camp-1', '2026-06-14', ['made-up-lee', ME, 'made-up-hal', 'made-up-ivy'], run('2', 1, 7, 8)),
      gathering(18, 'made-up-camp-2', '2026-08-21', ['made-up-kim', ME, 'made-up-jo'], run('2', 2, 1, 4)),
      // Sam missed the last day: Unit 2's sections 5–8 aren't studied.
      gathering(19, 'made-up-camp-2', '2026-08-23', ['made-up-kim', 'made-up-jo'], run('2', 2, 5, 8)),
      gathering(20, 'made-up-camp-3', '2026-12-13', ['made-up-lee', 'made-up-ivy', 'made-up-nia'], run('2', 3, 1, 3)),
      gathering(21, 'made-up-camp-3', '2026-12-20', ['made-up-lee', ME, 'made-up-ivy', 'made-up-nia'], run('2', 3, 4, 5)),
      gathering(22, 'made-up-grade-2', '2026-09-12', ['made-up-ola', ME, 'made-up-hal'], run('3-BR1', 1, 1, 2)),
      // Sam's ended circles (#101): Linden long ago, Aspen ten days ago.
      gathering(23, 'made-up-linden', '2025-03-10', [ME, 'made-up-ana', 'made-up-ben'], run('3', 2, 1, 4), 'Ana led the songs; Ben asked about the role of the teacher.'),
      gathering(24, 'made-up-aspen', daysAgo(14), [ME, 'made-up-dev', 'made-up-eli'], run('1', 3, 9, 11), 'Last gathering: Dev and Eli finished Unit 3.'),
    ],
    notes: [
      { id: 'made-up-n1', personId: ana, authorId: 'made-up-lee', createdAt: '2026-11-07T19:30:00Z', circleId: 'made-up-maple-court', sectionId: null, text: 'Missed sections 7–8 of Unit 3; worth revisiting.' },
      { id: 'made-up-n2', personId: ana, authorId: ME, createdAt: '2026-12-15T20:10:00Z', circleId: 'made-up-riverside', sectionId: sectionId('1', 2, 4), text: 'Asked to memorize the passage on prayer; came back with it the next week.' },
      { id: 'made-up-n3', personId: ana, authorId: ME, createdAt: '2026-12-15T20:12:00Z', circleId: 'made-up-riverside', sectionId: null, text: 'Ready to help as a co-tutor for Unit 1 next cycle.' },
    ] as StoredNote[],
    // Sam's study circles asked for: one waiting for SRP, then one SRP refused, one that couldn't be
    // sent and one SRP didn't answer about, which can be dismissed here.
    creates: [
      { id: 'made-up-change-1', status: 'waiting', summary: 'New study circle: Book 1', book: 'Book 1', startDate: '2026-12-20', participantCount: 1, tutorFirstNames: ['Sam'] },
      { id: 'made-up-change-2', status: 'refused', summary: 'New study circle: Book 2', book: 'Book 2', startDate: '2026-12-18', participantCount: 3, tutorFirstNames: ['Sam', 'Lee'] },
      { id: 'made-up-change-3', status: 'failed', summary: 'New study circle: Book 3', book: 'Book 3', startDate: '2026-12-21', participantCount: 2, tutorFirstNames: ['Sam'] },
      { id: 'made-up-change-4', status: 'unknown', summary: 'New study circle: Book 4', book: 'Book 4', startDate: '2026-12-22', participantCount: 1, tutorFirstNames: ['Sam'] },
    ] as CircleCreate[],
    // Changes to Riverside's people asked for and not read back from SRP: one SRP refused, to dismiss.
    changes: { 'made-up-riverside': [{ id: 'made-up-change-r1', status: 'refused', summary: 'Add Jo Placeholder to Riverside Book 1' }] } as
      Record<string, CircleChange[]>,
    // What each change on a circle asks for (cluster-notebook's ActivityChange.kind), by its id.
    changeKinds: {} as Record<string, string>,
    // Who an add or removal names, and when it was asked for (cluster-notebook's people and requestedAt), by its id (#122).
    changeWho: {} as Record<string, { individualId: string; name: string; role: 'FACILITATOR' | 'PARTICIPANT'; requestedAt: string }>,
    // What an edit of a circle asks for (#130), as cluster-notebook's ActivityChange says it, by its id.
    changeAsked: {} as Record<string, Pick<WaitingChange, 'requestedAt' | 'people' | 'startDate' | 'endDate' | 'items'> & { item?: WaitingChange['item'] }>,
    // People Sam added with Add person: kept here only, so SRP doesn't have them (the red dot).
    madePeople: [] as { id: string; name: string; place: string }[],
    // Sam's own notes on sections, which only Sam sees.
    myNotes: { [sectionId('2', 1, 4)]: { text: 'Memorize the quotation for next week.', updatedAt: '2026-06-13T21:00:00Z' } } as
      Record<string, { text: string; updatedAt: string }>,
    // When each person's SRP check (Q35 B, #87) was asked for: none until My study or their page opens; it is done
    // CHECK_MS later.
    srpCheckAskedAt: {} as Record<string, number>,
  };
}

// On globalThis: the dev server loads this module more than once (pages, actions, hot reload).
const store = ((globalThis as { madeUpStoreV11?: ReturnType<typeof initialStore> }).madeUpStoreV11 ??= initialStore());

/** How long Sam's made-up SRP check takes, so "Looking for additional records…" shows and the rows then arrive. */
const CHECK_MS = 5_000;
const srpCheckDone = (personId: string) => personId in store.srpCheckAskedAt && Date.now() - store.srpCheckAskedAt[personId] >= CHECK_MS;
function srpCheck(personId: string, queued: boolean): MySrpCheck {
  const asked = store.srpCheckAskedAt[personId];
  if (asked === undefined) return { status: null, requestedAt: null, checkedAt: null, retryAfter: null, held: null, queued, waitingFor: null, unreadableRecords: null };
  const done = srpCheckDone(personId);
  // Ben's check fails (#85): cluster-notebook asks SRP again a day later, by itself.
  if (done && personId === 'made-up-ben') {
    return { status: 'FAILED', requestedAt: new Date(asked).toISOString(), checkedAt: null, retryAfter: new Date(asked + CHECK_MS + 86_400_000).toISOString(), held: null, queued, waitingFor: null, unreadableRecords: null };
  }
  // Ivy's check is held by SRP's daily limit (#139): it waits for tomorrow, and isn't read again.
  if (personId === 'made-up-ivy') {
    return { status: 'PENDING', requestedAt: new Date(asked).toISOString(), checkedAt: null, retryAfter: null, held: null, queued, waitingFor: 'SRP_DAILY_LIMIT', unreadableRecords: null };
  }
  return {
    status: done ? 'DONE' : 'PENDING', requestedAt: new Date(asked).toISOString(),
    checkedAt: done ? new Date(asked + CHECK_MS).toISOString() : null, retryAfter: null, held: null, queued, waitingFor: null,
    // Sam's record has one SRP couldn't read; which and why only an Administrator or a CSO sees, and Sam is neither.
    unreadableRecords: done && personId === ME ? { count: 1, records: null } : null,
  };
}

function find<T>(items: T[], match: (item: T) => boolean): T {
  const item = items.find(match);
  if (!item) throw new NotFoundError('made-up: not found');
  return item;
}

/** Null for a circle whose study item matches no book. */
const bookOf = (c: StoredCircle) => BOOKS.find(b => b.key === c.bookKey) ?? null;
const circleBook = (c: StoredCircle) => { const b = bookOf(c); return b && bookRef(b); };
const bookRef = ({ key: k, number, title }: MadeUpBook): BookRef => ({ key: k, number, title });
const circleOf = (id: string) => find(CIRCLES, c => c.id === id);
const tutors = (c: StoredCircle) => c.members.filter(m => m.role === 'tutor');
const myCircles = () => viewer() === 'accompanier' ? [] : CIRCLES.filter(c => !c.completed && tutors(c).some(m => m.personId === ME));
/** Those the caller may open: their own, and with Accompanying every circle (all are in the made-up areas). */
/** Circles that have ended which the caller tutored (#101): they still open, with what cluster-notebook #701 allows. */
const pastTutored = () => viewer() === 'accompanier' ? [] : CIRCLES.filter(c => c.completed && tutors(c).some(m => m.personId === ME));
const visibleCircles = () => accompanies() ? CIRCLES : [...myCircles(), ...pastTutored()];
const isMine = (c: StoredCircle) => myCircles().includes(c);
/** Within 30 days of its end (#101, cn #701): a past tutor still records its gatherings and corrects its marks. */
const recent = (c: StoredCircle) => !!c.completedOn && Date.now() - Date.parse(c.completedOn) <= 30 * 86_400_000;
/**
 * The edits cluster-notebook offers Sam on a circle (cn 52c5bea, #144): all of them as one who accompanies (#764, Q63);
 * an open circle's start date to its own tutors (Q66-4); a Completed mark on the book to its past tutor within 30 days
 * of its end (#701).
 */
const editKinds = (c: StoredCircle): string[] => {
  if (edits()) return c.completed ? ENDED_EDITS : OPEN_EDITS;
  if (isMine(c)) return OPEN_EDITS;
  return c.completed && pastTutored().includes(c) && recent(c) ? ['CORRECT'] : [];
};
const gatheringsOf = (circleId: string) =>
  store.gatherings.filter(g => g.circleId === circleId).sort((a, b) => b.date.localeCompare(a.date));
const unique = (ids: string[]) => [...new Set(ids)];
const allSections = () => BOOKS.flatMap(b => sectionsOfBook(b).map(s => ({ ...s, book: bookRef(b) })));
const sectionRef = (id: string) => find(allSections(), s => s.id === id);
const member = (m: StoredMember): Member => ({
  attendeeKey: m.key, individualId: m.personId, displayName: m.name, role: m.role, inSrp: inSrp(m.personId), possibleMatch: m.possibleMatch ?? false,
});
/** Participants as cluster-notebook counts them: a possible match counts once, with the one SRP lists. */
const participantsOf = (c: StoredCircle) => c.members.filter(m => m.role === 'participant' && !m.possibleMatch && !m.left);
const onRoster = (c: StoredCircle) => c.members.filter(m => !m.left);
/** Whom a gathering's key names: every circle's members, so a key stays readable after its person left the roster. */
const byKey = (k: string) => find(CIRCLES.flatMap(c => c.members), m => m.key === k);

/** The gatherings the person came to or tutored, as their role there. */
function occasions(personId: string) {
  return store.gatherings.flatMap(g => {
    const m = g.attendeeKeys.map(byKey).find(a => a.personId === personId);
    return m ? [{ g, circle: circleOf(g.circleId), tutored: m.role === 'tutor' }] : [];
  });
}

function notesAbout(personId: string): Note[] {
  return store.notes.filter(n => n.personId === personId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(n => ({
    id: n.id, authorName: NAMES[n.authorId], createdAt: n.createdAt, text: n.text,
    circleTitle: n.circleId ? circleOf(n.circleId).title : null,
    section: n.sectionId ? sectionRef(n.sectionId) : null,
  }));
}

const participantOf = (circles: StoredCircle[], id: string) =>
  circles.some(c => c.members.some(m => m.personId === id && m.role === 'participant'));

/** The caller's own participants, as cluster-notebook allows a tutor; with Accompanying, anyone in a visible circle. */
function visibleParticipant(id: string): string {
  if (!participantOf(visibleCircles(), id)) throw new NotFoundError('made-up: not found');
  return NAMES[id];
}

/**
 * A waiting change, as cluster-notebook says it: PENDING (it can still be taken back) for SENDING_AFTER_MS, then SENDING
 * (#122). Made-up changes are never read back from SRP, so it shows on the roster until the server restarts.
 */
export const SENDING_AFTER_MS = 20_000;
/** Numbers each made-up change, so two asked for in the same millisecond have their own ids. */
let changeCount = 0;
const waitingStatus = (requestedAt: string) => (Date.now() - Date.parse(requestedAt) < SENDING_AFTER_MS ? 'PENDING' : 'SENDING');

/** A change's status as cluster-notebook says it. */
const STATUS_OF: Record<CircleChange['status'], string> = { waiting: 'PENDING', refused: 'REFUSED', failed: 'FAILED', unknown: 'FAILED' };

/** A made-up person's name, whether one of the made-up people or one Sam added. */
const nameOf = (id: string) => NAMES[id] ?? store.madePeople.find(p => p.id === id)?.name ?? 'Someone';

/** The person form for someone not made yet, as cluster-notebook answers a tutor: every value empty, a place to choose. */
function personTemplate(): PersonDetails {
  return {
    individual: { id: '', firstName: null, familyName: null, middleNames: null, nickname: null, inSrp: false, place: null, placeSync: null, ageCategory: null, household: null },
    firstName: null, familyName: null, sex: null, birthdate: null, birthdateIsEstimated: null, address: null, phones: [], emails: [], devotionalHost: null,
    estimatedAge: null, canEdit: true, srp: null, fieldSync: [], addressParts: null, location: null, items: [], contacts: [], canEditContacts: true,
    homeNucleus: null, rolesAt: [], comment: null, canMove: true, canAddNote: false, addsAsTutor: true,
  };
}

function failIfAsked(text: string) {
  if (text.includes('fail!')) throw new Error('made-up: a failed save');
}

const refused = (code: string, extensions: Record<string, unknown> = {}) =>
  new ClusterNotebookCodedError(`made-up: ${code}`, code, code, extensions);

function circleSections(c: StoredCircle) {
  const b = bookOf(c);
  return b ? sectionsOfBook(b, c.unitNumber) : [];
}

/** Its sections studied in its own gatherings, out of those still in the book list. */
function circleCounts(c: StoredCircle) {
  const current = circleSections(c).filter(s => !s.retired);
  const studied = new Set(gatheringsOf(c.id).flatMap(g => g.sectionIds));
  return { sectionsDone: current.filter(s => studied.has(s.id)).length, sectionTotal: current.length };
}

const lastGatheringOn = (c: StoredCircle) => gatheringsOf(c.id)[0]?.date ?? null;
const account = (personId: string | null): AccountState => (personId && ACCOUNTS[personId]) || 'none';

/** The caller's place on a circle, in any role, current or not. */
const on = (c: StoredCircle, personId: string) => c.members.find(m => m.personId === personId);
const meOn = (c: StoredCircle) => on(c, ME);

function summaryOf(c: StoredCircle): StudySummary {
  const participants = c.members.filter(m => m.role === 'participant');
  return {
    ...overview(c), completedOn: c.completedOn ?? null,
    startedOnPrecision: c.startedOnPrecision ?? null, completedOnPrecision: c.completedOnPrecision ?? null,
    participantsCompleted: c.completed ? participants.filter(m => completedMark(c, m) ?? m.marked !== false).length : null,
    participantsOnLastBook: c.completed ? participants.length : null,
  };
}

/** A participant's mark on an ended circle's book (cn #704): none on a suspended one; null while open, for a tutor, for someone kept here only. */
const completedMark = (c: StoredCircle, m: StoredMember) =>
  c.completed && m.role === 'participant' && inSrp(m.personId) ? !c.suspended && m.marked !== false : null;
/** On an ended circle, everyone its count is of (cn #704); else who is on it now. */
const rosterOf = (c: StoredCircle) => (c.completed ? c.members : onRoster(c));

function studyCircle(c: StoredCircle, personId = ME): MyStudyCircle {
  return {
    ...summaryOf(c), role: on(c, personId)!.role, current: !on(c, personId)!.left,
    joinedOn: on(c, personId)!.joinedOn ?? null, joinedHow: on(c, personId)!.joinedHow ?? null,
    leftOn: on(c, personId)!.leftOn ?? null, leftHow: on(c, personId)!.leftHow ?? null,
  };
}

function overview(c: StoredCircle): CircleOverview {
  return {
    id: c.id, title: c.title, completed: c.completed, suspended: !!c.suspended, book: circleBook(c), unitNumber: c.unitNumber, place: c.place,
    placeId: placeId(c.place), startedOn: c.startedOn,
    tutors: tutors(c).map(m => ({ individualId: m.personId, displayName: m.name, account: account(m.personId), inSrp: inSrp(m.personId) })),
    participantCount: participantsOf(c).length, ...circleCounts(c), lastGatheringOn: lastGatheringOn(c),
  };
}

/** How many of the circle's sections they have studied in any circle; null for those whose record the caller can't read. */
function studiedIn(c: StoredCircle, m: StoredMember): number | null {
  if (m.role !== 'participant' || !m.personId) return null;
  const studied = new Set(occasions(m.personId).flatMap(o => o.g.sectionIds));
  return circleSections(c).filter(s => studied.has(s.id)).length;
}

/** A person's study, as myStudy and participantProgress give it (#87), without notes. */
function studyOf(personId: string): Omit<MyStudy, 'notes'> {
  // Sam's own SRP record (Q35 C): a Grade 2 circle at a locality not read here, a Book 4 of no activity, and two
  // that match no book.
  const srp = (bookKey: string | null, more: Partial<StudyRecord>): { bookKey: string | null; record: StudyRecord } => ({ bookKey, record: {
    circleId: null, circleTitle: null, role: 'participant', completed: true, endedOn: null, endedOnPrecision: null,
    source: 'srpBook', unitNumber: null, studyItem: null, localityName: null, status: null, sectionIds: [], ...more,
  } });
  // What a record counts (cn #711), as cluster-notebook counts it: all of a completed item; once it ended, the first 5
  // of an unfinished one, unless gatherings ticked them on it (#709).
  const counted = (bookKey: string | null, unitNumber: number | null, completed: boolean, ended: boolean, ticked: Set<string>) => {
    const book = BOOKS.find(b => b.key === bookKey);
    const item = book ? sectionsOfBook(book, unitNumber).filter(s => !s.retired).map(s => s.id) : [];
    if (completed) return item;
    return !ended || item.some(id => ticked.has(id)) ? [] : item.slice(0, 5);
  };
  // Only once a check is done, as cluster-notebook has them only after one.
  const srpRecords = personId !== ME || !srpCheckDone(ME) ? [] : [
    srp('3-BR1', { source: 'srpActivity', studyItem: 'Grade 2', localityName: 'Riverbend', endedOn: '2023-06-01', endedOnPrecision: 'MONTH' }),
    srp('4', { studyItem: 'Book 4', endedOn: '2022-01-01', endedOnPrecision: 'YEAR' }),
    // Tutored long ago, as SRP's Books and Courses marks it (Facilitated): every section of Book 1 counts as tutored.
    srp('1', { role: 'tutor', studyItem: 'Book 1', endedOn: '2015-08-01', endedOnPrecision: 'MONTH' }),
    // Where a part stands on SRP's page (Q47): Book 1 being repeated, Book 2 in progress.
    srp('1', { studyItem: 'Book 1', status: 'REPEATING' }),
    srp('2', { studyItem: 'Book 2', status: 'IN_PROGRESS', completed: false }),
    srp(null, { studyItem: 'Book 7 (pilot edition)', endedOn: '2019-01-01', endedOnPrecision: 'YEAR' }),
    srp(null, { source: 'srpActivity', studyItem: 'Spiritual Empowerment of Junior Youth', localityName: 'Riverbend', completed: false }),
    // Taken part in and not finished, with SRP's date (#709, #105): its first 5 sections count.
    srp('3', { source: 'srpActivity', studyItem: 'Book 3 Unit 1', localityName: 'Riverbend', unitNumber: 1, completed: false, endedOn: '2024-11-01', endedOnPrecision: 'MONTH' }),
  ].map(x => ({ ...x, record: { ...x.record,
    sectionIds: counted(x.bookKey, x.record.unitNumber, x.record.completed, x.record.source === 'srpActivity' && !!x.record.endedOn, new Set()) } }));
  const mine = occasions(personId);
  const meOn = (c: StoredCircle) => on(c, personId);
  const studied = new Set(mine.flatMap(o => o.g.sectionIds));
  const ended = CIRCLES.filter(x => x.completed && meOn(x)).sort((a, b) => (a.completedOn ?? '').localeCompare(b.completedOn ?? ''));
  // Tutored with no gathering here (cn #692): a completed book they tutored with their own part marked completed (a
  // tutor who left counts only by the gatherings they were ticked at), of a roster or of SRP's own record.
  const tutoredByRecord = new Set<string>();
  const tutoredBooks = [
    ...ended.filter(c => meOn(c)!.role === 'tutor' && meOn(c)!.marked !== false && !meOn(c)!.left).map(c => ({ bookKey: c.bookKey, unitNumber: c.unitNumber })),
    ...srpRecords.filter(x => x.record.role === 'tutor' && x.record.completed).map(x => ({ bookKey: x.bookKey, unitNumber: x.record.unitNumber })),
  ];
  for (const { bookKey, unitNumber } of tutoredBooks) {
    const book = BOOKS.find(b => b.key === bookKey);
    for (const sec of book ? sectionsOfBook(book, unitNumber) : []) tutoredByRecord.add(sec.id);
  }
  const tutoredHere = new Set(mine.filter(o => o.tutored).flatMap(o => o.g.sectionIds));
  const rosterRecords = ended.map((c): { bookKey: string; record: StudyRecord } => {
    const completed = meOn(c)!.marked !== false;
    const ticked = new Set(mine.filter(o => o.circle.id === c.id).flatMap(o => o.g.sectionIds));
    return { bookKey: c.bookKey, record: {
      circleId: c.id, circleTitle: c.title, role: meOn(c)!.role, completed, endedOn: c.completedOn ?? null,
      endedOnPrecision: c.completedOnPrecision ?? null, source: 'roster', unitNumber: c.unitNumber, studyItem: null, localityName: null, status: null,
      sectionIds: counted(c.bookKey, c.unitNumber, completed, true, ticked),
    } };
  });
  // Every record that counts each section (cn #715): newest first, undated last.
  const allRecords = [...rosterRecords, ...srpRecords];
  const byRecord = new Set(allRecords.flatMap(x => x.record.sectionIds));
  const recordsOf = (bookKey: string, id: string) => allRecords.filter(x => x.bookKey === bookKey && x.record.sectionIds.includes(id)).map(x => x.record)
    .sort((x, y) => (x.endedOn === null ? 1 : 0) - (y.endedOn === null ? 1 : 0) || (y.endedOn ?? '').localeCompare(x.endedOn ?? ''));
  return {
    circles: CIRCLES.filter(meOn).map(c => studyCircle(c, personId)),
    books: BOOKS.map(b => ({
      book: bookRef(b),
      records: allRecords.filter(r => r.bookKey === b.key).map(r => r.record),
      sections: sectionsOfBook(b).filter(s => !s.retired || studied.has(s.id)).map(s => ({
        ...s, studied: studied.has(s.id) || byRecord.has(s.id) || tutoredByRecord.has(s.id),
        facilitated: tutoredHere.has(s.id) || tutoredByRecord.has(s.id), facilitatedFromRecords: !tutoredHere.has(s.id) && tutoredByRecord.has(s.id),
        fromRecords: !studied.has(s.id) && byRecord.has(s.id), records: recordsOf(b.key, s.id),
        occasions: mine.filter(o => o.g.sectionIds.includes(s.id)).sort((x, y) => y.g.date.localeCompare(x.g.date)).map(({ g, circle, tutored }) => ({
          date: g.date, circleId: circle.id, circleTitle: circle.title, tutorNames: tutors(circle).map(m => m.name),
          role: tutored ? 'tutor' as const : 'participant' as const, gatheringId: g.id, note: g.note || null,
        })),
      })),
    })),
    unmatched: srpRecords.filter(r => !r.bookKey).map(r => r.record),
  };
}

export const madeUp: TutorData = {
  getMe: async () => ({ id: ME, firstName: 'Sam', familyName: 'Tutor', nickname: null }),

  getMyCircles: async () => myCircles().map(c => {
    const last = gatheringsOf(c.id)[0];
    const participants = c.members.filter(m => m.role === 'participant');
    return {
      id: c.id, title: c.title, book: circleBook(c), unitNumber: c.unitNumber, placeId: placeId(c.place), participantCount: participantsOf(c).length,
      unheld: participants.filter(m => m.personId === null).map(member),
      lastGathering: last ? { date: last.date, sections: last.sectionIds.map(sectionRef) } : null,
    };
  }),

  getMyParticipants: async () => unique(myCircles().flatMap(c => c.members.filter(m => m.role === 'participant' && m.personId).map(m => m.personId!)))
    .map(id => ({
      individualId: id, displayName: NAMES[id], inSrp: inSrp(id),
      circles: myCircles().filter(c => c.members.some(m => m.personId === id)).map(c => ({ id: c.id, title: c.title })),
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName)),

  getCircle: async (id): Promise<Circle> => {
    const c = find(visibleCircles(), circle => circle.id === id);
    const gatherings = gatheringsOf(id);
    // An ended circle (cluster-notebook #701): whoever accompanies its area does everything but Complete or Suspend; its
    // past tutor reads what was studied, its people and its notes, and keeps its gatherings for 30 days after.
    const opens = !c.completed ? true : accompanies() || recent(c);
    return {
      id, title: c.title, completed: !!c.completed, suspended: !!c.suspended, book: circleBook(c), unitNumber: c.unitNumber, sections: circleSections(c),
      // A circle where notes can't be added, to see that state.
      // A past tutor in the 30 days records a missed gathering and corrects the others (cn #701, coordinator).
      canRecord: c.completed ? opens : isMine(c), canAddNote: (c.completed ? opens : isMine(c)) && id !== 'made-up-online',
      // Its tutor adds and takes people off an open circle (cluster-notebook #625); no one on an ended one yet (#701's SRP question).
      canChangePeople: isMine(c) && !c.completed,
      // As cluster-notebook offers an Administrator (#762); made-up, on Sam's own open circles, where the activity is read.
      deleteOffered: deletes() && isMine(c) && !c.completed,
      // As cluster-notebook offers them (editKinds): a CSO an ended circle's people and dates, an open one's start date;
      // a tutor their open circle's start date, and a past tutor the Completed marks for 30 days.
      editOffered: editKinds(c).length > 0, place: { id: placeId(c.place), kind: PLACE_KINDS[c.place] ?? 'other', clusterName: CLUSTER },
      // Progress only for the caller's participants, whose study record a tutor may read.
      roster: rosterOf(c).map(m => ({ ...member(m), studiedCount: studiedIn(c, m), completed: completedMark(c, m) })), rosterOthers: c.others ?? 0,
      summary: summaryOf(c),
      studiedSectionIds: unique(gatherings.flatMap(g => g.sectionIds)),
      gatherings: opens ? gatherings.map(g => ({
        id: g.id, date: g.date, sections: g.sectionIds.map(sectionRef), attendeeCount: g.attendeeKeys.length, note: g.note,
      })) : [],
      gatheringNotes: gatherings.filter(g => g.note.trim()).map(g => ({ gatheringId: opens ? g.id : null, date: g.date, note: g.note })),
    };
  },

  getGathering: async (id): Promise<Gathering> => {
    const g = find(store.gatherings, gathering => gathering.id === id);
    const c = find(visibleCircles(), circle => circle.id === g.circleId);
    return {
      id, circleId: c.id, date: g.date, note: g.note, version: g.version,
      attendees: g.attendeeKeys.map(byKey).map(member), attendeesOthers: 0,
      sections: g.sectionIds.map(sectionRef),
      otherStudiedSectionIds: unique(gatheringsOf(c.id).filter(other => other.id !== id).flatMap(other => other.sectionIds)),
      // One that can't be edited, to see that state.
      canEdit: isMine(c) && id !== 'made-up-g1', canDelete: isMine(c) && id !== 'made-up-g1',
    };
  },

  getProgress: async personId => {
    const displayName = visibleParticipant(personId);
    const own = participantOf(myCircles(), personId);
    const about = notesAbout(personId);
    return {
      // Contact details and adding notes for the caller's own participants only.
      individualId: personId, displayName, inSrp: inSrp(personId), contact: own ? CONTACTS[personId] ?? { address: null, phones: [], emails: [] } : null,
      canAddNote: own, notes: about,
      // Their study as My study shows Sam's (#87); the ✎ marks the notes about them.
      study: { ...studyOf(personId), notes: about.flatMap(n => (n.section ? [{ sectionId: n.section.id, text: n.text, updatedAt: n.createdAt }] : [])) },
    };
  },



  saveGathering: async (input: GatheringInput) => {
    failIfAsked(input.note);
    const c = find(myCircles(), circle => circle.id === input.circleId);
    const { date, attendeeKeys, sectionIds, note, clientKey } = input;
    const g = input.id ? find(store.gatherings, gathering => gathering.id === input.id && gathering.circleId === c.id) : null;
    const allowed = [...c.members.map(m => m.key), ...(g?.attendeeKeys ?? [])];
    if (attendeeKeys.some(k => !allowed.includes(k))) throw refused('NOT_ON_ROSTER');
    if (g && note.includes('stale!')) g.version += 1;
    if (g && g.version !== input.version) throw refused('STALE', { version: g.version });
    if (g) {
      Object.assign(g, { date, attendeeKeys, sectionIds, note, version: g.version + 1 });
    } else if (!store.gatherings.some(g => g.clientKey === clientKey)) {
      store.gatherings.push({ id: `made-up-g${store.gatherings.length + 1}`, circleId: c.id, date, attendeeKeys, sectionIds, note, version: 1, clientKey });
    }
  },

  deleteGathering: async (id, version) => {
    const g = find(store.gatherings, gathering => gathering.id === id);
    find(myCircles(), circle => circle.id === g.circleId);
    if (g.version !== version) throw refused('STALE', { version: g.version });
    store.gatherings.splice(store.gatherings.indexOf(g), 1);
  },

  addNote: async (input: NoteInput) => {
    failIfAsked(input.text);
    if (!participantOf(myCircles(), input.individualId)) throw new NotFoundError('made-up: not found');
    if (store.notes.some(n => n.clientKey === input.clientKey)) return;
    const { individualId, circleId, sectionId: section, text, clientKey } = input;
    store.notes.push({
      id: `made-up-n${store.notes.length + 1}`, personId: individualId, authorId: ME, createdAt: new Date().toISOString(),
      circleId, sectionId: section, text, clientKey,
    });
  },

  canAccompany: async () => accompanies(),

  getAreaCircles: async includeCompleted =>
    accompanies() ? CIRCLES.filter(c => includeCompleted || !c.completed).map(overview) : [],

  getStudyTutors: async () => {
    if (!accompanies()) return [];
    const ids = unique(CIRCLES.flatMap(c => tutors(c).flatMap(m => (m.personId ? [m.personId] : []))));
    return ids.map(id => {
      const theirs = CIRCLES.filter(c => tutors(c).some(m => m.personId === id));
      const last = theirs.map(lastGatheringOn).filter(d => d !== null).sort().at(-1) ?? null;
      return {
        individualId: id, displayName: NAMES[id], account: account(id), inSrp: inSrp(id), lastGatheringOn: last,
        openCircles: theirs.filter(c => !c.completed).length, completedCircles: theirs.filter(c => c.completed && !c.suspended).length,
        suspendedCircles: theirs.filter(c => c.suspended).length,
      };
    });
  },

  getTutorCircles: async individualId =>
    accompanies() ? CIRCLES.filter(c => tutors(c).some(m => m.personId === individualId)).map(overview) : [],

  // Asked for only when none was, as cluster-notebook asks none within a day of the last.
  checkMyStudyInSrp: async (individualId = ME) => {
    if (individualId !== ME) visibleParticipant(individualId);
    const queued = !(individualId in store.srpCheckAskedAt);
    if (queued) store.srpCheckAskedAt[individualId] = Date.now();
    return srpCheck(individualId, queued);
  },
  getMySrpCheck: async (individualId = ME) => {
    if (individualId !== ME) visibleParticipant(individualId);
    return srpCheck(individualId, false);
  },

  getMyStudy: async () => ({ ...studyOf(ME), notes: Object.entries(store.myNotes).map(([id, n]) => ({ sectionId: id, ...n })) }),

  getMyCircle: async id => {
    const c = find(CIRCLES, circle => circle.id === id && !!meOn(circle));
    const person = (m: StoredMember) => ({ displayName: m.name, role: m.role, isYou: m.personId === ME });
    return {
      summary: studyCircle(c),
      roster: rosterOf(c).map(m => ({ ...person(m), inSrp: inSrp(m.personId), completed: completedMark(c, m) })), rosterOthers: c.others ?? 0,
      gatherings: gatheringsOf(id).map(g => {
        const came = g.attendeeKeys.map(byKey);
        return {
          date: g.date, sections: g.sectionIds.map(sectionRef).map(({ id, unitNumber, unitTitle, number, retired }) => ({ id, unitNumber, unitTitle, number, retired })),
          youCame: came.some(m => m.personId === ME), attendees: came.map(person), attendeesOthers: 0,
        };
      }),
    };
  },

  getCircleStarts: async () => {
    const places = createPlaces();
    if (places.length === 0) return { places, areas: [], creates: [] };
    return {
      places,
      areas: createAreas(places),
      creates: store.creates,
    };
  },

  // Any of Sam's changes: a start, or one to a circle's people.
  dismissCircleCreate: async id => {
    const list = [store.creates, ...Object.values(store.changes)].find(l => l.some(c => c.id === id));
    const c = find<CircleCreate | CircleChange>(list ?? [], change => change.id === id);
    if (c.status === 'waiting') throw refused('NOT_FINISHED');
    list!.splice(list!.findIndex(change => change.id === id), 1);
  },

  // As cluster-notebook's activity(id): a tutor's own open circle, and (#130) any circle Sam accompanies, to edit. A change
  // waits for SRP, so the roster stays as it was, with the change drawn on it or shown above it.
  getCircleRosters: async id => {
    const c = find(visibleCircles(), circle => circle.id === id && (isMine(circle) || editKinds(circle).length > 0));
    const ended = !!c.completed;
    const changeKinds = [...(isMine(c) ? ['ADD_PERSON', 'REMOVE_PERSON', 'COMPLETE', 'SUSPEND', ...(ended || !DELETE_PERSON_SENT ? [] : ['DELETE_PERSON'])] : []), ...editKinds(c)];
    // The activity's own lists hold who is on it now; its book's keep whoever stopped coming, current false (#135).
    const roster = (role: Member['role'], members = rosterOf(c)): ActivityRoster => {
      const people = members.filter(m => m.role === role).map(m => {
        const [firstName, ...rest] = m.name.split(' ');
        return {
          individualId: m.personId, firstName, familyName: rest.join(' ') || null, coFacilitator: null, completed: completedMark(c, m), current: !m.left,
          archivedAt: null, inSrp: inSrp(m.personId), possibleMatch: m.possibleMatch ?? false, canRemove: isMine(c) && m.personId !== null,
          // An ended circle's tutors only (cn #764): its participants have no Current mark.
          canMarkCurrent: ended && edits() && role === 'tutor' && m.personId !== null && inSrp(m.personId),
          // Whoever may add people, on an open circle (Q69): its own tutors included.
          canDelete: DELETE_PERSON_SENT && !ended && isMine(c) && m.personId !== null,
        };
      });
      const others = role === 'participant' ? c.others ?? 0 : 0;
      return { people, others, outsideRegion: 0, total: people.length + others };
    };
    const tutors = roster('tutor'), participants = roster('participant');
    const changes = store.changes[id] ?? [];
    const gatherings = gatheringsOf(id);
    const deleting = changes.some(ch => ch.status === 'waiting' && store.changeKinds[ch.id] === 'DELETE');
    const kindOf = (ch: CircleChange) => store.changeKinds[ch.id] ?? 'ADD_PERSON';
    const book = {
      name: `Book ${c.bookKey}`, shortName: null, title: null, startDate: c.startedOn, endDate: c.completedOn ?? null, completed: ended,
      completedCount: participants.people.filter(p => p.completed).length, facilitators: roster('tutor', c.members), participants: roster('participant', c.members),
    };
    return {
      id, title: c.title, tutors, participants, canAdd: changeKinds.includes('ADD_PERSON'), canAddNew: true,
      completed: ended, startDate: c.startedOn, endDate: c.completedOn ?? null,
      startDatePrecision: c.startedOnPrecision ?? null, endDatePrecision: c.completedOnPrecision ?? null,
      changeKinds, currentStudyItem: ended ? null : book, completedStudyItems: ended ? [book] : [],
      canDelete: deletes() && isMine(c) && !deleting,
      deleteImpact: deletes() ? { gatherings: gatherings.length, gatheringNotes: gatherings.filter(g => g.note).length, tutorNotes: null } : null,
      // As cluster-notebook's circleRosters: a waiting add, removal or edit is drawn on the page, not listed (#122, #130).
      changes: changes.filter(ch => !(ch.status === 'waiting' && DRAWN_KINDS.includes(kindOf(ch)))),
      waiting: changes.flatMap((ch): WaitingChange[] => {
        const status = ch.status === 'waiting' ? null : STATUS_OF[ch.status];
        // A delete names no one (#124): while it waits, nothing else is offered.
        if (kindOf(ch) === 'DELETE' && ch.status === 'waiting') {
          return [{ id: ch.id, kind: 'DELETE', status: 'PENDING', requestedAt: new Date().toISOString(), people: [], endDate: null, item: null, next: null }];
        }
        const asked = store.changeAsked[ch.id];
        if (asked) return [{ id: ch.id, kind: kindOf(ch), status: status ?? waitingStatus(asked.requestedAt), item: null, next: null, items: [], ...asked }];
        const who = store.changeWho[ch.id];
        if (!who) return [];
        return [{
          id: ch.id, kind: kindOf(ch), status: status ?? waitingStatus(who.requestedAt), requestedAt: who.requestedAt,
          people: [{ individualId: who.individualId, name: who.name, role: who.role, completed: null, continues: null }], endDate: null, item: null, next: null,
        }];
      }),
      // As cluster-notebook offers a tutor (#641) once the kinds are sent to SRP: they may complete or suspend it.
      ending: {
        id, activityType: 'sc', completed: ended, canAddPeopleNotInSrp: true, participants: { others: participants.others },
        currentStudyItem: ended ? null : book, completedStudyItems: ended ? [book] : [], changeKinds,
        pendingChanges: changes.map(ch => ({ kind: kindOf(ch), status: STATUS_OF[ch.status] })),
      },
    };
  },

  // An edit (#130) of a circle whose editKinds have it waits for SRP, refused as cluster-notebook refuses it.
  editCircle: async edit => {
    const c = visibleCircles().find(circle => circle.id === edit.circleId);
    if (!c || !editKinds(c).includes(EDIT_KIND[edit.action])) throw new ClusterNotebookForbiddenError('made-up: FORBIDDEN');
    const ended = !!c.completed;
    if ((store.changes[c.id] ?? []).some(ch => ch.status === 'waiting')) throw refused('CHANGE_PENDING');
    const requestedAt = new Date().toISOString();
    let summary: string, kind: string, asked: Pick<WaitingChange, 'requestedAt' | 'people' | 'startDate' | 'endDate' | 'items'> & { item?: WaitingChange['item'] };
    if (edit.action === 'dates') {
      if (edit.endDate !== null && !ended) throw refused('ACTIVITY_NOT_COMPLETED');
      const start = edit.startDate ?? c.startedOn, end = edit.endDate ?? c.completedOn ?? null;
      const today = new Date().toISOString().slice(0, 10);
      if ((start && start > today) || (end && end > today) || (start && end && end < start)) throw refused('BAD_DATE');
      if (start === c.startedOn && end === (c.completedOn ?? null)) throw refused('NO_CHANGE');
      kind = 'ACTIVITY_DATES';
      summary = `Change the dates of ${c.title}`;
      asked = { requestedAt, people: [], startDate: edit.startDate, endDate: edit.endDate };
    } else if (edit.action === 'correct') {
      // A participant's Completed mark on its book (#135, cn's CORRECT).
      if (!ended) throw refused('ACTIVITY_NOT_COMPLETED');
      if (edit.studyItem !== `Book ${c.bookKey}` || edit.itemStartDate !== c.startedOn) throw refused('NO_SUCH_ITEM');
      if (!inSrp(edit.individualId)) throw refused('PERSON_NOT_IN_SRP');
      const on = c.members.find(m => m.personId === edit.individualId && m.role === 'participant');
      if (!on) throw refused('NOT_ON_ITEM');
      if (completedMark(c, on) === edit.completed) throw refused('NO_CHANGE');
      const name = nameOf(edit.individualId);
      kind = 'CORRECT';
      summary = `Mark ${name} ${edit.completed ? 'completed' : 'not completed'} on ${c.title}`;
      asked = {
        requestedAt, people: [{ individualId: edit.individualId, name, role: 'PARTICIPANT', completed: edit.completed, continues: null }], startDate: null, endDate: null,
        item: { name: edit.studyItem, startDate: edit.itemStartDate },
      };
    } else {
      if (!ended) throw refused('ACTIVITY_NOT_COMPLETED');
      if (!inSrp(edit.individualId)) throw refused('PERSON_NOT_IN_SRP');
      const role = edit.role === 'FACILITATOR' ? 'tutor' : 'participant';
      const on = rosterOf(c).find(m => m.personId === edit.individualId && m.role === role);
      const name = nameOf(edit.individualId);
      const person = { individualId: edit.individualId, name, role: edit.role, completed: null, continues: null };
      if (edit.action === 'endedAdd') {
        if (on) throw refused('ALREADY_ON_ACTIVITY');
        kind = 'ENDED_ADD';
        summary = `Add ${name} to ${c.title}`;
        // As cluster-notebook says it: a participant's mark on the book they go on (#132).
        const items = role === 'participant' ? [{ name: `Book ${c.bookKey}`, startDate: c.startedOn, completed: edit.completed ?? true }] : [];
        asked = { requestedAt, people: [person], startDate: null, endDate: null, items };
      } else {
        if (!on) throw refused('NOT_ON_ACTIVITY');
        if (edit.action === 'endedRemove') {
          kind = 'ENDED_REMOVE';
          summary = `Remove ${name} from ${c.title}`;
          asked = { requestedAt, people: [{ ...person, leaves: true }], startDate: null, endDate: null };
        } else {
          if (role === 'participant') throw refused('NO_CURRENT_MARK');
          if (edit.current === !on.left) throw refused('NO_CHANGE');
          kind = 'ENDED_CURRENT';
          summary = `${edit.current ? 'Mark' : 'Unmark'} ${name} current on ${c.title}`;
          asked = { requestedAt, people: [{ ...person, current: edit.current }], startDate: null, endDate: null };
        }
      }
    }
    const change: CircleChange = { id: `made-up-change-${c.id}-${Date.now()}-${++changeCount}`, status: 'waiting', summary };
    (store.changes[c.id] ??= []).push(change);
    store.changeKinds[change.id] = kind;
    store.changeAsked[change.id] = asked;
    return { id: change.id };
  },

  // Completing or suspending one of Sam's open circles waits for SRP, as a change on it; while it waits, nothing else.
  endCircle: async ending => {
    const c = myCircles().find(circle => circle.id === ending.circleId);
    if (!c) throw new ClusterNotebookForbiddenError('made-up: FORBIDDEN');
    if (ending.endDate < '2000-01-01') throw refused('BAD_DATE');
    if ((store.changes[c.id] ?? []).some(ch => ch.status === 'waiting' && ['COMPLETE', 'SUSPEND'].includes(store.changeKinds[ch.id] ?? ''))) {
      throw refused('CHANGE_PENDING');
    }
    const kind = ending.action === 'complete' ? 'COMPLETE' : 'SUSPEND';
    const done = ending.action === 'complete' ? ending.marks.filter(m => m.completed).length : 0;
    const change: CircleChange = {
      id: `made-up-change-${c.id}-${Date.now()}-${++changeCount}`, status: 'waiting',
      summary: ending.action === 'complete' ? `Complete ${c.title} (${done} completed)` : `Suspend ${c.title}`,
      // As cluster-notebook marks them (#647): those SRP doesn't have are kept here only.
      keptHere: ending.action === 'complete'
        ? ending.marks.filter(m => !inSrp(m.individualId)).flatMap(m => onRoster(c).filter(r => r.personId === m.individualId).map(r => r.name))
        : [],
    };
    (store.changes[c.id] ??= []).push(change);
    store.changeKinds[change.id] = kind;
    return { id: change.id };
  },

  changeCirclePerson: async ({ action, circleId, individualId, role }) => {
    const c = myCircles().find(circle => circle.id === circleId);
    if (!c) throw new ClusterNotebookForbiddenError('made-up: FORBIDDEN');
    const on = onRoster(c).some(m => m.personId === individualId && m.role === (role === 'FACILITATOR' ? 'tutor' : 'participant'));
    if (action === 'add' && on) throw refused('ALREADY_ON_ITEM');
    if (action === 'remove' && !on) throw refused('NOT_ON_ITEM');
    if (action === 'deletePerson' && !DELETE_PERSON_SENT) throw refused('NOT_YET_AVAILABLE');
    if (action === 'deletePerson' && c.completed) throw refused('ACTIVITY_COMPLETED');
    if (action === 'deletePerson' && !rosterOf(c).some(m => m.personId === individualId)) throw refused('NOT_ON_ACTIVITY');
    const name = nameOf(individualId);
    const change: CircleChange = {
      id: `made-up-change-${circleId}-${Date.now()}-${++changeCount}`, status: 'waiting',
      summary: action === 'add' ? `Add ${name} to ${c.title}` : action === 'remove' ? `Remove ${name} from ${c.title}` : `Delete ${name} from ${c.title}`,
    };
    (store.changes[circleId] ??= []).push(change);
    store.changeKinds[change.id] = action === 'add' ? 'ADD_PERSON' : action === 'remove' ? 'REMOVE_PERSON' : 'DELETE_PERSON';
    store.changeWho[change.id] = { individualId, name, role, requestedAt: new Date().toISOString() };
    return { id: change.id };
  },

  // As cluster-notebook (#762): one SRP has waits for SRP to delete it there, shown as a change on it; a second is refused.
  deleteCircle: async id => {
    const c = myCircles().find(circle => circle.id === id);
    if (!c || !deletes()) throw new ClusterNotebookForbiddenError('made-up: FORBIDDEN');
    if ((store.changes[id] ?? []).some(ch => ch.status === 'waiting' && store.changeKinds[ch.id] === 'DELETE')) throw refused('ALREADY_ASKED');
    const change: CircleChange = { id: `made-up-change-${id}-${Date.now()}-${++changeCount}`, status: 'waiting', summary: `Delete ${c.title}` };
    (store.changes[id] ??= []).push(change);
    store.changeKinds[change.id] = 'DELETE';
    return { id: change.id, done: false };
  },

  // As cluster-notebook: a change still PENDING is taken back; once SENDING, it is refused (#122).
  cancelCircleChange: async id => {
    const list = Object.values(store.changes).find(l => l.some(c => c.id === id));
    if (!list) throw new NotFoundError('made-up: no such change');
    // An add to an open circle, or to an ended one (#132).
    const when = store.changeWho[id]?.requestedAt ?? (store.changeKinds[id] === 'ENDED_ADD' ? store.changeAsked[id]?.requestedAt : undefined);
    const c = list.find(ch => ch.id === id)!;
    if (c.status !== 'waiting' || !when || waitingStatus(when) !== 'PENDING') throw refused('ALREADY_SENDING');
    list.splice(list.indexOf(c), 1);
  },

  getStudyItems: async () => BOOKS.map((b, i) => ({ name: `Book ${b.key}`, shortName: b.key, title: b.title, sequence: i + 1 })),

  // As cluster-notebook: only at one of Sam's create places, with a known book; Sam is its tutor if not named.
  startCircle: async input => {
    if (!createPlaces().some(p => p.id === input.place.id)) throw new ClusterNotebookForbiddenError('made-up: FORBIDDEN');
    if (!BOOKS.some(b => `Book ${b.key}` === input.studyItem)) throw refused('UNKNOWN_STUDY_ITEM');
    if (input.startDate < '2000-01-01') throw refused('BAD_DATE');
    const tutors = input.facilitators.includes(ME) ? input.facilitators : [ME, ...input.facilitators];
    const id = `made-up-change-${store.creates.length + 1}-${Date.now()}`;
    store.creates.unshift({
      id, status: 'waiting', summary: `New study circle: ${input.studyItem}`, book: input.studyItem, startDate: input.startDate,
      participantCount: input.participants.length, tutorFirstNames: tutors.map(t => nameOf(t).split(' ')[0]),
    });
    return { id };
  },

  // Everyone placed in the cluster, as cluster-notebook's `individuals` with forCircle (#639): with their age group, for
  // whoever may start a circle at the place (an empty list for anyone else).
  searchPeople: async (placeId, search, limit) => {
    if (!createPlaces().some(p => p.id === placeId)) return [];
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const made = store.madePeople.map(p => [p.id, p.name] as const);
    return [...Object.entries(NAMES), ...made]
      .filter(([, name]) => words.every(w => name.toLowerCase().includes(w)))
      .map(([id, name]): FoundPerson => {
        const [place, ageCategory] = PLACED[id] ?? [store.madePeople.find(p => p.id === id)?.place ?? '', null];
        return { id, name, place, homeNucleus: PLACE_KINDS[place] === 'nucleus' ? place : null, inSrp: inSrp(id), ageCategory };
      })
      .sort((a, b) => a.name.split(' ').reverse().join(' ').localeCompare(b.name.split(' ').reverse().join(' ')))
      .slice(0, limit);
  },

  // As cluster-notebook for a tutor (#628): the form with addsAsTutor, only in a cluster where they have places.
  newPersonTemplate: async cluster => {
    if (createPlaces().length === 0) throw new ClusterNotebookForbiddenError('made-up: FORBIDDEN');
    if (cluster !== CLUSTER) throw new NotFoundError('made-up: no such cluster');
    return personTemplate();
  },

  // Kept here only, at one of Sam's places (moveTo), with a first name; "fail!" in the name fails, to see that state.
  createPerson: async ({ cluster, patch, moveTo }) => {
    if (cluster !== CLUSTER) throw new NotFoundError('made-up: no such cluster');
    const at = createPlaces().find(p => p.locationId === moveTo);
    if (!at) throw new ClusterNotebookForbiddenError('made-up: FORBIDDEN');
    const firstName = patch.firstName?.trim();
    if (!firstName) throw new ClusterNotebookCodedError('made-up: FIRST_NAME_REQUIRED', 'FIRST_NAME_REQUIRED', 'A first name is required.');
    failIfAsked(firstName);
    const familyName = patch.familyName?.trim() || null;
    const id = `made-up-new-${store.madePeople.length + 1}`;
    store.madePeople.push({ id, name: [firstName, familyName].filter(Boolean).join(' '), place: at.name });
    const made = personTemplate();
    return {
      ...made, firstName, familyName, sex: patch.sex ?? null, phones: patch.phones ?? [], emails: patch.emails ?? [],
      individual: { ...made.individual, id, firstName, familyName, place: { name: at.name, type: at.kind === 'locality' ? 'LOCALITY' : 'SETTING', cluster: CLUSTER } },
      canMove: false, addsAsTutor: false,
    };
  },

  setMySectionNote: async (id, text) => {
    failIfAsked(text);
    sectionRef(id);
    if (!text.trim()) {
      delete store.myNotes[id];
      return null;
    }
    store.myNotes[id] = { text, updatedAt: new Date().toISOString() };
    return { sectionId: id, ...store.myNotes[id] };
  },
};
