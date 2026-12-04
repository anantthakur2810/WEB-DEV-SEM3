const express = require('express');
const { readData, writeData, generateId } = require('../utils/db');
const { authenticateToken } = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const appEvents = require('../events/appEvents');

const router = express.Router();
const NOTES_FILE = 'notes.json';

// Protect all notes routes with JWT auth
router.use(authenticateToken);

// GET /api/notes/all (Admin only - RBAC example)
router.get('/all', authorizeRoles('admin'), (req, res) => {
  const notes = readData(NOTES_FILE);
  return res.status(200).json(notes);
});

// GET /api/notes - Get logged-in user's notes
router.get('/', (req, res) => {
  const notes = readData(NOTES_FILE);
  const myNotes = notes.filter((note) => note.owner === req.user.id);
  return res.status(200).json(myNotes);
});

// GET /api/notes/:id - Get a single note
router.get('/:id', (req, res) => {
  const notes = readData(NOTES_FILE);
  const note = notes.find((n) => n._id === req.params.id);

  if (!note) {
    return res.status(404).json({ message: 'Note not found' });
  }

  if (note.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied' });
  }

  return res.status(200).json(note);
});

// POST /api/notes - Create a new note
router.post('/', (req, res) => {
  const { title, content } = req.body;

  if (!title || !content) {
    return res.status(400).json({ message: 'Title and content are required' });
  }

  const notes = readData(NOTES_FILE);
  const now = new Date().toISOString();

  const newNote = {
    _id: generateId(),
    title: title.trim(),
    content: content.trim(),
    owner: req.user.id,
    createdAt: now,
    updatedAt: now
  };

  notes.push(newNote);
  writeData(NOTES_FILE, notes);

  appEvents.emit('note:created', newNote);

  return res.status(201).json(newNote);
});

// PUT /api/notes/:id - Update a note
router.put('/:id', (req, res) => {
  const { title, content } = req.body;
  const notes = readData(NOTES_FILE);
  const index = notes.findIndex((n) => n._id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: 'Note not found' });
  }

  const note = notes[index];
  if (note.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied' });
  }

  notes[index] = {
    ...note,
    title: title !== undefined ? title.trim() : note.title,
    content: content !== undefined ? content.trim() : note.content,
    updatedAt: new Date().toISOString()
  };

  writeData(NOTES_FILE, notes);
  appEvents.emit('note:updated', notes[index]);

  return res.status(200).json(notes[index]);
});

// DELETE /api/notes/:id - Delete a note
router.delete('/:id', (req, res) => {
  const notes = readData(NOTES_FILE);
  const index = notes.findIndex((n) => n._id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: 'Note not found' });
  }

  const note = notes[index];
  if (note.owner !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied' });
  }

  notes.splice(index, 1);
  writeData(NOTES_FILE, notes);

  appEvents.emit('note:deleted', { id: req.params.id, userId: req.user.id });

  return res.status(200).json({ message: 'Note deleted' });
});

module.exports = router;
