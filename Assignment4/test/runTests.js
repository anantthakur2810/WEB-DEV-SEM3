const assert = require('assert');
const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { server } = require('../server');

async function testSocketIO(baseUrl) {
  const wsUrl = baseUrl.replace('http://', 'ws://') + '/socket.io/?EIO=4&transport=websocket';

  function connectClient(name) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const received = [];
      let connected = false;

      ws.onmessage = (event) => {
        const data = event.data;
        if (typeof data !== 'string') return;
        if (data.startsWith('0')) {
          ws.send('40');
        } else if (data.startsWith('40')) {
          connected = true;
          resolve({ ws, received });
        } else if (data === '2') {
          ws.send('3');
        } else if (data.startsWith('42')) {
          received.push(JSON.parse(data.slice(2)));
        }
      };

      ws.onerror = (err) => {
        if (!connected) reject(err);
      };

      setTimeout(() => {
        if (!connected) reject(new Error(`${name} Socket.IO handshake timeout`));
      }, 4000);
    });
  }

  const c1 = await connectClient('Aditi');
  const c2 = await connectClient('Rohan');

  c1.ws.send('42' + JSON.stringify(['joinRoom', 'general']));
  c2.ws.send('42' + JSON.stringify(['joinRoom', 'general']));

  await new Promise((r) => setTimeout(r, 150));

  c1.ws.send('42' + JSON.stringify(['chatMessage', {
    room: 'general',
    username: 'Aditi',
    message: 'Hey team, backend is ready'
  }]));

  await new Promise((r) => setTimeout(r, 200));

  const msgOnC2 = c2.received.find(([evt]) => evt === 'chatMessage');
  assert(msgOnC2, 'Client 2 should receive chatMessage broadcast');
  assert.strictEqual(msgOnC2[1].username, 'Aditi');
  assert.strictEqual(msgOnC2[1].room, 'general');
  assert.strictEqual(msgOnC2[1].message, 'Hey team, backend is ready');

  c1.ws.close();
  c2.ws.close();
  console.log('PASS: Socket.IO joinRoom + chatMessage broadcast');
}

async function runTests() {
  const dataDir = path.join(__dirname, '..', 'data');
  if (fs.existsSync(dataDir)) {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Blocked without token
    let res = await fetch(`${baseUrl}/api/notes`);
    let body = await res.json();
    assert.strictEqual(res.status, 403);
    assert.strictEqual(body.message, 'No token provided');
    console.log('PASS: GET /api/notes without token -> 403');

    // 2. Invalid token
    res = await fetch(`${baseUrl}/api/notes`, {
      headers: { Authorization: 'Bearer invalid.token.here' }
    });
    assert.strictEqual(res.status, 401);
    console.log('PASS: GET /api/notes with invalid token -> 401');

    // 3. Signup
    res = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'victor',
        email: 'victor@example.com',
        password: '123456'
      })
    });
    body = await res.json();
    assert.strictEqual(res.status, 201);
    assert.strictEqual(body.message, 'User registered');
    console.log('PASS: POST /api/auth/signup -> 201');

    // 4. Login
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'victor@example.com', password: '123456' })
    });
    body = await res.json();
    assert.strictEqual(res.status, 200);
    assert(body.token);
    const cookieHeader = res.headers.get('set-cookie').split(';')[0];
    console.log('PASS: POST /api/auth/login -> 200');

    // 5. Create note
    res = await fetch(`${baseUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        title: 'My First Note',
        content: 'This is my first note of web dev -III'
      })
    });
    const note = await res.json();
    assert.strictEqual(res.status, 201);
    assert.strictEqual(note.title, 'My First Note');
    console.log('PASS: POST /api/notes -> 201');

    // 6. Get notes
    res = await fetch(`${baseUrl}/api/notes`, {
      headers: { Authorization: `Bearer ${body.token}` }
    });
    const notes = await res.json();
    assert.strictEqual(res.status, 200);
    assert.strictEqual(notes.length, 1);
    console.log('PASS: GET /api/notes -> 200');

    // 7. Update note
    res = await fetch(`${baseUrl}/api/notes/${note._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${body.token}`
      },
      body: JSON.stringify({ title: 'Updated Note' })
    });
    const updated = await res.json();
    assert.strictEqual(res.status, 200);
    assert.strictEqual(updated.title, 'Updated Note');
    console.log('PASS: PUT /api/notes/:id -> 200');

    // 8. RBAC check
    res = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Authorization: `Bearer ${body.token}` }
    });
    assert.strictEqual(res.status, 403);
    console.log('PASS: RBAC blocks non-admin on /api/admin/users -> 403');

    // 9. Admin access check
    await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin1',
        email: 'admin@example.com',
        password: 'adminpass',
        role: 'admin'
      })
    });
    res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'adminpass' })
    });
    const adminLogin = await res.json();
    res = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Authorization: `Bearer ${adminLogin.token}` }
    });
    assert.strictEqual(res.status, 200);
    console.log('PASS: RBAC allows admin on /api/admin/users -> 200');

    // 10. Delete note
    res = await fetch(`${baseUrl}/api/notes/${note._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${body.token}` }
    });
    assert.strictEqual(res.status, 200);
    console.log('PASS: DELETE /api/notes/:id -> 200');

    // 11. Socket.IO test
    await testSocketIO(baseUrl);

    console.log('\nAll checks passed successfully!');
  } finally {
    server.close();
    if (fs.existsSync(dataDir)) {
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  }
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
