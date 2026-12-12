# Khidmatul Ummah Shop Admin

Admin dashboard built with React, TypeScript, Vite, and Supabase.

## Local development

Requirements: Node.js 20 and npm.

```sh
npm ci
```

Copy `.env.example` to `.env` and set the Supabase project values:

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

Then start the development server:

```sh
npm run dev
```

## Deploy to Vercel

Import the GitHub repository `hafizr-dremer/ksuadminpanel` into Vercel. The included `vercel.json` sets the build command to `npm run build`, publishes `dist`, and rewrites app routes to `index.html` for React Router deep links.

In Vercel, add these environment variables under **Project Settings → Environment Variables** for Production, Preview, and Development:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

After the first deploy, add the Vercel site URL to the Supabase project's **Authentication → URL Configuration** site URL and redirect allow list. Supabase Edge Functions and database migrations must be deployed to Supabase separately; Vercel only deploys this frontend.

## Available scripts

- `npm run dev` — start the Vite development server
- `npm run build` — create the production build in `dist`
- `npm run preview` — preview the production build locally
- `npm run lint` — run ESLint
