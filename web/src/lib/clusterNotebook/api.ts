import { gql, request } from './request';
import type { BookRef, Circle, Member, Me, Note, Progress, SectionRef, TutorData } from './types';

/** The screen needs a part of cluster-notebook's API that isn't connected yet (its #502). */
export class NotConnectedError extends Error {}

/** cluster-notebook answered null: no such thing, or the caller may not see it. */
export class NotFoundError extends Error {}

const BOOK = 'key number title';
const SECTION = 'id unitNumber unitTitle number retired';
const MEMBER = 'attendeeKey individualId displayName role';
const NOTE = 'id text createdAt authorName circleId sectionId';

const GET_ME = gql('GetMe', 'query GetMe { me { id firstName familyName nickname } }');

const MY_STUDY_CIRCLES = gql('MyStudyCircles', `query MyStudyCircles {
  myStudyCircles { id title unitNumber book { ${BOOK} } sections { ${SECTION} } roster { ${MEMBER} } gatherings { id date sectionIds } }
}`);

const MY_PARTICIPANTS = gql('MyParticipants', 'query MyParticipants { myParticipants { individualId displayName circles { id title } } }');

const STUDY_CIRCLE = gql('StudyCircle', `query StudyCircle($id: String!) {
  studyCircle(id: $id) {
    id title unitNumber canRecord canAddNote rosterOthers book { ${BOOK} } sections { ${SECTION} }
    roster { ${MEMBER} } gatherings { id date sectionIds }
  }
}`);

const GATHERING = gql('Gathering', `query Gathering($id: String!) {
  gathering(id: $id) {
    id circleId date note version canEdit canDelete attendeesOthers sectionsStudiedInOtherGatherings
    sections { ${SECTION} } attendees { ${MEMBER} }
  }
}`);

// myStudyCircles gives the titles of the caller's circles, for notes written before the person studied in one.
const PARTICIPANT_PROGRESS = gql('ParticipantProgress', `query ParticipantProgress($id: String!) {
  participantProgress(individualId: $id) {
    individualId displayName canAddNote contact { address phones emails }
    books { book { ${BOOK} } sectionsSetUp studiedCount sections { studied section { ${SECTION} } occasions { circleId circleTitle } } }
    notes { ${NOTE} }
  }
  myStudyCircles { id title }
}`);

const PARTICIPANT_SECTION = gql('ParticipantSection', `query ParticipantSection($id: String!, $sectionId: String!) {
  participantSection(individualId: $id, sectionId: $sectionId) {
    individualId displayName canAddNote book { ${BOOK} } section { ${SECTION} }
    occasions { date role circleId circleTitle tutors gatheringId }
    notes { ${NOTE} }
  }
  myStudyCircles { id title }
}`);

interface ApiMember { attendeeKey: string; individualId: string | null; displayName: string; role: string }
interface ApiCircle {
  id: string; title: string; unitNumber: number | null; book: BookRef | null; sections: SectionRef[];
  roster: ApiMember[]; gatherings: { id: string; date: string; sectionIds: string[] }[];
}
interface ApiNote { id: string; text: string; createdAt: string; authorName: string | null; circleId: string | null; sectionId: string | null }
interface ApiOccasion { date: string; role: string; circleId: string; circleTitle: string; tutors: string[]; gatheringId: string | null }
interface Titled { id: string; title: string }

const member = (m: ApiMember): Member => ({ ...m, role: m.role === 'facilitator' ? 'tutor' : 'participant' });

function found<T>(value: T | null): T {
  if (value === null) throw new NotFoundError('cluster-notebook has none the caller may see');
  return value;
}

/** A gathering's sections, as far as the circle covers them. */
function sectionsOf(circle: ApiCircle, ids: string[]): SectionRef[] {
  return ids.flatMap(id => circle.sections.filter(s => s.id === id));
}

function circleParts(c: ApiCircle) {
  return {
    id: c.id, title: c.title, book: c.book, unitNumber: c.unitNumber,
    gatherings: c.gatherings.map(g => ({ id: g.id, date: g.date, sections: sectionsOf(c, g.sectionIds) })),
  };
}

function notes(list: ApiNote[], circleTitles: Map<string, string>, sections: Map<string, SectionRef & { book: BookRef }>): Note[] {
  return list.map(n => ({
    id: n.id, authorName: n.authorName, createdAt: n.createdAt, text: n.text,
    circleTitle: n.circleId ? circleTitles.get(n.circleId) ?? null : null,
    section: n.sectionId ? sections.get(n.sectionId) ?? null : null,
  }));
}

const notConnected = async (): Promise<never> => {
  throw new NotConnectedError('not connected to cluster-notebook yet');
};

