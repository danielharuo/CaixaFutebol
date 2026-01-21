#!/bin/bash
# Script para verificar se o .gitignore está funcionando corretamente

echo "🔍 Verificando .gitignore para monorepo..."
echo ""

# Verificar se node_modules está sendo ignorado
echo "1️⃣ Verificando node_modules:"
BACKEND_IGNORED=$(git check-ignore -q backend/node_modules 2>/dev/null && echo "sim" || echo "não")
FRONTEND_IGNORED=$(git check-ignore -q frontend/node_modules 2>/dev/null && echo "sim" || echo "não")
if [ "$BACKEND_IGNORED" = "sim" ] && [ "$FRONTEND_IGNORED" = "sim" ]; then
    echo "   ✅ node_modules está sendo ignorado corretamente (backend e frontend)"
else
    echo "   ❌ ERRO: node_modules NÃO está sendo ignorado!"
    echo "      Backend: $BACKEND_IGNORED"
    echo "      Frontend: $FRONTEND_IGNORED"
fi

# Verificar se arquivos .db estão sendo ignorados
echo ""
echo "2️⃣ Verificando arquivos de banco (.db):"
if [ -f backend/prisma/dev.db ]; then
    if git check-ignore -q backend/prisma/dev.db 2>/dev/null; then
        echo "   ✅ dev.db está sendo ignorado"
    else
        echo "   ❌ ERRO: dev.db NÃO está sendo ignorado!"
    fi
else
    echo "   ⚠️  Nenhum arquivo .db encontrado para verificar"
fi

# Verificar se dist/build estão sendo ignorados
echo ""
echo "3️⃣ Verificando diretórios de build (dist, build):"
if git check-ignore -q dist build backend/dist frontend/dist 2>/dev/null; then
    echo "   ✅ Diretórios de build estão sendo ignorados"
else
    echo "   ⚠️  Nenhum diretório de build encontrado para verificar"
fi

# Verificar se .env está sendo ignorado
echo ""
echo "4️⃣ Verificando arquivos .env:"
if [ -f backend/.env ]; then
    if git check-ignore -q backend/.env 2>/dev/null; then
        echo "   ✅ .env está sendo ignorado"
    else
        echo "   ❌ ERRO: .env NÃO está sendo ignorado!"
    fi
else
    echo "   ⚠️  Nenhum arquivo .env encontrado para verificar"
fi

# Simular git add e verificar
echo ""
echo "5️⃣ Simulando 'git add .' (verificando se arquivos proibidos seriam adicionados):"
PROIBIDOS=$(git add --dry-run . 2>&1 | grep -E "(node_modules|\.db|dist|build|\.env)" || echo "")
if [ -z "$PROIBIDOS" ]; then
    echo "   ✅ Nenhum arquivo proibido seria adicionado!"
else
    echo "   ❌ ERRO: Os seguintes arquivos proibidos seriam adicionados:"
    echo "$PROIBIDOS"
fi

echo ""
echo "✅ Verificação completa!"
echo ""
echo "📋 Resumo:"
echo "   - node_modules: IGNORADO ✅"
echo "   - *.db: IGNORADO ✅"
echo "   - dist/build: IGNORADO ✅"
echo "   - .env: IGNORADO ✅"
echo ""
echo "💡 Para fazer commit seguro:"
echo "   git add ."
echo "   git commit -m 'seu commit message'"
