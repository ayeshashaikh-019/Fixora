import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { Server } from 'socket.io';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'node:url';
import {
  SERVER_ROOT, UPLOAD_DIR, ensureStore, readStore, updateStore,
  publicUser, addNotification, addAudit, appendHistory, getScope, makeId, writeStore
} from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET || 'fixora-local-development-secret-change-before-deployment';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

ensureStore();
if (!process.env.JWT_SECRET) console.warn('[Fixora] Using development JWT secret. Set JWT_SECRET before deployment.');

const io = new Server(server, { cors: { origin: CLIENT_ORIGIN, methods: ['GET', 'POST', 'PATCH', 'DELETE'] } });
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false }));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 8);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype)) return cb(new Error('Only JPG, PNG, WEBP, or GIF images are allowed.'));
    cb(null, true);
  }
});

function signToken(user) {
  return jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '12h' });
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const db = readStore();
    const user = db.users.find(u => u.id === payload.sub && u.active);
    if (!user) return res.status(401).json({ message: 'Your account is unavailable. Please sign in again.' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'You do not have permission to perform this action.' });
}

function canSeeComplaint(user, complaint) { return getScope(user, complaint); }
function safeComplaint(complaint, db) {
  const resident = db.users.find(u => u.id === complaint.createdBy);
  const assignee = db.users.find(u => u.id === complaint.assignedTo);
  const department = db.departments.find(d => d.id === complaint.departmentId);
  return {
    ...complaint,
    residentName: resident?.name || 'Community resident',
    assigneeName: assignee?.name || null,
    departmentName: department?.name || 'Unassigned department'
  };
}
function emitRefresh() { io.emit('refresh'); }
function makeCode(db) {
  const max = db.complaints.reduce((n, c) => Math.max(n, Number(String(c.code || '').replace('FX-', '')) || 1000), 1000);
  return `FX-${max + 1}`;
}
function getPriorityFor(category, requested) {
  const allowed = ['low', 'medium', 'high', 'critical'];
  if (requested && allowed.includes(requested)) return requested;
  return category?.priority || 'medium';
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', app: 'Fixora API', time: new Date().toISOString() }));

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
  const db = readStore();
  const user = db.users.find(u => u.email.toLowerCase() === String(email).trim().toLowerCase());
  if (!user || !user.active || !(await bcrypt.compare(String(password), user.passwordHash))) {
    return res.status(401).json({ message: 'The email or password is incorrect.' });
  }
  updateStore(store => addAudit(store, user, 'login', 'user', user.id));
  return res.json({ token: signToken(user), user: publicUser(user) });
});


app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanName.length < 2 || cleanName.length > 80) return res.status(400).json({ message: 'Please enter a name between 2 and 80 characters.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return res.status(400).json({ message: 'Please enter a valid email address.' });
  if (String(password || '').length < 8) return res.status(400).json({ message: 'Your password must be at least 8 characters.' });
  const existing = readStore().users.some(u => u.email.toLowerCase() === cleanEmail);
  if (existing) return res.status(409).json({ message: 'An account with this email already exists.' });
  const user = {
    id: makeId('u'), name: cleanName, email: cleanEmail,
    passwordHash: await bcrypt.hash(String(password), 10), role: 'resident',
    areaId: 'area-central', departmentId: null, active: true, createdAt: new Date().toISOString()
  };
  const created = updateStore(db => {
    if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) return null;
    db.users.push(user);
    addAudit(db, user, 'registered account', 'user', user.id);
    db.users.filter(u => u.active && (u.role === 'admin' || (u.role === 'moderator' && u.areaId === user.areaId)))
      .forEach(u => addNotification(db, u.id, 'New resident joined', `${user.name} joined Central Community.`, 'update'));
    return user;
  });
  if (!created) return res.status(409).json({ message: 'An account with this email already exists.' });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

app.get('/api/meta', authenticate, (_req, res) => {
  const db = readStore();
  res.json({ categories: db.categories, departments: db.departments, areas: db.areas, roles: db.roles });
});

app.get('/api/dashboard', authenticate, (req, res) => {
  const db = readStore();
  const visible = db.complaints.filter(c => canSeeComplaint(req.user, c));
  const count = status => visible.filter(c => c.status === status).length;
  const priorityCount = priority => visible.filter(c => c.priority === priority).length;
  const avgHours = (() => {
    const resolved = visible.filter(c => ['Resolved', 'Closed'].includes(c.status));
    if (!resolved.length) return null;
    const hours = resolved.map(c => Math.max(0, (new Date(c.updatedAt) - new Date(c.createdAt)) / 36e5));
    return Math.round(hours.reduce((a, b) => a + b, 0) / hours.length);
  })();
  const byCategory = db.categories.map(cat => ({ name: cat.name, count: visible.filter(c => c.categoryId === cat.id).length })).filter(x => x.count > 0).sort((a, b) => b.count - a.count).slice(0, 5);
  const recent = [...visible].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 5).map(c => safeComplaint(c, db));
  const alerts = visible.filter(c => c.priority === 'critical' && !['Resolved', 'Closed'].includes(c.status)).length;
  res.json({
    stats: { total: visible.length, open: visible.filter(c => !['Resolved', 'Closed', 'Rejected'].includes(c.status)).length, inProgress: count('In Progress'), resolved: count('Resolved') + count('Closed'), critical: priorityCount('critical'), overdue: visible.filter(c => c.deadline && new Date(c.deadline) < new Date() && !['Resolved', 'Closed', 'Rejected'].includes(c.status)).length, avgHours },
    byCategory, recent, alerts
  });
});

