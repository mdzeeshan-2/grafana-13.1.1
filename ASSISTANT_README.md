# Grafana 13.1.1 + Dify Assistants — Build & Run Guide (RHEL / Linux)

This is Grafana OSS **v13.1.1** with **two AI assistants** added to the top bar.

| Assistant | Icon | Folder | How it talks to Dify |
| --- | --- | --- | --- |
| **Proxy (API)** | Message bubble | `public/app/features/assistant-dify-proxy/` | Grafana → local Node proxy → Dify REST API. Custom chat UI + voice/mic. |
| **Iframe** | Sparkle | `public/app/features/assistant-dify-iframe/` | Embeds Dify's own chat page directly in an `<iframe>`. |

Only one assistant panel is open at a time — opening one closes the other.

---

## 1. Prerequisites (RHEL / Rocky / Alma / CentOS Stream)

| Tool | Version | Needed for |
| --- | --- | --- |
| Go | 1.26.5+ | Building the Grafana backend binary |
| Node.js | 22+ | Building the frontend |
| Yarn | 4.x (via Corepack) | Frontend package manager |
| git, gcc, make | any recent | Build tooling |

```bash
# Base build tools
sudo dnf groupinstall -y "Development Tools"
sudo dnf install -y git wget tar gcc make

# --- Go 1.26.5 ---
wget https://go.dev/dl/go1.26.5.linux-amd64.tar.gz
sudo rm -rf /usr/local/go
sudo tar -C /usr/local -xzf go1.26.5.linux-amd64.tar.gz
echo 'export PATH=$PATH:/usr/local/go/bin' | sudo tee /etc/profile.d/go.sh
source /etc/profile.d/go.sh
go version    # expect go1.26.5

# --- Node.js 22 ---
curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
sudo dnf install -y nodejs
node --version    # expect v22.x or newer

# --- Yarn 4 (via Corepack, bundled with Node) ---
sudo corepack enable
corepack prepare yarn@4.11.0 --activate
yarn --version    # expect 4.11.0
```

---

## 2. Get the code

```bash
git clone https://github.com/mdzeeshan-2/grafana-13.1.1.git
cd grafana-13.1.1
```

---

## 3. Configure the Dify credentials

The two assistants are configured **in two different places**.

### 3a. Proxy assistant → `.dify.env` (API key)

`.dify.env` is **gitignored** — you must create it on each machine:

```bash
cp .dify.env.example .dify.env
vi .dify.env
```

Set:

```ini
DIFY_API_KEY=app-xxxxxxxxxxxxxxxxxxxxxxxx
DIFY_API_BASE=https://api.dify.ai/v1
DIFY_PROXY_PORT=3456
```

Get the API key from your Dify app: **Dify → your app → API Access**.

### 3b. Iframe assistant → `difyEmbedConfig.ts` (embed URL)

Edit this one file:

```
public/app/features/assistant-dify-iframe/difyEmbedConfig.ts
```

```typescript
export const DIFY_EMBED_URL = 'https://udify.app/chat/YOUR-TOKEN-HERE';
```

Get the URL from your Dify app: **Dify → your app → Publish → Embed Into Site**.

> The embed URL is compiled into the JS bundle, so **you must rebuild the frontend** after changing it (Step 4).

---

## 4. Build

```bash
# Frontend (produces public/build/)
yarn install --immutable
yarn build

# Backend (produces bin/grafana)
make build-backend
```

`yarn build` takes several minutes and needs ~4 GB RAM. If the build gets OOM-killed on a small VM:

```bash
NODE_OPTIONS="--max-old-space-size=8192" yarn build
```

---

## 5. Run

You need **two processes**: Grafana itself, and the Dify proxy (only for the proxy assistant).

### 5a. Grafana

```bash
./bin/grafana server \
  --homepath="$(pwd)" \
  --config="$(pwd)/conf/defaults.ini"
```

Grafana serves on **http://localhost:3000** — default login `admin` / `admin`.

### 5b. Dify proxy (required for the message-icon assistant)

In a second terminal:

```bash
node scripts/assistant-dify-proxy.mjs
```

It listens on **http://localhost:3456**. Verify:

```bash
curl http://localhost:3456/health
# {"ok":true,"apiBase":"https://api.dify.ai/v1","hasApiKey":true,...}
```

> If `hasApiKey` is `false`, your `.dify.env` isn't being read — check the file exists in the repo root and `DIFY_API_KEY` is set.

