# Especificação da Biblioteca Aponia (`aponia-hub`)

Este documento define o contrato oficial entre o aplicativo **Aponia** (repositório privado `aponia`) e o repositório público **`aponia-hub`** (que hospeda o site estático da Biblioteca Aponia via GitHub Pages, os arquivos de materiais/perfis compartilháveis e os pacotes OTA).

---

## 1. Estrutura Recomendada do Repositório `aponia-hub`

```text
aponia-hub/
├── index.html                        # Site estático (GitHub Pages)
├── catalog.json                      # Índice público de materiais e perfis
├── materials/
│   └── <slug>/
│       └── material.json             # Pacote de material de estudo (aponia.material)
├── profiles/
│   └── <slug>/
│       └── profile.json              # Pacote de perfil compartilhável (aponia.profile)
└── ota/
    ├── manifest.json                 # Manifesto da versão web mais recente
    ├── manifest.sig                  # Assinatura Ed25519 (base64) de manifest.json
    └── bundles/
        └── ui-<webVersion>.zip       # Pacote OTA apenas da camada web (ui/)
```

> **Separação obrigatória:** `ota/` é completamente separado de `materials/` e `profiles/`. Backups pessoais (`aponia.backup` / `aponia-backup-*.json`) **nunca** devem ser publicados em `aponia-hub`.

---

## 2. Identificadores Permanentes e Versionamento

Para que o Aponia atualize materiais corrigidos (typos, novas questões, explicações melhores) **sem apagar o progresso FSRS, histórico das Provações ou anotações do estudante**, todos os conteúdos compartilháveis usam:

- **`sourceId` (string, obrigatório em pacotes públicos):** identificador estável e único do pacote na Biblioteca Aponia em *kebab-case* (ex.: `"calculo-1-limites"`, `"estatistica-ufrn"`). Usado para detectar duplicatas e identificar atualizações de materiais/perfis já importados.
- **`contentVersion` (string SemVer, obrigatório):** versão semântica do conteúdo (ex.: `"1.0.0"`, `"1.1.0"`).
- **`id` permanente em disciplinas, módulos, cards e questões (string, obrigatório):** identificadores estáveis (UUID ou slugs estáveis como `"calc1-m1-c001"`, `"calc1-m1-q001"`).
  - Ao atualizar um material com o mesmo `sourceId`, o Aponia casa módulos, cards e questões pelo `id` permanente:
    - Itens existentes têm seus textos/alternativas/explicações/relações atualizados **preservando FSRS, `revlog`, `quiz_estatisticas`, `quiz_tentativas`, `quiz_ciclo_estado` e anotações pessoais**.
    - Itens novos são adicionados na ordem pedagógica.
    - Itens removidos são arquivados/removidos com segurança.

---

## 3. Relação Pedagógica entre Cards e Questões (`cardIds`)

O Aponia libera questões na **Provação** conforme o estudante estuda cards no **Treino**. Existem dois modos suportados em conjunto:

1. **Relação explícita (`cardIds`, recomendada em materiais novos):**
   - Cada questão pode declarar `"cardIds": ["id-card-1", ...]`.
   - Permite associar **uma ou várias questões a um mesmo card** (N:1) ou exigir **múltiplos cards pré-requisito** (N:M).
   - **Regra de desbloqueio:** uma questão com `cardIds` não vazio é desbloqueada assim que **todos** os cards listados em `cardIds` tiverem sido estudados pelo menos uma vez no Treino (`state != 'new' AND reps > 0`).
2. **Correspondência sequencial (compatibilidade retroativa):**
   - Quando uma questão tem `"cardIds": []` (ou omitido):
     - Se o módulo tiver correspondência 1:1 (`totalCards == totalQuizzes`), desbloqueia as primeiras `N` questões para os `N` cards distintos já estudados no módulo.
     - Se não houver correspondência 1:1 e o módulo tiver cards, desbloqueia as questões do módulo ao estudar ao menos 1 card dele.
     - Se o módulo não tiver cards, todas as questões ficam disponíveis.

---

## 4. Modalidade A — Material de Estudo (`aponia.material`)

Permite compartilhar uma disciplina completa ou um conjunto de módulos de uma disciplina.

### Estrutura JSON