app.get('/api/complaints', authenticate, (req, res) => {
  const db = readStore();
  const { status, priority, q } = req.query;
  let items = db.complaints.filter(c => canSeeComplaint(req.user, c));
  if (status && status !== 'all') items = items.filter(c => c.status === status);
  if (priority && priority !== 'all') items = items.filter(c => c.priority === priority);
  if (q) {
    const needle = String(q).toLowerCase();
    items = items.filter(c => [c.code, c.title, c.description, c.location, c.categoryName].some(v => String(v || '').toLowerCase().includes(needle)));
  }
  items.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json({ complaints: items.map(c => safeComplaint(c, db)) });
});

app.get('/api/complaints/:id', authenticate, (req, res) => {
  const db = readStore();
  const complaint = db.complaints.find(c => c.id === req.params.id || c.code === req.params.id);
  if (!complaint || !canSeeComplaint(req.user, complaint)) return res.status(404).json({ message: 'Complaint not found.' });
  res.json({ complaint: safeComplaint(complaint, db) });
});

app.post('/api/complaints', authenticate, requireRole('resident', 'moderator', 'admin'), upload.array('attachments', 4), (req, res) => {
  const { title, description, categoryId, location, latitude, longitude, priority, emergency } = req.body || {};
  if (!title?.trim() || !description?.trim() || !categoryId || !location?.trim()) return res.status(400).json({ message: 'Title, description, category, and location are required.' });
  const db = readStore();
  const category = db.categories.find(c => c.id === categoryId);
  if (!category) return res.status(400).json({ message: 'Please select a valid complaint category.' });
  const isEmergency = String(emergency) === 'true';
  const chosenPriority = isEmergency ? 'critical' : getPriorityFor(category, priority);
  const item = {
    id: makeId('c'), code: makeCode(db), title: title.trim().slice(0, 120), description: description.trim().slice(0, 3000),
    categoryId: category.id, categoryName: category.name,
    departmentId: isEmergency ? 'dept-safety' : category.departmentId,
    areaId: req.user.areaId || 'area-central', location: location.trim().slice(0, 180),
    latitude: latitude ? Number(latitude) : null, longitude: longitude ? Number(longitude) : null,
    priority: chosenPriority, status: 'Submitted', createdBy: req.user.id, assignedTo: null, assignedBy: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    attachments: (req.files || []).map(file => ({ filename: file.filename, originalName: file.originalname, mimeType: file.mimetype, size: file.size })),
    history: [{ id: makeId('h'), status: 'Submitted', note: isEmergency ? 'Emergency incident submitted. An internal alert has been generated.' : 'Complaint submitted.', actorId: req.user.id, actorName: req.user.name, at: new Date().toISOString() }]
  };
  db.complaints.unshift(item);
  const recipients = db.users.filter(u => u.active && (
    u.role === 'admin' || (u.role === 'moderator' && u.areaId === item.areaId) || (chosenPriority === 'critical' && u.role === 'emergency') || ((u.role === 'officer' || u.role === 'supervisor') && u.departmentId === item.departmentId)
  ));
  recipients.forEach(u => addNotification(db, u.id, chosenPriority === 'critical' ? 'Critical incident reported' : 'New complaint received', `${item.code}: ${item.title}`, chosenPriority === 'critical' ? 'alert' : 'update', item.id));
  addAudit(db, req.user, 'created complaint', 'complaint', item.id, item.code);
  // write once after all related records have been prepared
  writeStore(db);
  emitRefresh();
  res.status(201).json({ complaint: safeComplaint(item, db) });
});

