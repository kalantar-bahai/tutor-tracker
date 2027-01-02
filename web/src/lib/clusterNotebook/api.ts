import { ClusterNotebookCodedError, gql, request } from './request';
import { DRAWN_KINDS } from '../waitingRoster';
import type { DatePrecision, DrawnStudyItem, PersonDetails, WaitingChange } from '@kalantar-bahai/activity-ui';
import type {
  AccountState, ActivityRoster, AgeCategory, BookRef, Circle, CircleCreate, CircleOverview, GatheringInput, Member, Me, MyCircle, MySectionNote, MyStudy, MyStudyCircle, Note, StudySummary,
  CircleRosters, CreateArea, CreatePlace, FoundPerson, MySrpCheck, RosterDateHow, StudyRecord, StudyRecordSource, Progress, SectionRef, StudyPlaceRef, StudyRole, TutorData,
} from './types';

/** cluster-notebook answered null: no such thing, or the caller may not see it. */
export class NotFoundError extends Error {}

const BOOK = 'key number title';
const SECTION = 'id unitNumber unitTitle number retired';
const MEMBER = 'attendeeKey individualId displayName role inSrp possibleMatch';
const NOTE = 'id text createdAt authorName circleId sectionId';
// A circle in a list (the Accompanying lists, cluster-notebook #602), and as a list of study shows it (My study, #618).
const CIRCLE_OVERVIEW = `id title completed suspended unitNumber book { ${BOOK} } startedOn place { id name }
    tutors { id name accountState inSrp } participantCount sectionsDone sectionTotal lastGatheringOn`;
const SUMMARY = `${CIRCLE_OVERVIEW} completedOn startedOnPrecision completedOnPrecision participantsCompleted participantsOnLastBook`;

const GET_ME = gql('GetMe', 'query GetMe { me { id firstName familyName nickname } }');

const MY_STUDY_CIRCLES = gql('MyStudyCircles', `query MyStudyCircles {
  myStudyCircles { id title unitNumber place { id } book { ${BOOK} } sections { ${SECTION} } roster { ${MEMBER} } gatherings { id date sectionIds } }
}`);

const MY_PARTICIPANTS = gql('MyParticipants', 'query MyParticipants { myParticipants { individualId displayName inSrp circles { id title } } }');

const STUDY_CIRCLE = gql('StudyCircle', `query StudyCircle($id: String!) {
  studyCircle(id: $id) {
    id title completed suspended unitNumber canRecord canAddNote changeKinds rosterOthers place { id kind clusterName } book { ${BOOK} } sections { ${SECTION} }
    summary { ${SUMMARY} } roster { ${MEMBER} studiedCount completed } gatherings { id date sectionIds attendeeCount note } studiedSectionIds gatheringNotes { gatheringId date note }
  }
}`);

const GATHERING = gql('Gathering', `query Gathering($id: String!) {
  gathering(id: $id) {
    id circleId date note version canEdit canDelete attendeesOthers sectionsStudiedInOtherGatherings
    sections { ${SECTION} } attendees { ${MEMBER} }
  }
}`);

// The Accompanying lists (cluster-notebook #602).
const CAN_ACCOMPANY = gql('CanAccompany', 'query CanAccompany { canAccompany }');

const STUDY_CIRCLES = gql('StudyCircles', `query StudyCircles($includeCompleted: Boolean!, $tutorId: String) {
  studyCircles(includeCompleted: $includeCompleted, tutorId: $tutorId) { ${CIRCLE_OVERVIEW} }
}`);

const STUDY_TUTORS = gql('StudyTutors', `query StudyTutors {
  studyTutors { id name accountState inSrp openCircles completedCircles suspendedCircles lastGatheringOn }
}`);

// Starting a study circle (cluster-notebook #625).
const CIRCLE_STARTS = gql('CircleStarts', `query CircleStarts {
  circleCreatePlaces { id name kind locationId clusterName }
  circleCreateAreas { id name areaPlaces { nuclei { id } locality { id } localities { id } } }
  myCircleCreates { id status code summary activityType startDate item { name } people { role firstName } }
}`);

const DISMISS_ACTIVITY_CHANGE = gql('DismissActivityChange', `mutation DismissActivityChange($changeId: String!) {
  dismissActivityChange(changeId: $changeId) { id }
}`);

const STUDY_ITEMS = gql('StudyItems', `query StudyItems {
  studyItems(activityType: "sc") { name shortName title sequence }
}`);

const CREATE_CIRCLE = gql('CreateCircle', `mutation CreateCircle($startDate: Date!, $studyItem: String!, $nucleusId: String, $placeId: String, $facilitators: [String!], $participants: [String!]) {
  createActivity(activityType: "sc", startDate: $startDate, studyItem: $studyItem, nucleusId: $nucleusId, placeId: $placeId, facilitators: $facilitators, participants: $participants) { id }
}`);

// People to put on a study circle: everyone placed in the place's cluster, for whoever may start a circle there or
// change who is on one (#625, #638). forCircle: the circle screens' search, so their age group comes too, to tell
// same-named people apart (cluster-notebook #639; without it, names and place only).
const SEARCH_PEOPLE = gql('SearchPeople', `query SearchPeople($placeId: String!, $search: String!, $limit: Int!) {
  individuals(placeId: $placeId, search: $search, limit: $limit, forCircle: true) { id firstName familyName nickname ageCategory inSrp place { name homeNucleus } }
}`);

