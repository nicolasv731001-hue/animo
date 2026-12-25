#!/bin/sh
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Installe Node.js depuis https://nodejs.org"; read x; exit 1; }
(sleep 1; open http://localhost:3000) &
node server.js
