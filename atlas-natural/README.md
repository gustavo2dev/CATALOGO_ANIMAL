# Atlas Natural

Atlas Natural é uma aplicação web estática para catalogação científica de aves, insetos e plantas.

## Recursos

- Cadastro completo de espécies em campo ou em casa
- Identificadores únicos por grupo
- Observações de campo múltiplas
- Fotografias e áudio armazenados no IndexedDB
- Pesquisa, filtros e status de revisão
- Visualização e impressão A4
- Volumes de publicação
- Backup JSON completo e restauração validada
- Exportação CSV
- Aplicação PWA com funcionamento offline

## Executar localmente

Em uma instalação com Python:

```powershell
cd atlas-natural
python -m http.server 8080
```

Abra `http://localhost:8080`.

## Publicar no GitHub Pages

1. Envie a pasta `atlas-natural` para o repositório.
2. Abra **Settings > Pages**.
3. Selecione a branch e a pasta do projeto.
4. Aguarde a publicação.

Como alternativa, copie o conteúdo da pasta para a raiz do repositório.

## Instalação no Android

Abra o site publicado no Chrome, use o menu e escolha **Instalar aplicativo** ou **Adicionar à tela inicial**.

## Dados e backup

Os dados ficam no IndexedDB do navegador. Registros e mídias não são enviados automaticamente para nenhum servidor.

Use **Backup** para exportar ou restaurar todos os dados. Restaurar um backup substitui os dados locais somente depois da confirmação.
