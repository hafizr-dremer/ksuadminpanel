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

## Deploy to Netlify

Connect the GitHub repository `hafizr-dremer/ksuadminpanel` to Netlify. The included `netlify.toml` sets the build command to `npm run build`, publishes `dist`, and rewrites app routes to `index.html` for React Router deep links.

In Netlify, add these environment variables under **Site configuration → Environment variables**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

After the first deploy, add the Netlify site URL to the Supabase project's **Authentication → URL Configuration** site URL and redirect allow list. Supabase Edge Functions and database migrations must be deployed to Supabase separately; they are not deployed by Netlify.

## Available scripts

- `npm run dev` — start the Vite development server
- `npm run build` — create the production build in `dist`
- `npm run preview` — preview the production build locally
- `npm run lint` — run ESLint
