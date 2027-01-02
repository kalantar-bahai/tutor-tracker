import type { ActivityDeleteImpact, DatePrecision, DrawnStudyItem, EndingActivity, PersonDetails, PersonDetailsPatch, WaitingChange } from '@kalantar-bahai/activity-ui';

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
  /** False for someone kept on the circle here only, whom SRP doesn't have on it yet (cluster-notebook #616). */
  inSrp: boolean;
  /** Here only, with the same name and role as someone SRP lists on this circle: they may be one person. */
  possibleMatch: boolean;
}

/** Someone on a circle's roster, with their progress in its book. */
export interface CircleMember extends Member {
  /** Sections of the circle's book (or its unit) they have studied anywhere, tutoring included. Null where the caller may not read their study record, or for someone not held. */
  studiedCount: number | null;
  /**
   * On an ended circle's roster, a participant's mark on its last book (cn #704, #103): true completed, false not. Null
   * while it is open, for a tutor, and for someone kept here only.
   */
  completed: boolean | null;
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
  /** The nucleus or locality it is in. */
  placeId: string;
  participantCount: number;
  /** Participants cluster-notebook doesn't hold. */
  unheld: Member[];
  lastGathering: { date: string; sections: SectionRef[] } | null;
}

export interface MyParticipant { individualId: string; displayName: string; inSrp: boolean; circles: { id: string; title: string }[] }

/** A nucleus or a locality (cluster-notebook's StudyPlace); "other" for any other kind of place. */
export interface StudyPlaceRef {
  id: string; kind: 'nucleus' | 'locality' | 'other';
  /** The cluster it is in, by name: where Add person makes someone. Null when cluster-notebook doesn't say. */
  clusterName: string | null;
}

/** Where the caller may start a study circle as its tutor (cluster-notebook #625). */
export interface CreatePlace extends StudyPlaceRef {
  name: string;
  /** Where someone added here is placed (createPerson's moveTo); null for a nucleus at its cluster. */
  locationId: string | null;
}

/**
 * A study circle the caller asked to start that SRP doesn't show yet (waiting), or that SRP refused, that couldn't be
 * sent or that SRP didn't answer about, until dismissed.
 */
export interface CircleCreate {
  id: string;
  /** unknown: SRP didn't answer, so the circle may or may not be in SRP. */
  status: 'waiting' | 'refused' | 'failed' | 'unknown';
  /** The book (its study item's name); null if the change doesn't say. */
  book: string | null;
  /** YYYY-MM-DD; null if the change doesn't say. */
  startDate: string | null;
  participantCount: number;
  tutorFirstNames: string[];
  /** What was asked, in cluster-notebook's words: quoted when it was refused or couldn't be sent. */
  summary: string;
}

/** A book a study circle can study, in SRP's order (cluster-notebook's StudyItem; activity-ui's shape). */
export interface StudyItem { name: string; shortName: string | null; title: string | null; sequence: number | null }

/** A new study circle to ask for (createActivity), at one of the caller's create places. People are Individual ids. */
export interface CircleStartInput { place: StudyPlaceRef; startDate: string; studyItem: string; facilitators: string[]; participants: string[] }

export type AgeCategory = 'CHILD' | 'JUNIOR_YOUTH' | 'YOUTH' | 'ADULT';

/**
 * Someone the person search found (activity-ui's FoundPerson): with their place and age group, to tell same-named
 * people apart. `place` is the place's name; homeNucleus their neighbourhood's, if any.
 */
export interface FoundPerson { id: string; name: string; place: string; homeNucleus: string | null; inSrp: boolean; ageCategory: AgeCategory | null }

