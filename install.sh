#!/usr/bin/env bash
# =============================================================================
#  Lashari Gamer — one-click installer
#
#  Install :  sudo bash <(curl -fsSL https://raw.githubusercontent.com/atifqmi-max/lasharigamer/main/install.sh)
#  Update  :  sudo lasharigamer update
#  Remove  :  sudo lasharigamer uninstall
# =============================================================================
set -Eeuo pipefail

REPO_URL="https://github.com/atifqmi-max/lasharigamer.git"
BRANCH="main"
APP_NAME="lasharigamer"
APP_DIR="/opt/${APP_NAME}"
APP_USER="${APP_NAME}"
SERVICE_FILE="/etc/systemd/system/${APP_NAME}.service"
CLI_LINK="/usr/local/bin/${APP_NAME}"
DEFAULT_PORT=3000
NODE_MAJOR=20

# ---------- pretty output ----------
if [[ -t 1 ]]; then
  R=$'\033[0m'; B=$'\033[1m'; D=$'\033[2m'; G=$'\033[38;5;118m'; Y=$'\033[33m'; E=$'\033[31m'; P=$'\033[38;5;205m'
else
  R=""; B=""; D=""; G=""; Y=""; E=""; P=""
fi
step() { printf '%s==>%s %s%s%s\n' "$G" "$R" "$B" "$*" "$R"; }
info() { printf '    %s%s%s\n' "$D" "$*" "$R"; }
ok()   { printf '    %s✔%s %s\n' "$G" "$R" "$*"; }
warn() { printf '    %s!%s %s\n' "$Y" "$R" "$*"; }
die()  { printf '\n%s✘ %s%s\n\n' "$E" "$*" "$R" >&2; exit 1; }

trap 'die "Something went wrong on line $LINENO. Fix the error above and run the installer again."' ERR

banner() {
  printf '\n  %s%sLASHARI GAMER%s  %s—  one-click installer%s\n' "$G" "$B" "$R" "$D" "$R"
  printf '  %sMinecraft Hosting · VPS Hosting · Web Development%s\n\n' "$D" "$R"
}

# ---------- checks ----------
need_root() {
  [[ ${EUID:-$(id -u)} -eq 0 ]] || die "Please run as root:  sudo bash <(curl -fsSL https://raw.githubusercontent.com/atifqmi-max/${APP_NAME}/${BRANCH}/install.sh)"
}

need_systemd() {
  command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]] \
    || die "systemd was not found on this server. Install on a normal VPS (Ubuntu / Debian / CentOS / AlmaLinux / Rocky)."
}

pkg_manager() {
  if command -v apt-get >/dev/null 2>&1; then echo apt
  elif command -v dnf >/dev/null 2>&1; then echo dnf
  elif command -v yum >/dev/null 2>&1; then echo yum
  else echo none; fi
}

# ---------- port helpers ----------
port_in_use() {
  local p="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -ltnH 2>/dev/null | awk '{print $4}' | grep -E "[:.]${p}\$" >/dev/null
  elif command -v netstat >/dev/null 2>&1; then
    netstat -ltn 2>/dev/null | awk '{print $4}' | grep -E "[:.]${p}\$" >/dev/null
  else
    (exec 3<>"/dev/tcp/127.0.0.1/${p}") 2>/dev/null
  fi
}

current_port() {
  [[ -f "${APP_DIR}/.env" ]] && grep -E '^PORT=' "${APP_DIR}/.env" | tail -n1 | cut -d= -f2 | tr -d '[:space:]' || true
}

valid_port() { [[ "$1" =~ ^[0-9]+$ ]] && (( $1 >= 1 && $1 <= 65535 )); }

