# 🔐 Solução para Problemas de Permissão no Git/GitHub

## Diagnóstico do Problema

O erro de "permissão negada" geralmente acontece quando você tenta fazer **push** para o GitHub. O Git local funciona normalmente, mas o GitHub requer autenticação.

## ✅ Soluções Passo a Passo

### 1. Verificar se há mudanças para commitar

```bash
cd /home/daniel.hibarino/Documentos/CaixaFute
git status
```

Se houver arquivos modificados, você pode commitar normalmente:
```bash
git add .
git commit -m "Sua mensagem de commit"
```

### 2. Configurar Autenticação no GitHub (Token de Acesso Pessoal)

O GitHub não aceita mais senhas. Você precisa usar um **Personal Access Token (PAT)**.

#### Passo 1: Criar um Token no GitHub

1. Acesse: https://github.com/settings/tokens
2. Clique em **"Generate new token"** → **"Generate new token (classic)"**
3. Dê um nome para o token (ex: "CaixaFutebol")
4. Selecione as permissões:
   - ✅ `repo` (acesso completo aos repositórios)
   - ✅ `workflow` (se usar GitHub Actions)
5. Clique em **"Generate token"**
6. **COPIE O TOKEN** (você só verá ele uma vez!)

#### Passo 2: Configurar o Git para usar o Token

**Opção A: Usar o token na URL do remote (recomendado)**

```bash
cd /home/daniel.hibarino/Documentos/CaixaFute

# Remover o remote atual
git remote remove CaixaFute

# Adicionar com autenticação via token
git remote add CaixaFute https://SEU_TOKEN@github.com/danielharuo/CaixaFutebol.git

# Ou atualizar o remote existente
git remote set-url CaixaFute https://SEU_TOKEN@github.com/danielharuo/CaixaFutebol.git
```

**Opção B: Usar Git Credential Helper (mais seguro)**

```bash
# Configurar o credential helper
git config --global credential.helper store

# Na primeira vez que fizer push, ele pedirá:
# Username: seu-usuario-github
# Password: COLE_SEU_TOKEN_AQUI
```

**Opção C: Usar SSH (mais seguro a longo prazo)**

```bash
# 1. Gerar chave SSH (se ainda não tiver)
ssh-keygen -t ed25519 -C "seu-email@exemplo.com"

# 2. Copiar a chave pública
cat ~/.ssh/id_ed25519.pub

# 3. Adicionar no GitHub:
#    Settings → SSH and GPG keys → New SSH key
#    Cole o conteúdo da chave pública

# 4. Mudar o remote para SSH
git remote set-url CaixaFute git@github.com:danielharuo/CaixaFutebol.git
```

### 3. Testar o Push

```bash
# Verificar o remote
git remote -v

# Tentar fazer push
git push CaixaFute main
```

### 4. Se ainda der erro de permissão

#### Verificar permissões do repositório

1. Acesse: https://github.com/danielharuo/CaixaFutebol/settings/access
2. Verifique se seu usuário tem permissão de escrita

#### Verificar configuração do Git

```bash
# Ver configuração atual
git config --list

# Se precisar mudar usuário/email
git config --global user.name "Seu Nome"
git config --global user.email "seu-email@exemplo.com"
```

## 🚀 Comandos Úteis

### Fazer commit de mudanças específicas

```bash
# Backend apenas
./commit-backend.sh

# Frontend apenas
./commit-frontend.sh

# Todas as mudanças
git add .
git commit -m "Sua mensagem"
git push CaixaFute main
```

### Ver histórico de commits

```bash
git log --oneline -10
```

### Ver diferenças

```bash
git diff
git diff --staged
```

## ⚠️ Problemas Comuns

### Erro: "Permission denied (publickey)"
- **Solução**: Configure SSH ou use HTTPS com token

### Erro: "remote: Support for password authentication was removed"
- **Solução**: Use Personal Access Token ao invés de senha

### Erro: "fatal: could not read Username"
- **Solução**: Configure o credential helper ou use token na URL

## 📝 Exemplo Completo

```bash
# 1. Verificar status
cd /home/daniel.hibarino/Documentos/CaixaFute
git status

# 2. Adicionar mudanças
git add .

# 3. Fazer commit
git commit -m "Descrição das mudanças"

# 4. Configurar remote com token (se necessário)
git remote set-url CaixaFute https://SEU_TOKEN@github.com/danielharuo/CaixaFutebol.git

# 5. Fazer push
git push CaixaFute main
```

## 🔑 Dica de Segurança

**NUNCA** compartilhe seu token ou commit ele no repositório!

Se você acidentalmente commitar um token:
1. Revogue o token no GitHub imediatamente
2. Gere um novo token
3. Remova o token do histórico do Git (se necessário)

---

**Precisa de mais ajuda?** Me diga qual é a mensagem de erro exata que você está recebendo!
