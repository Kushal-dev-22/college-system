import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness,
  Check, ChevronDown, CircleAlert, ClipboardList, GraduationCap, LayoutDashboard,
  LogOut, Plus, Save, Search, ShieldCheck, Sparkles, Users, X
} from 'lucide-react';

type User = { id: string; username: string; name: string; role: 'STUDENT' | 'MANAGEMENT' };
type ResultStatus = 'PASS' | 'BACKLOG' | 'CLEARED' | 'PENDING';
type RecordRow = {
  enrollmentId: string; subjectId?: string; semester: number; subject: string; code: string;
  credits?: number; internalMarks: number | null; externalMarks: number | null;
  attendancePresent: number; attendanceTotal: number; score: number | null; grade: string; status: ResultStatus;
};
type Placement = { id: string; title: string; company: string; location: string; type: string; description: string; deadline: string | null };

async function api<T>(path: string, token: string | null, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error('Cannot reach the API server. Configure server/.env, run npm run db:migrate and npm run db:seed, then start the API with npm run dev:api.');
  }
  const isJson = response.headers.get('content-type')?.includes('application/json') || false;
  const payload = isJson ? await response.json().catch(() => ({})) : {};
  if (!response.ok && response.status >= 500 && !isJson) {
    throw new Error('The API server is not responding. Configure server/.env, run npm run db:migrate and npm run db:seed, then start the API with npm run dev:api.');
  }
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
  return payload as T;
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('college-token'));
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('college-user');
    return saved ? JSON.parse(saved) as User : null;
  });
  const signOut = () => {
    localStorage.removeItem('college-token');
    localStorage.removeItem('college-user');
    setToken(null);
    setUser(null);
  };

  if (!token || !user) return <Login onLogin={(nextToken, nextUser) => {
    localStorage.setItem('college-token', nextToken);
    localStorage.setItem('college-user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }} />;
  return user.role === 'MANAGEMENT'
    ? <ManagementPortal token={token} user={user} onSignOut={signOut} />
    : <StudentPortal token={token} user={user} onSignOut={signOut} />;
}

function Login({ onLogin }: { onLogin: (token: string, user: User) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await api<{ token: string; user: User }>('/auth/login', null, {
        method: 'POST', body: JSON.stringify({ username, password })
      });
      onLogin(result.token, result.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  return <main className="login-shell">
    <section className="login-art">
      <div className="brand brand-light"><span className="brand-mark"><GraduationCap size={21} /></span><span>northstar<span className="brand-muted"> college</span></span></div>
      <div className="art-copy">
        <span className="eyebrow">YOUR CAMPUS, IN ONE PLACE</span>
        <h1>Make every<br />semester count.</h1>
        <p>Your academic journey, progress, and next opportunity — all moving forward with you.</p>
      </div>
      <div className="art-footer"><span><ShieldCheck size={15} /> A more connected campus</span><span>EST. 1987</span></div>
      <div className="art-orb orb-one" /><div className="art-orb orb-two" /><div className="art-grid" />
    </section>
    <section className="login-panel">
      <div className="login-box">
        <div className="mobile-brand brand"><span className="brand-mark"><GraduationCap size={21} /></span><span>northstar<span className="brand-muted"> college</span></span></div>
        <div className="login-heading"><span className="eyebrow">WELCOME BACK</span><h2>Sign in to your portal</h2><p>Use your college account to continue.</p></div>
        <form onSubmit={handleSubmit} className="login-form">
          <label htmlFor="username">College email or username</label>
          <input id="username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="you@college.edu" required />
          <div className="password-label"><label htmlFor="password">Password</label><span>Secure sign-in</span></div>
          <input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required />
          {error && <div className="error-banner"><CircleAlert size={16} />{error}</div>}
          <button className="button button-primary sign-in-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<ArrowRight size={17} /></button>
        </form>
        <div className="login-help"><span className="help-icon"><ShieldCheck size={17} /></span><p><strong>Need help accessing your account?</strong><br />Contact your college administrator for support.</p></div>
        <p className="login-legal">By signing in, you agree to your institution’s acceptable use policy.</p>
      </div>
    </section>
  </main>;
}

function Shell({ user, onSignOut, active, onNavigate, children, management = false }: {
  user: User; onSignOut: () => void; active: string; onNavigate: (value: string) => void;
  children: ReactNode; management?: boolean;
}) {
  const studentNavigation = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'results', label: 'Results & attendance', icon: ClipboardList },
    { id: 'opportunities', label: 'Opportunities', icon: BriefcaseBusiness }
  ];
  const managerNavigation = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'students', label: 'Student records', icon: Users },
    { id: 'curriculum', label: 'Academic structure', icon: BookOpen },
    { id: 'placements', label: 'Placements', icon: BriefcaseBusiness }
  ];
  const navigation = management ? managerNavigation : studentNavigation;
  const initials = user.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><GraduationCap size={21} /></span><span>northstar<span className="brand-muted"> college</span></span></div>
      <div className="sidebar-section-label">{management ? 'ADMINISTRATION' : 'MY CAMPUS'}</div>
      <nav>{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-link ${active === id ? 'active' : ''}`} onClick={() => onNavigate(id)}><Icon size={18} /><span>{label}</span>{active === id && <span className="nav-indicator" />}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="sidebar-help"><span className="help-icon"><Sparkles size={16} /></span><div><strong>{management ? 'College operations' : 'Need a hand?'}</strong><small>{management ? 'Manage campus records' : 'We’re here to help'}</small></div><ArrowRight size={15} /></div>
        <div className="profile-row"><span className="avatar">{initials}</span><div className="profile-meta"><strong>{user.name}</strong><small>{management ? 'Management' : 'Student account'}</small></div><button className="icon-button sign-out" onClick={onSignOut} title="Sign out" aria-label="Sign out"><LogOut size={17} /></button></div>
      </div>
    </aside>
    <main className="main-panel">
      <header className="topbar"><div className="breadcrumb"><span>Northstar College</span><span className="crumb-slash">/</span><strong>{navigation.find((item) => item.id === active)?.label}</strong></div><div className="topbar-right"><span className="today-label">Academic year 2026–27</span><span className="avatar avatar-small">{initials}</span></div></header>
      <div className="page-content">{children}</div>
      <footer className="page-footer"><span>Northstar College · Student success, by design.</span><span>Campus portal <span className="footer-dot">●</span> Secure connection</span></footer>
    </main>
  </div>;
}

type StudentData = {
  student: { rollNumber: string; program: string; branch: string; currentSemester: number; durationYears: number };
  currentSubjects: RecordRow[]; history: RecordRow[]; backlogCount: number;
  attendance: { present: number; classes: number }; placements: Placement[];
};

function StudentPortal({ token, user, onSignOut }: { token: string; user: User; onSignOut: () => void }) {
  const [active, setActive] = useState('overview');
  const [data, setData] = useState<StudentData | null>(null);
  const [error, setError] = useState('');
  const load = () => api<StudentData>('/student/dashboard', token).then(setData).catch((reason) => {
    setError(reason instanceof Error ? reason.message : 'Could not load student records.');
  });
  useEffect(() => { void load(); }, [token]);
  const attendancePercent = data?.attendance.classes ? Math.round(data.attendance.present / data.attendance.classes * 100) : 0;
  return <Shell user={user} onSignOut={onSignOut} active={active} onNavigate={setActive}>
    {error && <div className="error-banner page-error"><CircleAlert size={16} />{error}<button className="link-button" onClick={() => { setError(''); void load(); }}>Try again</button></div>}
    {!data ? <Loading /> : <>
      <div className="welcome-row"><div><span className="eyebrow">STUDENT DASHBOARD</span><h1>{active === 'overview' ? `Good to see you, ${user.name.split(' ')[0]}.` : active === 'results' ? 'Your academic record' : 'Where could you go next?'}</h1><p>{active === 'overview' ? 'Here’s your progress at a glance. Keep building momentum.' : active === 'results' ? 'Track attendance, subject results, and semester progress.' : 'Explore opportunities chosen to help you take your next step.'}</p></div><div className="semester-pill"><span className="semester-icon"><GraduationCap size={18} /></span><span><small>CURRENT SEMESTER</small><strong>Semester {data.student.currentSemester}</strong></span><ChevronDown size={15} /></div></div>
      {active === 'overview' && <StudentOverview data={data} attendancePercent={attendancePercent} onNavigate={setActive} />}
      {active === 'results' && <StudentResults data={data} />}
      {active === 'opportunities' && <PlacementList placements={data.placements} />}
    </>}
  </Shell>;
}

function StudentOverview({ data, attendancePercent, onNavigate }: { data: StudentData; attendancePercent: number; onNavigate: (value: string) => void }) {
  const pending = data.currentSubjects.filter((record) => record.status === 'PENDING').length;
  return <>
    <div className="stat-grid student-stats">
      <StatCard label="Overall attendance" value={`${attendancePercent}%`} detail={`${data.attendance.present} of ${data.attendance.classes} classes attended`} icon={<Activity size={18} />} tone="mint" trend={attendancePercent >= 75 ? 'On track' : 'Below target'} />
      <StatCard label="Current subjects" value={String(data.currentSubjects.length)} detail={`Semester ${data.student.currentSemester} · ${data.student.program}`} icon={<BookOpen size={18} />} tone="blue" />
      <StatCard label="Subjects to clear" value={String(data.backlogCount)} detail={data.backlogCount ? 'Backlog subjects across your record' : 'You are all caught up'} icon={<ClipboardList size={18} />} tone={data.backlogCount ? 'amber' : 'mint'} />
    </div>
    <div className="content-grid">
      <section className="card course-card">
        <div className="card-heading"><div><span className="eyebrow">YOUR LEARNING</span><h2>Current subjects</h2></div><button className="text-action" onClick={() => onNavigate('results')}>Full results <ArrowRight size={15} /></button></div>
        <div className="table-wrap"><table><thead><tr><th>SUBJECT</th><th>ATTENDANCE</th><th>INTERNAL / 20</th><th>RESULT</th></tr></thead><tbody>
          {data.currentSubjects.map((row) => <tr key={row.enrollmentId}><td><div className="subject-name">{row.subject}</div><div className="muted-small">{row.code}</div></td><td><AttendanceCell present={row.attendancePresent} total={row.attendanceTotal} /></td><td>{row.internalMarks === null ? <span className="muted-small">Not entered</span> : `${row.internalMarks} / 20`}</td><td><StatusBadge status={row.status} grade={row.grade} /></td></tr>)}
        </tbody></table></div>
        <div className="card-footnote"><span className="footnote-dot" />{pending ? `${pending} subject result${pending === 1 ? '' : 's'} awaiting marks` : 'Current semester records are up to date'}</div>
      </section>
      <section className="card profile-card">
        <div className="card-heading"><div><span className="eyebrow">ACADEMIC PROFILE</span><h2>Your journey</h2></div><span className="profile-card-icon"><GraduationCap size={19} /></span></div>
        <div className="profile-detail"><span>PROGRAM</span><strong>{data.student.program}</strong></div>
        <div className="profile-detail"><span>BRANCH</span><strong>{data.student.branch}</strong></div>
        <div className="profile-detail"><span>ROLL NUMBER</span><strong>{data.student.rollNumber}</strong></div>
        <div className="journey-track"><div className="track-label"><span>Degree progress</span><strong>{Math.min(data.student.currentSemester, data.student.durationYears * 2)} of {data.student.durationYears * 2} semesters</strong></div><div className="progress-track"><span style={{ width: `${data.student.currentSemester / (data.student.durationYears * 2) * 100}%` }} /></div><small>Keep it up — every semester brings you closer.</small></div>
      </section>
    </div>
    <section className="opportunity-strip"><div className="opportunity-symbol"><BriefcaseBusiness size={20} /></div><div className="opportunity-copy"><span className="eyebrow">YOUR NEXT CHAPTER</span><strong>{data.placements[0]?.title || 'Explore career opportunities'}</strong><small>{data.placements[0] ? `${data.placements[0].company} · ${data.placements[0].type}` : 'Discover internships and graduate roles from campus partners.'}</small></div><button className="button button-light" onClick={() => onNavigate('opportunities')}>Explore opportunities <ArrowRight size={15} /></button></section>
  </>;
}

function StudentResults({ data }: { data: StudentData }) {
  const semesters = [...new Set(data.history.map((row) => row.semester))].sort((a, b) => b - a);
  return <div className="results-layout">
    <section className="card result-overview"><div className="card-heading"><div><span className="eyebrow">SEMESTER {data.student.currentSemester}</span><h2>Current attendance</h2></div><span className="profile-card-icon"><Activity size={18} /></span></div><div className="attendance-big">{data.attendance.classes ? Math.round(data.attendance.present / data.attendance.classes * 100) : 0}<span>%</span></div><div className="muted-small">{data.attendance.present} of {data.attendance.classes} classes attended across all subjects</div><div className="progress-track attendance-progress"><span style={{ width: `${data.attendance.classes ? data.attendance.present / data.attendance.classes * 100 : 0}%` }} /></div><div className="target-note"><span className="target-dot" />Attendance is summarized across your currently enrolled subjects.</div></section>
    <section className="card records-card"><div className="card-heading"><div><span className="eyebrow">ACADEMIC RECORD</span><h2>Current semester results</h2></div><span className="muted-small">{data.currentSubjects.length} subjects</span></div><RecordTable rows={data.currentSubjects} current /></section>
    {semesters.map((semester) => <section className="card records-card" key={semester}><div className="card-heading"><div><span className="eyebrow">ACADEMIC RECORD</span><h2>Semester {semester}</h2></div><span className="muted-small">{data.history.filter((row) => row.semester === semester).length} subjects</span></div><RecordTable rows={data.history.filter((row) => row.semester === semester)} />{data.history.some((row) => row.semester === semester && row.status === 'BACKLOG') && <div className="backlog-note"><CircleAlert size={16} />A failed subject remains visible as a backlog until a later passing attempt clears it.</div>}</section>)}
    {!semesters.length && <section className="card empty-state"><BookOpen size={23} /><strong>Your academic history will appear here</strong><span>Completed semester results are collected in this view.</span></section>}
  </div>;
}

function RecordTable({ rows, current = false }: { rows: RecordRow[]; current?: boolean }) {
  return <div className="table-wrap"><table><thead><tr><th>SUBJECT</th>{current && <th>ATTENDANCE</th>}<th>INTERNAL</th><th>EXTERNAL</th><th>TOTAL</th><th>GRADE</th><th>STATUS</th></tr></thead><tbody>
    {rows.map((row) => <tr key={row.enrollmentId}><td><div className="subject-name">{row.subject}</div><div className="muted-small">{row.code}</div></td>{current && <td><AttendanceCell present={row.attendancePresent} total={row.attendanceTotal} /></td>}<td>{row.internalMarks === null ? '—' : `${row.internalMarks} / 20`}</td><td>{row.externalMarks === null ? '—' : `${row.externalMarks} / 80`}</td><td>{row.score === null ? '—' : `${row.score} / 100`}</td><td>{row.grade === 'Pending' ? '—' : row.grade}</td><td><StatusBadge status={row.status} grade={row.grade} /></td></tr>)}
  </tbody></table></div>;
}

function AttendanceCell({ present, total }: { present: number; total: number }) {
  const percent = total ? Math.round(present / total * 100) : 0;
  return <div className="attendance-cell"><span className={`attendance-value ${percent < 75 ? 'low' : ''}`}>{percent}%</span><span className="attendance-rail"><i style={{ width: `${percent}%` }} /></span></div>;
}

function StatusBadge({ status, grade }: { status: ResultStatus; grade: string }) {
  const label = status === 'PASS' ? grade : status === 'CLEARED' ? 'Cleared' : status === 'BACKLOG' ? 'Backlog' : 'Pending';
  return <span className={`status-badge status-${status.toLowerCase()}`}>{status === 'PASS' || status === 'CLEARED' ? <Check size={12} /> : status === 'BACKLOG' ? <ArrowDownRight size={13} /> : null}{label}</span>;
}

function PlacementList({ placements }: { placements: Placement[] }) {
  return <><div className="section-intro"><div><span className="eyebrow">CAMPUS CAREERS</span><h2>Opportunities picked for you</h2><p>Explore roles shared by campus partners and take your next step.</p></div><div className="opportunity-count"><BriefcaseBusiness size={16} />{placements.length} open {placements.length === 1 ? 'opportunity' : 'opportunities'}</div></div>
    {!placements.length ? <section className="card empty-state"><BriefcaseBusiness size={24} /><strong>No opportunities posted just yet</strong><span>Check back soon for placements and internships from college partners.</span></section> : <div className="placement-grid">{placements.map((placement) => <article className="card placement-card" key={placement.id}><div className="placement-top"><span className="placement-company-mark">{placement.company.slice(0, 1).toUpperCase()}</span><span className="status-badge status-pass">Accepting applications</span></div><span className="eyebrow">{placement.type.toUpperCase()}</span><h3>{placement.title}</h3><strong className="placement-company">{placement.company}</strong><p>{placement.description}</p><div className="placement-foot"><span>{placement.location}</span><span>{placement.deadline ? `Apply by ${new Date(`${placement.deadline}T00:00:00`).toLocaleDateString()}` : 'Deadline to be announced'}</span></div></article>)}</div>}
  </>;
}

type ManagerStudent = {
  id: string; rollNumber: string; name: string; username: string; program: string; branch: string;
  currentSemester: number; records: RecordRow[];
};
type ManagementData = { counts: { students: number; programs: number; branches: number; placements: number }; outcomes: { semester: number; program: string; passed: number; backlogs: number }[] };
type CatalogRow = { id: string; name: string; durationYears: number; branchId: string; branch: string; semesterId: string; semester: number; subjectId: string | null; code: string | null; subject: string | null };

function ManagementPortal({ token, user, onSignOut }: { token: string; user: User; onSignOut: () => void }) {
  const [active, setActive] = useState('overview');
  const [dashboard, setDashboard] = useState<ManagementData | null>(null);
  const [students, setStudents] = useState<ManagerStudent[]>([]);
  const [catalog, setCatalog] = useState<CatalogRow[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    try {
      const [nextDashboard, nextStudents, nextCatalog, nextPlacements] = await Promise.all([
        api<ManagementData>('/management/dashboard', token),
        api<ManagerStudent[]>('/management/students', token),
        api<CatalogRow[]>('/management/catalog', token),
        api<Placement[]>('/management/placements', token)
      ]);
      setDashboard(nextDashboard);
      setStudents(nextStudents);
      setCatalog(nextCatalog);
      setPlacements(nextPlacements);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load management records.');
    }
  };
  useEffect(() => { void load(); }, [token]);
  const withAction = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await action();
      await load();
      if (success) setNotice(success);
      return result;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The change could not be saved.');
      return null;
    } finally {
      setBusy(false);
    }
  };
  const updateRecord = (record: RecordRow, values: Record<string, string>) => withAction(() => api(`/management/records/${record.enrollmentId}`, token, {
    method: 'PUT',
    body: JSON.stringify({
      internalMarks: values.internalMarks, externalMarks: values.externalMarks,
      attendancePresent: values.attendancePresent, attendanceTotal: values.attendanceTotal
    })
  }), 'Student record saved.');
  const promoteStudent = (student: ManagerStudent) => withAction(() => api(`/management/students/${student.id}/promote`, token, { method: 'POST' }), `Semester progression updated for ${student.name}.`);
  const addRetake = (student: ManagerStudent, record: RecordRow) => withAction(() => api(`/management/students/${student.id}/backlogs/${record.enrollmentId}/retake`, token, { method: 'POST' }), `${record.subject} added to the current semester as a retake.`);
  return <Shell user={user} onSignOut={onSignOut} active={active} onNavigate={setActive} management>
    {error && <div className={`error-banner page-error ${error.endsWith('.') && !error.toLowerCase().includes('could') && !error.includes('not found') ? 'success-banner' : ''}`}><CircleAlert size={16} />{error}<button className="icon-button close-message" onClick={() => setError('')} aria-label="Dismiss"><X size={15} /></button></div>}
    {notice && <div className="error-banner success-banner page-error"><Check size={16} />{notice}<button className="icon-button close-message" onClick={() => setNotice('')} aria-label="Dismiss"><X size={15} /></button></div>}
    {!dashboard ? <Loading /> : <>
      <div className="welcome-row"><div><span className="eyebrow">COLLEGE OPERATIONS</span><h1>{active === 'overview' ? 'Good morning, team.' : active === 'students' ? 'Student records' : active === 'curriculum' ? 'Academic structure' : 'Placement opportunities'}</h1><p>{active === 'overview' ? 'A clear view of student progress and the work ahead.' : active === 'students' ? 'Review semester progress, attendance, marks, and backlog records.' : active === 'curriculum' ? 'Explore programs, branches, and their semester-wise subjects.' : 'Share opportunities with students across the college.'}</p></div><div className="semester-pill manager-pill"><span className="semester-icon"><ShieldCheck size={17} /></span><span><small>ADMIN ACCESS</small><strong>Management portal</strong></span></div></div>
      {active === 'overview' && <ManagementOverview dashboard={dashboard} students={students} onNavigate={setActive} />}
      {active === 'students' && <StudentManagement students={students} catalog={catalog} token={token} busy={busy} onSave={updateRecord} onPromote={promoteStudent} onRetake={addRetake} onCreated={load} />}
      {active === 'curriculum' && <Curriculum catalog={catalog} token={token} onSaved={load} />}
      {active === 'placements' && <PlacementManagement placements={placements} busy={busy} token={token} onCreated={load} />}
    </>}
  </Shell>;
}

function ManagementOverview({ dashboard, students, onNavigate }: { dashboard: ManagementData; students: ManagerStudent[]; onNavigate: (value: string) => void }) {
  const backlogs = students.flatMap((student) => student.records.filter((record) => record.status === 'BACKLOG'));
  const recent = students.slice(0, 4);
  return <>
    <div className="stat-grid manager-stats">
      <StatCard label="Enrolled students" value={String(dashboard.counts.students)} detail="Across active academic programs" icon={<Users size={18} />} tone="blue" />
      <StatCard label="Programs & branches" value={`${dashboard.counts.programs} / ${dashboard.counts.branches}`} detail="Academic pathways available" icon={<GraduationCap size={18} />} tone="violet" />
      <StatCard label="Subjects to clear" value={String(backlogs.length)} detail="Open backlogs across student records" icon={<ClipboardList size={18} />} tone="amber" />
      <StatCard label="Open opportunities" value={String(dashboard.counts.placements)} detail="Visible to students right now" icon={<BriefcaseBusiness size={18} />} tone="mint" />
    </div>
    <div className="content-grid manager-content-grid">
      <section className="card outcome-card"><div className="card-heading"><div><span className="eyebrow">ACADEMIC PERFORMANCE</span><h2>Semester outcomes</h2></div><span className="profile-card-icon"><Activity size={18} /></span></div>
        {dashboard.outcomes.length ? <div className="outcome-list">{dashboard.outcomes.slice(0, 8).map((outcome) => <div className="outcome-row" key={`${outcome.program}-${outcome.semester}`}><span className="outcome-semester">{outcome.semester}</span><div className="outcome-info"><strong>{outcome.program} <span>· Semester {outcome.semester}</span></strong><div className="outcome-rail"><i style={{ width: `${outcome.passed + outcome.backlogs ? outcome.passed / (outcome.passed + outcome.backlogs) * 100 : 0}%` }} /></div></div><span className="outcome-passed">{outcome.passed} passed</span>{outcome.backlogs > 0 && <span className="outcome-backlogs">{outcome.backlogs} backlog</span>}</div>)}</div> : <div className="empty-inline">Semester outcomes will appear after student records are entered.</div>}
      </section>
      <section className="card actions-card"><div className="card-heading"><div><span className="eyebrow">QUICK ACCESS</span><h2>Campus essentials</h2></div></div><button className="quick-action" onClick={() => onNavigate('students')}><span className="quick-icon icon-blue"><Users size={17} /></span><span><strong>Review student records</strong><small>Marks, attendance, and progression</small></span><ArrowRight size={16} /></button><button className="quick-action" onClick={() => onNavigate('curriculum')}><span className="quick-icon icon-violet"><BookOpen size={17} /></span><span><strong>Explore academic structure</strong><small>Programs, branches, and subjects</small></span><ArrowRight size={16} /></button><button className="quick-action" onClick={() => onNavigate('placements')}><span className="quick-icon icon-mint"><BriefcaseBusiness size={17} /></span><span><strong>Publish an opportunity</strong><small>Share a new role with students</small></span><ArrowRight size={16} /></button></section>
    </div>
    <section className="card table-card"><div className="card-heading"><div><span className="eyebrow">STUDENT SUCCESS</span><h2>Recently active student records</h2></div><button className="text-action" onClick={() => onNavigate('students')}>View all students <ArrowRight size={15} /></button></div><div className="table-wrap"><table><thead><tr><th>STUDENT</th><th>PROGRAM</th><th>BRANCH</th><th>SEMESTER</th><th>OPEN BACKLOGS</th></tr></thead><tbody>{recent.map((student) => <tr key={student.id}><td><div className="table-person"><span className="avatar avatar-tiny">{student.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><span><strong>{student.name}</strong><small>{student.rollNumber}</small></span></div></td><td>{student.program}</td><td><span className="branch-short">{student.branch}</span></td><td><span className="semester-mini">Semester {student.currentSemester}</span></td><td>{student.records.filter((record) => record.status === 'BACKLOG').length ? <span className="status-badge status-backlog">{student.records.filter((record) => record.status === 'BACKLOG').length} to clear</span> : <span className="status-badge status-pass"><Check size={12} />On track</span>}</td></tr>)}</tbody></table></div></section>
  </>;
}

function StudentManagement({ students, catalog, token, busy, onSave, onPromote, onRetake, onCreated }: {
  students: ManagerStudent[]; catalog: CatalogRow[]; token: string; busy: boolean;
  onSave: (record: RecordRow, values: Record<string, string>) => Promise<unknown>;
  onPromote: (student: ManagerStudent) => Promise<unknown>;
  onRetake: (student: ManagerStudent, record: RecordRow) => Promise<unknown>;
  onCreated: () => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState(students[0]?.id || '');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  useEffect(() => { if (!students.some((student) => student.id === selectedId)) setSelectedId(students[0]?.id || ''); }, [students, selectedId]);
  const filteredStudents = students.filter((student) => `${student.name} ${student.rollNumber} ${student.branch}`.toLowerCase().includes(search.toLowerCase()));
  const student = students.find((item) => item.id === selectedId);
  return <div className="student-admin-layout">
    <section className="card student-list-card"><div className="card-heading"><div><span className="eyebrow">STUDENT DIRECTORY</span><h2>Students <span className="count-pill">{students.length}</span></h2></div><button className="button button-outline add-student-button" onClick={() => setCreating(true)}><Plus size={14} />Add student</button></div><div className="search-box"><Search size={16} /><input aria-label="Search students" placeholder="Search by name or roll no." value={search} onChange={(event) => setSearch(event.target.value)} /></div><div className="student-picker">{filteredStudents.map((item) => <button key={item.id} className={`student-picker-row ${selectedId === item.id ? 'selected' : ''}`} onClick={() => setSelectedId(item.id)}><span className="avatar">{item.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><span className="picker-info"><strong>{item.name}</strong><small>{item.rollNumber} · Sem {item.currentSemester}</small></span>{selectedId === item.id && <span className="selected-dot" />}</button>)}{!filteredStudents.length && <div className="empty-inline">No students match that search.</div>}</div></section>
    {creating && <CreateStudentForm catalog={catalog} token={token} onCreated={async () => { await onCreated(); setCreating(false); }} onClose={() => setCreating(false)} />}
    {!student ? <section className="card empty-state"><Users size={24} /><strong>Select a student record</strong><span>Choose a student from the directory.</span></section> : <section className="student-record-column"><div className="card selected-student-card"><div className="selected-student-identity"><span className="avatar avatar-large">{student.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><div><span className="eyebrow">STUDENT PROFILE</span><h2>{student.name}</h2><p>{student.rollNumber} <span>·</span> {student.program} <span>·</span> {student.branch}</p></div></div><div className="progression-panel"><div><strong>Semester {student.currentSemester}</strong><span>Current academic term</span></div><button className="button button-primary" disabled={busy} onClick={() => void onPromote(student)}>Promote to next semester <ArrowRight size={15} /></button></div></div>
      <section className="card records-card manage-records"><div className="card-heading"><div><span className="eyebrow">CURRENT SEMESTER</span><h2>Marks & attendance</h2></div><span className="muted-small">Internal / 20 · External / 80</span></div><div className="management-record-list">{student.records.filter((record) => record.semester === student.currentSemester).map((record) => <RecordEditor key={record.enrollmentId} record={record} busy={busy} onSave={onSave} />)}{!student.records.some((record) => record.semester === student.currentSemester) && <div className="empty-inline">No subjects have been enrolled for the current semester yet.</div>}</div></section>
      {student.records.some((record) => record.status === 'BACKLOG') && <section className="card records-card backlog-admin"><div className="card-heading"><div><span className="eyebrow">FOLLOW-UP REQUIRED</span><h2>Backlog subjects</h2></div><span className="status-badge status-backlog">{student.records.filter((record) => record.status === 'BACKLOG').length} to clear</span></div>{student.records.filter((record) => record.status === 'BACKLOG').map((record) => <div className="backlog-row" key={record.enrollmentId}><span><strong>{record.subject}</strong><small>{record.code} · Semester {record.semester} · {record.score ?? '—'} marks</small></span><button className="button button-outline" disabled={busy} onClick={() => void onRetake(student, record)}><Plus size={14} />Add retake</button></div>)}</section>}
    </section>}
  </div>;
}

function CreateStudentForm({ catalog, token, onCreated, onClose }: {
  catalog: CatalogRow[]; token: string; onCreated: () => Promise<void>; onClose: () => void;
}) {
  const [form, setForm] = useState({ name: '', username: '', password: '', rollNumber: '', programId: '', branchId: '', semesterId: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const programs = useMemo(() => [...new Map(catalog.map((row) => [row.id, { id: row.id, name: row.name }])).values()], [catalog]);
  const branches = useMemo(() => catalog.filter((row) => row.id === form.programId)
    .filter((row, index, rows) => rows.findIndex((other) => other.branchId === row.branchId) === index), [catalog, form.programId]);
  const semesters = useMemo(() => catalog.filter((row) => row.branchId === form.branchId)
    .filter((row, index, rows) => rows.findIndex((other) => other.semesterId === row.semesterId) === index), [catalog, form.branchId]);
  useEffect(() => {
    if (!form.programId && programs.length) {
      const programId = programs[0].id;
      const branch = catalog.find((row) => row.id === programId);
      setForm((current) => ({ ...current, programId, branchId: branch?.branchId || '', semesterId: branch?.semesterId || '' }));
    }
  }, [catalog, form.programId, programs]);
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/management/students', token, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          username: form.username.trim().toLowerCase(),
          rollNumber: form.rollNumber.trim().toUpperCase()
        })
      });
      await onCreated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create this student account.');
    } finally {
      setBusy(false);
    }
  };
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="card create-student-modal" role="dialog" aria-modal="true" aria-labelledby="create-student-title"><div className="card-heading"><div><span className="eyebrow">STUDENT DIRECTORY</span><h2 id="create-student-title">Create student account</h2></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={17} /></button></div><p className="form-intro">Each student receives a unique sign-in and an initial record for their semester subjects.</p><form className="placement-form" onSubmit={handleSubmit}><label>Student name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label><div className="form-two-columns"><label>College email / username<input value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} autoComplete="off" required /></label><label>Initial password<input type="password" minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} autoComplete="new-password" required /></label></div><label>Roll number<input value={form.rollNumber} onChange={(event) => setForm({ ...form, rollNumber: event.target.value })} required /></label><div className="form-two-columns"><label>Program<select value={form.programId} onChange={(event) => { const programId = event.target.value; const branch = catalog.find((row) => row.id === programId); setForm({ ...form, programId, branchId: branch?.branchId || '', semesterId: branch?.semesterId || '' }); }} required><option value="">Choose program</option>{programs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Branch<select value={form.branchId} onChange={(event) => { const branchId = event.target.value; const semester = catalog.find((row) => row.branchId === branchId); setForm({ ...form, branchId, semesterId: semester?.semesterId || '' }); }} required><option value="">Choose branch</option>{branches.map((item) => <option key={item.branchId} value={item.branchId}>{item.branch}</option>)}</select></label></div><label>Starting semester<select value={form.semesterId} onChange={(event) => setForm({ ...form, semesterId: event.target.value })} required><option value="">Choose semester</option>{semesters.map((item) => <option key={item.semesterId} value={item.semesterId}>Semester {item.semester}</option>)}</select></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy || !catalog.length}>{busy ? 'Creating account…' : 'Create student account'}<ArrowRight size={14} /></button></div></form></section></div>;
}

function RecordEditor({ record, busy, onSave }: { record: RecordRow; busy: boolean; onSave: (record: RecordRow, values: Record<string, string>) => Promise<unknown> }) {
  const [values, setValues] = useState({
    internalMarks: record.internalMarks?.toString() ?? '', externalMarks: record.externalMarks?.toString() ?? '',
    attendancePresent: String(record.attendancePresent), attendanceTotal: String(record.attendanceTotal)
  });
  useEffect(() => setValues({
    internalMarks: record.internalMarks?.toString() ?? '', externalMarks: record.externalMarks?.toString() ?? '',
    attendancePresent: String(record.attendancePresent), attendanceTotal: String(record.attendanceTotal)
  }), [record]);
  return <form className="record-editor" onSubmit={(event) => { event.preventDefault(); void onSave(record, values); }}>
    <div className="record-editor-title"><div><strong>{record.subject}</strong><small>{record.code}</small></div><StatusBadge status={record.status} grade={record.grade} /></div>
    <div className="record-inputs">
      <label>Internal / 20<input type="number" min="0" max="20" step="0.5" value={values.internalMarks} onChange={(event) => setValues({ ...values, internalMarks: event.target.value })} required /></label>
      <label>External / 80<input type="number" min="0" max="80" step="0.5" value={values.externalMarks} onChange={(event) => setValues({ ...values, externalMarks: event.target.value })} required /></label>
      <label>Attended<input type="number" min="0" value={values.attendancePresent} onChange={(event) => setValues({ ...values, attendancePresent: event.target.value })} required /></label>
      <label>Total classes<input type="number" min="0" value={values.attendanceTotal} onChange={(event) => setValues({ ...values, attendanceTotal: event.target.value })} required /></label>
      <button className="button button-outline save-record" disabled={busy}><Save size={14} />Save</button>
    </div>
  </form>;
}

function Curriculum({ catalog, token, onSaved }: { catalog: CatalogRow[]; token: string; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ branchId: '', semesterId: '', code: '', subject: '', credits: '3' });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const branchOptions = useMemo(() => [...new Map(catalog.map((row) => [row.branchId, { id: row.branchId, name: row.branch }])).values()], [catalog]);
  const semesterOptions = useMemo(() => catalog.filter((row) => row.branchId === form.branchId)
    .filter((row, index, rows) => rows.findIndex((other) => other.semesterId === row.semesterId) === index), [catalog, form.branchId]);
  const grouped = useMemo(() => {
    const map = new Map<string, { name: string; branches: Map<string, Map<number, string[]>> }>();
    for (const row of catalog) {
      if (!map.has(row.id)) map.set(row.id, { name: row.name, branches: new Map() });
      const program = map.get(row.id)!;
      if (!program.branches.has(row.branchId)) program.branches.set(row.branchId, new Map());
      const semesters = program.branches.get(row.branchId)!;
      if (!semesters.has(row.semester)) semesters.set(row.semester, []);
      if (row.subject) semesters.get(row.semester)!.push(row.subject);
    }
    return [...map.values()];
  }, [catalog]);
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    setSaving(true);
    try {
      const result = await api<{ enrolledStudents: number }>('/management/catalog', token, {
        method: 'POST', body: JSON.stringify({ ...form, credits: Number(form.credits) })
      });
      setForm({ branchId: form.branchId, semesterId: form.semesterId, code: '', subject: '', credits: '3' });
      await onSaved();
      setMessage(`Subject added to the semester curriculum; ${result.enrolledStudents} currently enrolled student${result.enrolledStudents === 1 ? '' : 's'} received a record.`);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Could not add the subject.');
    } finally {
      setSaving(false);
    }
  };
  return <div className="curriculum-list">
    <section className="card course-setup-card"><div className="card-heading"><div><span className="eyebrow">CURRICULUM SETUP</span><h2>Add a subject to a branch and semester</h2></div><span className="profile-card-icon"><Plus size={18} /></span></div><p className="form-intro">Use the same subject code to share a course across branches. Each semester can have its own curriculum.</p><form className="course-setup-form" onSubmit={handleSubmit}>
      <label>Branch<select value={form.branchId} onChange={(event) => { const branchId = event.target.value; const firstSemester = catalog.find((row) => row.branchId === branchId); setForm({ ...form, branchId, semesterId: firstSemester?.semesterId || '' }); }} required><option value="">Choose a branch</option>{branchOptions.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
      <label>Semester<select value={form.semesterId} onChange={(event) => setForm({ ...form, semesterId: event.target.value })} required><option value="">Choose a semester</option>{semesterOptions.map((row) => <option key={row.semesterId} value={row.semesterId}>Semester {row.semester}</option>)}</select></label>
      <label>Subject code<input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="e.g. CSE-204" required /></label>
      <label>Subject name<input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder="e.g. Database Systems" required /></label>
      <label>Credits<input type="number" min="1" max="6" value={form.credits} onChange={(event) => setForm({ ...form, credits: event.target.value })} required /></label>
      <button className="button button-primary" disabled={saving || !branchOptions.length}><Plus size={14} />Add subject</button>
    </form>{message && <div className={message.includes('added') ? 'form-success' : 'form-error'}>{message}</div>}</section>
    {grouped.map((program) => <section className="card curriculum-program" key={program.name}><div className="card-heading"><div><span className="eyebrow">ACADEMIC PROGRAM</span><h2>{program.name}</h2></div><span className="profile-card-icon"><GraduationCap size={18} /></span></div>{[...program.branches.entries()].map(([branchId, semesters]) => { const branch = catalog.find((row) => row.branchId === branchId)?.branch || branchId; return <div className="curriculum-branch" key={branchId}><h3>{branch}</h3><div className="semester-grid">{[...semesters.entries()].sort(([a], [b]) => a - b).map(([number, subjects]) => <div className="semester-curriculum" key={number}><strong>Semester {number}<span>{subjects.length} subjects</span></strong>{subjects.map((subject, index) => <span className="curriculum-subject" key={`${subject}-${index}`}><Check size={13} />{subject}</span>)}</div>)}</div></div>; })}</section>)}</div>;
}

function PlacementManagement({ placements, busy, token, onCreated }: { placements: Placement[]; busy: boolean; token: string; onCreated: () => Promise<void> }) {
  const [form, setForm] = useState({ title: '', company: '', location: '', type: 'Full-time', description: '', deadline: '' });
  const [message, setMessage] = useState('');
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    try {
      await api('/management/placements', token, { method: 'POST', body: JSON.stringify(form) });
      setForm({ title: '', company: '', location: '', type: 'Full-time', description: '', deadline: '' });
      await onCreated();
      setMessage('Opportunity published and visible to students.');
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Could not publish opportunity.');
    }
  };
  return <div className="placements-admin-grid"><section className="card placement-form-card"><div className="card-heading"><div><span className="eyebrow">CAMPUS CAREERS</span><h2>Publish an opportunity</h2></div><span className="profile-card-icon"><Plus size={18} /></span></div><p className="form-intro">Share an internship, graduate role, or placement with students.</p><form className="placement-form" onSubmit={handleSubmit}><label>Role title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Graduate Software Engineer" required /></label><div className="form-two-columns"><label>Company<input value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} placeholder="Company name" required /></label><label>Location<input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City or remote" required /></label></div><div className="form-two-columns"><label>Opportunity type<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option>Full-time</option><option>Internship</option><option>Part-time</option><option>Graduate program</option></select></label><label>Application deadline<input type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} /></label></div><label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Tell students what makes this opportunity exciting…" rows={4} required /></label>{message && <div className={message.includes('published') ? 'form-success' : 'form-error'}>{message}</div>}<button className="button button-primary" disabled={busy}>Publish opportunity <ArrowRight size={15} /></button></form></section><section className="placement-admin-list"><div className="section-heading"><div><span className="eyebrow">CURRENTLY LIVE</span><h2>Open opportunities <span className="count-pill">{placements.length}</span></h2></div></div>{placements.map((placement) => <article className="card live-placement" key={placement.id}><div className="live-placement-head"><span className="placement-company-mark">{placement.company.slice(0, 1).toUpperCase()}</span><span className="status-badge status-pass">Live</span></div><strong>{placement.title}</strong><span className="muted-small">{placement.company} · {placement.type}</span><p>{placement.location}</p></article>)}{!placements.length && <div className="card empty-state"><span>No live opportunities yet.</span></div>}</section></div>;
}

function StatCard({ label, value, detail, icon, tone, trend }: { label: string; value: string; detail: string; icon: ReactNode; tone: string; trend?: string }) {
  return <article className="card stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-icon tone-${tone}`}>{icon}</span></div><div className="stat-value">{value}</div><div className="stat-bottom"><span>{detail}</span>{trend && <span className={`stat-trend ${trend === 'On track' ? '' : 'trend-warning'}`}><ArrowUpRight size={13} />{trend}</span>}</div></article>;
}

function Loading() {
  return <div className="loading-state"><span className="spinner" /><span>Loading your campus records…</span></div>;
}

export default App;
