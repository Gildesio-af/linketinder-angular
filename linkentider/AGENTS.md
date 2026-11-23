You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## Objetivo do projeto

Este repositório contém o frontend Angular do Linketinder. A aplicação deve consumir um backend por API HTTP para autenticação, cadastros, vagas, convites, curtidas e matches.

O projeto também tem objetivo educacional. Toda alteração deve favorecer código claro, conceitos nativos do Angular e uma evolução incremental que permita entender as decisões tomadas.

## Princípios de trabalho

- Use Angular com componentes standalone e TypeScript em modo estrito.
- Organize o código por funcionalidade de negócio, não apenas por tipo de arquivo.
- Prefira recursos nativos do Angular antes de adicionar bibliotecas externas.
- Mantenha componentes pequenos, com uma responsabilidade bem definida.
- Não crie abstrações antes de existir uma necessidade real de reutilização.
- Ao implementar algo novo, explique brevemente o conceito Angular utilizado e a razão da escolha.
- Preserve o estilo visual existente sempre que ele ainda fizer sentido.
- Não altere contratos do backend por suposição. Confirme o formato dos endpoints, DTOs, erros e autenticação.

## Estrutura esperada

```text
src/
├── app/
│   ├── core/
│   │   ├── auth/
│   │   ├── guards/
│   │   ├── interceptors/
│   │   ├── layout/
│   │   └── services/
│   ├── shared/
│   │   ├── components/
│   │   ├── models/
│   │   ├── pipes/
│   │   ├── directives/
│   │   └── ui/
│   ├── features/
│   │   ├── auth/
│   │   ├── candidates/
│   │   ├── companies/
│   │   ├── jobs/
│   │   ├── matches/
│   │   └── recruiters/
│   ├── app.component.ts
│   ├── app.config.ts
│   └── app.routes.ts
├── assets/
├── environments/
└── styles.css
```

Cada feature pode conter somente as pastas de que realmente precisa:

```text
features/jobs/
├── components/
├── data-access/
│   ├── jobs-api.service.ts
│   └── jobs.store.ts
├── models/
├── pages/
└── jobs.routes.ts
```

### Responsabilidade das áreas

- `core`: recursos únicos da aplicação, como autenticação, interceptors, guards e layout principal.
- `shared`: componentes visuais, pipes, diretivas e tipos reutilizados por mais de uma feature.
- `features`: funcionalidades do domínio, como vagas, candidatos e recrutadores.
- `pages`: componentes associados a uma rota e responsáveis por coordenar a tela.
- `components`: partes menores e reutilizáveis da interface.
- `data-access`: comunicação HTTP e estado da feature.
- `models`: interfaces, tipos e DTOs relacionados à feature.

Não coloque tudo em `shared`. Um elemento usado apenas em vagas deve permanecer dentro de `features/jobs`.

## Integração com o backend

- Use `HttpClient` para acessar a API.
- Defina a URL base da API nos arquivos de ambiente, sem espalhar URLs pelos serviços.
- Nunca coloque segredos, senhas ou chaves privadas nos arquivos de ambiente do frontend.
- Crie serviços de API focados no recurso acessado, como `JobsApiService`, `CandidatesApiService` e `AuthApiService`.
- Tipifique requests e responses. Evite `any`.
- Quando o formato da API for diferente do modelo usado na tela, mantenha DTOs e faça a conversão explicitamente.
- Centralize comportamentos transversais, como autenticação e tratamento técnico de erros, em interceptors.
- Trate erros de negócio próximos à página ou formulário que consegue dar uma mensagem útil ao usuário.
- Não faça chamadas HTTP diretamente no template ou em componentes visuais reutilizáveis.
- Cancele ou substitua requisições obsoletas quando necessário, usando recursos do RxJS como `switchMap`.
- Não use subscribe dentro de subscribe.

Exemplo de separação:

```ts
export interface JobResponseDto {
  id: string;
  name: string;
  description: string;
  city: string;
}

@Injectable({ providedIn: 'root' })
export class JobsApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  list(): Observable<JobResponseDto[]> {
    return this.http.get<JobResponseDto[]>(`${this.apiUrl}/jobs`);
  }
}
```

## Estado e armazenamento no navegador

O backend é a fonte de verdade para candidatos, empresas, recrutadores, vagas, convites, curtidas e matches.

Não use `localStorage` como banco de dados da aplicação. Não persista nele listas de usuários, vagas, matches, senhas ou regras de autorização.

O armazenamento do navegador pode ser usado apenas para dados apropriados, por exemplo:

- preferência de tema;
- filtros não sensíveis;
- consentimentos;
- cache descartável, quando houver uma estratégia clara de expiração e invalidação.

Para autenticação, prefira cookie seguro, `HttpOnly` e `SameSite`, gerenciado pelo backend. Se o contrato existente exigir token no frontend, documente os riscos e nunca armazene senha ou dados sensíveis. Guards melhoram a navegação, mas a autorização real deve sempre ser validada pelo backend.

## Componentes e templates

- Use componentes standalone.
- Use `input()` e `output()` ou `@Input` e `@Output` de forma consistente com a versão adotada no projeto.
- Use `@if`, `@for` e `@switch` quando disponíveis na versão do Angular instalada.
- Em listas, sempre defina uma expressão de `track` estável.
- Componentes de página coordenam dados; componentes visuais recebem dados e emitem eventos.
- Não acesse o DOM com `document.getElementById`. Use binding, signals, formulários, referências de template ou APIs do Angular.
- Evite lógica complexa no HTML. Mova transformações relevantes para TypeScript, pipes ou selectors.
- Use HTML semântico e mantenha navegação por teclado, labels, textos alternativos e estados de foco.

## Formulários

