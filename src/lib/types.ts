import type { TailorAnswers } from './tailor';

export type Region = 'cechy' | 'morava';

export interface Club {
  id: number;
  name: string;
  region: Region;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  web: string | null;
  facebook: string | null;
  instagram: string | null;
}

export type Gender = 'M' | 'F';

/** Věková skupina – děti do 15 let záměrně nejsou zahrnuty. */
export type AgeGroupId =
  | 'U17'
  | 'U20'
  | 'U23'
  | 'SENIOR'
  | 'M35'
  | 'M40'
  | 'M45'
  | 'M50'
  | 'M55'
  | 'M60'
  | 'M65'
  | 'M70'
  | 'M75'
  | 'M80'
  | 'M85';

/** barva kolečka s iniciálami; stejný seznam hlídá i databáze (profiles.avatar_color) */
export type AvatarColor = 'blue' | 'red' | 'orange' | 'green' | 'teal' | 'purple' | 'pink' | 'gray';

export interface Profile {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  /** null = výchozí modrá */
  avatarColor: AvatarColor | null;
  motto: string | null;
  clubId: number | null;
  gender: Gender | null;
  birthYear: number | null;
  ageGroup: AgeGroupId | null;
  /** Např. "81" nebo "+109" */
  weightCategory: string | null;
  /** Osobní rekordy ze závodů v kg */
  prSnatch: number | null;
  prCleanJerk: number | null;
  /** Tělesná hmotnost pro výpočet Sinclaira (kg) */
  bodyweight: number | null;
  /** Hmotnost (a Sinclair) vidí i ostatní – výchozí ne, zapíná se v úpravě profilu */
  showBodyweight: boolean;
  /** Věkovou a hmotnostní kategorii vidí i ostatní – výchozí ano, vypíná se v úpravě profilu */
  showCategory: boolean;
  /** Tréninkové osobáky vidí i ostatní – výchozí ne, zapíná se v úpravě profilu (dřív uložený profil volbu nemá) */
  showTrainingPrs?: boolean;
  /** přátelé vidí, kdy byl naposledy v aplikaci */
  showActivity?: boolean;
  isPublic: boolean;
  /** jen vlastní profil: nezletilý (do 18 let) */
  isMinor?: boolean;
  /** jen vlastní profil: odsouhlasená verze podmínek */
  termsVersion?: string | null;
  /** Trenér: má záložku Svěřenci */
  isCoach?: boolean;
  /** Správce: vidí přehled nahlášení */
  isAdmin?: boolean;
  /** Správce, dvoufázové ověření: vypnuté / zapnuté a zadané / čeká na kód (do té doby isAdmin neplatí) */
  adminMfa?: 'off' | 'on' | 'locked';
  createdAt: string;
}

/** Nejtěžší odtrénovaný trh a nadhoz (kg) */
export interface TrainingPrValues {
  snatch: number | null;
  cleanJerk: number | null;
}

export type ReportKind = 'user' | 'message' | 'video' | 'external';

/** Kategorie nahlášení nezákonného obsahu (veřejný formulář podle čl. 16 DSA) */
export type IllegalCategory = 'illegal' | 'csam' | 'violence' | 'hate' | 'privacy' | 'copyright' | 'fraud' | 'other';
export type ReportStatus = 'open' | 'dismissed' | 'actioned';
export type ModerationAction = 'dismiss' | 'remove' | 'ban';

export interface ContentReport {
  id: string;
  kind: ReportKind;
  status: ReportStatus;
  reason: string | null;
  snapshot: string | null;
  resolution: string | null;
  createdAt: string;
  handledAt: string | null;
  reporterId: string | null;
  reporterName: string;
  targetUserId: string | null;
  targetName: string;
  targetBanned: boolean;
  messageId: string | null;
  videoId: string | null;
  videoUrl: string | null;
  videoHidden: boolean | null;
  /** Počet otevřených nahlášení stejného uživatele */
  sameTargetReports: number;
  /** nahlášení z veřejného formuláře: kdo, kontakt, kde je obsah, kategorie */
  notifierName?: string | null;
  notifierEmail?: string | null;
  location?: string | null;
  category?: IllegalCategory | null;
}

export interface ModerationNotice {
  id: string;
  kind:
    | 'content_removed'
    | 'content_hidden'
    | 'content_restored'
    | 'banned'
    | 'unbanned'
    | 'appeal_upheld'
    | 'appeal_granted'
    | 'report_actioned'
    | 'report_dismissed';
  reason: string | null;
  createdAt: string;
}

