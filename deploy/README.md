# Deploying

Push to `main`. Within about two minutes the server notices, builds the new
version beside the live one, switches over and checks that the app answers.
If the build or the check fails, the previous version stays or comes back, and
that commit is not tried again until something new is pushed.

If `db/*.sql` changed, the database is backed up and the migrations are applied
first. They are not undone on failure, so keep them additive.

Not automatic: changes to `tagger/`, `docker-compose.yml` and `auto-update.sh`
itself (the server runs its own copy, `~/bin/soundmap-update`).

On the server:

- log: `~/soundmap-deploy/log`, database backups: `~/soundmap-deploy/backups`
- retry the same commit: `rm ~/soundmap-deploy/tried`
- turn it off: `crontab -e` and delete the `soundmap-update` line
