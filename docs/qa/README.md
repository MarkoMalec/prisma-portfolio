# Prisma visual review

Captured in Chrome with Playwright. Tablet and phone captures use touch emulation. The prism combines two photographic renders with a Three.js shader that animates the incident ray, refraction, dispersion and reflected light. Watch the entrance in [dark mode](prisma-replay.mp4) or [light mode](prisma-light.mp4). Both videos use Chrome frames sampled at 25 fps with the Playwright clock. The expertise diagram runs an independent WebGL shader. Motion is disabled when the browser requests reduced motion.

| View | Dark | Light |
| --- | --- | --- |
| 1920 × 1080 | [Desktop](dark-1920.webp) | [Desktop](light-1920.webp) |
| 1440 × 900 | [Laptop](dark-1440.webp) | [Laptop](light-1440.webp) |
| 768 × 1024 | [Tablet](dark-768.webp) | [Tablet](light-768.webp) |
| 390 × 844 | [Phone](dark-390.webp) | [Phone](light-390.webp) |
| Work | [Desktop](dark-1440-work.webp) · [Phone](dark-390-work.webp) | [Desktop](light-1440-work.webp) · [Phone](light-390-work.webp) |
| SmartSite | [Desktop](dark-1440-smartsite.webp) · [Phone](dark-390-smartsite.webp) | [Desktop](light-1440-smartsite.webp) · [Phone](light-390-smartsite.webp) |
| Approach | [Desktop](dark-1440-approach.webp) · [Phone](dark-390-approach.webp) | [Desktop](light-1440-approach.webp) · [Phone](light-390-approach.webp) |
| Project | [Desktop](dark-1440-project.webp) · [Phone](dark-390-project.webp) | [Desktop](light-1440-project.webp) · [Phone](light-390-project.webp) |
| Expertise | [Desktop](dark-1440-expertise.webp) · [Phone](dark-390-expertise.webp) | [Desktop](light-1440-expertise.webp) · [Phone](light-390-expertise.webp) |
| About | [Desktop](dark-1440-about.webp) · [Phone](dark-390-about.webp) | [Desktop](light-1440-about.webp) · [Phone](light-390-about.webp) |
| Contact | [Desktop](dark-1440-contact.webp) · [Phone](dark-390-contact.webp) | [Desktop](light-1440-contact.webp) · [Phone](light-390-contact.webp) |

## Main menu

Watch the [desktop menu](menu-desktop.mp4) in dark mode or the [phone menu](menu-phone.mp4) in light mode. The clips show Chromium at 25 frames per second with the Playwright clock. They include pointer movement over the links and a horizontal swipe across the glass. The older hero and section captures above predate the full-screen menu.

The menu uses the section and profile data in `src/content/en.ts`. Its triangular frames, spectral lighting and diffusion are rendered in `src/lib/menu-prism.ts`. The two `public/images/menu-*.webp` files are stills from the WebGL canvas. Capture both themes again if the geometry or lighting changes.

## Checks

[Sloth brand cover](sloth-cover.webp) and [SmartSite workflow cover](smartsite-cover.webp) show the artwork at rest. The Sloth cover uses the current site logo. Its original booking screenshot is still available in the project dialog.

The replay control was checked at widths from 320 to 1920 pixels. It appears when the shader is available and motion is enabled. A replay includes a brief fade back to the unlit prism before the same beam sequence runs again.

The slow-start test holds image decoding for 1.7 seconds and checks the illuminated photo stays hidden until the animation finishes. The resize test checks frame proportions, the left and right limits of the prism and access to the replay button. I also reviewed the animation while switching between portrait and landscape sizes.

All eight initial views had zero measured layout shift and no horizontal overflow in local Chromium. Paint timing on localhost does not establish real-world Core Web Vitals. The automated accessibility scan covers selected WCAG A and AA rules. Real devices, Safari, Firefox, a live mail provider and production network conditions remain outside these checks.

The original reference places the glass low in the frame. Prisma enlarges it and shifts it right so its illuminated edge sits opposite the headline, leaving the bottom reflection visible. On small screens the beam begins below the actions. The closing illustration reverses the direction of dispersion.
