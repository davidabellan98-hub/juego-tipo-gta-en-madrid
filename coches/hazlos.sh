#!/bin/bash
# Genera ../coches.json. Hace falta Python 3.13 con: pip install bpy numpy shapely
# uso: PY=/ruta/a/python ./hazlos.sh
cd "$(dirname "$0")" && PY=${PY:-python3} && export PYTHONDONTWRITEBYTECODE=1
for c in ferrari lambo; do $PY $c.py exporta 2>&1 | grep -a 'Error\|triángulos' & done; wait
{ echo '['; cat /tmp/ferrari.json; echo ','; cat /tmp/lambo.json; echo; echo ']'; } > ../coches.json && ls -la ../coches.json
