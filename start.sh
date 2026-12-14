/usr/bin/env bash
set -e
if [ ! -d node_modules ]; then
  echo "Installation des dependances..."
  npm install
fi
npm start
