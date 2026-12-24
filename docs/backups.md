# Backups (#36)

A daily encrypted copy of the published app's database goes to iCloud Drive, in `NV Studio - copias cifradas`: the newest 30 in
`diarias/` and 12 in `mensuales/`. Older ones are deleted on their own. Each is under 200 KB.

`launchd` runs `scripts/backup/backup.sh` every hour on the studio's Mac, and it does nothing once today's copy
exists. It reads the server over SSH with `~/.ssh/nvstudio`, whose passphrase is in the Mac keychain. A new copy must contain bookings and be readable before it is stored, so a failure never replaces a good one.
A Mac notification appears when a copy fails, or after two days without one.

## Keys

Copies are encrypted with an `age` public key. The secret key is only in Steven's password manager: **without it no copy can
be opened**, and it must never be stored on this Mac, next to the copies, or in a chat.

## Install

Needs `age` 1.3 or later (`brew install age`). Run it again after changing the script:

```bash
scripts/backup/install.sh path/to/public-key.txt user@server
```

Without a server it copies the database on this Mac.

Log: `~/Library/Application Support/nvstudio-backup/backup.log`. To stop it:
`launchctl bootout gui/$(id -u)/com.nvstudio.backup` and delete its file in `~/Library/LaunchAgents`.

## Restore

Save the secret key in a temporary file, `key.txt`, and delete it when finished. First into a scratch database:

```bash
docker exec lashes_postgres createdb -U postgres restore_test
age -d -i key.txt studio-YYYY-MM-DD.dump.age |
  docker exec -i lashes_postgres pg_restore -U postgres -d restore_test --exit-on-error --no-owner
docker exec lashes_postgres psql -U postgres -d restore_test -c 'select count(*) from bookings'
docker exec lashes_postgres dropdb -U postgres restore_test
```

Compare bookings, clients and notes with the live database. Do this every quarter. To recover for real, restore into a
new database and switch to it only after checking it.
