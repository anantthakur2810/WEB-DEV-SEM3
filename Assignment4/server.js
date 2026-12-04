require('dotenv').config();

const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const authRoutes = require('./routes/authRoutes');
const noteRoutes = require('./routes/noteRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { extractTokenFromCookie } = require('./middleware/authMiddleware');
const appEvents = require('./events/appEvents');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());

// API Routes
app.get('/', (req, res) => {
  res.status(200).json({ message: 'Secure Connect and Communication Platform API' });
});
app.use('/api/auth', authRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Server is running' });
});

// Verify JWT on Socket.IO handshake if a token is provided
io.use((socket, next) => {
  const token =
    socket.handshake.auth?.token ||
    extractTokenFromCookie(socket.handshake.headers?.cookie);

  if (!token) {
    return next();
  }

  try {
    socket.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (err) {
    return next(new Error('Authentication error: Invalid token'));
  }
});

// Real-time chat using Socket.IO
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on('joinRoom', (roomName) => {
    const room = (roomName || 'general').trim();
    socket.join(room);
    console.log(`${socket.id} joined room ${room}`);

    socket.to(room).emit('systemMessage', {
      room,
      message: `${socket.user?.username || socket.id} joined room ${room}`
    });
  });

  socket.on('chatMessage', ({ room = 'general', username, message }) => {
    if (!message || !message.trim()) return;

    const targetRoom = room.trim();
    const sender = socket.user?.username || username || 'Anonymous';
    const text = message.trim();

    console.log(`[${targetRoom}] ${sender}: ${text}`);

    const payload = {
      room: targetRoom,
      username: sender,
      message: text,
      timestamp: new Date().toISOString()
    };

    io.to(targetRoom).emit('chatMessage', payload);
    appEvents.emit('chat:message', payload);
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
  });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`[server] listening on http://localhost:${PORT}`);
  });
}

module.exports = { app, server, io };