export interface ChallengeTheme {
  /** YYYY-MM */
  month: string;
  title: Record<'cs' | 'en' | 'sk', string>;
  description?: Record<'cs' | 'en' | 'sk', string>;
}

export interface ChallengeVideo {
  id: string;
  userId: string;
  month: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  caption: string | null;
  likesCount: number;
  likedByMe: boolean;
  createdAt: string;
  author: Pick<Profile, 'id' | 'firstName' | 'lastName' | 'avatarUrl' | 'avatarColor' | 'clubId'>;
}

export interface MonthlyWinner {
  month: string;
  videoId: string;
  likes: number;
  author: Pick<Profile, 'id' | 'firstName' | 'lastName' | 'avatarUrl' | 'avatarColor' | 'clubId'>;
  videoUrl: string;
  thumbnailUrl: string | null;
}

export type EventCategory = 'mcr' | 'liga' | 'other';

export interface ResultItem {
  id: string;
  title: string;
  link: string;
  /** ISO čas poslední aktualizace */
  updated: string | null;
}

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  /** ISO date (news: publish date; calendar: start date) */
  date: string | null;
  endDate?: string | null;
  place?: string | null;
  kind?: string | null;
  /** MČR / liga / ostatní – podle toho se barevně odlišují karty */
  category?: EventCategory;
  excerpt?: string | null;
  image?: string | null;
  attachments?: { title: string; url: string }[];
}

/* ------------------------------ Tréninky ------------------------------ */

export type LoadSpec =
  | { type: 'percent'; value: number; of: string }
  | { type: 'kg'; value: number }
  | { type: 'rpe'; value: number }
  | { type: 'none' };

export interface SetScheme {
  id: string;
  sets: number;
  reps: number;
  load: LoadSpec;
  /** jiné hodnoty po týdnech plánu: posun procent, část nástupů, opakování; po posledním řádku platí poslední */
  byWeek?: SchemeWeek[];
}

export interface SchemeWeek {
  pct?: number;
  /** o kolik je náročnost jiná než v prvním týdnu */
  rpe?: number;
  sets?: number;
  reps?: number;
}

export interface PlanExercise {
  id: string;
  exerciseId: string;
  /** vlastní název (pro vlastní cviky) */
  customName?: string;
  schemes: SetScheme[];
  restSec?: number;
  note?: string;
}

/** Položka rozcvičky nebo doplňků: cvik z katalogu, nebo vlastní text („5 min veslo“). */
export interface RoutineItem {
  id: string;
  exerciseId?: string | null;
  text?: string;
  sets: number;
  reps: number;
  kg?: number | null;
}

/** Uložená rozcvička nebo sada doplňkových cviků. */
export interface Routine {
  id: string;
  kind: 'warmup' | 'accessory';
  name: string;
  items: RoutineItem[];
  updatedAt: string;
}

export interface PlanDay {
  id: string;
  name: string;
  /** kopie rozcvičky pro tento den (zůstane i u plánu poslaného trenérem) */
  warmup?: Routine | null;
  /** kopie doplňkových cviků – přidají se na konec tréninku */
  accessories?: Routine | null;
  /** 0 = pondělí … 6 = neděle */
  weekdays: number[];
  /** true = název se řídí dnem v týdnu (Pondělí, Čtvrtek …) a mění se podle dne, kdy trénink otevřeš */
  nameAuto?: boolean;
  exercises: PlanExercise[];
}

export interface TrainingPlan {
  id: string;
  name: string;
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string | null;
  status: 'active' | 'archived' | 'draft';
  days: PlanDay[];
  /** jiné tréninky v posledním týdnu plánu (týden závodu); prázdné = celý týden volno */
  lastDays?: PlanDay[];
  note?: string;
  /** Plánovaná délka bloku v týdnech (volitelné) */
  weeks?: number | null;
  /** Automatická progrese procent za týden (např. 2.5) */
  weeklyIncrementPct?: number;
  /** Strop procent v posledním týdnu plánu (odlehčení před závodem) */
  lastWeekMaxPct?: number;
  /** Jaká část nástupů zbude v posledním týdnu plánu (0.6 = 60 %) */
  lastWeekSets?: number;
  /** Plán poslal trenér – svěřenec ho nemůže upravovat */
  fromCoach?: { coachId: string; coachName: string; assignmentId: string };
  createdAt: string;
  updatedAt: string;
  /** odpovědi z tréninku na míru, aby se další blok sestavil bez nového vyplňování; svěřencům se neposílají */
  tailor?: TailorAnswers;
  /** jeden z bloků před závodem, příprava přijde až po něm */
  block?: boolean;
  /** kdy se naposledy rozhodlo o vynechaném tréninku nebo týdnu */
  caredAt?: string;
  /** kdy se naposledy rozhodlo o úpravě vah podle výsledků */
  tunedAt?: string;
  /** kdy se naposledy změnil stav (spuštění, archivace) – `updatedAt` u plánu od trenéra patří trenérovi */
  statusAt?: string;
}

