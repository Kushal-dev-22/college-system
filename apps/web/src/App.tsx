import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { apiRequest, downloadCsv } from './api';
import { displayValue } from './format';

type Role = 'ADMIN' | 'FACULTY' | 'FINANCE' | 'STUDENT';
type SectionKey =
  | 'overview'
  | 'students'
  | 'admissions'
  | 'faculty'
  | 'academics'
  | 'assessments'
  | 'attendance'
  | 'results'
  | 'placements'
  | 'finance'
  | 'timetable'
  | 'alumni'
  | 'notifications'
  | 'reports';
type Row = Record<string, unknown>;

interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  studentId: string | null;
}

interface NavItem {
  key: SectionKey;
  label: string;
  icon: string;
  roles: Role[];
}

interface FieldOption {
  label: string;
  value: string;
}

interface FormField {
  name: string;
  label: string;
  type?: 'text' | 'email' | 'number' | 'date' | 'url' | 'select' | 'textarea';
  required?: boolean;
  placeholder?: string;
  options?: FieldOption[];
}

const allRoles: Role[] = ['ADMIN', 'FACULTY', 'FINANCE', 'STUDENT'];
const adminRoles: Role[] = ['ADMIN'];
const navigation: NavItem[] = [
  { key: 'overview', label: 'Overview', icon: '◫', roles: allRoles },
  { key: 'students', label: 'Students', icon: '◉', roles: allRoles },
  { key: 'admissions', label: 'Admissions', icon: '＋', roles: adminRoles },
  { key: 'faculty', label: 'Faculty', icon: '✳', roles: ['ADMIN', 'FACULTY'] },
  { key: 'academics', label: 'Academics', icon: '▤', roles: allRoles },
  { key: 'assessments', label: 'Assessments', icon: '◷', roles: ['ADMIN', 'FACULTY'] },
  { key: 'attendance', label: 'Attendance', icon: '✓', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'results', label: 'Results', icon: '▥', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'placements', label: 'Placements', icon: '↗', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'finance', label: 'Finance', icon: '◈', roles: ['ADMIN', 'FINANCE', 'STUDENT'] },
  { key: 'timetable', label: 'Timetable', icon: '▦', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'alumni', label: 'Alumni', icon: '◎', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'notifications', label: 'Notifications', icon: '◌', roles: allRoles },
  { key: 'reports', label: 'Reports', icon: '▧', roles: ['ADMIN', 'FACULTY', 'FINANCE'] }
];

const titles: Record<SectionKey, { title: string; subtitle: string }> = {
  overview: { title: 'Good morning', subtitle: 'Here is what is happening across your campus today.' },
  students: { title: 'Student directory', subtitle: 'Manage student profiles, programs and enrollment status.' },
  admissions: { title: 'Admissions', subtitle: 'Review applicants and convert accepted offers into student records.' },
  faculty: { title: 'Faculty', subtitle: 'Keep faculty profiles and department assignments up to date.' },
  academics: { title: 'Academic catalog', subtitle: 'Programs, courses, semesters and subject offerings.' },
  assessments: { title: 'Assessments', subtitle: 'Create assessments and record marks against configurable weights.' },
  attendance: { title: 'Attendance', subtitle: 'Record class attendance and review student participation.' },
  results: { title: 'Results', subtitle: 'Calculate, approve and publish student subject results.' },
  placements: { title: 'Placement opportunities', subtitle: 'Explore open roles, track applications and support student outcomes.' },
  finance: { title: 'Finance', subtitle: 'Manage student invoices and record payments.' },
  timetable: { title: 'Timetable', subtitle: 'View class schedules and coordinate rooms and faculty.' },
  alumni: { title: 'Alumni network', subtitle: 'Keep graduate profiles and career updates connected.' },
  notifications: { title: 'Notifications', subtitle: 'Campus announcements and personal updates.' },
  reports: { title: 'Reports', subtitle: 'Export operational data for review and reporting.' }
};

