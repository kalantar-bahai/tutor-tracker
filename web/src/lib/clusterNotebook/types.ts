// What the screens work with: cluster-notebook's answers (its #502), as api.ts maps them.

/** The signed-in person, as cluster-notebook knows them (Query.me). */
export interface Me { id: string; firstName: string | null; familyName: string | null; nickname: string | null }

/** A book of the book list. `key` is "1" for Book 1, "3-BR1" for Book 3's first branch course. */
export interface BookRef { key: string; number: number; title: string }

export interface SectionRef {
  id: string;
  unitNumber: number;
  unitTitle: string | null;
  number: number;
  /** No longer in the book list: kept where it was studied, not offered for new gatherings. */
  retired: boolean;
}

/** Someone on a circle's roster, or at a gathering. */
export interface Member {
  /** Ticks them on the gathering form. Valid only with the answer it came in: never stored. */
  attendeeKey: string;
  /** Null for someone SRP has whom cluster-notebook does not hold: they have no progress page. */
  individualId: string | null;
  displayName: string;
  role: 'tutor' | 'participant';
}

/** Someone on a circle's roster, with their progress in its book. */
export interface CircleMember extends Member {
  /** Sections of the circle's book (or its unit) they have studied anywhere, tutoring included. Null where the caller may not read their study record, or for someone not held. */
  studiedCount: number | null;
}

export interface CircleGathering {
  id: string;
  date: string;
  sections: SectionRef[];
  /** Everyone who came, named to the caller or not. */
  attendeeCount: number;
  /** Empty when it has none. */
  note: string;
}

export interface CircleSummary {
  id: string;
  title: string;
  /** Null when the circle's study item matches no book. */
  book: BookRef | null;
  /** The one unit it covers; null for a whole book. */
  unitNumber: number | null;
  participantCount: number;
  /** Participants cluster-notebook doesn't hold. */
  unheld: Member[];
  lastGathering: { date: string; sections: SectionRef[] } | null;
}

export interface MyParticipant { individualId: string; displayName: string; circles: { id: string; title: string }[] }

export interface Circle {
  id: string;
  title: string;
  book: BookRef | null;
  unitNumber: number | null;
  /** The sections it covers (one unit's, or the whole book's), retired ones included. Empty when not set up. */
  sections: SectionRef[];
  /** Decided by cluster-notebook, never here. */
  canRecord: boolean;
  canAddNote: boolean;
  /** Tutors first, then by name. */
  roster: CircleMember[];
  /** People on the roster the caller may not see by name. */
  rosterOthers: number;
  /** Sections studied in any of this circle's gatherings. */
  studiedSectionIds: string[];
  /** This circle's gatherings, newest first. */
  gatherings: CircleGathering[];
}

export interface Gathering {
  id: string;
  circleId: string;
  /** Dates are calendar days, YYYY-MM-DD. */
  date: string;
  /** Someone who came may have left the roster since. */
  attendees: Member[];
  /** People who came whom the caller may not see by name. */
  attendeesOthers: number;
  sections: SectionRef[];
  /** Sections studied in this circle's other gatherings. */
  otherStudiedSectionIds: string[];
  note: string;
  /** Decided by cluster-notebook, never here. */
  canEdit: boolean;
  canDelete: boolean;
  /** Sent back on save, so one tutor can't silently overwrite another's edit. */
  version: number;
}

export interface GatheringInput {
  /** Both null for a new gathering. */
  id: string | null;
  version: number | null;
  circleId: string;
  date: string;
  attendeeKeys: string[];
  sectionIds: string[];
  note: string;
  /** The same for every retry of one save, so a retry can't record it twice. */
  clientKey: string;
}

export interface Note {
  id: string;
  authorName: string | null;
  /** When it was written, an ISO time. */
  createdAt: string;
  circleTitle: string | null;
  section: (SectionRef & { book: BookRef }) | null;
  text: string;
}

export interface NoteInput { individualId: string; sectionId: string | null; circleId: string | null; text: string; clientKey: string }

export interface Contact { address: string | null; phones: string[]; emails: string[] }

export interface BookProgress {
  book: BookRef;
  sectionsSetUp: boolean;
  studiedCount: number;
  sections: { section: SectionRef; studied: boolean }[];
}

export interface Progress {
  individualId: string;
  displayName: string;
  /** Null when the caller may not see them. */
  contact: Contact | null;
  canAddNote: boolean;
  books: BookProgress[];
  notes: Note[];
}

export interface StudyTime {
  date: string;
  /** They tutored it then: tutoring a section counts as studying it. */
  tutored: boolean;
  circleTitle: string;
  tutorNames: string[];
  /** Null when the caller may not see that circle. */
  gatheringId: string | null;
}

export interface SectionDetail {
  individualId: string;
  displayName: string;
  book: BookRef;
  section: SectionRef;
  times: StudyTime[];
  notes: Note[];
  canAddNote: boolean;
}

export interface TutorData {
  getMe(): Promise<Me | null>;
  getMyCircles(): Promise<CircleSummary[]>;
  getMyParticipants(): Promise<MyParticipant[]>;
  getCircle(id: string): Promise<Circle>;
  getGathering(id: string): Promise<Gathering>;
  getProgress(individualId: string): Promise<Progress>;
  getSectionDetail(individualId: string, sectionId: string): Promise<SectionDetail>;
  saveGathering(input: GatheringInput): Promise<void>;
  deleteGathering(id: string, version: number): Promise<void>;
  addNote(input: NoteInput): Promise<void>;
}
