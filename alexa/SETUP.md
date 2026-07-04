# Alexa Skill Setup — Paper Printer

## Overview
Voice command: **"Alexa, ask paper printer to print a grade 3 easy math paper"**

---

## Step 1 — Expose your local server

Use Cloudflare Tunnel (free, no account needed for quick tunnel):

```bash
# Install once
winget install Cloudflare.cloudflared

# Run tunnel (do this every time you start the app)
cloudflared tunnel --url http://localhost:3000
```

Copy the generated URL, e.g. `https://abc123.trycloudflare.com`
Your Alexa endpoint will be: `https://abc123.trycloudflare.com/api/alexa`

**For a permanent URL** (recommended):
- Sign up at cloudflare.com → Zero Trust → Tunnels → Create tunnel
- This gives you a fixed subdomain that survives restarts

---

## Step 2 — Create Alexa Skill

1. Go to https://developer.amazon.com/alexa/console/ask
2. Click **Create Skill**
3. Name: **Paper Printer**
4. Model: **Custom**
5. Hosting: **Provision your own**
6. Template: **Start from scratch**

---

## Step 3 — Upload interaction model

1. In the skill console → **JSON Editor** (left sidebar under Interaction Model)
2. Paste the contents of `interaction-model.json`
3. Click **Save Model** → **Build Model**

---

## Step 4 — Set endpoint

1. Go to **Endpoint** (left sidebar)
2. Select **HTTPS**
3. Default region URL: your Cloudflare tunnel URL + `/api/alexa`
   e.g. `https://abc123.trycloudflare.com/api/alexa`
4. Certificate: **My development endpoint is a sub-domain of a domain that has a wildcard certificate from a certificate authority**
5. **Save Endpoints**

---

## Step 5 — Add App ID to .env.local (optional but recommended)

1. Copy your Skill ID from the skill console (top of the page, starts with `amzn1.ask.skill.`)
2. Add to `.env.local`:
   ```
   ALEXA_APP_ID=amzn1.ask.skill.your-skill-id-here
   ```

---

## Step 6 — Test

In Alexa Developer Console → **Test** tab:
- Enable skill testing
- Try: *"ask paper printer to print a grade 3 easy math paper"*

Or on your real Alexa device (must be logged in with same Amazon account):
- *"Alexa, ask paper printer to print a grade 3 math paper"*
- *"Alexa, ask paper printer to print a grade 4 difficult olympiad paper with 15 questions"*

---

## Sample voice commands

| You say | What happens |
|---|---|
| "print a grade 3 math paper" | Grade 3, math, medium, cognat, 10 questions |
| "print a grade 4 easy english paper" | Grade 4, english, easy, cognat, 10 questions |
| "print a difficult grade 3 olympiad paper" | Grade 3, difficult, olympiad, 10 questions |
| "print 15 grade 2 logic questions" | Grade 2, logic, medium, cognat, 15 questions |

---

## Raspberry Pi hosting (always-on, recommended)

```bash
# On the Pi — install Node.js 20+
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install nodejs

# Clone or copy the project, then:
npm install
npm run db:init
npm run build
npm start  # runs on port 3000

# Keep alive with PM2
npm install -g pm2
pm2 start npm --name "papergen" -- start
pm2 save && pm2 startup

# Cloudflare tunnel on Pi
cloudflared tunnel --url http://localhost:3000
```

Printing from Pi via CUPS (connect USB printer or use network printer):
```bash
sudo apt install cups
sudo usermod -aG lpadmin $USER
# Add printer at http://localhost:631
# Then test: lp -d PrinterName file.pdf
```