export interface LoggedSet {
  reps: number;
  kg: number;
  done: boolean;
  /** neúspěšný pokus: zapsaný, ale done je false, takže se nepočítá do tonáže ani rekordů */
  failed?: boolean;
}

export interface LoggedExercise {
  id: string;
  exerciseId: string;
  customName?: string;
  sets: LoggedSet[];
  note?: string;
}

export interface WorkoutLog {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  planId: string | null;
  dayId: string | null;
  title: string;
  exercises: LoggedExercise[];
  notes?: string;
  /** Subjektivní náročnost 1–10 */
  rpe?: number | null;
  /** Rychlá reakce na trénink (klíč: easy | ok | hard | bad) */
  feeling?: 'easy' | 'ok' | 'hard' | 'bad' | null;
  bodyweight?: number | null;
  durationMin?: number | null;
  /** název odcvičené rozcvičky */
  warmup?: string | null;
  createdAt: string;
  /** čas poslední úpravy zapsaného tréninku */
  updatedAt?: string;
}

/**
 * Vlastní závod vzpěrače (historie závodů). Trenér data svěřence dostává, `bodyweight` mu ale
 * databáze bez zvláštního souhlasu odstraní (strip_bodyweight) – pole nepřejmenovávat.
 * Přátelé vidí závody přes funkci friend_meets: bez poznámky, hmotnost jen podle showBodyweight.
 */
export interface Meet {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  name: string;
  /** město */
  place: string;
  /** pořádající klub; undefined = zapsaný dřív, než se ukládal */
  organizer?: string;
  /** klub, za který závodil (id ze seznamu ČSV, nebo vlastní název) */
  clubId: number | null;
  clubName: string | null;
  /** nejlepší platný pokus v kg; null = bez platného pokusu */
  snatch: number | null;
  cleanJerk: number | null;
  /** tělesná hmotnost na vážení v kg (pro Sinclair) */
  bodyweight?: number | null;
  /** hmotnostní kategorie, např. "85" nebo "+110"; u ligy null */
  weightCategory: string | null;
  /** umístění v kategorii */
  rank: number | null;
  note?: string;
  updatedAt: string;
}

/** Závod z kalendáře svazu, u kterého si člověk zapnul odpočet. Čte ho i databáze (remind_meets) kvůli upozorněním. */
export interface GoingMeet {
  /** id akce v kalendáři svazu */
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  endDate: string | null;
  place: string | null;
  /** false = označení zrušené */
  going: boolean;
  updatedAt: string;
}

export type PrOrigin = Partial<Record<'snatch' | 'cleanJerk', { own: number; shown: number }>>;

export interface CustomDrill {
  id: string;
  name: string;
  group: 'warm' | 'mobility' | 'stretch' | 'activation';
}

export interface CustomExercise {
  id: string;
  name: string;
  /** odebraný z nabídky; zůstává kvůli názvům ve starých trénincích a plánech */
  hidden?: boolean;
  updatedAt?: string;
}

export interface TrainingData {
  version: 1;
  plans: TrainingPlan[];
  logs: WorkoutLog[];
  /** tréninková maxima v kg dle exerciseId */
  maxes: Record<string, number>;
  customExercises: CustomExercise[];
  /** cviky přidané uživatelem do sekce „Moje maxima“ (i bez zadané hodnoty) */
  maxLifts?: string[];
  /** deník regenerace (zdravotní údaje – jen s výslovným souhlasem) */
  wellness?: WellnessEntry[];
  /** čas výslovného souhlasu se zpracováním údajů o zdraví (GDPR čl. 9) */
  wellnessConsentAt?: string | null;
  /** trenér smí vidět deník regenerace (zvláštní souhlas) */
  wellnessShareCoach?: boolean;
  /** smazané tréninky a plány (id) – aby se při synchronizaci z jiného zařízení nevrátily */
  deleted?: string[];
  /** historie zapsaných maxim (pro graf vývoje) */
  maxHistory?: { exerciseId: string; kg: number; date: string }[];
  /** uložené rozcvičky a doplňky */
  routines?: Routine[];
  /** vlastní cviky do rozcvičky (zůstanou v katalogu ve zvolené skupině) */
  customDrills?: CustomDrill[];
  /** historie vlastních závodů */
  meets?: Meet[];
  /** závody, na které jede (odpočet a upozornění) */
  goingMeets?: GoingMeet[];
  /** osobáky v profilu převzaté ze závodů: co tam bylo předtím (own) a co jsme zapsali (shown) */
  prOrigin?: PrOrigin;
  /** kdy se naposled změnila jedna položka (max:<cvik>, consent, share) nebo smazal den deníku (well:<datum>) – pro spojení dvou zařízení */
  stamps?: Record<string, string>;
  updatedAt: string;
}

