# Dockerfile para deploy do backend no Fly.io
FROM node:18-alpine

WORKDIR /app

# Instalar dependências do sistema necessárias para SQLite
RUN apk add --no-cache python3 make g++ sqlite

# Copiar arquivos de dependências
COPY package*.json ./
COPY prisma ./prisma/

# Instalar dependências do Node
RUN npm install

# Gerar Prisma Client
RUN npx prisma generate

# Copiar código fonte
COPY . .

# Build da aplicação
RUN npm run build

# Criar diretório para banco de dados (será montado como volume)
# O volume será montado em /data
RUN mkdir -p /data && chmod 755 /data

# Expor porta
EXPOSE 3001

# Comando de inicialização
# Executar migrações e iniciar servidor
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
