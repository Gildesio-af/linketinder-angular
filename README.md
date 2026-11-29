# Linketinder — Frontend Angular

Aplicação web que conecta candidatos e empresas por meio de vagas, competências, curtidas e matches. Este repositório contém o frontend; os dados e as regras de negócio são fornecidos por uma API HTTP externa.

O projeto também tem finalidade educacional: utiliza recursos nativos do Angular e organização por funcionalidade para facilitar a compreensão e a evolução do código.

## Funcionalidades

### Candidatos

- Cadastro e autenticação.
- Consulta e edição do perfil, endereço e competências.
- Consulta de vagas e registro ou remoção de curtidas.
- Visualização de matches com detalhes da vaga e da empresa.

### Empresas

- Cadastro e autenticação.
- Consulta, edição e exclusão do perfil.
- Criação, edição e exclusão de vagas, com associação de competências.
- Consulta de candidatos e registro ou remoção de curtidas.
- Gráfico de quantidade de candidatos por competências relacionadas às vagas da empresa.
- Visualização de matches.

### Acesso

As áreas internas são protegidas por guards de autenticação e role. Login e cadastros são públicos.

## Tecnologias

| Tecnologia | Versão declarada | Uso |
| --- | --- | --- |
| Angular e Angular CLI | 22.3 | Componentes standalone, rotas e comunicação HTTP |
| TypeScript | 6.0 | Tipagem da aplicação e dos contratos HTTP |
| RxJS | 7.8 | Fluxos assíncronos e composição de requisições |
| Chart.js | 4.6 | Gráficos de competências |
| Vitest | 5 | Testes automatizados |
| jsdom | 31 | Ambiente DOM para testes |

As versões exatas das dependências estão no [package-lock.json](./linkentider/package-lock.json).

## Pré-requisitos

- Node.js compatível com o Angular CLI instalado: mínimo de **22.22.3** na linha 22, **24.15.0** na linha 24 ou **26.0.0** na linha 26.
- npm; o projeto declara **11.16.0** em [package.json](./linkentider/package.json).
- Backend disponível, com os endpoints consumidos pelos serviços do frontend.

Verifique as versões do ambiente:

```bash
node --version
npm --version
```

## Instalação e execução

A partir da raiz do repositório, entre na pasta da aplicação e instale as dependências:

```bash
cd linkentider
npm ci
```

Configure a URL da API conforme a seção seguinte e inicie o servidor:

```bash
npm start
```