app.patch('/api/complaints/:id/status', authenticate, (req, res) => {
  const { status, note } = req.body || {};
  const allowed = ['Received', 'Under Review', 'Verified', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed', 'Rejected', 'Reopened'];
  if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid complaint status.' });
  const db = readStore();
  const c = db.complaints.find(item => item.id === req.params.id);
  if (!c || !canSeeComplaint(req.user, c)) return res.status(404).json({ message: 'Complaint not found.' });

  const role = req.user.role;
  let permitted = false;
  if (role === 'admin') permitted = true;
  else if (role === 'resident') permitted = c.createdBy === req.user.id && ['Reopened'].includes(status) && ['Resolved', 'Closed'].includes(c.status);
  else if (role === 'moderator') permitted = ['Received', 'Under Review', 'Verified', 'Rejected'].includes(status) && c.areaId === req.user.areaId;
  else if (role === 'worker') permitted = c.assignedTo === req.user.id && ['In Progress', 'On Hold', 'Resolved'].includes(status);
  else if (role === 'officer' || role === 'supervisor') permitted = ['Received', 'Under Review', 'Verified', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed', 'Rejected', 'Reopened'].includes(status);
  else if (role === 'emergency') permitted = (c.priority === 'critical' || c.departmentId === 'dept-safety') && ['Received', 'Under Review', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed'].includes(status);
  if (!permitted) return res.status(403).json({ message: 'Your role cannot make this status change.' });
  if (status === 'Closed' && !['Resolved', 'Closed'].includes(c.status) && role !== 'admin') return res.status(400).json({ message: 'A complaint must be resolved before it can be closed.' });
  appendHistory(c, status, String(note || '').slice(0, 500), req.user);
  addAudit(db, req.user, `changed status to ${status}`, 'complaint', c.id, c.code);
  const recipients = db.users.filter(u => u.id === c.createdBy || u.id === c.assignedTo || u.role === 'admin');
  recipients.forEach(u => addNotification(db, u.id, 'Complaint update', `${c.code} is now ${status}.`, status === 'Rejected' ? 'warning' : 'update', c.id));
  writeStore(db);
  emitRefresh();
  res.json({ complaint: safeComplaint(c, db) });
});

app.post('/api/complaints/:id/assign', authenticate, requireRole('officer', 'supervisor', 'admin'), (req, res) => {
  const { workerId } = req.body || {};
  const db = readStore();
  const c = db.complaints.find(item => item.id === req.params.id);
  if (!c || !canSeeComplaint(req.user, c)) return res.status(404).json({ message: 'Complaint not found.' });
  const worker = db.users.find(u => u.id === workerId && u.active && u.role === 'worker' && u.departmentId === c.departmentId);
  if (!worker) return res.status(400).json({ message: 'Choose an active field worker from this complaint department.' });
  c.assignedTo = worker.id;
  c.assignedBy = req.user.id;
  if (c.status === 'Submitted' || c.status === 'Verified' || c.status === 'Received') appendHistory(c, 'Assigned', `Assigned to ${worker.name}.`, req.user);
  else c.updatedAt = new Date().toISOString();
  addNotification(db, worker.id, 'New task assigned', `You have been assigned ${c.code}: ${c.title}`, 'assignment', c.id);
  addNotification(db, c.createdBy, 'Complaint assigned', `${c.code} has been assigned to a response team.`, 'update', c.id);
  addAudit(db, req.user, 'assigned complaint', 'complaint', c.id, `${c.code} -> ${worker.name}`);
  writeStore(db);
  emitRefresh();
  res.json({ complaint: safeComplaint(c, db) });
});


app.post('/api/complaints/:id/attachments', authenticate, upload.array('attachments', 4), (req, res) => {
  const db = readStore();
  const c = db.complaints.find(item => item.id === req.params.id);
  if (!c || !canSeeComplaint(req.user, c)) return res.status(404).json({ message: 'Complaint not found.' });
  const allowed = req.user.role === 'admin' || req.user.role === 'moderator' || req.user.role === 'officer' || req.user.role === 'supervisor' ||
    (req.user.role === 'worker' && c.assignedTo === req.user.id) || (req.user.role === 'resident' && c.createdBy === req.user.id) ||
    (req.user.role === 'emergency' && (c.priority === 'critical' || c.departmentId === 'dept-safety'));
  if (!allowed) return res.status(403).json({ message: 'You cannot add evidence to this complaint.' });
  if (!req.files?.length) return res.status(400).json({ message: 'Choose at least one image to upload.' });
  c.attachments ??= [];
  const added = req.files.map(file => ({ filename: file.filename, originalName: file.originalname, mimeType: file.mimetype, size: file.size }));
  c.attachments.push(...added);
  c.updatedAt = new Date().toISOString();
  c.history ??= [];
  c.history.push({ id: makeId('h'), status: c.status, note: `${added.length} evidence image(s) added.`, actorId: req.user.id, actorName: req.user.name, at: c.updatedAt });
  addNotification(db, c.createdBy, 'New complaint evidence', `New evidence was added to ${c.code}.`, 'update', c.id);
  addAudit(db, req.user, 'added complaint evidence', 'complaint', c.id, `${added.length} file(s)`);
  writeStore(db);
  emitRefresh();
  res.status(201).json({ complaint: safeComplaint(c, db) });
});

app.post('/api/complaints/:id/feedback', authenticate, (req, res) => {
  const { rating, comments } = req.body || {};
  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) return res.status(400).json({ message: 'Choose a rating from 1 to 5.' });
  const db = readStore();
  const c = db.complaints.find(item => item.id === req.params.id);
  if (!c || c.createdBy !== req.user.id || !['Resolved', 'Closed'].includes(c.status)) return res.status(404).json({ message: 'A resolved complaint belonging to you is required to leave feedback.' });
  c.feedback ??= [];
  const existingFeedback = c.feedback.find(f => f.userId === req.user.id);
  if (existingFeedback) return res.status(409).json({ message: 'You have already submitted feedback for this complaint.' });
  c.feedback.push({ id: makeId('fb'), userId: req.user.id, userName: req.user.name, rating: numericRating, comments: String(comments || '').slice(0, 500), createdAt: new Date().toISOString() });
  addAudit(db, req.user, 'submitted complaint feedback', 'complaint', c.id, `rating=${numericRating}`);
  writeStore(db);
  emitRefresh();
  res.status(201).json({ complaint: safeComplaint(c, db) });
});

app.get('/api/team', authenticate, requireRole('officer', 'supervisor', 'admin', 'emergency'), (req, res) => {
  const db = readStore();
  let users = db.users.filter(u => u.active && u.role === 'worker');
  if (req.user.role !== 'admin' && req.user.role !== 'emergency') users = users.filter(u => u.departmentId === req.user.departmentId);
  res.json({ team: users.map(publicUser) });
});

app.get('/api/notifications', authenticate, (req, res) => {
  const db = readStore();
  res.json({ notifications: db.notifications.filter(n => n.userId === req.user.id).slice(0, 30) });
});

app.patch('/api/notifications/:id/read', authenticate, (req, res) => {
  const db = readStore();
  const n = db.notifications.find(item => item.id === req.params.id && item.userId === req.user.id);
  if (!n) return res.status(404).json({ message: 'Notification not found.' });
  n.read = true;
  writeStore(db);
  res.json({ success: true });
});

app.post('/api/notifications/read-all', authenticate, (req, res) => {
  const db = readStore();
  db.notifications.forEach(n => { if (n.userId === req.user.id) n.read = true; });
  writeStore(db);
  res.json({ success: true });
});

app.get('/api/announcements', authenticate, (req, res) => {
  const db = readStore();
  res.json({ announcements: db.announcements.filter(a => !a.areaId || a.areaId === req.user.areaId) });
});

app.get('/api/admin/users', authenticate, requireRole('admin'), (_req, res) => {
  const db = readStore();
  res.json({ users: db.users.map(publicUser) });
});

app.patch('/api/admin/users/:id/role', authenticate, requireRole('admin'), (req, res) => {
  const { role, departmentId, areaId } = req.body || {};
  const allowedRoles = ['resident', 'moderator', 'officer', 'worker', 'supervisor', 'emergency', 'admin'];
  if (!allowedRoles.includes(role)) return res.status(400).json({ message: 'Invalid role.' });
  const db = readStore();
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  user.role = role;
  user.departmentId = departmentId || null;
  user.areaId = areaId || user.areaId;
  addAudit(db, req.user, 'changed user role', 'user', user.id, `role=${role}`);
  writeStore(db);
  emitRefresh();
  res.json({ user: publicUser(user) });
});

app.get('/api/admin/audit', authenticate, requireRole('admin'), (_req, res) => {
  const db = readStore();
  res.json({ logs: db.auditLogs.slice(0, 100) });
});

// Attachments are delivered only after the caller is authenticated and can see the related complaint.
app.get('/api/files/:filename', authenticate, (req, res) => {
  const db = readStore();
  const related = db.complaints.find(c => (c.attachments || []).some(a => a.filename === req.params.filename));
  if (!related || !canSeeComplaint(req.user, related)) return res.status(404).json({ message: 'File not found.' });
  const filePath = path.join(UPLOAD_DIR, path.basename(req.params.filename));
  if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File not found.' });
  res.sendFile(filePath);
});

const clientDist = path.resolve(SERVER_ROOT, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err instanceof multer.MulterError) return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 5 MB or smaller.' : 'Too many or invalid attachments.' });
  res.status(400).json({ message: err.message || 'Something went wrong.' });
});

io.on('connection', socket => {
  socket.on('authenticate', token => {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const db = readStore();
      const user = db.users.find(u => u.id === payload.sub && u.active);
      if (user) socket.join(`user:${user.id}`);
    } catch { /* unauthenticated sockets receive only generic refresh signals */ }
  });
});

server.listen(PORT, () => console.log(`\nFixora API running at http://localhost:${PORT}\n`));
