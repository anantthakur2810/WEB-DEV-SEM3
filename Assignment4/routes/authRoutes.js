const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { readData, writeData, generateId } = require('../utils/db');
const { authenticateToken } = require('../middleware/authMiddleware');
const appEvents = require('../events/appEvents');

const router = express.Router();
const USERS_FILE = 'users.json';

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Username, email, and password are required' });
    }

    const users = readData(USERS_FILE);
    const exists = users.find((u) => u.email === email || u.username === username);
    if (exists) {
      return res.status(409).json({ message: 'User already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userRole = role === 'admin' ? 'admin' : 'user';

    const newUser = {
      _id: generateId(),
      username: username.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role: userRole,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    writeData(USERS_FILE, users);

    appEvents.emit('user:registered', {
      id: newUser._id,
      username: newUser.username,
      email: newUser.email,
      role: newUser.role
    });

    return res.status(201).json({
      message: 'User registered',
      id: newUser._id,
      username: newUser.username,
      email: newUser.email
    });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ message: 'Server error during signup' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const identifier = email ? email.trim().toLowerCase() : username?.trim();

    if (!identifier || !password) {
      return res.status(400).json({ message: 'Email/username and password are required' });
    }

    const users = readData(USERS_FILE);
    const user = users.find((u) => u.email === identifier || u.username === identifier);

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const payload = {
      id: user._id,
      username: user.username,
      email: user.email,
      role: user.role
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '1d'
    });

    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'lax'
    });

    appEvents.emit('user:loggedIn', payload);

    return res.status(200).json({
      message: 'Login successful',
      token,
      user: payload
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Server error during login' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  return res.status(200).json({ message: 'Logged out' });
});

// GET /api/auth/me (protected)
router.get('/me', authenticateToken, (req, res) => {
  return res.status(200).json({ user: req.user });
});

module.exports = router;