export const api: TutorData = {
  /** Null when the Clerk user isn't linked to a person in cluster-notebook. */
  getMe: async () => (await request<{ me: Me | null }>(GET_ME)).me,

  getMyCircles: async () => (await request<{ myStudyCircles: ApiCircle[] }>(MY_STUDY_CIRCLES)).myStudyCircles.map(c => {
    const { gatherings, ...parts } = circleParts(c);
    const participants = c.roster.map(member).filter(m => m.role === 'participant');
    return {
      ...parts, participantCount: participants.length, unheld: participants.filter(m => m.individualId === null),
      lastGathering: gatherings[0] ? { date: gatherings[0].date, sections: gatherings[0].sections } : null,
    };
  }),

  getMyParticipants: async () => (await request<{ myParticipants: { individualId: string; displayName: string; circles: Titled[] }[] }>(MY_PARTICIPANTS)).myParticipants,

  getCircle: async id => {
    const c = found((await request<{ studyCircle: (ApiCircle & { canRecord: boolean; canAddNote: boolean; rosterOthers: number }) | null }>(STUDY_CIRCLE, { id })).studyCircle);
    return {
      ...circleParts(c), sections: c.sections, roster: c.roster.map(member), rosterOthers: c.rosterOthers,
      canRecord: c.canRecord, canAddNote: c.canAddNote,
      studiedSectionIds: [...new Set(c.gatherings.flatMap(g => g.sectionIds))],
    } satisfies Circle;
  },

  getGathering: async id => {
    const g = found((await request<{ gathering: {
      id: string; circleId: string; date: string; note: string | null; version: number; canEdit: boolean; canDelete: boolean;
      attendeesOthers: number; sectionsStudiedInOtherGatherings: string[]; sections: SectionRef[]; attendees: ApiMember[];
    } | null }>(GATHERING, { id })).gathering);
    return {
      id: g.id, circleId: g.circleId, date: g.date, note: g.note ?? '', version: g.version, canEdit: g.canEdit, canDelete: g.canDelete,
      attendees: g.attendees.map(member), attendeesOthers: g.attendeesOthers, sections: g.sections,
      otherStudiedSectionIds: g.sectionsStudiedInOtherGatherings,
    };
  },

  getProgress: async individualId => {
    const data = await request<{ myStudyCircles: Titled[]; participantProgress: {
      individualId: string; displayName: string; canAddNote: boolean; contact: Progress['contact'];
      books: { book: BookRef; sectionsSetUp: boolean; studiedCount: number;
        sections: { studied: boolean; section: SectionRef; occasions: { circleId: string; circleTitle: string }[] }[] }[];
      notes: ApiNote[];
    } | null }>(PARTICIPANT_PROGRESS, { id: individualId });
    const p = found(data.participantProgress);
    const titles = new Map(data.myStudyCircles.map(c => [c.id, c.title]));
    const sections = new Map<string, SectionRef & { book: BookRef }>();
    for (const b of p.books) {
      for (const s of b.sections) {
        sections.set(s.section.id, { ...s.section, book: b.book });
        for (const o of s.occasions) titles.set(o.circleId, o.circleTitle);
      }
    }
    return {
      individualId: p.individualId, displayName: p.displayName, contact: p.contact, canAddNote: p.canAddNote,
      books: p.books.map(b => ({ ...b, sections: b.sections.map(({ section, studied }) => ({ section, studied })) })),
      notes: notes(p.notes, titles, sections),
    };
  },

  getSectionDetail: async (individualId, sectionId) => {
    const data = await request<{ myStudyCircles: Titled[]; participantSection: {
      individualId: string; displayName: string; canAddNote: boolean; book: BookRef; section: SectionRef;
      occasions: ApiOccasion[]; notes: ApiNote[];
    } | null }>(PARTICIPANT_SECTION, { id: individualId, sectionId });
    const p = found(data.participantSection);
    const titles = new Map(data.myStudyCircles.map(c => [c.id, c.title]));
    for (const o of p.occasions) titles.set(o.circleId, o.circleTitle);
    return {
      individualId: p.individualId, displayName: p.displayName, canAddNote: p.canAddNote, book: p.book, section: p.section,
      times: p.occasions.map(o => ({
        date: o.date, tutored: o.role === 'facilitator', circleTitle: o.circleTitle, tutorNames: o.tutors, gatheringId: o.gatheringId,
      })),
      notes: notes(p.notes, titles, new Map([[p.section.id, { ...p.section, book: p.book }]])),
    };
  },

  // Saving comes with cluster-notebook's #502 part 3.
  saveGathering: notConnected,
  addNote: notConnected,
};
