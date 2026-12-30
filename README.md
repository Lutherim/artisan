# SkillFinder

SkillFinder is a South African home-services marketplace built with Next.js, Neon PostgreSQL, Drizzle ORM, Firebase Authentication, Cloudinary and Resend.

## Requirements

- Node.js 20.9 or newer
- npm
- A Neon PostgreSQL database
- A Firebase project with Email/Password authentication enabled
- A Cloudinary account with an unsigned upload preset
- A Resend account (email sending can remain disabled during development)

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Fill in the required environment variables. Never commit `.env.local`.
3. Install dependencies:

   ```bash
   npm ci
   ```

4. Apply the Drizzle schema to your Neon database using your existing migration workflow, or generate and run migrations:

   ```bash
   npx drizzle-kit generate
   npx drizzle-kit migrate
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open http://localhost:3000.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase browser SDK configuration |
| `FIREBASE_CLIENT_EMAIL` | Firebase Admin service-account email |
| `FIREBASE_PRIVATE_KEY` | Firebase Admin service-account private key |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Cloudinary unsigned upload preset |
| `RESEND_API_KEY` | Resend server-side API key |
| `ENABLE_EMAILS` | Set to `true` only when email sending is intentionally enabled |

Firebase Admin credentials and the Resend API key must remain server-only. Do not add the `NEXT_PUBLIC_` prefix to secrets.

## Quality checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Image behaviour

Local trade images live in `public/images`. Uploaded portfolio and job media are stored in Cloudinary. `ImageWithFallback` uses local trade photography when a remote image is missing or fails to load.

## Deployment

Deploy the repository to Vercel and add the same environment variables in the Vercel project settings. Set them for Preview and Production environments as appropriate. Keep `ENABLE_EMAILS=false` until the sending domain and email templates are verified.
# artisan
