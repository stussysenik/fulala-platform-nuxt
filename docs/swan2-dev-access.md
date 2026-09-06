# Swan2 Dev Access

## What

The iMin Swan2 is an Android-based POS terminal with a browser. To develop on it, the Nuxt dev server must be reachable from the Swan2's browser over the local network.

## How

### 1. Start the dev server (on your dev machine)

```bash
pnpm dev
```

The dev server listens on `0.0.0.0:3000` (configured in `nuxt.config.ts`), meaning any device on the LAN can connect.

### 2. Find your dev machine's LAN IP

```bash
ip addr show | grep 'inet ' | grep -v 127.0.0.1
```

Current IP: `192.168.68.72` (verify — this can change).

### 3. Open on the Swan2

In the Swan2 browser, navigate to:

```
http://192.168.68.72:3000
```

## Notes

- Both devices must be on the **same local network** (same WiFi/LAN).
- If the IP changes (DHCP), re-check with `ip addr show`.
- QR codes encode the **public production URL** (`fulala-platform-nuxt.vercel.app`) — that's correct for printed codes. For LAN testing, type the LAN URL manually in the Swan2 browser.
- Port 3000 may be in use (e.g., another Nuxt instance). Nuxt will auto-increment to 3001+. Check the terminal output for the actual port.
