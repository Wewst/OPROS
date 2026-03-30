const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const STORIES_FILE = path.join(DATA_DIR, 'stories.json');
const USER_STATE_FILE = path.join(DATA_DIR, 'user-state.json');

app.use(cors());
app.use(express.json({ limit: '256kb' }));

function ensureFiles() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORIES_FILE)) fs.writeFileSync(STORIES_FILE, '[]', 'utf8');
  if (!fs.existsSync(USER_STATE_FILE)) fs.writeFileSync(USER_STATE_FILE, '{}', 'utf8');
}

function readJson(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
}

function sanitizeText(text) {
  const t = String(text || '').trim();
  return t.slice(0, 4000);
}

ensureFiles();

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/stories', (_req, res) => {
  const stories = readJson(STORIES_FILE, []);
  stories.sort((a, b) => Number(b.at || 0) - Number(a.at || 0));
  res.json(stories.slice(0, 300));
});

app.post('/api/stories', (req, res) => {
  const text = sanitizeText(req.body && req.body.text);
  const clientId = String((req.body && req.body.clientId) || '').slice(0, 120);

  if (!text) {
    res.status(400).json({ error: 'Story text is required' });
    return;
  }

  const stories = readJson(STORIES_FILE, []);
  const item = {
    id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    text,
    at: Date.now(),
    clientId: clientId || null
  };
  stories.unshift(item);
  writeJson(STORIES_FILE, stories.slice(0, 1000));
  res.status(201).json(item);
});

app.get('/api/user-state/:clientId', (req, res) => {
  const clientId = String(req.params.clientId || '').slice(0, 120);
  if (!clientId) {
    res.status(400).json({ error: 'clientId required' });
    return;
  }
  const map = readJson(USER_STATE_FILE, {});
  const state = map[clientId] || {};
  res.json({ completed: !!state.completed, updatedAt: state.updatedAt || null });
});

app.put('/api/user-state/:clientId', (req, res) => {
  const clientId = String(req.params.clientId || '').slice(0, 120);
  if (!clientId) {
    res.status(400).json({ error: 'clientId required' });
    return;
  }
  const completed = !!(req.body && req.body.completed);
  const map = readJson(USER_STATE_FILE, {});
  map[clientId] = { completed, updatedAt: Date.now() };
  writeJson(USER_STATE_FILE, map);
  res.json({ ok: true, completed });
});

app.use(express.static(__dirname));

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
