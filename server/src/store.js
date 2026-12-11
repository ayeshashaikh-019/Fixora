import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(SERVER_ROOT, 'data');
export const UPLOAD_DIR = path.join(SERVER_ROOT, 'uploads');
export const DB_FILE = path.join(DATA_DIR, 'db.json');

const now = () => new Date().toISOString();
const daysAgo = (days, hours = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hours, 15, 0, 0);
  return d.toISOString();
};

function createSeed() {
  const hash = bcrypt.hashSync('Fixora@123', 10);
  const users = [
    { id: 'u-admin', name: 'Maya Admin', email: 'admin@fixora.local', passwordHash: hash, role: 'admin', areaId: 'area-central', departmentId: null, active: true },
    { id: 'u-resident', name: 'Ayesha Resident', email: 'resident@fixora.local', passwordHash: hash, role: 'resident', areaId: 'area-central', departmentId: null, active: true },
    { id: 'u-moderator', name: 'Hamza Moderator', email: 'moderator@fixora.local', passwordHash: hash, role: 'moderator', areaId: 'area-central', departmentId: null, active: true },
    { id: 'u-officer', name: 'Sara Officer', email: 'officer@fixora.local', passwordHash: hash, role: 'officer', areaId: 'area-central', departmentId: 'dept-roads', active: true },
    { id: 'u-worker', name: 'Usman Field Worker', email: 'worker@fixora.local', passwordHash: hash, role: 'worker', areaId: 'area-central', departmentId: 'dept-roads', active: true },
    { id: 'u-supervisor', name: 'Noor Supervisor', email: 'supervisor@fixora.local', passwordHash: hash, role: 'supervisor', areaId: 'area-central', departmentId: 'dept-roads', active: true },
    { id: 'u-emergency', name: 'Ali Emergency Coordinator', email: 'emergency@fixora.local', passwordHash: hash, role: 'emergency', areaId: 'area-central', departmentId: 'dept-safety', active: true }
  ];

  const categories = [
    { id: 'cat-roads', name: 'Roads & infrastructure', departmentId: 'dept-roads', icon: 'road', priority: 'medium' },
    { id: 'cat-sanitation', name: 'Sanitation & garbage', departmentId: 'dept-sanitation', icon: 'trash', priority: 'medium' },
    { id: 'cat-water', name: 'Water supply & leakage', departmentId: 'dept-water', icon: 'droplets', priority: 'high' },
    { id: 'cat-drainage', name: 'Drainage & sewerage', departmentId: 'dept-water', icon: 'waves', priority: 'high' },
    { id: 'cat-electricity', name: 'Electricity & streetlights', departmentId: 'dept-maintenance', icon: 'zap', priority: 'high' },
    { id: 'cat-flood', name: 'Flooding & waterlogging', departmentId: 'dept-safety', icon: 'cloud-rain', priority: 'high' },
    { id: 'cat-fire', name: 'Fire & smoke', departmentId: 'dept-safety', icon: 'flame', priority: 'critical' },
    { id: 'cat-accident', name: 'Road accident', departmentId: 'dept-safety', icon: 'car', priority: 'critical' },
    { id: 'cat-public-safety', name: 'Public safety hazard', departmentId: 'dept-safety', icon: 'shield-alert', priority: 'high' },
    { id: 'cat-general', name: 'General maintenance', departmentId: 'dept-maintenance', icon: 'wrench', priority: 'low' }
  ];

  const complaints = [
    {
      id: 'c-1001', code: 'FX-1001', title: 'Large pothole near the community gate',
      description: 'A deep pothole has formed near the main entrance. Motorcycles are swerving around it and it may cause an accident.',
      categoryId: 'cat-roads', categoryName: 'Roads & infrastructure', departmentId: 'dept-roads', areaId: 'area-central',
      location: 'Main Gate, Block A', latitude: 25.3960, longitude: 68.3578, priority: 'high', status: 'In Progress',
      createdBy: 'u-resident', assignedTo: 'u-worker', assignedBy: 'u-officer', createdAt: daysAgo(1), updatedAt: daysAgo(0, 9),
      attachments: [], history: [
        { id: randomUUID(), status: 'Submitted', note: 'Complaint submitted by resident.', actorId: 'u-resident', actorName: 'Ayesha Resident', at: daysAgo(1) },
        { id: randomUUID(), status: 'Assigned', note: 'Assigned to Road & Infrastructure team.', actorId: 'u-officer', actorName: 'Sara Officer', at: daysAgo(0, 8) },
        { id: randomUUID(), status: 'In Progress', note: 'Field team is inspecting the location.', actorId: 'u-worker', actorName: 'Usman Field Worker', at: daysAgo(0, 9) }
      ]
    },
    {
      id: 'c-1002', code: 'FX-1002', title: 'Overflowing garbage bin on Garden Street',
      description: 'The public bin has been overflowing since yesterday. Waste is spreading onto the footpath.',
      categoryId: 'cat-sanitation', categoryName: 'Sanitation & garbage', departmentId: 'dept-sanitation', areaId: 'area-central',
      location: 'Garden Street, Block B', latitude: 25.3982, longitude: 68.3601, priority: 'medium', status: 'Verified',
      createdBy: 'u-resident', assignedTo: null, assignedBy: null, createdAt: daysAgo(0, 8), updatedAt: daysAgo(0, 8),
      attachments: [], history: [
        { id: randomUUID(), status: 'Submitted', note: 'Complaint submitted by resident.', actorId: 'u-resident', actorName: 'Ayesha Resident', at: daysAgo(0, 8) },
        { id: randomUUID(), status: 'Verified', note: 'Location and complaint details verified.', actorId: 'u-moderator', actorName: 'Hamza Moderator', at: daysAgo(0, 7) }
      ]
    },
    {
      id: 'c-1003', code: 'FX-1003', title: 'Smoke coming from an electrical panel',
      description: 'Residents have reported smoke near the shared electrical panel. Keep a safe distance and contact official emergency services if there is immediate danger.',
      categoryId: 'cat-fire', categoryName: 'Fire & smoke', departmentId: 'dept-safety', areaId: 'area-central',
      location: 'Parking area, Block C', latitude: 25.3991, longitude: 68.3552, priority: 'critical', status: 'Assigned',
      createdBy: 'u-resident', assignedTo: null, assignedBy: null, createdAt: daysAgo(0, 11), updatedAt: daysAgo(0, 11),
      attachments: [], history: [
        { id: randomUUID(), status: 'Submitted', note: 'Critical incident reported. Internal emergency alert created.', actorId: 'u-resident', actorName: 'Ayesha Resident', at: daysAgo(0, 11) },
        { id: randomUUID(), status: 'Assigned', note: 'Emergency coordinator notified for follow-up.', actorId: 'u-emergency', actorName: 'Ali Emergency Coordinator', at: daysAgo(0, 10) }
      ]
    },
    {
      id: 'c-1004', code: 'FX-1004', title: 'Streetlight not working on Lane 4',
      description: 'The streetlight outside houses 18–22 has not been working for three nights.',
      categoryId: 'cat-electricity', categoryName: 'Electricity & streetlights', departmentId: 'dept-maintenance', areaId: 'area-central',
      location: 'Lane 4, Block A', latitude: null, longitude: null, priority: 'low', status: 'Resolved',
      createdBy: 'u-resident', assignedTo: null, assignedBy: null, createdAt: daysAgo(4), updatedAt: daysAgo(2),
      attachments: [], history: [
        { id: randomUUID(), status: 'Submitted', note: 'Complaint submitted by resident.', actorId: 'u-resident', actorName: 'Ayesha Resident', at: daysAgo(4) },
        { id: randomUUID(), status: 'Resolved', note: 'Light fitting replaced and tested.', actorId: 'u-supervisor', actorName: 'Noor Supervisor', at: daysAgo(2) }
      ]
    }
  ];

  const notifications = [
    { id: randomUUID(), userId: 'u-resident', title: 'Your report is moving', message: 'FX-1001 is now In Progress.', type: 'update', complaintId: 'c-1001', read: false, createdAt: daysAgo(0, 9) },
    { id: randomUUID(), userId: 'u-resident', title: 'Emergency incident reported', message: 'A critical fire/smoke report was added in your community.', type: 'alert', complaintId: 'c-1003', read: false, createdAt: daysAgo(0, 11) },
    { id: randomUUID(), userId: 'u-worker', title: 'New task assigned', message: 'You have been assigned FX-1001.', type: 'assignment', complaintId: 'c-1001', read: false, createdAt: daysAgo(0, 8) },
    { id: randomUUID(), userId: 'u-emergency', title: 'Critical incident needs attention', message: 'FX-1003: Smoke coming from an electrical panel.', type: 'alert', complaintId: 'c-1003', read: false, createdAt: daysAgo(0, 11) }
  ];

  return {
    users,
    roles: ['resident', 'moderator', 'officer', 'worker', 'supervisor', 'emergency', 'admin'],
    departments: [
      { id: 'dept-roads', name: 'Road & Infrastructure' },
      { id: 'dept-sanitation', name: 'Sanitation' },
      { id: 'dept-water', name: 'Water & Drainage' },
      { id: 'dept-maintenance', name: 'Electrical & Maintenance' },
      { id: 'dept-safety', name: 'Public Safety & Emergency' }
    ],
    areas: [{ id: 'area-central', name: 'Central Community' }],
    categories,
    complaints,
    notifications,
    announcements: [
      { id: 'a-1', title: 'Keep drainage covers clear before the rainy season', body: 'Please avoid leaving waste near street drains. It can block water flow during heavy rain.', areaId: 'area-central', createdAt: daysAgo(1), author: 'Community Management' },
      { id: 'a-2', title: 'Scheduled streetlight inspection', body: 'The maintenance team will inspect streetlights in Blocks A and B this week.', areaId: 'area-central', createdAt: daysAgo(3), author: 'Community Management' }
    ],
    auditLogs: []
  };
}

