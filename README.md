# MackRun Website

The public site for MackRun Labs, live at **https://mackrun.tech**. Plain HTML, CSS and JavaScript with no build step, hosted on Vercel, plus one serverless function (`api/contact.js`) that emails contact-form messages through Resend.

The design source is the Figma file **"MackRun — Website Redesign" → "v2 · Multi-page with renders"**.

- **Run it:** [Quick start](#quick-start)
- **Change it:** [Pages and routes](#who-its-for-and-the-pages), [How it works](#how-it-works), [the 3D pod](#the-3d-pod-podexplore)
- **Launch it:** [Open items](#whats-next-before-going-live), [Contact form setup](#contact-form)

> **Wording rule for every page:** MackRun is a movement and activity product in development, not a medical device. No diagnosis, recovery or other medical claims; example data is labelled as illustrative. The footer carries the disclaimer.

---

## Quick start

You need any static file server. Python 3 is already installed on macOS and most Linux machines:

```bash
git clone https://github.com/mayursrinivas18/MackRun-Website.git
cd MackRun-Website
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

Alternatives: `npx serve .` (Node) or the VS Code "Live Server" extension.

> Use a server rather than double-clicking `index.html`: the pages link to folders
> (`clinics/`, `pod/` …), which only resolve to `index.html` when served.

To check the mobile layout, open the browser dev tools and switch to a phone-sized viewport
(the Figma mobile frames are 390px wide). Below 900px the nav collapses into the menu button.

The contact form doesn't send from a plain static server; see [Contact form](#contact-form) for `npx vercel dev`.

---

## Who it's for, and the pages

| Visitor | Page | What they get |
|---|---|---|
| **Physical therapy clinics and patients** | `/clinics/` (`clinics/index.html`) | "See the days between visits": wear time, home exercises, daily activity and impact load before the next session |
| **Athletes and coaches** | `/athletes-coaches/` (`athletes-coaches/index.html`) | "Know each runner's normal": movement drift by mile, stride consistency, week-to-week mileage |
| **Anyone curious about the hardware** | `/pod/` (`pod/index.html`) | The pod in 3D, its specifications, privacy and data |
| **Anyone ready to talk** | `/contact/` (`contact/index.html`) | A form that emails the team |
| **Everyone, first** | `/` (`index.html`) | What MackRun measures, who it's for, and the team |

```mermaid
flowchart LR
    H["Home /"] --> C["Clinics & Patients<br/>/clinics/"]
    H --> A["Athletes & Coaches<br/>/athletes-coaches/"]
    H --> P["The Pod<br/>/pod/"]
    C --> K["Contact<br/>/contact/"]
    A --> K
    P --> K
    H --> K
    O["Old links:<br/>/athletes/, /athletes.html,<br/>/athletes-coaches-patients/"] -.redirect.-> A
```

`athletes-coaches-patients/`, `athletes/` and `athletes.html` redirect to `/athletes-coaches/` so old links keep working.

---

## How it works

### Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["Static pages<br/>HTML + one stylesheet"]
        MV["3D pod viewer<br/>(model-viewer, self-hosted)"]
        CF["Contact form<br/>(assets/js/contact.js)"]
    end
    subgraph Vercel
        ST["Static files<br/>long-lived cache headers"]
        FN["Serverless function<br/>api/contact.js"]
    end
    RS["Resend<br/>(email delivery)"]
    INB["contact@mackrunlabs.com"]
    UI --> ST
    MV --> ST
    CF --> FN
    FN --> RS
    RS --> INB
```

Everything the browser loads comes from this repo, served by Vercel. The only outbound call is the contact function's request to Resend. `vercel.json` sets cache headers: fonts, CSS and JS are cached for a year (their links carry a `?v=` version), images and the model for a week.

### Design notes

- One stylesheet: `assets/css/site.css`. The old per-page stylesheets (`home.css`, `pod.css` …) are still in `assets/css/` but no page loads them.
- Typeface: Archivo, self-hosted in `assets/fonts/` with its width axis (SIL Open Font License).
- Wording rule: movement and activity only. No Achilles, recovery or other medical claims;
  the footer carries the wellness disclaimer.
- Renders sit in the background and fade into the dark bands (`.bg-render`, `.stage__product`).
  The fades are two plain gradients on nested elements, so they work without `mask-composite`.
  On phones the render moves above the text.

---

## The 3D pod (`/pod/#explore`)

- **Model:** `assets/models/mackrun-pod.glb`, made from the Blender export with the floor planes removed,
  centred and Draco-compressed (3.4 MB down to 155 KB).
- **Viewer:** Google `<model-viewer>`, self-hosted in `assets/js/vendor/` with the Draco decoder (see the README there).
  Nothing loads from another domain.
- **Behaviour:** `assets/js/pod-viewer.js`. The pod turns slowly until someone drags it, then waits 5 seconds and carries on.
  The feature buttons turn it to each part. People who have reduced motion turned on get no spin.
  Arrow keys turn it when the viewer is focused.
- **Feature angles:** the `FEATURES` table at the top of `pod-viewer.js`. `theta` turns around the pod, `phi` tilts it
  (0 is straight down from above), and the target is in metres from the pod's centre.
- **Markers:** the `<button class="hotspot">` elements inside `<model-viewer>` in `pod/index.html`.
  `data-position` is in metres from the pod's centre and `data-normal` is the way that surface faces.
- **Still image:** `assets/img/pod-3d-poster.webp` shows while the model loads, or if a browser can't show 3D.
- **Phones:** "See it at real size" appears on phones that support AR and places the pod at 1:1.

**To swap in a new model:** in Blender, export only the pod (no floor planes) as `.glb`, then run

```
npx @gltf-transform/cli center pod.glb pod-centred.glb
npx @gltf-transform/cli draco pod-centred.glb assets/models/mackrun-pod.glb
```

If the shape changes, check the marker positions and the size figures in the "Low profile" text.

---

## Decisions and tradeoffs

Each choice says what I picked, why, and what it costs.

- **Plain HTML and CSS, no framework or build step.** Five pages of mostly fixed content don't need one, and anyone can edit a page and see it with a static server. *Cost:* the header, menu and footer are repeated in every page, so a change there has to be made in each file.
- **One stylesheet for every page.** Tokens, components and mobile rules live in one place, and the browser caches it once for the whole site. *Cost:* `site.css` is long (about 970 lines); sections are grouped and commented to keep it navigable.
- **Self-host everything: fonts, the 3D viewer, the Draco decoder and the model.** No third-party requests, no cookie banners for them, and the site keeps working if a CDN doesn't. *Cost:* updating model-viewer means replacing the vendored file by hand (see `assets/js/vendor/README.md`).
- **A real 3D model instead of a turntable video.** People can drag it, jump to each feature and see it at real size in AR, and the compressed model (155 KB) is smaller than a video would be. *Cost:* a still poster is needed for browsers that can't show 3D, and markers must be re-placed if the shape changes.
- **Movement and activity wording only.** MackRun isn't a medical device, so pages never claim to diagnose or help recovery, and example data is labelled as illustrative. *Cost:* some benefits clinics care about can't be stated directly.
- **A serverless function and Resend for the contact form, not a form service.** Messages arrive as normal email with `reply_to` set to the sender, and the form also works without JavaScript (a plain post and redirect). *Cost:* it needs a Resend account, a verified domain and one environment variable before it sends.

---

## Structure

```
assets/
  css/site.css     all styles: tokens, header, menu, sections, charts, footer, mobile rules
  fonts/           Archivo (width axis), self-hosted
  js/site.js       mobile menu + FAQ accordions
  js/contact.js    contact form
  js/pod-viewer.js 3D pod: turntable, drag, feature buttons
  js/vendor/       model-viewer and the Draco decoder (self-hosted)
  models/          mackrun-pod.glb
  img/             renders and logo
```

---

## What's next, before going live

1. **Turn on the contact form:** set `RESEND_API_KEY` in Vercel (see [Contact form](#contact-form) below).
2. **Replace the on-body placeholder:** `assets/img/pod-ankle.jpg` is a render until a real photo exists.
3. **Confirm the spec wording** on `/pod/` (~56 h battery, sync, wear detection) with the team (per the Figma notes).
4. **Keep the wording rule:** movement measurements are product features, never medical findings, and example data
   (landing log, mile strip, dashboards) stays labelled as illustrative on each page.

**Replacing a render:** `assets/img/*.jpg` are 1920×1080 exports (JPEG, quality 82), and each has
`-640`, `-960`, `-1440` and `-1920` `.webp` versions that browsers load first. Keep the same file names and
replace all five files, or the old render keeps showing. Images are shown uncropped at their own aspect ratio.

---

## Contact form

`contact/` posts to a Vercel serverless function, `api/contact.js`, which emails each message
through [Resend](https://resend.com). Replies go straight to the sender (the email uses `reply_to`).

Setup, once:

1. Create a Resend account and add the domain **mackrunlabs.com** (Resend → Domains). Add the DNS records
   it shows at your domain registrar and wait for it to verify.
2. Create an API key (Resend → API Keys, "Sending access").
3. In Vercel → this project → Settings → Environment Variables, add:

   | Name             | Value                                         | Required |
   |------------------|-----------------------------------------------|----------|
   | `RESEND_API_KEY` | the key from step 2                           | yes      |
   | `CONTACT_TO`     | inbox for messages (default `contact@mackrunlabs.com`) | no |
   | `CONTACT_FROM`   | sender, on the verified domain (default `MackRun website <website@mackrunlabs.com>`) | no |

4. Redeploy (or push a commit) so the function picks up the variables.

**Security in brief** (`api/contact.js`):
- **Only POST is accepted;** anything else gets a 405.
- **Input is checked on the server:** name, a valid email and a message are required, each field has a length limit, and the role must be one of a fixed list.
- **No header or HTML injection:** single-line fields have control characters and newlines stripped, and every value is HTML-escaped before it goes into the email.
- **Spam:** a hidden honeypot field (`_gotcha`). Anything that fills it gets a success reply and no email is sent.
- **The API key stays on the server** in a Vercel environment variable; it never reaches the browser.
- **Not covered:** there is no rate limit or CAPTCHA, so a determined bot that skips the honeypot can still send mail.

Testing locally: the plain `python3 -m http.server` has no `/api` route, so the form shows a note instead
of sending. To test sending, install the Vercel CLI and run `npx vercel dev` with the variables in a
local `.env` file (never commit it).
