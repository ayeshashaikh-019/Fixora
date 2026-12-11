import { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Activity, AlertCircle, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight,
  Bell, Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp, ClipboardList,
  Clock3, CloudRain, FileText, Flame, Gauge, HardHat, House, LifeBuoy, LogOut,
  MapPin, Menu, Plus, Search, Settings, Shield, ShieldCheck, Siren, Sparkles,
  Users, Wrench, X, Zap, Trash2, Droplets, CarFront, Building2, LayoutDashboard,
  RefreshCw, Camera, LocateFixed, Download, ExternalLink, MoreHorizontal
} from 'lucide-react';
import { api, downloadFile } from './api';

const ROLE_LABELS = {
  resident: 'Resident', moderator: 'Area moderator', officer: 'Department officer',
  worker: 'Field worker', supervisor: 'Supervisor', emergency: 'Emergency coordinator', admin: 'Administrator'
};
const ROLE_DESCRIPTIONS = {
  resident: 'Report community issues and follow every update.',
  moderator: 'Review reports and keep your community area moving.',
  officer: 'Route work to the right team and keep tasks on track.',
  worker: 'See your assigned jobs and report progress from the field.',
  supervisor: 'Monitor workload, verify outcomes, and resolve blockers.',
  emergency: 'Coordinate visibility and response for critical incidents.',
  admin: 'Manage the platform, people, and community operations.'
};
const STATUSES = ['Submitted', 'Received', 'Under Review', 'Verified', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed', 'Rejected', 'Reopened'];
const STATUS_TONES = {
  Submitted: 'neutral', Received: 'neutral', 'Under Review': 'amber', Verified: 'green', Assigned: 'amber',
  'In Progress': 'orange', 'On Hold': 'neutral', Resolved: 'green', Closed: 'green', Rejected: 'red', Reopened: 'orange'
};
const PRIORITY_TONES = { low: 'neutral', medium: 'amber', high: 'orange', critical: 'red' };
const DEMO_ACCOUNTS = [
  ['Resident', 'resident@fixora.local'], ['Moderator', 'moderator@fixora.local'], ['Officer', 'officer@fixora.local'],
  ['Field worker', 'worker@fixora.local'], ['Supervisor', 'supervisor@fixora.local'], ['Emergency', 'emergency@fixora.local'], ['Admin', 'admin@fixora.local']
];

function timeAgo(value) {
  if (!value) return '—';
  const mins = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  const days = Math.floor(mins / 1440);
  return days === 1 ? 'Yesterday' : `${days}d ago`;
}
function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function initials(name = '') { return name.split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase(); }
function Badge({ tone = 'neutral', children, dot = false }) { return <span className={`badge badge-${tone}`}>{dot && <i />}{children}</span>; }
function Avatar({ name, size = 'md' }) { return <span className={`avatar avatar-${size}`}>{initials(name)}</span>; }
function EmptyState({ icon: Icon = ClipboardList, title, text, action }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={22} /></span><h3>{title}</h3><p>{text}</p>{action}</div>;
}

function Login({ onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('resident@fixora.local');
  const [password, setPassword] = useState('Fixora@123');
  const [showDemos, setShowDemos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { if (mode === 'register') await onRegister(name, email, password); else await onLogin(email, password); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <main className="login-page">
    <section className="login-art">
      <div className="brand brand-light"><span className="brand-mark"><Sparkles size={18} /></span><span>fixora<span className="brand-dot">.</span></span></div>
      <div className="art-copy"><span className="eyebrow eyebrow-light">A better way to live together</span><h1>Small fixes.<br /><em>Big difference.</em></h1><p>One place for your community to report, resolve, and keep moving forward.</p></div>
      <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
      <div className="floating-ticket ticket-one"><span className="ticket-icon ticket-orange"><Wrench size={16} /></span><span><b>Road repair</b><small>In progress · Block A</small></span><Badge tone="orange">Active</Badge></div>
      <div className="floating-ticket ticket-two"><span className="ticket-icon ticket-green"><Check size={16} /></span><span><b>Streetlight fixed</b><small>Resolved just now</small></span></div>
      <div className="art-footer"><span><ShieldCheck size={15} /> Community-first, always</span><span>FIXORA / 01</span></div>
    </section>
    <section className="login-panel">
      <div className="login-box">
        <div className="mobile-brand brand"><span className="brand-mark"><Sparkles size={18} /></span><span>fixora<span className="brand-dot">.</span></span></div>
        <span className="eyebrow">{mode === 'login' ? 'WELCOME BACK' : 'JOIN YOUR COMMUNITY'}</span>
        <h2>{mode === 'login' ? <>Make your community<br />work better.</> : <>A better neighborhood<br />starts with you.</>}</h2>
        <p className="muted login-intro">{mode === 'login' ? 'Sign in to manage reports, track progress, and help your neighborhood thrive.' : 'Create a resident account to report local issues and follow them through to resolution.'}</p>
        <form onSubmit={submit} className="login-form">
          {mode === 'register' && <><label>Your name</label><div className="input-wrap"><span className="input-icon"><Users size={16} /></span><input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" minLength={2} maxLength={80} required /></div></>}
          <label>Email address</label><div className="input-wrap"><span className="input-icon">@</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@community.com" required /></div>
          <div className="label-line"><label>Password</label>{mode === 'login' && <span className="text-link" title="Use the demo password for this starter">Demo access</span>}</div>
          <div className="input-wrap"><span className="input-icon"><Shield size={16} /></span><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'} minLength={mode === 'register' ? 8 : undefined} required /></div>
          {error && <div className="error-banner"><AlertCircle size={16} />{error}</div>}
          <button className="btn btn-primary btn-full" disabled={busy}>{busy ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : (mode === 'login' ? 'Sign in to Fixora' : 'Create resident account')} <ArrowRight size={17} /></button>
        </form>
        <button className="mode-toggle" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setShowDemos(false); }}>
          {mode === 'login' ? <>New to Fixora? <b>Create a resident account</b></> : <>Already have an account? <b>Sign in instead</b></>}
        </button>
        {mode === 'login' && <button className="demo-toggle" onClick={() => setShowDemos(v => !v)}><Users size={16} /> Explore demo roles <ChevronDown className={showDemos ? 'rotate' : ''} size={16} /></button>}
        {mode === 'login' && showDemos && <div className="demo-grid">{DEMO_ACCOUNTS.map(([label, address]) => <button key={label} onClick={() => { setEmail(address); setPassword('Fixora@123'); }}><span>{label}</span><small>{address}</small></button>)}</div>}
        {mode === 'login' ? <p className="login-footnote">Demo password for all accounts: <b>Fixora@123</b></p> : <p className="login-footnote">New accounts are assigned the Resident role by default.</p>}
      </div>
      <div className="login-bottom"><span>© 2026 Fixora Community Systems</span><span>Built for better neighborhoods</span></div>
    </section>
  </main>;
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('fixora_token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [meta, setMeta] = useState({ categories: [], departments: [], areas: [] });
  const [announcements, setAnnouncements] = useState([]);
  const [team, setTeam] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [toast, setToast] = useState(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const loadData = useCallback(async (authToken = token) => {
    if (!authToken) return;
    setRefreshing(true);
    try {
      const [dash, complaintData, notifData, metaData, announcementData] = await Promise.all([
        api('/dashboard', { token: authToken }), api('/complaints', { token: authToken }),
        api('/notifications', { token: authToken }), api('/meta', { token: authToken }), api('/announcements', { token: authToken })
      ]);
      setDashboard(dash); setComplaints(complaintData.complaints); setNotifications(notifData.notifications);
      setMeta(metaData); setAnnouncements(announcementData.announcements);
      if (['officer', 'supervisor', 'admin', 'emergency'].includes(user?.role)) {
        const t = await api('/team', { token: authToken }).catch(() => ({ team: [] })); setTeam(t.team);
      } else setTeam([]);
      if (user?.role === 'admin') {
        const [u, a] = await Promise.all([api('/admin/users', { token: authToken }), api('/admin/audit', { token: authToken })]);
        setAdminUsers(u.users); setAuditLogs(a.logs);
      } else { setAdminUsers([]); setAuditLogs([]); }
    } catch (err) {
      if (err.message.toLowerCase().includes('session') || err.message.toLowerCase().includes('sign in')) logout();
      else notify(err.message, 'error');
    } finally { setRefreshing(false); }
  }, [token, user?.role, notify]);

  const logout = useCallback(() => {
    localStorage.removeItem('fixora_token'); setToken(null); setUser(null); setDashboard(null); setComplaints([]); setSelectedComplaint(null); setPage('overview'); setLoading(false);
  }, []);

  useEffect(() => {
    let alive = true;
    async function bootstrap() {
      if (!token) { setLoading(false); return; }
      try { const result = await api('/auth/me', { token }); if (alive) setUser(result.user); }
      catch { localStorage.removeItem('fixora_token'); if (alive) { setToken(null); setUser(null); } }
      finally { if (alive) setLoading(false); }
    }
    bootstrap(); return () => { alive = false; };
  }, [token]);

  useEffect(() => { if (user && token) loadData(token); }, [user, token, loadData]);

  useEffect(() => {
    if (!token || !user) return;
    const socket = io('/', { path: '/socket.io', transports: ['websocket', 'polling'], reconnectionAttempts: 5 });
    socket.on('connect', () => socket.emit('authenticate', token));
    socket.on('refresh', () => loadData(token));
    return () => socket.disconnect();
  }, [token, user, loadData]);

  async function doLogin(email, password) {
    const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    localStorage.setItem('fixora_token', result.token); setToken(result.token); setUser(result.user); setPage('overview');
  }
  async function doRegister(name, email, password) {
    const result = await api('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
    localStorage.setItem('fixora_token', result.token); setToken(result.token); setUser(result.user); setPage('overview');
  }

  async function markNotification(id) {
    try { await api(`/notifications/${id}/read`, { method: 'PATCH', token }); setNotifications(old => old.map(n => n.id === id ? { ...n, read: true } : n)); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function markAllRead() {
    try { await api('/notifications/read-all', { method: 'POST', token }); setNotifications(old => old.map(n => ({ ...n, read: true }))); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function createComplaint(payload) {
    const form = new FormData(); Object.entries(payload).forEach(([key, value]) => {
      if (key === 'attachments') value.forEach(file => form.append('attachments', file));
      else if (value !== undefined && value !== null) form.append(key, value);
    });
    await api('/complaints', { method: 'POST', token, body: form });
    await loadData(token); setPage('complaints'); notify(payload.emergency === 'true' ? 'Emergency report sent to the response dashboard.' : 'Your complaint has been submitted.');
  }
  async function changeStatus(complaintId, status, note) {
    await api(`/complaints/${complaintId}/status`, { method: 'PATCH', token, body: JSON.stringify({ status, note }) });
    await loadData(token); const updated = await api(`/complaints/${complaintId}`, { token }); setSelectedComplaint(updated.complaint); notify(`Status updated to ${status}.`);
  }
  async function assignComplaint(complaintId, workerId) {
    await api(`/complaints/${complaintId}/assign`, { method: 'POST', token, body: JSON.stringify({ workerId }) });
    await loadData(token); const updated = await api(`/complaints/${complaintId}`, { token }); setSelectedComplaint(updated.complaint); notify('Task assigned to the field worker.');
  }
  async function addEvidence(complaintId, files) {
    const form = new FormData(); files.forEach(file => form.append('attachments', file));
    await api(`/complaints/${complaintId}/attachments`, { method: 'POST', token, body: form });
    await loadData(token); const updated = await api(`/complaints/${complaintId}`, { token }); setSelectedComplaint(updated.complaint); notify('Evidence added to the complaint history.');
  }
  async function submitFeedback(complaintId, payload) {
    await api(`/complaints/${complaintId}/feedback`, { method: 'POST', token, body: JSON.stringify(payload) });
    await loadData(token); const updated = await api(`/complaints/${complaintId}`, { token }); setSelectedComplaint(updated.complaint); notify('Thank you for your feedback.');
  }
  async function openComplaint(item) {
    try { const result = await api(`/complaints/${item.id}`, { token }); setSelectedComplaint(result.complaint); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function changeUserRole(userId, role, departmentId) {
    try { await api(`/admin/users/${userId}/role`, { method: 'PATCH', token, body: JSON.stringify({ role, departmentId }) }); await loadData(token); notify('User permissions updated.'); }
    catch (err) { notify(err.message, 'error'); }
  }

  if (loading) return <div className="app-loading"><span className="brand-mark"><Sparkles size={18} /></span><span>Preparing your community…</span></div>;
  if (!user || !token) return <Login onLogin={doLogin} onRegister={doRegister} />;

  const role = user.role;
  const unreadCount = notifications.filter(n => !n.read).length;
  const canCreate = ['resident', 'moderator', 'admin'].includes(role);
  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['resident', 'moderator', 'officer', 'worker', 'supervisor', 'emergency', 'admin'] },
    { id: 'complaints', label: role === 'resident' ? 'My complaints' : 'Complaints', icon: ClipboardList, roles: ['resident', 'moderator', 'officer', 'worker', 'supervisor', 'emergency', 'admin'], count: dashboard?.stats?.open },
    { id: 'new', label: 'New complaint', icon: Plus, roles: ['resident', 'moderator', 'admin'] },
    { id: 'emergency', label: 'Emergency desk', icon: Siren, roles: ['emergency', 'admin', 'supervisor', 'officer', 'resident', 'moderator'], alert: dashboard?.stats?.critical },
    { id: 'team', label: 'Team & assignments', icon: HardHat, roles: ['officer', 'supervisor', 'admin', 'emergency'] },
    { id: 'users', label: 'User management', icon: Users, roles: ['admin'] },
    { id: 'audit', label: 'Activity log', icon: Activity, roles: ['admin'] }
  ].filter(item => item.roles.includes(role));

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><div className="brand"><span className="brand-mark"><Sparkles size={17} /></span><span>fixora<span className="brand-dot">.</span></span></div><button className="icon-btn sidebar-close" onClick={() => setMobileNav(false)}><X size={18} /></button></div>
      <div className="workspace"><span className="workspace-avatar"><Building2 size={17} /></span><span><b>Central Community</b><small>Community workspace</small></span><ChevronDown size={15} /></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="side-nav">{navItems.map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); setMobileNav(false); setSelectedComplaint(null); }}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.count > 0 && <small className="nav-count">{item.count}</small>}{item.alert > 0 && <i className="nav-alert" />}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-spark"><Sparkles size={15} /></span><b>Every report matters.</b><p>Small actions make safer, cleaner communities.</p><span className="help-link">The Fixora promise <ArrowRight size={13} /></span></div><button className="nav-item settings-link" onClick={() => notify('Profile and account settings are managed by your administrator in this starter build.', 'info')}><Settings size={18} /><span>Settings</span></button><div className="sidebar-user"><Avatar name={user.name} /><span className="sidebar-user-name"><b>{user.name}</b><small>{ROLE_LABELS[role]}</small></span><button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={17} /></button></div></div>
    </aside>
    {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)}><Menu size={20} /></button><div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><b>{navItems.find(n => n.id === page)?.label || 'Overview'}</b></div></div><div className="topbar-actions"><div className="search-box"><Search size={16} /><input placeholder="Search complaints, locations…" value={globalSearch} onChange={e => { setGlobalSearch(e.target.value); if (e.target.value) setPage('complaints'); }} /><kbd>⌘ K</kbd></div><button className={`icon-btn notification-btn ${notifOpen ? 'selected' : ''}`} onClick={() => setNotifOpen(v => !v)} title="Notifications"><Bell size={19} />{unreadCount > 0 && <i>{unreadCount > 9 ? '9+' : unreadCount}</i>}</button><div className="top-user"><Avatar name={user.name} size="sm" /><span><b>{user.name.split(' ')[0]}</b><small>{ROLE_LABELS[role]}</small></span><button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={16} /></button></div></div></header>
      {notifOpen && <div className="notification-popover"><div className="popover-head"><div><b>Notifications</b><small>{unreadCount} unread updates</small></div><button className="text-link" onClick={markAllRead}>Mark all read</button></div><div className="notification-list">{notifications.length ? notifications.slice(0, 8).map(n => <button key={n.id} className={`notification-row ${n.read ? 'read' : ''}`} onClick={() => { markNotification(n.id); setNotifOpen(false); const found = complaints.find(c => c.id === n.complaintId); if (found) openComplaint(found); }}><span className={`notification-icon ${n.type}`}><Bell size={15} /></span><span><b>{n.title}</b><small>{n.message}</small><time>{timeAgo(n.createdAt)}</time></span><i /></button>) : <div className="notification-empty">You're all caught up.</div>}</div></div>}
      <div className="content-area" onClick={() => notifOpen && setNotifOpen(false)}>
        {page === 'overview' && <Overview user={user} dashboard={dashboard} complaints={complaints} announcements={announcements} onNavigate={setPage} onOpen={openComplaint} onRefresh={() => loadData(token)} refreshing={refreshing} />}
        {page === 'complaints' && <ComplaintList complaints={complaints} user={user} search={globalSearch} onSearch={setGlobalSearch} onOpen={openComplaint} onCreate={() => setPage('new')} />}
        {page === 'new' && canCreate && <ComplaintForm categories={meta.categories} onSubmit={createComplaint} onCancel={() => setPage('overview')} />}
        {page === 'emergency' && (['resident', 'moderator'].includes(role) ? <ComplaintForm categories={meta.categories} emergency onSubmit={createComplaint} onCancel={() => setPage('overview')} /> : <EmergencyDesk complaints={complaints} user={user} onOpen={openComplaint} onNew={() => setPage('new')} />)}
        {page === 'team' && <TeamPage team={team} complaints={complaints} onOpen={openComplaint} user={user} />}
        {page === 'users' && role === 'admin' && <UsersPage users={adminUsers} departments={meta.departments} onChangeRole={changeUserRole} />}
        {page === 'audit' && role === 'admin' && <AuditPage logs={auditLogs} />}
      </div>
      <footer className="app-footer"><span>© 2026 Fixora Community Systems</span><span><i className="live-dot" /> All systems operational <span className="footer-sep">·</span> Real-time updates on</span></footer>
    </main>
    {selectedComplaint && <ComplaintModal complaint={selectedComplaint} user={user} team={team} token={token} onClose={() => setSelectedComplaint(null)} onStatus={changeStatus} onAssign={assignComplaint} onEvidence={addEvidence} onFeedback={submitFeedback} notify={notify} />}
    {toast && <div className={`toast toast-${toast.type}`}><span>{toast.type === 'error' ? <AlertCircle size={17} /> : <CheckCheck size={17} />}</span>{toast.message}<button onClick={() => setToast(null)}><X size={15} /></button></div>}
  </div>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function Overview({ user, dashboard, complaints, announcements, onNavigate, onOpen, onRefresh, refreshing }) {
  const stats = dashboard?.stats || {};
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const role = user.role;
  const hasUrgent = (dashboard?.alerts || 0) > 0;
  const statCards = [
    { label: 'Total reports', value: stats.total ?? 0, icon: ClipboardList, tone: 'sage', foot: 'Across your workspace' },
    { label: 'Needs attention', value: stats.open ?? 0, icon: Clock3, tone: 'peach', foot: `${stats.overdue || 0} overdue` },
    { label: 'In progress', value: stats.inProgress ?? 0, icon: Activity, tone: 'gold', foot: 'Being worked on' },
    { label: 'Resolved', value: stats.resolved ?? 0, icon: CheckCheck, tone: 'mint', foot: stats.avgHours != null ? `~${stats.avgHours}h avg. resolution` : 'Keep the progress going' }
  ];
  return <div className="page-wrap">
    <div className="welcome-strip"><div><span className="eyebrow eyebrow-light">{greeting.toUpperCase()}</span><h1>Good things happen<br /><em>when we fix things.</em></h1><p>{ROLE_DESCRIPTIONS[role]}</p><button className="btn btn-light" onClick={() => onNavigate(role === 'resident' ? 'new' : 'complaints')}>{role === 'resident' ? 'Report an issue' : 'View complaint queue'} <ArrowRight size={16} /></button></div><div className="welcome-illustration"><div className="sun-disc" /><div className="hill hill-back" /><div className="hill hill-front" /><div className="house-shape"><div className="house-roof" /><div className="house-body"><span /><span /><b /></div></div><span className="sparkle s-one">✦</span><span className="sparkle s-two">✦</span><span className="tiny-leaf">⌁</span></div><div className="welcome-index">YOUR COMMUNITY / TODAY</div></div>
    <div className="section-header stats-heading"><div><span className="eyebrow">YOUR OVERVIEW</span><h2>A little snapshot</h2></div><button className="subtle-btn" onClick={onRefresh}><RefreshCw size={15} className={refreshing ? 'spin' : ''} /> Refresh</button></div>
    <div className="stats-grid">{statCards.map((stat, i) => <div className="stat-card" key={stat.label}><div className={`stat-icon stat-${stat.tone}`}><stat.icon size={19} /></div><span className="stat-label">{stat.label}</span><strong>{stat.value}</strong><small>{stat.foot}</small><span className="stat-number">0{i + 1}</span></div>)}</div>
    {hasUrgent && <button className="urgent-banner" onClick={() => onNavigate('emergency')}><span className="urgent-icon"><Siren size={18} /></span><span><b>{dashboard.alerts} critical incident{dashboard.alerts === 1 ? '' : 's'} need attention</b><small>Open the emergency desk to review active reports.</small></span><ArrowRight size={18} /></button>}
    <div className="dashboard-grid"><section className="panel recent-panel"><div className="panel-heading"><div><span className="eyebrow">THE LATEST</span><h3>Recent reports</h3></div><button className="text-link" onClick={() => onNavigate('complaints')}>View all <ArrowRight size={14} /></button></div>{dashboard?.recent?.length ? <div className="recent-list">{dashboard.recent.map(item => <button className="recent-row" key={item.id} onClick={() => onOpen(item)}><span className={`category-icon ${categoryTone(item.categoryId)}`}>{categoryIcon(item.categoryId)}</span><span className="recent-main"><b>{item.title}</b><small>{item.code} <span>·</span> {item.location}</small></span><span className="recent-meta"><Badge tone={STATUS_TONES[item.status] || 'neutral'}>{item.status}</Badge><small>{timeAgo(item.updatedAt)}</small></span><ChevronRight size={16} className="recent-chevron" /></button>)}</div> : <EmptyState title="A clean slate" text="No reports are available in your workspace yet." action={<button className="text-link" onClick={() => onNavigate('new')}>Create the first report</button>} />}</section>
      <section className="panel category-panel"><div className="panel-heading"><div><span className="eyebrow">WHAT'S HAPPENING</span><h3>Reports by category</h3></div><span className="panel-mini">TOP 5</span></div>{dashboard?.byCategory?.length ? <div className="category-bars">{dashboard.byCategory.map((item, i) => <div className="bar-row" key={item.name}><div className="bar-label"><span>{item.name}</span><b>{item.count}</b></div><div className="bar-track"><span style={{ width: `${Math.max(10, (item.count / Math.max(...dashboard.byCategory.map(c => c.count))) * 100)}%`, animationDelay: `${i * 90}ms` }} /></div></div>)}</div> : <div className="chart-empty"><Gauge size={25} /><span>Category insights will appear as reports come in.</span></div>}<div className="category-foot"><span><span className="live-dot" /> Updated live</span><span>{stats.total || 0} total reports</span></div></section></div>
    <section className="announcement-strip"><div className="announcement-icon"><Sparkles size={18} /></div><div className="announcement-content"><span className="eyebrow">COMMUNITY NOTE</span><b>{announcements[0]?.title || 'A better community starts with us'}</b><p>{announcements[0]?.body || 'Share what needs attention and help make your neighborhood a better place.'}</p></div><span className="announcement-date">{announcements[0] ? timeAgo(announcements[0].createdAt) : 'Welcome'}</span></section>
    <div className="closing-note"><span>Made for the places we call home.</span><span>FIXORA <b>✳</b></span></div>
  </div>;
}

function categoryIcon(id) {
  const map = { 'cat-roads': <Wrench size={17} />, 'cat-sanitation': <Trash2 size={17} />, 'cat-water': <Droplets size={17} />, 'cat-drainage': <CloudRain size={17} />, 'cat-electricity': <Zap size={17} />, 'cat-flood': <CloudRain size={17} />, 'cat-fire': <Flame size={17} />, 'cat-accident': <CarFront size={17} />, 'cat-public-safety': <Shield size={17} />, 'cat-general': <Settings size={17} /> };
  return map[id] || <ClipboardList size={17} />;
}
function categoryTone(id) {
  if (['cat-fire', 'cat-accident', 'cat-public-safety'].includes(id)) return 'cat-coral';
  if (['cat-sanitation', 'cat-drainage'].includes(id)) return 'cat-sage';
  if (['cat-water', 'cat-flood'].includes(id)) return 'cat-mint';
  if (id === 'cat-electricity') return 'cat-gold';
  return 'cat-peach';
}

function ComplaintList({ complaints, user, search, onSearch, onOpen, onCreate }) {
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const visible = useMemo(() => complaints.filter(c => {
    const text = `${c.code} ${c.title} ${c.location} ${c.categoryName}`.toLowerCase();
    return (!search || text.includes(search.toLowerCase())) && (status === 'all' || c.status === status) && (priority === 'all' || c.priority === priority);
  }), [complaints, search, status, priority]);
  return <div className="page-wrap">
    <PageHeading eyebrow="COMPLAINT CENTER" title={user.role === 'resident' ? 'Your reports' : 'All complaints'} description="Every report has a place, a person responsible, and a path to resolution." action={['resident', 'moderator', 'admin'].includes(user.role) ? <button className="btn btn-primary" onClick={onCreate}><Plus size={17} /> New complaint</button> : null} />
    <div className="list-toolbar"><div className="toolbar-search"><Search size={16} /><input value={search} onChange={e => onSearch(e.target.value)} placeholder="Search by title, ID, or location…" /></div><div className="toolbar-filters"><select value={status} onChange={e => setStatus(e.target.value)}><option value="all">All statuses</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select><select value={priority} onChange={e => setPriority(e.target.value)}><option value="all">All priorities</option>{['low', 'medium', 'high', 'critical'].map(p => <option value={p} key={p}>{capitalize(p)} priority</option>)}</select></div></div>
    <div className="results-caption"><span><b>{visible.length}</b> {visible.length === 1 ? 'report' : 'reports'} found</span><span>Sorted by latest activity</span></div>
    {visible.length ? <div className="complaint-table-wrap"><table className="complaint-table"><thead><tr><th>Complaint</th><th>Location</th><th>Priority</th><th>Status</th><th>Last update</th><th /></tr></thead><tbody>{visible.map(item => <tr key={item.id} onClick={() => onOpen(item)}><td><div className="table-complaint"><span className={`category-icon ${categoryTone(item.categoryId)}`}>{categoryIcon(item.categoryId)}</span><span><b>{item.title}</b><small>{item.code} · {item.categoryName}</small></span></div></td><td><span className="table-location"><MapPin size={13} />{item.location}</span></td><td><Badge tone={PRIORITY_TONES[item.priority]}>{capitalize(item.priority)}</Badge></td><td><Badge tone={STATUS_TONES[item.status]} dot>{item.status}</Badge></td><td><span className="table-time">{timeAgo(item.updatedAt)}</span></td><td><ChevronRight size={17} className="table-arrow" /></td></tr>)}</tbody></table></div> : <EmptyState title="No matching reports" text="Try changing your filters or submit a new community complaint." action={['resident', 'moderator', 'admin'].includes(user.role) && <button className="btn btn-primary btn-small" onClick={onCreate}><Plus size={15} /> New complaint</button>} />}
  </div>;
}
function capitalize(s = '') { return s.charAt(0).toUpperCase() + s.slice(1); }

function ComplaintForm({ categories, onSubmit, onCancel, emergency = false }) {
  const [title, setTitle] = useState(''); const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(emergency ? 'cat-fire' : 'cat-roads');
  const [location, setLocation] = useState(''); const [priority, setPriority] = useState('medium');
  const [latitude, setLatitude] = useState(''); const [longitude, setLongitude] = useState('');
  const [files, setFiles] = useState([]); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);
  useEffect(() => { if (emergency) { setPriority('critical'); } }, [emergency]);
  function useLocation() {
    if (!navigator.geolocation) return setError('Geolocation is not supported by this browser.');
    setGpsBusy(true); setError('');
    navigator.geolocation.getCurrentPosition(pos => { setLatitude(pos.coords.latitude.toFixed(6)); setLongitude(pos.coords.longitude.toFixed(6)); setGpsBusy(false); }, () => { setError('Location permission was not available. You can enter the location manually.'); setGpsBusy(false); }, { enableHighAccuracy: true, timeout: 10000 });
  }
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await onSubmit({ title, description, categoryId, location, latitude, longitude, priority, emergency: String(emergency), attachments: files }); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="page-wrap form-page">
    <PageHeading eyebrow={emergency ? 'URGENT INCIDENT REPORTING' : 'COMMUNITY REPORTING'} title={emergency ? 'Report an emergency' : 'Something needs fixing?'} description={emergency ? 'Share the essentials so your community response team can see the incident. For immediate danger, contact official emergency services first.' : 'Tell us what is happening. We will get your report to the right people.'} action={<button className="subtle-btn" onClick={onCancel}><X size={15} /> Cancel</button>} />
    {emergency && <div className="emergency-warning"><Siren size={19} /><span><b>Critical incident channel</b><small>This creates a critical-priority internal alert for authorized coordinators. It does not dispatch public emergency services.</small></span></div>}
    <form className="form-card" onSubmit={submit}>
      <div className="form-section-head"><span className="form-step">01</span><div><h3>Tell us about the issue</h3><p>Give the report a clear title and choose the closest category.</p></div></div>
      <div className="form-grid"><div className="field field-full"><label>Complaint title <span>*</span></label><input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} required placeholder="e.g. Overflowing garbage bin near Block B" /></div>
        <div className="field"><label>Issue category <span>*</span></label><select value={categoryId} onChange={e => { const next = e.target.value; setCategoryId(next); if (!emergency) setPriority(categories.find(c => c.id === next)?.priority || 'medium'); }} required>{categories.filter(c => !emergency || ['cat-fire', 'cat-accident', 'cat-flood', 'cat-public-safety'].includes(c.id)).map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></div>
        <div className="field"><label>Urgency level</label><select value={priority} onChange={e => setPriority(e.target.value)} disabled={emergency}><option value="low">Low — can wait</option><option value="medium">Medium — needs attention</option><option value="high">High — urgent</option><option value="critical">Critical — immediate safety risk</option></select><small className="field-hint">Management may adjust priority after review.</small></div>
        <div className="field field-full"><label>What happened? <span>*</span></label><textarea value={description} onChange={e => setDescription(e.target.value)} rows={5} maxLength={3000} required placeholder="Describe the problem, how long it has been happening, and who or what is affected…" /><small className="field-hint right-hint">{description.length}/3000</small></div>
      </div>
      <div className="form-divider" />
      <div className="form-section-head"><span className="form-step">02</span><div><h3>Where is it happening?</h3><p>A precise location helps the response team find the issue faster.</p></div></div>
      <div className="form-grid"><div className="field field-full"><label>Location / area <span>*</span></label><div className="input-with-action"><MapPin size={17} /><input value={location} onChange={e => setLocation(e.target.value)} required placeholder="Street, block, landmark, or nearby building" /></div></div><div className="field"><label>Latitude <small>(optional)</small></label><input value={latitude} onChange={e => setLatitude(e.target.value)} placeholder="e.g. 25.396000" /></div><div className="field"><label>Longitude <small>(optional)</small></label><input value={longitude} onChange={e => setLongitude(e.target.value)} placeholder="e.g. 68.357800" /></div><div className="field field-full"><button type="button" className="gps-button" onClick={useLocation} disabled={gpsBusy}><LocateFixed size={16} /> {gpsBusy ? 'Getting your location…' : 'Use my current GPS location'}</button></div></div>
      <div className="form-divider" />
      <div className="form-section-head"><span className="form-step">03</span><div><h3>Add a photo <small>(optional)</small></h3><p>Photos help the team understand the issue before arriving.</p></div></div>
      <label className="upload-zone"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={e => setFiles(Array.from(e.target.files || []).slice(0, 4))} /><span className="upload-icon"><Camera size={20} /></span><b>Click to upload or drag photos here</b><small>JPG, PNG, WEBP or GIF · Up to 5 MB each · 4 images max</small>{files.length > 0 && <div className="selected-files">{files.map(file => <span key={file.name}><Check size={13} />{file.name}</span>)}</div>}</label>
      {error && <div className="error-banner"><AlertCircle size={16} />{error}</div>}
      <div className="form-actions"><span><ShieldCheck size={16} /> Your report is visible only to authorized community staff.</span><button className={`btn ${emergency ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>{busy ? 'Submitting…' : emergency ? <><Siren size={17} /> Send emergency report</> : <><Plus size={17} /> Submit complaint</>}</button></div>
    </form>
  </div>;
}

function EmergencyDesk({ complaints, user, onOpen, onNew }) {
  const critical = complaints.filter(c => c.priority === 'critical' && !['Resolved', 'Closed', 'Rejected'].includes(c.status)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const history = complaints.filter(c => c.priority === 'critical' && ['Resolved', 'Closed'].includes(c.status));
  return <div className="page-wrap"><PageHeading eyebrow="PUBLIC SAFETY & RESPONSE" title="Emergency desk" description="A focused view of critical reports that need coordinated attention." action={user.role === 'resident' || user.role === 'moderator' ? <button className="btn btn-danger" onClick={onNew}><Siren size={17} /> Report emergency</button> : <Badge tone="red" dot>Live incident monitor</Badge>} />
    <div className="emergency-hero"><div className="emergency-pulse"><Siren size={24} /></div><div><span className="eyebrow eyebrow-light">RESPONSE OVERVIEW</span><h2>{critical.length} active critical incident{critical.length === 1 ? '' : 's'}</h2><p>Critical reports are surfaced here and routed to authorized response coordinators.</p></div><div className="emergency-stat"><b>{history.length}</b><small>Resolved<br />incidents</small></div></div>
    <div className="section-header"><div><span className="eyebrow">NEEDS ATTENTION</span><h2>Active incidents</h2></div><span className="results-tag">{critical.length} ACTIVE</span></div>
    {critical.length ? <div className="incident-grid">{critical.map(c => <button className="incident-card" key={c.id} onClick={() => onOpen(c)}><div className="incident-card-top"><span className="incident-flame"><Flame size={18} /></span><Badge tone={STATUS_TONES[c.status] || 'red'}>{c.status}</Badge></div><small className="incident-code">{c.code} · {timeAgo(c.createdAt)}</small><h3>{c.title}</h3><p>{c.description}</p><div className="incident-location"><MapPin size={14} />{c.location}</div><div className="incident-card-foot"><span>{c.departmentName}</span><ArrowUpRight size={17} /></div></button>)}</div> : <EmptyState icon={ShieldCheck} title="No active critical incidents" text="There are no unresolved critical reports in your current view. Keep this desk in mind when an urgent issue is reported." />}
    <div className="safety-note"><ShieldCheck size={18} /><span><b>A reminder about real emergencies</b><small>Fixora supports internal reporting and coordination. For fire, medical, police, or rescue emergencies, contact the appropriate official emergency service immediately.</small></span></div>
  </div>;
}

function TeamPage({ team, complaints, onOpen, user }) {
  const assigned = complaints.filter(c => c.assignedTo);
  const unassigned = complaints.filter(c => !c.assignedTo && !['Resolved', 'Closed', 'Rejected'].includes(c.status));
  return <div className="page-wrap"><PageHeading eyebrow="OPERATIONS" title="Team & assignments" description="Keep work moving by seeing who is assigned and which reports still need an owner." action={<Badge tone="green" dot>{team.length} field workers available</Badge>} />
    <div className="team-stats"><div><span>Field workers</span><b>{team.length}</b></div><div><span>Assigned tasks</span><b>{assigned.length}</b></div><div><span>Awaiting assignment</span><b>{unassigned.length}</b></div></div>
    <div className="section-header"><div><span className="eyebrow">YOUR CREW</span><h2>Field team</h2></div></div>
    {team.length ? <div className="team-grid">{team.map(worker => { const jobs = complaints.filter(c => c.assignedTo === worker.id && !['Resolved', 'Closed'].includes(c.status)); return <div className="team-card" key={worker.id}><div className="team-person"><Avatar name={worker.name} size="lg" /><span><b>{worker.name}</b><small>{worker.email}</small></span><Badge tone="green">Active</Badge></div><div className="team-card-bottom"><span><b>{jobs.length}</b> active assignment{jobs.length === 1 ? '' : 's'}</span><span>{worker.departmentId === user.departmentId ? 'Your department' : 'Field team'}</span></div></div>; })}</div> : <EmptyState icon={HardHat} title="No field team found" text="There are no active field workers available in your department." />}
    <div className="section-header assignment-head"><div><span className="eyebrow">WORK QUEUE</span><h2>Assignment overview</h2></div></div>
    <div className="complaint-table-wrap"><table className="complaint-table"><thead><tr><th>Complaint</th><th>Owner</th><th>Department</th><th>Status</th><th /></tr></thead><tbody>{complaints.filter(c => !['Resolved', 'Closed', 'Rejected'].includes(c.status)).slice(0, 12).map(c => <tr key={c.id} onClick={() => onOpen(c)}><td><div className="table-complaint"><span className={`category-icon ${categoryTone(c.categoryId)}`}>{categoryIcon(c.categoryId)}</span><span><b>{c.title}</b><small>{c.code}</small></span></div></td><td>{c.assigneeName || <span className="unassigned-label">Unassigned</span>}</td><td>{c.departmentName}</td><td><Badge tone={STATUS_TONES[c.status]} dot>{c.status}</Badge></td><td><ChevronRight size={17} /></td></tr>)}</tbody></table>{complaints.filter(c => !['Resolved', 'Closed', 'Rejected'].includes(c.status)).length === 0 && <div className="inline-empty">No open work in this view.</div>}</div>
  </div>;
}

function UsersPage({ users, departments, onChangeRole }) {
  return <div className="page-wrap"><PageHeading eyebrow="ACCESS CONTROL" title="User management" description="Roles determine which areas, reports, and actions each person can access." action={<Badge tone="green" dot>RBAC enabled</Badge>} />
    <div className="rbac-note"><ShieldCheck size={19} /><span><b>Role-based access control is enforced by the API.</b><small>Changing a role changes the user's server-side permissions after their next request.</small></span></div>
    <div className="complaint-table-wrap"><table className="complaint-table users-table"><thead><tr><th>User</th><th>Current role</th><th>Department</th><th>Change access</th></tr></thead><tbody>{users.map(u => <tr key={u.id}><td><div className="table-complaint"><Avatar name={u.name} /><span><b>{u.name}</b><small>{u.email}</small></span></div></td><td><Badge tone={u.role === 'admin' ? 'green' : 'neutral'}>{ROLE_LABELS[u.role]}</Badge></td><td>{departments.find(d => d.id === u.departmentId)?.name || '—'}</td><td><UserAccessEditor user={u} departments={departments} onSave={onChangeRole} /></td></tr>)}</tbody></table></div>
    <div className="permission-footnote"><LockIcon /><span><b>Least privilege by design</b><small>Residents only see their own reports. Moderators are area-scoped. Department roles are department-scoped. Field workers see assigned tasks. Admins can manage the whole platform.</small></span></div>
  </div>;
}
function LockIcon() { return <ShieldCheck size={19} />; }

function UserAccessEditor({ user, departments, onSave }) {
  const [role, setRole] = useState(user.role);
  const [departmentId, setDepartmentId] = useState(user.departmentId || '');
  useEffect(() => { setRole(user.role); setDepartmentId(user.departmentId || ''); }, [user.role, user.departmentId]);
  const changed = role !== user.role || (departmentId || null) !== (user.departmentId || null);
  return <div className="user-edit-controls"><select value={role} onChange={e => setRole(e.target.value)}><option value="resident">Resident</option><option value="moderator">Moderator</option><option value="officer">Officer</option><option value="worker">Field worker</option><option value="supervisor">Supervisor</option><option value="emergency">Emergency</option><option value="admin">Admin</option></select><select value={departmentId} onChange={e => setDepartmentId(e.target.value)}><option value="">No department</option>{departments.map(d => <option value={d.id} key={d.id}>{d.name}</option>)}</select><button className="btn btn-dark btn-small" disabled={!changed} onClick={() => onSave(user.id, role, departmentId || null)}>Save</button></div>;
}

function AuditPage({ logs }) {
  return <div className="page-wrap"><PageHeading eyebrow="SECURITY & ACCOUNTABILITY" title="Activity log" description="A traceable history of key actions carried out across the platform." action={<Badge tone="neutral">Latest 100 events</Badge>} />
    <div className="audit-list">{logs.length ? logs.map(log => <div className="audit-row" key={log.id}><span className="audit-symbol"><Activity size={16} /></span><span className="audit-main"><b>{log.userName}</b> {log.action}<small>{log.entityType} · {log.entityId} {log.details ? `· ${log.details}` : ''}</small></span><time>{formatDate(log.createdAt)}</time></div>) : <EmptyState title="Nothing to show yet" text="Important admin and complaint actions will appear here." />}</div>
  </div>;
}

function ComplaintModal({ complaint, user, team, token, onClose, onStatus, onAssign, onEvidence, onFeedback, notify }) {
  const [status, setStatus] = useState(complaint.status); const [note, setNote] = useState(''); const [workerId, setWorkerId] = useState(complaint.assignedTo || '');
  const [busy, setBusy] = useState(false); const [fileBusy, setFileBusy] = useState(false); const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [rating, setRating] = useState('5'); const [feedbackNote, setFeedbackNote] = useState('');
  const canStatus = ['admin', 'moderator', 'officer', 'worker', 'supervisor', 'emergency'].includes(user.role) || (user.role === 'resident' && complaint.createdBy === user.id && ['Resolved', 'Closed'].includes(complaint.status));
  const allowedStatuses = user.role === 'resident' ? ['Reopened'] : user.role === 'worker' ? ['In Progress', 'On Hold', 'Resolved'] : user.role === 'moderator' ? ['Received', 'Under Review', 'Verified', 'Rejected'] : user.role === 'emergency' ? ['Received', 'Under Review', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed'] : STATUSES;
  const canAssign = ['officer', 'supervisor', 'admin'].includes(user.role);
  const canAddEvidence = user.role === 'admin' || user.role === 'moderator' || user.role === 'officer' || user.role === 'supervisor' || (user.role === 'worker' && complaint.assignedTo === user.id) || (user.role === 'resident' && complaint.createdBy === user.id) || (user.role === 'emergency' && complaint.priority === 'critical');
  const alreadyRated = (complaint.feedback || []).some(f => f.userId === user.id);
  const canRate = user.role === 'resident' && complaint.createdBy === user.id && ['Resolved', 'Closed'].includes(complaint.status) && !alreadyRated;
  const visibleTeam = team.filter(t => t.departmentId === complaint.departmentId);
  async function saveStatus() { if (status === complaint.status) return; setBusy(true); try { await onStatus(complaint.id, status, note); setNote(''); } catch (e) { notify(e.message, 'error'); } finally { setBusy(false); } }
  async function saveAssignment() { if (!workerId) return; setBusy(true); try { await onAssign(complaint.id, workerId); } catch (e) { notify(e.message, 'error'); } finally { setBusy(false); } }
  async function handleDownload(file) { setFileBusy(true); try { await downloadFile(file.filename, token); } catch (e) { notify(e.message, 'error'); } finally { setFileBusy(false); } }
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><section className="complaint-modal"><div className="modal-top"><div><span className="eyebrow">COMPLAINT DETAILS</span><span className="modal-code">{complaint.code}</span></div><button className="icon-btn" onClick={onClose}><X size={19} /></button></div><div className="modal-scroll"><div className="detail-heading"><span className={`category-icon ${categoryTone(complaint.categoryId)}`}>{categoryIcon(complaint.categoryId)}</span><div><div className="detail-badges"><Badge tone={STATUS_TONES[complaint.status]} dot>{complaint.status}</Badge><Badge tone={PRIORITY_TONES[complaint.priority]}>{capitalize(complaint.priority)} priority</Badge></div><h2>{complaint.title}</h2><p>{complaint.categoryName} <span>·</span> Reported by {complaint.residentName}</p></div></div>
      {complaint.priority === 'critical' && <div className="detail-alert"><Siren size={17} /><span><b>Critical incident</b><small>Visible to authorized emergency coordination roles.</small></span></div>}
      <div className="detail-description"><span className="eyebrow">DESCRIPTION</span><p>{complaint.description}</p></div>
      <div className="detail-meta-grid"><div><small><MapPin size={13} /> LOCATION</small><b>{complaint.location}</b>{complaint.latitude && complaint.longitude && <a href={`https://www.openstreetmap.org/?mlat=${complaint.latitude}&mlon=${complaint.longitude}#map=17/${complaint.latitude}/${complaint.longitude}`} target="_blank" rel="noreferrer">Open map <ExternalLink size={12} /></a>}</div><div><small><Building2 size={13} /> DEPARTMENT</small><b>{complaint.departmentName}</b></div><div><small><Clock3 size={13} /> CREATED</small><b>{formatDate(complaint.createdAt)}</b></div><div><small><Users size={13} /> ASSIGNED TO</small><b>{complaint.assigneeName || 'Not assigned yet'}</b></div></div>
      {complaint.attachments?.length > 0 && <div className="detail-attachments"><span className="eyebrow">ATTACHMENTS</span>{complaint.attachments.map(file => <button key={file.filename} onClick={() => handleDownload(file)} disabled={fileBusy}><span className="attachment-icon"><Camera size={15} /></span><span><b>{file.originalName}</b><small>{(file.size / 1024).toFixed(0)} KB</small></span><Download size={15} /></button>)}</div>}
      {canAddEvidence && <div className="detail-action-card"><div className="detail-action-title"><Camera size={16} /><b>Add photos / work evidence</b></div><div className="detail-action-row evidence-row"><label className="evidence-picker"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={e => setEvidenceFiles(Array.from(e.target.files || []).slice(0, 4))} />{evidenceFiles.length ? `${evidenceFiles.length} image(s) selected` : 'Choose images'}</label><button className="btn btn-dark btn-small" disabled={!evidenceFiles.length || busy} onClick={async () => { setBusy(true); try { await onEvidence(complaint.id, evidenceFiles); setEvidenceFiles([]); } catch (e) { notify(e.message, 'error'); } finally { setBusy(false); } }}>Upload</button></div><small className="field-hint">Up to 4 JPG, PNG, WEBP, or GIF images; max 5 MB each.</small></div>}
      {canRate && <div className="detail-action-card"><div className="detail-action-title"><Sparkles size={16} /><b>How was the resolution?</b></div><div className="detail-action-row"><select value={rating} onChange={e => setRating(e.target.value)}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select><button className="btn btn-primary btn-small" disabled={busy} onClick={async () => { setBusy(true); try { await onFeedback(complaint.id, { rating: Number(rating), comments: feedbackNote }); } catch (e) { notify(e.message, 'error'); } finally { setBusy(false); } }}>Send feedback</button></div><textarea value={feedbackNote} onChange={e => setFeedbackNote(e.target.value)} rows={2} placeholder="Share a short note about the resolution…" /></div>}
      {alreadyRated && <div className="feedback-thanks"><CheckCheck size={15} /> You rated this resolution {(complaint.feedback || []).find(f => f.userId === user.id)?.rating}/5. Thank you for your feedback.</div>}
      {canAssign && <div className="detail-action-card"><div className="detail-action-title"><HardHat size={16} /><b>Assign field worker</b></div><div className="detail-action-row"><select value={workerId} onChange={e => setWorkerId(e.target.value)}><option value="">Choose a worker…</option>{visibleTeam.map(w => <option value={w.id} key={w.id}>{w.name}</option>)}</select><button className="btn btn-dark btn-small" disabled={!workerId || busy} onClick={saveAssignment}>Assign</button></div>{visibleTeam.length === 0 && <small className="field-hint">No active field worker is registered in this department yet.</small>}</div>}
      {canStatus && <div className="detail-action-card"><div className="detail-action-title"><RefreshCw size={16} /><b>Update complaint status</b></div><div className="detail-action-row"><select value={status} onChange={e => setStatus(e.target.value)}>{allowedStatuses.map(s => <option key={s}>{s}</option>)}</select><button className="btn btn-primary btn-small" disabled={status === complaint.status || busy} onClick={saveStatus}>{busy ? 'Saving…' : 'Save update'}</button></div><textarea value={note} onChange={e => setNote(e.target.value)} rows={2} placeholder="Add a note about this update (optional)…" /></div>}
      <div className="timeline-block"><span className="eyebrow">ACTIVITY TIMELINE</span><div className="timeline">{[...(complaint.history || [])].reverse().map((event, i) => <div className="timeline-item" key={event.id || i}><span className={`timeline-dot ${i === 0 ? 'current' : ''}`} /><div><div className="timeline-head"><b>{event.status}</b><time>{timeAgo(event.at)}</time></div><p>{event.note || 'Status updated.'}</p><small>By {event.actorName}</small></div></div>)}</div></div>
      <div className="modal-bottom"><span><ShieldCheck size={15} /> Changes are recorded in the activity history.</span><button className="subtle-btn" onClick={onClose}>Done</button></div>
    </div></section></div>;
}

export default App;
