// frontend/src/services/api.js

// Auth routes — mounted at /api/auth in server.js
export const AUTH_URL = "http://localhost:8000/api/auth";

// All other API routes — mounted directly at /api in server.js
// (messages, connections, free-learning, unlock, send-message, user, matches etc.)
export const API_URL = "http://localhost:8000/api";

// ✅ BASE_URL points to /api (not /api/auth) because most routes
// in Chat.jsx, Profile.jsx etc. call /api/messages, /api/connections,
// /api/send-message, /api/free-learning, /api/unlock etc.
// Only Login/Signup/Google-login need AUTH_URL.
export const BASE_URL = "http://localhost:8000/api";