/** A roster as activity-ui reads it (cluster-notebook's Roster): the named people, then those the caller can't see. */
export interface ActivityRoster {
  people: {
    individualId: string | null; firstName: string | null; familyName: string | null; coFacilitator: boolean | null; completed: boolean | null;
    current: boolean | null; archivedAt: string | null; inSrp: boolean; possibleMatch: boolean; canRemove: boolean;
    /** Whether the caller may set their Current mark on an ended circle (cn #764, ENDED_CURRENT): its tutors only. */
    canMarkCurrent: boolean;
    /** Whether the caller may delete them, added by mistake (cn #782, DELETE_PERSON): an open circle's roster only. */
    canDelete: boolean;
  }[];
  others: number; outsideRegion: number; total: number;
}

/** A change to a circle's people asked for and not read back from SRP yet, or refused or failed until dismissed. */
export interface CircleChange {
  id: string; status: CircleCreate['status']; summary: string;
  /** A completion or suspension: who it keeps here only, since SRP doesn't have them (cn #647); names the caller can see. */
  keptHere?: string[];
}

/** Who is on a circle, for its tutor to add and take off (cluster-notebook's activity(id), #625). */
export interface CircleRosters {
  id: string; title: string; tutors: ActivityRoster; participants: ActivityRoster;
  /** Ended (completed or suspended), and its own dates, for its dates screen (#130). */
  completed: boolean; startDate: string | null; endDate: string | null;
  /** How precise SRP holds each (cn #785): null, to the day. */
  startDatePrecision: DatePrecision | null; endDatePrecision: DatePrecision | null;
  /** ADD_PERSON: "+ Add" shows; the "−" follows each person's canRemove. */
  canAdd: boolean;
  /** Someone the cluster has no record of may be added with Add person (kept here only until SRP has them). */
  canAddNew: boolean;
  /** Changes refused or failed until dismissed, and an ending still waiting for SRP (#122: waiting adds and removes are drawn on the roster instead). */
  changes: CircleChange[];
  /** cluster-notebook's waiting changes as activity-ui draws them on the roster (#122, activity-ui #58). */
  waiting: WaitingChange[];
  /**
   * Whether the caller may delete it (cn #762, owner's Q32: an Administrator, or a CSO whose area holds it; only a
   * duplicate or one created in error), and what goes with it (cluster-notebook's deleteImpact, for activity-ui's
   * deleteZoneCount); null unless canDelete.
   */
  canDelete: boolean;
  deleteImpact: ActivityDeleteImpact | null;
  /** What the ending screens read (#60): its book in progress and its rosters, changeKinds and pending changes. */
  ending: EndingActivity;
  /** cluster-notebook's changeKinds: what the caller may change now (#135: the roster's checkboxes and bins). */
  changeKinds: string[];
  /** Its book in progress, and its books completed, each with its own rosters (#135: the rows a roster shows). */
  currentStudyItem: DrawnStudyItem | null;
  completedStudyItems: DrawnStudyItem[];
}

/**
 * An edit of a circle (#130, cn #764, owner's Q63): on an ended one, someone added (a participant with the book's
 * Completed mark, a tutor on its book) or taken off, or a tutor's Current mark; its dates, open or ended (null:
 * unchanged). Each waits for SRP.
 */
export type CircleEdit =
  | { action: 'endedAdd'; circleId: string; individualId: string; role: 'FACILITATOR' | 'PARTICIPANT'; completed: boolean | null }
  | { action: 'endedRemove'; circleId: string; individualId: string; role: 'FACILITATOR' | 'PARTICIPANT' }
  | { action: 'endedCurrent'; circleId: string; individualId: string; role: 'FACILITATOR' | 'PARTICIPANT'; current: boolean }
  | { action: 'dates'; circleId: string; startDate: string | null; endDate: string | null }
  /** A participant's Completed mark on its book (#135, cn's CORRECT): the book by name, and its start. */
  | { action: 'correct'; circleId: string; studyItem: string; itemStartDate: string; individualId: string; completed: boolean };

/** deletePerson (Q69): off an open circle and its book altogether, added by mistake; remove only unticks them. */
export type PersonChange = { action: 'add' | 'remove' | 'deletePerson'; circleId: string; individualId: string; role: 'FACILITATOR' | 'PARTICIPANT' };