```json
{
  "format": "aponia.material",
  "schemaVersion": 1,
  "sourceId": "calculo-1-limites",
  "contentVersion": "1.0.0",
  "exportedAt": "2026-12-29T14:00:00Z",
  "minAppVersion": "0.1.0",
  "metadata": {
    "title": "Cálculo I — Limites e Continuidade",
    "description": "Conceitos fundamentais de limites, propriedades operatórias e limites fundamentais.",
    "category": "Matemática",
    "author": "Comunidade Aponia",
    "language": "pt-BR",
    "license": "CC-BY-4.0",
    "tags": ["calculo", "limites", "graduacao"]
  },
  "subject": {
    "id": "mat-calc1-limites",
    "nome": "Cálculo I — Limites",
    "nomeCurto": "Cálculo I",
    "sigla": "C1",
    "termoWiki": "Limite de uma função",
    "aliases": ["calc 1", "limites"],
    "metaNovosDia": 10,
    "limiteProvacao": 20,
    "modulos": [
      {
        "id": "mod-calc1-01",
        "numero": 1,
        "titulo": "Noção Intuitiva e Propriedades",
        "ordem": 0,
        "cards": [
          {
            "id": "crd-calc1-001",
            "numero": 1,
            "ordem": 0,
            "frente": "Qual é o valor de $\\lim_{x \\to 0} \\frac{\\sin x}{x}$?",
            "verso": "O limite fundamental trigonométrico vale **$1$** (com $x$ em radianos).",
            "tags": ["limites-fundamentais"],
            "graficoFrente": null,
            "graficoVerso": null
          }
        ],
        "quizzes": [
          {
            "id": "qz-calc1-001",
            "ordem": 0,
            "cardIds": ["crd-calc1-001"],
            "enunciado": "Calcule $\\lim_{x \\to 0} \\frac{\\sin(3x)}{x}$.",
            "alternativas": ["$0$", "$1$", "$3$", "$\\frac{1}{3}$"],
            "correta": 2,
            "explicacao": "Fazendo $u = 3x$, temos $3 \\cdot \\lim_{u \\to 0} \\frac{\\sin u}{u} = 3 \\cdot 1 = 3$.",
            "grafico": null,
            "graficoExplicacao": null
          }
        ]
      }
    ]
  }
}
```

### Campos Obrigatórios e Opcionais (`aponia.material`)

| Campo | Obrigatório | Tipo | Regra de validação |
| --- | --- | --- | --- |
| `format` | Sim | `string` | Exatamente `"aponia.material"` |
| `schemaVersion` | Sim | `number` | Inteiro `1` |
| `sourceId` | Sim | `string` | Não vazio, `[a-z0-9._-]`, até 80 chars |
| `contentVersion` | Sim | `string` | SemVer (ex.: `"1.0.0"`) |
| `minAppVersion` | Não | `string` | Padrão `"0.1.0"` |
| `metadata.title` | Sim | `string` | Não vazio |
| `metadata.description` | Não | `string` | Texto curto para catálogo/prévia |
| `metadata.category` | Não | `string` | Ex.: `"Estatística"`, `"Idiomas"` |
| `metadata.author` | Não | `string` | Nome ou apelido do autor |
| `subject.id` | Sim | `string` | ID permanente da disciplina |
| `subject.nome` | Sim | `string` | Não vazio |
| `subject.nomeCurto` | Não | `string` | Fallback para `subject.nome` |
| `subject.sigla` | Não | `string` | Até 5 alfanuméricos |
| `subject.metaNovosDia` | Não | `number` | Inteiro `1..100` (padrão `10`) |
| `subject.limiteProvacao` | Não | `number` | Inteiro `1..200` (padrão `20`) |
| `subject.modulos` | Sim | `array` | Ao menos 1 módulo |
| `modulos[].id` | Sim | `string` | ID permanente único dentro do material |
| `modulos[].titulo` | Sim | `string` | Não vazio |
| `cards[].id` | Sim | `string` | ID permanente único |
| `cards[].frente` / `verso` | Sim | `string` | Não vazios (suportam Markdown + KaTeX `$...$`/`$$...$$`) |
| `cards[].tags` | Não | `string[]` | Lista de tags |
| `cards[].graficoFrente` / `graficoVerso` | Não | `object \| null` | Gráfico SVG declarativo (`funcao`, `barras`, `histograma`, `boxplot`, `dispersao`, `vetores`, `imagem`) |
| `quizzes[].id` | Sim | `string` | ID permanente único |
| `quizzes[].cardIds` | Não | `string[]` | IDs de cards pré-requisito; `[]` ativa modo sequencial |
| `quizzes[].enunciado` | Sim | `string` | Não vazio |
| `quizzes[].alternativas` | Sim | `string[]` | Entre 2 e 4 strings não vazias |
| `quizzes[].correta` | Sim | `number` | Índice `0 .. alternativas.length - 1` |
| `quizzes[].explicacao` | Não | `string` | Explicação exibida após resposta |