Acesse [http://localhost:4200](http://localhost:4200). A rota inicial redireciona para o login, e alterações no código são recarregadas automaticamente.

Para experimentar os fluxos, cadastre um candidato ou uma empresa e faça login com essa conta. As operações dependem do backend em execução.

## Configuração da API

Em desenvolvimento, a URL base está em [environment.development.ts](./linkentider/src/environments/environment.development.ts):

```ts
export const environment = {
  apiUrl: 'http://localhost:8080',
};
```

O servidor precisa aceitar requisições da origem `http://localhost:4200` quando frontend e API estiverem em origens diferentes, incluindo o header `Authorization` nas chamadas autenticadas.

Os serviços consomem recursos sob caminhos como `/core/auth/login`, `/core/candidates`, `/core/companies`, `/core/jobs`, `/core/matches` e `/skill/skills`. Os contratos utilizados ficam nos modelos e serviços de cada feature; o backend não está incluído neste frontend.

### Ambientes e publicação

O [angular.json](./linkentider/angular.json) substitui [environment.ts](./linkentider/src/environments/environment.ts) pela configuração de desenvolvimento ao executar `npm start`.

Na configuração padrão de produção, `apiUrl` está vazio, fazendo com que os serviços que importam o ambiente padrão usem caminhos relativos à origem do site. Configure a URL de produção ou um proxy no servidor conforme a infraestrutura utilizada.

**Particularidade atual:** o [AuthApi](./linkentider/src/app/features/auth/data-access/auth-api.ts) importa diretamente o ambiente de desenvolvimento. Portanto, o login continua apontando para `http://localhost:8080` mesmo no build de produção. Essa configuração precisa ser alinhada antes de publicar em outro ambiente.

Os arquivos de ambiente são incluídos no código entregue ao navegador. Não coloque segredos ou chaves privadas neles.

## Rotas

| Rota | Acesso | Página |
| --- | --- | --- |
| `/login` | Público | Login |
| `/candidates/registration` | Público | Cadastro de candidato |
| `/companies/registration` | Público | Cadastro de empresa |
| `/candidates/profile` | `ROLE_CANDIDATE` | Perfil do candidato |
| `/candidates/jobs` | `ROLE_CANDIDATE` | Vagas disponíveis |
| `/candidates/matches` | `ROLE_CANDIDATE` | Matches do candidato |
| `/companies/profile` | `ROLE_COMPANY` | Perfil da empresa |
| `/companies/candidates` | `ROLE_COMPANY` | Consulta de candidatos |
| `/companies/:companyId/candidates` | `ROLE_COMPANY` | Consulta de candidatos no contexto da empresa |
| `/companies/jobs` | `ROLE_COMPANY` | Vagas da empresa |
| `/companies/jobs/create` | `ROLE_COMPANY` | Cadastro de vaga |
| `/companies/matches` | `ROLE_COMPANY` | Matches da empresa |

As rotas `/candidates` e `/companies` redirecionam para vagas e candidatos, respectivamente. As áreas são carregadas por lazy loading.

## Autenticação e autorização

O login envia as credenciais para `POST /core/auth/login` e espera uma resposta com `token`. O frontend lê as claims `sub` (identificador do usuário), `role` e, quando presente, `exp` (expiração em segundos).

O [AuthSession](./linkentider/src/app/core/auth/auth-session.ts) mantém o estado da sessão com signals e armazena o token em `sessionStorage`, na chave `auth_token`. Os serviços enviam o token no header `Authorization: Bearer <token>` das requisições protegidas.

O [guard de role](./linkentider/src/app/core/guards/role.guard.ts) verifica a entrada nas áreas e a navegação entre páginas filhas:

- Sessão ausente, token ilegível ou expirado: limpa a sessão e redireciona para `/login`.
- Role de outra área: redireciona o usuário para a área correspondente à sua role.
- Role desconhecida: limpa a sessão e redireciona para `/login`.

A leitura do token no navegador não valida sua assinatura. O backend precisa validar o token, a role e as permissões sobre cada recurso, inclusive os IDs recebidos nas URLs.

O uso atual de `sessionStorage` permite acesso ao token por JavaScript e o expõe em caso de XSS. Não armazene senhas no navegador; uma eventual migração para cookies `HttpOnly` depende de alinhamento com o contrato do backend.

## Organização do código

A aplicação Angular fica na pasta `linkentider/`. A estrutura abaixo é relativa a ela:

```text
src/
├── app/
│   ├── core/
│   │   ├── auth/          # Sessão e leitura do token
│   │   └── guards/        # Controle de navegação por role
│   ├── features/
│   │   ├── addresses/
│   │   ├── auth/
│   │   ├── candidates/
│   │   ├── companies/
│   │   ├── jobs/
│   │   ├── matches/
│   │   └── skills/
│   ├── shared/            # Tipos e estilos compartilhados
│   ├── app.config.ts      # Providers da aplicação
│   └── app.routes.ts      # Rotas principais
├── environments/          # Configuração da API
└── styles.css             # Estilos globais
public/                    # Assets estáticos
```

Dentro de cada feature, `pages` coordena as telas, `components` contém partes da interface, `data-access` reúne os serviços HTTP e `models` define os tipos e DTOs. Algumas features também possuem layouts e rotas próprias.

Os componentes usam signals para estado local, Reactive Forms para formulários e Observables para requisições HTTP. O backend é a fonte de verdade dos dados.

## Comandos

Execute os comandos abaixo dentro da pasta `linkentider/`:

| Comando | Finalidade |
| --- | --- |
| `npm start` | Iniciar o servidor de desenvolvimento |
| `npm run build` | Gerar o build de produção |
| `npm run watch` | Recompilar o build de desenvolvimento ao alterar arquivos |
| `npm test` | Executar testes em modo interativo |
| `npm test -- --watch=false` | Executar testes uma vez |
| `npx tsc --noEmit -p tsconfig.app.json` | Verificar os tipos da aplicação |
| `npx tsc --noEmit -p tsconfig.spec.json` | Verificar os tipos dos testes |

O build gera arquivos em `dist/linkentider/`, com os arquivos do navegador em `dist/linkentider/browser/`. Para hospedar a aplicação, configure o servidor para retornar `index.html` nas rotas do frontend, permitindo abrir URLs internas diretamente.

## Testes

O projeto utiliza Vitest com as ferramentas de teste do Angular. Há testes para serviços HTTP, componentes, sessão, leitura de tokens e guards de rotas. Testes HTTP utilizam respostas simuladas, sem depender de um backend real.

Antes de enviar alterações, execute a verificação de tipos, os testes relacionados e o build. Alterações visuais também devem ser verificadas em diferentes tamanhos de tela e quanto à acessibilidade.

Não há runner de testes ponta a ponta ou script de lint configurado atualmente.

## Solução de problemas

- **Angular CLI recusa iniciar:** confira a versão do Node.js. A versão 22.22.1, por exemplo, está abaixo do mínimo exigido.
- **Falha ao conectar à API:** confira `apiUrl`, disponibilidade do backend e configuração de CORS.
- **Redirecionamento para o login:** verifique a sessão e a validade do token; autentique-se novamente quando necessário.
- **Redirecionamento para outra área:** a conta autenticada tem uma role diferente da exigida pela rota.
- **Erro ao atualizar uma URL interna em produção:** configure o fallback para `index.html` no servidor de hospedagem.

## Desenvolvimento

Consulte o [AGENTS.md](./linkentider/AGENTS.md) para as convenções de arquitetura, integração HTTP, acessibilidade e evolução incremental adotadas neste repositório.