- Prefira Reactive Forms para login, cadastro e edição de entidades.
- Centralize validações reutilizáveis em validators próprios.
- Exiba mensagens de validação específicas e somente depois de interação apropriada com o campo.
- Desabilite o envio enquanto o formulário for inválido ou estiver processando.
- Validação no frontend melhora a experiência, mas nunca substitui validação no backend.

## Estado reativo

- Para estado local simples, use signals.
- Para requisições e fluxos assíncronos, use `Observable` e operadores RxJS.
- Converta entre signals e observables somente quando houver benefício claro.
- Antes de introduzir uma biblioteca de estado global, verifique se um serviço de feature com signals é suficiente.
- Represente explicitamente estados de carregamento, sucesso, vazio e erro.

## Rotas e carregamento

- Separe as rotas por feature.
- Use lazy loading para páginas e áreas da aplicação quando apropriado.
- Use guards para experiência de navegação e controle de acesso visual.
- Não confie no guard como mecanismo de segurança; o backend deve validar todas as permissões.
- Use resolvers somente quando a tela realmente não puder ser exibida antes dos dados.

## Estilos e assets

- Mantenha tokens globais de cor, tipografia e espaçamento em `src/styles.css` ou em arquivos globais importados por ele.
- Mantenha estilos específicos junto do componente correspondente.
- Reaproveite as variáveis CSS, fontes, ícones e identidade visual existentes.
- Transforme estruturas repetidas em componentes, como cartão de vaga, cartão de candidato, badge de status, botão e campo de formulário.
- Evite classes globais que dependam da estrutura interna de uma página.
- Use os assets por caminhos a partir de `assets/`.
- Preserve responsividade e acessibilidade ao migrar as telas existentes.

## Modelos, DTOs e domínio

- Não use uma única interface gigante para todos os tipos de usuário.
- Separe modelos de candidato, empresa, recrutador, vaga, convite e match.
- Não inclua senha em modelos retornados ou mantidos pelo frontend.
- Diferencie modelos de formulário, DTOs da API e modelos de apresentação quando suas responsabilidades forem diferentes.
- Use nomes que representem o contrato real do backend.
- Evite IDs derivados de CPF, CNPJ, e-mail ou nome. Utilize os identificadores fornecidos pelo backend.

## Autenticação e segurança

- Nunca registre senha, token ou informação pessoal sensível no console.
- Não armazene senhas no frontend.
- Não monte autorização apenas ocultando botões.
- Não use HTML não confiável com `innerHTML`.
- Mantenha proteção contra CORS, CSRF e autorização alinhada ao contrato do backend.
- Limpe o estado de sessão da aplicação ao sair.
- Exiba mensagens de autenticação úteis sem revelar se uma conta específica existe, quando isso for relevante para segurança.

## Convenções de código

- Use nomes de arquivo em `kebab-case`.
- Use PascalCase para classes e interfaces e camelCase para funções e variáveis.
- Sufixe serviços de API com `ApiService` quando isso ajudar a distingui-los de serviços de estado.
- Use `readonly` para dependências e propriedades que não devem ser reatribuídas.
- Prefira `inject()` ou injeção pelo construtor de forma consistente no projeto.
- Mantenha funções curtas e com nomes que expressem intenção.
- Não deixe código JavaScript compilado, arquivos `.map` ou artefatos de build dentro de `src`.
- Não silencie erros de TypeScript sem justificar.

## Testes e validação

Para cada mudança:

1. Execute a verificação de tipos e o build.
2. Execute os testes relacionados à funcionalidade alterada.
3. Verifique estados de carregamento, erro, vazio e sucesso quando houver chamadas HTTP.
4. Verifique o comportamento responsivo das telas afetadas.
5. Confira o console do navegador para erros inesperados.

Prioridades de teste:

- validators e funções puras;
- serviços que convertem DTOs;
- componentes com interação relevante;
- guards e interceptors;
- fluxos críticos, como login, cadastro, candidatura, convite e match.

Nos testes HTTP, use as ferramentas de teste do Angular e não dependa de um backend real. Testes ponta a ponta podem usar um ambiente próprio de integração.

## Processo para implementar uma feature

1. Entenda o caso de uso e o contrato do endpoint.
2. Defina os tipos de request e response.
3. Implemente e teste o serviço de API.
4. Modele o estado de carregamento, sucesso, vazio e erro.
5. Crie a página que coordena o caso de uso.
6. Extraia componentes visuais somente quando houver responsabilidade ou reutilização clara.
7. Adicione validações, acessibilidade e feedback ao usuário.
8. Teste a integração e execute o build.
9. Explique quais conceitos Angular foram aplicados.

## Migração do frontend anterior

- Migre uma feature por vez, começando por uma tela pequena e seu fluxo completo.
- Reaproveite CSS e assets, mas converta manipulação manual do DOM para bindings e componentes Angular.
- Substitua gradualmente serviços baseados em `localStorage` por serviços que consomem endpoints reais.
- Não copie arquivos JavaScript gerados nem source maps para o projeto Angular.
- Não reproduza regras de negócio do backend no frontend; mantenha apenas validações de experiência do usuário.
- Durante a migração, registre dependências temporárias e remova implementações locais assim que o endpoint correspondente estiver disponível.

## Orientação educacional para agentes

Ao modificar este projeto:

- apresente primeiro o resultado da alteração;
- indique os arquivos principais modificados;
- explique de forma curta os conceitos Angular envolvidos;
- destaque decisões que tenham alternativas relevantes;
- não esconda complexidade importante atrás de abstrações desnecessárias;
- deixe sugestões futuras separadas da implementação solicitada;
- evite reestruturar áreas não relacionadas sem necessidade.

O objetivo não é apenas fazer a aplicação funcionar, mas permitir que o autor consiga compreender, manter e evoluir o código.


## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection
