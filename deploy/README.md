# CEiVoice on the Dell

Runs the whole app in Docker and publishes it at `https://ceivoice.tail325320.ts.net` with Tailscale Funnel. MongoDB stays on Atlas, because related tickets need Atlas Vector Search.

## Setup (once)

1. **Tailscale.** In the [admin console](https://login.tailscale.com/admin/acls/file), add these inside the existing `tagOwners` and `nodeAttrs` sections:

   ```jsonc
   "tagOwners": { "tag:web": ["autogroup:admin"] },
   "nodeAttrs": [ { "target": ["tag:web"], "attr": ["funnel"] } ],
   ```

   Then create an [auth key](https://login.tailscale.com/admin/settings/keys): Reusable on, Ephemeral off, tag `tag:web`. Save it on the Dell without leaving it in the shell history:

   ```bash
   read -rs KEY && (umask 077; printf '%s' "$KEY" > ~/sites/.ts-authkey); unset KEY
   ```

2. **Secrets.** Copy the working `backend/.env` from the MacBook to `backend/.env` here. It is gitignored. `deploy/up.sh` takes the Google client ID for the frontend from it.

3. **Google sign-in.** In [Google Cloud credentials](https://console.cloud.google.com/apis/credentials), open the OAuth client and add `https://ceivoice.tail325320.ts.net` to **Authorized JavaScript origins**.

## Run

```bash
deploy/up.sh speed   # only the AI: how fast is it on this machine?
deploy/up.sh         # start or update everything
```

`speed` ends with timings. A visitor waits a little longer than `total duration` after pressing Submit, because the app's real prompt is longer.

If it is too slow, use the smaller model. It is quicker, but its drafts are worse:

```bash
OLLAMA_MODEL=llama3.2:1b deploy/up.sh
```

## Good to know

- Logs: `docker compose -f deploy/compose.yaml logs -f backend`
- Stop: `docker compose -f deploy/compose.yaml down` (models and the Tailscale login are kept)
- The site uses whichever database `MONGO_URI` names, so tickets made on the public site land there.
- Requests are limited to 2 a minute per visitor and 10 a minute in total, because each one runs the AI and sends an email.
