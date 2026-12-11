/**
 * Demo mode only (VITE_DEMO=1): answers the admin API in the browser from sample data,
 * so the admin web can be shown without a backend. Changes last until the tab is closed.
 * Nothing here is part of the normal build.
 */
import fixtures from './fixtures.json';

export const DEMO_EMPLOYEE_ID = 'CGB1001';
const DEMO_PASSWORD = 'CgbDemo2026!';

type Json = Record<string, unknown>;
type Fixtures = typeof fixtures;
type Employee = Fixtures['employees'][number];
type Challenge = Fixtures['challenges'][number];
type Kudos = Fixtures['kudos'][number];
type Report = Omit<Fixtures['kudosReports'][number], 'resolvedAt' | 'commentId' | 'commentText'> & {
  resolvedAt: string | null;
  commentId: string | null;
  commentText: string | null;
};
type DemoDb = Omit<Fixtures, 'kudosReports'> & { kudosReports: Report[] };

const DAY = 86_400_000;

function qatarToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Qatar' }).format(new Date());
}

/** The sample data was taken on one day; move every date so it reads as recent. */
function shiftDates<T>(value: T, days: number): T {
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(Date.parse(`${value}T00:00:00Z`) + days * DAY)
        .toISOString()
        .slice(0, 10) as T;
    }
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      return new Date(Date.parse(value) + days * DAY).toISOString() as T;
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((v: unknown) => shiftDates(v, days)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shiftDates(v, days)])) as T;
  }
  return value;
}

const offset = Math.round(
  (Date.parse(`${qatarToday()}T00:00:00Z`) -
    Date.parse(`${fixtures.base.slice(0, 10)}T00:00:00Z`)) /
    DAY,
);
const db: DemoDb = shiftDates(structuredClone(fixtures) as DemoDb, offset);

