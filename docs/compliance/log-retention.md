# Log retention

Legal basis: CERT-In Directions 2022 (keep ICT logs 180 days, in India), DPDP Rules 2025 r.8(3) (keep traffic and processing logs at least 1 year), IT Rules 2021 r.3(1)(h).

| What | Where | Keep | Status |
|---|---|---|---|
| nginx access/error logs | VPS `/var/log/nginx` | 1 year | ❗ set logrotate to `rotate 365` daily (default is 14) |
| App logs (Next.js, realtime) | `journalctl` / pm2 logs on VPS | 1 year | ❗ set `SystemMaxUse` / pm2-logrotate `retain 365` |
| Sign-in and consent records | `consent_logs` table | life of account + 1 year (consent: 7 years) | ✅ in DB |
| Removed content and banned accounts | `moderation_records` table | 180 days (`retainUntil`) | ✅ written by admin actions; ❗ add a monthly job that deletes rows past `retainUntil` |
| Account deletions | `account_deletion_logs`, `retained_financial_records` | 8 years (tax) | ✅ |
| Database backups | `/etc/cron.d/xivago-db-backup` | 30 days | ❗ confirm the script deletes backups older than 30 days |

All logs must stay on servers in India and use the server clock synced to NTP (`timedatectl` should show `System clock synchronized: yes`).