// A tutor's own open circle, as its rosters (cluster-notebook #625): null once completed, or once they are no longer its tutor.
const ROSTER = 'people { individualId firstName familyName coFacilitator completed current archivedAt inSrp possibleMatch canRemove canMarkCurrent canDelete } others outsideRegion total';
const STUDY_ITEM = `name shortName title startDate endDate completed completedCount facilitators { ${ROSTER} } participants { ${ROSTER} }`;
const CIRCLE_ROSTERS = gql('CircleRosters', `query CircleRosters($id: String!) {
  activity(id: $id) {
    id title completed startDate endDate startDatePrecision endDatePrecision changeKinds canAddPeopleNotInSrp canDelete deleteImpact { gatherings gatheringNotes tutorNotes } facilitators { ${ROSTER} } participants { ${ROSTER} }
    currentStudyItem { ${STUDY_ITEM} } completedStudyItems { ${STUDY_ITEM} } pendingChanges {
      id kind status code summary requestedAt startDate endDate people { individualId name role completed continues keptHere current coFacilitator leaves }
      item { name startDate } next { name startDate } items { name startDate completed }
    }
  }
}`);

// Ending a circle (#60): a study circle ends with its book, so a completion names no next item.
const COMPLETE_CIRCLE = gql('CompleteCircle', `mutation CompleteCircle($activityId: String!, $endDate: Date!, $marks: [ActivityMarkInput!], $addedBefore: [ActivityPersonInput!]) {
  completeStudyItem(activityId: $activityId, endDate: $endDate, marks: $marks, addedBefore: $addedBefore) { id }
}`);

const SUSPEND_CIRCLE = gql('SuspendCircle', `mutation SuspendCircle($activityId: String!, $endDate: Date!) {
  suspendActivity(activityId: $activityId, endDate: $endDate) { id }
}`);

const ADD_CIRCLE_PERSON = gql('AddCirclePerson', `mutation AddCirclePerson($activityId: String!, $individualId: String!, $role: ActivityRole!) {
  addActivityPerson(activityId: $activityId, individualId: $individualId, role: $role) { id }
}`);

// Editing a circle (#130, cn #764): on an ended one its people and a tutor's Current mark, and its dates, open or ended.
// A study circle's tutor is never Co-, and its one book is named by none of its items.
const ENDED_ADD = gql('AddToEndedCircle', `mutation AddToEndedCircle($activityId: String!, $individualId: String!, $role: ActivityRole!, $completed: Boolean) {
  addToEndedActivity(activityId: $activityId, individualId: $individualId, role: $role, completed: $completed) { id }
}`);

const ENDED_REMOVE = gql('RemoveFromEndedCircle', `mutation RemoveFromEndedCircle($activityId: String!, $individualId: String!, $role: ActivityRole!) {
  removeFromEndedActivity(activityId: $activityId, individualId: $individualId, role: $role) { id }
}`);

const ENDED_CURRENT = gql('SetEndedCircleCurrent', `mutation SetEndedCircleCurrent($activityId: String!, $individualId: String!, $role: ActivityRole!, $current: Boolean!) {
  setEndedActivityCurrent(activityId: $activityId, individualId: $individualId, role: $role, current: $current) { id }
}`);

// A participant's Completed mark on an ended circle's book (#135, cn's CORRECT, owner's Q68): its checkbox.
const CORRECT = gql('CorrectCircleMark', `mutation CorrectCircleMark($activityId: String!, $studyItem: String!, $individualId: String!, $completed: Boolean!, $itemStartDate: Date) {
  correctCompletedItem(activityId: $activityId, studyItem: $studyItem, individualId: $individualId, completed: $completed, itemStartDate: $itemStartDate) { id }
}`);

const CIRCLE_DATES = gql('SetCircleDates', `mutation SetCircleDates($activityId: String!, $startDate: Date, $endDate: Date) {
  setActivityDates(activityId: $activityId, startDate: $startDate, endDate: $endDate) { id }
}`);

const DELETE_CIRCLE = gql('DeleteCircle', `mutation DeleteCircle($activityId: String!) {
  deleteActivity(activityId: $activityId) { id status code }
}`);

const CANCEL_CHANGE = gql('CancelActivityChange', `mutation CancelActivityChange($changeId: String!) {
  cancelActivityChange(changeId: $changeId) { id }
}`);

const REMOVE_CIRCLE_PERSON = gql('RemoveCirclePerson', `mutation RemoveCirclePerson($activityId: String!, $individualId: String!, $role: ActivityRole!) {
  removeActivityPerson(activityId: $activityId, individualId: $individualId, role: $role) { id }
}`);

const DELETE_CIRCLE_PERSON = gql('DeleteCirclePerson', `mutation DeleteCirclePerson($activityId: String!, $individualId: String!, $role: ActivityRole!) {
  deletePersonFromActivity(activityId: $activityId, individualId: $individualId, role: $role) { id }
}`);

type ApiStudyItem = DrawnStudyItem;
interface ApiCircleRosters {
  id: string; title: string; completed: boolean; startDate: string | null; endDate: string | null;
  startDatePrecision: DatePrecision | null; endDatePrecision: DatePrecision | null; changeKinds: string[]; canAddPeopleNotInSrp: boolean;
  canDelete: boolean; deleteImpact: { gatherings: number; gatheringNotes: number; tutorNotes: number | null } | null;
  facilitators: ActivityRoster; participants: ActivityRoster;
  currentStudyItem: ApiStudyItem | null; completedStudyItems: ApiStudyItem[];
  pendingChanges: {
    id: string; kind: string; status: string; code: string | null; summary: string; requestedAt: string; startDate: string | null; endDate: string | null;
    people: (WaitingChange['people'][number] & { keptHere: boolean })[]; item: WaitingChange['item']; next: WaitingChange['next'];
    items: NonNullable<WaitingChange['items']>;
  }[];
}