function isRecord(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function columnValue(row: Row, key: string): unknown {
  const paths = key.split('.');
  let value: unknown = row;
  for (const path of paths) value = isRecord(value) ? value[path] : undefined;
  return value;
}

function sectionFor(pathname: string): SectionKey {
  const segment = pathname.split('/').filter(Boolean)[0];
  return navigation.some((item) => item.key === segment) ? (segment as SectionKey) : 'overview';
}

function endpointFor(section: SectionKey): string | null {
  const endpoints: Partial<Record<SectionKey, string>> = {
    students: '/students',
    admissions: '/admissions',
    faculty: '/faculty',
    academics: '/academic/catalog',
    assessments: '/assessments',
    attendance: '/attendance',
    results: '/results',
    placements: '/placements',
    finance: '/finance/invoices',
    timetable: '/timetable',
    alumni: '/alumni',
    notifications: '/notifications'
  };
  return endpoints[section] ?? null;
}

function columnsFor(section: SectionKey): Array<{ key: string; label: string }> {
  const columns: Record<SectionKey, Array<{ key: string; label: string }>> = {
    overview: [],
    students: [
      { key: 'registerNo', label: 'Student ID' },
      { key: 'firstName', label: 'First name' },
      { key: 'lastName', label: 'Last name' },
      { key: 'program.name', label: 'Program' },
      { key: 'email', label: 'Email' },
      { key: 'status', label: 'Status' }
    ],
    admissions: [
      { key: 'applicationNo', label: 'Application' },
      { key: 'firstName', label: 'First name' },
      { key: 'lastName', label: 'Last name' },
      { key: 'program.name', label: 'Program' },
      { key: 'submittedAt', label: 'Applied' },
      { key: 'status', label: 'Status' }
    ],
    faculty: [
      { key: 'employeeNo', label: 'Employee ID' },
      { key: 'firstName', label: 'First name' },
      { key: 'lastName', label: 'Last name' },
      { key: 'department', label: 'Department' },
      { key: 'email', label: 'Email' },
      { key: 'title', label: 'Title' }
    ],
    academics: [
      { key: 'subject.code', label: 'Subject code' },
      { key: 'subject.name', label: 'Subject' },
      { key: 'course.name', label: 'Course' },
      { key: 'semester.name', label: 'Semester' },
      { key: 'semester.academicYear', label: 'Academic year' },
      { key: 'subject.credits', label: 'Credits' }
    ],
    assessments: [
      { key: 'title', label: 'Assessment' },
      { key: 'courseSemesterSubject.subject.name', label: 'Subject' },
      { key: 'type', label: 'Type' },
      { key: 'weightPercent', label: 'Weight %' },
      { key: 'maxMarks', label: 'Maximum marks' },
      { key: '_count.scores', label: 'Scores entered' }
    ],
    attendance: [
      { key: 'sessionDate', label: 'Date' },
      { key: 'subject', label: 'Subject' },
      { key: 'registerNo', label: 'Student ID' },
      { key: 'student', label: 'Student' },
      { key: 'status', label: 'Attendance' },
      { key: 'topic', label: 'Class topic' }
    ],
    results: [
      { key: 'student.registerNo', label: 'Student ID' },
      { key: 'student.firstName', label: 'First name' },
      { key: 'courseSemesterSubject.subject.name', label: 'Subject' },
      { key: 'percentage', label: 'Percentage' },
      { key: 'grade', label: 'Grade' },
      { key: 'state', label: 'State' }
    ],
    placements: [
      { key: 'title', label: 'Opportunity' },
      { key: 'employer', label: 'Employer' },
      { key: 'location', label: 'Location' },
      { key: 'type', label: 'Type' },
      { key: 'applicationDeadline', label: 'Deadline' },
      { key: '_count.applications', label: 'Applicants' }
    ],
    finance: [
      { key: 'invoiceNo', label: 'Invoice' },
      { key: 'student.registerNo', label: 'Student ID' },
      { key: 'student.firstName', label: 'Student' },
      { key: 'description', label: 'Description' },
      { key: 'amount', label: 'Amount' },
      { key: 'status', label: 'Status' },
      { key: 'dueAt', label: 'Due date' }
    ],
    timetable: [
      { key: 'weekday', label: 'Weekday' },
      { key: 'startsAt', label: 'Starts' },
      { key: 'endsAt', label: 'Ends' },
      { key: 'courseSemesterSubject.subject.name', label: 'Subject' },
      { key: 'courseSemesterSubject.course.name', label: 'Course' },
      { key: 'room', label: 'Room' },
      { key: 'faculty.firstName', label: 'Faculty' }
    ],
    alumni: [
      { key: 'student.registerNo', label: 'Student ID' },
      { key: 'student.firstName', label: 'First name' },
      { key: 'student.lastName', label: 'Last name' },
      { key: 'graduationYear', label: 'Graduated' },
      { key: 'currentEmployer', label: 'Employer' },
      { key: 'currentRole', label: 'Role' }
    ],
    notifications: [
      { key: 'title', label: 'Announcement' },
      { key: 'category', label: 'Category' },
      { key: 'body', label: 'Message' },
      { key: 'createdAt', label: 'Received' },
      { key: 'readAt', label: 'Read' }
    ],
    reports: []
  };
  return columns[section];
}

async function loadRows(section: SectionKey): Promise<Row[]> {
  const endpoint = endpointFor(section);
  if (!endpoint) return [];
  const response = await apiRequest<unknown>(endpoint);
  if (section === 'academics' && isRecord(response)) return asRows(response.courseSubjects);
  if (section === 'attendance') {
    return asRows(response).flatMap((session) => {
      const nested = isRecord(session.courseSemesterSubject) ? session.courseSemesterSubject : {};
      const subject = isRecord(nested.subject) ? nested.subject.name : undefined;
      return asRows(session.records).map((record) => ({
        ...record,
        sessionDate: session.sessionDate,
        subject,
        topic: session.topic
      }));
    });
  }
  return asRows(response);
}

function LoginPage({ onLogin }: { onLogin: (user: User, token: string) => void }) {
  const [email, setEmail] = useState('admin@college.local');
  const [password, setPassword] = useState('CollegeDemo!2025');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await apiRequest<{ accessToken: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      onLogin(result.user, result.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <section className="login-brand">
        <div className="brand-lockup"><span className="brand-mark">C</span><span>CampusFlow</span></div>
        <div className="login-message">
          <span className="eyebrow light">One campus. One clear view.</span>
          <h1>Make every part of campus work better together.</h1>
          <p>Student records, academics, placements and operations in one thoughtful workspace.</p>
        </div>
        <div className="login-foot"><span>COLLEGE OPERATIONS PLATFORM</span><span>01 — 14</span></div>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <div className="mobile-brand"><span className="brand-mark">C</span> CampusFlow</div>
          <span className="eyebrow">WELCOME BACK</span>
          <h2>Sign in to your campus</h2>
          <p className="muted">Use your institutional account to continue.</p>
          <form onSubmit={submit} className="login-form">
            <label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
            {error && <div className="form-error">{error}</div>}
            <button className="button button-primary full-width" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <span>→</span></button>
          </form>
          <div className="demo-hint"><span className="hint-icon">i</span><span>Local demo: <strong>admin@college.local</strong><br />Password: <strong>CollegeDemo!2025</strong></span></div>
        </div>
        <div className="login-bottom">Secure access for students, faculty and staff.</div>
      </section>
    </main>
  );
}

function Dashboard({ user }: { user: User }) {
  const [summary, setSummary] = useState<Row | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<unknown>('/dashboard/summary')
      .then((result) => setSummary(isRecord(result) ? result : {}))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Dashboard is unavailable'));
  }, []);

  const programs = asRows(summary?.programs);
  const jobs = asRows(summary?.upcomingOpportunities);
  const attendanceRate = typeof summary?.attendanceRate === 'number' ? summary.attendanceRate : null;
  const cards = [
    { label: user.role === 'STUDENT' ? 'My student record' : 'Total students', value: summary?.students ?? '—', delta: 'Across active programs', icon: '◉', color: 'blue' },
    { label: 'Pending admissions', value: summary?.pendingAdmissions ?? '—', delta: 'Awaiting review', icon: '＋', color: 'violet' },
    { label: 'Open placements', value: summary?.openOpportunities ?? '—', delta: 'Opportunities accepting applications', icon: '↗', color: 'green' },
    { label: 'Attendance rate', value: attendanceRate == null ? '—' : `${attendanceRate}%`, delta: 'Based on recorded classes', icon: '✓', color: 'amber' }
  ];
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).format(new Date()).toUpperCase();

  return (
    <div className="dashboard-content">
      {error && <div className="inline-error">{error}</div>}
      <div className="welcome-strip">
        <div><span className="eyebrow light">{dateLabel}</span><h2>A good day to move things forward, {user.name.split(' ')[0]}.</h2><p>Your campus at a glance, with the work that needs your attention.</p></div>
        <div className="welcome-art" aria-hidden="true"><div className="art-sun" /><div className="art-building"><i /><i /><i /><i /><i /><i /></div><div className="art-ground" /></div>
      </div>
      <div className="metric-grid">
        {cards.map((card) => <article className="metric-card" key={card.label}><div className={`metric-icon ${card.color}`}>{card.icon}</div><span className="metric-label">{card.label}</span><strong className="metric-value">{displayValue(card.value)}</strong><span className="metric-note">{card.delta}</span></article>)}
      </div>
      <div className="dashboard-grid">
        <section className="panel enrollment-panel">
          <div className="panel-heading"><div><span className="eyebrow">ENROLLMENT</span><h3>Students by program</h3></div><Link to="/academics" className="text-link">View academics <span>→</span></Link></div>
          <div className="chart-wrap">
            {programs.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={programs} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0f5" /><XAxis dataKey="code" axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#8b94a5', fontSize: 11 }} /><Tooltip cursor={{ fill: '#f5f7fb' }} /><Bar dataKey="students" fill="#4667dc" radius={[6, 6, 0, 0]} maxBarSize={42} /></BarChart></ResponsiveContainer> : <EmptyState title="No program data yet" text="Add academic programs and student records to populate this chart." />}
          </div>
          <div className="chart-legend"><span><i className="legend-dot blue-dot" /> Enrolled students</span><span className="chart-period">CURRENT ACADEMIC YEAR</span></div>
        </section>
        <section className="panel opportunity-panel">
          <div className="panel-heading"><div><span className="eyebrow">CAREER BOARD</span><h3>Upcoming opportunities</h3></div><Link to="/placements" className="icon-link" aria-label="View placements">↗</Link></div>
          {jobs.length ? <div className="opportunity-list">{jobs.map((job) => <div className="opportunity-item" key={String(job.id)}><div className="company-avatar">{displayValue(job.employer).slice(0, 1)}</div><div className="opportunity-copy"><strong>{displayValue(job.title)}</strong><span>{displayValue(job.employer)} <i>·</i> {displayValue(job.type)}</span></div><span className="deadline">{new Date(String(job.applicationDeadline)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div>)}</div> : <EmptyState title="No open opportunities" text="New placement opportunities will appear here." />}
          <Link to="/placements" className="panel-footer-link">Explore the career board <span>→</span></Link>
        </section>
        <section className="panel attendance-panel">
          <div className="panel-heading"><div><span className="eyebrow">CAMPUS PULSE</span><h3>Attendance trend</h3></div><span className="period-pill">This term</span></div>
          <div className="attendance-display"><div className="attendance-ring" style={{ background: `conic-gradient(#44a88b ${attendanceRate ?? 0}%, #edf1f4 0)` }}><div>{attendanceRate == null ? '—' : `${attendanceRate}%`}</div></div><div><strong>Campus participation</strong><span>Calculated from recorded present and late attendance entries.</span></div></div>
          <div className="attendance-summary"><div><strong>{attendanceRate == null ? '—' : `${attendanceRate}%`}</strong><span>overall participation</span></div><Link to="/attendance" className="text-link">Attendance log <span>→</span></Link></div>
        </section>
        <section className="panel quick-panel">
          <div className="panel-heading"><div><span className="eyebrow">QUICK ACCESS</span><h3>Go to a workspace</h3></div></div>
          <div className="quick-links">
            {navigation.filter((item) => item.key !== 'overview' && item.roles.includes(user.role)).slice(0, 6).map((item) => <Link key={item.key} to={`/${item.key}`} className="quick-link"><span className="quick-icon">{item.icon}</span><span>{item.label}</span><span className="quick-arrow">↗</span></Link>)}
          </div>
          {isRecord(summary?.outstanding) && <div className="finance-callout"><span className="finance-callout-icon">◈</span><div><span>Outstanding invoices</span><strong>{displayValue(summary.outstanding.amount)}</strong></div><Link to="/finance">Review →</Link></div>}
        </section>
      </div>
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-mark">⌁</div><strong>{title}</strong><span>{text}</span></div>;
}

function DataTable({
  rows,
  columns,
  section,
  user,
  onRefresh
}: {
  rows: Row[];
  columns: Array<{ key: string; label: string }>;
  section: SectionKey;
  user: User;
  onRefresh: () => void;
}) {
  const [rowError, setRowError] = useState('');
  const [busyId, setBusyId] = useState('');

  async function action(row: Row, operation: string) {
    const id = String(row.id ?? '');
    setBusyId(id);
    setRowError('');
    try {
      if (operation === 'offer') {
        await apiRequest(`/admissions/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'OFFERED' }) });
      } else if (operation === 'reject') {
        await apiRequest(`/admissions/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'REJECTED' }) });
      } else if (operation === 'enroll') {
        await apiRequest(`/admissions/${id}/enroll`, { method: 'POST', body: '{}' });
      } else if (operation === 'approve' || operation === 'publish') {
        await apiRequest(`/results/${id}/${operation}`, { method: 'POST', body: '{}' });
      } else if (operation === 'apply') {
        await apiRequest(`/placements/${id}/apply`, { method: 'POST', body: '{}' });
      } else if (operation === 'score') {
        const studentId = window.prompt('Student record ID');
        if (!studentId) return;
        const marks = window.prompt('Marks achieved');
        if (marks === null || !Number.isFinite(Number(marks))) return;
        await apiRequest(`/assessments/${id}/scores`, {
          method: 'POST',
          body: JSON.stringify({ studentId, marks: Number(marks) })
        });
      } else if (operation === 'register') {
        await apiRequest('/academic/registrations', {
          method: 'POST',
          body: JSON.stringify({ courseSemesterSubjectId: id })
        });
      } else if (operation === 'enroll-subject') {
        const studentId = window.prompt('Student record ID');
        if (!studentId) return;
        const semester = isRecord(row.semester) ? row.semester : {};
        await apiRequest('/academic/enrollments', {
          method: 'POST',
          body: JSON.stringify({ studentId, semesterId: semester.id })
        });
      } else if (operation === 'read') {
        await apiRequest(`/notifications/${id}/read`, { method: 'POST', body: '{}' });
      } else if (operation === 'payment') {
        const amount = window.prompt('Payment amount');
        if (!amount) return;
        await apiRequest(`/finance/invoices/${id}/payments`, {
          method: 'POST',
          body: JSON.stringify({ amount: Number(amount), method: 'Cash' })
        });
      }
      onRefresh();
    } catch (reason) {
      setRowError(reason instanceof Error ? reason.message : 'Action failed');
    } finally {
      setBusyId('');
    }
  }

  function actionsFor(row: Row): Array<{ label: string; action: string }> {
    const status = String(row.status ?? row.state ?? '');
    if (section === 'admissions') {
      if (status === 'OFFERED') return [{ label: 'Enroll', action: 'enroll' }];
      if (status !== 'REJECTED' && status !== 'ENROLLED') return [{ label: 'Offer', action: 'offer' }, { label: 'Reject', action: 'reject' }];
    }
    if (section === 'academics' && user.role === 'STUDENT') return [{ label: 'Register', action: 'register' }];
    if (section === 'academics' && user.role === 'ADMIN') return [{ label: 'Enroll student', action: 'enroll-subject' }];
    if (section === 'assessments') return [{ label: 'Enter marks', action: 'score' }];
    if (section === 'results') {
      if (status === 'DRAFT' && user.role === 'ADMIN') return [{ label: 'Approve', action: 'approve' }];
      if (status === 'APPROVED' && user.role === 'ADMIN') return [{ label: 'Publish', action: 'publish' }];
    }
    if (section === 'placements' && user.role === 'STUDENT') return [{ label: 'Apply', action: 'apply' }];
    if (section === 'finance' && user.role !== 'STUDENT' && status !== 'PAID' && status !== 'CANCELLED') {
      return [{ label: 'Record payment', action: 'payment' }];
    }
    if (section === 'notifications' && !row.readAt) return [{ label: 'Mark read', action: 'read' }];
    return [];
  }

  return (
    <>
      {rowError && <div className="inline-error">{rowError}</div>}
      <div className="table-scroll">
        <table className="data-table">
          <thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}<th className="actions-heading">Actions</th></tr></thead>
          <tbody>
            {rows.map((row, index) => {
              const id = String(row.id ?? index);
              const rowActions = actionsFor(row);
              return <tr key={id}>{columns.map((column) => <td key={column.key}>{column.key === 'status' || column.key === 'state' ? <span className={`status-pill status-${String(columnValue(row, column.key)).toLowerCase()}`}>{displayValue(columnValue(row, column.key))}</span> : <span>{displayValue(columnValue(row, column.key))}</span>}</td>)}<td>{rowActions.length ? <div className="row-actions">{rowActions.map((item) => <button key={item.action} type="button" className="row-action" disabled={busyId === id} onClick={() => void action(row, item.action)}>{busyId === id ? 'Working…' : item.label}</button>)}</div> : <span className="no-action">—</span>}</td></tr>;
            })}
          </tbody>
        </table>
        {!rows.length && <EmptyState title="Nothing here just yet" text="Records will appear here when they are added to the system." />}
      </div>
      <div className="table-foot"><span>{rows.length} {rows.length === 1 ? 'record' : 'records'}</span><span>Synced with your campus workspace</span></div>
    </>
  );
}

