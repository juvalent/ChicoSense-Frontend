# 🌱 ChicoSense — Frontend

> Tecnologia, inteligência artificial e Internet das Coisas aplicadas ao monitoramento da cadeia logística de produtos agrícolas.

## 📖 Sobre o projeto

O ChicoSense é uma plataforma de monitoramento inteligente desenvolvida para auxiliar no acompanhamento das condições ambientais durante o transporte de produtos agrícolas.

A solução integra sensores IoT, inteligência artificial e gerenciamento logístico, permitindo acompanhar viagens, cargas, condições ambientais e possíveis riscos relacionados à conservação dos produtos.

O objetivo é contribuir para a redução de perdas, melhorar a rastreabilidade e auxiliar na tomada de decisões operacionais.

## 🌐 Aplicação

- **Frontend:** https://chico-sense-frontend.vercel.app
- **Backend:** https://chico-sense-back.onrender.com
- **Documentação da API:** https://chico-sense-back.onrender.com/docs

## 🛠️ Tecnologias utilizadas

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?style=for-the-badge&logo=git&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

- React
- JavaScript
- Vite
- CSS
- Axios
- React Router DOM
- Recharts
- Lucide React
- REST API
- ThingSpeak
- Vercel

## 🚀 Funcionalidades

### Dashboard

- Indicadores operacionais.
- Acompanhamento de viagens em andamento.
- Visualização de cargas monitoradas.
- Indicadores de sessões ativas e alertas.
- Gráficos de temperatura e umidade.
- Atualização periódica das medições IoT.

### Gestão de viagens

- Cadastro e acompanhamento de viagens.
- Associação de veículos e motoristas.
- Gerenciamento de origem e destino.
- Previsão de chegada.
- Controle do ciclo operacional das viagens.

### Gestão de cargas

- Cadastro e consulta de cargas.
- Associação de cargas às viagens.
- Gerenciamento de produtos e caixas.
- Acompanhamento das condições operacionais.
- Consulta paginada de registros.

### Gestão de frota

- Cadastro e edição de veículos.
- Cadastro e edição de motoristas.
- Consulta de registros.
- Controle de acesso conforme o perfil do usuário.

### Monitoramento IoT

- Integração com a plataforma ThingSpeak.
- Consulta de medições reais dos sensores.
- Monitoramento de temperatura e umidade.
- Acompanhamento de sessões de monitoramento.
- Sincronização de leituras.
- Comparação entre condições ambientais e do produto, quando disponíveis.

### Inteligência artificial

A Central de Inteligência Artificial utiliza os serviços disponibilizados pelo backend para identificar possíveis anomalias nas condições ambientais.

- Consulta do status do modelo.
- Detecção de anomalias ambientais.
- Análise de medições personalizadas.
- Análise de dados reais provenientes do ThingSpeak.
- Visualização dos fatores analisados.
- Apresentação de indicadores de risco.
- Visualização de gráficos e resultados.
- Atualização periódica das informações.

O modelo de detecção de anomalias utiliza o algoritmo
**Isolation Forest**, executado no backend da aplicação.

### Análises de etileno

- Seleção de viagens, cargas e sessões.
- Acompanhamento de análises relacionadas ao etileno.
- Estimativas científicas relacionadas às condições dos produtos.
- Apoio ao monitoramento da conservação agrícola.

### Alertas e monitoramento preventivo

- Consulta de alertas operacionais.
- Identificação de condições ambientais inadequadas.
- Avaliação preventiva de riscos.
- Gerenciamento de decisões relacionadas aos alertas.
- Autorização humana para intervenções virtuais.

### Administração

- Gerenciamento de empresas.
- Gerenciamento de usuários.
- Gerenciamento de vínculos empresariais.
- Gerenciamento de produtos.
- Controle de permissões.

### Histórico e configurações

- Consulta de registros históricos.
- Visualização de informações operacionais.
- Configurações da aplicação.
- Gerenciamento das informações do usuário.

## 🔐 Autenticação e controle de acesso

A aplicação utiliza autenticação baseada em token e controle de
acesso conforme as permissões disponibilizadas pelo backend.

| Perfil | Responsabilidade |
|--------|------------------|
| ADMIN | Administração e gerenciamento da plataforma |
| GESTOR | Gestão das operações autorizadas |
| OPERADOR | Execução das operações permitidas |
| CONSULTA | Visualização das informações autorizadas |

As permissões também consideram os vínculos empresariais e o
contexto operacional do usuário.

