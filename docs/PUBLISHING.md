# Publicação da Biblioteca Aponia

Trabalhe em uma branch de revisão. O site é servido diretamente da raiz pelo GitHub Pages com `.nojekyll`. Não há instalação de dependências nem compilação.

## Materiais e perfis

1. No Aponia Desktop, exporte um material ou um perfil compartilhável. Confirme a autorização de distribuição, a licença e o nome público do autor. Revise o texto livre, inclusive as descrições. Nunca use o backup pessoal.
2. Para um material, salve o JSON em `materials/<sourceId>/material.json`. Para um perfil, use `profiles/<sourceId>/profile.json`. Mantenha o identificador público e os IDs internos estáveis entre versões. Incremente `contentVersion` e mantenha a ordem pedagógica. Cada `cardIds` deve apontar para cards do mesmo módulo. Uma lista vazia usa a sequência padrão.
3. Edite **`catalog.json` na raiz**, mesmo onde o espelho da especificação sugere uma subpasta. Atualize `generatedAt`, categorias e a entrada do pacote conforme os exemplos. Use `id` igual ao `sourceId`, `version` igual a `contentVersion`, `minAppVersion` (padrão 0.1.0), data, tipo, nome, descrição, autor, categoria, tags, totais de cards e questões, disciplinas com siglas e títulos de módulos. Use caminhos relativos à raiz do Hub em `downloadUrl`, sem barra inicial. Clientes externos devem resolver esses caminhos em relação à URL do catálogo.
4. Execute as verificações abaixo. Baixe o JSON pela prévia e importe em um perfil de teste pelo menu **Perfil → Importar material / perfil**. Para uma atualização, confira a detecção do material anterior e a preservação das notas e do histórico.

## Verificações na raiz do Hub

```sh
python3 scripts/validate_hub.py
python3 -B -m unittest discover -s tests
git status --short
python3 -m http.server 8000 --bind 127.0.0.1
```

Abra http://localhost:8000/ e confira busca, filtros, árvore e download. Encerre o servidor com Ctrl+C. A varredura automática detecta padrões conhecidos. Revise manualmente o conteúdo e o diff antes de encaminhar para integração. O canal OTA pode permanecer vazio.

## Atualizações web do aplicativo

Use OTA apenas para mudanças em `ui/` compatíveis com todos os clientes da mesma API nativa (atualmente 1). Alterações no próprio site e nos materiais dispensam OTA. Mudanças em Rust, SQLite, Tauri, permissões Android ou na API nativa exigem novo APK e, quando aplicável, novo instalador desktop, distribuídos fora deste repositório. Para quebra de compatibilidade, incremente `NATIVE_API_VERSION` no app e coordene a atualização do publicador e do validador. Não dependa de `minAppVersion` para bloquear clientes antigos na mesma API.

Com a chave Ed25519 autorizada já configurada **fora dos dois repositórios**, execute na raiz privada de `aponia`:

```sh
./scripts/ota-publish-bundle.sh --out ../aponia-hub/ota --notes "Descrição breve da alteração"
APONIA_OTA_SMOKE_DIR="$(realpath ../aponia-hub/ota)" cargo test -p aponia-core optional_end_to_end_smoke_bundle_signed_by_openssl_passes_real_pubkey
cd ../aponia-hub
python3 scripts/validate_hub.py
```

O publicador gera uma versão UTC por minuto. Para outra publicação no mesmo minuto, escolha uma versão inédita com `--version`. Mantenha a auditoria habilitada. Confira que o teste Rust executou e passou com a chave pública embarcada. O validador Python verifica a estrutura da assinatura Base64 de 64 bytes, o tamanho e o SHA-256 do ZIP. A autenticação Ed25519 cabe ao publicador e ao cliente Rust.

Encaminhe juntos para revisão o manifesto original, a assinatura e o ZIP indicado. Não reformate o manifesto assinado. Os endereços públicos esperados são:

- `https://davidcms23.github.io/aponia-hub/ota/manifest.json`
- `https://davidcms23.github.io/aponia-hub/ota/manifest.sig`
- `https://davidcms23.github.io/aponia-hub/ota/bundles/ui-<webVersion>.zip`

Após a publicação autorizada, confirme que os três arquivos estão acessíveis e teste a atualização em ambiente de teste. A ativação ocorre no reinício. Confira a confirmação de inicialização e a opção de voltar à versão anterior.
