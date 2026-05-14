# AI Attendance System

AI-powered attendance management system using facial recognition via Groq Cloud (Meta Llama Scout).

## Tech Stack

- **Frontend**: Vite + React + Bootstrap 5
- **Backend**: Express.js
- **Database**: Firebase Firestore
- **Auth**: Firebase Authentication
- **AI**: Groq Cloud — Meta Llama Scout (Vision Model)

## Setup Instructions

### 1. Clone & Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project
3. Enable **Authentication** → Email/Password sign-in method
4. Enable **Cloud Firestore** (start in test mode)
5. Go to Project Settings → General → Your Apps → Add Web App
6. Copy the Firebase config values

### 3. Create Admin Account

In Firebase Console:
1. Go to **Authentication** → **Users** → **Add User**
2. Enter admin email & password
3. Go to **Firestore** → Create collection `users`
4. Add a document with the admin's **UID** as the document ID:
   ```json
   {
     "email": "admin@example.com",
     "name": "Admin",
     "role": "admin",
     "createdAt": "2026-01-01T00:00:00.000Z"
   }
   ```

### 4. Environment Variables

**Backend** — Create `backend/.env`:
```
GROQ_API_KEY=your_groq_api_key_here
PORT=3001
REFERENCE_IMAGES_PATH=../reference-images
```

**Frontend** — Create `frontend/.env`:
```
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_BACKEND_URL=http://localhost:3001
```

### 5. Get Groq API Key

1. Go to [Groq Cloud](https://console.groq.com)
2. Sign up / Login
3. Go to **API Keys** → Create new key
4. Copy the key to `backend/.env`

### 6. Run the App

```bash
# Terminal 1 — Start backend
cd backend
npm run dev

# Terminal 2 — Start frontend
cd frontend
npm run dev
```

Frontend runs on: `http://localhost:5173`
Backend runs on: `http://localhost:3001`

## How It Works

1. **Admin** logs in → manages students (with reference photos), teachers, and subjects
2. **Teacher** logs in → sees assigned subjects → selects a subject to mark attendance
3. Student stands in front of webcam → teacher selects student → clicks Capture
4. Captured image + reference image sent to Groq Llama Scout for face verification
5. If matched → attendance marked as "Present" in Firestore

## Reference Images

Student reference photos are stored in the `reference-images/` folder on your local machine.
The filename (e.g., `STD001.jpg`) is stored in Firestore alongside the student record.

## Folder Structure

```
ai-attendance/
├── frontend/               # React + Vite app
│   └── src/
│       ├── components/     # Shared UI components
│       ├── context/        # Auth context
│       ├── pages/          # Admin & Teacher pages
│       └── firebase.js     # Firebase config
├── backend/                # Express API server
│   ├── server.js
│   └── routes/
│       ├── groq.js         # Groq API proxy for face verification
│       └── images.js       # Reference image CRUD
└── reference-images/       # Local student photos
```
