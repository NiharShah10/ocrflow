# OCRFlow — Image-to-Text Web Application

A full-stack OCR web application where authenticated users upload or capture images, extract readable English text with **Tesseract.js**, store originals securely in private **Supabase Storage**, and manage their document history through a personal dashboard.

## Tech Stack

- **Frontend:** React 19, Vite, React Router, HTML5, CSS3, JavaScript
- **Backend:** Node.js, Express 5
- **Database, Auth & Storage:** Supabase (PostgreSQL + Row Level Security, Authentication, private Storage bucket with signed URLs)
- **OCR Engine:** Tesseract.js v7 (English default, structured for adding more languages)
- **Deployment:** Vercel

## Features

- Email/password registration, login, logout, persistent sessions, and protected routes
- Gallery image upload and live camera capture with preview and validation (`JPG`, `PNG`, `WEBP`, max 5 MB)
- Server-side OCR with magic-byte verification, timeout protection, and confidence-based noise filtering so images without readable text return empty instead of random characters
- Private Supabase Storage organized by user folder (`<user_id>/<uuid>.<ext>`) with signed URL previews and rollback cleanup on failed DB writes
- Document history in reverse chronological order with thumbnails, previews, and individual details pages with Copy Text
- Search by filename or extracted text, sort by upload date (`Newest First` / `Oldest First`), and permanent deletion from both Storage and PostgreSQL

## Folder Structure

```text
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.tsx
│   │   └── main.tsx
│   └── .env.example
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── server.js
│   └── .env.example
└── .gitignore
```

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health check |
| `GET` | `/api/auth/me` | Bearer JWT | Returns authenticated user info |
| `POST` | `/api/ocr` | Bearer JWT | Runs Tesseract.js on user's uploaded image and saves record |
| `GET` | `/api/documents` | Bearer JWT | Lists user's documents (`?search=...&sort=asc\|desc`) |
| `GET` | `/api/documents/:id` | Bearer JWT | Returns single document with signed URL |
| `DELETE` | `/api/documents/:id` | Bearer JWT | Deletes image from Storage and row from PostgreSQL |

## Local Setup

### 1. Supabase Configuration

- Create a private Storage bucket named `documents` (5 MB limit, allowed MIME types: `image/jpeg`, `image/png`, `image/webp`).
- Add `storage.objects` RLS policies restricting `INSERT`, `SELECT`, and `DELETE` to `(storage.foldername(name))[1] = (SELECT auth.uid())::text`.
- Create `public.documents` with columns `id` (UUID PK), `user_id` (UUID referencing `auth.users`), `image_path` (text), `file_name` (text), `extracted_text` (text), and `created_at` (timestamptz), with RLS policies restricting access to `(SELECT auth.uid()) = user_id`.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_ANON_KEY, and FRONTEND_URL
npm run dev
```

Optional backend env vars:
- `TESSERACT_CACHE_PATH` — custom directory for cached Tesseract language data (defaults to OS temp dir)
- `OCR_TIMEOUT_MS` — OCR timeout in ms (default `45000`)
- `OCR_MIN_CONFIDENCE` — page confidence threshold for strict noise filtering (default `60`)

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
# Fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and VITE_API_URL
npm run dev
```
