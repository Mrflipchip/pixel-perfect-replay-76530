# Rippleio

Implement exactly the screenshot and nothing else

This project was built with [Lovable](https://lovable.dev).

**Live site (Vercel)**: https://pixel-perfect-replay-76530.vercel.app
**Lovable preview**: https://pixel-perfect-replay-76530.lovable.app

Every push to `main` deploys to the Vercel site automatically, usually within a minute.

## Pages

| Page | Link |
|---|---|
| Sign in | https://pixel-perfect-replay-76530.vercel.app/signin |
| Start (redirects to onboarding) | https://pixel-perfect-replay-76530.vercel.app/ |
| Onboarding chat | https://pixel-perfect-replay-76530.vercel.app/onboarding |
| Event dashboard | https://pixel-perfect-replay-76530.vercel.app/dashboard |
| Your events | https://pixel-perfect-replay-76530.vercel.app/events |
| Event home preview | https://pixel-perfect-replay-76530.vercel.app/home-preview |
| Guest join (attendee app) | https://pixel-perfect-replay-76530.vercel.app/join |
| Find venues | https://pixel-perfect-replay-76530.vercel.app/venues |

These open from a private per-event link (the app adds a code to the address), so on their own they say the link is not valid:

| Page | Link |
|---|---|
| Crew management | https://pixel-perfect-replay-76530.vercel.app/crew |
| Guest emails | https://pixel-perfect-replay-76530.vercel.app/emails |
| Door check in | https://pixel-perfect-replay-76530.vercel.app/checkin |
| Join the crew | https://pixel-perfect-replay-76530.vercel.app/join-crew |
| Crew shift page | https://pixel-perfect-replay-76530.vercel.app/shift |

Server features on Vercel need their secrets set in the Vercel project's environment variables (for example `SUPABASE_SERVICE_ROLE_KEY`); the values live in Lovable and Supabase and are not stored in this repository.

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0c769f27-3543-4703-bc39-b34769a3bcf6).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
