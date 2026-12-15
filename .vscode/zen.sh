#!/usr/bin/env bash

set -e

cd "$(dirname "${BASH_SOURCE[0]}")/.."

echo "========================================"
echo " BIOQUANTI ANYWHERE - DEPLOY ZEN v1.0"
echo "========================================"

export NVM_DIR="$HOME/.nvm"
source "$NVM_DIR/nvm.sh"
nvm use 24

if [ ! -s "_site/index.html" ]; then
    echo "ERRO: Site nao encontrado."
    exit 1
fi

echo ""
echo "Estacao: $(hostname)"
echo "Arquitetura: $(uname -m)"
echo "Volume: $(du -sh _site | cut -f1)"
echo "Arquivos: $(find _site -type f | wc -l)"
echo ""

netlify status

echo ""
echo "Confirme a sincronizacao do Dropbox"
echo "e a renderizacao pelo Quarto."
echo ""

read -r -p "Iniciar deploy experimental? [s/N] " resposta

case "$resposta" in
    s|S)
        netlify deploy \
            --site 2e2ebf71-15ca-4360-8e78-fd4c4442e95c \
            --dir=_site \
            --no-build \
            --message "Deploy Zen - $(hostname) - $(date '+%Y-%m-%d %H:%M')"
        ;;
    *)
        echo "Deploy cancelado."
        exit 0
        ;;
esac

echo "========================================"
echo " DEPLOY ZEN CONCLUIDO"
echo "========================================"
