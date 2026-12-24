#!/usr/bin/env bash
# The only thing GitHub's deploy key may do on the server (forced in ~/.ssh/authorized_keys): load the images it sends.
# Starting them, the backup and everything else stay with deploy/publish.sh, run from the Mac.
set -euo pipefail
gunzip | docker load
