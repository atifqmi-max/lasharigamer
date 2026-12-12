# Lashari Gamer

Portfolio website for **Lashari Gamer** — Minecraft Hosting, VPS Hosting and Web Development from Pakistan.
It includes a dark, animated gaming-style landing page and a hidden **"My Love"** page protected by a password.

- 🎮 Animated portfolio: hero terminal, services, social "server list"
- ❤️ "My Love" button → password popup → private page → **3 confirmations** → animated reveal
- 🔒 The private details are **encrypted inside the HTML** — only the right password can open them
- 🔁 Refresh the private page and you must log in again
- ⚡ 100% static: works on **Cloudflare Pages** (no server, no functions) or on your own VPS

---

## ☁️ Deploy on Cloudflare Pages (recommended)

Workers & Pages → your project → Settings → Builds:

| Setting | Value |
| --- | --- |
| Framework preset | `None` |
| Build command | _(leave empty)_ |
| Build output directory | `public` |

Push to GitHub and Pages redeploys automatically. Nothing else is needed — no environment variables, no Functions.

---

## 🔑 Change the password or the details

The private details live encrypted in `public/index.html`. To change them:

```bash
cp tools/love.example.json tools/love.private.json   # first time only
# edit tools/love.private.json with the real details
node tools/make-vault.mjs "your-new-password"
git add public/index.html && git commit -m "Update private page" && git push
```

`tools/love.private.json` is git-ignored, so the readable details never reach GitHub.

**How it is protected**

- AES-256-GCM encryption, key derived from the password with PBKDF2 (250,000 rounds).
- Without the password, the page source only contains unreadable ciphertext.
- The private page deletes the unlocked data as soon as it loads, so refresh / reopen = log in again.
- 5 wrong passwords lock the popup for 30 seconds.

> ⚠️ Because everything is static, the ciphertext is public. A **short numeric password can be guessed offline by a determined attacker**. Use a long password (12+ characters, letters and numbers) for real protection, and keep the GitHub repo **private** (Cloudflare Pages works with private repos).

---

## ⚡ Install on your own VPS (optional)

```bash
sudo bash -c "$(curl -fsSL https://raw.githubusercontent.com/atifqmi-max/lasharigamer/main/install.sh)"
```

> Logged in as `root`? Drop `sudo`. Use a real **VPS** (Ubuntu / Debian / CentOS / AlmaLinux / Rocky) — GitHub Codespaces and Docker containers have no `systemd`.

The installer asks one question — **which port to use** — then installs Node.js 20 (if needed), downloads the site to `/opt/lasharigamer`, creates a `systemd` service (starts on boot) and checks that it is online.

Non-interactive: `LG_PORT=3000 sudo -E bash -c "$(curl -fsSL https://raw.githubusercontent.com/atifqmi-max/lasharigamer/main/install.sh)"`

### Connect your domain with a tunnel

Cloudflare Zero Trust → Networks → Tunnels → your tunnel → **Public Hostname** → Service **HTTP**, URL `localhost:YOUR_PORT`.
Quick test: `cloudflared tunnel --url http://localhost:3000`

### Manage the VPS site

| Command | What it does |
| --- | --- |
| `sudo lasharigamer update` | Download the latest version and restart |
| `sudo lasharigamer install` | Run the installer again (change the port) |
| `sudo lasharigamer status` | Show the service status |
| `sudo journalctl -u lasharigamer -f` | Live logs |
| `sudo lasharigamer uninstall` | Remove everything |

Settings (`/opt/lasharigamer/.env`): `PORT` (default `3000`) and `HOST` (default `0.0.0.0`; use `127.0.0.1` to allow only the tunnel). Restart after changes: `sudo systemctl restart lasharigamer`.

---

## 📁 Project structure

```
lasharigamer/
├── install.sh            # one-click VPS installer / manager
├── server.js             # tiny static server (VPS only)
├── package.json
├── tools/
│   ├── make-vault.mjs    # encrypts the private details into index.html
│   ├── love.example.json
│   └── love.private.json # your real details (git-ignored)
└── public/               # the website (this is what Cloudflare Pages serves)
    ├── index.html        # includes the encrypted #love-vault
    ├── love.html         # private page (needs the unlock from the popup)
    ├── style.css · script.js
    ├── modal.css · lock.js        # password popup
    ├── love.css · love.js · love-fx.js
    ├── logo.webp · favicon.png
    └── _headers
```

## 💻 Run locally

```bash
git clone https://github.com/atifqmi-max/lasharigamer.git
cd lasharigamer
PORT=3000 node server.js      # open http://localhost:3000
```

## 🔗 Links

- YouTube — <https://www.youtube.com/@lasharigamerofficial>
- Instagram — <https://www.instagram.com/lasharigamerofficial/>
- Discord (community) — <https://discord.gg/XMknNeNrX3>
- Discord (hosting support) — <https://discord.gg/wf9NVXa3xF>
- GitHub — <https://github.com/atifqmi-max>

Made with ❤️ by Lashari Gamer