/** The edits of a circle (#130) whose controls the page shows from its activity: then it reads that. */
const EDIT_KINDS = ['ENDED_ADD', 'ENDED_REMOVE', 'ENDED_CURRENT', 'ACTIVITY_DATES', 'CORRECT'];

/** Its rosters, whether the caller may add, and its changes still to show. */
export function circleRosters(a: ApiCircleRosters): CircleRosters {
  return {
    id: a.id, title: a.title, tutors: a.facilitators, participants: a.participants, canAdd: a.changeKinds.includes('ADD_PERSON'),
    completed: a.completed, startDate: a.startDate, endDate: a.endDate,
    startDatePrecision: a.startDatePrecision ?? null, endDatePrecision: a.endDatePrecision ?? null,
    canAddNew: a.canAddPeopleNotInSrp,
    changes: a.pendingChanges.flatMap(c => {
      const status = changeStatus(c.status, c.code);
      if (!status) return [];
      // A waiting add, removal, Current mark or dates are drawn on the page (#122, #130); only a refused or failed one is
      // listed, to dismiss.
      if (status === 'waiting' && DRAWN_KINDS.includes(c.kind)) return [];
      if (c.kind !== 'COMPLETE' && c.kind !== 'SUSPEND') return [{ id: c.id, status, summary: c.summary }];
      const keptHere = c.people.flatMap(p => (p.keptHere && p.name ? [p.name] : []));
      return [{ id: c.id, status, summary: c.summary, keptHere }];
    }),
    canDelete: a.canDelete, deleteImpact: a.deleteImpact,
    changeKinds: a.changeKinds, currentStudyItem: a.currentStudyItem, completedStudyItems: a.completedStudyItems,
    waiting: a.pendingChanges.map(({ id, kind, status, requestedAt, startDate, endDate, people, item, next, items }) => ({
      id, kind, status, requestedAt, startDate, endDate, item, next, items,
      people: people.map(({ individualId, name, role, completed, continues, current, coFacilitator, leaves }) =>
        ({ individualId, name, role, completed, continues, current, coFacilitator, leaves })),
    })),
    ending: {
      // Only study circles are read here: the circle page's own.
      id: a.id, activityType: 'sc', completed: a.completed, canAddPeopleNotInSrp: a.canAddPeopleNotInSrp,
      participants: { others: a.participants.others }, currentStudyItem: a.currentStudyItem, completedStudyItems: a.completedStudyItems,
      changeKinds: a.changeKinds, pendingChanges: a.pendingChanges.map(c => ({ kind: c.kind, status: c.status })),
    },
  };
}

interface ApiStudyPlace { id: string; name: string; kind: ApiPlaceKind; locationId: string | null; clusterName: string | null }

// The person form (activity-ui's PersonDetails): what it reads of cluster-notebook's PersonDetails, for Add person (#42).
const PERSON_NAME = 'id firstName familyName middleNames nickname';
const PERSON_VALUES = 'firstName familyName sex birthdate birthdateIsEstimated address phones emails devotionalHost';
const PERSON_DETAILS = `
  individual { ${PERSON_NAME} inSrp ageCategory place { name type cluster } placeSync { code birthdatePerson { id } } household { members { ${PERSON_NAME} } } }
  ${PERSON_VALUES} estimatedAge canEdit canEditContacts canMove canAddNote addsAsTutor
  srp { ${PERSON_VALUES} }
  fieldSync { field definitionId status code requestedAt }
  addressParts { number street streetKey building buildingKey unit }
  location { lat lng accuracy recordedAt }
  items { definitionId name kind value values entries { year program name session ageCategory } options { key label } canEdit display }
  contacts { id relationship name phone email }
  homeNucleus { id name }
  rolesAt { nucleus { id name } roles changeable }
  comment { segments { text definitionId } }`;

const NEW_PERSON_TEMPLATE = gql('NewPersonTemplate', `query NewPersonTemplate($cluster: String!) {
  newPersonTemplate(cluster: $cluster) { ${PERSON_DETAILS} }
}`);

// A tutor gives a place (moveTo) and no note (cluster-notebook #625, #628).
const CREATE_PERSON = gql('CreatePerson', `mutation CreatePerson($cluster: String!, $patch: PersonDetailsPatch!, $moveTo: String) {
  createPerson(cluster: $cluster, patch: $patch, moveTo: $moveTo) { ${PERSON_DETAILS} }
}`);

const AGE_CATEGORIES: AgeCategory[] = ['CHILD', 'JUNIOR_YOUTH', 'YOUTH', 'ADULT'];

interface ApiFoundPerson {
  id: string; firstName: string | null; familyName: string | null; nickname: string | null; ageCategory: string | null; inSrp: boolean;
  place: { name: string; homeNucleus: string | null } | null;
}

/** A found person by first and family name, else their nickname. */
export function foundPerson(p: ApiFoundPerson): FoundPerson {
  const name = [p.firstName, p.familyName].filter(Boolean).join(' ') || p.nickname || '';
  const ageCategory = AGE_CATEGORIES.find(a => a === p.ageCategory) ?? null;
  return { id: p.id, name, place: p.place?.name ?? '', homeNucleus: p.place?.homeNucleus ?? null, inSrp: p.inSrp, ageCategory };
}

