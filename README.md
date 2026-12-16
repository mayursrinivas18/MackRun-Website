# MackRun Website

The public site for MackRun Labs, live at **https://mackrunlabs.com**. Plain HTML, CSS and JavaScript with no build step, hosted on Vercel, plus one serverless function (`api/contact.js`) that emails contact-form messages through Resend.

The design source is the Figma file **"MackRun — Website Redesign" → "v2 · Multi-page with renders"**.

- **Run it:** [Quick start](#quick-start)
- **Find your way:** [Pages and routes](#pages-and-routes), [Repo layout](#repo-layout), [How it works](#how-it-works)
- **Change it:** [Making changes](#making-changes), [the 3D pod](#the-3d-pod-podexplore), [Why it's built this way](#why-its-built-this-way)
- **Launch it:** [Open items](#open-items), [Contact form setup](#contact-form)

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

## Pages and routes

Each route is a folder with an `index.html`, so Vercel serves `/clinics/` from `clinics/index.html` with no rewrites.

| Route | File | Audience |
|---|---|---|
| `/` | `index.html` | Everyone: what the pod measures, who it's for, the team |
| `/clinics/` | `clinics/index.html` | Physical therapy clinics and patients |
| `/athletes-coaches/` | `athletes-coaches/index.html` | Athletes and coaches |
| `/pod/` | `pod/index.html` | The pod: 3D viewer, specifications, privacy |
| `/contact/` | `contact/index.html` | Contact form (posts to `/api/contact`) |
| `/api/contact` | `api/contact.js` | Serverless function, POST only |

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

## Repo layout

```
index.html, clinics/, athletes-coaches/, pod/, contact/   the five pages
athletes/, athletes.html, athletes-coaches-patients/      redirects to /athletes-coaches/
api/contact.js       serverless function: contact form → Resend
vercel.json          security and cache headers (no rewrites or redirects)
.vercelignore        keeps tests/ out of deploys
tests/               node --test tests for api/contact.js
sitemap.xml, robots.txt
favicon.ico
assets/
  css/site.css       all styles: tokens, header, menu, sections, charts, footer, mobile rules
  fonts/             Archivo (width axis), self-hosted, SIL Open Font License
  js/site.js         mobile menu + FAQ accordions
  js/contact.js      contact form (fetch + Cloudflare Turnstile reset)
  js/pod-viewer.js   3D pod: turntable, drag, feature buttons
  js/vendor/         model-viewer and the Draco decoder (self-hosted)
  models/            mackrun-pod.glb
  img/               renders (JPEG + webp sizes), icons, logos, team photos, og-image
```

Git ignores `.preview/` (scratch pages) and `new-renders/` (raw renders before export).

---

## Making changes

**The header, mobile menu and footer are copied into every page.** There are no includes or templates, so a nav or footer change has to be made in all five `index.html` files. Pages in folders use `../` paths; the home page doesn't.

**Bump the `?v=` when you edit CSS or JS.** Pages load `site.css?v=…`, `site.js?v=…` and so on, and `vercel.json` caches `/assets/css/` and `/assets/js/` for a year as `immutable`. If you change a file but not its `?v=`, returning visitors keep the old one. Change the value in every page that links the file, for example:

```bash
v=$(git hash-object assets/css/site.css | cut -c1-10)
sed -i '' -E "s/site\.css\?v=[a-z0-9]+/site.css?v=$v/" index.html */index.html
```

(`sed -i ''` is the macOS form; on Linux use `sed -i`.)

**Adding a page:**
1. Create `new-page/index.html` by copying an existing folder page (it already has the `../` paths, header, footer and disclaimer).
2. Update `<title>`, the description, `rel="canonical"` and the `og:` tags.
3. Add it to the nav and footer in every page.
4. Add it to `sitemap.xml`.

**Retiring or renaming a page:** leave a redirect at the old path, like `athletes.html`: a `noindex` page with a script redirect, a `meta refresh` fallback and a plain link.

**Replacing a render:** `assets/img/*.jpg` are 1920×1080 exports (JPEG, quality 82), and each has
`-640`, `-960`, `-1440` and `-1920` `.webp` versions that browsers load first. Keep the same file names and
replace all five files, or the old render keeps showing. Images are shown uncropped at their own aspect ratio.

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

Everything the browser loads comes from this repo, served by Vercel, except the Cloudflare Turnstile script and widget on `/contact/`. The contact function calls Cloudflare (to verify the Turnstile token) and Resend. `vercel.json` sets security headers on every response (`X-Frame-Options: DENY`, `nosniff`, a referrer policy) and cache headers: fonts, CSS and JS are cached for a year (bump their `?v=`; see [Making changes](#making-changes)), images and the model for a week.

### Render backgrounds

Renders sit behind the text and fade into the dark bands (`.bg-render`, `.stage__product` in `site.css`). The fades are two plain gradients on nested elements, so they work without `mask-composite`. On phones the render moves above the text.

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

## Why it's built this way

Read this before reaching for a framework or a CDN; each choice has a cost, listed after it.

- **Plain HTML and CSS, no framework or build step.** Five mostly fixed pages don't need one, and anyone can edit a page and check it with a static server. *Cost:* shared markup is duplicated (see [Making changes](#making-changes)). If the page count grows, a static generator is the next step.
- **One stylesheet for every page** (`assets/css/site.css`, about 970 lines). Tokens, components and mobile rules live in one place and are cached once for the whole site.
- **Everything self-hosted:** fonts, model-viewer, the Draco decoder and the model. No third-party requests, nothing to disclose for them, and no outage if a CDN goes down. The one exception is Cloudflare Turnstile on `/contact/`, which must load from Cloudflare to work; don't remove it, or the server rejects every message. *Cost:* updating model-viewer means copying the vendored files by hand (`assets/js/vendor/README.md`).
- **A real 3D model, not a turntable video.** Visitors can drag it, jump to features and see it at real size in AR, and the compressed model (155 KB) is smaller than a video. *Cost:* markers and feature angles must be redone if the shape changes.
- **Contact form through our own function and Resend, not a form service.** Messages arrive as normal email with `reply_to` set to the sender, and a Turnstile bot check that the server verifies. *Cost:* it needs a verified Resend domain, `RESEND_API_KEY` and `TURNSTILE_SECRET_KEY`, and the form needs JavaScript to send (the Turnstile token is made in the browser).

---

## Open items

1. **Replace the on-body placeholder:** `assets/img/pod-ankle.jpg` is a render until a real photo exists.
2. **Confirm the spec wording** on `/pod/` (~56 h battery, sync, wear detection) with the team (per the Figma notes).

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
   | `TURNSTILE_SECRET_KEY` | Secret Key of the Cloudflare Turnstile widget (Cloudflare → Turnstile). Its Site Key is in `contact/index.html`; the widget's hostnames must include `mackrunlabs.com` and `www.mackrunlabs.com` | yes (the bot check is skipped, with a log warning, until it is set) |
   | `CONTACT_TO`     | inbox for messages (default `contact@mackrunlabs.com`) | no |
   | `CONTACT_FROM`   | sender, on the verified domain (default `MackRun website <website@mackrunlabs.com>`) | no |

4. Redeploy (or push a commit) so the function picks up the variables.

**Security in brief** (`api/contact.js`):
- **Only POST is accepted;** anything else gets a 405.
- **Input is checked on the server:** name, a valid email and a message are required, each field has a length limit, and the role must be one of a fixed list.
- **No header or HTML injection:** single-line fields have control characters and newlines stripped, and every value is HTML-escaped before it goes into the email.
- **Spam:** a hidden honeypot field (`_gotcha`): anything that fills it gets a success reply and no email is sent. Then Cloudflare Turnstile: the server verifies the widget's token with Cloudflare, so posts without a valid token (including scripts posting straight to `/api/contact`) are rejected.
- **The API key stays on the server** in a Vercel environment variable; it never reaches the browser.
- **Not covered:** there is no rate limit, and spam typed by real people gets through.

Tests: `node --test` from the repo root runs `tests/contact.test.js` (validation, honeypot and Turnstile; no network calls).

Testing locally: the plain `python3 -m http.server` has no `/api` route, so the form shows a note instead
of sending. To test sending, install the Vercel CLI and run `npx vercel dev` with the variables in a
local `.env` file (never commit it).