/**
 * Ending a circle (#60): its book completed, with who completed it (the tutor's call, Q31), or suspended. Either ends
 * the circle once SRP has it.
 */
export type CircleEnding =
  | { action: 'complete'; circleId: string; endDate: string; marks: { individualId: string; completed: boolean }[]; addedBefore: { individualId: string; role: 'FACILITATOR' | 'PARTICIPANT' }[] }
  | { action: 'suspend'; circleId: string; endDate: string };

/** A new person to make (createPerson), kept here only: the person form's patch, at one of the caller's places. */
export interface NewPerson { cluster: string; patch: PersonDetailsPatch; moveTo: string | null }

/** What a card needs to offer "+ Add" for a new circle, and to show the ones not made yet. */
/**
 * An Area of the caller's clusters (cluster-notebook's circleCreateAreas, #650; owner's Q34 A): never a circle's place
 * itself, only a way to its nuclei and localities, each one of `places`.
 */
export interface CreateArea { id: string; name: string; places: CreatePlace[] }

export interface CircleStarts { places: CreatePlace[]; areas: CreateArea[]; creates: CircleCreate[] }

export interface Circle {
  id: string;
  title: string;
  /** Ended (#101): no Complete or Suspend; what else shows is what cluster-notebook allows. */
  completed: boolean;
  /** Ended by Suspend (#103, cn #703): its comment in SRP carries #suspended. Ended, so completed is true too. */
  suspended: boolean;
  /** Where it is. */
  place: StudyPlaceRef;
  book: BookRef | null;
  unitNumber: number | null;
  /** The sections it covers (one unit's, or the whole book's), retired ones included. Empty when not set up. */
  sections: SectionRef[];
  /** Decided by cluster-notebook, never here. */
  canRecord: boolean;
  canAddNote: boolean;
  /** Whether the caller may add or take people off it (cluster-notebook's changeKinds has ADD_PERSON or REMOVE_PERSON). */
  canChangePeople: boolean;
  /** DELETE in its changeKinds (#124): the page reads the activity, whose canDelete says whether its Danger Zone shows. */
  deleteOffered: boolean;
  /**
   * An edit in its changeKinds (#130: ENDED_ADD, ENDED_REMOVE, ENDED_CURRENT, ACTIVITY_DATES): the page reads the
   * activity, and activity-ui's editActions says which controls show.
   */
  editOffered: boolean;
  /** Tutors first, then by name. */
  roster: CircleMember[];
  /** Its facts as its row in "Your circles for this book" shows them (cn #704, #103): dates, "N of M completed", tutors. */
  summary: StudySummary;
  /** People on the roster the caller may not see by name. */
  rosterOthers: number;
  /** Sections studied in any of this circle's gatherings. */
  studiedSectionIds: string[];
  /** This circle's gatherings, newest first; empty when the caller may not see them (a past tutor, cn #701). */
  gatherings: CircleGathering[];
  /** The notes on its gatherings, newest first (cn #701): gatheringId null where the caller may not open that gathering. */
  gatheringNotes: { gatheringId: string | null; date: string; note: string }[];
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
  /** False for someone SRP doesn't have yet (cluster-notebook #616). */
  inSrp: boolean;
  /** Null when the caller may not see them. */
  contact: Contact | null;
  canAddNote: boolean;
  /** Notes about them (not their own StudyNotes, which only they see). */
  notes: Note[];
  /**
   * Their study, as My study shows the caller's (#87): books with sections studied and tutored and their history, their
   * circles, and records matching no book. Its notes are the notes about them on each section, for the ✎ marks.
   */
  study: MyStudy;
}

/** Whether a tutor can sign in: an enabled account, an invitation not yet taken up, or neither. */
export type AccountState = 'hasAccount' | 'invited' | 'none';

export interface CircleTutor {
  /** Null for someone SRP has whom cluster-notebook does not hold: shown by name only. */
  individualId: string | null;
  displayName: string;
  account: AccountState;
  /** False for a tutor kept on the circle here only (cluster-notebook #616). */
  inSrp: boolean;
}

