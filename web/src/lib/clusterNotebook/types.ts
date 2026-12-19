// What the screens work with. Proposed to cluster-notebook for its #502; api.ts will map its answers to these.

/** The signed-in person, as cluster-notebook knows them (Query.me). */
export interface Me { id: string; firstName: string | null; familyName: string | null; nickname: string | null }

export interface Section { id: string; number: number }
export interface Unit { id: string; number: number; title: string | null; sections: Section[] }
/** `units` is empty when the book's sections are not set up yet. */
export interface Book { id: string; name: string; title: string; units: Unit[] }
export type BookName = Pick<Book, 'id' | 'name' | 'title'>;

export interface SectionRef { id: string; unitNumber: number; number: number }

export interface CircleSummary {
  id: string;
  book: BookName;
  placeName: string | null;
  participantCount: number;
  lastGathering: { date: string; sections: SectionRef[] } | null;
}

export interface MyParticipant { id: string; displayName: string; circles: { id: string; placeName: string | null }[] }

export interface RosterPerson { id: string; displayName: string; role: 'participant' | 'tutor' }

export interface Circle {
  id: string;
  book: Book;
  placeName: string | null;
  roster: RosterPerson[];
  /** Sections studied in any of this circle's gatherings. */
  studiedSectionIds: string[];
  /** This circle's gatherings, newest first. */
  gatherings: { id: string; date: string; sections: SectionRef[] }[];
}

export interface Gathering {
  id: string;
  circleId: string;
  /** Dates are calendar days, YYYY-MM-DD. */
  date: string;
  /** With names: someone who came may have left the roster since. */
  attendees: RosterPerson[];
  sectionIds: string[];
  /** Sections studied in this circle's other gatherings. */
  otherStudiedSectionIds: string[];
  note: string;
  /** Decided by cluster-notebook, never here. */
  canEdit: boolean;
  /** Sent back on save, so one tutor can't silently overwrite another's edit. */
  version: string;
}

export interface GatheringInput {
  /** Both null for a new gathering. */
  id: string | null;
  version: string | null;
  circleId: string;
  date: string;
  attendeeIds: string[];
  sectionIds: string[];
  note: string;
  /** The same for every retry of one save, so a retry can't record it twice. */
  clientKey: string;
}

export interface Note {
  id: string;
  authorName: string;
  date: string;
  placeName: string | null;
  section: (SectionRef & { bookName: string }) | null;
  text: string;
}

export interface NoteInput { personId: string; sectionId: string | null; circleId: string | null; text: string; clientKey: string }

export interface Progress {
  id: string;
  displayName: string;
  myCircleCount: number;
  books: { book: Book; studiedSectionIds: string[]; notedSectionIds: string[] }[];
  notes: Note[];
}

export interface SectionDetail {
  displayName: string;
  section: SectionRef & { bookId: string; bookName: string };
  times: {
    gatheringId: string;
    date: string;
    placeName: string | null;
    tutorNames: string[];
    /** Null for another tutor's circle: cluster-notebook never sends those names. */
    withNames: string[] | null;
  }[];
  notes: Note[];
}

export interface TutorData {
  getMe(): Promise<Me | null>;
  getMyCircles(): Promise<CircleSummary[]>;
  getMyParticipants(): Promise<MyParticipant[]>;
  getCircle(id: string): Promise<Circle>;
  getGathering(id: string): Promise<Gathering>;
  getProgress(personId: string): Promise<Progress>;
  getSectionDetail(personId: string, sectionId: string): Promise<SectionDetail>;
  saveGathering(input: GatheringInput): Promise<void>;
  addNote(input: NoteInput): Promise<void>;
}