function fieldDefinitions(section: SectionKey, catalog: Row | null, role: Role): FormField[] {
  const programs = asRows(catalog?.programs).map((item) => ({ label: `${displayValue(item.code)} — ${displayValue(item.name)}`, value: String(item.id) }));
  const courses = asRows(catalog?.programs).flatMap((program) => asRows(program.courses)).map((item) => ({ label: `${displayValue(item.code)} — ${displayValue(item.name)}`, value: String(item.id) }));
  const semesters = asRows(catalog?.programs).flatMap((program) => asRows(program.semesters)).map((item) => ({ label: `${displayValue(item.name)} — ${displayValue(item.academicYear)}`, value: String(item.id) }));
  const subjects = asRows(catalog?.subjects).map((item) => ({ label: `${displayValue(item.code)} — ${displayValue(item.name)}`, value: String(item.id) }));
  const courseSubjects = asRows(catalog?.courseSubjects).map((item) => {
    const subject = isRecord(item.subject) ? item.subject : {};
    const course = isRecord(item.course) ? item.course : {};
    const semester = isRecord(item.semester) ? item.semester : {};
    return { label: `${displayValue(subject.code)} — ${displayValue(subject.name)} / ${displayValue(course.code)} / ${displayValue(semester.name)}`, value: String(item.id) };
  });
  const fields: Partial<Record<SectionKey, FormField[]>> = {
    students: [
      { name: 'registerNo', label: 'Student ID', required: true },
      { name: 'firstName', label: 'First name', required: true },
      { name: 'lastName', label: 'Last name', required: true },
      { name: 'email', label: 'Email address', type: 'email', required: true },
      { name: 'phone', label: 'Phone' },
      { name: 'admissionYear', label: 'Admission year', type: 'number', required: true },
      { name: 'programId', label: 'Program', type: 'select', required: true, options: programs },
      { name: 'dateOfBirth', label: 'Date of birth', type: 'date' }
    ],
    admissions: [
      { name: 'firstName', label: 'First name', required: true },
      { name: 'lastName', label: 'Last name', required: true },
      { name: 'email', label: 'Email address', type: 'email', required: true },
      { name: 'phone', label: 'Phone' },
      { name: 'programId', label: 'Program', type: 'select', required: true, options: programs }
    ],
    faculty: [
      { name: 'employeeNo', label: 'Employee ID', required: true },
      { name: 'firstName', label: 'First name', required: true },
      { name: 'lastName', label: 'Last name', required: true },
      { name: 'email', label: 'Email address', type: 'email', required: true },
      { name: 'department', label: 'Department', required: true },
      { name: 'title', label: 'Job title' }
    ],
    assessments: [
      { name: 'courseSemesterSubjectId', label: 'Subject offering', type: 'select', required: true, options: courseSubjects },
      { name: 'title', label: 'Assessment name', required: true },
      { name: 'type', label: 'Assessment type', type: 'select', required: true, options: [{ label: 'Internal', value: 'INTERNAL' }, { label: 'External', value: 'EXTERNAL' }] },
      { name: 'weightPercent', label: 'Weight (%)', type: 'number', required: true },
      { name: 'maxMarks', label: 'Maximum marks', type: 'number', required: true },
      { name: 'passMarks', label: 'Pass marks', type: 'number', required: true },
      { name: 'dueAt', label: 'Due date', type: 'date' }
    ],
    attendance: [
      { name: 'courseSemesterSubjectId', label: 'Subject offering', type: 'select', required: true, options: courseSubjects },
      { name: 'sessionDate', label: 'Class date', type: 'date', required: true },
      { name: 'topic', label: 'Class topic' },
      { name: 'studentIds', label: 'Student record IDs (comma-separated)', required: true, placeholder: 'Paste student IDs from the directory' },
      { name: 'status', label: 'Attendance status for these students', type: 'select', required: true, options: ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].map((value) => ({ label: displayValue(value), value })) }
    ],
    placements: [
      { name: 'title', label: 'Role title', required: true },
      { name: 'employer', label: 'Employer', required: true },
      { name: 'location', label: 'Location', required: true },
      { name: 'type', label: 'Opportunity type', type: 'select', required: true, options: ['FULL_TIME', 'INTERNSHIP', 'APPRENTICESHIP', 'OTHER'].map((value) => ({ label: displayValue(value), value })) },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'applicationDeadline', label: 'Application deadline', type: 'date', required: true },
      { name: 'applicationUrl', label: 'Application URL', type: 'url' }
    ],
    finance: [
      { name: 'studentId', label: 'Student record ID', required: true, placeholder: 'Copy from the Students directory' },
      { name: 'description', label: 'Invoice description', required: true },
      { name: 'amount', label: 'Amount', type: 'number', required: true },
      { name: 'dueAt', label: 'Due date', type: 'date', required: true }
    ],
    timetable: [
      { name: 'courseSemesterSubjectId', label: 'Subject offering', type: 'select', required: true, options: courseSubjects },
      { name: 'weekday', label: 'Weekday (0 = Sun, 6 = Sat)', type: 'number', required: true },
      { name: 'startsAt', label: 'Start time', type: 'text', required: true, placeholder: '09:00' },
      { name: 'endsAt', label: 'End time', type: 'text', required: true, placeholder: '10:00' },
      { name: 'room', label: 'Room' },
      { name: 'facultyId', label: 'Faculty record ID' }
    ],
    alumni: [
      ...(role === 'ADMIN' ? [{ name: 'studentId', label: 'Student record ID', required: true }] : []),
      { name: 'graduationYear', label: 'Graduation year', type: 'number', required: true },
      { name: 'currentEmployer', label: 'Current employer' },
      { name: 'currentRole', label: 'Current role' },
      { name: 'linkedInUrl', label: 'LinkedIn profile', type: 'url' }
    ],
    notifications: [
      { name: 'userId', label: 'User ID (leave blank for campus-wide announcement)' },
      { name: 'title', label: 'Title', required: true },
      { name: 'body', label: 'Message', type: 'textarea', required: true },
      { name: 'category', label: 'Category', required: true }
    ],
    academics: [
      { name: 'recordType', label: 'What would you like to add?', type: 'select', required: true, options: [
        { label: 'Program', value: 'program' },
        { label: 'Course', value: 'course' },
        { label: 'Semester', value: 'semester' },
        { label: 'Subject', value: 'subject' },
        { label: 'Course subject offering', value: 'offering' },
        { label: 'Result policy', value: 'policy' }
      ] },
      { name: 'code', label: 'Code', required: true },
      { name: 'name', label: 'Name', required: true },
      { name: 'department', label: 'Department', required: true },
      { name: 'durationYears', label: 'Program duration (years)', type: 'number', required: true },
      { name: 'credits', label: 'Credits', type: 'number', required: true },
      { name: 'programId', label: 'Program', type: 'select', required: true, options: programs },
      { name: 'number', label: 'Semester number', type: 'number', required: true },
      { name: 'academicYear', label: 'Academic year', required: true, placeholder: '2026-27' },
      { name: 'courseId', label: 'Course', type: 'select', required: true, options: courses },
      { name: 'semesterId', label: 'Semester', type: 'select', required: true, options: semesters },
      { name: 'subjectId', label: 'Subject', type: 'select', required: true, options: subjects },
      { name: 'passPercentage', label: 'Pass percentage', type: 'number', required: true },
      { name: 'decimalPlaces', label: 'Decimal places (0–4)', type: 'number', required: true },
      { name: 'roundingMode', label: 'Rounding mode', type: 'select', required: true, options: ['HALF_UP', 'FLOOR', 'CEIL', 'TRUNC'].map((value) => ({ label: displayValue(value), value })) },
      { name: 'gradeBands', label: 'Grade bands (JSON array)', type: 'textarea', required: true, placeholder: '[{"minimumPercent":0,"maximumPercent":49.99,"grade":"F"},{"minimumPercent":50,"maximumPercent":100,"grade":"P"}]' }
    ]
  };
  return fields[section] ?? [];
}