/* ------------------------------ Přátelé a zprávy ------------------------------ */

export type FriendStatus = 'none' | 'friends' | 'outgoing' | 'incoming';

export interface FriendsOverview {
  friends: Profile[];
  /** žádosti, které čekají na moje přijetí */
  incoming: Profile[];
  /** žádosti, které jsem poslal já */
  outgoing: Profile[];
}

export interface Message {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  /** id zprávy, na kterou odpovídá */
  replyTo?: string | null;
}

export interface Conversation {
  user: Profile;
  last: Message;
  unread: number;
  /** zpráva od někoho, kdo není přítel, a ještě jsem neodpověděl */
  isRequest: boolean;
}

/** Přehled pro odznáčky a upozornění v aplikaci (nepřečtené zprávy, žádosti o přátelství). */
export interface InboxSummary {
  unread: number;
  requests: number;
  lastMessage: { id: string; fromId: string; fromName: string; body: string } | null;
  lastRequest: { fromId: string; fromName: string; at: string } | null;
}

/* ------------------------------ Trenér ------------------------------ */

export type CoachLinkStatus = 'pending' | 'accepted';

/** Svěřenec v týmu trenéra */
export interface TeamMember {
  profile: Profile;
  status: CoachLinkStatus;
  shareBodyweight: boolean;
  createdAt: string;
  maxes: Record<string, number>;
  /** tréninky za posledních ~60 dní */
  recentLogs: WorkoutLog[];
  /** regenerace za posledních 14 dní (jen se souhlasem svěřence) */
  recentWellness: WellnessEntry[];
  /** dny v týdnu podle aktivního plánu svěřence (0 = pondělí) */
  planWeekdays: number[];
}

/** Trenér z pohledu svěřence */
export interface MyCoach {
  profile: Profile;
  status: CoachLinkStatus;
  shareBodyweight: boolean;
  createdAt: string;
}

export interface CoachGroup {
  id: string;
  name: string;
  memberIds: string[];
}

export interface AssignedPlan {
  id: string;
  coachId: string;
  coachName: string;
  athleteId: string;
  sourcePlanId: string;
  plan: TrainingPlan;
  updatedAt: string;
  seenAt: string | null;
}

export interface WorkoutComment {
  id: string;
  athleteId: string;
  logId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  authorColor: AvatarColor | null;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface TrainingVideo {
  id: string;
  athleteId: string;
  logId: string;
  url: string;
  caption: string | null;
  createdAt: string;
}

export type Country = 'CZ' | 'SK' | 'OTHER';

export interface ModerationAppeal {
  id: string;
  userId: string;
  userName: string;
  noticeKind: string | null;
  noticeReason: string | null;
  body: string;
  status: 'open' | 'upheld' | 'granted';
  decision: string | null;
  createdAt: string;
  userBanned: boolean;
  /** video, kterého se rozhodnutí týkalo (dočasný odkaz jen pro správce) */
  videoUrl?: string | null;
}

/** Přehled provozu pro správce: jen součty, žádná jména. */
export interface AdminOverview {
  accounts: number;
  guests: number;
  newAccounts7: number;
  active7: number;
  active30: number;
  videos30: number;
  openReports: number;
  dbMb: number;
  /** naplánované úlohy, které za poslední den aspoň jednou selhaly */
  failedJobs: string[];
  /** nahlášené chyby aplikace, stejné dohromady */
  errors: { message: string; count: number; last: string; screen: string | null; app: string | null; stack: string | null }[];
}

/** Denní záznam regenerace. Škály 1–5: čím víc, tím lépe (5 = výborně / nic nebolí). */
export interface WellnessEntry {
  /** YYYY-MM-DD */
  date: string;
  sleepHours: number | null;
  sleep: number;
  energy: number;
  soreness: number;
  mood: number;
  /** bolest nebo zranění (nepovinné) */
  pain?: { area: string; level: number } | null;
  note?: string;
  updatedAt: string;
}