export function ensureStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(createSeed(), null, 2));
  }
}

export function readStore() {
  ensureStore();
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

export function writeStore(db) {
  ensureStore();
  const temp = `${DB_FILE}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DB_FILE);
}

export function updateStore(mutator) {
  const db = readStore();
  const result = mutator(db);
  writeStore(db);
  return result;
}

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

export function makeId(prefix = 'id') {
  return `${prefix}-${randomUUID()}`;
}

export function addNotification(db, userId, title, message, type = 'update', complaintId = null) {
  if (!userId) return;
  db.notifications.unshift({ id: makeId('n'), userId, title, message, type, complaintId, read: false, createdAt: now() });
}

export function addAudit(db, user, action, entityType, entityId, details = '') {
  db.auditLogs.unshift({ id: makeId('log'), userId: user.id, userName: user.name, action, entityType, entityId, details, createdAt: now() });
  db.auditLogs = db.auditLogs.slice(0, 1000);
}

export function appendHistory(complaint, status, note, actor) {
  complaint.history ??= [];
  complaint.history.push({ id: makeId('h'), status, note: note || '', actorId: actor.id, actorName: actor.name, at: now() });
  complaint.status = status;
  complaint.updatedAt = now();
}

export function getScope(user, complaint) {
  if (user.role === 'admin') return true;
  if (user.role === 'resident') return complaint.createdBy === user.id;
  if (user.role === 'moderator') return complaint.areaId === user.areaId;
  if (user.role === 'officer' || user.role === 'supervisor') return complaint.departmentId === user.departmentId;
  if (user.role === 'worker') return complaint.assignedTo === user.id;
  if (user.role === 'emergency') return complaint.priority === 'critical' || complaint.departmentId === 'dept-safety';
  return false;
}