const storage = {
  get(key: string) {
    try {
      return window.sessionStorage.getItem(`cgb.demo.${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value === null) window.sessionStorage.removeItem(`cgb.demo.${key}`);
      else window.sessionStorage.setItem(`cgb.demo.${key}`, value);
    } catch {
      /* private mode: the demo still works for this page view */
    }
  },
};

let signedIn = storage.get('signedIn') === '1';
let steppedUpUntil = 0;

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const problem = (status: number, code: string) => json(status, { status, code });
const ok = (body?: unknown) => (body === undefined ? json(204) : json(200, body));
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function audit(action: string, target: string | null = null) {
  const me = db.session.employee;
  db.audit.unshift({
    id: id(),
    action,
    target,
    actorEmployeeId: me.employeeId,
    actorName: me.fullName,
    occurredAt: now(),
  });
}

function challengeStatus(c: Pick<Challenge, 'startsOn' | 'endsOn'>) {
  const today = qatarToday();
  if (c.startsOn > today) return 'upcoming';
  return c.endsOn < today ? 'finished' : 'active';
}

function departmentsView() {
  return db.departments.map((d) => ({
    ...d,
    employeeCount: db.employees.filter((e) => e.departmentId === d.id).length,
  }));
}

function dashboard() {
  const today = db.days[db.days.length - 1];
  const weekAgo = Date.now() - 7 * DAY;
  return {
    employees: db.employees.length,
    accounts: db.employees.filter((e) => e.hasAccount).length,
    syncedToday: today?.people ?? 0,
    stepsToday: today?.steps ?? 0,
    flaggedDays: 2,
    activeChallenges: db.challenges.filter((c) => challengeStatus(c) === 'active').length,
    kudosThisWeek: db.kudos.filter((k) => !k.hiddenAt && Date.parse(k.createdAt) > weekAgo).length,
    openKudosReports: db.kudosReports.filter((r) => !r.resolvedAt).length,
    openSupportReports: db.support.filter((r) => !r.resolvedAt).length,
  };
}

const page = <T>(items: T[]) => ({ items, nextCursor: null });

/** Destructive actions ask for an authenticator code, as in the real site (any 6 digits here). */
function needsStepUp() {
  return Date.now() > steppedUpUntil;
}

function employeeRoutes(method: string, parts: string[], query: URLSearchParams, body: Json) {
  if (method === 'GET' && parts.length === 0) {
    const search = (query.get('search') ?? '').toLowerCase();
    const departmentId = query.get('departmentId') ?? '';
    const pageNo = Number(query.get('page') ?? 1);
    const size = Number(query.get('pageSize') ?? 20);
    const all = db.employees
      .filter((e) => !departmentId || e.departmentId === departmentId)
      .filter((e) =>
        [e.fullName, e.employeeId, e.workEmail].some((v) => v.toLowerCase().includes(search)),
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
    return ok({
      items: all.slice((pageNo - 1) * size, pageNo * size),
      page: pageNo,
      pageSize: size,
      totalCount: all.length,
    });
  }
  if (method === 'POST' && parts[0] === 'import') {
    audit('employee.import');
    return ok({ added: 0, skipped: db.employees.length, departmentsCreated: 0, errors: [] });
  }
  if (method === 'POST' && parts.length === 0) {
    const employeeId = String(body.employeeId ?? '').toUpperCase();
    if (db.employees.some((e) => e.employeeId === employeeId))
      return problem(409, 'employee_id_exists');
    const department = db.departments.find((d) => d.id === body.departmentId);
    if (!department) return problem(400, 'invalid_department');
    const employee: Employee = {
      id: id(),
      employeeId,
      fullName: String(body.fullName ?? ''),
      workEmail: String(body.workEmail ?? ''),
      departmentId: department.id,
      departmentName: department.name,
      createdAt: now(),
      hasAccount: false,
    };
    db.employees.push(employee);
    audit('employee.create', employee.id);
    return ok(employee);
  }
  const employee = db.employees.find((e) => e.id === parts[0]);
  if (!employee) return problem(404, 'employee_not_found');
  if (method === 'PATCH' && parts[1] === 'department') {
    const department = db.departments.find((d) => d.id === body.departmentId);
    if (!department) return problem(400, 'invalid_department');
    employee.departmentId = department.id;
    employee.departmentName = department.name;
    audit('employee.changeDepartment', employee.id);
    return ok(employee);
  }
  if (method === 'PATCH' && parts[1] === 'work-email') {
    if (needsStepUp()) return problem(403, 'stepUpRequired');
    const workEmail =
      typeof body.workEmail === 'string' && body.workEmail.trim()
        ? body.workEmail.trim().toLowerCase()
        : '';
    if (!workEmail && employee.hasAccount) return problem(400, 'work_email_required');
    if (workEmail && db.employees.some((e) => e !== employee && e.workEmail === workEmail)) {
      return problem(409, 'work_email_exists');
    }
    employee.workEmail = workEmail;
    audit('employee.changeWorkEmail', employee.id);
    return ok(employee);
  }
  if (method === 'PUT' && parts[1] === 'admin') {
    if (needsStepUp()) return problem(403, 'stepUpRequired');
    Object.assign(employee, { isAdmin: body.admin === true });
    audit('employee.setAdmin', employee.id);
    return ok(employee);
  }
  if (method === 'DELETE') {
    if (needsStepUp()) return problem(403, 'stepUpRequired');
    db.employees = db.employees.filter((e) => e !== employee);
    audit('employee.delete', employee.id);
    return ok();
  }
  return problem(404, 'not_found');
}

function departmentRoutes(method: string, parts: string[], body: Json) {
  if (method === 'GET') return ok(departmentsView());
  if (method === 'POST') {
    const name = String(body.name ?? '').trim();
    if (db.departments.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
      return problem(409, 'department_exists');
    }
    const department = { id: id(), name, employeeCount: 0, createdAt: now() };
    db.departments.push(department);
    audit('department.create', department.id);
    return ok(department);
  }
  if (method === 'DELETE') {
    const department = db.departments.find((d) => d.id === parts[0]);
    if (!department) return problem(404, 'department_not_found');
    if (db.employees.some((e) => e.departmentId === department.id)) {
      return problem(409, 'department_has_employees');
    }
    if (needsStepUp()) return problem(403, 'stepUpRequired');
    db.departments = db.departments.filter((d) => d !== department);
    audit('department.delete', department.id);
    return ok();
  }
  return problem(404, 'not_found');
}

/** The demo has no translator: typed text is used for both languages, as the API does without a key. */
function bothLanguages(body: Json) {
  const { title, ...rest } = body;
  return { ...rest, titleEn: String(title), titleAr: String(title) };
}

function challengeRoutes(method: string, parts: string[], body: Json) {
  const view = () =>
    db.challenges
      .map((c) => ({ ...c, status: challengeStatus(c) }))
      .sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  if (method === 'GET') return ok(view());
  if (method === 'POST' && parts.length === 0) {
    const challenge = {
      ...(bothLanguages(body) as unknown as Challenge),
      id: id(),
      participantCount: 0,
      settled: false,
    };
    challenge.status = challengeStatus(challenge);
    db.challenges.push(challenge);
    audit('challenge.create', challenge.id);
    return ok(challenge);
  }
  const challenge = db.challenges.find((c) => c.id === parts[0]);
  if (!challenge) return problem(404, 'notFound');
  if (method === 'PUT') {
    Object.assign(challenge, bothLanguages(body));
    challenge.status = challengeStatus(challenge);
    audit('challenge.update', challenge.id);
    return ok(challenge);
  }
  if (method === 'POST' && parts[1] === 'end') {
    challenge.endsOn = qatarToday();
    challenge.status = 'active';
    audit('challenge.end', challenge.id);
    return ok();
  }
  if (method === 'DELETE') {
    if (challenge.participantCount > 0) return problem(409, 'hasParticipants');
    if (needsStepUp()) return problem(403, 'stepUpRequired');
    db.challenges = db.challenges.filter((c) => c !== challenge);
    audit('challenge.delete', challenge.id);
    return ok();
  }
  return problem(404, 'not_found');
}

type DemoAnnouncement = {
  id: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  departmentIds: string[];
  pinned: boolean;
  sendPush: boolean;
  publishAt: string;
  visibleUntil: string;
  publishedAt: string | null;
  endedAt: string | null;
  recipientCount: number;
  readCount: number;
  createdAt: string;
};

const dayOffset = (days: number) =>
  new Date(Date.parse(`${qatarToday()}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

let announcements: DemoAnnouncement[] = [
  {
    id: id(),
    titleEn: 'Ramadan walking hours',
    titleAr: 'ساعات المشي في رمضان',
    bodyEn: 'Evening walks move to 8 PM, after iftar.',
    bodyAr: 'تنتقل مسيرات المساء إلى الساعة 8 مساءً بعد الإفطار.',
    departmentIds: [],
    pinned: true,
    sendPush: true,
    publishAt: new Date(Date.parse(`${dayOffset(3)}T06:00:00Z`)).toISOString(),
    visibleUntil: dayOffset(10),
    publishedAt: null,
    endedAt: null,
    recipientCount: 0,
    readCount: 0,
    createdAt: hoursAgo(5),
  },
  {
    id: id(),
    titleEn: 'Finance step-off results',
    titleAr: 'نتائج تحدي المالية',
    bodyEn: 'Thank you all for taking part. See the rankings in the app.',
    bodyAr: 'شكراً لمشاركتكم جميعاً. شاهدوا الترتيب في التطبيق.',
    departmentIds: db.departments.filter((d) => d.name === 'Finance').map((d) => d.id),
    pinned: false,
    sendPush: true,
    publishAt: hoursAgo(50),
    visibleUntil: dayOffset(4),
    publishedAt: hoursAgo(50),
    endedAt: null,
    recipientCount: 11,
    readCount: 9,
    createdAt: hoursAgo(50),
  },
  {
    id: id(),
    titleEn: 'App update: water reminders',
    titleAr: 'تحديث التطبيق: تذكير شرب الماء',
    bodyEn: 'Set your daily water goal and get gentle reminders.',
    bodyAr: 'حدد هدفك اليومي لشرب الماء واحصل على تذكيرات لطيفة.',
    departmentIds: [],
    pinned: true,
    sendPush: false,
    publishAt: hoursAgo(24 * 6),
    visibleUntil: dayOffset(-1),
    publishedAt: hoursAgo(24 * 6),
    endedAt: null,
    recipientCount: 84,
    readCount: 56,
    createdAt: hoursAgo(24 * 6),
  },
];

function announcementView(a: DemoAnnouncement) {
  const today = qatarToday();
  const status =
    a.endedAt || a.visibleUntil < today ? 'ended' : a.publishedAt ? 'live' : 'scheduled';
  return {
    id: a.id,
    titleEn: a.titleEn,
    titleAr: a.titleAr,
    bodyEn: a.bodyEn,
    bodyAr: a.bodyAr,
    departmentIds: a.departmentIds,
    pinned: a.pinned,
    sendPush: a.sendPush,
    publishAt: a.publishAt,
    visibleUntil: a.visibleUntil,
    publishedAt: a.publishedAt,
    recipientCount: a.recipientCount,
    readCount: a.readCount,
    createdAt: a.createdAt,
    status,
  };
}

function announcementRoutes(method: string, parts: string[], body: Json) {
  if (method === 'GET') {
    return ok(
      [...announcements]
        .sort((a, b) => b.publishAt.localeCompare(a.publishAt))
        .map(announcementView),
    );
  }
  if (method === 'POST' && parts.length === 0) {
    const departmentIds = (body.departmentIds as string[] | undefined) ?? [];
    const publishAt = (body.publishAt as string | null) ?? now();
    const sendNow = Date.parse(publishAt) <= Date.now();
    const audience = db.employees.filter(
      (e) => e.hasAccount && (departmentIds.length === 0 || departmentIds.includes(e.departmentId)),
    ).length;
    const created: DemoAnnouncement = {
      id: id(),
      titleEn: String(body.title),
      titleAr: String(body.title),
      bodyEn: String(body.body),
      bodyAr: String(body.body),
      departmentIds,
      pinned: Boolean(body.pinned),
      sendPush: Boolean(body.sendPush),
      publishAt,
      visibleUntil: String(body.visibleUntil),
      publishedAt: sendNow ? now() : null,
      endedAt: null,
      recipientCount: sendNow ? audience : 0,
      readCount: 0,
      createdAt: now(),
    };
    announcements.push(created);
    audit('announcement.create', created.id);
    return ok(announcementView(created));
  }
  const found = announcements.find((a) => a.id === parts[0]);
  if (!found) return problem(404, 'not_found');
  if (method === 'POST' && parts[1] === 'end') {
    found.endedAt = now();
    audit('announcement.end', found.id);
    return ok(announcementView(found));
  }
  if (method === 'DELETE') {
    if (needsStepUp()) return problem(403, 'stepUpRequired');
    announcements = announcements.filter((a) => a !== found);
    audit('announcement.delete', found.id);
    return ok();
  }
  return problem(404, 'not_found');
}

function kudosRoutes(method: string, parts: string[], query: URLSearchParams, body: Json) {
  if (parts[0] === 'reports') {
    if (method === 'GET') return ok(page(db.kudosReports.filter((r) => !r.resolvedAt)));
    const report = db.kudosReports.find((r) => r.id === parts[1]);
    if (!report) return problem(404, 'notFound');
    report.resolvedAt = now();
    syncReportCounts();
    audit('kudos.resolveReport', report.id);
    return ok();
  }
  if (method === 'GET') {
    const status = query.get('status');
    const items = db.kudos.filter((k: Kudos) =>
      status === 'hidden'
        ? !!k.hiddenAt
        : status === 'reported'
          ? k.openReports > 0 && !k.hiddenAt
          : true,
    );
    return ok(page(items));
  }
  const post = db.kudos.find((k) => k.id === parts[0]);
  if (!post) return problem(404, 'notFound');
  if (parts[1] === 'hide') {
    if (needsStepUp()) return problem(403, 'stepUpRequired');
    post.hiddenAt = now();
    post.hiddenReason = String(body.reason ?? '');
    resolveReportsFor(post.id);
    audit('kudos.hide', post.id);
    return ok();
  }
  if (parts[1] === 'restore') {
    post.hiddenAt = null;
    post.hiddenReason = null;
    audit('kudos.restore', post.id);
    return ok();
  }
  if (parts[1] === 'comments' && method === 'DELETE') {
    for (const r of db.kudosReports) if (r.commentId === parts[2]) r.resolvedAt = now();
    syncReportCounts();
    audit('kudos.hideComment', parts[2] ?? null);
    return ok();
  }
  return problem(404, 'not_found');
}

function resolveReportsFor(postId: string) {
  for (const r of db.kudosReports) if (r.postId === postId && !r.commentId) r.resolvedAt = now();
  syncReportCounts();
}

function syncReportCounts() {
  for (const k of db.kudos) {
    k.openReports = db.kudosReports.filter((r) => r.postId === k.id && !r.resolvedAt).length;
  }
}

function authRoutes(method: string, parts: string[], body: Json) {
  const route = parts.join('/');
  if (route === 'refresh') return signedIn ? ok(db.session) : problem(401, 'invalid_credentials');
  if (route === 'sign-in') {
    const valid =
      String(body.employeeId ?? '')
        .trim()
        .toUpperCase() === DEMO_EMPLOYEE_ID && body.password === DEMO_PASSWORD;
    return valid
      ? ok({ status: 'codeRequired', mfaTicket: 'demo' })
      : problem(401, 'invalid_credentials');
  }
  if (route === 'mfa/verify') {
    if (!/^\d{6}$/.test(String(body.code ?? '').trim())) return problem(400, 'wrongCode');
    signedIn = true;
    steppedUpUntil = Date.now() + 5 * 60_000;
    storage.set('signedIn', '1');
    return ok({ ...db.session, recoveryCodes: null });
  }
  if (route === 'step-up') {
    if (!/^\d{6}$/.test(String(body.code ?? '').trim())) return problem(400, 'wrongCode');
    steppedUpUntil = Date.now() + 5 * 60_000;
    return ok();
  }
  if (route === 'sign-out') {
    signedIn = false;
    storage.set('signedIn', null);
    return ok();
  }
  return problem(404, 'not_found');
}

function route(method: string, path: string, body: Json): Response {
  const url = new URL(path, 'https://demo.local');
  const parts = url.pathname.split('/').filter(Boolean);
  const query = url.searchParams;

  if (parts[0] === 'auth' && parts[1] === 'admin') return authRoutes(method, parts.slice(2), body);
  if (parts[0] === 'system')
    return ok({ ...db.system, serverTimeUtc: now(), qatarDate: qatarToday() });
  if (!signedIn) return problem(401, 'invalid_credentials');

  if (parts[0] === 'employees') return employeeRoutes(method, parts.slice(1), query, body);
  if (parts[0] === 'departments') return departmentRoutes(method, parts.slice(1), body);
  if (parts[0] !== 'admin') return problem(404, 'not_found');

  const [area, ...rest] = parts.slice(1);
  switch (area) {
    case 'dashboard':
      return rest[0] === 'trends'
        ? ok({ days: db.days.slice(-14), departments: db.departmentAverages })
        : ok(dashboard());
    case 'challenges':
      return challengeRoutes(method, rest, body);
    case 'announcements':
      return announcementRoutes(method, rest, body);
    case 'badges': {
      if (method === 'GET') return ok(db.badges);
      const badge = db.badges.find((b) => b.id === decodeURIComponent(rest[0] ?? ''));
      if (!badge) return problem(404, 'notFound');
      badge.isEnabled = Boolean(body.isEnabled);
      audit('badge.setEnabled', badge.id);
      return ok();
    }
    case 'kudos':
      return kudosRoutes(method, rest, query, body);
    case 'coin-settings':
      if (method === 'PUT') {
        Object.assign(db.coins, body);
        audit('coinSettings.update');
      }
      return ok(db.coins);
    case 'support': {
      if (method === 'GET') {
        const open = query.get('open') === 'true';
        return ok(page(db.support.filter((r) => !open || !r.resolvedAt)));
      }
      const report = db.support.find((r) => r.id === rest[1]);
      if (!report) return problem(404, 'notFound');
      report.resolvedAt = now();
      audit('support.resolve', report.id);
      return ok();
    }
    case 'audit':
      return ok(page(db.audit));
    default:
      return problem(404, 'not_found');
  }
}

/** Stands in for fetch: a short delay so loading states show, then the answer. */
export async function demoFetch(method: string, path: string, body?: BodyInit): Promise<Response> {
  await new Promise((resolve) => setTimeout(resolve, 180 + Math.random() * 220));
  const parsed = typeof body === 'string' ? (JSON.parse(body) as Json) : {};
  return route(method, path, parsed);
}