type ApiPlaceKind = 'NUCLEUS' | 'LOCALITY' | 'OTHER' | 'AREA';
const placeKind = (kind: ApiPlaceKind): StudyPlaceRef['kind'] => (kind === 'NUCLEUS' ? 'nucleus' : kind === 'LOCALITY' ? 'locality' : 'other');

interface ApiCreateArea {
  id: string; name: string;
  areaPlaces: { nuclei: { id: string }[]; locality: { id: string } | null; localities: { id: string }[] | null } | null;
}

/**
 * Each Area with the places it leads to, as circleCreatePlaces gives them (cluster-notebook says each is one): its
 * nuclei, then its locality or its cluster's localities. Any it doesn't list is left out, and so is an Area left with none.
 */
export function createAreas(areas: ApiCreateArea[], places: CreatePlace[]): CreateArea[] {
  const byId = new Map(places.map(p => [p.id, p]));
  return areas.flatMap(a => {
    const offered = a.areaPlaces ? [...a.areaPlaces.nuclei, ...(a.areaPlaces.locality ? [a.areaPlaces.locality] : []), ...(a.areaPlaces.localities ?? [])] : [];
    const led = offered.flatMap(o => byId.get(o.id) ?? []);
    return led.length > 0 ? [{ id: a.id, name: a.name, places: led }] : [];
  });
}

interface ApiCircleCreate {
  id: string; status: string; code: string | null; summary: string; activityType: string | null; startDate: string | null; item: { name: string } | null;
  people: { role: string | null; firstName: string | null }[];
}
const CREATE_STATUS: Record<string, CircleCreate['status']> = { PENDING: 'waiting', SENDING: 'waiting', REFUSED: 'refused', FAILED: 'failed' };

/** A study circle's start as the cards show it; null for other activities, and for done or cancelled ones. */
/** A change's state for a tutor; null once done or cancelled. FAILED with OUTCOME_UNKNOWN: SRP didn't answer, so it may or may not have done it. */
export const changeStatus = (status: string, code: string | null): CircleCreate['status'] | null =>
  status === 'FAILED' && code === 'OUTCOME_UNKNOWN' ? 'unknown' : CREATE_STATUS[status] ?? null;

export function circleCreate(c: ApiCircleCreate): CircleCreate | null {
  const status = changeStatus(c.status, c.code);
  if (c.activityType !== 'sc' || !status) return null;
  return {
    id: c.id, status, summary: c.summary, book: c.item?.name ?? null, startDate: c.startDate,
    participantCount: c.people.filter(p => p.role === 'PARTICIPANT').length,
    tutorFirstNames: c.people.flatMap(p => (p.role === 'FACILITATOR' && p.firstName ? [p.firstName] : [])),
  };
}

type ApiAccountState = 'HAS_ACCOUNT' | 'INVITED' | 'NO_ACCOUNT';
interface ApiCircleOverview {
  id: string; title: string; completed: boolean; suspended: boolean; unitNumber: number | null; book: BookRef | null; place: { id: string; name: string }; startedOn: string | null;
  tutors: { id: string | null; name: string; accountState: ApiAccountState; inSrp: boolean }[];
  participantCount: number; sectionsDone: number; sectionTotal: number; lastGatheringOn: string | null;
}

/** An unknown state shows no icon, rather than claiming an account. */
export const accountState = (state: string): AccountState =>
  state === 'HAS_ACCOUNT' ? 'hasAccount' : state === 'INVITED' ? 'invited' : 'none';

const overview = (c: ApiCircleOverview): CircleOverview => ({
  id: c.id, title: c.title, completed: c.completed, suspended: c.suspended, book: c.book, unitNumber: c.unitNumber, place: c.place.name, placeId: c.place.id, startedOn: c.startedOn,
  tutors: c.tutors.map(t => ({ individualId: t.id, displayName: t.name, account: accountState(t.accountState), inSrp: t.inSrp })),
  participantCount: c.participantCount, sectionsDone: c.sectionsDone, sectionTotal: c.sectionTotal, lastGatheringOn: c.lastGatheringOn,
});

// A person's study (#72, cn #692): each book's sections, studied and tutored, with the gatherings behind each, and its records.
const STUDY_RECORD = 'circle { id title } role completed endedOn endedOnPrecision source unitNumber studyItem localityName status sectionIds';
const STUDY_BOOK = `book { ${BOOK} } sections { studied fromRecords facilitated facilitatedFromRecords section { ${SECTION} } occasions { date role circleId circleTitle tutors gatheringId note }
      records { ${STUDY_RECORD} } }
      records { ${STUDY_RECORD} }`;

const MY_STUDY = gql('MyStudy', `query MyStudy {
  myStudy {
    circles { circle { ${SUMMARY} } role current joinedOn joinedHow leftOn leftHow }
    books { ${STUDY_BOOK} }
    unmatchedRecords { ${STUDY_RECORD} }
  }
  mySectionNotes { sectionId text updatedAt }
}`);

