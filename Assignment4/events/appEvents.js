const EventEmitter = require('events');

// Central EventEmitter for app-wide event-driven logging/hooks
const appEvents = new EventEmitter();

appEvents.on('user:registered', (user) => {
  console.log(`[event] New user registered: ${user.username} (${user.email})`);
});

appEvents.on('user:loggedIn', (user) => {
  console.log(`[event] User logged in: ${user.username} [${user.role}]`);
});

appEvents.on('note:created', (note) => {
  console.log(`[event] Note created: "${note.title}" by owner ${note.owner}`);
});

appEvents.on('note:updated', (note) => {
  console.log(`[event] Note updated: ${note._id} by owner ${note.owner}`);
});

appEvents.on('note:deleted', ({ id, userId }) => {
  console.log(`[event] Note deleted: ${id} by user ${userId}`);
});

module.exports = appEvents;
