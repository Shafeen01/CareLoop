const API_BASE = '/api';

async function apiRequest(endpoint, method = 'GET', body = null) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : null
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}

function getUser() {
  return JSON.parse(localStorage.getItem('careloop_user') || 'null');
}

function logout() {
  localStorage.removeItem('careloop_user');
  window.location.href = 'index.html';
}

// ---- AUTH PAGE ----
function showSignup() {
  document.getElementById('login-form').style.display = 'none';
  document.getElementById('signup-form').style.display = 'block';
}
function showLogin() {
  document.getElementById('signup-form').style.display = 'none';
  document.getElementById('login-form').style.display = 'block';
}

async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  const errorBox = document.getElementById('login-error');
  errorBox.textContent = '';
  try {
    const data = await apiRequest('/login', 'POST', { email, password });
    localStorage.setItem('careloop_user', JSON.stringify(data.user));
    window.location.href = data.user.familyId ? 'dashboard.html' : 'family-setup.html';
  } catch (err) {
    errorBox.textContent = err.message;
  }
}

async function handleSignup(event) {
  event.preventDefault();
  const name = document.getElementById('signup-name').value;
  const email = document.getElementById('signup-email').value;
  const password = document.getElementById('signup-password').value;
  const role = document.getElementById('signup-role').value;
  const errorBox = document.getElementById('signup-error');
  errorBox.textContent = '';
  try {
    const data = await apiRequest('/signup', 'POST', { name, email, password, role });
    localStorage.setItem('careloop_user', JSON.stringify(data.user));
    window.location.href = 'family-setup.html';
  } catch (err) {
    errorBox.textContent = err.message;
  }
}

// ---- FAMILY SETUP PAGE ----
async function createFamily() {
  const user = getUser();
  const name = document.getElementById('family-name').value;
  const errorBox = document.getElementById('create-error');
  try {
    await apiRequest('/family/create', 'POST', { name, userId: user.id });
    window.location.href = 'dashboard.html';
  } catch (err) {
    errorBox.textContent = err.message;
  }
}

async function joinFamily() {
  const user = getUser();
  const inviteCode = document.getElementById('invite-code').value;
  const errorBox = document.getElementById('join-error');
  try {
    await apiRequest('/family/join', 'POST', { inviteCode, userId: user.id });
    window.location.href = 'dashboard.html';
  } catch (err) {
    errorBox.textContent = err.message;
  }
}

// ---- DASHBOARD PAGE ----
const ROLE_EMOJI = {
  parent: '👩‍👧',
  student: '🎓',
  roommate: '🏡',
  other: '🌟'
};

async function loadDashboard() {
  const user = getUser();
  if (!user) return (window.location.href = 'index.html');
  document.getElementById('greeting-text').textContent = `Hello, ${user.name.split(' ')[0]}`;
  try {
    const family = await apiRequest(`/family/${user.id}`);
    document.getElementById('invite-code-box').innerHTML = `
      <p style="margin:0; font-size:15px; font-weight:600;">${family.name}</p>
      <p style="margin:4px 0 0; font-size:13px; color:#8A7A6D;">Invite code: <strong>${family.inviteCode}</strong></p>`;
    document.getElementById('members-list').innerHTML = family.members.map(m => `
      <div class="card member-card">
        <div class="avatar-circle">${m.name.charAt(0).toUpperCase()}</div>
        <div>
          <p style="margin:0; font-size:14px; font-weight:600;">${m.name}</p>
          <p style="margin:0; font-size:12px; color:#8A7A6D; text-transform:capitalize;">
            ${ROLE_EMOJI[m.role] || '🌟'} ${m.role}
          </p>
        </div>
      </div>`).join('');
  } catch (err) {
    window.location.href = 'family-setup.html';
  }
}

// ---- CHECKLIST PAGE ----
const NUDGE_QUOTES = [
  "Little sips, big love.",
  "No guilt here, just a gentle poke.",
  "Two seconds now saves someone a worry later.",
  "Even phones need charging. So do you."
];
function randomQuote() {
  return NUDGE_QUOTES[Math.floor(Math.random() * NUDGE_QUOTES.length)];
}

async function loadChecklist() {
  const user = getUser();
  if (!user) return (window.location.href = 'index.html');
  const family = await apiRequest(`/family/${user.id}`);
  const items = await apiRequest(`/checklist/${family.id}`);
  const container = document.getElementById('checklist-container');
  if (items.length === 0) {
    container.innerHTML = `
      <div class="card empty-state">
        <span class="emoji">🌿</span>
        <p style="margin:0; font-size:13px; color:#8A7A6D;">Nothing on the list yet, enjoy the quiet.</p>
      </div>`;
    return;
  }
  container.innerHTML = items.map(item => item.isDone ? `
    <div class="card"><div style="display:flex; justify-content:space-between; align-items:center;">
      <p style="margin:0; font-size:14px; font-weight:600; text-decoration:line-through; color:#8A7A6D;">${item.title}</p>
      <span class="badge done">✔ nicely done</span></div></div>` : `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <p style="margin:0; font-size:14px; font-weight:600;">${item.title}</p>
        <span class="badge">⏳ not yet</span>
      </div>
      <div class="quote">"${randomQuote()}"</div>
      <button onclick="markDone('${item.id}')">Mark done ✔</button>
    </div>`).join('');
}

async function addItem() {
  const user = getUser();
  const family = await apiRequest(`/family/${user.id}`);
  const title = document.getElementById('new-item-title').value.trim();
  if (!title) return;
  await apiRequest('/checklist', 'POST', { title, familyId: family.id, assignedTo: user.id });
  document.getElementById('new-item-title').value = '';
  loadChecklist();
}

async function markDone(id) {
  await apiRequest(`/checklist/${id}/done`, 'PATCH');
  loadChecklist();
}
