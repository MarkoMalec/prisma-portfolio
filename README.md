# Prisma

A single-page portfolio for Marko Malec’s independent development practice. The first scene separates white light into a visible spectrum. A customer booking illustrates the relationship between a simple interface and the systems behind it. Four projects, a service index and a personal introduction lead to a final set of rays that meet at a single point.

## Running locally

Use Node.js 22.23 or a newer supported LTS release and npm. The lockfile records the tested versions.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a production preview run `npm run build` followed by `npm start`. Deploy to a Node-compatible Next.js host so the contact endpoint runs on the server.

## Contact

Copy `.env.example` to `.env.local` for local delivery. Set these server variables on the deployment.

| Variable | Purpose |
| --- | --- |
| RESEND_API_KEY | API key with permission to send mail |
| CONTACT_FROM | Sender address on a domain verified with Resend |
| CONTACT_TO | Optional inbox override. The default is info@markomalec.com |

The [Resend endpoint](https://resend.com/docs/api-reference/emails/send-email) must return a successful response with a message ID. The form leaves the draft intact and offers direct email on failure. Without a key and sender, the endpoint responds with 503. Configure a request limit for POST /api/contact at the hosting edge before opening it to traffic. Validate one live inquiry and its reply path with your mailbox after configuration.

## Editing the site

- The page order and introductory copy live in `src/app/page.tsx` and `src/components/hero.tsx`. Project, service, navigation and profile data live in `src/content/en.ts`. Add localized equivalents there when adding languages.
- The system uses Geist Sans and Geist Mono, graphite and warm mineral surfaces, and spectral accents defined in `src/app/globals.css`. The theme follows the system until a visitor chooses a theme.
- [Hero image prompts](docs/imagery.md) document both built-in imagegen renders. The files are `public/images/prism-dark.webp` and `public/images/prism-light.webp`. The 2.2-second beam sequence in `src/lib/exposure.ts` runs on a Three.js plane, following the entry point, exit point and floor reflection. The photo, beam annotation and canvas share one 3:2 frame. The static photo becomes visible at the end of the sequence or when animation is unavailable. The shader stops after each pass. The icon beside Incident light replays the sequence. Replacing the original artwork with a different crop requires updating the shader, the particle field in `src/lib/beam.ts` and the incident-light annotation.
- [HorizonX Prism Light Rays](https://horizonx.so/tools/light-rays-prism) powers the expertise diagram with custom daylight shading. [HorizonX Fluted Glass](https://horizonx.so/textures/fluted-glass) refracts the appropriate local render behind the initials. Both React exports live in `src/components/horizonx` and load near their sections. Keep the exports within the licensed project.
- GSAP and ScrollTrigger coordinate the entrance, mask reveals and final convergence. Reduced motion disables the animation timeline and particles. Audio starts only on request.
- BeBest imagery comes from the existing Marko Malec portfolio. The club racing image comes from the Ferdinand Budicki project. Sloth and the club page previews were captured from [Sloth](https://sloth.hr) and [MK Ferdinand Budicki](https://mk-ferdinand-budicki.hr). The Sloth cover uses the [current mark](https://sloth.hr/assets/logo/sloth-3-black.svg), Poppins 600 and the live site’s cream, green and orange palette. The SmartSite workflow image and silver grain texture were extracted from the supplied `Prisma.html` into `public/work/smartsite.webp` and `public/images/silver.webp`. Contact and profile links match [Marko’s public portfolio](https://markomalec.com).

## Verification

```sh
npm run lint
npm run typecheck
npm run build
npx playwright install chromium
npm test
```

With Google Chrome already installed, use `CHROME_CHANNEL=chrome npm test` instead of installing Chromium. The tests launch an isolated server on port 3036 with email disabled. They check navigation, dialogs, keyboard dismissal, accordion controls, sound, theme persistence, form validation, fallback behavior, automated accessibility rules and the complete scroll path. [Review screenshots](docs/qa) are separate from the test output.