function CreateDialog({
  section,
  catalog,
  role,
  onClose,
  onCreate
}: {
  section: SectionKey;
  catalog: Row | null;
  role: Role;
  onClose: () => void;
  onCreate: (values: Record<string, string>) => Promise<void>;
}) {
  const fields = fieldDefinitions(section, catalog, role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recordType, setRecordType] = useState('program');
  const academicFields: Record<string, string[]> = {
    program: ['recordType', 'code', 'name', 'department', 'durationYears'],
    course: ['recordType', 'code', 'name', 'credits', 'programId'],
    semester: ['recordType', 'name', 'number', 'academicYear', 'programId'],
    subject: ['recordType', 'code', 'name', 'credits'],
    offering: ['recordType', 'courseId', 'semesterId', 'subjectId'],
    policy: ['recordType', 'programId', 'passPercentage', 'decimalPlaces', 'roundingMode', 'gradeBands']
  };
  const visibleFields = section === 'academics'
    ? fields.filter((field) => academicFields[recordType].includes(field.name))
    : fields;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const formData = new FormData(event.currentTarget);
    const values: Record<string, string> = {};
    for (const field of visibleFields) {
      const value = String(formData.get(field.name) ?? '').trim();
      if (value) values[field.name] = value;
    }
    try {
      await onCreate(values);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this record');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-title">
        <div className="dialog-heading"><div><span className="eyebrow">NEW RECORD</span><h2 id="create-title">{section === 'academics' ? 'Add to academic catalog' : `Add ${titles[section].title.toLowerCase()}`}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button></div>
        <form className="dialog-form" onSubmit={(event) => void submit(event)}>
          <div className="field-grid">
            {visibleFields.map((field) => <label className={field.type === 'textarea' ? 'field-span' : ''} key={field.name}>{field.label}{field.type === 'select' ? <select name={field.name} required={field.required} value={field.name === 'recordType' ? recordType : undefined} onChange={(event) => field.name === 'recordType' && setRecordType(event.target.value)}><option value="">Choose one</option>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : field.type === 'textarea' ? <textarea name={field.name} required={field.required} rows={4} placeholder={field.placeholder} /> : <input name={field.name} type={field.type ?? 'text'} required={field.required} placeholder={field.placeholder} step={field.type === 'number' ? 'any' : undefined} />}</label>)}
          </div>
          {section === 'attendance' && <p className="form-note">Each listed student will receive the chosen status for this class. For mixed attendance, record separate sessions by status.</p>}
          {error && <div className="form-error">{error}</div>}
          <div className="dialog-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Save record'} <span>→</span></button></div>
        </form>
      </section>
    </div>
  );
}

