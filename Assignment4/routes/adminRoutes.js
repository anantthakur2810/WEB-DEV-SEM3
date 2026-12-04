const express = require('express');
const { readData } = require('../utils/db');
const { authenticateToken } = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

const router = express.Router();

// All admin routes require authentication + 'admin' role
router.use(authenticateToken, authorizeRoles('admin'));

// GET /api/admin/users
router.get('/users', (req, res) => {
  const users = readData('users.json').map(({ passwordHash, ...safeUser }) => safeUser);
  return res.status(200).json(users);
});

// GET /api/admin/stats
router.get('/stats', (req, res) => {
  const users = readData('users.json');
  const notes = readData('notes.json');
  return res.status(200).json({
    totalUsers: users.length,
    totalNotes: notes.length
  });
});

module.exports = router;
