# ⚽ Caixa do Futebol

Aplicação de controle financeiro para time de futebol.

## 🎯 Funcionalidades

### Atletas
- Cadastro de atletas (nome, ativo/inativo)
- Cada atleta possui uma mensalidade configurável
- Permite alteração da mensalidade sem afetar pagamentos anteriores

### Pagamentos e Arrecadações
- Pagamento de mensalidade por atleta
- Pagamento avulso (sem atleta)
- Arrecadação de churrasco
- Cada pagamento gera automaticamente uma movimentação de entrada no caixa
- Pagamentos não podem ser alterados após criação

### Saídas
- Registro de despesas
- Cada saída gera uma movimentação de saída no caixa

### Caixa
- Histórico completo de movimentações
- Categorias: mensalidade, avulso, churrasco, outros
- Cálculo automático do saldo (nunca editado manualmente)

### Navegação por Mês
- Interface para navegar entre meses (anterior / próximo ou seletor MM/YYYY)
- Para cada mês exibir:
  - Saldo inicial
  - Total de entradas
  - Total de saídas
  - Saldo final

### Calendário Financeiro
- Visualização em formato de calendário
- Exibir movimentações por dia
- Destaque visual para:
  - Entradas
  - Saídas
  - Eventos de churrasco

### Relatórios Mensais
- Relatório por mês (YYYY-MM)
- Conteúdo:
  - Resumo financeiro do mês
  - Entradas detalhadas
  - Saídas detalhadas
  - Atletas inadimplentes
- Exportação:
  - CSV
  - TXT

## 🛠️ Stack Tecnológica

- **Frontend**: React + TypeScript + Vite
- **Backend**: Node.js + Express + TypeScript
- **Banco de dados**: SQLite
- **ORM**: Prisma

## 📋 Pré-requisitos

- Node.js 18+ instalado
- npm ou yarn

## 🚀 Instalação

1. Clone o repositório (se aplicável)

2. Instale as dependências de todas as partes do projeto:

```bash
npm run install:all
```

Ou manualmente:

```bash
# Instalar dependências do projeto raiz
npm install

# Instalar dependências do backend
cd backend
npm install

# Instalar dependências do frontend
cd ../frontend
npm install
```

## ⚙️ Configuração

### Backend

1. Crie um arquivo `.env` na pasta `backend/`:

```env
DATABASE_URL="file:./dev.db"
PORT=3001
```

2. Gere o Prisma Client:

```bash
cd backend
npm run prisma:generate
```

3. Execute as migrações do banco de dados:

```bash
npm run prisma:migrate
```

## 🏃 Executando a Aplicação

### Modo Desenvolvimento (Recomendado)

Execute o comando na raiz do projeto para iniciar backend e frontend simultaneamente:

```bash
npm run dev
```

Ou execute separadamente:

**Backend:**
```bash
cd backend
npm run dev
```

**Frontend:**
```bash
cd frontend
npm run dev
```

- Backend rodará em: `http://localhost:3001`
- Frontend rodará em: `http://localhost:3000`

## 📁 Estrutura do Projeto

```
CaixaFute/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma          # Schema do banco de dados
│   ├── src/
│   │   ├── controllers/           # Lógica de negócio
│   │   ├── routes/                # Rotas da API
│   │   ├── lib/
│   │   │   └── prisma.ts         # Cliente Prisma
│   │   └── server.ts             # Servidor Express
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/           # Componentes React
│   │   ├── pages/                # Páginas da aplicação
│   │   ├── services/             # Serviços (API)
│   │   └── App.tsx               # Componente principal
│   └── package.json
└── package.json                  # Scripts do projeto raiz
```

## 🔌 Endpoints da API

### Atletas
- `GET /api/atletas` - Listar atletas
- `GET /api/atletas/:id` - Obter atleta
- `POST /api/atletas` - Criar atleta
- `PUT /api/atletas/:id` - Atualizar atleta
- `PATCH /api/atletas/:id/ativar` - Ativar atleta
- `PATCH /api/atletas/:id/desativar` - Desativar atleta

### Pagamentos
- `GET /api/pagamentos` - Listar pagamentos
- `GET /api/pagamentos/:id` - Obter pagamento
- `POST /api/pagamentos` - Criar pagamento

### Saídas
- `GET /api/saidas` - Listar saídas
- `GET /api/saidas/:id` - Obter saída
- `POST /api/saidas` - Criar saída

### Caixa
- `GET /api/caixa/resumo?mes=YYYY-MM` - Obter resumo mensal

### Movimentações
- `GET /api/movimentacoes?mes=YYYY-MM` - Listar movimentações do mês

### Relatórios
- `GET /api/relatorios/mensal?mes=YYYY-MM` - Gerar relatório mensal

## 📊 Regras Importantes

1. **Saldo do caixa nunca é editado manualmente**: O saldo é sempre calculado com base nas movimentações de entrada e saída.

2. **Toda entrada ou saída deve gerar movimentação**: Automaticamente criada quando um pagamento ou saída é registrado.

3. **Pagamentos são imutáveis**: Após criação, não podem ser alterados ou deletados.

4. **Mensalidade do atleta**: Pode ser alterada sem afetar pagamentos anteriores, pois cada pagamento armazena seu próprio valor.

## 🎨 Interface

A aplicação possui uma interface moderna e responsiva com:

- Dashboard mensal com resumo financeiro
- Navegação por mês com botões anterior/próximo e seletor
- Tabelas organizadas para visualização de dados
- Cores diferenciadas para entradas (verde) e saídas (vermelho)
- Calendário financeiro visual
- Exportação de relatórios em CSV e TXT

## 🔧 Comandos Úteis

```bash
# Executar migrações do Prisma
cd backend
npm run prisma:migrate

# Abrir Prisma Studio (interface visual do banco)
cd backend
npm run prisma:studio

# Build de produção (backend)
cd backend
npm run build
npm start

# Build de produção (frontend)
cd frontend
npm run build
npm run preview
```

## 📝 Notas

- O banco de dados SQLite será criado automaticamente na pasta `backend/` quando as migrações forem executadas.
- O frontend está configurado com proxy para o backend, então as requisições para `/api` são redirecionadas para `http://localhost:3001`.

## 🤝 Contribuindo

Este é um projeto de controle financeiro para time amador. Sinta-se à vontade para sugerir melhorias ou reportar problemas.

## 📄 Licença

Este projeto foi criado para uso interno de um time amador de futebol.
