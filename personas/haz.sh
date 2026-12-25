#!/bin/bash
# haz.sh CARPETA_ASSETS RUTA_meshoptimizer/index.js : regenera ../gente.json
cd "$(dirname "$0")"; export TMPSAL=${TMPSAL:-$(mktemp -d)} OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
python3 -I crea.py "$1" && node simplifica.mjs "$TMPSAL/gente_crudo.json" ../gente.json "$2"