/** A circle in the Accompanying lists: counts only, no roster or gatherings. */
export interface CircleOverview {
  id: string;
  title: string;
  completed: boolean;
  /** Ended by Suspend (#103, cn #703): reads "Suspended", not "Completed". */
  suspended: boolean;
  book: BookRef | null;
  unitNumber: number | null;
  /** The nucleus or locality the circle is in: the lists group by it. */
  place: string;
  placeId: string;
  /** When the circle started, from SRP; null when SRP has no date. */
  startedOn: string | null;
  tutors: CircleTutor[];
  participantCount: number;
  sectionsDone: number;
  /** 0 when the book's sections aren't set up. */
  sectionTotal: number;
  lastGatheringOn: string | null;
}

/** A tutor of the circles in the caller's areas. */
export interface StudyTutor {
  individualId: string;
  displayName: string;
  account: AccountState;
  inSrp: boolean;
  openCircles: number;
  /** Completed, suspended ones left out (cn #840, owner's Q71-1): SRP gives a suspended circle's tutors no mark. */
  completedCircles: number;
  /** Ended by Suspend (cn #840). */
  suspendedCircles: number;
  lastGatheringOn: string | null;
}

// My study (cluster-notebook #618): a person's own study record, their circles, and their private section notes.

export type StudyRole = 'tutor' | 'participant';

/** One of the caller's circles, open or completed, in any role. */
/** A circle as a list of study shows it: its overview with its dates and completion counts. */
export interface StudySummary extends CircleOverview {
  /** A completed circle's end date; null: not completed, or not recorded. */
  completedOn: string | null;
  /** How precisely SRP holds startedOn and completedOn (cn #657, Q36); null: show the date as it is. */
  startedOnPrecision: DatePrecision | null; completedOnPrecision: DatePrecision | null;
  /** A completed circle's participants marked completed on its last book, of those on it (#652): "6 of 8 completed". Null while open. */
  participantsCompleted: number | null;
  participantsOnLastBook: number | null;
}

/** One of the caller's circles in their study: the circle, their part in it, and their own dates on it. */
export interface MyStudyCircle extends StudySummary {
  role: StudyRole;
  /** On its roster now: with an open circle, "Studying now". */
  current: boolean;
  /**
   * The person's own latest period on its roster (cn #693, tutor-tracker #92): when they joined (or were made current
   * again) and, once not current, when they stopped. Null: not recorded. How: APP exact; SRP_READ first seen in, or gone
   * from, a read of SRP that day (approximate, "about").
   */
  joinedOn: string | null; joinedHow: RosterDateHow | null; leftOn: string | null; leftHow: RosterDateHow | null;
}
export type RosterDateHow = 'APP' | 'SRP_READ';

/** A gathering where the caller studied (or tutored) a section. */
export interface StudyOccasion {
  date: string; circleId: string; circleTitle: string; tutorNames: string[]; role: StudyRole;
  /** The gathering (cn #692): null when the caller may not see its circle; its note only where they may read it. */
  gatheringId: string | null; note: string | null;
}


export interface MyStudySection extends SectionRef {
  studied: boolean; occasions: StudyOccasion[];
  /**
   * Tutored (cn #692, owner's Q48): ticked as tutor at a gathering that covered it, or by a record alone
   * (facilitatedFromRecords): SRP's Facilitated mark, or tutoring a completed book. Tutoring a section counts as studying it.
   */
  facilitated: boolean; facilitatedFromRecords: boolean;
  /** Counted by one of the book's records, with no gathering (#652, #709). */
  fromRecords: boolean;
  /** Every record of the book that counts it (cn #715, #111), newest first, undated last: each time studied or tutored by a record. */
  records: StudyRecord[];
}

/**
 * One ended book of the person's, as rosters record it (cluster-notebook's StudyRecord, #652): completed (all its
 * sections count) or only taken part; endedOn null when SRP has no end date. circleId null: a circle they can't see.
 */
