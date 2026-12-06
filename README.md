# Lashari Gamer

Portfolio website for **Lashari Gamer** — Minecraft Hosting, VPS Hosting and Web Development from Pakistan.
It includes a dark, animated gaming-style landing page and a hidden **"My Love"** page protected by a password.

- 🎮 Animated portfolio: hero terminal, services, social "server list"
- ❤️ "My Love" button → password popup → private page → **3 confirmations** → animated reveal
- 🔒 The private details are only sent by the server after the password **and** all 3 confirmations
- ⚡ Zero dependencies — just Node.js
- 🌐 Runs on a port you choose, ready for a Cloudflare Tunnel (or any reverse proxy)

---

## ⚡ One-click install

Connect to your VPS over SSH and run **one command**:

```bash
sudo bash <(curl -fsSL https://raw.githubusercontent.com/atifqmi-max/lasharigamer/main/install.sh)
```

> Logged in as `root`? You can drop `sudo`.

The installer will ask you one question:

```
Which port should the website run on? (your tunnel will connect to it)
Port [3000]:
```

Type the port you want (for example `3000` or `8080`) and press **Enter**. That's it.

### What the installer does

1. Installs `git` and `curl` (if missing)
2. Installs **Node.js 20** (if Node 18+ is not already installed)
3. Downloads this project to `/opt/lasharigamer`
4. Asks which **port** to use and checks that the port is free
5. Creates a `systemd` service so the site **starts on boot** and restarts if it crashes
6. Verifies the website is answering, then prints your links

Supported systems: Ubuntu, Debian, CentOS, AlmaLinux, Rocky Linux (any VPS with `systemd`).

### Non-interactive install

Skip the question by passing the port yourself:

```bash
LG_PORT=3000 sudo -E bash <(curl -fsSL https://raw.githubusercontent.com/atifqmi-max/lasharigamer/main/install.sh)
```

---

## 🌐 Connect your domain with a tunnel

The site listens on the port you picked, so a tunnel can point straight at it.

**Cloudflare Tunnel (dashboard):**

1. Go to **Zero Trust → Networks → Tunnels** and open (or create) your tunnel
2. Add a **Public Hostname**
3. Set your domain / subdomain
4. Service type **HTTP**, URL `localhost:YOUR_PORT` (for example `localhost:3000`)
5. Save — your domain now serves the website over HTTPS

**Quick test without a domain:**

```bash
cloudflared tunnel --url http://localhost:3000
```

> Want the site reachable **only** through the tunnel? Open `/opt/lasharigamer/.env`, add `HOST=127.0.0.1`, then run `sudo systemctl restart lasharigamer`.

---

## 🛠 Manage the website

After installing, a `lasharigamer` command is available:

| Command | What it does |
| --- | --- |
| `sudo lasharigamer update` | Download the latest version and restart |
| `sudo lasharigamer install` | Run the installer again (use it to **change the port**) |
| `sudo lasharigamer status` | Show the service status |
| `sudo journalctl -u lasharigamer -f` | Watch live logs |
| `sudo lasharigamer uninstall` | Remove the site, the service and all files |

---

## ⚙️ Configuration

Settings live in `/opt/lasharigamer/.env` (created by the installer). Restart after any change:

```bash
sudo systemctl restart lasharigamer
```

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Port the website listens on |
| `HOST` | `0.0.0.0` | Interface to bind. Use `127.0.0.1` to allow only the tunnel |
| `LOVE_PASSWORD` | _set in code_ | Password for the private page — override it here |

The text shown on the private page is stored in `data/love.json`.

---

## 🔐 How the private page is protected

- The page itself (`views/love.html`) and the details (`data/love.json`) are **not** public files — the server only releases them after a valid session.
- Wrong passwords are limited to **5 attempts per 10 minutes** per visitor.
- Sessions use a random, `HttpOnly` cookie and expire after 30 minutes or when the visitor leaves the page.
- The 3 confirmations are counted on the server, so the details cannot be fetched by skipping the steps.

> ⚠️ If this repository is **public**, anyone can read the code and `data/love.json` on GitHub. Change `LOVE_PASSWORD` in `.env` on your server, and keep truly private details out of public repositories.

---

## 📁 Project structure

```
lasharigamer/
├── install.sh          # one-click installer / manager
├── server.js           # web server + private API (no dependencies)
├── package.json
├── .env.example
├── data/
│   └── love.json       # private details (served only after the 3 confirmations)
├── views/
│   └── love.html       # private page (served only after the password)
└── public/             # public website files
    ├── index.html
    ├── style.css
    ├── script.js
    ├── modal.css
    ├── lock.js         # password popup
    ├── love.css
    ├── love.js         # reveal flow
    ├── love-fx.js      # floating / bursting hearts
    ├── logo.webp
    └── favicon.png
```

## 💻 Run locally (optional)

```bash
git clone https://github.com/atifqmi-max/lasharigamer.git
cd lasharigamer
PORT=3000 node server.js
```

Open <http://localhost:3000>.

---

## 🔗 Links

- YouTube — <https://www.youtube.com/@lasharigamerofficial>
- Instagram — <https://www.instagram.com/lasharigamerofficial/>
- Discord (community) — <https://discord.gg/XMknNeNrX3>
- Discord (hosting support) — <https://discord.gg/wf9NVXa3xF>
- GitHub — <https://github.com/atifqmi-max>

Made with ❤️ by Lashari Gamer