The **iframe assistant needs no proxy** — it works with Grafana alone.

---

## 6. Run as systemd services (production)

### `/etc/systemd/system/grafana-assistant.service`

```ini
[Unit]
Description=Grafana 13.1.1 with Dify Assistants
After=network.target

[Service]
Type=simple
User=grafana
WorkingDirectory=/opt/grafana-13.1.1
ExecStart=/opt/grafana-13.1.1/bin/grafana server \
  --homepath=/opt/grafana-13.1.1 \
  --config=/opt/grafana-13.1.1/conf/defaults.ini
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

### `/etc/systemd/system/dify-proxy.service`

```ini
[Unit]
Description=Dify API proxy for Grafana Assistant
After=network.target

[Service]
Type=simple
User=grafana
WorkingDirectory=/opt/grafana-13.1.1
ExecStart=/usr/bin/node /opt/grafana-13.1.1/scripts/assistant-dify-proxy.mjs
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable both:

```bash
sudo chown -R grafana:grafana /opt/grafana-13.1.1
sudo systemctl daemon-reload
sudo systemctl enable --now grafana-assistant dify-proxy
sudo systemctl status grafana-assistant dify-proxy
```

### Firewall

```bash
sudo firewall-cmd --permanent --add-port=3000/tcp
sudo firewall-cmd --reload
```

Keep port **3456 internal** — do not expose the proxy publicly, it holds your Dify API key.

### SELinux

If SELinux blocks the binary:

```bash
sudo semanage fcontext -a -t bin_t "/opt/grafana-13.1.1/bin/grafana"
sudo restorecon -v /opt/grafana-13.1.1/bin/grafana
```

---

## 7. Verify it works

1. Open `http://<server>:3000` and log in.
2. Hard refresh (`Ctrl+Shift+R`).
3. Top-right toolbar shows **two new icons**:
   - **Message bubble** → proxy assistant (chat + mic), badge reads **Dify API**
   - **Sparkle** → iframe assistant, badge reads **Iframe**
4. Click each; both panels should open on the right.

---

## 8. Important note about `localhost:3456`

The proxy assistant's frontend calls `http://localhost:3456`. That address is resolved by the **user's browser**, not the server.

- Works when the browser runs on the **same machine** as the proxy.
- For **remote users**, change `PROXY_BASE` in
  `public/app/features/assistant-dify-proxy/difyClient.ts` to a reachable URL
  (e.g. `https://grafana.company.com/dify-proxy`), put the proxy behind your
  reverse proxy (nginx), then rebuild with `yarn build`.

Example nginx snippet:

```nginx
location /dify-proxy/ {
    proxy_pass http://127.0.0.1:3456/;
    proxy_set_header Host $host;
}
```

The **iframe assistant has no such limitation** — it works for all users out of the box.

---

## 9. Troubleshooting

| Symptom | Cause / Fix |
| --- | --- |
| "Grafana has failed to load its application files" | Stale bundle hashes. Re-run `yarn build`, restart Grafana, hard refresh. |
| Assistant icons missing | Frontend wasn't rebuilt. Run `yarn build` and restart. |
| Proxy assistant says it can't reach Dify | Proxy not running, or `DIFY_API_KEY` missing. Check `curl localhost:3456/health`. |
| Iframe panel blank | Wrong/expired `DIFY_EMBED_URL`, or the Dify app isn't published. |
| Mic button does nothing | Browser mic permission denied, or page not served over HTTPS (browsers restrict mic on plain HTTP for non-localhost). |
| `yarn build` killed | Out of memory. Use `NODE_OPTIONS="--max-old-space-size=8192"`. |

---

## 10. Files changed vs stock Grafana 13.1.1

**New folders/files**

```
public/app/features/assistant-dify-proxy/     (7 files — proxy assistant)
public/app/features/assistant-dify-iframe/    (6 files — iframe assistant)
scripts/assistant-dify-proxy.mjs              (Node proxy server)
.dify.env.example                             (credential template)
ASSISTANT_README.md                           (this file)
```

**Modified core files**

```
public/app/AppWrapper.tsx                                    — adds both context providers
public/app/core/components/AppChrome/AppChrome.tsx           — renders both sidebar panels
public/app/core/components/AppChrome/TopBar/SingleTopBar.tsx — adds both toolbar buttons
packages/grafana-data/src/types/icon.ts                      — registers microphone icons
.gitignore                                                   — ignores .dify.env
```

No Go/backend source was modified — the Grafana binary is stock 13.1.1.
