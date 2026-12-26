#!/bin/bash
# Runs as root via the timer. Only the unprivileged builder runs project code.
set -euo pipefail
cd /opt/teachback
exec 9>/run/teachback-deploy.lock
flock -n 9 || exit 0
repo=https://github.com/MannyMX/TeachBack.git
revision=$(git ls-remote --exit-code "$repo" refs/heads/main | cut -f1)
[[ $revision =~ ^[0-9a-f]{40}$ ]]
previous=$(readlink current || true)
[[ $previous != "releases/$revision" ]] || exit 0
target="releases/$revision"
if [[ ! -d $target ]]; then
    # Keep the virtual environment at its original absolute path.
    build=$(mktemp -d /opt/teachback/build.XXXXXXXX)
    chown tbbuild:tbbuild "$build"
    runuser -u tbbuild -- git clone --depth 1 --single-branch --branch main "$repo" "$build/src"
    [[ $(runuser -u tbbuild -- git -C "$build/src" rev-parse HEAD) == "$revision" ]]
    runuser -u tbbuild -- python3 -m venv "$build/venv"
    runuser -u tbbuild -- "$build/venv/bin/python" -m pip install --disable-pip-version-check -r "$build/src/requirements.txt"
    (
      cd "$build/src"
      runuser -u tbbuild -- "$build/venv/bin/python" -m unittest -q
      runuser -u tbbuild -- "$build/venv/bin/python" -m gunicorn --check-config hosted:application
    )
    chmod 755 "$build"
    ln -s "$build" "$target"
fi
activate() {
    ln -sfn "$1" .next
    mv -Tf .next current
    systemctl restart teachback.service
}
if activate "$target" && curl --fail --silent --retry 6 --retry-delay 2 --retry-connrefused \
       --max-time 4 http://127.0.0.1:10000/healthz | grep -q '"ok": true'; then
    echo "Live revision $revision"
else
    echo 'Health check failed' >&2
    if [[ -n $previous ]]; then activate "$previous"; fi
    exit 1
fi
