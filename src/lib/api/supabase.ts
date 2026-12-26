import { clearLocalUserData } from '../localData';
import 'react-native-url-polyfill/auto';
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { authStorage } from '../authStorage';
import { MESSAGES_PAGE } from '../chatMessages';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import { blobForUrl } from '../compressVideo';
import { ageOn } from '../age';
import { emailLink } from '../emailLink';
import { currentMonthKey } from '../date';
import { fallbackTheme } from '../../data/themes';
import type {
  AssignedPlan,
  TrainingPlan,
  TrainingVideo,
  WorkoutComment,
  ChallengeTheme,
  ChallengeVideo,
  ContentReport,
  Conversation,
  FriendsOverview,
  FriendStatus,
  Meet,
  Message,
  ModerationNotice,
  AdminOverview,
  ModerationAppeal,
  MonthlyWinner,
  Profile,
  TrainingData,
  InboxSummary,
} from '../types';
import type { Backend, Session, UploadVideoInput, VideoSort } from './types';
import { fetchFeedCached } from './feeds';
import { searchWords } from '../search';
import { randomPage, randomStart, shuffle, VIDEO_LIST_LIMIT } from '../challenge';
import { ABORTED, createR2, isR2, trainingRef } from './r2';

type Row = Record<string, any>;

const AUTHOR_COLS = 'id, first_name, last_name, avatar_url, club_id';
/** odkud se vybírají náhodná videa; do ukončení aplikace stejné, aby se seznam po návratu neměnil */
const videoStart = randomStart();
const REEL_COLS = `id,user_id,month,video_url,thumbnail_url,caption,likes_count,created_at,author:profiles!challenge_videos_user_id_fkey(${AUTHOR_COLS})`;
// is_admin, banned_at a ban_reason databáze ostatním nevydá (audit N-03) – vybíráme proto sloupce výslovně
const PROFILE_COLS =
  'id, first_name, last_name, avatar_url, motto, club_id, gender, birth_year, age_group, weight_category, pr_snatch, pr_clean_jerk, bodyweight, show_bodyweight, show_activity, is_public, is_coach, created_at';

function mapProfile(r: Row): Profile {
  return {
    id: r.id,
    firstName: r.first_name ?? '',
    lastName: r.last_name ?? '',
    avatarUrl: r.avatar_url,
    motto: r.motto,
    clubId: r.club_id,
    gender: r.gender,
    birthYear: r.birth_year,
    ageGroup: r.age_group,
    weightCategory: r.weight_category,
    prSnatch: r.pr_snatch === null || r.pr_snatch === undefined ? null : Number(r.pr_snatch),
    prCleanJerk: r.pr_clean_jerk === null || r.pr_clean_jerk === undefined ? null : Number(r.pr_clean_jerk),
    bodyweight: r.bodyweight === null || r.bodyweight === undefined ? null : Number(r.bodyweight),
    showBodyweight: !!r.show_bodyweight,
    showActivity: r.show_activity ?? true,
    isPublic: r.is_public ?? true,
    isAdmin: false,
    isCoach: !!r.is_coach,
    createdAt: r.created_at,
  };
}

function profileToRow(p: Partial<Profile>): Row {
  const map: [keyof Profile, string][] = [
    ['firstName', 'first_name'],
    ['lastName', 'last_name'],
    ['avatarUrl', 'avatar_url'],
    ['motto', 'motto'],
    ['clubId', 'club_id'],
    ['gender', 'gender'],
    ['birthYear', 'birth_year'],
    ['ageGroup', 'age_group'],
    ['weightCategory', 'weight_category'],
    ['prSnatch', 'pr_snatch'],
    ['prCleanJerk', 'pr_clean_jerk'],
    ['showBodyweight', 'show_bodyweight'],
    ['showActivity', 'show_activity'],
    ['isCoach', 'is_coach'],
    ['isPublic', 'is_public'],
  ];
  const out: Row = {};
  for (const [k, col] of map) if (k in p) out[col] = p[k];
  return out;
}

function mapReport(r: Row): ContentReport {
  return {
    id: r.id,
    kind: r.kind,
    status: r.status,
    reason: r.reason,
    snapshot: r.snapshot,
    resolution: r.resolution,
    createdAt: r.created_at,
    handledAt: r.handled_at,
    reporterId: r.reporter_id,
    reporterName: r.reporter_name ?? '',
    targetUserId: r.target_user_id,
    targetName: r.target_name ?? '',
    targetBanned: !!r.target_banned,
    messageId: r.message_id,
    videoId: r.video_id,
    videoUrl: r.video_url,
    videoHidden: r.video_hidden,
    sameTargetReports: Number(r.same_target_reports ?? 0),
    notifierName: r.notifier_name ?? null,
    notifierEmail: r.notifier_email ?? null,
    location: r.location ?? null,
    category: r.category ?? null,
  };
}

function mapAssigned(r: Row): AssignedPlan {
  return {
    id: r.id,
    coachId: r.coach_id,
    coachName: r.coach ? `${r.coach.first_name ?? ''} ${r.coach.last_name ?? ''}`.trim() : '',
    athleteId: r.athlete_id,
    sourcePlanId: r.source_plan_id,
    plan: r.plan as TrainingPlan,
    updatedAt: r.updated_at,
    seenAt: r.seen_at,
  };
}

function mapComment(r: Row): WorkoutComment {
  return {
    id: r.id,
    athleteId: r.athlete_id,
    logId: r.log_id,
    authorId: r.author_id,
    authorName: r.author ? `${r.author.first_name ?? ''} ${r.author.last_name ?? ''}`.trim() : '',
    authorAvatar: r.author?.avatar_url ?? null,
    body: r.body,
    createdAt: r.created_at,
    readAt: r.read_at,
  };
}

function mapAuthor(r: Row | null) {
  return {
    id: r?.id ?? '',
    firstName: r?.first_name ?? '',
    lastName: r?.last_name ?? '',
    avatarUrl: r?.avatar_url ?? null,
    clubId: r?.club_id ?? null,
  };
}

const mapNotice = (r: Row): ModerationNotice => ({ id: r.id, kind: r.kind, reason: r.reason, createdAt: r.created_at });

function mapMessage(r: Row): Message {
  return {
    id: r.id,
    senderId: r.sender_id,
    recipientId: r.recipient_id,
    body: r.body,
    createdAt: r.created_at,
    readAt: r.read_at,
    replyTo: r.reply_to ?? null,
  };
}

const monthDate = (key: string) => `${key}-01`;
const monthKey = (date: string) => date.slice(0, 7);

function mapVideo(r: Row, likedIds: Set<string>): ChallengeVideo {
  return {
    id: r.id,
    userId: r.user_id,
    month: monthKey(r.month),
    videoUrl: r.video_url,
    thumbnailUrl: r.thumbnail_url,
    caption: r.caption,
    likesCount: r.likes_count,
    likedByMe: likedIds.has(r.id),
    createdAt: r.created_at,
    author: mapAuthor(r.author),
  };
}

async function readAsArrayBuffer(uri: string) {
  const known = blobForUrl(uri);
  if (known) return known.arrayBuffer();
  const res = await fetch(uri);
  return await res.arrayBuffer();
}

/** Obsah videa k nahrání. Na webu se posílá rovnou soubor (Blob) – načíst celé video do paměti
 *  nebo ho číst přes fetch(blob:) v Safari na iPhonu končí chybou „Load failed“. */
