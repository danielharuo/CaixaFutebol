#!/bin/bash
# Script para fazer commit apenas do backend

if [ -z "$1" ]; then
    echo "❌ Erro: Mensagem de commit é obrigatória"
    echo ""
    echo "Uso: ./commit-backend.sh 'mensagem do commit'"
    echo ""
    echo "Exemplo:"
    echo "  ./commit-backend.sh 'feat(backend): adiciona nova funcionalidade'"
    exit 1
fi

echo "📦 Preparando commit do backend..."
echo ""

# Verificar se há mudanças no backend (rastreados ou não rastreados)
STATUS=$(git status --porcelain backend/ 2>/dev/null)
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
if ! git diff --quiet backend/ 2>/dev/null; then
    HAS_CHANGES=true
fi

# Verificar se há arquivos staged
if ! git diff --cached --quiet -- backend/ 2>/dev/null; then
    HAS_CHANGES=true
fi

if [ "$HAS_CHANGES" = true ] || [ -n "$STATUS" ]; then
    echo "📋 Mudanças encontradas no backend:"
    git status --short backend/ 2>/dev/null || git status --porcelain backend/ 2>/dev/null
    echo ""
    
    # Adicionar apenas backend (inclui arquivos não rastreados)
    git add backend/
    
    # Mostrar o que será commitado
    echo "📝 Arquivos que serão commitados:"
    git diff --cached --name-only -- backend/ 2>/dev/null | head -20
    echo ""
    
    # Contar quantos arquivos serão commitados
    FILE_COUNT=$(git diff --cached --name-only -- backend/ 2>/dev/null | wc -l)
    if [ "$FILE_COUNT" -gt 0 ]; then
        echo "📊 Total: $FILE_COUNT arquivo(s) será(ão) commitado(s)"
        echo ""
        
        # Fazer commit
        git commit -m "$1"
        
        echo ""
        echo "✅ Commit do backend realizado com sucesso!"
        echo ""
        echo "📋 Último commit:"
        git log --oneline -1 2>/dev/null || echo "Commit realizado!"
    else
        echo "⚠️  Nenhum arquivo foi adicionado ao staging"
    fi
else
    echo "⚠️  Nenhuma mudança no backend para commitar"
    git status --short backend/ 2>/dev/null || echo "Backend está limpo (sem mudanças)"
fi
