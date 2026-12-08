# NESTORA — luxury real-estate website

React + Vite (JavaScript) front end · Node/Express REST API · MySQL · GSAP scroll-controlled interior walkthrough.

```
nestora/
├─ client/   React + Vite site (public pages, account area, /admin dashboard)
│  └─ public/media/   walkthrough-scrub.mp4, walkthrough-scrub-lite.mp4, poster.jpg  ← your real video
└─ server/   Express API, MySQL schema, scripts, uploads/
```

## 1. Install the prerequisites (Windows)

| Need | Get it | Check |
|---|---|---|
| Node.js 18, 20 or 22 LTS | https://nodejs.org | `node -v` |
| MySQL 8.x (MySQL Installer, "Server only" is enough) | https://dev.mysql.com/downloads/installer/ | `mysql --version` |
| *(optional)* FFmpeg, only to re-encode a new video | https://ffmpeg.org/download.html | `ffmpeg -version` |

Remember the MySQL **root** password you choose during install. If `mysql` is "not recognised", add `C:\Program Files\MySQL\MySQL Server 8.0\bin` to your PATH or run it from that folder.

## 2. Create the database and a dedicated database user

Open **PowerShell** and run `mysql -u root -p`, then paste (change the password!):

```sql
CREATE DATABASE nestora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'nestora_app'@'localhost' IDENTIFIED BY 'PUT-A-STRONG-PASSWORD-HERE';
GRANT ALL PRIVILEGES ON nestora.* TO 'nestora_app'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

## 3. Start the API (terminal 1)

```powershell
cd nestora\server
Copy-Item .env.example .env
notepad .env          # set DB_PASSWORD, and paste a JWT_SECRET (next line)
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm install
npm run db:migrate    # creates all tables (safe to re-run)
npm run seed:admin    # asks for YOUR admin email + password (hidden). There is no default admin.
npm run seed:demo     # OPTIONAL: 6 sample properties + 6 starter articles, all flagged "Sample listing"
npm run dev           # API on http://localhost:4000
```

## 4. Start the website (terminal 2)

```powershell
cd nestora\client
npm install
npm run dev           # http://localhost:5173
```

- Website: http://localhost:5173
- Admin: http://localhost:5173/admin/login (separate login; only accounts with the `admin` role get in)

## 5. Test it

With the API running (terminal 1) open a third terminal:

```powershell
cd nestora\server
$env:TEST_ADMIN_EMAIL="your-admin-email"; $env:TEST_ADMIN_PASSWORD="your-admin-password"
npm run test:api
```
It runs ~115 checks against the real database (filters, accounts, enquiry persistence, admin-only enforcement, uploads, reset flow) and removes the records it created.

Manual checklist: scroll the walkthrough forward and back · filter on /properties · send an enquiry on a property page, then find it in Admin → Enquiries and change its status · register, save a property, see it under Account · upload images from your computer in Admin → Properties.

## 6. Make it yours

- **Contact details**: edit `client/src/siteConfig.js`. Anything in `[square brackets]` is a visible placeholder.
- **Legal pages**: `client/src/pages/Legal.jsx` are *templates*; have a lawyer review them.
- **Remove sample data before launch**: `cd server; npm run seed:demo -- --remove` (touches only rows flagged `is_demo`). Demo photos are stills from your own video in `client/public/demo/`.
- **Real listings**: Admin → Properties → Add property → save draft → upload images → Save & publish. A property can't be published without an image.
- **Password-reset emails**: set `SMTP_*` in `server/.env`. Without it, in development the reset link is printed in the API terminal.

## 7. The walkthrough video

`walkthrough-scrub.mp4` is your clip re-encoded so **every frame is a keyframe** (the original had only one at 0:00, which makes backwards scrubbing stutter). A 960px version is served to phones and low-power devices. To swap in a new clip:

```powershell
ffmpeg -i new.mp4 -an -c:v libx264 -preset slow -crf 24 -g 1 -keyint_min 1 -pix_fmt yuv420p -movflags +faststart client\public\media\walkthrough-scrub.mp4
ffmpeg -i new.mp4 -an -vf scale=960:-2 -c:v libx264 -preset slow -crf 26 -g 1 -keyint_min 1 -pix_fmt yuv420p -movflags +faststart client\public\media\walkthrough-scrub-lite.mp4
ffmpeg -i new.mp4 -vframes 1 -q:v 3 client\public\media\poster.jpg
```
Then adjust the caption timings (`CAPTIONS`, `CHAPTERS`) at the top of `client/src/components/VideoScrollSection.jsx`.

How it behaves: the section is pinned with CSS `position: sticky`; GSAP ScrollTrigger converts scroll progress into `video.currentTime` through a smoothed loop that only runs while the picture is catching up. The video is never played, so it holds its frame when you stop. It releases at the end and reverses on scroll-up. Reduced-motion users get a normal video with controls; if the video can't load, the section falls back to a still and **never pins**, so scrolling is never trapped.

## 8. Going live (summary)

Serve the built site (`npm run build` in `client`) and the API from **the same domain** (e.g. a reverse proxy sending `/api` and `/uploads` to Node), over HTTPS. Set `NODE_ENV=production`, `CLIENT_ORIGIN=https://your-domain`, `TRUST_PROXY=1` behind a proxy, a strong `JWT_SECRET`, and SMTP. Back up the database and `server/uploads/`.
