import type { ErrorReport } from '../errorReport';
import type {
  AdminOverview,
  Country,
  ModerationAppeal,
  AssignedPlan,
  CoachGroup,
  MyCoach,
  TeamMember,
  TrainingPlan,
  TrainingVideo,
  WorkoutComment,
  ChallengeTheme,
  ChallengeVideo,
  ContentReport,
  Conversation,
  FeedItem,
  FriendsOverview,
  InboxSummary,
  FriendStatus,
  Meet,
  Message,
  ModerationAction,
  ModerationNotice,
  MonthlyWinner,
  Profile,
  TrainingData,
  TrainingPrValues,
  IllegalCategory,
} from '../types';

export interface Session {
  userId: string;
  email: string | null;
  /** dřívější host bez registrace (anonymní přihlášení), nový už nevznikne */
  isAnonymous?: boolean;
  /** host potvrdil e-mail, ale ještě si nenastavil heslo */
  needsPassword?: boolean;
  /** přišel z odkazu „obnovit heslo“ a nové si ještě nenastavil */
  recovery?: boolean;
}

export interface UpgradeInput {
  email: string;
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  birthDate: string;
  country: Country;
  termsVersion: string;
}

/** co chce člověk dostávat do upozornění */
export interface PushPrefs {
  coach: boolean;
  messages: boolean;
  /** ukázat v upozornění i text zprávy */
  messageText: boolean;
}

export type VideoSort = 'top' | 'new' | 'random';

export interface UploadVideoInput {
  uri: string;
  mimeType: string;
  caption: string;
  thumbnailUri?: string | null;
  /** web: vybraný nebo zmenšený soubor – čte se přímo, bez fetch(blob:) (v Safari na iPhonu selhává) */
  file?: Blob | null;
  onProgress?: (p: number) => void;
  /** zrušení nahrávání; hotová část se ze serveru smaže a video se nezveřejní */
  signal?: AbortSignal;
}

export interface UserStats {
  videos: number;
  likes: number;
  wins: number;
}

export interface SignUpInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  birthDate: string;
  /** ISO čas souhlasu s podmínkami a zásadami */
  termsAcceptedAt: string;
  country: Country;
  termsVersion: string;
  /** token CAPTCHA (Cloudflare Turnstile), pokud je zapnutá */
  captchaToken?: string | null;
}

export interface Backend {
  mode: 'supabase' | 'demo';

  // auth
  getSession(): Promise<Session | null>;
  onAuthChange(cb: (s: Session | null) => void): () => void;
  signIn(email: string, password: string, captchaToken?: string | null): Promise<void>;
  signUp(input: SignUpInput): Promise<{ needsConfirmation: boolean }>;
  signInDemo?(): Promise<void>;
  /**
   * Dosavadní host (dřív šlo začít bez registrace) si založí účet: uloží údaje a pošle potvrzovací e-mail,
   * tréninky zůstanou pod stejným id.
   */
  upgradeGuest(input: UpgradeInput): Promise<{ needsConfirmation: boolean }>;
  /** už host potvrdil e-mail? Když ano, přihlášení se rovnou změní na účet. */
  guestConfirmed(): Promise<boolean>;
  /** nastaví heslo (po potvrzení e-mailu u převedeného hosta) */
  setPassword(password: string): Promise<void>;
  resetPassword(email: string, captchaToken?: string | null): Promise<void>;
  /** nové heslo přihlášeného; nejdřív se ověří to současné */
  changePassword(current: string, next: string, captchaToken?: string | null): Promise<void>;
  /** pošle potvrzovací odkaz, e-mail se změní až po jeho otevření */
  changeEmail(password: string, email: string, captchaToken?: string | null): Promise<void>;
  /** potvrzovací e-mail po registraci nedorazil nebo vypršel */
  resendConfirmation(email: string, captchaToken?: string | null): Promise<void>;
  signOut(): Promise<void>;
  /** heslo je potřeba u účtu, který ho má (dosavadní host ne); bez něj server účet nesmaže */
  deleteAccount(password?: string, captchaToken?: string | null): Promise<void>;

  // profily
  getProfile(id: string): Promise<Profile | null>;
  updateProfile(id: string, patch: Partial<Profile>): Promise<Profile>;
  uploadAvatar(userId: string, uri: string, mimeType: string, blob?: Blob): Promise<string>;
  searchProfiles(q: string, clubId?: number | null): Promise<Profile[]>;
  clubMemberCounts(): Promise<Record<number, number>>;
  userStats(userId: string): Promise<UserStats>;