// Another person's study (#87): the same as My study, under participantProgress's gate, with notes about them (never
// their own StudyNotes). myStudyCircles gives the titles of the caller's circles, for notes written before the person
// studied in one.
const PARTICIPANT_PROGRESS = gql('ParticipantProgress', `query ParticipantProgress($id: String!) {
  participantProgress(individualId: $id) {
    individualId displayName inSrp canAddNote contact { address phones emails }
    circles { circle { ${SUMMARY} } role current joinedOn joinedHow leftOn leftHow }
    books { ${STUDY_BOOK} }
    unmatchedRecords { ${STUDY_RECORD} }
    notes { ${NOTE} }
  }
  myStudyCircles { id title }
}`);


const MY_CIRCLE = gql('MyCircle', `query MyCircle($id: String!) {
  myCircle(id: $id) {
    summary { ${SUMMARY} } role current joinedOn joinedHow leftOn leftHow
    roster { displayName role isYou inSrp completed } rosterOthers
    gatherings { id date sections { ${SECTION} } attendees { displayName role isYou } attendeesOthers }
  }
}`);

const SET_MY_SECTION_NOTE = gql('SetMySectionNote', `mutation SetMySectionNote($sectionId: String!, $text: String!) {
  setMySectionNote(sectionId: $sectionId, text: $text) { sectionId text updatedAt }
}`);

const SRP_CHECK = 'status requestedAt checkedAt retryAfter held queued waitingFor unreadableRecords { count records { section listName reason studyItem } }';
const CHECK_MY_STUDY_IN_SRP = gql('CheckMyStudyInSrp', `mutation CheckMyStudyInSrp($id: ID) {
  checkMyStudyInSrp(individualId: $id) { ${SRP_CHECK} }
}`);
const PERSON_SRP_CHECK = gql('PersonSrpCheck', `query PersonSrpCheck($id: String!) {
  participantProgress(individualId: $id) { srpCheck { ${SRP_CHECK} } }
}`);
const MY_SRP_CHECK = gql('MySrpCheck', `query MySrpCheck {
  myStudy { srpCheck { ${SRP_CHECK} } }
}`);

type ApiSummary = ApiCircleOverview & {
  completedOn: string | null; startedOnPrecision: DatePrecision | null; completedOnPrecision: DatePrecision | null;
  participantsCompleted: number | null; participantsOnLastBook: number | null;
};
const studyRole = (role: string): StudyRole => (role === 'facilitator' ? 'tutor' : 'participant');
/** The person's own latest period on a circle's roster (cn #693); left out (a circle's own page): none known. */
type ApiPeriod = { joinedOn?: string | null; joinedHow?: RosterDateHow | null; leftOn?: string | null; leftHow?: RosterDateHow | null };

const studySummary = (c: ApiSummary): StudySummary =>
  ({ ...overview(c), completedOn: c.completedOn,
    startedOnPrecision: c.startedOnPrecision ?? null, completedOnPrecision: c.completedOnPrecision ?? null, participantsCompleted: c.participantsCompleted, participantsOnLastBook: c.participantsOnLastBook });
const myStudyCircle = (c: ApiSummary, role: string, current: boolean, p: ApiPeriod = {}): MyStudyCircle =>
  ({ ...studySummary(c), role: studyRole(role), current,
    joinedOn: p.joinedOn ?? null, joinedHow: p.joinedHow ?? null, leftOn: p.leftOn ?? null, leftHow: p.leftHow ?? null });

interface ApiStudyRecord {
  circle: { id: string; title: string } | null; role: string; completed: boolean; endedOn: string | null; endedOnPrecision: DatePrecision | null;
  source: string; unitNumber: number | null; studyItem: string | null; localityName: string | null; status?: StudyRecord['status']; sectionIds: string[];
}

const studyRecord = (r: ApiStudyRecord): StudyRecord => ({
  circleId: r.circle?.id ?? null, circleTitle: r.circle?.title ?? null, role: studyRole(r.role), completed: r.completed, endedOn: r.endedOn,
  endedOnPrecision: r.endedOnPrecision ?? null, source: SOURCES[r.source] ?? 'roster', unitNumber: r.unitNumber,
  studyItem: r.studyItem ?? null, localityName: r.localityName ?? null, status: r.status ?? null, sectionIds: r.sectionIds,
});
const SOURCES: Record<string, StudyRecordSource> = { ROSTER: 'roster', KEPT_HERE: 'keptHere', SRP_ACTIVITY: 'srpActivity', SRP_BOOK: 'srpBook' };

/**
 * The completed book of the records that counts a section (its unit's, or the whole book's), to name it by: the latest
 * ended of those with a circle, else the latest of any (their own SRP record has none, Q35 C). Undated ones count as
 * earliest; among equals, the later listed.
 */
type ApiStudy = {
  circles: ({ circle: ApiSummary; role: string; current: boolean } & ApiPeriod)[]; unmatchedRecords: ApiStudyRecord[];
  books: { book: BookRef; records: ApiStudyRecord[]; sections: { studied: boolean; fromRecords: boolean; facilitated: boolean;
    facilitatedFromRecords: boolean; section: SectionRef; records: ApiStudyRecord[];
    occasions: { date: string; role: string; circleId: string; circleTitle: string; tutors: string[]; gatheringId: string | null; note: string | null }[] }[] }[];
};