ask_port() {
  local old input default
  old="$(current_port)"
  default="${old:-$DEFAULT_PORT}"

  # non-interactive use:  LG_PORT=8080 sudo -E bash install.sh
  if [[ -n "${LG_PORT:-}" ]]; then
    valid_port "$LG_PORT" || die "LG_PORT must be a number between 1 and 65535."
    PORT="$LG_PORT"; return
  fi

  [[ -r /dev/tty ]] || die "No terminal found. Run again with a port, e.g.  LG_PORT=3000 sudo -E bash install.sh"

  while true; do
    printf '\n  %sWhich port should the website run on?%s %s(your tunnel will connect to it)%s\n' "$B" "$R" "$D" "$R" > /dev/tty
    printf '  Port [%s]: ' "$default" > /dev/tty
    IFS= read -r input < /dev/tty || input=""
    input="${input:-$default}"

    if ! valid_port "$input"; then warn "Invalid port. Enter a number between 1 and 65535." > /dev/tty; continue; fi

    # busy? (ignore it if it is our own running site on the same port)
    if port_in_use "$input" && ! { [[ "$input" == "$old" ]] && systemctl is-active --quiet "$APP_NAME" 2>/dev/null; }; then
      warn "Port ${input} is already used by another program. Pick a different port." > /dev/tty
      continue
    fi
    PORT="$input"; break
  done
}

# ---------- install steps ----------
install_packages() {
  step "Installing required packages (git, curl)"
  case "$(pkg_manager)" in
    apt) export DEBIAN_FRONTEND=noninteractive
         apt-get update -y -qq
         apt-get install -y -qq git curl ca-certificates gnupg >/dev/null ;;
    dnf) dnf install -y -q git curl ca-certificates >/dev/null ;;
    yum) yum install -y -q git curl ca-certificates >/dev/null ;;
    *)   die "Unsupported system: no apt, dnf or yum found." ;;
  esac
  ok "Packages ready"
}

node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  local major; major="$(node -v | sed 's/^v//; s/\..*//')"
  [[ "$major" =~ ^[0-9]+$ ]] && (( major >= 18 ))
}

install_node() {
  step "Checking Node.js"
  if node_ok; then ok "Node.js $(node -v) already installed"; return; fi
  info "Installing Node.js ${NODE_MAJOR}.x (this takes a minute)…"
  case "$(pkg_manager)" in
    apt) curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash - >/dev/null 2>&1
         apt-get install -y -qq nodejs >/dev/null ;;
    dnf) curl -fsSL "https://rpm.nodesource.com/setup_${NODE_MAJOR}.x" | bash - >/dev/null 2>&1
         dnf install -y -q nodejs >/dev/null ;;
    yum) curl -fsSL "https://rpm.nodesource.com/setup_${NODE_MAJOR}.x" | bash - >/dev/null 2>&1
         yum install -y -q nodejs >/dev/null ;;
  esac
  node_ok || die "Node.js installation failed."
  ok "Node.js $(node -v) installed"
}

fetch_code() {
  step "Downloading the website"
  if [[ -d "${APP_DIR}/.git" ]]; then
    git -C "$APP_DIR" fetch --depth 1 origin HEAD -q
    git -C "$APP_DIR" reset --hard FETCH_HEAD -q
    ok "Updated to the latest version"
  else
    if [[ -e "$APP_DIR" ]]; then
      local backup
      backup="${APP_DIR}.backup.$(date +%s)"
      mv "$APP_DIR" "$backup"; warn "Existing ${APP_DIR} moved to ${backup}"
    fi
    git clone --depth 1 -q "$REPO_URL" "$APP_DIR"
    ok "Downloaded to ${APP_DIR}"
  fi
}

create_user() {
  if ! id -u "$APP_USER" >/dev/null 2>&1; then
    useradd --system --no-create-home --home-dir "$APP_DIR" \
      --shell "$(command -v nologin || echo /usr/sbin/nologin)" "$APP_USER"
    ok "Created service user '${APP_USER}'"
  fi
}

write_env() {
  local envfile="${APP_DIR}/.env"
  touch "$envfile"
  if grep -q '^PORT=' "$envfile"; then sed -i "s/^PORT=.*/PORT=${PORT}/" "$envfile"; else echo "PORT=${PORT}" >> "$envfile"; fi
  chown "root:${APP_USER}" "$envfile"; chmod 640 "$envfile"
  ok "Port saved: ${PORT}"
}

