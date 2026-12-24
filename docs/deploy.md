# Publishing the app

The whole app runs on one small server with Docker Compose (`docker-compose.prod.yml`): Caddy handles HTTPS and
is the only service reachable from outside; behind it are the web app, the API and PostgreSQL. In a test with
demo data the four containers used about 170 MB of memory.

## Where to host it (#14)

Prices before taxes, gathered on 2026-12-16 from third-party pages, at about $3.505 COP per dollar.
**Confirm them on the provider's site before paying.**

| Option | Monthly | For | Against |
|---|---|---|---|
| **DigitalOcean, 1 GB** (chosen) | US$6 ≈ $21.000 | Cheapest always-on option; about 170 MB used in the test | Too small to build the images: they are built on the Mac |
| DigitalOcean, 2 GB + daily backups | US$15.60 ≈ $55.000 | More room | Costs more than this app needs |
| Render: API + web + database | US$20 ≈ $70.000 | No server to maintain | Smallest database (256 MB); needs its own setup |
| Hetzner, US region | US$21 ≈ $74.000 | Same setup | Its cheap plans are only in Europe |
| Oracle Cloud, free tier | $0 | Free | May reclaim idle servers, and this app is idle most of the day; halved its limits in 2026 |
| Old PC at the studio | Electricity, 22–43 kWh | No rent | Down when power or internet fail; theft or disk damage |

Free tiers that sleep or delete the database (Render's free Postgres expires) are not an option for real data.

## First time

1. **Domain.** Two names under the same domain, for example `app.` and `api.`: with different domains the browser
   does not send the session cookie. Point both at the server's IP. In Cloudflare leave them as **DNS only**; with
   its proxy on, there is one more hop and `TRUST_PROXY` must be 2.
2. **Server.** Ubuntu LTS, 1 GB, with Docker. SSH with a key and no password; firewall open only on 22, 80 and
   443 (443 also on UDP, for HTTP/3); automatic security updates. Add 1 GB of swap, for the moments when migrations run:
   ```bash
   fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
   echo '/swapfile none swap sw 0 0' >> /etc/fstab
   ```
3. **Settings, on the server.** Create `~/nvstudio/deploy/.env` with the contents of `deploy/.env.example`, fill it
   in and `chmod 600` it. Use new secrets, not the local ones. They stay on the server.
4. **Database first**, without the app. Copy `docker-compose.prod.yml` to `~/nvstudio/` and, on the server:
   ```bash
   cd ~/nvstudio
   alias prod='docker compose -f docker-compose.prod.yml --env-file deploy/.env'
   prod up -d --no-build --wait postgres
   ```
5. **Move the data.** Stop using the local app, so nothing is registered in the old database. On the studio's computer:
   ```bash
   docker exec lashes_postgres pg_dump -U postgres -Fc --no-owner --no-privileges lashes_studio > studio.dump
   ```
   Copy it with `scp`, restore it on the server, and delete both copies of the file when everything checks out:
   ```bash
   prod exec -T postgres pg_restore -U postgres -d lashes_studio --exit-on-error --no-owner < studio.dump
   ```
   Compare the number of bookings, clients and notes in both. Never run the seed here (it refuses to).
6. **GitHub's key**, so GitHub can load the images (see *Updates*). On the Mac, with a key made only for this:
   ```bash
   ssh-keygen -t ed25519 -N '' -C 'github send-images' -f /tmp/deploy
   echo "command=\"/root/nvstudio/deploy/receive-images.sh\",restrict $(cat /tmp/deploy.pub)" | ssh user@server 'cat >> ~/.ssh/authorized_keys'
   gh secret set DEPLOY_SSH_KEY < /tmp/deploy && rm /tmp/deploy /tmp/deploy.pub
   ssh-keygen -F <server IP> | grep -v '^#' | gh secret set DEPLOY_KNOWN_HOSTS
   gh variable set DEPLOY_HOST --body '<server IP>'
   ```
   `restrict` and `command=` mean the key can do one thing: load images. It cannot start them, open a shell or read data.
   To withdraw it, delete its line (`github send-images`) from `~/.ssh/authorized_keys`.
7. **Publish**, from the Mac: `deploy/publish.sh user@server`. Pending migrations run before the API starts.
8. **Real accounts.** Give each person their real email and a new password:
   `prod run --rm -it migrate pnpm --filter @studio/db account`
9. **Check:** `https://api.<domain>/health` says `ok`; sign in from a phone; register a test booking after 7 p. m.
   and see it on the right day; open a survey link outside the studio's Wi-Fi.
10. **Backups ([guide](backups.md)).** Point them at this database from day one. Until then they would keep copying the old local
   one without any error. The host's own backups do not replace ours: they live in the same account.
11. **Lumen.** Never open port 5432. Create `lumen_reader` with Lumen's `create_reader_role.sql` and connect
    through an SSH tunnel. Its password must be different from the local one. The database publishes no port, not even
    on the server: Lumen's tunnel (`make tunnel` in Lumen) looks up the container's address on the server and forwards
    to it, so nothing changes in `docker-compose.prod.yml`.

## Alerts

Set up in DigitalOcean on 2026-12-19, by email: **Billing › Spend alerts** (US$8 a month, at 90% and 100%; the normal cost
is US$6) and **Insights › Uptime** (`/api/health` every minute from four regions; one alert after 5 minutes down, again every
4 hours). The first uptime check is free. Pause the rule before a long maintenance.

## Updates

`publish.sh` publishes `main` as it is on GitHub. GitHub builds the images and loads them onto the server
(`.github/workflows/send-images.yml`, about 5 minutes). Then the Mac makes an encrypted backup (`docs/backups.md`) and
starts the new version; it stops if there is no backup. The Mac only downloads (the backup) and sends a few kilobytes,
so a slow upload does not matter. A short drop in the connection is retried.

`deploy/publish.sh user@server --mac` builds and sends from the Mac instead, as before (about 500 MB of upload). If Docker
cannot find `docker-credential-desktop`, add `/Applications/Docker.app/Contents/Resources/bin` to the `PATH`.

```bash
git switch main && git pull && deploy/publish.sh user@server
```

Take a backup first when the update brings migrations. To go back, check out the previous version and publish it; a
migration is not undone by this, so that case needs the backup.

## Local database password

The local database used the password `password` and was open to the Wi-Fi. `docker-compose.yml` now listens only on
this computer and takes the password from `.env`. A database that already exists keeps its old password until:

1. `cp .env.example .env` and set `POSTGRES_PASSWORD` (`openssl rand -hex 24`).
2. `docker exec -it lashes_postgres psql -U postgres -c '\password postgres'`, and type the same value.
3. Update `DATABASE_URL` in `apps/api/.env`.
4. `docker compose up -d`. The data stays in its volume. Lumen is not affected: it has its own user.

## Sources for the prices

[DigitalOcean](https://infratally.com/articles/digitalocean-droplet-pricing-guide-2026/) ·
[Render](https://temps.sh/blog/render-pricing-2026) ·
[Hetzner](https://www.bitdoze.com/hetzner-cloud-cost-optimized-plans/) ·
[Oracle](https://www.infoq.com/news/2026/07/oracle-cloud-free-tier-limits/) ·
[Exchange rate](https://www.colombia.com/actualidad/economia/precio-del-dolar-hoy-en-colombia-miercoles-16-de-diciembre-de-2026-616898)