function ReportsView({ onError }: { onError: (message: string) => void }) {
  const [busy, setBusy] = useState('');
  async function download(path: string, name: string) {
    setBusy(name);
    onError('');
    try {
      await downloadCsv(`/reports/${path}`, name);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : 'Report download failed');
    } finally {
      setBusy('');
    }
  }
  const reports = [
    { title: 'Student directory', description: 'Student IDs, program, status and admission year.', path: 'students.csv', name: 'students.csv', icon: '◉' },
    { title: 'Attendance register', description: 'Class sessions and individual attendance records.', path: 'attendance.csv', name: 'attendance.csv', icon: '✓' },
    { title: 'Published results', description: 'Final subject marks, percentage and grade.', path: 'results.csv', name: 'results.csv', icon: '▥' }
  ];
  return <div className="report-grid">{reports.map((report) => <article className="report-card" key={report.path}><div className="report-icon">{report.icon}</div><span className="eyebrow">CSV EXPORT</span><h3>{report.title}</h3><p>{report.description}</p><button className="button button-outline" disabled={busy === report.name} onClick={() => void download(report.path, report.name)}>{busy === report.name ? 'Preparing…' : 'Download report'} <span>↓</span></button></article>)}</div>;
}

function Workspace({ user, onLogout }: { user: User; onLogout: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const section = sectionFor(location.pathname);
  const sectionAllowed = navigation.some((item) => item.key === section && item.roles.includes(user.role));
  const [rows, setRows] = useState<Row[]>([]);
  const [catalog, setCatalog] = useState<Row | null>(null);
  const [query, setQuery] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh(nextSection = section) {
    if (nextSection === 'overview' || nextSection === 'reports') return;
    setLoading(true);
    setLoadError('');
    try {
      setRows(await loadRows(nextSection));
    } catch (reason) {
      setLoadError(reason instanceof Error ? reason.message : 'Could not load this workspace');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!sectionAllowed) return;
    setQuery('');
    setMobileNav(false);
    void refresh(section);
  }, [section, sectionAllowed]);

  useEffect(() => {
    apiRequest<unknown>('/academic/catalog')
      .then((result) => setCatalog(isRecord(result) ? result : null))
      .catch(() => setCatalog(null));
  }, []);

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(needle));
  }, [rows, query]);
  const page = titles[section];
  const canCreate = ['students', 'admissions', 'faculty', 'academics', 'assessments', 'attendance', 'placements', 'finance', 'timetable', 'alumni', 'notifications'].includes(section)
    && (section !== 'academics' || user.role === 'ADMIN')
    && (section !== 'admissions' || user.role === 'ADMIN')
    && (section !== 'students' || user.role === 'ADMIN')
    && (section !== 'faculty' || user.role === 'ADMIN')
    && (section !== 'assessments' || user.role === 'ADMIN' || user.role === 'FACULTY')
    && (section !== 'attendance' || user.role === 'ADMIN' || user.role === 'FACULTY')
    && (section !== 'placements' || user.role === 'ADMIN')
    && (section !== 'finance' || user.role === 'ADMIN' || user.role === 'FINANCE')
    && (section !== 'timetable' || user.role === 'ADMIN' || user.role === 'FACULTY')
    && (section !== 'alumni' || user.role === 'ADMIN' || user.role === 'STUDENT')
    && (section !== 'notifications' || user.role === 'ADMIN');
  const actionTitle: Partial<Record<SectionKey, string>> = {
    students: 'Add student',
    admissions: 'Add applicant',
    faculty: 'Add faculty',
    assessments: 'Create assessment',
    attendance: 'Record attendance',
    placements: 'Add opportunity',
    finance: 'Create invoice',
    timetable: 'Add class',
    alumni: 'Add alumni profile',
    notifications: 'New announcement',
    academics: 'Add catalog record'
  };

  function navigateTo(key: SectionKey) {
    navigate(key === 'overview' ? '/' : `/${key}`);
    setMobileNav(false);
  }

  async function createRecord(values: Record<string, string>) {
    if (section === 'academics') {
      const type = values.recordType;
      const endpointByType: Record<string, string> = {
        program: '/academic/programs',
        course: '/academic/courses',
        semester: '/academic/semesters',
        subject: '/academic/subjects',
        offering: '/academic/subject-offerings'
      };
      if (type === 'policy') {
        const programId = values.programId;
        if (!programId) throw new Error('Choose a program');
        let gradeBands: unknown;
        try {
          gradeBands = JSON.parse(values.gradeBands ?? '');
        } catch {
          throw new Error('Grade bands must be valid JSON');
        }
        if (!Array.isArray(gradeBands)) throw new Error('Grade bands must be a JSON array');
        await apiRequest(`/academic/programs/${encodeURIComponent(programId)}/result-policy`, {
          method: 'PUT',
          body: JSON.stringify({
            passPercentage: Number(values.passPercentage),
            decimalPlaces: Number(values.decimalPlaces),
            roundingMode: values.roundingMode,
            gradeBands
          })
        });
        await Promise.all([
          refresh(section),
          apiRequest<unknown>('/academic/catalog').then((result) => setCatalog(isRecord(result) ? result : null))
        ]);
        return;
      }
      const endpoint = endpointByType[type];
      if (!endpoint) throw new Error('Choose a catalog record type');
      const academicPayload: Record<string, unknown> = { ...values };
      delete academicPayload.recordType;
      for (const key of ['durationYears', 'credits', 'number']) {
        if (key in academicPayload) academicPayload[key] = Number(academicPayload[key]);
      }
      await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(academicPayload) });
      await Promise.all([
        refresh(section),
        apiRequest<unknown>('/academic/catalog').then((result) => setCatalog(isRecord(result) ? result : null))
      ]);
      return;
    }

    const endpoints: Partial<Record<SectionKey, string>> = {
      students: '/students',
      admissions: '/admissions',
      faculty: '/faculty',
      assessments: '/assessments',
      attendance: '/attendance',
      placements: '/placements',
      finance: '/finance/invoices',
      timetable: '/timetable',
      alumni: '/alumni',
      notifications: '/notifications'
    };
    const endpoint = endpoints[section];
    if (!endpoint) throw new Error('This workspace does not support new records');

    const payload: Record<string, unknown> = { ...values };
    for (const key of ['admissionYear', 'weightPercent', 'maxMarks', 'passMarks', 'amount', 'weekday', 'graduationYear']) {
      if (key in payload) payload[key] = Number(payload[key]);
    }
    for (const key of ['dateOfBirth', 'dueAt', 'applicationDeadline', 'sessionDate']) {
      if (typeof payload[key] === 'string') payload[key] = new Date(payload[key]).toISOString();
    }
    if (section === 'attendance') {
      const ids = String(payload.studentIds ?? '').split(',').map((id) => id.trim()).filter(Boolean);
      payload.records = ids.map((studentId) => ({ studentId, status: payload.status }));
      delete payload.studentIds;
      delete payload.status;
    }
    await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    await refresh(section);
  }

  async function recalculateResults() {
    setBusy(true);
    setActionError('');
    try {
      const assessments = asRows(await apiRequest<unknown>('/assessments'));
      const ids = Array.from(new Set(assessments.map((item) =>
        typeof item.courseSemesterSubjectId === 'string' ? item.courseSemesterSubjectId : ''
      ).filter(Boolean)));
      if (!ids.length) {
        setActionError('There are no result records yet. Add assessments and subject registrations first.');
        return;
      }
      const failures: string[] = [];
      for (const id of ids) {
        try {
        await apiRequest(`/results/recalculate/${id}`, { method: 'POST', body: '{}' });
        } catch (reason) {
          failures.push(reason instanceof Error ? reason.message : `Could not calculate results for ${id}`);
        }
      }
      await refresh('results');
      if (failures.length) setActionError(failures.join(' · '));
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Could not calculate results');
    } finally {
      setBusy(false);
    }
  }

  const showResultsAction = section === 'results' && (user.role === 'ADMIN' || user.role === 'FACULTY');
  if (!sectionAllowed) return <Navigate to="/" replace />;

  return (
    <div className={`app-shell ${mobileNav ? 'nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="brand-lockup"><span className="brand-mark">C</span><span>CampusFlow</span></div>
        <div className="campus-switcher"><div className="campus-avatar">NC</div><div><strong>North Campus</strong><span>College workspace</span></div><span className="switch-chevron">⌄</span></div>
        <div className="nav-section-label">WORKSPACE</div>
        <nav className="main-nav">
          {navigation.filter((item) => item.roles.includes(user.role)).map((item) => <button type="button" key={item.key} className={`nav-item ${section === item.key ? 'active' : ''}`} onClick={() => navigateTo(item.key)}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{item.key === 'notifications' && <span className="nav-dot" />}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-spark">✦</div><strong>Need a hand?</strong><span>Visit the help center for tips and guides.</span><button type="button">Open help center <span>↗</span></button></div>
          <button type="button" className="profile-button" onClick={onLogout}><div className="user-avatar">{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div><div className="profile-copy"><strong>{user.name}</strong><span>{displayValue(user.role)}</span></div><span className="logout-icon">⇥</span></button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle navigation">☰</button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{page.title === 'Good morning' ? 'Overview' : page.title}</strong></div>
          <div className="topbar-tools"><label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this workspace" /><kbd>⌘ K</kbd></label><button type="button" className="notification-button" title="Notifications" onClick={() => navigateTo('notifications')}>♧<span /></button><div className="top-avatar">{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div></div>
        </header>
        <main className="page-main">
          <div className="page-heading"><div><div className="breadcrumb-mini">NORTH CAMPUS <span>·</span> {user.role}</div><h1>{page.title}</h1><p>{page.subtitle}</p></div>{canCreate && <button className="button button-primary" onClick={() => setShowCreate(true)}><span className="button-plus">＋</span>{actionTitle[section]} <span>↗</span></button>}</div>
          {section === 'overview' ? <Dashboard user={user} /> : section === 'reports' ? <>{actionError && <div className="inline-error">{actionError}</div>}<ReportsView onError={setActionError} /></> : <section className="panel table-panel">
            <div className="table-toolbar"><div><span className="eyebrow">{section.toUpperCase()}</span><strong>{section === 'results' ? 'Result lifecycle' : `${page.title} records`}</strong><span className="toolbar-count">{filteredRows.length} {filteredRows.length === 1 ? 'item' : 'items'}</span></div><div className="table-toolbar-actions">{showResultsAction && <button className="button button-outline" onClick={() => void recalculateResults()} disabled={busy}>{busy ? 'Calculating…' : 'Recalculate results'}</button>}<button type="button" className="icon-button" onClick={() => void refresh()} aria-label="Refresh records">↻</button></div></div>
            {loadError && <div className="inline-error">{loadError}</div>}
            {actionError && <div className="inline-error">{actionError}</div>}
            {loading ? <div className="loading-state"><span className="spinner" /> Loading {page.title.toLowerCase()}…</div> : <DataTable rows={filteredRows} columns={columnsFor(section)} section={section} user={user} onRefresh={() => void refresh()} />}
          </section>}
        </main>
        <footer className="app-footer"><span>CampusFlow <i>·</i> College operations</span><span>Help <i>·</i> Privacy <i>·</i> v1.0</span></footer>
      </div>
      {mobileNav && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setMobileNav(false)} />}
      {showCreate && <CreateDialog section={section} catalog={catalog} role={user.role} onClose={() => setShowCreate(false)} onCreate={createRecord} />}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const raw = sessionStorage.getItem('campusflow.user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      sessionStorage.removeItem('campusflow.user');
      sessionStorage.removeItem('campusflow.token');
      return null;
    }
  });
  const navigate = useNavigate();

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
      navigate('/login', { replace: true });
    }
    window.addEventListener('campusflow:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('campusflow:unauthorized', handleUnauthorized);
  }, [navigate]);

  function onLogin(nextUser: User, token: string) {
    sessionStorage.setItem('campusflow.token', token);
    sessionStorage.setItem('campusflow.user', JSON.stringify(nextUser));
    setUser(nextUser);
    navigate('/');
  }

  function logout() {
    sessionStorage.removeItem('campusflow.token');
    sessionStorage.removeItem('campusflow.user');
    setUser(null);
    navigate('/login');
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage onLogin={onLogin} />} />
      <Route path="/*" element={user ? <Workspace user={user} onLogout={logout} /> : <Navigate to="/login" replace />} />
    </Routes>
  );
}
