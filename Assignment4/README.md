# Lab 4 – Secure Connect and Communication Platform

A Node.js & Express backend featuring JWT authentication, bcrypt password hashing, role-based access control (RBAC), a protected Notes CRUD API, event-driven logging via Node.js `EventEmitter`, and real-time room chat with Socket.IO.

## Tech Stack
- Node.js & Express.js
- `bcrypt` for password hashing
- `jsonwebtoken` for stateless JWT auth (via `Authorization: Bearer` header or `token` cookie)
- `dotenv` for environment configuration
- `socket.io` for real-time bidirectional chat
- Local JSON file persistence in `data/`

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables in `.env` (or copy `.env.example` to `.env`):
   ```env
   PORT=5000
   JWT_SECRET=super_secret_lab4_key_change_in_prod
   JWT_EXPIRES_IN=1d
   ```

3. Start the server:
   ```bash
   node server.js
   ```
   The server runs on `http://localhost:5000` (includes a simple test UI at `/` as well).

## API Endpoints

### Auth (`/api/auth`)
- `POST /api/auth/signup` – Register a new user (`{ username, email, password, role? }`)
- `POST /api/auth/login` – Log in and receive a JWT (sets `token` cookie and returns JSON `{ token, user }`)
- `POST /api/auth/logout` – Clear the `token` cookie
- `GET /api/auth/me` – Get the currently authenticated user (protected)

### Notes (`/api/notes`, JWT Required)
- `GET /api/notes` – Get all notes owned by the logged-in user
- `POST /api/notes` – Create a note (`{ title, content }`)
- `GET /api/notes/:id` – Get a single note (owner or admin)
- `PUT /api/notes/:id` – Update a note (owner or admin)
- `DELETE /api/notes/:id` – Delete a note (owner or admin)
- `GET /api/notes/all` – Get all notes across users (`admin` role only)

### Admin (`/api/admin`, `admin` Role Required)
- `GET /api/admin/users` – List registered users (without password hashes)
- `GET /api/admin/stats` – Get user and note counts

## Socket.IO Events
- `joinRoom` (`roomName`) – Join a chat room (e.g., `"general"`)
- `chatMessage` (`{ room, username, message }`) – Broadcast a message to all clients in the room
