# SkillSwap — Skill Exchange Platform

A modern, production-level React frontend for a student skill exchange platform. Built with React + Vite + Tailwind CSS.

---

## 🚀 Quick Setup

### Prerequisites
- Node.js 18+ installed
- npm or yarn

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Open in browser
# http://localhost:5173
```

---

## 📁 Project Structure

```
src/
├── components/
│   ├── Sidebar.jsx          # Navigation sidebar
│   └── AIChatbot.jsx        # Floating AI assistant widget
├── pages/
│   ├── Login.jsx            # Login page with Google + email auth
│   ├── Signup.jsx           # Signup page with validation
│   ├── SkillSetup.jsx       # 3-step onboarding flow
│   ├── Home.jsx             # Main dashboard
│   ├── Profile.jsx          # Own profile (editable)
│   ├── UserProfile.jsx      # View other users' profiles
│   ├── Chat.jsx             # Full messaging UI (WhatsApp-style)
│   ├── LiveClasses.jsx      # Browse & manage live classes
│   └── CreateLiveClass.jsx  # Create new live class form
├── layouts/
│   └── DashboardLayout.jsx  # Shared layout with sidebar + topbar
├── services/
│   └── AuthContext.jsx      # Authentication context (React Context)
├── data/
│   └── dummyData.js         # All dummy/mock data
├── App.jsx                  # Router setup
├── main.jsx                 # Entry point
└── index.css                # Tailwind + custom styles
```

---

## ✨ Features

### 🔐 Auth Flow
- **Login** — Email/password + Google login button
- **Signup** — Full registration with password strength indicator
- **Onboarding** — 3-step skill setup after first login
  - Step 1: Skills you know (searchable multi-select)
  - Step 2: Skills you want to learn
  - Step 3: Level, availability, learning method, bio

### 🏠 Dashboard (Home)
- Welcome banner with personalized greeting
- Stats cards (matches, exchanges, rating, skills)
- Quick action buttons (Find Matches, Messages, Create Class, Profile)
- Recommended skill matches grid with match % score
- Upcoming live classes sidebar

### 👤 Profile Pages
- **My Profile** — Full editable profile with cover photo, skills, bio, reviews
- **User Profile** — View other user's profile with Chat + Request Exchange buttons
- Skills tags (know vs. learn), match score, reviews section

### 💬 Chat System
- Contact list with unread badges + online indicators
- Full conversation window with message bubbles
- Exchange status badge per conversation
- Real-time-style messaging (send/receive with enter key)
- Skill exchange context banner in chat

### 🎥 Live Classes
- Browse all classes with search + filter tabs
- Class cards with capacity progress bar, host info, tags
- Join button links to meeting URL
- Cancel own classes
- Stats bar (total, yours, enrolled)

### ➕ Create Live Class
- Form with validation for all fields
- Date/time pickers with minimum date enforcement
- Duration + capacity selectors
- Quick-fill for Google Meet / Zoom / Teams links
- Live preview card as you type
- Success state with redirect

### 🤖 AI Chatbot
- Floating button (bottom-right) with pulse animation
- Smooth open/close transitions
- Typing indicator (3-dot animation)
- Quick suggestion chips
- Context-aware responses about skills and platform
- Markdown-style bold text rendering

---

## 🎨 Design System

- **Fonts**: Sora (headings) + DM Sans (body) + JetBrains Mono (code)
- **Primary Color**: Teal/Brand (#0d9488)
- **Accent**: Amber (#f59e0b)
- **Style**: Clean EdTech with soft shadows, rounded corners, mesh gradients
- **Responsive**: Mobile-first, works on all screen sizes
- **Animations**: fade-in, slide-up, slide-in-right via Tailwind custom keyframes

---

## 🛠 Tech Stack

| Tech | Purpose |
|------|---------|
| React 18 | UI framework |
| Vite | Build tool |
| Tailwind CSS 3 | Styling |
| React Router v6 | Client-side routing |
| Lucide React | Icons |
| React Context API | Auth state management |
| DiceBear API | Avatar generation |

---

## 🔐 Demo Login

- **Any email** + **any 6-char password** → logs in as Arjun Sharma
- **Google Login button** → same demo user, bypasses form
- To trigger **onboarding flow**: use the Signup page (new users are redirected to /setup)

---

## 📱 Routes

| Route | Page |
|-------|------|
| `/login` | Login |
| `/signup` | Signup |
| `/setup` | Skill Onboarding (protected) |
| `/home` | Dashboard (protected) |
| `/profile` | My Profile (protected) |
| `/profile/:userId` | User Profile (protected) |
| `/chat` | Messages List (protected) |
| `/chat/:contactId` | Chat with Contact (protected) |
| `/live-classes` | Browse Classes (protected) |
| `/create-class` | Create Class Form (protected) |

---

## 🔮 Future Enhancements

- [ ] Backend integration (Node.js + Express or Supabase)
- [ ] Real-time chat (Socket.io or Supabase Realtime)
- [ ] Real AI integration (OpenAI / Claude API)
- [ ] Push notifications
- [ ] Video call integration (WebRTC)
- [ ] Payment for premium features
- [ ] Email verification flow
- [ ] Image upload for avatars/covers

---

Built with ❤️ for students who believe knowledge should be free.