A autorização definitiva das operações é realizada pelo backend.

## 🏗️ Arquitetura da solução

```mermaid
flowchart TD
    U[Usuário] --> F[Frontend React]
    F --> A[API REST - Backend]

    A --> B[(Banco de Dados)]
    A --> I[Serviços de Inteligência Artificial]
    A --> T[ThingSpeak]

    S[Sensores IoT] --> T
    I --> M[Modelo Isolation Forest]

    B --> A
    M --> I

    A --> F
    F --> D[Dashboard e Monitoramento]
    F --> L[Gestão Logística]
    F --> C[Central de Inteligência Artificial]
```

### Fluxo de funcionamento

1. Os sensores coletam informações ambientais.
2. As medições são disponibilizadas no ThingSpeak.
3. O backend consulta e processa os dados.
4. Os serviços de IA analisam as condições ambientais.
5. O frontend consome os endpoints da API.
6. Os resultados são apresentados por meio de indicadores,
   gráficos, alertas e interfaces operacionais.

## 📂 Estrutura do projeto

Estrutura simplificada dos principais diretórios:

```text
ChicoSense-Frontend/
├── public/
├── src/
│   ├── components/
│   │   ├── Cards/
│   │   ├── Charts/
│   │   ├── Header/
│   │   ├── Logistics/
│   │   └── UI/
│   ├── hooks/
│   ├── pages/
│   │   ├── Administracao/
│   │   ├── Alertas/
│   │   ├── Cargas/
│   │   ├── ChicoSenseIA/
│   │   ├── Configuracoes/
│   │   ├── Dashboard/
│   │   ├── Frota/
│   │   ├── Historico/
│   │   ├── Monitoramento/
│   │   └── Viagens/
│   └── services/
│       ├── api.js
│       ├── alertaService.js
│       ├── cargaService.js
│       ├── inteligenciaService.js
│       ├── logisticsService.js
│       ├── monitoramentoService.js
│       ├── sensorService.js
│       └── viagemService.js
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

### Responsabilidades

| Diretório | Responsabilidade |
|-----------|------------------|
| components | Componentes reutilizáveis da interface |
| pages | Páginas e funcionalidades da aplicação |
| hooks | Gerenciamento de estados e lógicas reutilizáveis |
| services | Comunicação com a API REST |
| public | Recursos públicos da aplicação |

## 🔌 Integração com a API

A comunicação com o backend é centralizada no serviço Axios,
localizado em `src/services/api.js`.

A aplicação utiliza serviços específicos para separar as
responsabilidades de cada domínio.

### Autenticação

| Método | Endpoint |
|--------|----------|
| POST | `/api/v1/auth/login` |

### Inteligência artificial

| Método | Endpoint | Finalidade |
|--------|----------|------------|
| GET | `/api/v1/ia/status` | Consultar o status do modelo |
| GET | `/api/v1/ia/historico` | Consultar análises anteriores |
| POST | `/api/v1/ia/analisar` | Analisar medições personalizadas |
| GET | `/api/v1/ia/thingspeak` | Analisar medições reais |

### Internet das Coisas

| Método | Endpoint |
|--------|----------|
| GET | `/api/v1/integracoes/thingspeak/feeds` |
| GET | `/api/v1/integracoes/thingspeak/ultima-leitura` |
| GET | `/api/v1/integracoes/thingspeak/status` |
| POST | `/api/v1/integracoes/thingspeak/sincronizar` |

### Operações logísticas

| Método | Endpoint |
|--------|----------|
| GET | `/api/v1/viagens` |
| POST | `/api/v1/viagens` |
| GET | `/api/v1/monitoramento/resumo` |

A documentação completa dos endpoints, parâmetros e permissões
deve ser consultada no Swagger do backend.

## 🧠 Organização dos componentes de IA

```text
components/
├── Cards/
│   ├── CentralInteligenciaIA.jsx
│   ├── CentralInteligenciaIA.css
│   ├── FatoresAnalisadosIA.jsx
│   ├── FatoresAnalisadosIA.css
│   ├── MedicoesPersonalizadas.jsx
│   ├── MedicoesPersonalizadas.css
│   ├── MonitoramentoInteligente.jsx
│   ├── MonitoramentoInteligente.css
│   ├── MonitoramentoThingSpeak.jsx
│   └── MonitoramentoThingSpeak.css
└── Charts/
    ├── GraficoMedicoesIA.jsx
    └── GraficoMedicoesIA.css