write_service() {
  step "Creating the system service"
  cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=Lashari Gamer website
After=network.target

[Service]
Type=simple
User=${APP_USER}
Group=${APP_USER}
WorkingDirectory=${APP_DIR}
ExecStart=$(command -v node) ${APP_DIR}/server.js
Restart=always
RestartSec=3
Environment=NODE_ENV=production
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=full
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable "$APP_NAME" >/dev/null 2>&1
  systemctl restart "$APP_NAME"
  ok "Service '${APP_NAME}' enabled (starts automatically on reboot)"
}

install_cli() {
  chmod +x "${APP_DIR}/install.sh"
  ln -sf "${APP_DIR}/install.sh" "$CLI_LINK"
}

health_check() {
  step "Checking that the website is online"
  for _ in $(seq 1 25); do
    if curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1; then ok "Website is responding on port ${PORT}"; return 0; fi
    sleep 0.5
  done
  journalctl -u "$APP_NAME" -n 25 --no-pager 2>/dev/null || true
  die "The website did not start. See the log above."
}

public_ip() {
  curl -4 -fsS --max-time 4 https://api.ipify.org 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}' || echo "YOUR_SERVER_IP"
}

summary() {
  local ip; ip="$(public_ip)"
  printf '\n%s  ✔ Installation complete!%s\n\n' "$G$B" "$R"
  printf '  %sWebsite (on this server)%s  http://127.0.0.1:%s\n' "$B" "$R" "$PORT"
  printf '  %sWebsite (direct, test)%s    http://%s:%s\n\n' "$B" "$R" "$ip" "$PORT"
  printf '  %sConnect your domain with a tunnel%s\n' "$P$B" "$R"
  printf '    Point your tunnel / public hostname to:  %shttp://localhost:%s%s\n\n' "$B" "$PORT" "$R"
  printf '  %sUseful commands%s\n' "$B" "$R"
  printf '    sudo lasharigamer update       %s# get the latest version%s\n' "$D" "$R"
  printf '    sudo lasharigamer install      %s# run again to change the port%s\n' "$D" "$R"
  printf '    sudo lasharigamer status       %s# service status%s\n' "$D" "$R"
  printf '    sudo journalctl -u %s -f   %s# live logs%s\n' "$APP_NAME" "$D" "$R"
  printf '    sudo lasharigamer uninstall    %s# remove everything%s\n\n' "$D" "$R"
}

# ---------- commands ----------
cmd_install() {
  banner; need_root; need_systemd
  install_packages
  install_node
  fetch_code
  create_user
  step "Port setup"
  ask_port
  write_env
  write_service
  install_cli
  health_check
  summary
}

cmd_update() {
  need_root; need_systemd
  [[ -d "${APP_DIR}/.git" ]] || die "Not installed yet. Run the install command first."
  PORT="$(current_port)"; PORT="${PORT:-$DEFAULT_PORT}"
  fetch_code
  systemctl restart "$APP_NAME"
  health_check
  ok "Update finished"
}

cmd_status() { systemctl status "$APP_NAME" --no-pager || true; }

cmd_uninstall() {
  need_root; need_systemd
  printf '%sThis will remove the website, its service and its files. Continue? [y/N]: %s' "$Y" "$R" > /dev/tty
  local ans=""; IFS= read -r ans < /dev/tty || true
  [[ "$ans" =~ ^[Yy]$ ]] || { echo "Cancelled."; exit 0; }
  systemctl disable --now "$APP_NAME" >/dev/null 2>&1 || true
  rm -f "$SERVICE_FILE" "$CLI_LINK"
  systemctl daemon-reload
  rm -rf "$APP_DIR"
  id -u "$APP_USER" >/dev/null 2>&1 && userdel "$APP_USER" || true
  ok "Lashari Gamer has been removed."
}

case "${1:-install}" in
  install)   cmd_install ;;
  update)    cmd_update ;;
  status)    cmd_status ;;
  uninstall) cmd_uninstall ;;
  *) echo "Usage: sudo lasharigamer [install|update|status|uninstall]"; exit 1 ;;
esac; exit $?