  // výzva
  getTheme(month: string): Promise<ChallengeTheme>;
  /** Reels načtou pořadí celé výzvy, dočasné adresy se doplní až v okolí viditelného videa. */
  listVideos(month: string, sort: VideoSort, media?: 'deferred'): Promise<ChallengeVideo[]>;
  listUserVideos(userId: string, media?: 'deferred'): Promise<ChallengeVideo[]>;
  resolveVideoRefs?(refs: string[], fresh?: boolean): Promise<Record<string, string>>;
  uploadVideo(userId: string, input: UploadVideoInput): Promise<ChallengeVideo>;
  deleteVideo(video: ChallengeVideo): Promise<void>;
  /** opraví popisek vlastního videa */
  setVideoCaption(videoId: string, caption: string): Promise<void>;
  setLike(videoId: string, liked: boolean): Promise<void>;
  reportVideo(videoId: string, reason: string): Promise<void>;
  /** správce: skrýt video bez nahlášení, autor dostane odůvodnění */
  adminRemoveVideo(videoId: string, reason: string): Promise<void>;
  listWinners(): Promise<MonthlyWinner[]>;

  // tréninky
  /** tréninky ze serveru se značkou verze (`rev`); null = server zatím nic nemá */
  loadTraining(userId: string): Promise<{ data: TrainingData; rev: string } | null>;
  /** jen značka verze – levné zjištění, zda něco přibylo na jiném zařízení */
  trainingRev(userId: string): Promise<string | null>;
  /** zapíše nad verzí `rev`; null = mezitím zapsalo jiné zařízení a data se musí nejdřív spojit */
  saveTraining(userId: string, data: TrainingData, rev: string | null): Promise<string | null>;

  // přátelé
  friendsOverview(): Promise<FriendsOverview>;
  friendStatus(userId: string): Promise<FriendStatus>;
  sendFriendRequest(userId: string): Promise<void>;
  respondFriendRequest(userId: string, accept: boolean): Promise<void>;
  removeFriend(userId: string): Promise<void>;
  /** závody přítele (bez poznámek, hmotnost jen když ji ukazuje); null = není přítel nebo to databáze ještě neumí */
  friendMeets(userId: string): Promise<Meet[] | null>;
  /** tréninkové osobáky někoho jiného; null = neukazuje je */
  sharedTrainingPrs(userId: string): Promise<TrainingPrValues | null>;

  // zprávy
  listConversations(): Promise<Conversation[]>;
  /** posledních MESSAGES_PAGE zpráv od nejstarší; `before` = čas zprávy, před kterou se dotahují starší */
  listMessages(userId: string, before?: string): Promise<Message[]>;
  /** smaže moji zprávu, zmizí i druhému člověku */
  deleteMessage(messageId: string): Promise<void>;
  /** `id` = označení zprávy z telefonu; stejné id se neuloží dvakrát, i když se odesílá znovu */
  sendMessage(userId: string, body: string, replyTo: string | null, id: string): Promise<Message>;
  markRead(userId: string): Promise<void>;
  unreadCount(): Promise<number>;
  inbox(): Promise<InboxSummary>;
  /** zapíše „teď jsem v aplikaci“ (aktivita pro přátele) */
  touchPresence(): Promise<void>;
  /** kdy byli uživatelé naposledy aktivní – vrací jen přátele, kteří aktivitu sdílejí */
  presence(userIds: string[]): Promise<Record<string, string>>;
  /** živý kanál mezi mnou a druhým uživatelem: „píše…“ a signál, že má nové nebo přečtené zprávy (bez obsahu) */
  typingChannel(userId: string, onTyping: (typing: boolean) => void, onChange: () => void): TypingChannel;

  // bezpečnost a moderace
  blockUser(userId: string): Promise<void>;
  unblockUser(userId: string): Promise<void>;
  listBlocked(): Promise<Profile[]>;
  /** Je mezi mnou a uživatelem blokace (v libovolném směru)? Zjistíme jen tu moji. */
  isBlockedByMe(userId: string): Promise<boolean>;
  reportUser(userId: string, reason: string): Promise<void>;
  reportMessage(messageId: string, reason: string): Promise<void>;
  /** veřejný formulář nahlášení nezákonného obsahu (funguje i bez přihlášení) */
  submitPublicReport(input: {
    location: string;
    category: IllegalCategory;
    explanation: string;
    name: string;
    email: string;
    goodFaith: boolean;
    captchaToken?: string | null;
  }): Promise<void>;
  listReports(status: 'open' | 'all'): Promise<ContentReport[]>;
  resolveReport(reportId: string, action: ModerationAction, reason: string): Promise<void>;
  unbanUser(userId: string): Promise<void>;
  listNotices(): Promise<ModerationNotice[]>;
  markNoticesSeen(): Promise<void>;
  /** všechna rozhodnutí správce o mém obsahu a nahlášeních, od nejnovějšího */
  allNotices(): Promise<ModerationNotice[]>;
  /** Všechna moje data jako JSON (GDPR) */
  exportMyData(): Promise<unknown>;

