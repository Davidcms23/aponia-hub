# Biblioteca Aponia (`aponia-hub`)

Repositório público de distribuição da **Biblioteca Aponia**, hospedado via **GitHub Pages** em `https://davidcms23.github.io/aponia-hub/`.

## O que este repositório hospeda

- **Site estático da Biblioteca Aponia** (raiz do repositório): catálogo navegável para buscar, inspecionar e baixar materiais e coleções de estudo prontos para importar no aplicativo Aponia (Desktop e Android).
- **`catalog.json`**: índice estruturado de todos os materiais e coleções disponíveis no catálogo.
- **`materials/`**: pacotes individuais de disciplinas (`format: "aponia.material"`), com flashcards, questões de Provação, ordem pedagógica e relações explícitas `cardIds`.
- **`profiles/`**: jornadas completas compartilháveis (`format: "aponia.profile"`), sempre com progresso individual zerado para que cada estudante evolua seu próprio personagem.
- **`ota/`**: canal separado de atualizações assinadas da camada web do Aponia (`manifest.json`, `manifest.sig` Ed25519 e bundles `.zip` verificados por SHA-256).

## Especificação técnica

Toda a documentação de schemas JSON, versionamento, validação e integração com o aplicativo está em [docs/APONIA_HUB_SPEC.md](docs/APONIA_HUB_SPEC.md).

## Regras de segurança e privacidade

Este repositório é **público**. Nunca publique aqui:

- Backups pessoais (`aponia-backup-*.json`), bancos SQLite (`.db`) ou progresso/anotações pessoais.
- Chaves privadas (`.pem`, `.key`, `.jks`), tokens, credenciais ou arquivos `.env`.
- Materiais sem autorização para distribuição pública.

Consulte o [guia de publicação e validação](docs/PUBLISHING.md) para atualizar o acervo ou o canal OTA.
