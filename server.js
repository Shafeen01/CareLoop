const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend')));

// ---- in-memory "database" (resets when server restarts) ----
let users = [];
let families = [];
let checklist = [];

// ---- ROOT ROUTE (opens login page when you visit localhost:5000) ----
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'pages', 'index.html'));
});

// ---- AUTH ----
app.post('/api/signup', (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ message: 'That email is already registered' });
  }
  const user = {
    id: Date.now().toString(),
    name,
    email,
    password,
    role: role || 'other',
    familyId: null,
    mood: null,
    moodAt: null,
    streak: 0,
    lastCompletionDate: null,
  };
  users.push(user);
  res.status(201).json({ user });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(400).json({ message: 'Invalid email or password' });
  res.status(200).json({ user });
});

// ---- FAMILY ----
app.post('/api/family/create', (req, res) => {
  const { name, userId } = req.body;
  const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
  const family = { id: Date.now().toString(), name, inviteCode, memberIds: [userId] };
  families.push(family);
  const user = users.find(u => u.id === userId);
  if (user) user.familyId = family.id;
  res.status(201).json(family);
});

app.post('/api/family/join', (req, res) => {
  const { inviteCode, userId } = req.body;
  const family = families.find(f => f.inviteCode === inviteCode.toUpperCase());
  if (!family) return res.status(404).json({ message: 'No family found with that invite code' });
  if (!family.memberIds.includes(userId)) family.memberIds.push(userId);
  const user = users.find(u => u.id === userId);
  if (user) user.familyId = family.id;
  res.status(200).json(family);
});

app.get('/api/family/:userId', (req, res) => {
  const user = users.find(u => u.id === req.params.userId);
  if (!user || !user.familyId) return res.status(404).json({ message: 'No family joined yet' });
  const family = families.find(f => f.id === user.familyId);
  const members = users.filter(u => family.memberIds.includes(u.id));
  res.status(200).json({ ...family, members });
});

// ---- MOOD CHECK-IN ----
app.post('/api/mood', (req, res) => {
  const { userId, emoji } = req.body;
  const user = users.find(u => u.id === userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  user.mood = emoji;
  user.moodAt = new Date().toISOString();
  res.status(200).json({ mood: user.mood, moodAt: user.moodAt });
});

// ---- CHECKLIST ----
app.get('/api/checklist/:familyId', (req, res) => {
  res.status(200).json(checklist.filter(c => c.familyId === req.params.familyId));
});

app.post('/api/checklist', (req, res) => {
  const { title, familyId, assignedTo } = req.body;
  const item = {
    id: Date.now().toString(),
    title,
    familyId,
    assignedTo,
    isDone: false,
    proof: null,
    reactions: 0,
  };
  checklist.push(item);
  res.status(201).json(item);
});

app.patch('/api/checklist/:id/done', (req, res) => {
  const { proof } = req.body;
  const item = checklist.find(c => c.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  item.isDone = true;
  if (proof) item.proof = proof;

  // simple daily streak: bump once per calendar day the assignee completes something
  const assignee = users.find(u => u.id === item.assignedTo);
  let streak = assignee?.streak || 0;
  if (assignee) {
    const today = new Date().toDateString();
    const last = assignee.lastCompletionDate ? new Date(assignee.lastCompletionDate).toDateString() : null;
    if (last !== today) {
      const yesterday = new Date(Date.now() - 86400000).toDateString();
      assignee.streak = last === yesterday ? assignee.streak + 1 : 1;
      assignee.lastCompletionDate = new Date().toISOString();
      streak = assignee.streak;
    }
  }

  res.status(200).json({ ...item, streak });
});

app.post('/api/checklist/:id/react', (req, res) => {
  const item = checklist.find(c => c.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Item not found' });
  item.reactions = (item.reactions || 0) + 1;
  res.status(200).json(item);
});

// ---- FALLBACK: any other page request (dashboard.html, checklist.html, etc.) ----
// This lets Express find your html files inside frontend/pages/ automatically
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next(); // let unmatched API routes 404 properly
  const requestedFile = path.join(__dirname, 'frontend', 'pages', path.basename(req.path));
  res.sendFile(requestedFile, (err) => {
    if (err) res.status(404).send('Page not found');
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`CareLoop running on port ${PORT}`));