  // trenér
  /** svěřenci a čekající pozvánky */
  coachTeam(): Promise<TeamMember[]>;

  /* push notifikace (mobilní aplikace přes Expo, web přes Web Push) */
  registerPushToken(
    token: string,
    platform: 'ios' | 'android',
    lang: string,
    prefs: PushPrefs,
  ): Promise<void>;
  unregisterPushToken(token: string): Promise<void>;
  /** odběr oznámení ve webové aplikaci (PushSubscription.toJSON()) */
  registerWebPush(sub: unknown, lang: string, prefs: PushPrefs): Promise<void>;
  /** veřejný klíč serveru pro odběr Web Push (null = oznámení na webu nejsou nastavená) */
  webPushPublicKey(): Promise<string | null>;
  inviteAthlete(athleteId: string): Promise<void>;
  /** zruší spojení (trenér i svěřenec) */
  removeCoachLink(coachId: string, athleteId: string): Promise<void>;
  /** celá tréninková data svěřence */
  athleteTraining(athleteId: string): Promise<TrainingData | null>;
  listGroups(): Promise<CoachGroup[]>;
  saveGroup(group: CoachGroup): Promise<CoachGroup>;
  deleteGroup(id: string): Promise<void>;
  /** pošle (nebo aktualizuje) plán svěřencům */
  assignPlan(plan: TrainingPlan, athleteIds: string[]): Promise<void>;
  /** komu je plán poslaný */
  planAssignees(sourcePlanId: string): Promise<string[]>;
  unassignPlan(sourcePlanId: string, athleteId: string): Promise<void>;
  /** aktualizuje už poslaný plán u všech svěřenců */
  updateAssignedPlan(plan: TrainingPlan): Promise<void>;
  // svěřenec
  myCoaches(): Promise<MyCoach[]>;
  acceptCoach(coachId: string, shareBodyweight: boolean): Promise<void>;
  setCoachShare(coachId: string, shareBodyweight: boolean): Promise<void>;
  /** profil trenéra pro připojení odkazem */
  getCoach(coachId: string): Promise<Profile | null>;
  myAssignedPlans(): Promise<AssignedPlan[]>;
  markAssignedPlansSeen(): Promise<void>;
  /** svěřenec smaže plán, který mu poslal trenér */
  dropAssignedPlan(id: string): Promise<void>;
  // komentáře a videa k tréninkům
  listComments(athleteId: string, logId: string): Promise<WorkoutComment[]>;
  addComment(athleteId: string, logId: string, body: string): Promise<WorkoutComment>;
  deleteComment(id: string): Promise<void>;
  markCommentsRead(athleteId: string, logId: string): Promise<void>;
  /** nepřečtené komentáře: klíč `${athleteId}:${logId}` → počet */
  unreadComments(): Promise<Record<string, number>>;
  listTrainingVideos(athleteId: string, logId: string): Promise<TrainingVideo[]>;
  uploadTrainingVideo(
    athleteId: string,
    logId: string,
    uri: string,
    mimeType: string,
    file?: Blob | null,
    onProgress?: (p: number) => void,
  ): Promise<TrainingVideo>;
  deleteTrainingVideo(video: TrainingVideo): Promise<void>;

  // podmínky, odvolání
  acceptTerms(version: string): Promise<void>;
  fileAppeal(noticeId: string, body: string): Promise<void>;
  /** dvoufázové ověření správce: nový klíč do ověřovací aplikace */
  mfaEnroll(): Promise<{ id: string; secret: string; uri: string }>;
  /** kód z ověřovací aplikace; id null = už zapnuté ověření po přihlášení */
  mfaVerify(id: string | null, code: string): Promise<void>;
  listAppeals(status: 'open' | 'all'): Promise<ModerationAppeal[]>;
  resolveAppeal(id: string, grant: boolean, decision: string): Promise<void>;
  /** součty a nahlášené chyby pro správce */
  adminOverview(): Promise<AdminOverview>;
  /** chyba, kterou člověk sám nahlásil z chybové obrazovky (bez údaje, kdo to byl) */
  reportError(report: ErrorReport): Promise<void>;

  // ČSV
  fetchFeed(kind: 'calendar' | 'news'): Promise<FeedItem[]>;
}

export interface TypingChannel {
  send(typing: boolean): void;
  /** dá druhému vědět, že jsem poslal nebo přečetl zprávy, aby si je hned načetl */
  changed(): void;
  close(): void;
}