```

A separação dos componentes permite maior organização,
reutilização e manutenção das funcionalidades relacionadas
à inteligência artificial.

## ⚙️ Executando o projeto localmente

### Pré-requisitos

- Node.js compatível com a versão do Vite utilizada.
- npm.
- Git.
- Acesso ao backend da aplicação.

### 1. Clonar o repositório

```bash
git clone https://github.com/juvalent/ChicoSense-Frontend.git
```

### 2. Acessar o diretório

```bash
cd ChicoSense-Frontend
```

### 3. Instalar as dependências

```bash
npm ci
```

### 4. Configurar as variáveis de ambiente

Crie um arquivo `.env` na raiz do projeto:

```env
VITE_API_URL=https://chico-sense-back.onrender.com
```

A URL deve ser configurada sem o sufixo `/api/v1`, pois os
serviços já utilizam os caminhos completos dos endpoints.

Não inclua credenciais ou informações sensíveis no arquivo.

### 5. Executar a aplicação

```bash
npm run dev
```

A aplicação estará disponível, por padrão, em:

```text
http://localhost:5173
```

## 📦 Build de produção

Para gerar a versão otimizada da aplicação:

```bash
npm run build
```

Os arquivos serão disponibilizados no diretório `dist/`.

Para visualizar o build localmente:

```bash
npm run preview
```

## ☁️ Deploy

A aplicação frontend utiliza a Vercel como plataforma de
hospedagem.

| Configuração | Valor |
|--------------|-------|
| Framework | Vite |
| Build Command | npm run build |
| Output Directory | dist |
| Production Branch | main |
| Variável de ambiente | VITE_API_URL |

O backend está hospedado no Render.

## 🌿 Versionamento

O projeto utiliza Git e GitHub para controle de versão.

| Branch | Finalidade |
|--------|------------|
| main | Versão consolidada para produção |
| develop | Branch de desenvolvimento |
| feature-* | Desenvolvimento de funcionalidades |
| fix/* | Correções e melhorias |
| teste/* | Validação de integrações |

### Padrão de commits

```text
feat: adiciona uma funcionalidade
fix: corrige um problema
refactor: reorganiza o código
style: realiza ajustes visuais
docs: atualiza a documentação
test: adiciona ou atualiza testes
merge: consolida integrações
```

### Fluxo de desenvolvimento

```mermaid
flowchart LR
    A[Feature ou Fix] --> B[Implementação]
    B --> C[Testes locais]
    C --> D[Build]
    D --> E[Integração]
    E --> F[Main]
    F --> G[Deploy Vercel]
```

## 📈 Boas práticas adotadas

- Componentização da interface.
- Separação de responsabilidades.
- Centralização das requisições HTTP.
- Reutilização de hooks e serviços.
- Controle de acesso por perfil.
- Tratamento de erros nas requisições.
- Estados de carregamento e ausência de dados.
- Paginação incremental de registros.
- Carregamento de páginas sob demanda.
- Atualização periódica de informações IoT.
- Versionamento de funcionalidades.
- Validação do build antes da publicação.

## 🧪 Validação das funcionalidades

- [x] Autenticação e identificação de perfil.
- [x] Dashboard com medições IoT.
- [x] Gráficos de temperatura e umidade.
- [x] Consulta do status do modelo de IA.
- [x] Detecção de anomalias ambientais.
- [x] Análise de medições personalizadas.
- [x] Monitoramento inteligente.
- [x] Gestão de viagens e cargas.
- [x] Gestão de frota e administração.
- [x] Monitoramento por sessão.
- [x] Análises de etileno.
- [x] Alertas e histórico.
- [x] Build de produção.

## 🔮 Melhorias futuras

- Aprimoramento da responsividade das interfaces.
- Padronização visual dos componentes.
- Refinamento das análises de etileno.
- Ampliação dos testes automatizados.
- Revisão das dependências e vulnerabilidades.
- Validação contínua das permissões de acesso.
- Evolução dos indicadores preditivos.
- Otimização contínua do desempenho.

## 👥 Equipe

Projeto desenvolvido colaborativamente por uma equipe
multidisciplinar, envolvendo desenvolvimento frontend,
backend, inteligência artificial e Internet das Coisas.

Os colaboradores podem ser consultados em:

[Contribuidores do ChicoSense](https://github.com/juvalent/ChicoSense-Frontend/graphs/contributors)

---

<div align="center">

### 🌱 ChicoSense

**Conectando tecnologia, inteligência e sustentabilidade.**

Monitorar. Analisar. Prevenir. Transformar.

</div>