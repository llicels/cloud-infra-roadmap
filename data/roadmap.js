window.ROADMAP = {
  meta: {
    title: "Cloud & Infra Roadmap",
    version: "4.1",
    period: "21/09/2026 — 31/03/2027",
    goal: "Ter conhecimento prático em Linux, redes, Cisco Packet Tracer, GNS3, Docker, Kubernetes, Azure, IaC, CI/CD e observabilidade — com capacidade de explicar o que está fazendo e reproduzir tarefas comuns.",
    goalNote: "Certificações ficam em segundo plano. O foco do roadmap é conhecimento demonstrável.",
    howToUse: [
      "Cada bloco segue a sequência Aprenda → Faça → Pronto quando.",
      "O material indicado em cada bloco é a referência para a execução. O estudo pode ser dividido em sessões curtas, de acordo com o tempo disponível.",
      "Não procure o próximo passo: o link indicado em cada bloco é o material que você deve usar.",
      "Se estiver cansada, faça só o bloco daquele dia."
    ],
    pace: "Ritmo previsto: 2–3 horas por semana, em sessões de 30–60 minutos. O desafio complementar é opcional; o aprendizado guiado é obrigatório.",
    localNote: "Progresso salvo localmente neste navegador — não é sincronizado entre dispositivos."
  },
  competencies: [
    { "area": "Linux", "expected": "Utilizar CLI, usuários e grupos, permissões, processos, serviços, logs e SSH." },
    { "area": "Redes", "expected": "Explicar TCP/IP, DNS, portas, IP/subnetting, VLANs e troubleshooting." },
    { "area": "Cisco Packet Tracer", "expected": "Montar e testar redes pequenas." },
    { "area": "GNS3", "expected": "Instalar, montar uma topologia simples e investigar conectividade." },
    { "area": "Docker", "expected": "Criar imagens, executar containers, utilizar volumes, redes e Compose." },
    { "area": "Kubernetes", "expected": "Explicar Pod, Deployment e Service e realizar deploy, scale e update guiados." },
    { "area": "Azure", "expected": "Trabalhar com compute, storage, networking, identidade, RBAC e monitoramento." },
    { "area": "IaC", "expected": "Utilizar Terraform/OpenTofu com variables, outputs, state e ciclo plan/apply." },
    { "area": "CI/CD", "expected": "Criar workflow no GitHub Actions e automatizar validação, build e deploy." },
    { "area": "Observabilidade", "expected": "Diferenciar logs, métricas e traces e fazer consultas KQL básicas." }
  ],
  stages: [
    {
      "id": "etapa-1",
      "number": 1,
      "title": "Setembro: Linux + Git",
      "period": "21/09/2026 – 30/09/2026",
      "objective": "Parar de sentir que o terminal é um lugar onde \"não sei nem por onde começar\".",
      "blocks": [
        {
          "id": "e1-b1",
          "code": "1.1",
          "title": "Linux básico",
          "period": "21–23/09/2026",
          "objective": "Navegar no terminal e manipular arquivos sem medo.",
          "learn": "Ubuntu — The Linux command line for beginners.",
          "url": "https://ubuntu.com/tutorials/command-line-for-beginners",
          "steps": [
            { "id": "e1-b1-s1", "type": "task", "text": "Seguir o tutorial inteiro." },
            { "id": "e1-b1-s2", "type": "task", "text": "Repetir sem copiar do tutorial os comandos: pwd, ls, cd, mkdir, cp, mv, rm, cat e pipes." }
          ],
          "readyWhen": "Consigo fazer essas operações básicas sem consultar o tutorial.",
          "estimate": "45–60 minutos"
        },
        {
          "id": "e1-b2",
          "code": "1.2",
          "title": "Usuários + permissões",
          "period": "24–26/09/2026",
          "objective": "Criar usuários/grupos e entender rwx.",
          "learn": "Ubuntu — User management + Welcome to the terminal.",
          "url": "https://ubuntu.com/server/docs/how-to/security/user-management/",
          "steps": [
            { "id": "e1-b2-s1", "type": "task", "text": "No Ubuntu/WSL, seguir os comandos da seção de gerenciamento de usuários para criar um usuário de laboratório e um grupo." },
            { "id": "e1-b2-s2", "type": "task", "text": "Seguir a seção de permissões do tutorial de terminal." },
            { "id": "e1-b2-s3", "type": "task", "text": "Criar uma pasta." },
            { "id": "e1-b2-s4", "type": "task", "text": "Alterar owner/group." },
            { "id": "e1-b2-s5", "type": "task", "text": "Utilizar chmod." }
          ],
          "readyWhen": "Consigo criar usuário/grupo, adicionar usuário ao grupo e explicar chmod 644 e chmod 755.",
          "estimate": "60–90 minutos"
        },
        {
          "id": "e1-b3",
          "code": "1.3",
          "title": "Serviços + logs",
          "period": "27–28/09/2026",
          "objective": "Entender processo, serviço e log.",
          "learn": "Ubuntu Server — documentação de segurança e administração.",
          "url": "https://ubuntu.com/server/docs/",
          "steps": [
            { "id": "e1-b3-s1", "type": "task", "text": "Ler a parte de system basics." },
            { "id": "e1-b3-s2", "type": "task", "text": "Procurar, no próprio Ubuntu, por systemctl, journalctl e logs." },
            { "id": "e1-b3-s3", "type": "note", "text": "Se o WSL não tiver systemd habilitado, marque apenas a parte conceitual; não gaste tempo configurando isso agora." }
          ],
          "readyWhen": "Consigo dizer onde procuraria o status e os logs de um serviço Linux.",
          "estimate": "30–45 minutos"
        },
        {
          "id": "e1-b4",
          "code": "1.4",
          "title": "Git",
          "period": "29–30/09/2026",
          "objective": "Usar Git no dia a dia.",
          "learn": "GitHub Skills — Introduction to GitHub.",
          "url": "https://skills.github.com/",
          "steps": [
            { "id": "e1-b4-s1", "type": "task", "text": "Concluir o curso Introduction to GitHub." },
            { "id": "e1-b4-s2", "type": "task", "text": "Criar uma branch no repositório do roadmap." },
            { "id": "e1-b4-s3", "type": "task", "text": "Abrir um pull request (PR)." }
          ],
          "readyWhen": "Tenho um PR feito por mim e consigo explicar branch/commit/merge.",
          "estimate": "60 minutos"
        }
      ]
    },
    {
      "id": "etapa-2",
      "number": 2,
      "title": "Outubro: Redes + Cisco Packet Tracer",
      "period": "01/10/2026 – 31/10/2026",
      "objective": "Construir a base de redes antes de levar esses conceitos para Azure.",
      "blocks": [
        {
          "id": "e2-b1",
          "code": "2.1",
          "title": "Fundamentos",
          "period": "01–05/10/2026",
          "objective": "Entender como uma máquina chega a outra.",
          "learn": "Microsoft Learn — Network Fundamentals.",
          "url": "https://learn.microsoft.com/pt-br/training/modules/network-fundamentals/",
          "steps": [
            { "id": "e2-b1-s1", "type": "task", "text": "Concluir o módulo inteiro." },
            { "id": "e2-b1-s2", "type": "task", "text": "Anotar apenas cinco conceitos: IP, MAC, DNS, porta e gateway." }
          ],
          "readyWhen": "Consigo explicar esses 5 conceitos com um exemplo real.",
          "estimate": "60–90 minutos"
        },
        {
          "id": "e2-b2",
          "code": "2.2",
          "title": "Packet Tracer — primeiros passos",
          "period": "06–12/10/2026",
          "objective": "Aprender a usar o simulador.",
          "learn": "Cisco Networking Academy — Getting Started with Cisco Packet Tracer.",
          "url": "https://www.netacad.com/courses/getting-started-cisco-packet-tracer/1000",
          "steps": [
            { "id": "e2-b2-s1", "type": "task", "text": "Concluir o curso introdutório." },
            { "id": "e2-b2-s2", "type": "task", "text": "Realizar o primeiro exercício de criação de rede." }
          ],
          "readyWhen": "Tenho um arquivo .pkt com uma rede funcionando.",
          "estimate": "1,5–2 horas"
        },
        {
          "id": "e2-b3",
          "code": "2.3",
          "title": "IP + subnetting",
          "period": "13–19/10/2026",
          "objective": "Configurar IP e entender subnets.",
          "learn": "Cisco Packet Tracer — continuação do curso introdutório + Network Fundamentals.",
          "url": "https://www.netacad.com/courses/getting-started-cisco-packet-tracer/1000",
          "steps": [
            { "id": "e2-b3-s1", "type": "task", "text": "Reproduzir o exercício de rede no Packet Tracer." },
            { "id": "e2-b3-s2", "type": "task", "text": "Utilizar o modo Simulation para observar os pacotes." },
            { "id": "e2-b3-s3", "type": "task", "text": "Fazer cinco exercícios simples de subnetting." }
          ],
          "readyWhen": "Consigo determinar rede/host em exemplos simples e testar conectividade.",
          "estimate": "2–3 horas"
        },
        {
          "id": "e2-b4",
          "code": "2.4",
          "title": "VLAN + routing",
          "period": "20–26/10/2026",
          "objective": "Entender segmentação e roteamento.",
          "learn": "Cisco Networking Academy — catálogo de cursos.",
          "url": "https://www.netacad.com/pt/",
          "steps": [
            { "id": "e2-b4-s1", "type": "task", "text": "Dentro do catálogo, seguir o conteúdo introdutório de switching/routing." },
            { "id": "e2-b4-s2", "type": "task", "text": "Reproduzir a topologia no Packet Tracer." },
            { "id": "e2-b4-s3", "type": "note", "text": "Não avançar para o CCNA inteiro." }
          ],
          "readyWhen": "Tenho uma topologia com duas redes/VLANs e consigo explicar por que o tráfego precisa ser roteado.",
          "estimate": "2–3 horas"
        },
        {
          "id": "e2-b5",
          "code": "2.5",
          "title": "Troubleshooting",
          "period": "27–31/10/2026",
          "objective": "Investigar em vez de apenas configurar.",
          "learn": "Cisco Packet Tracer — modo Simulation.",
          "url": "https://www.netacad.com/courses/getting-started-cisco-packet-tracer/1000",
          "steps": [
            { "id": "e2-b5-s1", "type": "task", "text": "Utilizar sua própria topologia." },
            { "id": "e2-b5-s2", "type": "task", "text": "Introduzir três problemas: IP, gateway e conexão." },
            { "id": "e2-b5-s3", "type": "task", "text": "Utilizar ping e Simulation para descobrir cada erro." }
          ],
          "readyWhen": "README com: problema → evidência → causa → correção.",
          "estimate": "60–90 minutos"
        }
      ]
    },
    {
      "id": "etapa-3",
      "number": 3,
      "title": "Novembro: GNS3",
      "period": "01/11/2026 – 15/11/2026",
      "objective": "Conhecer o segundo simulador sem transformar isso em uma segunda formação em redes.",
      "blocks": [
        {
          "id": "e3-b1",
          "code": "3.1",
          "title": "Instalação",
          "period": "01–03/11/2026",
          "objective": "Instalar e abrir seu primeiro projeto.",
          "learn": "GNS3 — Windows Installation.",
          "url": "https://docs.gns3.com/docs/getting-started/installation/windows",
          "steps": [
            { "id": "e3-b1-s1", "type": "task", "text": "Seguir a documentação oficial de instalação." },
            { "id": "e3-b1-s2", "type": "task", "text": "Abrir o GNS3." },
            { "id": "e3-b1-s3", "type": "task", "text": "Criar um projeto vazio." }
          ],
          "readyWhen": "GNS3 abre e você consegue criar/salvar um projeto.",
          "estimate": "30–60 minutos"
        },
        {
          "id": "e3-b2",
          "code": "3.2",
          "title": "Primeira topologia",
          "period": "04–08/11/2026",
          "objective": "Reproduzir uma rede pequena.",
          "learn": "GNS3 — Getting Started.",
          "url": "https://docs.gns3.com/",
          "steps": [
            { "id": "e3-b2-s1", "type": "task", "text": "Seguir o Getting Started." },
            { "id": "e3-b2-s2", "type": "task", "text": "Montar uma topologia simples." },
            { "id": "e3-b2-s3", "type": "note", "text": "Se o dispositivo ou IOS exigir uma imagem que você não possui, não procure imagem ilegal: utilize os dispositivos disponíveis no tutorial." }
          ],
          "readyWhen": "Projeto salvo + topologia documentada.",
          "estimate": "1,5–2 horas"
        },
        {
          "id": "e3-b3",
          "code": "3.3",
          "title": "Troubleshooting",
          "period": "09–15/11/2026",
          "objective": "Aplicar o raciocínio de redes em outra ferramenta.",
          "learn": "GNS3 — Documentation.",
          "url": "https://docs.gns3.com/",
          "steps": [
            { "id": "e3-b3-s1", "type": "task", "text": "Introduzir um erro simples na topologia." },
            { "id": "e3-b3-s2", "type": "task", "text": "Investigar a causa utilizando as ferramentas do GNS3." }
          ],
          "readyWhen": "Consigo explicar a diferença prática entre Packet Tracer e GNS3.",
          "estimate": "60–90 minutos"
        }
      ]
    },
    {
      "id": "etapa-4",
      "number": 4,
      "title": "Novembro e dezembro: Docker + Kubernetes",
      "period": "16/11/2026 – 15/12/2026",
      "objective": "Entender containers antes de entender orquestração.",
      "blocks": [
        {
          "id": "e4-b1",
          "code": "4.1",
          "title": "Docker — fundamentos",
          "period": "16–22/11/2026",
          "objective": "Entender imagem × container.",
          "learn": "Docker Docs — Get Started.",
          "url": "https://docs.docker.com/get-started/",
          "steps": [
            { "id": "e4-b1-s1", "type": "task", "text": "Seguir o tutorial Getting Started." },
            { "id": "e4-b1-s2", "type": "task", "text": "Executar um container." },
            { "id": "e4-b1-s3", "type": "task", "text": "Consultar logs." },
            { "id": "e4-b1-s4", "type": "task", "text": "Parar e remover o container." },
            { "id": "e4-b1-s5", "type": "task", "text": "Executá-lo novamente." }
          ],
          "readyWhen": "Consigo executar e explicar o ciclo de vida básico de um container.",
          "estimate": "1–2 horas"
        },
        {
          "id": "e4-b2",
          "code": "4.2",
          "title": "Dockerfile + Compose",
          "period": "23–30/11/2026",
          "objective": "Containerizar uma aplicação.",
          "learn": "Docker Docs — Get Started / Part 2: Containerize an application.",
          "url": "https://docs.docker.com/get-started/",
          "steps": [
            { "id": "e4-b2-s1", "type": "task", "text": "Seguir o tutorial oficial para criar uma imagem." },
            { "id": "e4-b2-s2", "type": "task", "text": "Avançar para a parte de múltiplos containers/Compose." }
          ],
          "readyWhen": "Repositório com Dockerfile + Compose funcionando.",
          "estimate": "2–3 horas"
        },
        {
          "id": "e4-b3",
          "code": "4.3",
          "title": "Kubernetes — conceitos",
          "period": "01–07/12/2026",
          "objective": "Entender Pod, Deployment e Service.",
          "learn": "Kubernetes — Learn Kubernetes Basics.",
          "url": "https://kubernetes.io/docs/tutorials/kubernetes-basics/",
          "steps": [
            { "id": "e4-b3-s1", "type": "task", "text": "Realizar os módulos 1–3 no navegador." },
            { "id": "e4-b3-s2", "type": "note", "text": "Não instalar nada localmente." }
          ],
          "readyWhen": "Consigo explicar Pod, Deployment e Service.",
          "estimate": "60–90 minutos"
        },
        {
          "id": "e4-b4",
          "code": "4.4",
          "title": "Kubernetes — prática",
          "period": "08–15/12/2026",
          "objective": "Fazer deploy, expor, escalar e atualizar.",
          "learn": "Kubernetes — Learn Kubernetes Basics.",
          "url": "https://kubernetes.io/docs/tutorials/kubernetes-basics/",
          "steps": [
            { "id": "e4-b4-s1", "type": "task", "text": "Realizar os módulos 4–6 do tutorial interativo." },
            { "id": "e4-b4-s2", "type": "task", "text": "Utilizar o ambiente de prática fornecido pelo próprio tutorial." }
          ],
          "readyWhen": "Complete deploy → expose → scale → update → debug.",
          "estimate": "1,5–2 horas"
        }
      ]
    },
    {
      "id": "etapa-8",
      "number": 8,
      "title": "Anthropic: Claude Certified Developer – Foundations",
      "period": "Dezembro de 2026 · antes da AZ-900",
      "objective": "Preparar a CCDV-F com uma checklist de leitura, questões de prova e simulados, pelo guia vigente a partir de 7/12. A ordem começa pelos domínios de maior peso. A prova tem 70 questões em até 120 minutos, das quais 60 contam para a nota.",
      "blocks": [
        {
          "id": "e8-b1",
          "code": "8.1",
          "title": "Aplicações e integração · 20%",
          "period": "",
          "objective": "Entender a Messages API e interpretar cenários de integração.",
          "learn": "Guia oficial CCDV-F a partir de 7/12",
          "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf",
          "extraReadings": [
            {
              "learn": "Guia oficial até 6/12",
              "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946716/Claude_Certified_Developer_-_Foundations_Exam_Guide.pdf"
            },
            {
              "learn": "Preparação e inscrição na Partner Academy",
              "url": "https://anthropic-partners.skilljar.com/page/partner-certifications"
            },
            {
              "learn": "Messages API",
              "url": "https://platform.claude.com/docs/en/build-with-claude/working-with-messages"
            },
            {
              "learn": "Erros da API",
              "url": "https://platform.claude.com/docs/en/api/errors"
            },
            {
              "learn": "Streaming na Messages API",
              "url": "https://platform.claude.com/docs/en/build-with-claude/streaming"
            }
          ],
          "steps": [
            {
              "id": "e8-b1-s1",
              "type": "task",
              "text": "Messages API · Entender system, messages, papéis, blocos de conteúdo e como o histórico é enviado a cada chamada."
            },
            {
              "id": "e8-b1-s4",
              "type": "task",
              "text": "Respostas da API · Reconhecer tool_use, tool_result, stop_reason e saídas estruturadas. Entender como a API recebe imagens, documentos e arquivos."
            },
            {
              "id": "e8-b1-s5",
              "type": "task",
              "text": "Streaming e lotes · Distinguir eventos parciais e finais. Saber quando escolher resposta em tempo real, streaming ou processamento em lote."
            },
            {
              "id": "e8-b1-s2",
              "type": "task",
              "text": "Erros e recuperação · Diferenciar requisição inválida, rate limit, sobrecarga e timeout. Saber quando corrigir a entrada, tentar de novo ou usar fallback."
            },
            {
              "id": "e8-b1-s6",
              "type": "task",
              "text": "Aplicação e configuração · Entender quais dados entram e saem da aplicação, onde ficam instruções e histórico, por que versionar prompts e modelos e como dependências e configurações variam entre ambientes e no CI."
            }
          ],
          "readyWhen": "Consigo explicar a escolha de integração e interpretar erros de API e streaming em questões.",
          "estimate": "75–115 minutos"
        },
        {
          "id": "e8-b2",
          "code": "8.2",
          "title": "Agentes e workflows · 17%",
          "period": "",
          "objective": "Comparar arquiteturas e interpretar o comportamento de agentes.",
          "learn": "Claude Agent SDK",
          "url": "https://platform.claude.com/docs/en/agent-sdk/overview",
          "extraReadings": [
            {
              "learn": "Claude Managed Agents",
              "url": "https://platform.claude.com/docs/en/managed-agents/overview"
            }
          ],
          "steps": [
            {
              "id": "e8-b2-s1",
              "type": "task",
              "text": "Workflow ou agente · Escolher entre passos definidos e decisões delegadas ao modelo considerando previsibilidade, tolerância a erros e auditoria."
            },
            {
              "id": "e8-b2-s4",
              "type": "task",
              "text": "Onde o agente roda · Comparar um loop próprio, o Claude Agent SDK e o Claude Managed Agents. Entender o que muda entre execução própria e um ambiente gerenciado."
            },
            {
              "id": "e8-b2-s5",
              "type": "task",
              "text": "Orquestração e subagentes · Entender quando delegar, o que cada subagente recebe e quando isolar contexto ou usar memória."
            },
            {
              "id": "e8-b2-s6",
              "type": "task",
              "text": "Loop e hooks · Reconhecer por que um agente repete passos ou deixa de parar. Entender quando um hook garante uma ação obrigatória."
            }
          ],
          "readyWhen": "Consigo justificar a arquitetura do agente e explicar por que um loop ou uma delegação falhou.",
          "estimate": "60–90 minutos"
        },
        {
          "id": "e8-b3",
          "code": "8.3",
          "title": "Engenharia de prompts e contexto · 15%",
          "period": "",
          "objective": "Escolher como instruir e fornecer contexto ao modelo em cada cenário.",
          "learn": "Guia oficial · domínio 6",
          "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf",
          "extraReadings": [],
          "steps": [
            {
              "id": "e8-b3-s4",
              "type": "task",
              "text": "Instruções e exemplos · Saber o que vai na instrução de sistema e o que vai na mensagem do usuário. Comparar zero-shot, one-shot e few-shot."
            },
            {
              "id": "e8-b3-s5",
              "type": "task",
              "text": "Revisão de prompts · Identificar se faltou clareza, exemplo, restrição de formato ou validação da entrada."
            },
            {
              "id": "e8-b3-s6",
              "type": "task",
              "text": "Sessões longas · Comparar compactação, remoção de saídas antigas de ferramentas, isolamento em subagentes e começo de uma sessão nova."
            },
            {
              "id": "e8-b3-s7",
              "type": "task",
              "text": "JSON e schemas · Entender saída estruturada, validação de schema, tratamento de respostas inválidas e o risco de tratar texto livre como dado confiável."
            },
            {
              "id": "e8-b3-s1",
              "type": "task",
              "text": "Respostas com fontes · Saber quando enviar documentos inteiros ou recuperar trechos, como pedir citações e como orientar o modelo a dizer que não encontrou a informação."
            }
          ],
          "readyWhen": "Consigo escolher a correção de prompt, contexto ou formato apropriada para um cenário.",
          "estimate": "60–95 minutos"
        },
        {
          "id": "e8-b6",
          "code": "8.4",
          "title": "Seleção e otimização de modelos · 12%",
          "period": "",
          "objective": "Justificar decisões de qualidade, latência e custo.",
          "learn": "Guia oficial · domínio 5",
          "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf",
          "extraReadings": [
            {
              "learn": "Cache de prompt",
              "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-caching"
            }
          ],
          "steps": [
            {
              "id": "e8-b6-s1",
              "type": "task",
              "text": "Tokens e geração · Entender janela de contexto, orçamento de saída, amostragem, variação entre respostas e níveis de esforço de raciocínio."
            },
            {
              "id": "e8-b1-s3",
              "type": "task",
              "text": "Escolha e troca de modelo · Comparar qualidade, latência e custo. Entender o papel das avaliações de regressão antes de trocar a versão."
            },
            {
              "id": "e8-b6-s3",
              "type": "task",
              "text": "Diagnóstico de custos · Identificar o que mais pesa e escolher entre cache de prompt, processamento em lote e ajuste do orçamento de tokens."
            },
            {
              "id": "e8-b6-s4",
              "type": "task",
              "text": "Cache de prompt · Entender o que pode ser reaproveitado e quando usar pontos de cache únicos, em camadas ou móveis."
            }
          ],
          "readyWhen": "Consigo explicar qual ajuste atende ao objetivo do cenário e como verificar seu efeito.",
          "estimate": "45–70 minutos"
        },
        {
          "id": "e8-b7",
          "code": "8.5",
          "title": "Avaliação, testes e depuração · 10%",
          "period": "",
          "objective": "Interpretar avaliações e separar falhas da integração de falhas do modelo.",
          "learn": "Guia oficial · domínio 4",
          "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf",
          "extraReadings": [],
          "steps": [
            {
              "id": "e8-b3-s3",
              "type": "task",
              "text": "Desenho da avaliação · Distinguir conjunto de referência (golden set), testes de regressão, testes de comportamento e métricas adequadas ao objetivo."
            },
            {
              "id": "e8-b7-s2",
              "type": "task",
              "text": "LLM como avaliador · Entender como exemplos rotulados por pessoas ajudam a calibrar e verificar um avaliador automático."
            },
            {
              "id": "e8-b3-s2",
              "type": "task",
              "text": "Leitura de traces · Diferenciar alucinação, recusa, agente que faz menos do que deveria, perda de contexto, desvio de formato e saída inconsistente. Identificar se a causa está na integração ou na resposta do modelo."
            }
          ],
          "readyWhen": "Consigo interpretar um trace e escolher uma avaliação que mede o problema relevante.",
          "estimate": "45–65 minutos"
        },
        {
          "id": "e8-b8",
          "code": "8.6",
          "title": "Ferramentas e MCP · 10%",
          "period": "",
          "objective": "Escolher como expor uma capacidade ao Claude e onde ela será executada.",
          "learn": "Arquitetura MCP",
          "url": "https://modelcontextprotocol.io/docs/learn/architecture",
          "extraReadings": [
            {
              "learn": "Guia oficial · domínio 8",
              "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf"
            }
          ],
          "steps": [
            {
              "id": "e8-b8-s1",
              "type": "task",
              "text": "Anatomia de uma ferramenta · Reconhecer o papel do nome, da descrição, do schema de entrada, da resposta enxuta e do tratamento de erros."
            },
            {
              "id": "e8-b8-s2",
              "type": "task",
              "text": "Execução e aprovação · Distinguir ferramentas executadas pela aplicação das executadas no servidor. Saber quando pedir aprovação."
            },
            {
              "id": "e8-b2-s3",
              "type": "task",
              "text": "MCP · Distinguir tools, resources e prompts. Comparar stdio e HTTP e entender onde entra a autenticação."
            },
            {
              "id": "e8-b2-s2",
              "type": "task",
              "text": "Escolha do mecanismo · Justificar em quais cenários usar ferramenta nativa, ferramenta customizada, Skill ou servidor MCP."
            }
          ],
          "readyWhen": "Consigo escolher entre uma ferramenta, uma Skill e MCP e explicar os trade-offs.",
          "estimate": "45–65 minutos"
        },
        {
          "id": "e8-b4",
          "code": "8.7",
          "title": "Claude Code · 8%",
          "period": "",
          "objective": "Entender a configuração do Claude Code e os mecanismos de extensão.",
          "learn": "Configurações do Claude Code",
          "url": "https://code.claude.com/docs/en/settings",
          "extraReadings": [
            {
              "learn": "Como o Claude Code funciona",
              "url": "https://code.claude.com/docs/en/how-claude-code-works"
            }
          ],
          "steps": [
            {
              "id": "e8-b4-s1",
              "type": "task",
              "text": "Configuração · Entender o que vai em CLAUDE.md e em settings.json, seus escopos e a precedência entre configs."
            },
            {
              "id": "e8-b4-s3",
              "type": "task",
              "text": "Operação · Revisar sessões, comandos nativos, permissões, modo headless e streaming. Reconhecer diferenças entre CLI, Desktop, IDE, web e mobile."
            },
            {
              "id": "e8-b4-s4",
              "type": "task",
              "text": "Extensões · Saber quando usar Skills, Rules, plugins, hooks, subagentes ou comandos. Entender como uma equipe compartilha essas extensões."
            }
          ],
          "readyWhen": "Consigo reconhecer qual configuração prevalece e qual mecanismo atende a um fluxo.",
          "estimate": "45–70 minutos"
        },
        {
          "id": "e8-b9",
          "code": "8.8",
          "title": "Segurança · 8%",
          "period": "",
          "objective": "Identificar controles adequados para proteger dados, ações e credenciais.",
          "learn": "Guia oficial · domínio 7",
          "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf",
          "extraReadings": [],
          "steps": [
            {
              "id": "e8-b9-s1",
              "type": "task",
              "text": "Prompt injection e jailbreak · Reconhecer instruções maliciosas em documentos, páginas e respostas de ferramentas. Identificar defesas que preservam a função do agente."
            },
            {
              "id": "e8-b4-s2",
              "type": "task",
              "text": "Controles de acesso e ação · Distinguir permissões mínimas, validações determinísticas, hooks e aprovação humana para ações sensíveis."
            },
            {
              "id": "e8-b9-s3",
              "type": "task",
              "text": "Credenciais · Entender por que chaves ficam no servidor, quando usar chaves de workspace ou de administração e como separar ambientes, rotacionar chaves e monitorar acesso."
            }
          ],
          "readyWhen": "Consigo escolher controles para o cenário e apontar onde proteger chaves e ações.",
          "estimate": "45–90 minutos"
        },
        {
          "id": "e8-b5",
          "code": "8.9",
          "title": "Questões e simulados",
          "period": "",
          "objective": "Fazer questões oficiais e usar bancos independentes para revisar por domínio.",
          "learn": "CertPrep v1.1 — dois simulados de 70 questões",
          "url": "https://certprep.pratechlabs.com/claude/ccdv-f/",
          "extraReadings": [
            {
              "learn": "Guia oficial · questões da seção 7",
              "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf"
            },
            {
              "learn": "CCDV Prep",
              "url": "https://ccdvprep.org/"
            },
            {
              "learn": "CertSafari",
              "url": "https://www.certsafari.com/anthropic/claude-developer-foundations"
            },
            {
              "learn": "Matthew Purcell — Claude Certification Practice Portal",
              "url": "https://cert-pro-quest.lovable.app/"
            },
            {
              "learn": "Exam Prepper — Anthropic › CCDV-F",
              "url": "https://www.examprepper.co/exams"
            },
            {
              "learn": "Tutorials Dojo — CCDV-F Practice Exams (pago)",
              "url": "https://portal.tutorialsdojo.com/product/claude-certified-developer-foundations-ccdv-f-practice-exams/"
            }
          ],
          "steps": [
            {
              "id": "e8-b5-s1",
              "type": "task",
              "text": "Questões oficiais · Fazer a seção 7 do guia e justificar a resposta antes de ler o comentário."
            },
            {
              "id": "e8-b5-s2",
              "type": "task",
              "text": "CertPrep v1.1 · Fazer um simulado inédito de 70 questões em até 120 minutos. Revisar erros e acertos por descarte."
            },
            {
              "id": "e8-b5-s3",
              "type": "task",
              "text": "CCDV Prep ou CertSafari · Fazer questões dos domínios em que errou mais ou respondeu com menos confiança."
            },
            {
              "id": "e8-b5-s4",
              "type": "task",
              "text": "Matthew Purcell ou Exam Prepper · Variar os cenários com outro banco. No Exam Prepper, selecionar Anthropic e depois CCDV-F."
            },
            {
              "id": "e8-b5-s5",
              "type": "task",
              "text": "Tutorials Dojo (opcional, pago) · Fazer questões por seção ou um simulado cronometrado e comparar a cobertura com o guia de dezembro."
            },
            {
              "id": "e8-b5-n1",
              "type": "note",
              "text": "O portal de Matthew Purcell tem 53 questões. Em Exam Prepper, selecione Anthropic e depois CCDV-F. O Tutorials Dojo é pago. Compare a cobertura dos bancos externos com o guia de dezembro."
            }
          ],
          "readyWhen": "Consigo justificar as respostas e sei quais tópicos ainda preciso revisar.",
          "estimate": "3–4 horas"
        }
      ]
    },
    {
      "id": "etapa-5",
      "number": 5,
      "title": "Azure: AZ-900 e conceitos da AZ-104",
      "period": "16/12/2026 – 31/01/2027",
      "objective": "Siga os episódios indicados da playlist do Adam Marczak e complete cada tema com o Microsoft Learn. A AZ-900 é a meta para janeiro de 2027, com opção no fim de dezembro de 2026. As leituras da AZ-104 aprofundam os conceitos de administração.",
      "blocks": [
        {
          "id": "e5-b1",
          "code": "5.1",
          "title": "Conceitos de nuvem e arquitetura",
          "period": "16–20/12/2026",
          "objective": "Revisar conceitos de nuvem (25–30% da AZ-900) e começar a parte de arquitetura e serviços (35–40%).",
          "learn": "Computação em nuvem e responsabilidade compartilhada",
          "url": "https://learn.microsoft.com/pt-br/training/modules/describe-cloud-compute/",
          "adminStudy": {
            "learn": "Microsoft Learn — Pré-requisitos para administradores",
            "url": "https://learn.microsoft.com/en-us/training/paths/az-104-administrator-prerequisites/",
            "focus": "Leia os módulos iniciais. Revise como o Azure organiza os recursos e como selecionar a assinatura no portal e na CLI."
          },
          "steps": [
            { "id": "e5-b1-s1", "type": "task", "text": "AZ-900 · A partir dos episódios, revisar modelos de nuvem e de serviço, consumo, disponibilidade e escala. Completar com responsabilidade compartilhada e o conceito de serverless." },
            { "id": "e5-b1-s3", "type": "task", "text": "AZ-900 · Depois dos eps. 7–8, revisar regiões, zonas e pares de regiões. Completar com regiões soberanas e a hierarquia de grupos de gerenciamento, assinaturas, grupos de recursos e recursos." },
            { "id": "e5-b1-s4", "type": "task", "text": "Conceitos AZ-104 · Explicar como o Azure organiza os recursos e para que servem o portal, o Cloud Shell e a seleção da assinatura na CLI." }
          ],
          "readyWhen": "Consigo explicar quem gerencia o quê em IaaS, PaaS e SaaS e localizar um recurso na hierarquia do Azure.",
          "estimate": "1,5–2 horas",
          "videoStudy": {
            "focus": "Eps. 1–8 · Nuvem, modelos de serviço, regiões e organização de recursos.",
            "learn": "Abrir a playlist do Adam Marczak",
            "url": "https://www.youtube.com/playlist?list=PLGjZwEtPN7j-Q59JYso3L4_yoCjj2syrM"
          },
          "extraReadings": [
            {
              "learn": "Regiões e hierarquia do Azure",
              "url": "https://learn.microsoft.com/pt-br/training/modules/describe-core-architectural-components-of-azure/"
            }
          ]
        },
        {
          "id": "e5-b2",
          "code": "5.2",
          "title": "Computação e hospedagem",
          "period": "21–28/12/2026",
          "objective": "Escolher um serviço de computação a partir do que a aplicação precisa.",
          "learn": "Serviços de computação do Azure",
          "url": "https://learn.microsoft.com/pt-br/training/modules/describe-azure-compute-networking-services/",
          "adminStudy": {
            "learn": "Microsoft Learn — Implantar e gerenciar computação",
            "url": "https://learn.microsoft.com/pt-br/training/paths/az-104-manage-compute-resources/",
            "focus": "Estude os módulos de VMs Linux, App Service e contêineres. Veja discos, rede e escala de VMs, planos e slots do App Service e a finalidade dos templates ARM."
          },
          "steps": [
            { "id": "e5-b2-s2", "type": "task", "text": "AZ-900 · Depois do ep. 9, comparar VMs, App Service, contêineres e Functions. Revisar os recursos de uma VM, conjuntos de disponibilidade, escala e Azure Virtual Desktop." },
            { "id": "e5-b2-s4", "type": "task", "text": "Conceitos AZ-104 · Explicar o papel dos discos, da rede e da escala de VMs. Distinguir planos e slots do App Service e descrever o que um template ARM representa." }
          ],
          "readyWhen": "Consigo justificar onde hospedaria uma API Flask, um job acionado por evento e um serviço que precisa de acesso ao sistema operacional.",
          "estimate": "1,5–2 horas",
          "videoStudy": {
            "focus": "Ep. 9 · VMs, App Service, Functions e contêineres. Retome serverless no ep. 17 quando chegar a ele."
          }
        },
        {
          "id": "e5-b4",
          "code": "5.3",
          "title": "Redes virtuais",
          "period": "29/12/2026–05/01/2027",
          "objective": "Entender o endereçamento e os controles de tráfego no Azure.",
          "learn": "Serviços de rede do Azure",
          "url": "https://learn.microsoft.com/pt-br/training/modules/describe-azure-networking-services/",
          "adminStudy": {
            "learn": "Microsoft Learn — Configurar e gerenciar redes virtuais",
            "url": "https://learn.microsoft.com/pt-br/training/paths/az-104-manage-virtual-networks/",
            "focus": "Estude VNet, sub-redes, endereçamento CIDR, IPs privados e públicos e NSGs. Use peering e tabelas de rotas para explicar o caminho do tráfego."
          },
          "steps": [
            { "id": "e5-b4-s1", "type": "task", "text": "AZ-900 · Depois do ep. 10, revisar VNet e VPN Gateway. Completar com sub-redes, peering, Azure DNS, ExpressRoute e endpoints públicos e privados." },
            { "id": "e5-b4-s4", "type": "task", "text": "Conceitos AZ-104 · Explicar como CIDR, sub-redes, IPs, NSGs e tabelas de rotas afetam o caminho do tráfego em uma VNet." }
          ],
          "readyWhen": "Consigo explicar como a VNet se divide em sub-redes, dizer o que o NSG permite e escolher entre peering, VPN e ExpressRoute em cenários simples.",
          "estimate": "1,5–2 horas",
          "videoStudy": {
            "focus": "Ep. 10 · VNet e VPN Gateway. Veja NSGs e tabelas de rotas nos eps. 21–22 para a revisão conceitual da AZ-104."
          }
        },
        {
          "id": "e5-b3",
          "code": "5.4",
          "title": "Storage",
          "period": "06–11/01/2027",
          "objective": "Escolher o tipo de armazenamento, a redundância e o nível de acesso conforme o uso.",
          "learn": "Serviços de armazenamento do Azure",
          "url": "https://learn.microsoft.com/pt-br/training/modules/describe-azure-storage-services/",
          "adminStudy": {
            "learn": "Microsoft Learn — Implementar e gerenciar o armazenamento",
            "url": "https://learn.microsoft.com/pt-br/training/paths/az-104-manage-storage/",
            "focus": "Estude os módulos de contas de armazenamento e Blob. Revise Azure Files, o acesso por Entra ID ou SAS, firewall, ciclo de vida, versionamento e exclusão reversível."
          },
          "steps": [
            { "id": "e5-b3-s1", "type": "task", "text": "AZ-900 · Depois do ep. 11, revisar Blob, Files, Queues, Tables, Disks e níveis de acesso. Completar com LRS, ZRS, GRS e GZRS e quando usar AzCopy, Storage Explorer, File Sync, Azure Migrate e Data Box." },
            { "id": "e5-b3-s4", "type": "task", "text": "Conceitos AZ-104 · Comparar acesso por Entra ID e SAS. Explicar quando usaria firewall, ciclo de vida, versionamento ou exclusão reversível." }
          ],
          "readyWhen": "Consigo escolher Blob ou Files para um cenário, justificar a redundância e explicar o que o SAS permite.",
          "estimate": "1,5–2 horas",
          "videoStudy": {
            "focus": "Ep. 11 · Tipos de armazenamento e camadas de acesso."
          }
        },
        {
          "id": "e5-b6",
          "code": "5.5",
          "title": "Ferramentas e monitoramento",
          "period": "12–17/01/2027",
          "objective": "Distinguir ferramentas de administração, investigar a origem de falhas e entender o papel do backup.",
          "learn": "Ferramentas de gerenciamento e implantação",
          "url": "https://learn.microsoft.com/pt-br/training/modules/describe-features-tools-manage-deploy-azure-resources/",
          "adminStudy": {
            "learn": "Microsoft Learn — Monitorar recursos e fazer backup",
            "url": "https://learn.microsoft.com/pt-br/training/paths/az-104-monitor-backup-resources/",
            "focus": "Leia os módulos de Azure Monitor e Log Analytics. Estude configurações de diagnóstico, consultas KQL, regras de alerta e o fluxo de backup e restauração."
          },
          "steps": [
            { "id": "e5-b6-s2", "type": "task", "text": "AZ-900 · Depois dos eps. 19–20, revisar o papel de portal, CLI, PowerShell, Cloud Shell e Advisor. Completar com Azure Arc, IaC e templates ARM e distinguir Service Health de Azure Monitor, Log Analytics, alertas e Application Insights." },
            { "id": "e5-b6-s4", "type": "task", "text": "Conceitos AZ-104 · Distinguir configurações de diagnóstico, consultas KQL e regras de alerta. Explicar em que situação usaria backup e restauração." }
          ],
          "readyWhen": "Consigo decidir se começo por métricas, logs ou Service Health e explicar o que eu recuperaria de um backup.",
          "estimate": "1,5–2 horas",
          "videoStudy": {
            "focus": "Eps. 19–20 · Portal, CLI, PowerShell, Cloud Shell e Azure Advisor."
          },
          "extraReadings": [
            {
              "learn": "Ferramentas de monitoramento",
              "url": "https://learn.microsoft.com/pt-br/training/modules/describe-monitoring-tools-azure/"
            }
          ]
        },
        {
          "id": "e5-b5",
          "code": "5.6",
          "title": "Identidade, segurança e governança",
          "period": "18–22/01/2027",
          "objective": "Entender identidade e segurança e revisar custos e governança. Governança e gerenciamento somam 30–35% da AZ-900, incluindo as ferramentas do bloco anterior.",
          "learn": "Identidade, acesso e segurança",
          "url": "https://learn.microsoft.com/pt-br/training/modules/describe-azure-identity-access-security/",
          "adminStudy": {
            "learn": "Microsoft Learn — Gerenciar identidades e governança",
            "url": "https://learn.microsoft.com/pt-br/training/paths/az-104-manage-identities-governance/",
            "focus": "Leia os módulos de Entra ID, RBAC e governança. Revise usuários e grupos, atribuição e herança de papéis por escopo e avaliação de conformidade por Policy."
          },
          "steps": [
            { "id": "e5-b5-s1", "type": "task", "text": "AZ-900 · Retomar autenticação, autorização, MFA e RBAC. Nos vídeos, Azure AD é o nome antigo do Entra ID e Azure Security Center é o nome antigo do Defender for Cloud. Completar com Entra Domain Services, SSO, acesso sem senha, identidades externas, Acesso Condicional, Zero Trust e defesa em profundidade." },
            { "id": "e5-b5-s2", "type": "task", "text": "AZ-900 · Revisar tags, Policy, locks, calculadora de preços e Cost Management com os vídeos. Completar com Microsoft Purview e diferenciar as ferramentas de governança, estimativa e acompanhamento de custos." },
            { "id": "e5-b5-s4", "type": "task", "text": "Conceitos AZ-104 · Explicar como usuários e grupos recebem permissões por meio do RBAC e como a herança de escopo afeta o acesso. Diferenciar RBAC, Policy e locks." }
          ],
          "readyWhen": "Consigo explicar por que RBAC, Policy e locks resolvem problemas diferentes e identificar ferramentas de custo e implantação.",
          "estimate": "2–3 horas",
          "videoStudy": {
            "focus": "Eps. 25–26, 28–31 e 35–37 · Identidade, segurança, RBAC, governança e custos."
          },
          "extraReadings": [
            {
              "learn": "Governança e conformidade",
              "url": "https://learn.microsoft.com/pt-br/training/modules/describe-features-tools-azure-for-governance-compliance/"
            },
            {
              "learn": "Gerenciamento de custos",
              "url": "https://learn.microsoft.com/pt-br/training/modules/describe-cost-management-azure/"
            }
          ]
        },
        {
          "id": "e5-b7",
          "code": "5.7",
          "title": "Revisão, simulado e exame AZ-900",
          "period": "23–31/01/2027 · opção no fim de dezembro",
          "objective": "Use o simulado para decidir a data da prova. Se quiser tentar em dezembro, antecipe os vídeos e as leituras da AZ-900 dos blocos com data de janeiro.",
          "learn": "Microsoft Learn — avaliação prática, ambiente do exame e agendamento",
          "url": "https://learn.microsoft.com/pt-br/credentials/certifications/azure-fundamentals/",
          "steps": [
            { "id": "e5-b7-n1", "type": "note", "text": "Se o tempo apertar, deixe os eps. 12–16 e 32–33 para depois e priorize os episódios e complementos indicados nos blocos." },
            { "id": "e5-b7-s1", "type": "task", "text": "Fazer a Avaliação de Prática oficial sem consulta e anotar os erros por domínio: conceitos de nuvem, arquitetura e serviços, gerenciamento e governança." },
            { "id": "e5-b7-s2", "type": "task", "text": "Revisar os erros pelo guia oficial, testar a interface no ambiente virtual do exame e repetir a avaliação. Usar 80% em duas tentativas e conseguir justificar as respostas como meta pessoal de prontidão." },
            { "id": "e5-b7-s3", "type": "task", "text": "Com a revisão concluída, escolher a janela da prova e conferir idioma, preço e vagas disponíveis na página oficial da certificação." }
          ],
          "readyWhen": "Consigo explicar meus erros e decidir, com base nos simulados, se tento no fim de dezembro ou na última semana de janeiro.",
          "estimate": "2–3 horas de preparação"
        }
      ]
    },
    {
      "id": "etapa-6",
      "number": 6,
      "title": "Fevereiro: IaC + CI/CD",
      "period": "01/02/2027 – 28/02/2027",
      "objective": "Parar de depender do portal para tudo e automatizar o caminho até deploy.",
      "blocks": [
        {
          "id": "e6-b1",
          "code": "6.1",
          "title": "Terraform — primeiro projeto",
          "period": "01–07/02/2027",
          "objective": "Entender provider, resource, state, plan e apply.",
          "learn": "HashiCorp — Get Started Azure.",
          "url": "https://developer.hashicorp.com/terraform/tutorials/azure-get-started",
          "steps": [
            { "id": "e6-b1-s1", "type": "task", "text": "Realizar Build → Change → Destroy exatamente como no tutorial." }
          ],
          "readyWhen": "Consigo explicar init → plan → apply → destroy.",
          "estimate": "2–3 horas"
        },
        {
          "id": "e6-b2",
          "code": "6.2",
          "title": "Variables + outputs",
          "period": "08–14/02/2027",
          "objective": "Deixar o código reutilizável.",
          "learn": "HashiCorp — Get Started Azure.",
          "url": "https://developer.hashicorp.com/terraform/tutorials/azure-get-started",
          "steps": [
            { "id": "e6-b2-s1", "type": "task", "text": "Continuar o tutorial." },
            { "id": "e6-b2-s2", "type": "task", "text": "Transformar valores fixos em variables." },
            { "id": "e6-b2-s3", "type": "task", "text": "Adicionar outputs." }
          ],
          "readyWhen": "Meu projeto usa variables e outputs.",
          "estimate": "1,5–2 horas"
        },
        {
          "id": "e6-b3",
          "code": "6.3",
          "title": "OpenTofu",
          "period": "15–18/02/2027",
          "objective": "Conhecer a alternativa open-source compatível com Terraform.",
          "learn": "OpenTofu — Getting Started.",
          "url": "https://opentofu.org/docs/",
          "steps": [
            { "id": "e6-b3-s1", "type": "task", "text": "Ler o Getting Started." },
            { "id": "e6-b3-s2", "type": "task", "text": "Comparar o fluxo com o Terraform estudado anteriormente." }
          ],
          "readyWhen": "Consigo explicar a relação entre Terraform e OpenTofu.",
          "estimate": "45–60 minutos"
        },
        {
          "id": "e6-b4",
          "code": "6.4",
          "title": "GitHub Actions",
          "period": "19–28/02/2027",
          "objective": "Criar um pipeline básico.",
          "learn": "GitHub Actions — Quickstart.",
          "url": "https://docs.github.com/pt/actions/get-started/quickstart",
          "steps": [
            { "id": "e6-b4-s1", "type": "task", "text": "Seguir o Quickstart." },
            { "id": "e6-b4-s2", "type": "task", "text": "Fazer o workflow executar em um push." },
            { "id": "e6-b4-s3", "type": "task", "text": "Fazer o workflow produzir um artefato." }
          ],
          "readyWhen": "Tenho um workflow funcionando no GitHub.",
          "estimate": "1,5–2 horas"
        }
      ]
    },
    {
      "id": "etapa-7",
      "number": 7,
      "title": "Março: Observabilidade + arquitetura + projeto",
      "period": "01/03/2027 – 31/03/2027",
      "objective": "Juntar tudo e começar a raciocinar em termos de solução.",
      "blocks": [
        {
          "id": "e7-b1",
          "code": "7.1",
          "title": "Logs + métricas",
          "period": "01–07/03/2027",
          "objective": "Diferenciar logs, métricas e traces.",
          "learn": "Microsoft Learn — Monitor and back up Azure resources.",
          "url": "https://learn.microsoft.com/pt-br/training/paths/az-104-monitor-backup-resources/",
          "steps": [
            { "id": "e7-b1-s1", "type": "task", "text": "Realizar os módulos de Azure Monitor." },
            { "id": "e7-b1-s2", "type": "task", "text": "Observar uma métrica ou um log de laboratório." }
          ],
          "readyWhen": "Consigo escolher qual tipo de dado usaria para investigar 3 problemas.",
          "estimate": "1,5–2 horas"
        },
        {
          "id": "e7-b2",
          "code": "7.2",
          "title": "KQL",
          "period": "08–14/03/2027",
          "objective": "Fazer consultas básicas.",
          "learn": "Microsoft Learn — Azure Monitor / Log Analytics.",
          "url": "https://learn.microsoft.com/pt-br/training/paths/az-104-monitor-backup-resources/",
          "steps": [
            { "id": "e7-b2-s1", "type": "task", "text": "Utilizar o conteúdo de Log Analytics." },
            { "id": "e7-b2-s2", "type": "task", "text": "Realizar cinco queries simples." },
            { "id": "e7-b2-s3", "type": "task", "text": "Salvar as queries no arquivo queries.kql." }
          ],
          "readyWhen": "Tenho 5 queries comentadas.",
          "estimate": "1,5–2 horas"
        },
        {
          "id": "e7-b3",
          "code": "7.3",
          "title": "Arquitetura",
          "period": "15–21/03/2027",
          "objective": "Justificar escolhas técnicas.",
          "learn": "Azure Well-Architected Framework.",
          "url": "https://learn.microsoft.com/azure/well-architected/",
          "steps": [
            { "id": "e7-b3-s1", "type": "task", "text": "Ler os pilares relevantes." },
            { "id": "e7-b3-s2", "type": "task", "text": "Desenhar a arquitetura do projeto final." },
            { "id": "e7-b3-s3", "type": "task", "text": "Escrever cinco decisões técnicas e seus trade-offs." }
          ],
          "readyWhen": "Tenho diagrama + 5 decisões justificadas.",
          "estimate": "2 horas"
        },
        {
          "id": "e7-b4",
          "code": "7.4",
          "title": "Projeto final",
          "period": "22–31/03/2027",
          "objective": "Integrar o roadmap.",
          "learn": "Azure Architecture Center.",
          "url": "https://learn.microsoft.com/azure/architecture/",
          "steps": [
            { "id": "e7-b4-s1", "type": "task", "text": "Montar uma aplicação pequena que integre container, Azure, rede, identidade, IaC, CI/CD e monitoramento." },
            { "id": "e7-b4-s2", "type": "task", "text": "Reutilizar os tutoriais já estudados quando necessário." }
          ],
          "readyWhen": "GitHub com código, Dockerfile, IaC, workflow, README, diagrama e decisões.",
          "estimate": "4–6 horas"
        }
      ]
    }
  ],
  materials: [
    { "name": "Ubuntu — command line", "url": "https://ubuntu.com/tutorials/command-line-for-beginners" },
    { "name": "Ubuntu — user management", "url": "https://ubuntu.com/server/docs/how-to/security/user-management/" },
    { "name": "Microsoft Learn — Network Fundamentals", "url": "https://learn.microsoft.com/pt-br/training/modules/network-fundamentals/" },
    { "name": "Cisco Packet Tracer", "url": "https://www.netacad.com/courses/getting-started-cisco-packet-tracer/1000" },
    { "name": "GNS3 Docs", "url": "https://docs.gns3.com/" },
    { "name": "Docker Get Started", "url": "https://docs.docker.com/get-started/" },
    { "name": "Kubernetes Basics", "url": "https://kubernetes.io/docs/tutorials/kubernetes-basics/" },
    { "name": "Anthropic CCDV-F — guia oficial a partir de 7/12", "url": "https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946771/Claude_Certified_Developer_-_Foundations_Exam_Guide_Updated_Dec_7.pdf" },
    { "name": "AZ-900 — playlist do Adam Marczak", "url": "https://www.youtube.com/playlist?list=PLGjZwEtPN7j-Q59JYso3L4_yoCjj2syrM" },
    { "name": "AZ-900 — guia oficial da prova", "url": "https://learn.microsoft.com/pt-br/credentials/certifications/resources/study-guides/az-900" },
    { "name": "AZ-900 — simulados e agendamento", "url": "https://learn.microsoft.com/pt-br/credentials/certifications/azure-fundamentals/" },
    { "name": "AZ-104 — guia oficial", "url": "https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-104" },
    { "name": "Azure Networking", "url": "https://learn.microsoft.com/pt-br/training/paths/az-104-manage-virtual-networks/" },
    { "name": "Terraform Azure", "url": "https://developer.hashicorp.com/terraform/tutorials/azure-get-started" },
    { "name": "GitHub Actions", "url": "https://docs.github.com/pt/actions/get-started/quickstart" }
  ],
  checkpoint: {
    "intro": "Não precisa marcar tudo como 'domino'. A meta é terminar março com uma base que você consegue demonstrar.",
    "items": [
      { "id": "ckpt-01", "stage": 1, "area": "Linux", "text": "CLI, usuários, permissões, processos, serviços e logs." },
      { "id": "ckpt-02", "stage": 2, "area": "Redes", "text": "TCP/IP, DNS, portas, IP/subnetting e troubleshooting." },
      { "id": "ckpt-03", "stage": 2, "area": "Packet Tracer", "text": "rede pequena funcional + troubleshooting." },
      { "id": "ckpt-04", "stage": 3, "area": "GNS3", "text": "instalação + topologia simples." },
      { "id": "ckpt-05", "stage": 4, "area": "Docker", "text": "imagem, container, Dockerfile e Compose." },
      { "id": "ckpt-06", "stage": 4, "area": "Kubernetes", "text": "Pod, Deployment, Service + deploy/scale/update." },
      { "id": "ckpt-07", "stage": 5, "area": "Azure", "text": "compute, storage, VNet, NSG, Entra ID, RBAC e Monitor." },
      { "id": "ckpt-08", "stage": 6, "area": "Terraform/OpenTofu", "text": "variables, outputs, state e ciclo básico." },
      { "id": "ckpt-09", "stage": 6, "area": "GitHub Actions", "text": "workflow básico." },
      { "id": "ckpt-10", "stage": 7, "area": "Observabilidade", "text": "logs, métricas e KQL." },
      { "id": "ckpt-11", "stage": 7, "area": "Projeto final", "text": "projeto documentado." }
    ],
    "certification": "Em dezembro, priorize a Claude Certified Developer – Foundations (CCDV-F). Em seguida, prepare a AZ-900 na etapa de Azure. As leituras da AZ-104 aprofundam os conceitos de administração abordados nessa etapa."
  }
};
