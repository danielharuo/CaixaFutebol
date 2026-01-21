# 📝 Como Fazer Commits Separados - Frontend e Backend

## 🎯 Estratégia de Commits em Monorepo

Em um monorepo, é uma boa prática fazer commits separados para frontend e backend, facilitando:
- Histórico mais limpo e organizado
- Revisão de código mais fácil
- Rollback seletivo se necessário
- Melhor rastreabilidade de mudanças

## 📋 Métodos para Commits Separados

### **Método 1: Usando `git add` com caminhos específicos** (Recomendado)

```bash
# Commit apenas do backend
git add backend/
git commit -m "feat(backend): adiciona funcionalidade X"

# Commit apenas do frontend
git add frontend/
git commit -m "feat(frontend): adiciona componente Y"

# Commit de arquivos da raiz (se houver mudanças)
git add .gitignore README.md package.json
git commit -m "chore: atualiza configurações do projeto"
```

### **Método 2: Usando `git add -p` (interativo - mais controle)**

```bash
# Adicionar arquivos interativamente (escolhe o que adicionar)
git add -p

# Isso mostra cada mudança e você escolhe:
# y - adicionar este arquivo
# n - não adicionar
# s - dividir em partes menores
# q - sair
```

### **Método 3: Usando `git add` com padrões**

```bash
# Adicionar apenas arquivos TypeScript do backend
git add backend/**/*.ts

# Adicionar apenas arquivos React do frontend
git add frontend/src/**/*.tsx

# Adicionar apenas arquivos de configuração
git add **/*.json **/*.toml
```

## 🚀 Exemplos Práticos

### Exemplo 1: Commit Inicial Separado

```bash
# 1. Commit do backend primeiro
git add backend/
git commit -m "feat(backend): estrutura inicial da API

- Configuração do Express e TypeScript
- Schema do Prisma com modelos principais
- Rotas e controllers básicos
- Configuração de CORS e middleware"

# 2. Commit do frontend depois
git add frontend/
git commit -m "feat(frontend): estrutura inicial do React

- Configuração do Vite e TypeScript
- Componentes principais (Navbar, NavegacaoMes)
- Páginas básicas (Dashboard, Atletas, etc.)
- Integração com API via Axios"

# 3. Commit de configurações compartilhadas
git add .gitignore README.md package.json fly.toml
git commit -m "chore: configurações do projeto

- Gitignore para monorepo
- Scripts npm para desenvolvimento
- Configurações de deploy"
```

### Exemplo 2: Feature Completa (Frontend + Backend)

```bash
# 1. Primeiro o backend (API)
git add backend/src/controllers/atleta.controller.ts
git add backend/src/routes/atleta.routes.ts
git commit -m "feat(backend): adiciona CRUD de atletas

- Endpoint GET /api/atletas
- Endpoint POST /api/atletas
- Endpoint PUT /api/atletas/:id
- Validação com Zod"

# 2. Depois o frontend (UI)
git add frontend/src/pages/Atletas.tsx
git commit -m "feat(frontend): adiciona página de gerenciamento de atletas

- Listagem de atletas
- Formulário de criação/edição
- Integração com API de atletas"
```

### Exemplo 3: Correção de Bug

```bash
# Bug no backend
git add backend/src/controllers/pagamento.controller.ts
git commit -m "fix(backend): corrige cálculo de saldo mensal

- Ajusta lógica de cálculo do saldo inicial
- Corrige timezone nas datas"

# Bug no frontend
git add frontend/src/pages/Dashboard.tsx
git commit -m "fix(frontend): corrige exibição de datas

- Formatação correta de datas no Dashboard
- Ajuste de timezone no cliente"
```

## 📐 Convenções de Mensagens de Commit

Use o padrão **Conventional Commits** para melhor organização:

```
<tipo>(<escopo>): <descrição>

[corpo opcional]

[rodapé opcional]
```

### Tipos de Commit:
- `feat`: Nova funcionalidade
- `fix`: Correção de bug
- `docs`: Documentação
- `style`: Formatação (não afeta código)
- `refactor`: Refatoração
- `test`: Testes
- `chore`: Tarefas de manutenção

### Escopos:
- `backend`: Mudanças no backend
- `frontend`: Mudanças no frontend
- `shared`: Mudanças compartilhadas

### Exemplos:

```bash
feat(backend): adiciona endpoint de relatórios mensais
fix(frontend): corrige validação de formulário de pagamento
docs: atualiza README com instruções de deploy
chore: atualiza dependências do projeto
refactor(backend): reorganiza estrutura de controllers
```

## 🔧 Scripts Úteis (Opcional)

Você pode criar aliases no Git para facilitar:

```bash
# Adicionar ao ~/.gitconfig ou executar:

git config --global alias.backend '!f() { git add backend/ && git commit -m "$1"; }; f'
git config --global alias.frontend '!f() { git add frontend/ && git commit -m "$1"; }; f'

# Uso:
git backend "feat(backend): adiciona nova funcionalidade"
git frontend "feat(frontend): adiciona novo componente"
```

## 📊 Verificar o que será commitado

Antes de fazer commit, sempre verifique:

```bash
# Ver status geral
git status

# Ver o que será commitado do backend
git status backend/

# Ver o que será commitado do frontend
git status frontend/

# Ver diff do que será commitado
git diff --cached
```

## ⚠️ Dicas Importantes

1. **Sempre verifique antes de commitar:**
   ```bash
   git status
   git diff --cached
   ```

2. **Commits pequenos e focados são melhores:**
   - Um commit = uma funcionalidade/correção
   - Facilita revisão e rollback

3. **Mensagens descritivas:**
   - Explique O QUE mudou e POR QUÊ
   - Use o corpo do commit para detalhes

4. **Ordem lógica:**
   - Geralmente: backend primeiro, frontend depois
   - Ou: dependências primeiro, implementação depois

## 🎯 Fluxo Recomendado

```bash
# 1. Trabalhar nas mudanças
# ... fazer alterações no código ...

# 2. Ver o que mudou
git status

# 3. Adicionar apenas o que faz sentido juntos
git add backend/src/controllers/novo.controller.ts
git add backend/src/routes/novo.routes.ts

# 4. Verificar o que será commitado
git diff --cached

# 5. Fazer commit
git commit -m "feat(backend): descrição clara"

# 6. Repetir para frontend se necessário
git add frontend/src/pages/NovaPagina.tsx
git commit -m "feat(frontend): descrição clara"
```

## 📝 Exemplo Completo de Sessão

```bash
# Trabalhando em uma nova feature: Relatórios

# 1. Backend - Criar endpoint
git add backend/src/controllers/relatorio.controller.ts
git add backend/src/routes/relatorio.routes.ts
git commit -m "feat(backend): adiciona endpoint de relatórios mensais

- GET /api/relatorios/mensal?mes=YYYY-MM
- Retorna resumo financeiro, entradas, saídas e inadimplentes
- Validação de parâmetros com Zod"

# 2. Frontend - Criar página
git add frontend/src/pages/Relatorios.tsx
git commit -m "feat(frontend): adiciona página de relatórios

- Visualização de relatório mensal
- Exportação para CSV e TXT
- Integração com API de relatórios"

# 3. Configurações compartilhadas (se houver)
git add .gitignore
git commit -m "chore: atualiza gitignore para incluir arquivos de relatório"
```

---

**Lembre-se:** Commits separados facilitam a manutenção e revisão do código! 🚀
