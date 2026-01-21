#!/bin/bash
# Script para fazer commit apenas do frontend

if [ -z "$1" ]; then
    echo "❌ Erro: Mensagem de commit é obrigatória"
    echo ""
    echo "Uso: ./commit-frontend.sh 'mensagem do commit'"
    echo ""
    echo "Exemplo:"
    echo "  ./commit-frontend.sh 'feat(frontend): adiciona novo componente'"
    exit 1
fi

echo "📦 Preparando commit do frontend..."
echo ""

# Verificar se há mudanças no frontend (rastreados ou não rastreados)
STATUS=$(git status --porcelain frontend/ 2>/dev/null)
HAS_CHANGES=false

# Verificar se há arquivos não rastreados (??)
if echo "$STATUS" | grep -q "^??"; then
    HAS_CHANGES=true
fi

# Verificar se há arquivos modificados (M) ou adicionados ao staging (A)
if echo "$STATUS" | grep -qE "^(M|A|MM)"; then
    HAS_CHANGES=true
fi

# Verificar se há arquivos modificados mas não staged
if ! git diff --quiet frontend/ 2>/dev/null; then
    HAS_CHANGES=true
fi

# Verificar se há arquivos staged
if ! git diff --cached --quiet -- frontend/ 2>/dev/null; then
    HAS_CHANGES=true
fi

if [ "$HAS_CHANGES" = true ] || [ -n "$STATUS" ]; then
    echo "📋 Mudanças encontradas no frontend:"
    git status --short frontend/ 2>/dev/null || git status --porcelain frontend/ 2>/dev/null
    echo ""
    
    # Adicionar apenas frontend (inclui arquivos não rastreados)
    git add frontend/
    
    # Mostrar o que será commitado
    echo "📝 Arquivos que serão commitados:"
    git diff --cached --name-only -- frontend/ 2>/dev/null | head -20
    echo ""
    
    # Contar quantos arquivos serão commitados
    FILE_COUNT=$(git diff --cached --name-only -- frontend/ 2>/dev/null | wc -l)
    if [ "$FILE_COUNT" -gt 0 ]; then
        echo "📊 Total: $FILE_COUNT arquivo(s) será(ão) commitado(s)"
        echo ""
        
        # Fazer commit
        git commit -m "$1"
        
        echo ""
        echo "✅ Commit do frontend realizado com sucesso!"
        echo ""
        echo "📋 Último commit:"
        git log --oneline -1 2>/dev/null || echo "Commit realizado!"
    else
        echo "⚠️  Nenhum arquivo foi adicionado ao staging"
    fi
else
    echo "⚠️  Nenhuma mudança no frontend para commitar"
    git status --short frontend/ 2>/dev/null || echo "Frontend está limpo (sem mudanças)"
fi
