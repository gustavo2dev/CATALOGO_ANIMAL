# Atlas Natural

Atlas Natural é uma aplicação web estática para catalogação científica de aves, insetos e plantas.

## Recursos

- Cadastro completo de espécies em campo ou em casa
- Modo Campo com registro rápido por celular
- Biblioteca Naturalista com estante, leitura e edição de livros
- Livro com sumário, capítulos, mídias, observações e referências
- Inclusão de espécies sem duplicação no catálogo
- Fotografias próprias, desenhos autorais e ilustrações de referência
- Administração discreta de backup e restauração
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

Para publicar este projeto, siga o guia curto no [README principal](../README.md).
Selecione a branch `main` e a pasta `/ (root)` nas configurações de GitHub Pages.
Depois, abra `https://gustavo2dev.github.io/CATALOGO_ANIMAL/`.

O caminho funciona tanto em sites de usuário como em sites de repositório; os recursos usam
caminhos relativos e não dependem de backend nem de APIs externas.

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