> **Nota:** o pacote `aponia.material` **não** deve conter `nota` pessoal, `acertada`, `fsrsStates`, `revlog` ou credenciais. Caso existam no JSON, o importador ignora esses campos.

---

## 5. Modalidade B — Perfil Compartilhável (`aponia.profile`)

Distribui uma jornada completa de estudos (uma coleção com múltiplas disciplinas, metas diárias, limites de Provação e configurações visuais sugeridas), sempre iniciando com o **progresso do estudante zerado** (Nível 1, 0 orbes, sem histórico FSRS).

### Estrutura JSON

```json
{
  "format": "aponia.profile",
  "schemaVersion": 1,
  "sourceId": "estatistica-fundamentos-demo",
  "contentVersion": "1.0.0",
  "exportedAt": "2026-12-29T14:00:00Z",
  "minAppVersion": "0.1.0",
  "metadata": {
    "title": "Estatística — Fundamentos",
    "description": "Trilha introdutória com Probabilidade e Estatística Descritiva.",
    "category": "Estatística",
    "author": "Comunidade Aponia",
    "language": "pt-BR",
    "license": "CC-BY-4.0",
    "tags": ["estatistica", "probabilidade", "graduacao"]
  },
  "profile": {
    "nome": "Estatística — Fundamentos",
    "sigla": "EST",
    "descricao": "Trilha base com metas equilibradas de revisão e Provação."
  },
  "initialSettings": {
    "tema": "grafite",
    "acento": "padrao"
  },
  "subjects": [
    {
      "sourceId": "estatistica-descritiva-demo",
      "contentVersion": "1.0.0",
      "id": "mat-est-desc",
      "nome": "Estatística Descritiva",
      "nomeCurto": "Descritiva",
      "sigla": "ED",
      "termoWiki": "Estatística descritiva",
      "aliases": ["est desc", "media", "variancia"],
      "metaNovosDia": 10,
      "limiteProvacao": 20,
      "modulos": []
    }
  ]
}
```

### Comportamento de Importação no Aponia
Ao importar um arquivo `aponia.profile`:
- **Criar novo perfil (coleção):** cria uma nova coleção com `nome`/`sigla`/`descricao` do pacote, progresso zerado, importa todas as disciplinas/módulos/cards/questões e configura `metaNovosDia` + `limiteProvacao`.
- **Acrescentar a um perfil existente:** adiciona as disciplinas do pacote à coleção ativa (ou atualiza disciplinas já existentes com o mesmo `sourceId` sem perder o histórico de estudo).

---

## 6. Modalidade C — Backup Pessoal (`versao: 1..3`)

- Gerado exclusivamente em **Exportar perfil completo (.json)** no menu de Perfil ou em **Estatísticas**.
- Inclui FSRS, `revlog`, `quiz_estatisticas`, `quiz_tentativas`, `quiz_ciclo_estado`, `atributo_progresso`, `sessao_orbes_pendentes`, anotações pessoais e preferências.
- **Nunca** deve ser enviado ao `aponia-hub`.
- Ao restaurar um backup pessoal em outro aparelho, a identidade local de sincronização LAN (`sync_device_id`, `sync_pin`, `sync_peers_json`) é preservada.

---

## 7. Catálogo Público do Site (`catalog.json`)

Arquivo consumido pelo site estático do GitHub Pages (desenvolvido no `aponia-hub`) e preparado para consumo direto futuro dentro do aplicativo Aponia.

```json
{
  "format": "aponia.catalog",
  "schemaVersion": 1,
  "generatedAt": "2026-12-29T14:00:00Z",
  "baseUrl": "https://davidcms23.github.io/aponia-hub",
  "categories": ["Matemática", "Estatística", "Idiomas", "Computação"],
  "items": [
    {
      "id": "calculo-1-limites",
      "type": "material",
      "name": "Cálculo I — Limites e Continuidade",
      "description": "Limites fundamentais, propriedades algébricas e indeterminações.",
      "category": "Matemática",
      "author": "Comunidade Aponia",
      "version": "1.0.0",
      "updatedAt": "2026-12-29",
      "cardsCount": 3,
      "quizzesCount": 4,
      "subjects": [
        {
          "nome": "Cálculo I — Limites",
          "sigla": "C1",
          "modules": ["Noção Intuitiva e Limites Fundamentais"]
        }
      ],
      "minAppVersion": "0.1.0",
      "downloadUrl": "materials/calculo-1-limites/material.json",
      "tags": ["calculo", "limites"]
    }
  ]
}
```