async function readVideo(uri: string, file?: Blob | null): Promise<Blob | ArrayBuffer> {
  if (file) return file;
  const known = blobForUrl(uri);
  if (known) return known;
  if (Platform.OS === 'web') return (await fetch(uri)).blob();
  return readAsArrayBuffer(uri);
}

/** Chybu doplní o krok nahrávání (čtení / příprava / R2 / uložení), ať je z hlášky v aplikaci vidět, kde to selhalo. */
async function step<T>(name: string, p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (
      /^(ABORTED|too_large|quota|BANNED|restricted|ONE_PER_MONTH)$/.test(msg) ||
      msg.includes('23505') ||
      msg.includes('duplicate')
    )
      throw e;
    throw new Error(`${name}: ${msg}`);
  }
}

const sizeOf = (b: Blob | ArrayBuffer) => (b instanceof ArrayBuffer ? b.byteLength : b.size);

function extFromMime(mime: string, fallback: string) {
  const m = mime.split(';')[0].trim().split('/')[1];
  if (!m) return fallback;
  if (m === 'quicktime') return 'mov';
  if (m === 'jpeg') return 'jpg';
  return m;
}

/** Pod tímto klíčem si knihovna Supabase ukládá přihlášení (výchozí název). */
const authStorageKey = (url: string) => `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;

export function createSupabaseBackend(): Backend {
  const sb: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: authStorage,
      storageKey: authStorageKey(SUPABASE_URL),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // odkazy z e-mailů čte emailLink.ts
    },
  });

  /** přišel z odkazu „obnovit heslo“ a nové heslo ještě neuložil */
  let recovering = false;
  const link = typeof emailLink === 'string' ? null : emailLink;
  /** přihlášení z odkazu v e-mailu; dokud neskončí, neví se, kdo je přihlášený */
  const linkSignIn = link
    ? sb.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken }).then(({ error }) => {
        recovering = link.recovery && !error;
      })
    : null;

  const r2 = createR2(sb);

  /** Videa v R2 mají místo adresy odkaz r2:… – doplní podepsané adresy k přehrání. */
  async function withPlayableUrls<T extends { videoUrl: string; thumbnailUrl: string | null }>(list: T[]) {
    await r2.sign(list.flatMap((v) => [v.videoUrl, v.thumbnailUrl]));
    for (const v of list) {
      v.videoUrl = r2.url(v.videoUrl);
      v.thumbnailUrl = v.thumbnailUrl ? r2.url(v.thumbnailUrl) || null : null;
    }
    return list;
  }

  /** Dočasné odkazy pro správce – i ke skrytým videím. */
  async function withAdminVideoUrls<T extends { videoUrl?: string | null }>(list: T[], isHidden: (x: T) => boolean) {
    await r2.sign(list.map((r) => r.videoUrl));
    for (const r of list) if (isR2(r.videoUrl)) r.videoUrl = r2.url(r.videoUrl) || null;
    // starší videa mimo R2: skrytá leží v neveřejném bucketu moderated-videos (odkaz na 1 h)
    const prefix = '/object/public/challenge-videos/';
    const hidden = list.filter((r) => isHidden(r) && r.videoUrl?.includes(prefix));
    if (!hidden.length) return;
    const paths = hidden.map((r) => decodeURIComponent(r.videoUrl!.split(prefix)[1]));
    const { data: signed } = await sb.storage.from('moderated-videos').createSignedUrls(paths, 60 * 60);
    hidden.forEach((r, i) => {
      const url = signed?.[i]?.signedUrl;
      if (url && !signed?.[i]?.error) r.videoUrl = url;
    });
  }

  /** Nahrání do Supabase Storage (dokud není zapnuté R2). */
  async function uploadVideoToStorage(userId: string, input: UploadVideoInput, body: Blob | ArrayBuffer) {
    const month = currentMonthKey();
    const ext = extFromMime(input.mimeType, 'mp4');
    const base = `${userId}/${month}-${Date.now()}`;
    input.onProgress?.(0.2);
    const up = await sb.storage
      .from('challenge-videos')
      .upload(`${base}.${ext}`, body, { contentType: input.mimeType, upsert: false });
    if (up.error) throw up.error;
    input.onProgress?.(0.85);
    let thumbUrl: string | null = null;
    if (input.thumbnailUri) {
      try {
        const tb = await readAsArrayBuffer(input.thumbnailUri);
        const tu = await sb.storage.from('challenge-videos').upload(`${base}.jpg`, tb, { contentType: 'image/jpeg' });
        if (!tu.error) thumbUrl = sb.storage.from('challenge-videos').getPublicUrl(`${base}.jpg`).data.publicUrl;
      } catch {}
    }
    const videoUrl = sb.storage.from('challenge-videos').getPublicUrl(`${base}.${ext}`).data.publicUrl;
    const { data, error } = await sb
      .from('challenge_videos')
      .insert({
        user_id: userId,
        storage_path: `${base}.${ext}`,
        video_url: videoUrl,
        thumbnail_url: thumbUrl,
        caption: input.caption.trim() || null,
      })
      .select(`*, author:profiles!challenge_videos_user_id_fkey(${AUTHOR_COLS})`)
      .single();
    if (error) {
      await sb.storage.from('challenge-videos').remove([`${base}.${ext}`, `${base}.jpg`]);
      throw error;
    }
    input.onProgress?.(1);
    return mapVideo(data, new Set());
  }

  const toSession = (
    s: { user: { id: string; email?: string | null; is_anonymous?: boolean; user_metadata?: Record<string, unknown> } } | null,
  ): Session | null =>
    s
      ? {
          userId: s.user.id,
          email: s.user.email ?? null,
          isAnonymous: !!s.user.is_anonymous,
          needsPassword: !s.user.is_anonymous && s.user.user_metadata?.needs_password === true,
          recovery: recovering,
        }
      : null;

  /**
   * Přihlášení uložené v zařízení. `sb.auth.getSession()` po hodině obnovuje token přes síť: bez signálu
   * čeká až 30 s a pak vrátí „nepřihlášen“. O tom, kdo je přihlášený, proto rozhoduje uložený záznam;
   * neplatné přihlášení zruší knihovna sama (událost SIGNED_OUT) a data stejně hlídá server.
   */
  async function storedSession(): Promise<Session | null> {
    try {
      const raw = await authStorage.getItem(authStorageKey(SUPABASE_URL));
      const s = raw ? JSON.parse(raw) : null;
      return s?.refresh_token && s?.user?.id ? toSession(s) : null;
    } catch {
      return null;
    }
  }

  const currentSession = async () => (await storedSession()) ?? toSession((await sb.auth.getSession()).data.session);
  const myId = async () => (await currentSession())?.userId ?? null;

  async function signIn(email: string, password: string, captchaToken?: string | null) {
    const { error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    if (error) throw error;
  }

  /** Zadané heslo opravdu patří k přihlášenému účtu? Jinak chyba a nic se nemění. */
  async function confirmPassword(password: string, captchaToken?: string | null) {
    const email = (await currentSession())?.email;
    if (!email) throw new Error('not signed in');
    const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== 'aal2') return signIn(email, password, captchaToken);
    // správce s ověřeným kódem: nové přihlášení heslem by o ověření přišlo, zkouší se proto stranou
    const aside = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'zvedej-overeni' },
    });
    const { error } = await aside.auth.signInWithPassword({
      email,
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    if (error) throw error;
    await aside.auth.signOut({ scope: 'local' }).catch(() => {});
  }

  async function likedSet(videoIds: string[]) {
    if (!videoIds.length) return new Set<string>();
    const me = await myId();
    if (!me) return new Set<string>();
    // Supabase posílá celý filtr IN v URL. Dlouhé seznamy UUID rozdělíme.
    const groups: string[][] = [];
    for (let i = 0; i < videoIds.length; i += 80) groups.push(videoIds.slice(i, i + 80));
    const results = await Promise.all(
      groups.map(async (ids) => {
        const { data } = await sb.from('video_likes').select('video_id').eq('user_id', me).in('video_id', ids);
        return (data ?? []).map((r: Row) => r.video_id as string);
      }),
    );
    return new Set<string>(results.flat());
  }

  return {
    mode: 'supabase',

    async getSession() {
      await linkSignIn;
      return currentSession();
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((e, s) => {
        // první událost je bez signálu prázdná, i když přihlášení trvá – skutečné odhlášení je SIGNED_OUT
        if (e === 'INITIAL_SESSION' && !s) return;
        cb(toSession(s));
      });
      return () => data.subscription.unsubscribe();
    },
    signIn,
    async signUp({ email, password, firstName, lastName, birthDate, termsAcceptedAt, country, termsVersion, captchaToken }) {
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: {
          captchaToken: captchaToken ?? undefined,
          // odkaz z potvrzovacího e-mailu vede zpět do aplikace (na webu i s podadresářem /zvedej/)
          emailRedirectTo: webRedirect(),
          data: {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            birth_date: birthDate,
            terms_accepted_at: termsAcceptedAt,
            country,
            terms_version: termsVersion,
          },
        },
      });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    async signInGuest(captchaToken) {
      const { error } = await sb.auth.signInAnonymously(captchaToken ? { options: { captchaToken } } : undefined);
      if (error) throw error;
    },
    async upgradeGuest({ email, firstName, lastName, birthDate, country, termsVersion }) {
      const { error: e1 } = await sb.rpc('complete_registration', {
        p_first: firstName.trim(),
        p_last: lastName.trim(),
        p_birth: birthDate,
        p_country: country,
        p_terms_version: termsVersion,
      });
      if (e1) throw e1;
      const redirect = webRedirect();
      const { error } = await sb.auth.updateUser(
        { email: email.trim(), data: { first_name: firstName.trim(), last_name: lastName.trim(), needs_password: true } },
        redirect ? { emailRedirectTo: redirect } : undefined,
      );
      if (error) throw error;
      return { needsConfirmation: true };
    },
    async setPassword(password) {
      const { error } = await sb.auth.updateUser({ password, data: { needs_password: false } });
      if (error) throw error;
      recovering = false;
      // nové heslo ukončí přihlášení jinde (např. když se k účtu dostal někdo cizí)
      await sb.auth.signOut({ scope: 'others' }).catch(() => {});
      await sb.auth.refreshSession();
    },
    async resetPassword(email, captchaToken) {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
        captchaToken: captchaToken ?? undefined,
        redirectTo: webRedirect(),
      });
      if (error) throw error;
    },
    async changePassword(current, next, captchaToken) {
      await confirmPassword(current, captchaToken);
      const { error } = await sb.auth.updateUser({ password: next, current_password: current });
      if (error) throw error;
      // nové heslo ukončí přihlášení jinde
      await sb.auth.signOut({ scope: 'others' }).catch(() => {});
    },
    async changeEmail(password, email, captchaToken) {
      await confirmPassword(password, captchaToken);
      const redirect = webRedirect();
      const { error } = await sb.auth.updateUser({ email: email.trim() }, redirect ? { emailRedirectTo: redirect } : undefined);
      if (error) throw error;
    },
    async resendConfirmation(email, captchaToken) {
      const { error } = await sb.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { captchaToken: captchaToken ?? undefined, emailRedirectTo: webRedirect() },
      });
      if (error) throw error;
    },
    async signOut() {
      const me = await myId();
      // jen tohle zařízení: funguje i bez signálu a neodhlásí ostatní
      await sb.auth.signOut({ scope: 'local' });
      await clearLocalUserData(me);
    },
    async deleteAccount(password, captchaToken) {
      const session = await currentSession();
      const me = session?.userId ?? null;
      // nejdřív heslo: když nesedí, nesmaže se vůbec nic (server ho vyžaduje také)
      if (session?.email && !session.isAnonymous) await signIn(session.email, password ?? '', captchaToken);
      if (me) {
        for (const bucket of ['avatars', 'challenge-videos', 'training-videos']) {
          const { data } = await sb.storage.from(bucket).list(me, { limit: 1000 });
          if (data?.length) await sb.storage.from(bucket).remove(data.map((f) => `${me}/${f.name}`));
        }
      }
      const { error } = await sb.rpc('delete_my_account');
      if (error) throw error;
      await sb.auth.signOut({ scope: 'local' });
      await clearLocalUserData(me);
    },

    async getProfile(id) {
      const { data, error } = await sb.from('profiles').select(PROFILE_COLS).eq('id', id).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const p = mapProfile(data);
      // vlastní hmotnost a soukromé údaje (věk, souhlas rodiče, verze podmínek) jsou v soukromé tabulce
      if (id === (await myId())) {
        const { data: admin } = await sb.rpc('is_admin');
        p.isAdmin = admin === true;
        // počítá se z uloženého přihlášení, bez dotazu na server
        const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.nextLevel === 'aal2') p.adminMfa = aal.currentLevel === 'aal2' ? 'on' : 'locked';
        else if (p.isAdmin) p.adminMfa = 'off';
        const { data: priv, error: e } = await sb.from('profile_private').select('*').eq('user_id', id).maybeSingle();
        // bez soukromé části by úprava profilu smazala hmotnost
        if (e) throw e;
        p.bodyweight = priv?.bodyweight === null || priv?.bodyweight === undefined ? null : Number(priv.bodyweight);
        if (priv) {
          const bd = priv.birth_date as string | null;
          const age = bd ? ageOn(bd, new Date()) : p.birthYear ? new Date().getFullYear() - p.birthYear : null;
          p.isMinor = age !== null && age < 18;
          p.termsVersion = priv.terms_version ?? null;
        }
      }
      return p;
    },
    async updateProfile(id, patch) {
      if ('bodyweight' in patch) {
        const { error: e } = await sb.from('profile_private').upsert({ user_id: id, bodyweight: patch.bodyweight ?? null });
        if (e) throw e;
      }
      const { error } = await sb.from('profiles').upsert({ id, ...profileToRow(patch) });
      if (error) throw error;
      const p = await this.getProfile(id);
      if (!p) throw new Error('profile not found');
      return p;
    },
    async uploadAvatar(userId, uri, mimeType, blob) {
      // na webu posíláme rovnou data souboru – načítání z blob: adresy v Safari (PWA) selhávalo
      const body = blob ?? (await readAsArrayBuffer(uri));
      const path = `${userId}/avatar-${Date.now()}.${extFromMime(mimeType, 'jpg')}`;
      const { error } = await sb.storage.from('avatars').upload(path, body, { contentType: mimeType });
      if (error) throw error;
      return sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
    },
    async searchProfiles(q, clubId) {
      // přímý dotaz místo RPC search_profiles: ta čte všechny sloupce a od auditu N-03 na ně uživatel nemá právo
      let query = sb.from('profiles').select(PROFILE_COLS).eq('is_public', true).neq('search_text', ' ');
      if (clubId) query = query.eq('club_id', clubId);
      for (const w of searchWords(q)) query = query.like('search_text', `%${w}%`);
      const { data, error } = await query.order('last_name').order('first_name').limit(40);
      if (error) throw error;
      return (data ?? []).map(mapProfile);
    },
    async clubMemberCounts() {
      const { data, error } = await sb.rpc('club_member_counts');
      if (error) throw error;
      const out: Record<number, number> = {};
      for (const r of data ?? []) out[r.club_id] = Number(r.members);
      return out;
    },
    async userStats(userId) {
      const { data, error } = await sb.rpc('user_stats', { p_user: userId });
      if (error) throw error;
      const r = (data ?? [])[0] ?? {};
      return { videos: Number(r.videos ?? 0), likes: Number(r.likes ?? 0), wins: Number(r.wins ?? 0) };
    },

    async getTheme(month): Promise<ChallengeTheme> {
      const { data } = await sb.from('monthly_challenges').select('*').eq('month', monthDate(month)).maybeSingle();
      if (!data) return fallbackTheme(month);
      return {
        month,
        title: { cs: data.title_cs, en: data.title_en || data.title_cs, sk: data.title_sk || data.title_cs },
        description: data.description_cs
          ? {
              cs: data.description_cs,
              en: data.description_en || data.description_cs,
              sk: data.description_sk || data.description_cs,
            }
          : undefined,
      };
    },
    resolveVideoRefs: r2.resolve,
    async listVideos(month, sort: VideoSort, media) {
      const query = (limit: number) =>
        sb.from('challenge_videos').select(REEL_COLS).eq('month', monthDate(month)).eq('hidden', false).limit(limit);
      const rows = async (q: ReturnType<typeof query>): Promise<Row[]> => {
        const { data, error } = await q;
        if (error) throw error;
        return data ?? [];
      };
      const data =
        sort === 'random'
          ? shuffle(
              await randomPage(
                (r, limit) => rows(('from' in r ? query(limit).gte('id', r.from) : query(limit).lt('id', r.before)).order('id')),
                videoStart,
                VIDEO_LIST_LIMIT,
              ),
            )
          : await rows(
              sort === 'new'
                ? query(VIDEO_LIST_LIMIT).order('created_at', { ascending: false })
                : query(VIDEO_LIST_LIMIT).order('likes_count', { ascending: false }).order('created_at'),
            );
      const liked = await likedSet(data.map((r) => r.id));
      const list = data.map((r) => mapVideo(r, liked));
      return media === 'deferred' ? list : withPlayableUrls(list);
    },
    async listUserVideos(userId, media) {
      const { data, error } = await sb
        .from('challenge_videos')
        .select(REEL_COLS)
        .eq('user_id', userId)
        .order('month', { ascending: false });
      if (error) throw error;
      const liked = await likedSet((data ?? []).map((r: Row) => r.id));
      const list = (data ?? []).map((r: Row) => mapVideo(r, liked));
      return media === 'deferred' ? list : withPlayableUrls(list);
    },
    async uploadVideo(userId, input: UploadVideoInput) {
      // nevhodné slovo v popisku odmítne databáze až po nahrání, proto se ptáme předem (výpadek dotazu nevadí)
      if (input.caption.trim()) {
        const { data } = await sb.rpc('text_allowed', { p_text: input.caption });
        if (data === false) throw new Error('TEXT_NOT_ALLOWED');
      }
      input.onProgress?.(0.05);
      const body = await step('čtení videa', readVideo(input.uri, input.file));
      const thumb = input.thumbnailUri ? await readVideo(input.thumbnailUri).catch(() => null) : null;
      const up = await step(
        'příprava',
        r2.prepareUpload({
          kind: 'challenge',
          mimeType: input.mimeType,
          size: sizeOf(body),
          thumbSize: thumb ? sizeOf(thumb) || null : null,
        }),
      );
      if (!up) return step('Supabase', uploadVideoToStorage(userId, input, body));
      // Cloudflare R2
      try {
        await step(
          'R2',
          r2.put(up.url, body, input.mimeType, {
            signal: input.signal,
            onProgress: (p) => input.onProgress?.(0.05 + 0.85 * p),
          }),
        );
      } catch (e) {
        await r2.cleanup([up.ref]);
        throw e;
      }
      let thumbRef: string | null = null;
      if (thumb && up.thumbUrl && up.thumbRef) {
        try {
          await r2.put(up.thumbUrl, thumb, 'image/jpeg');
          thumbRef = up.thumbRef;
        } catch {}
      }
      if (input.signal?.aborted) {
        await r2.cleanup([up.ref, up.thumbRef]);
        throw new Error(ABORTED);
      }
      try {
        await step('kontrola', r2.check([up.ref, thumbRef]));
      } catch (e) {
        await r2.cleanup([up.ref, up.thumbRef]);
        throw e;
      }
      const { data, error } = await sb
        .from('challenge_videos')
        .insert({
          user_id: userId,
          storage_path: up.path,
          video_url: up.ref,
          thumbnail_url: thumbRef,
          caption: input.caption.trim() || null,
        })
        .select(`*, author:profiles!challenge_videos_user_id_fkey(${AUTHOR_COLS})`)
        .single();
      if (error) {
        // odpověď se mohla ztratit cestou, i když se video uložilo – pak je nahrané a chybu nehlásíme
        const { data: saved } = await sb
          .from('challenge_videos')
          .select(REEL_COLS)
          .eq('user_id', userId)
          .eq('video_url', up.ref)
          .maybeSingle();
        if (!saved) {
          await r2.cleanup([up.ref, up.thumbRef]);
          throw error;
        }
        input.onProgress?.(1);
        return (await withPlayableUrls([mapVideo(saved, new Set())]))[0];
      }
      input.onProgress?.(1);
      const [v] = await withPlayableUrls([mapVideo(data, new Set())]);
      return v;
    },
    async deleteVideo(video) {
      const { data } = await sb
        .from('challenge_videos')
        .select('storage_path, video_url, thumbnail_url')
        .eq('id', video.id)
        .maybeSingle();
      const { error } = await sb.from('challenge_videos').delete().eq('id', video.id);
      if (error) throw error;
      if (isR2(data?.video_url)) await r2.cleanup([data.video_url, data.thumbnail_url]);
      else if (data?.storage_path) {
        const p = data.storage_path as string;
        await sb.storage.from('challenge-videos').remove([p, p.replace(/\.[^.]+$/, '.jpg')]);
      }
    },
    async setVideoCaption(videoId, caption) {
      const { data, error } = await sb.from('challenge_videos').update({ caption }).eq('id', videoId).select('id');
      if (error) throw error;
      if (!data.length) throw new Error('not allowed');
    },
    async setLike(videoId, liked) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      if (liked) {
        const { error } = await sb.from('video_likes').insert({ video_id: videoId, user_id: me });
        if (error && error.code !== '23505') throw error;
      } else {
        const { error } = await sb.from('video_likes').delete().eq('video_id', videoId).eq('user_id', me);
        if (error) throw error;
      }
    },
    async reportVideo(videoId, reason) {
      const me = await myId();
      if (!me) return;
      const { error } = await sb.from('video_reports').insert({ video_id: videoId, reporter_id: me, reason });
      if (error && error.code !== '23505') throw error;
    },
    async listWinners(): Promise<MonthlyWinner[]> {
      const { data, error } = await sb
        .from('monthly_winners')
        .select(
          `month, likes, video_id, video:challenge_videos!monthly_winners_video_id_fkey(video_url, thumbnail_url), author:profiles!monthly_winners_user_id_fkey(${AUTHOR_COLS})`,
        )
        .order('month', { ascending: false })
        .limit(36);
      if (error) throw error;
      return withPlayableUrls(
        (data ?? []).map((r: Row) => ({
          month: monthKey(r.month),
          videoId: r.video_id,
          likes: r.likes,
          author: mapAuthor(r.author),
          videoUrl: r.video?.video_url ?? '',
          thumbnailUrl: r.video?.thumbnail_url ?? null,
        })),
      );
    },

    async friendsOverview(): Promise<FriendsOverview> {
      const me = await myId();
      if (!me) return { friends: [], incoming: [], outgoing: [] };
      const { data, error } = await sb.from('friendships').select('*').or(`requester_id.eq.${me},addressee_id.eq.${me}`);
      if (error) throw error;
      const rows = (data ?? []) as Row[];
      const ids = Array.from(new Set(rows.flatMap((r) => [r.requester_id, r.addressee_id]).filter((id: string) => id !== me)));
      const { data: ps } = ids.length ? await sb.from('profiles').select(PROFILE_COLS).in('id', ids) : { data: [] as Row[] };
      const byId = new Map((ps ?? []).map((p: Row) => [p.id as string, mapProfile(p)]));
      const out: FriendsOverview = { friends: [], incoming: [], outgoing: [] };
      for (const r of rows) {
        const other = byId.get(r.requester_id === me ? r.addressee_id : r.requester_id);
        if (!other) continue;
        if (r.status === 'accepted') out.friends.push(other);
        else if (r.addressee_id === me) out.incoming.push(other);
        else out.outgoing.push(other);
      }
      return out;
    },
    async friendStatus(userId): Promise<FriendStatus> {
      const me = await myId();
      if (!me || me === userId) return 'none';
      const { data, error } = await sb
        .from('friendships')
        .select('*')
        .or(`and(requester_id.eq.${me},addressee_id.eq.${userId}),and(requester_id.eq.${userId},addressee_id.eq.${me})`)
        .maybeSingle();
      if (error) throw error;
      if (!data) return 'none';
      if (data.status === 'accepted') return 'friends';
      return data.requester_id === me ? 'outgoing' : 'incoming';
    },
    async friendMeets(userId) {
      const { data, error } = await sb.rpc('friend_meets', { p_user: userId });
      // databáze bez migrace friend_meets: historie se na profilu jen neukáže
      if (error?.code === 'PGRST202') return null;
      if (error) throw error;
      return data as Meet[] | null;
    },
    async sendFriendRequest(userId) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      const { error } = await sb.from('friendships').insert({ requester_id: me, addressee_id: userId });
      if (error && error.code !== '23505') throw error;
    },
    async respondFriendRequest(userId, accept) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      const q = accept
        ? sb.from('friendships').update({ status: 'accepted' }).eq('requester_id', userId).eq('addressee_id', me)
        : sb.from('friendships').delete().eq('requester_id', userId).eq('addressee_id', me);
      const { error } = await q;
      if (error) throw error;
    },
    async removeFriend(userId) {
      const me = await myId();
      if (!me) return;
      const { error } = await sb
        .from('friendships')
        .delete()
        .or(`and(requester_id.eq.${me},addressee_id.eq.${userId}),and(requester_id.eq.${userId},addressee_id.eq.${me})`);
      if (error) throw error;
    },

    async listConversations(): Promise<Conversation[]> {
      const me = await myId();
      if (!me) return [];
      const { data, error } = await sb
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${me},recipient_id.eq.${me}`)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      const msgs = (data ?? []).map(mapMessage);
      const byUser = new Map<string, Message[]>();
      for (const m of msgs) {
        const other = m.senderId === me ? m.recipientId : m.senderId;
        byUser.set(other, [...(byUser.get(other) ?? []), m]);
      }
      const ids = [...byUser.keys()];
      if (!ids.length) return [];
      const [{ data: ps }, overview] = await Promise.all([
        sb.from('profiles').select(PROFILE_COLS).in('id', ids),
        this.friendsOverview(),
      ]);
      const friendIds = new Set(overview.friends.map((f) => f.id));
      return (ps ?? [])
        .map((p: Row) => {
          const list = byUser.get(p.id)!;
          const iReplied = list.some((m) => m.senderId === me);
          return {
            user: mapProfile(p),
            last: list[0],
            unread: list.filter((m) => m.recipientId === me && !m.readAt).length,
            isRequest: !friendIds.has(p.id) && !iReplied,
          };
        })
        .sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
    },
    async listMessages(userId, before) {
      const me = await myId();
      if (!me) return [];
      const query = sb
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${me},recipient_id.eq.${userId}),and(sender_id.eq.${userId},recipient_id.eq.${me})`)
        // poslední zprávy (vzestupné řazení by u dlouhého chatu vrátilo ty nejstarší)
        .order('created_at', { ascending: false })
        .limit(MESSAGES_PAGE);
      const { data, error } = await (before ? query.lte('created_at', before) : query);
      if (error) throw error;
      return (data ?? []).map(mapMessage).reverse();
    },
    async deleteMessage(messageId) {
      const { error } = await sb.from('messages').delete().eq('id', messageId);
      if (error) throw error;
    },
    async sendMessage(userId, body, replyTo, id) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      const row = { id, sender_id: me, recipient_id: userId, body: body.trim() };
      const insert = (r: Row) => sb.from('messages').insert(r).select('*').single();
      let { data, error } = await insert(replyTo ? { ...row, reply_to: replyTo } : row);
      // databáze bez migrace message_replies sloupec nezná: zpráva odejde aspoň bez citace
      if (replyTo && error?.code === 'PGRST204') ({ data, error } = await insert(row));
      if (error) {
        // odpověď se mohla ztratit cestou, i když zpráva na server dorazila
        const sent = await sb.from('messages').select('*').eq('id', id).eq('sender_id', me).retry(false).maybeSingle();
        if (!sent.data) throw error;
        data = sent.data;
      }
      return mapMessage(data);
    },
    async markRead(userId) {
      const me = await myId();
      if (!me) return;
      await sb
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('sender_id', userId)
        .eq('recipient_id', me)
        .is('read_at', null);
    },
    async unreadCount() {
      const me = await myId();
      if (!me) return 0;
      const { count } = await sb
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', me)
        .is('read_at', null);
      return count ?? 0;
    },
    async touchPresence() {
      await sb.rpc('touch_presence');
    },
    async presence(userIds) {
      if (!userIds.length) return {};
      const { data } = await sb.from('presence').select('user_id, last_seen_at').in('user_id', userIds);
      return Object.fromEntries((data ?? []).map((r: Row) => [r.user_id, r.last_seen_at]));
    },
    typingChannel(userId, onTyping, onChange) {
      let me: string | null = null;
      let ch: RealtimeChannel | null = null;
      let closed = false;
      myId().then((id) => {
        if (closed || !id) return;
        me = id;
        // soukromý kanál: server do něj pustí jen ty dva (pravidla nad realtime.messages)
        ch = sb.channel(`typing:${[id, userId].sort().join(':')}`, { config: { private: true, broadcast: { self: false } } });
        ch.on('broadcast', { event: 'typing' }, ({ payload }) => {
          if (payload?.from === userId) onTyping(!!payload.typing);
        })
          .on('broadcast', { event: 'changed' }, ({ payload }) => {
            if (payload?.from === userId) onChange();
          })
          .subscribe();
      });
      return {
        send(typing) {
          if (ch && me) ch.send({ type: 'broadcast', event: 'typing', payload: { from: me, typing } }).catch(() => {});
        },
        changed() {
          if (ch && me) ch.send({ type: 'broadcast', event: 'changed', payload: { from: me } }).catch(() => {});
        },
        close() {
          closed = true;
          if (ch) sb.removeChannel(ch);
        },
      };
    },
    async inbox(): Promise<InboxSummary> {
      const empty: InboxSummary = { unread: 0, requests: 0, lastMessage: null, lastRequest: null };
      const me = await myId();
      if (!me) return empty;
      const [msgs, reqs] = await Promise.all([
        sb
          .from('messages')
          .select('id, sender_id, body, created_at', { count: 'exact' })
          .eq('recipient_id', me)
          .is('read_at', null)
          .order('created_at', { ascending: false })
          .limit(1),
        sb
          .from('friendships')
          .select('requester_id, created_at', { count: 'exact' })
          .eq('addressee_id', me)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(1),
      ]);
      if (msgs.error) throw msgs.error;
      if (reqs.error) throw reqs.error;
      const m = (msgs.data ?? [])[0] as Row | undefined;
      const r = (reqs.data ?? [])[0] as Row | undefined;
      const ids = [m?.sender_id, r?.requester_id].filter(Boolean) as string[];
      const { data: ps } = ids.length
        ? await sb.from('profiles').select('id, first_name, last_name').in('id', ids)
        : { data: [] as Row[] };
      const name = (id: string) => {
        const p = (ps ?? []).find((x: Row) => x.id === id);
        return p ? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() : '';
      };
      return {
        unread: msgs.count ?? 0,
        requests: reqs.count ?? 0,
        lastMessage: m ? { id: m.id, fromId: m.sender_id, fromName: name(m.sender_id), body: m.body } : null,
        lastRequest: r ? { fromId: r.requester_id, fromName: name(r.requester_id), at: r.created_at } : null,
      };
    },

    async blockUser(userId) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      const { error } = await sb.from('user_blocks').insert({ blocker_id: me, blocked_id: userId });
      if (error && error.code !== '23505') throw error;
    },
    async unblockUser(userId) {
      const me = await myId();
      if (!me) return;
      const { error } = await sb.from('user_blocks').delete().eq('blocker_id', me).eq('blocked_id', userId);
      if (error) throw error;
    },
    async listBlocked() {
      const me = await myId();
      if (!me) return [];
      const { data, error } = await sb.from('user_blocks').select('blocked_id').eq('blocker_id', me);
      if (error) throw error;
      const ids = (data ?? []).map((r: Row) => r.blocked_id as string);
      if (!ids.length) return [];
      const { data: ps, error: e } = await sb.from('profiles').select(PROFILE_COLS).in('id', ids);
      if (e) throw e;
      return (ps ?? []).map(mapProfile);
    },
    async isBlockedByMe(userId) {
      const me = await myId();
      if (!me) return false;
      const { data, error } = await sb
        .from('user_blocks')
        .select('blocked_id')
        .eq('blocker_id', me)
        .eq('blocked_id', userId)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
    async reportUser(userId, reason) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      const { error } = await sb
        .from('content_reports')
        .insert({ reporter_id: me, kind: 'user', target_user_id: userId, reason });
      if (error) throw error;
    },
    async reportMessage(messageId, reason) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      const { error } = await sb
        .from('content_reports')
        .insert({ reporter_id: me, kind: 'message', message_id: messageId, reason });
      if (error) throw error;
    },
    async submitPublicReport(input) {
      // se zapnutou CAPTCHA jde oznámení přes edge funkci, která token ověří u Cloudflare
      if (input.captchaToken) {
        const { data, error } = await sb.functions.invoke('submit-report', { body: input });
        if (error || data?.error) throw new Error(String(data?.error ?? error?.message ?? 'failed'));
        return;
      }
      const { error } = await sb.rpc('submit_public_report', {
        p_location: input.location,
        p_category: input.category,
        p_explanation: input.explanation,
        p_name: input.name,
        p_email: input.email,
        p_good_faith: input.goodFaith,
      });
      if (error) throw new Error(error.message);
    },
    async listReports(status) {
      const { data, error } = await sb.rpc('admin_list_reports', { p_status: status === 'open' ? 'open' : null });
      if (error) throw error;
      const reports: ContentReport[] = (data ?? []).map(mapReport);
      await withAdminVideoUrls(reports, (r) => !!r.videoHidden);
      return reports;
    },
    async adminRemoveVideo(videoId, reason) {
      const { error } = await sb.rpc('admin_remove_video', { p_video: videoId, p_reason: reason });
      if (error) throw error;
    },
    async resolveReport(reportId, action, reason) {
      const { error } = await sb.rpc('admin_resolve_report', { p_report: reportId, p_action: action, p_reason: reason || null });
      if (error) throw error;
    },
    async unbanUser(userId) {
      const { error } = await sb.rpc('admin_unban', { p_user: userId });
      if (error) throw error;
    },
    async listNotices() {
      const me = await myId();
      if (!me) return [];
      const { data, error } = await sb
        .from('moderation_notices')
        .select('*')
        .eq('user_id', me)
        .is('seen_at', null)
        .order('created_at', { ascending: true });
      if (error) return []; // starší databáze bez tabulky – neblokuj aplikaci
      return (data ?? []).map(mapNotice);
    },
    async allNotices() {
      const me = await myId();
      if (!me) return [];
      const { data, error } = await sb
        .from('moderation_notices')
        .select('*')
        .eq('user_id', me)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map(mapNotice);
    },
    async markNoticesSeen() {
      await sb.rpc('mark_notices_seen');
    },
    async exportMyData() {
      const { data, error } = await sb.rpc('export_my_data');
      if (error) throw error;
      return data;
    },

    async coachTeam() {
      const { data, error } = await sb.rpc('coach_team');
      if (error) throw error;
      return (data ?? []).map((r: Row) => ({
        profile: mapProfile(r.profile),
        status: r.status,
        shareBodyweight: !!r.share_bodyweight,
        createdAt: r.created_at,
        maxes: r.maxes ?? {},
        recentLogs: r.recent_logs ?? [],
        recentWellness: r.recent_wellness ?? [],
        planWeekdays: r.plan_weekdays ?? [],
      }));
    },
    async registerPushToken(token, platform, lang, prefs) {
      const { error } = await sb.rpc('register_push_token', {
        p_token: token,
        p_platform: platform,
        p_lang: lang,
        p_coach: prefs.coach,
        p_messages: prefs.messages,
        p_hide_text: !prefs.messageText,
      });
      if (error) throw error;
    },
    async unregisterPushToken(token) {
      const { error } = await sb.rpc('unregister_push_token', { p_token: token });
      if (error) throw error;
    },
    async webPushPublicKey() {
      const { data, error } = await sb.rpc('web_push_public_key');
      if (error) throw error;
      return typeof data === 'string' && data ? data : null;
    },
    async registerWebPush(sub, lang, prefs) {
      const { error } = await sb.rpc('register_web_push', {
        p_sub: sub,
        p_lang: lang,
        p_coach: prefs.coach,
        p_messages: prefs.messages,
        p_hide_text: !prefs.messageText,
      });
      if (error) throw error;
    },
    async inviteAthlete(athleteId) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      const { error } = await sb.from('coach_links').insert({ coach_id: me, athlete_id: athleteId });
      if (error && error.code !== '23505') throw error;
    },
    async removeCoachLink(coachId, athleteId) {
      const { error } = await sb.from('coach_links').delete().eq('coach_id', coachId).eq('athlete_id', athleteId);
      if (error) throw error;
    },
    async athleteTraining(athleteId) {
      const { data, error } = await sb.rpc('coach_athlete_training', { p_athlete: athleteId });
      if (error) throw error;
      return (data as TrainingData) ?? null;
    },
    async listGroups() {
      const { data, error } = await sb
        .from('coach_groups')
        .select('id, name, members:coach_group_members(athlete_id)')
        .order('name');
      if (error) throw error;
      return (data ?? []).map((g: Row) => ({
        id: g.id,
        name: g.name,
        memberIds: (g.members ?? []).map((m: Row) => m.athlete_id),
      }));
    },
    async saveGroup(group) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      let id = group.id;
      const isNew = id.startsWith('new');
      const members = () => sb.from('coach_group_members');
      let had: string[] = [];
      if (isNew) {
        const { data, error } = await sb
          .from('coach_groups')
          .insert({ coach_id: me, name: group.name.trim() })
          .select('id')
          .single();
        if (error) throw error;
        id = data.id;
      } else {
        const { error } = await sb.from('coach_groups').update({ name: group.name.trim() }).eq('id', id);
        if (error) throw error;
        const now = await members().select('athlete_id').eq('group_id', id);
        if (now.error) throw now.error;
        had = now.data.map((r: Row) => r.athlete_id);
      }
      // nejdřív přidat, pak odebrat: výpadek uprostřed nesmí skupinu vyprázdnit
      const added = group.memberIds.filter((a) => !had.includes(a));
      const removed = had.filter((a) => !group.memberIds.includes(a));
      if (added.length) {
        const { error } = await members().insert(added.map((a) => ({ group_id: id, athlete_id: a })));
        if (error) {
          // nová skupina bez členů by po dalším pokusu zůstala navíc
          if (isNew) await sb.from('coach_groups').delete().eq('id', id);
          throw error;
        }
      }
      if (removed.length) {
        const { error } = await members().delete().eq('group_id', id).in('athlete_id', removed);
        if (error) throw error;
      }
      return { ...group, id };
    },
    async deleteGroup(id) {
      const { error } = await sb.from('coach_groups').delete().eq('id', id);
      if (error) throw error;
    },
    async assignPlan(plan, athleteIds) {
      const me = await myId();
      if (!me || !athleteIds.length) return;
      const { error } = await sb.from('assigned_plans').upsert(
        athleteIds.map((a) => ({ coach_id: me, athlete_id: a, source_plan_id: plan.id, plan })),
        { onConflict: 'coach_id,athlete_id,source_plan_id' },
      );
      if (error) throw error;
    },
    async planAssignees(sourcePlanId) {
      const me = await myId();
      if (!me) return [];
      const { data, error } = await sb
        .from('assigned_plans')
        .select('athlete_id')
        .eq('coach_id', me)
        .eq('source_plan_id', sourcePlanId);
      if (error) throw error;
      return (data ?? []).map((r: Row) => r.athlete_id as string);
    },
    async unassignPlan(sourcePlanId, athleteId) {
      const me = await myId();
      if (!me) return;
      const { error } = await sb
        .from('assigned_plans')
        .delete()
        .eq('coach_id', me)
        .eq('source_plan_id', sourcePlanId)
        .eq('athlete_id', athleteId);
      if (error) throw error;
    },
    async updateAssignedPlan(plan) {
      const me = await myId();
      if (!me) return;
      const { error } = await sb.from('assigned_plans').update({ plan }).eq('coach_id', me).eq('source_plan_id', plan.id);
      if (error) throw error;
    },
    async myCoaches() {
      const { data, error } = await sb.rpc('my_coaches');
      if (error) throw error;
      return (data ?? []).map((r: Row) => ({
        profile: mapProfile(r.profile),
        status: r.status,
        shareBodyweight: !!r.share_bodyweight,
        createdAt: r.created_at,
      }));
    },
    async acceptCoach(coachId, shareBodyweight) {
      const { error } = await sb.rpc('accept_coach', { p_coach: coachId, p_share_bodyweight: shareBodyweight });
      if (error) throw error;
    },
    async setCoachShare(coachId, shareBodyweight) {
      const { error } = await sb.rpc('set_coach_share', { p_coach: coachId, p_share_bodyweight: shareBodyweight });
      if (error) throw error;
    },
    async getCoach(coachId) {
      const { data, error } = await sb.from('profiles').select(PROFILE_COLS).eq('id', coachId).maybeSingle();
      if (error) throw error;
      return data && data.is_coach ? mapProfile(data) : null;
    },
    async myAssignedPlans() {
      const me = await myId();
      if (!me) return [];
      const { data, error } = await sb
        .from('assigned_plans')
        .select('*, coach:profiles!assigned_plans_coach_id_fkey(first_name, last_name)')
        .eq('athlete_id', me);
      // prázdný seznam znamená „trenér plán odebral“, výpadek se za něj nesmí vydávat
      if (error) throw error;
      return (data ?? []).map(mapAssigned);
    },
    async markAssignedPlansSeen() {
      await sb.rpc('mark_assigned_plans_seen');
    },
    async dropAssignedPlan(id) {
      const me = await myId();
      if (!me) return;
      const { error } = await sb.from('assigned_plans').delete().eq('id', id).eq('athlete_id', me);
      if (error) throw error;
    },
    async listComments(athleteId, logId) {
      const { data, error } = await sb
        .from('workout_comments')
        .select('*, author:profiles!workout_comments_author_id_fkey(first_name, last_name, avatar_url)')
        .eq('athlete_id', athleteId)
        .eq('log_id', logId)
        .order('created_at');
      if (error) throw error;
      return (data ?? []).map(mapComment);
    },
    async addComment(athleteId, logId, body) {
      const me = await myId();
      if (!me) throw new Error('not signed in');
      const { data, error } = await sb
        .from('workout_comments')
        .insert({ athlete_id: athleteId, log_id: logId, author_id: me, body: body.trim() })
        .select('*, author:profiles!workout_comments_author_id_fkey(first_name, last_name, avatar_url)')
        .single();
      if (error) throw error;
      return mapComment(data);
    },
    async deleteComment(id) {
      const { error } = await sb.from('workout_comments').delete().eq('id', id);
      if (error) throw error;
    },
    async markCommentsRead(athleteId, logId) {
      await sb.rpc('mark_comments_read', { p_athlete: athleteId, p_log: logId });
    },
    async unreadComments() {
      const { data, error } = await sb.rpc('unread_comments');
      if (error) throw error;
      const out: Record<string, number> = {};
      for (const r of data ?? []) out[`${r.athlete_id}:${r.log_id}`] = Number(r.unread);
      return out;
    },
    async listTrainingVideos(athleteId, logId) {
      const { data, error } = await sb
        .from('training_videos')
        .select('*')
        .eq('athlete_id', athleteId)
        .eq('log_id', logId)
        .order('created_at');
      if (error) throw error;
      const rows = (data ?? []) as Row[];
      if (!rows.length) return [];
      const old = rows.filter((r) => !r.in_r2);
      const { data: signed } = old.length
        ? await sb.storage.from('training-videos').createSignedUrls(
            old.map((r) => r.storage_path),
            60 * 60,
          )
        : { data: [] };
      const storageUrl = new Map(old.map((r, i) => [r.storage_path as string, signed?.[i]?.signedUrl ?? '']));
      await r2.sign(rows.filter((r) => r.in_r2).map((r) => trainingRef(r.storage_path)));
      return rows.map(
        (r): TrainingVideo => ({
          id: r.id,
          athleteId: r.athlete_id,
          logId: r.log_id,
          url: r.in_r2 ? r2.url(trainingRef(r.storage_path)) : (storageUrl.get(r.storage_path) ?? ''),
          caption: r.caption,
          createdAt: r.created_at,
        }),
      );
    },
    async uploadTrainingVideo(athleteId, logId, uri, mimeType, file, onProgress) {
      const body = await step('čtení videa', readVideo(uri, file));
      const up = await step('příprava', r2.prepareUpload({ kind: 'training', mimeType, size: sizeOf(body), logId }));
      if (up) {
        // Cloudflare R2
        await step('R2', r2.put(up.url, body, mimeType, { onProgress }));
        await step('kontrola', r2.check([up.ref]));
        const { data, error } = await sb
          .from('training_videos')
          .insert({ athlete_id: athleteId, log_id: logId, storage_path: up.path, in_r2: true })
          .select('*')
          .single();
        if (error) {
          await r2.cleanup([up.ref]);
          throw error;
        }
        await r2.sign([up.ref]);
        return { id: data.id, athleteId, logId, url: r2.url(up.ref), caption: null, createdAt: data.created_at };
      }
      const path = `${athleteId}/${logId}-${Date.now()}.${extFromMime(mimeType, 'mp4')}`;
      const st = await sb.storage.from('training-videos').upload(path, body, { contentType: mimeType });
      if (st.error) throw new Error(`Supabase: ${st.error.message}`);
      const { data, error } = await sb
        .from('training_videos')
        .insert({ athlete_id: athleteId, log_id: logId, storage_path: path })
        .select('*')
        .single();
      if (error) {
        await sb.storage.from('training-videos').remove([path]);
        throw error;
      }
      const { data: s1 } = await sb.storage.from('training-videos').createSignedUrl(path, 60 * 60);
      return { id: data.id, athleteId, logId, url: s1?.signedUrl ?? '', caption: null, createdAt: data.created_at };
    },
    async deleteTrainingVideo(video) {
      const { data } = await sb.from('training_videos').select('storage_path, in_r2').eq('id', video.id).maybeSingle();
      const { error } = await sb.from('training_videos').delete().eq('id', video.id);
      if (error) throw error;
      if (data?.in_r2) await r2.cleanup([trainingRef(data.storage_path)]);
      else if (data?.storage_path) await sb.storage.from('training-videos').remove([data.storage_path]);
    },

    async acceptTerms(version) {
      const { error } = await sb.rpc('accept_terms', { p_version: version });
      if (error) throw error;
    },
    async fileAppeal(noticeId, body) {
      const { error } = await sb.rpc('file_appeal', { p_notice: noticeId, p_body: body });
      if (error) throw error;
    },
    async mfaEnroll() {
      // nedokončené zapnutí z minula by nové zablokovalo
      const { data: factors, error: listError } = await sb.auth.mfa.listFactors();
      if (listError) throw listError;
      for (const f of factors.all) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Zvedej', friendlyName: 'Správce' });
      if (error) throw error;
      return { id: data.id, secret: data.totp.secret, uri: data.totp.uri };
    },
    async mfaVerify(id, code) {
      let factorId = id;
      if (!factorId) {
        const { data, error } = await sb.auth.mfa.listFactors();
        if (error) throw error;
        factorId = data.totp[0]?.id ?? null;
        if (!factorId) throw new Error('not signed in');
      }
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) throw error;
    },
    async listAppeals(status) {
      const { data, error } = await sb.rpc('admin_list_appeals', { p_status: status === 'open' ? 'open' : null });
      if (error) throw error;
      const appeals: ModerationAppeal[] = (data ?? []).map((r: Row) => ({
        id: r.id,
        userId: r.user_id,
        userName: r.user_name ?? '',
        noticeKind: r.notice_kind,
        noticeReason: r.notice_reason,
        body: r.body,
        status: r.status,
        decision: r.decision,
        createdAt: r.created_at,
        userBanned: !!r.user_banned,
        videoUrl: r.video_url ?? null,
      }));
      await withAdminVideoUrls(appeals, () => true);
      return appeals;
    },
    async resolveAppeal(id, grant, decision) {
      const { error } = await sb.rpc('admin_resolve_appeal', { p_appeal: id, p_grant: grant, p_decision: decision || null });
      if (error) throw error;
    },
    async adminOverview() {
      const { data, error } = await sb.rpc('admin_overview');
      if (error) throw error;
      return data as AdminOverview;
    },
    async reportError(r) {
      const { error } = await sb.rpc('report_error', {
        p_message: r.message,
        p_stack: r.stack,
        p_screen: r.screen,
        p_app: r.app,
      });
      if (error) throw error;
    },

    async loadTraining(userId) {
      const { data, error } = await sb.from('user_training').select('data, updated_at').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      return data ? { data: data.data as TrainingData, rev: data.updated_at as string } : null;
    },
    async trainingRev(userId) {
      const { data, error } = await sb.from('user_training').select('updated_at').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      return (data?.updated_at as string | undefined) ?? null;
    },
    async saveTraining(userId, data, rev) {
      const row = { data, updated_at: new Date().toISOString() };
      if (rev === null) {
        const { data: made, error } = await sb
          .from('user_training')
          .insert({ user_id: userId, ...row })
          .select('updated_at')
          .single();
        if (error?.code === '23505') return null; // řádek mezitím založilo jiné zařízení
        if (error) throw error;
        return made.updated_at as string;
      }
      const { data: rows, error } = await sb
        .from('user_training')
        .update(row)
        .eq('user_id', userId)
        .eq('updated_at', rev)
        .select('updated_at');
      if (error) throw error;
      return (rows?.[0]?.updated_at as string | undefined) ?? null;
    },

    async fetchFeed(kind) {
      return (await fetchFeedCached(kind)).items;
    },
  };
}

/** Adresa, kam vedou odkazy z e-mailů (potvrzení, reset hesla): na webu aktuální aplikace včetně /zvedej/. */
function webRedirect(): string | undefined {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  return window.location.origin + (window.location.pathname.startsWith('/zvedej') ? '/zvedej/' : '/');
}
