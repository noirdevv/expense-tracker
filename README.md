# Setup
1. Create a Supabase project, run `supabase.sql` in the SQL Editor.
2. `cp .env.example .env` and fill in URL + anon key (Project Settings > API).
3. `npm install && npm run dev`
4. Deploy: push to GitHub, import in Vercel/Netlify, add the two env vars.
Notes: timestamps are stored as UTC `timestamptz` and always rendered in Asia/Jakarta; amounts are integer Rupiah.