### Regras para o Site (`aponia-hub`)
- Cada item em `items[]` deve ter `type` igual a `"material"` ou `"profile"`.
- `downloadUrl` deve ser relativa à raiz do Hub (ex.: `"materials/calculo-1-limites/material.json"`).
- O site deve oferecer botão **Baixar JSON** com atributo `download` (ex.: `calculo-1-limites.aponia.json` ou `.json`) para facilitar a importação no navegador do Android.
- Exibir claramente: categoria, autor, versão, contagem de cards e questões, disciplinas/módulos incluídos e versão mínima compatível do Aponia (`minAppVersion`).

---

## 8. Manifesto OTA (`ota/manifest.json` + `ota/manifest.sig`)

```json
{
  "format": "aponia.ota",
  "schemaVersion": 1,
  "webVersion": "2026.12.29.1",
  "nativeApiVersion": 1,
  "minAppVersion": "0.1.0",
  "bundleUrl": "https://davidcms23.github.io/aponia-hub/ota/bundles/ui-2026.12.29.1.zip",
  "sha256": "<hex-sha256-64-chars>",
  "sizeBytes": 148200,
  "releasedAt": "2026-12-29T14:00:00Z",
  "notes": "Ajustes visuais no radar e prompts de ajuda da IA."
}
```

- `ota/manifest.sig` contém a assinatura **Ed25519** em base64 (64 bytes raw) sobre os bytes exatos de `ota/manifest.json`.
- A chave privada (`~/.local/share/aponia-signing/aponia-ota-ed25519.pem`, permissão `600`) **nunca** é commitada em nenhum repositório.
- O script [ota-publish-bundle.sh](../scripts/ota-publish-bundle.sh) automatiza a auditoria UI, varredura de segurança (bloqueando chaves, backups e tokens), empacotamento determinístico de `ui/`, cálculo de SHA-256 e assinatura Ed25519:
  ```bash
  ./scripts/ota-publish-bundle.sh --version 2026.12.29.1 --out ../aponia-hub/ota --notes "Ajuste no radar e IA"
  ```
- O aplicativo só baixa e agenda o bundle se:
  1. Assinatura Ed25519 válida (`verify_strict`) contra a chave pública embutida no binário Rust.
  2. `nativeApiVersion` igual à versão nativa compilada no APK (`NATIVE_API_VERSION = 1`).
  3. `webVersion` diferente da versão ativa e não listada em `failedVersions`.
  4. `sha256` e `sizeBytes` do `.zip` baixado idênticos aos declarados no manifesto assinado, sem path traversal ou symlinks.
- **Ativação, isolamento e rollback:** o pacote é servido via `on_web_resource_request` no protocolo nativo do Tauri (`http://tauri.localhost` no Android, `tauri://localhost` no Linux) sem abrir servidor `localhost`, preservando IPC, CSP e `localStorage`. A troca de slot só ocorre no reinício seguinte, com watchdog de rollback automático se o boot não confirmar e rollback manual disponível no menu de Perfil.
- **Compatibilidade Google Play:** o subsistema OTA fica atrás da feature Cargo `ota-github` (habilitada por padrão). Para builds destinados à Google Play, compile com `--no-default-features` para remover completamente a camada de download OTA.

---

## 9. Checklist de Segurança Antes de Publicar no `aponia-hub`

Antes de qualquer `git push` no repositório público `aponia-hub`:
- [ ] Nenhum arquivo `.db`, `.db-wal`, `.jks`, `.key`, `.pem`, `.env` ou `aponia-backup-*.json`.
- [ ] Nenhum token, PIN de sincronização ou `sync_device_id`.
- [ ] Nenhuma anotação pessoal do estudante (`nota`) nos materiais/perfis.
- [ ] Apenas conteúdos autorais, fictícios ou com licença compatível para distribuição pública.
- [ ] Conferência de integridade: todos os `cardIds` referenciam `id`s válidos dentro do módulo e todas as `correta` estão dentro de `0..alternativas.length - 1`.

---

## 10. Acervo para testes

- [Catálogo público](../catalog.json)
- [Resumo das Distribuições](../materials/resumo-das-distribuicoes/material.json)
- [4000Words](../materials/4000-words/material.json)
- [Tutoria](../profiles/tutoria/profile.json)

Para reproduzir o perfil, execute na raiz do Hub
`python3 scripts/export_tutoria.py ../projeto-tutoria/data > /tmp/tutoria.json`.
Confira o diff, as permissões de distribuição e as versões antes de substituir o pacote.