/** A person's study, the caller's own (myStudy) or another's (participantProgress, #87), without its notes. */
const study = (s: ApiStudy): Omit<MyStudy, 'notes'> => ({
  circles: s.circles.map(c => myStudyCircle(c.circle, c.role, c.current, c)),
  unmatched: s.unmatchedRecords.map(studyRecord),
  books: s.books.map(b => ({ book: b.book, records: b.records.map(studyRecord), sections: b.sections.map(({ section, studied, fromRecords, facilitated, facilitatedFromRecords, occasions, records }) => ({
    ...section, studied, facilitated, facilitatedFromRecords,
    occasions: occasions.map(({ tutors, role, ...o }) => ({ ...o, tutorNames: tutors, role: studyRole(role) })),
    // Each record that counts it, from cluster-notebook (#715, #111), in its order: newest first, undated last.
    fromRecords, records: records.map(studyRecord),
  })) })),
});

const studyCircles = async (includeCompleted: boolean, tutorId: string | null) =>
  (await request<{ studyCircles: ApiCircleOverview[] }>(STUDY_CIRCLES, { includeCompleted, tutorId })).studyCircles.map(overview);

interface ApiMember { attendeeKey: string; individualId: string | null; displayName: string; role: string; inSrp: boolean; possibleMatch: boolean }
interface ApiCircle {
  id: string; title: string; unitNumber: number | null; place: { id: string }; book: BookRef | null; sections: SectionRef[];
  roster: ApiMember[]; gatherings: { id: string; date: string; sectionIds: string[] }[];
}
type ApiStudyCircle = Omit<ApiCircle, 'roster' | 'gatherings'> & {
  canRecord: boolean; canAddNote: boolean; changeKinds: string[]; rosterOthers: number; place: { id: string; kind: ApiPlaceKind; clusterName: string | null };
  roster: (ApiMember & { studiedCount: number | null; completed: boolean | null })[]; summary: ApiSummary;
  gatherings: { id: string; date: string; sectionIds: string[]; attendeeCount: number; note: string | null }[];
  completed: boolean; suspended: boolean; studiedSectionIds: string[]; gatheringNotes: { gatheringId: string | null; date: string; note: string }[];
};
interface ApiNote { id: string; text: string; createdAt: string; authorName: string | null; circleId: string | null; sectionId: string | null }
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

const SAVE_GATHERING = gql('SaveStudyGathering', `mutation SaveStudyGathering(
  $circleId: String!, $date: Date!, $attendeeKeys: [String!]!, $sectionIds: [String!], $note: String,
  $gatheringId: String, $version: Int, $clientKey: String
) {
  saveStudyGathering(circleId: $circleId, date: $date, attendeeKeys: $attendeeKeys, sectionIds: $sectionIds, note: $note,
    gatheringId: $gatheringId, version: $version, clientKey: $clientKey) { id version }
}`);

const DELETE_GATHERING = gql('DeleteStudyGathering', `mutation DeleteStudyGathering($gatheringId: String!, $version: Int) {
  deleteStudyGathering(gatheringId: $gatheringId, version: $version)
}`);

const ADD_NOTE = gql('AddParticipantNote', `mutation AddParticipantNote(
  $individualId: String!, $text: String!, $circleId: String, $sectionId: String, $clientKey: String
) {
  addParticipantNote(individualId: $individualId, text: $text, circleId: $circleId, sectionId: $sectionId, clientKey: $clientKey) { id }
}`);

async function saveGathering(input: GatheringInput) {
  const { circleId, date, attendeeKeys, sectionIds, note, clientKey } = input;
  await request(SAVE_GATHERING, { circleId, date, attendeeKeys, sectionIds, note, gatheringId: input.id, version: input.version, clientKey });
}

/**
 * ALREADY_SAVED: an earlier try of this save did land (its answer was lost) and the form has changed since.
 * When nothing else has changed the gathering since that try, the changes are saved as an edit of it;
 * otherwise someone else has edited it too, which is STALE.
 */
export function editInsteadOf(input: GatheringInput, error: unknown): GatheringInput | null {
  if (!(error instanceof ClusterNotebookCodedError) || error.code !== 'ALREADY_SAVED') return null;
  const { gatheringId, version } = error.extensions;
  if (typeof gatheringId !== 'string' || typeof version !== 'number') return null;
  if (input.id !== null && input.id !== gatheringId) return null;
  if (version !== (input.version ?? 0) + 1) {
    throw new ClusterNotebookCodedError('changed by someone else since our save landed', 'STALE', error.upstreamMessage, { version });
  }
  // A key of its own, the same for every retry of this edit.
  return { ...input, id: gatheringId, version, clientKey: `${input.clientKey}:v${version}` };
}


