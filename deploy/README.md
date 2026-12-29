# Deploying

A push to `main` runs `.github/workflows/deploy.yml`: it checks that the app
builds, then connects to the server with a key that can only run the installed
copy of `deploy.sh`. That script

1. builds the new version next to the live one, which keeps running,
2. if `db/*.sql` changed, backs up the database and applies the migrations,
3. switches over, restarts `sono-web` and checks that the app answers,
4. puts the previous version back if it does not. Migrations are not undone,
   so keep them additive.

Not automatic: changes to `tagger/` and `docker-compose.yml`, and to `deploy.sh`
itself (the server runs its own copy at `~/bin/deploy-soundmap`; reinstall it).

Repository secrets: `DEPLOY_SSH_KEY` (private key), `DEPLOY_TARGET` (`user@host`),
`DEPLOY_KNOWN_HOSTS` (the server's host key line). Actions logs are public.

Logs and database backups are in `~/soundmap-deploy` on the server.