export interface StudyRecord {
  circleId: string | null; circleTitle: string | null; role: StudyRole; completed: boolean; endedOn: string | null;
  endedOnPrecision: DatePrecision | null; source: StudyRecordSource; unitNumber: number | null;
  /** The person's own SRP record (Q35 C): SRP's name for it ("Book 1"), and for an activity its locality. Null for a roster's. */
  studyItem: string | null; localityName: string | null;
  /**
   * Where a part of their own SRP Books and Courses record stands (cn #692, owner's Q47): IN_PROGRESS (attending, or
   * facilitating now) and REPEATING (also completed) show in place of a mark. Null for other records, or read before SRP gave it.
   */
  status: 'NONE' | 'COMPLETED' | 'IN_PROGRESS' | 'REPEATING' | null;
  /**
   * The sections this record itself counts, as cluster-notebook gives them (cn #711, #105), in book order: all of a
   * completed item, the first 5 of an unfinished one once its circle ended (#709); none where it counts none.
   */
  sectionIds: string[];
}
/**
 * The check of the caller's own SRP record (Q35 B, cluster-notebook's MyStudySrpCheck). status null: never checked.
 * PENDING or RUNNING: "Looking for additional records…"; once DONE, myStudy has what it found. held NOT_IN_SRP: SRP has
 * no record of them, so none is asked for. retryAfter: when a FAILED one may be asked for again. waitingFor (cn #797):
 * SRP_DAILY_LIMIT while the day's SRP searches hold a PENDING one back; it goes on the next (UTC) day. Null otherwise.
 */
export interface MySrpCheck {
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'NOT_FOUND' | 'FAILED' | null;
  requestedAt: string | null; checkedAt: string | null; retryAfter: string | null; held: 'NOT_IN_SRP' | null; queued: boolean;
  waitingFor: string | null;
  /**
   * Records of the check that couldn't be read (cn #684), left out of the rest: how many, for whoever sees the check;
   * which and why (SRP's key names and codes, never values) for Administrators and CSOs only, else null.
   */
  unreadableRecords: {
    count: number;
    records: { section: 'BOOKS_AND_COURSES' | 'ACTIVITY_HISTORY'; listName: string | null; reason: string; studyItem: string | null }[] | null;
  } | null;
}
/** A roster's, kept here only, or the person's own SRP record: an activity we hold no roster of, or a book of none. */
export type StudyRecordSource = 'roster' | 'keptHere' | 'srpActivity' | 'srpBook';

/** Every book in the book list, in its order; `sections` is empty for one not set up yet; `records`, its ended books, oldest first. */
export interface MyStudyBook { book: BookRef; sections: MyStudySection[]; records: StudyRecord[] }

/** A note only its writer sees, on a section of their own study. */
export interface MySectionNote { sectionId: string; text: string; updatedAt: string }

export interface MyStudy {
  circles: MyStudyCircle[]; books: MyStudyBook[]; notes: MySectionNote[];
  /** Records of their SRP record matching none of the books (Q35 C): by SRP's name, counting nothing. */
  unmatched: StudyRecord[];
}

export interface MyCirclePerson {
  displayName: string; role: StudyRole; inSrp: boolean; isYou: boolean;
  /** As CircleMember.completed (cn #704): a participant's mark on an ended circle's last book; null otherwise. */
  completed: boolean | null;
}

export interface MyCircleGathering {
  date: string;
  sections: SectionRef[];
  youCame: boolean;
  attendees: Omit<MyCirclePerson, 'inSrp' | 'completed'>[];
  /** Those who came whom the caller can't see by name. */
  attendeesOthers: number;
}

/** One of the caller's circles from their side: names only, never contact details or notes. */
export interface MyCircle {
  summary: MyStudyCircle;
  roster: MyCirclePerson[];
  rosterOthers: number;
  /** Newest first. */
  gatherings: MyCircleGathering[];
}