export const api: TutorData = {
  getMyStudy: async () => {
    const data = await request<{ mySectionNotes: MySectionNote[]; myStudy: ApiStudy }>(MY_STUDY);
    return { ...study(data.myStudy), notes: data.mySectionNotes } satisfies MyStudy;
  },

  getMyCircle: async id => {
    type Person = { displayName: string; role: string; isYou: boolean };
    const c = found((await request<{ myCircle: {
      summary: ApiSummary; role: string; current: boolean; rosterOthers: number; roster: (Person & { inSrp: boolean; completed: boolean | null })[];
      gatherings: { id: string; date: string; sections: SectionRef[]; attendees: Person[]; attendeesOthers: number }[];
    } & ApiPeriod | null }>(MY_CIRCLE, { id })).myCircle);
    return {
      // With the caller's own dates on it (cn #704), as their row in My study has them.
      summary: myStudyCircle(c.summary, c.role, c.current, c), rosterOthers: c.rosterOthers,
      roster: c.roster.map(p => ({ ...p, role: studyRole(p.role), completed: p.completed ?? null })),
      gatherings: c.gatherings.map(g => ({
        date: g.date, sections: g.sections, attendeesOthers: g.attendeesOthers, youCame: g.attendees.some(p => p.isYou),
        attendees: g.attendees.map(p => ({ ...p, role: studyRole(p.role) })),
      })),
    } satisfies MyCircle;
  },

  setMySectionNote: async (sectionId, text) =>
    (await request<{ setMySectionNote: MySectionNote | null }>(SET_MY_SECTION_NOTE, { sectionId, text })).setMySectionNote,

  checkMyStudyInSrp: async id => (await request<{ checkMyStudyInSrp: MySrpCheck }>(CHECK_MY_STUDY_IN_SRP, { id: id ?? null })).checkMyStudyInSrp,
  getMySrpCheck: async id => (id === undefined
    ? (await request<{ myStudy: { srpCheck: MySrpCheck | null } }>(MY_SRP_CHECK)).myStudy.srpCheck
    : found((await request<{ participantProgress: { srpCheck: MySrpCheck | null } | null }>(PERSON_SRP_CHECK, { id })).participantProgress).srpCheck),

  getCircleStarts: async () => {
    const data = await request<{ circleCreatePlaces: ApiStudyPlace[]; circleCreateAreas: ApiCreateArea[]; myCircleCreates: ApiCircleCreate[] }>(CIRCLE_STARTS);
    const places = data.circleCreatePlaces.map(p => ({ id: p.id, name: p.name, kind: placeKind(p.kind), locationId: p.locationId, clusterName: p.clusterName }));
    return {
      places,
      areas: createAreas(data.circleCreateAreas, places),
      creates: data.myCircleCreates.flatMap(c => circleCreate(c) ?? []),
    };
  },

  dismissCircleCreate: async id => {
    await request(DISMISS_ACTIVITY_CHANGE, { changeId: id });
  },

  getCircleRosters: async id => {
    const { activity } = await request<{ activity: ApiCircleRosters | null }>(CIRCLE_ROSTERS, { id });
    if (!activity) throw new NotFoundError('no such circle the caller tutors');
    return circleRosters(activity);
  },

  changeCirclePerson: async ({ action, circleId, individualId, role }) => {
    const variables = { activityId: circleId, individualId, role };
    if (action === 'add') return { id: (await request<{ addActivityPerson: { id: string } }>(ADD_CIRCLE_PERSON, variables)).addActivityPerson.id };
    if (action === 'deletePerson') {
      return { id: (await request<{ deletePersonFromActivity: { id: string } }>(DELETE_CIRCLE_PERSON, variables)).deletePersonFromActivity.id };
    }
    return { id: (await request<{ removeActivityPerson: { id: string } }>(REMOVE_CIRCLE_PERSON, variables)).removeActivityPerson.id };
  },

  cancelCircleChange: async id => {
    await request(CANCEL_CHANGE, { changeId: id });
  },

  deleteCircle: async id => {
    const { deleteActivity: c } = await request<{ deleteActivity: { id: string; status: string; code: string | null } }>(DELETE_CIRCLE, { activityId: id });
    return { id: c.id, done: c.status === 'DONE' };
  },

  endCircle: async ending => {
    if (ending.action === 'suspend') {
      return { id: (await request<{ suspendActivity: { id: string } }>(SUSPEND_CIRCLE, { activityId: ending.circleId, endDate: ending.endDate })).suspendActivity.id };
    }
    const { circleId: activityId, endDate, marks, addedBefore } = ending;
    return { id: (await request<{ completeStudyItem: { id: string } }>(COMPLETE_CIRCLE, { activityId, endDate, marks, addedBefore })).completeStudyItem.id };
  },

  editCircle: async edit => {
    const { circleId: activityId } = edit;
    switch (edit.action) {
      case 'endedAdd': {
        const { individualId, role, completed } = edit;
        return { id: (await request<{ addToEndedActivity: { id: string } }>(ENDED_ADD, { activityId, individualId, role, completed })).addToEndedActivity.id };
      }
      case 'endedRemove': {
        const { individualId, role } = edit;
        return { id: (await request<{ removeFromEndedActivity: { id: string } }>(ENDED_REMOVE, { activityId, individualId, role })).removeFromEndedActivity.id };
      }
      case 'endedCurrent': {
        const { individualId, role, current } = edit;
        return { id: (await request<{ setEndedActivityCurrent: { id: string } }>(ENDED_CURRENT, { activityId, individualId, role, current })).setEndedActivityCurrent.id };
      }
      case 'correct': {
        const { studyItem, itemStartDate, individualId, completed } = edit;
        return { id: (await request<{ correctCompletedItem: { id: string } }>(CORRECT, { activityId, studyItem, itemStartDate, individualId, completed })).correctCompletedItem.id };
      }
      case 'dates': {
        const { startDate, endDate } = edit;
        return { id: (await request<{ setActivityDates: { id: string } }>(CIRCLE_DATES, { activityId, startDate, endDate })).setActivityDates.id };
      }
    }
  },

  newPersonTemplate: async cluster => (await request<{ newPersonTemplate: PersonDetails }>(NEW_PERSON_TEMPLATE, { cluster })).newPersonTemplate,

  createPerson: async ({ cluster, patch, moveTo }) =>
    (await request<{ createPerson: PersonDetails }>(CREATE_PERSON, { cluster, patch, moveTo })).createPerson,

  getStudyItems: async () => (await request<{ studyItems: { name: string | null; shortName: string; title: string | null; sequence: number | null }[] }>(STUDY_ITEMS))
    .studyItems.flatMap(i => (i.name ? [{ name: i.name, shortName: i.shortName, title: i.title, sequence: i.sequence }] : [])),

  startCircle: async ({ place, startDate, studyItem, facilitators, participants }) => {
    // A nucleus by nucleusId, anything else by placeId: cluster-notebook says which ones it takes.
    const where = place.kind === 'nucleus' ? { nucleusId: place.id } : { placeId: place.id };
    const data = await request<{ createActivity: { id: string } }>(CREATE_CIRCLE, { startDate, studyItem, ...where, facilitators, participants });
    return { id: data.createActivity.id };
  },

  searchPeople: async (placeId, search, limit) =>
    (await request<{ individuals: ApiFoundPerson[] }>(SEARCH_PEOPLE, { placeId, search, limit })).individuals.map(foundPerson),

  canAccompany: async () => (await request<{ canAccompany: boolean }>(CAN_ACCOMPANY)).canAccompany,
  getAreaCircles: includeCompleted => studyCircles(includeCompleted, null),
  getTutorCircles: individualId => studyCircles(true, individualId),
  getStudyTutors: async () => (await request<{ studyTutors: {
    id: string; name: string; accountState: ApiAccountState; inSrp: boolean; openCircles: number; completedCircles: number; suspendedCircles: number; lastGatheringOn: string | null;
  }[] }>(STUDY_TUTORS)).studyTutors.map(t => ({
    individualId: t.id, displayName: t.name, account: accountState(t.accountState), inSrp: t.inSrp,
    openCircles: t.openCircles, completedCircles: t.completedCircles, suspendedCircles: t.suspendedCircles, lastGatheringOn: t.lastGatheringOn,
  })),

  /** Null when the Clerk user isn't linked to a person in cluster-notebook. */
  getMe: async () => (await request<{ me: Me | null }>(GET_ME)).me,

  getMyCircles: async () => (await request<{ myStudyCircles: ApiCircle[] }>(MY_STUDY_CIRCLES)).myStudyCircles.map(c => {
    const { gatherings, ...parts } = circleParts(c);
    const participants = c.roster.map(member).filter(m => m.role === 'participant');
    return {
      // A possible match counts once, with the person SRP lists, as cluster-notebook counts (#616).
      ...parts, placeId: c.place.id, participantCount: participants.filter(m => !m.possibleMatch).length, unheld: participants.filter(m => m.individualId === null),
      lastGathering: gatherings[0] ? { date: gatherings[0].date, sections: gatherings[0].sections } : null,
    };
  }),

  getMyParticipants: async () => (await request<{ myParticipants: { individualId: string; displayName: string; inSrp: boolean; circles: Titled[] }[] }>(MY_PARTICIPANTS)).myParticipants,

  getCircle: async id => {
    const c = found((await request<{ studyCircle: ApiStudyCircle | null }>(STUDY_CIRCLE, { id })).studyCircle);
    return {
      ...circleParts(c), sections: c.sections, rosterOthers: c.rosterOthers,
      roster: c.roster.map(m => ({ ...member(m), studiedCount: m.studiedCount, completed: m.completed ?? null })),
      summary: studySummary(c.summary),
      gatherings: c.gatherings.map(g => ({
        id: g.id, date: g.date, sections: sectionsOf(c, g.sectionIds), attendeeCount: g.attendeeCount, note: g.note ?? '',
      })),
      canRecord: c.canRecord, canAddNote: c.canAddNote, canChangePeople: c.changeKinds.some(k => k === 'ADD_PERSON' || k === 'REMOVE_PERSON'), deleteOffered: c.changeKinds.includes('DELETE'),
      editOffered: c.changeKinds.some(k => EDIT_KINDS.includes(k)),
      place: { id: c.place.id, kind: placeKind(c.place.kind), clusterName: c.place.clusterName },
      // From cluster-notebook (#701), not the gatherings: a past tutor gets what was studied and the notes without them.
      completed: c.completed, suspended: c.suspended, studiedSectionIds: c.studiedSectionIds,
      gatheringNotes: c.gatheringNotes.map(n => ({ gatheringId: n.gatheringId ?? null, date: n.date, note: n.note })),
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
    const data = await request<{ myStudyCircles: Titled[]; participantProgress: ApiStudy & {
      individualId: string; displayName: string; inSrp: boolean; canAddNote: boolean; contact: Progress['contact']; notes: ApiNote[];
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
    const about = notes(p.notes, titles, sections);
    return {
      individualId: p.individualId, displayName: p.displayName, inSrp: p.inSrp, contact: p.contact, canAddNote: p.canAddNote, notes: about,
      // The ✎ on a section: a note about them there.
      study: { ...study(p), notes: about.flatMap(n => (n.section ? [{ sectionId: n.section.id, text: n.text, updatedAt: n.createdAt }] : [])) },
    };
  },


  saveGathering: async input => {
    try {
      await saveGathering(input);
    } catch (error) {
      const edit = editInsteadOf(input, error);
      if (!edit) throw error;
      await saveGathering(edit);
    }
  },

  deleteGathering: async (id, version) => {
    await request(DELETE_GATHERING, { gatheringId: id, version });
  },

  addNote: async ({ individualId, text, circleId, sectionId, clientKey }) => {
    await request(ADD_NOTE, { individualId, text, circleId, sectionId, clientKey });
  },
};
