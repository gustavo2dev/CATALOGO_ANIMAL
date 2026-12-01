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

### Opção recomendada: publicar o projeto inteiro

1. Envie o repositório para o GitHub.
2. Abra **Settings > Pages**.
3. Em **Build and deployment**, selecione **Deploy from a branch**.
4. Selecione a branch principal e a pasta `/ (root)`.
5. A aplicação ficará disponível em `https://USUARIO.github.io/REPOSITORIO/atlas-natural/`.

O arquivo `.nojekyll` impede processamento indevido dos arquivos estáticos.

### Publicar apenas a aplicação

Copie o conteúdo de `atlas-natural/` para a raiz do repositório e publique a pasta `/ (root)`.
Nesse formato, a URL será `https://USUARIO.github.io/REPOSITORIO/`.

Todos os caminhos do aplicativo são relativos. Não utilize caminhos absolutos como `/assets/...`
nem APIs externas no sistema.

## Funcionamento offline

Na primeira visita com conexão, o navegador salva a interface e seus arquivos no Cache Storage.
O IndexedDB mantém espécies, observações e mídias.

Depois da primeira abertura completa:

- registros continuam sendo criados e editados sem internet;
- fotografias e áudio continuam sendo armazenados;
- o sistema continua abrindo em modo offline;
- backup e restauração funcionam localmente;
- nada é enviado ou sincronizado automaticamente.

## Instalação no Android

Abra o site publicado no Chrome, use o menu e escolha **Instalar aplicativo** ou **Adicionar à tela inicial**.

## Dados e backup

Os dados ficam no IndexedDB do navegador. Registros e mídias não são enviados automaticamente para nenhum servidor.

Use **Backup** para exportar ou restaurar todos os dados. Restaurar um backup substitui os dados locais somente depois da confirmação.