export interface TutorData {
  getMe(): Promise<Me | null>;
  getMyCircles(): Promise<CircleSummary[]>;
  getMyParticipants(): Promise<MyParticipant[]>;
  getCircle(id: string): Promise<Circle>;
  getGathering(id: string): Promise<Gathering>;
  getProgress(individualId: string): Promise<Progress>;
  saveGathering(input: GatheringInput): Promise<void>;
  deleteGathering(id: string, version: number): Promise<void>;
  addNote(input: NoteInput): Promise<void>;
  /** Whether the caller may read the Accompanying lists, decided by cluster-notebook; true even when they are empty. */
  canAccompany(): Promise<boolean>;
  /** Circles in the caller's areas. */
  getAreaCircles(includeCompleted: boolean): Promise<CircleOverview[]>;
  /** The tutors of those circles. */
  getStudyTutors(): Promise<StudyTutor[]>;
  /** One tutor's circles in the caller's areas, open and completed. */
  getTutorCircles(individualId: string): Promise<CircleOverview[]>;
  /** The caller's own study; empty when their account isn't linked to a person. */
  getMyStudy(): Promise<MyStudy>;
  /** One of the caller's circles; NotFoundError for any other. */
  getMyCircle(id: string): Promise<MyCircle>;
  /** Sets the caller's note on a section; blank text deletes it (null). */
  setMySectionNote(sectionId: string, text: string): Promise<MySectionNote | null>;
  /**
   * Asks for the check of the caller's own SRP record (Q35 B), or of another person's (#87): queued only when none waits
   * or ended in the last day.
   */
  checkMyStudyInSrp(individualId?: string): Promise<MySrpCheck>;
  /** Where that check stands; reading it asks for nothing. Null signed out, or never checked. */
  getMySrpCheck(individualId?: string): Promise<MySrpCheck | null>;
  /** Where the caller may start a study circle, and the study circles they asked for that SRP doesn't show yet. */
  getCircleStarts(): Promise<CircleStarts>;
  /** Stops showing a refused or failed start of the caller's own (cluster-notebook's dismissActivityChange). */
  dismissCircleCreate(id: string): Promise<void>;
  /** The books a study circle can study. */
  getStudyItems(): Promise<StudyItem[]>;
  /** Asks for a new study circle; cluster-notebook sends it to SRP. Returns the change's id. */
  startCircle(input: CircleStartInput): Promise<{ id: string }>;
  /** Who is on one of the caller's open circles, as its tutor changes it. NotFound once it is completed. */
  getCircleRosters(id: string): Promise<CircleRosters>;
  /** Asks to add someone to a circle or take them off; cluster-notebook sends it to SRP. Returns the change's id. */
  changeCirclePerson(change: PersonChange): Promise<{ id: string }>;
  /** Takes back a change not yet sent to SRP (a waiting add's "−", #122); refused ALREADY_SENDING once it is being sent. */
  cancelCircleChange(id: string): Promise<void>;
  /** Deletes a circle (cn #762): done at once when SRP doesn't have it (DELETED_HERE), else it waits for SRP. */
  deleteCircle(id: string): Promise<{ id: string; done: boolean }>;
  /** Asks for the circle to be completed or suspended; it waits for SRP. */
  endCircle(ending: CircleEnding): Promise<{ id: string }>;
  /** Asks for an edit of a circle (#130); it waits for SRP. */
  editCircle(edit: CircleEdit): Promise<{ id: string }>;
  /** The person form for someone not made yet in `cluster` (by name). */
  newPersonTemplate(cluster: string): Promise<PersonDetails>;
  /** Makes the person, all or nothing, kept here only: nothing goes to SRP until an administrator sends them. */
  createPerson(person: NewPerson): Promise<PersonDetails>;
  /** People in the cluster of `placeId` to put on a circle, by name; at most `limit`. */
  searchPeople(placeId: string, search: string, limit: number): Promise<FoundPerson[]>;
}
