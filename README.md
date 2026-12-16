# ATHLETIX PRO
**TRAIN SMART. TRACK EVERYTHING. BUILD BETTER.**

Production-ready Athlete Management, Personalized Tamil Nadu Nutrition, Daily Workout Planning, Body Progress Analytics, and Restricted Medical Records SaaS Platform.

---

## 1. Tech Stack
- **Frontend**: Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons, Recharts, jsPDF
- **Backend & Auth**: Supabase (PostgreSQL, Row-Level Security, Google OAuth, Private Storage Buckets)
- **Hosting**: Render Free Web Service (`render.yaml` included) or Vercel

---

## 2. Step-by-Step Supabase Setup

### Step 1: Create Supabase Project
1. Go to [https://supabase.com](https://supabase.com) and sign in.
2. Click **New Project**, choose your organization, name it `athletix-pro`, set a strong database password, and select the region closest to you (e.g. **Mumbai `ap-south-1`** for Tamil Nadu).
3. Wait ~2 minutes for provisioning.

### Step 2: Run SQL Migrations & Seed Data
Open **SQL Editor** in your Supabase Dashboard and execute the files in exact order:
1. Copy and run [`supabase/migrations/001_schema.sql`](supabase/migrations/001_schema.sql) — creates all 29 normalized tables, enums, indexes, constraints, and `handle_new_user()` trigger.
2. Copy and run [`supabase/migrations/002_rls.sql`](supabase/migrations/002_rls.sql) — enables Row-Level Security on all 29 tables, creates `has_medical_access()` and role-protection triggers, and creates private storage buckets (`profile-photos`, `progress-photos`, `prescriptions`, `reports`).
3. Copy and run [`supabase/seed.sql`](supabase/seed.sql) — seeds the Tamil Nadu affordable food database (Idli, Dosa, Ragi Dosa, Pongal, Sambar, Sundal, Green Gram, Eggs, Chicken, Sardines, etc.) and the 8-category Exercise Library.

### Step 3: Promote Your First Super Admin
After you sign in with Google for the first time, your account defaults to `ATHLETE`. To promote yourself to `SUPER_ADMIN`, run this in Supabase **SQL Editor**:
```sql
UPDATE public.profiles
SET role = 'SUPER_ADMIN'
WHERE email = 'your-google-email@gmail.com';
```

### Step 4: Configure Google OAuth
1. Go to [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials** → **Create Credentials** → **OAuth client ID** (Web application).
2. Add **Authorized redirect URI**:
   ```
   https://<YOUR-SUPABASE-PROJECT-REF>.supabase.co/auth/v1/callback
   ```
3. Copy the **Client ID** and **Client Secret**.
4. In Supabase Dashboard → **Authentication** → **Providers** → **Google**:
   - Enable Google provider.
   - Paste **Client ID** and **Client Secret**.
   - Save.
5. In Supabase Dashboard → **Authentication** → **URL Configuration**:
   - **Site URL**: `https://<your-render-app>.onrender.com` (or `http://localhost:3000` locally)
   - **Redirect URLs**: Add both:
     - `http://localhost:3000/auth/callback`
     - `https://<your-render-app>.onrender.com/auth/callback`

### Step 5: Get Your API Keys
In Supabase Dashboard → **Project Settings** → **API**:
- `NEXT_PUBLIC_SUPABASE_URL` = Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `anon` `public` key
- `SUPABASE_SERVICE_ROLE_KEY` = `service_role` secret key (NEVER expose to frontend)

---

## 3. Local Development

```bash
cp .env.example .env.local
# Fill in your Supabase URL, Anon Key, and Service Role Key in .env.local
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

Run unit tests:
```bash
npm test
```

---

## 4. Deploy on Render (Free Tier)

1. Push this repository to GitHub.
2. Go to [https://dashboard.render.com](https://dashboard.render.com) → **New +** → **Web Service**.
3. Connect your GitHub repository (Render detects `render.yaml` automatically, or configure manually):
   - **Runtime**: `Node`
   - **Plan**: `Free`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
4. Add **Environment Variables** in Render:
   - `NODE_ENV` = `production`
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon key
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase service role key
   - `NEXT_PUBLIC_APP_URL` = `https://<your-service-name>.onrender.com`
5. Click **Create Web Service**.
6. Once live, copy your `https://<your-service-name>.onrender.com/auth/callback` URL and add it to Supabase **Authentication → URL Configuration → Redirect URLs**.
