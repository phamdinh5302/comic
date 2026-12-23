#!/bin/zsh
set -e
cd "$(dirname "$0")"
if [[ ! -x .venv/bin/python ]]; then
  python3 -m venv .venv
fi
if [[ ! -f .venv/installed || requirements.txt -nt .venv/installed ]]; then
  .venv/bin/python -m pip install -r requirements.txt
  touch .venv/installed
fi
exec .venv/bin/python admin.py
