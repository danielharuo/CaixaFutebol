# 🚀 Guia de Deploy no Fly.io - SQLite Persistente

## ✅ Sim! Seus dados SQLite vão persistir no Fly.io

O Fly.io suporta **volumes persistentes**, então seus dados do SQLite ficarão salvos mesmo após reinicializações, deploys e updates.

## 📋 Pré-requisitos

1. Instale o Fly CLI:
   ```bash
   # Linux/Mac
   curl -L https://fly.io/install.sh | sh
   
   # Ou via npm
   npm install -g @fly/cli
   ```

2. Faça login:
   ```bash
   fly auth login
   ```

## 🔧 Configuração Passo a Passo

### Passo 1: Inicializar o projeto Fly.io

```bash
cd backend
fly launch
```

O Fly CLI irá perguntar:
- **Nome do app**: escolha um nome único (ex: `caixa-futebol-backend`)
- **Região**: escolha a mais próxima (ex: `gru` para São Paulo)
- **Criar Dockerfile?**: Não (já temos um)
- **Configurar banco de dados?**: Não (vamos usar SQLite)

### Passo 2: Criar volume persistente

**IMPORTANTE**: Execute este comando na região onde sua app está:

```bash
fly volumes create data --size 1 --region gru
```

- `data`: nome do volume (será montado em `/data`)
- `--size 1`: 1GB (ajuste conforme necessário)
- `--region gru`: mesma região da sua app (ajuste se necessário)

### Passo 3: Configurar o fly.toml

O arquivo `fly.toml` já está configurado com:
- Montagem do volume em `/data`
- Variável `DATABASE_URL=file:/data/dev.db`
- Configurações de porta e HTTPS

Verifique se está correto e ajuste se necessário.

### Passo 4: Deploy

```bash
# Ainda na pasta backend
fly deploy
```

O Fly.io irá:
1. Construir a imagem Docker
2. Executar as migrações do Prisma
3. Iniciar a aplicação
4. Montar o volume persistente

### Passo 5: Verificar se está funcionando

```bash
# Ver status da aplicação
fly status

# Ver logs
fly logs

# Ver informações do volume
fly volumes list
```

## 🔍 Verificando Persistência dos Dados

Após fazer deploy, teste a persistência:

1. **Criar alguns dados via API**
2. **Fazer um redeploy**:
   ```bash
   fly deploy
   ```
3. **Verificar se os dados ainda estão lá**

Os dados devem estar intactos! ✅

## 📁 Estrutura de Pastas no Fly.io

```
/app                    # Diretório da aplicação
  ├── dist/            # Código compilado
  ├── prisma/          # Schema e migrações
  └── package.json     # Dependências

/data                   # Volume persistente (montado)
  └── dev.db          # Banco SQLite (PERSISTENTE!)
  └── dev.db-journal  # Arquivo de journal (temporário)
```

## ⚙️ Configurações Importantes

### Variáveis de Ambiente

No `fly.toml` ou via CLI:

```bash
fly secrets set DATABASE_URL="file:/data/dev.db"
fly secrets set PORT="3001"
fly secrets set NODE_ENV="production"
fly secrets set FRONTEND_URL="https://seu-frontend.netlify.app"
```

### Atualizar o Volume

Se precisar aumentar o tamanho do volume:

```bash
fly volumes extend data --size 2
```

### Backup do Banco de Dados

Para fazer backup do SQLite:

```bash
# SSH na máquina
fly ssh console

# Dentro do container, copiar o banco
cp /data/dev.db /tmp/backup-$(date +%Y%m%d).db

# Sair e baixar
exit
fly ssh sftp shell
get /tmp/backup-*.db ./
```

## 🔄 Atualizando o Banco (Migrações)

As migrações são executadas automaticamente no deploy (ver Dockerfile).

Para executar manualmente:

```bash
fly ssh console
npx prisma migrate deploy
```

## 📊 Monitoramento

```bash
# Ver métricas da aplicação
fly metrics

# Ver informações detalhadas
fly status

# Ver logs em tempo real
fly logs -a caixa-futebol-backend
```

## 🚨 Troubleshooting

### Problema: Volume não está montando

**Solução:**
1. Verifique se o volume foi criado:
   ```bash
   fly volumes list
   ```
2. Verifique a configuração no `fly.toml`:
   ```toml
   [mounts]
     source = "data"
     destination = "/data"
   ```
3. Verifique se a região do volume é a mesma da app:
   ```bash
   fly status  # veja a região
   fly volumes list  # verifique a região do volume
   ```

### Problema: Banco de dados não persiste

**Solução:**
1. Certifique-se que `DATABASE_URL` aponta para `/data/dev.db`
2. Verifique permissões do diretório:
   ```bash
   fly ssh console
   ls -la /data
   ```
3. Execute as migrações:
   ```bash
   fly ssh console
   npx prisma migrate deploy
   ```

### Problema: Erro ao criar volume

**Solução:**
- Verifique se você está na região correta
- Tente criar com nome diferente se já existir
- Verifique limites da sua conta Fly.io

## 💰 Custos

- **Free Tier**: 3 VMs compartilhadas, 160GB de volumes
- **Volume**: ~$0.15/GB/mês (1GB = ~R$ 0,75/mês)
- **App Hibernando**: Não consome recursos quando está parada

## 🎯 Vantagens do Fly.io

✅ **Persistência garantida**: Volume persistente mantém dados
✅ **HTTPS automático**: Certificados SSL gratuitos
✅ **Escalabilidade**: Fácil escalar horizontalmente
✅ **Região próxima**: Escolha a região mais próxima dos usuários
✅ **CLI poderoso**: Ferramentas de linha de comando excelentes
✅ **Logs em tempo real**: Monitoramento fácil

## 🔗 Próximos Passos

1. ✅ Fazer deploy do backend no Fly.io
2. ✅ Configurar variável `FRONTEND_URL` no Fly.io
3. ✅ Fazer deploy do frontend no Netlify
4. ✅ Atualizar `netlify.toml` com URL do Fly.io
5. ✅ Testar tudo em produção

## 📚 Recursos Úteis

- [Documentação Fly.io](https://fly.io/docs/)
- [Fly.io Volumes](https://fly.io/docs/reference/volumes/)
- [Fly.io SQLite Guide](https://fly.io/docs/rails/advanced-guides/sqlite3/)
- [LiteFS (para múltiplas regiões)](https://fly.io/docs/litefs/)

---

**Resumo**: Sim, seus dados SQLite **VÃO persistir** no Fly.io! Basta configurar o volume persistente corretamente. 🎉
