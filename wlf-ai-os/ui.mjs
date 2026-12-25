const dashboardHtml = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow, noarchive">
    <meta name="referrer" content="no-referrer">
    <meta name="description" content="Central privada de operações da WLF Soluções Fiscais.">
    <title>WLF AI OS · Central privada</title>
    <link rel="stylesheet" href="/app.css">
    <script src="/app.js" defer></script>
  </head>
  <body>
    <main class="shell">
      <header class="topbar">
        <a class="brand" href="/" aria-label="WLF AI OS início">
          <span class="brand-mark">W</span>
          <span><strong>WLF</strong><small>AI OPERATING SYSTEM</small></span>
        </a>
        <span class="environment">AMBIENTE PRIVADO</span>
      </header>

      <section class="hero">
        <p class="eyebrow">GESTÃO · INTELIGÊNCIA · GOVERNANÇA</p>
        <h1>Central de Operações</h1>
        <p class="lead">Um único ambiente para acompanhar as operações, os agentes e as decisões da WLF — com rastreabilidade e controle do proprietário.</p>
        <div class="session" id="session-status" role="status" aria-live="polite">
          <span class="status-dot"></span>Verificando sessão protegida…
        </div>
      </section>

      <section class="notice" aria-labelledby="notice-title">
        <span class="notice-icon" aria-hidden="true">✓</span>
        <div>
          <h2 id="notice-title">Base administrativa inicial</h2>
          <p>Esta versão é somente uma estrutura autenticada. Nenhuma tarefa real, aprovação, publicação, movimentação financeira ou operação fiscal está habilitada.</p>
        </div>
      </section>

      <section class="agents-section" aria-labelledby="agents-title">
        <div class="section-heading">
          <div><p class="eyebrow">EQUIPE DIGITAL</p><h2 id="agents-title">Agentes especializados</h2></div>
          <span class="registered-count" id="agent-count">Consultando registro…</span>
        </div>
        <div class="agent-grid" id="agent-grid" aria-live="polite">
          <p class="agent-loading">Carregando registro de agentes…</p>
        </div>
      </section>

      <section class="grid" aria-label="Módulos planejados">
        <article class="module"><span class="module-number">01</span><h2>WLF Central</h2><p>Orquestração de agentes, tarefas, prioridades e estado da operação.</p><span class="tag">Estrutura em desenvolvimento</span></article>
        <article class="module"><span class="module-number">02</span><h2>Radar Tributário</h2><p>Leitura das fontes públicas, curadoria, revisão e aprovação editorial.</p><span class="tag">Somente leitura planejada</span></article>
        <article class="module"><span class="module-number">03</span><h2>WLF-Learn</h2><p>Base de rótulos humanos, benchmark offline e previsões em modo sombra.</p><span class="tag">Prontidão implementada</span></article>
        <article class="module"><span class="module-number">04</span><h2>Auditoria e aprovações</h2><p>Trilha de evidências, decisões do proprietário e histórico imutável.</p><span class="tag">Backend ainda não conectado</span></article>
      </section>

      <section class="bottom">
        <div>
          <p class="eyebrow">PRINCÍPIO DE SEGURANÇA</p>
          <h2>Automação com limites claros.</h2>
          <p>Os agentes podem preparar e analisar. Ações externas e decisões de maior risco permanecem sob aprovação humana explícita.</p>
        </div>
        <a href="https://wlfsolucoesfiscais.online/" rel="noopener noreferrer">Voltar ao site WLF <span aria-hidden="true">↗</span></a>
      </section>

      <footer>WLF Soluções Fiscais · Ambiente administrativo privado · Sem dados de clientes nesta versão.</footer>
    </main>
  </body>
</html>`;

const dashboardCss = `:root{color-scheme:dark;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#071427;color:#edf3fb;font-synthesis:none;text-rendering:optimizeLegibility}
*{box-sizing:border-box}
body{margin:0;min-width:320px;background:radial-gradient(circle at 88% 0%,#203959 0,transparent 32rem),#071427}
.shell{width:min(1120px,calc(100% - 40px));margin:0 auto;padding:26px 0 32px}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:24px;border-bottom:1px solid #263954}
.brand{display:inline-flex;align-items:center;gap:11px;color:inherit;text-decoration:none}
.brand-mark{display:grid;width:42px;height:42px;place-items:center;border-radius:13px;background:#d6b56c;color:#10213a;font-weight:900;font-size:22px}
.brand strong,.brand small{display:block;letter-spacing:.08em}
.brand small{margin-top:3px;font-size:9px;color:#9fb0c8}
.environment,.eyebrow{color:#d9bb7a;font-size:10px;font-weight:800;letter-spacing:.18em}
.hero{padding:68px 0 42px;max-width:800px}
.eyebrow{margin:0 0 15px}
h1{margin:0;font-size:clamp(36px,7vw,62px);line-height:1.03;letter-spacing:-.045em}
.lead{max-width:720px;margin:20px 0 25px;color:#bac8da;font-size:17px;line-height:1.7}
.session{display:inline-flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid #35506e;border-radius:999px;color:#cbd9e9;font-size:13px}
.status-dot{width:8px;height:8px;border-radius:50%;background:#d4ad5d;box-shadow:0 0 0 4px #d4ad5d20}
.session.is-ok .status-dot{background:#62c39c;box-shadow:0 0 0 4px #62c39c20}
.session.is-error .status-dot{background:#df7777;box-shadow:0 0 0 4px #df777720}
.notice{display:flex;align-items:flex-start;gap:15px;padding:19px;border:1px solid #315c58;border-radius:16px;background:#102c32}
.notice-icon{display:grid;flex:0 0 30px;width:30px;height:30px;place-items:center;border-radius:50%;background:#23594e;color:#b7f0d9;font-weight:900}
.notice h2,.module h2,.bottom h2{margin:0 0 8px;font-size:17px}
.notice p,.module p,.bottom p{margin:0;color:#b4c2d4;line-height:1.6;font-size:13px}
.agents-section{margin:30px 0}
.section-heading{display:flex;align-items:end;justify-content:space-between;gap:16px;margin-bottom:15px}
.section-heading h2{margin:0;font-size:22px;letter-spacing:-.02em}
.registered-count{color:#9fb2c9;font-size:11px}
.agent-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.agent-card{padding:16px;border:1px solid #263c58;border-radius:13px;background:#0d1e34}
.agent-card h3{margin:0 0 7px;font-size:14px}
.agent-card p{min-height:42px;margin:0;color:#aebed2;font-size:12px;line-height:1.5}
.agent-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.agent-badge{padding:5px 7px;border-radius:5px;background:#1d344b;color:#b9cbe0;font-size:9px;letter-spacing:.05em}
.agent-badge.pending{background:#493a22;color:#ead19a}
.agent-loading{color:#9fb2c9;font-size:12px}
.agents-error{color:#e6aaaa;font-size:12px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:18px}
.module{min-height:205px;padding:21px;border:1px solid #253a55;border-radius:16px;background:#0d1e34}
.module-number{display:block;margin-bottom:26px;color:#d9bb7a;font-size:11px;letter-spacing:.1em}
.module h2{font-size:16px}
.module p{min-height:64px}
.tag{display:inline-block;margin-top:18px;padding:6px 8px;border-radius:6px;background:#1a2d45;color:#b9c9dc;font-size:10px}
.bottom{display:flex;align-items:center;justify-content:space-between;gap:22px;margin-top:22px;padding:25px;border:1px solid #2b405b;border-radius:16px;background:#0b1b30}
.bottom>div{max-width:660px}
.bottom h2{font-size:20px}
.bottom a{color:#e0c17e;text-decoration:none;font-size:13px;font-weight:700;white-space:nowrap}
footer{padding-top:24px;color:#788da9;font-size:11px;text-align:center}
@media(max-width:850px){.grid{grid-template-columns:repeat(2,1fr)}.agent-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.shell{width:min(100% - 28px,1120px);padding-top:18px}.environment{font-size:8px}.hero{padding:48px 0 30px}.lead{font-size:15px}.grid,.agent-grid{grid-template-columns:1fr}.module{min-height:auto}.module p{min-height:auto}.bottom{align-items:flex-start;flex-direction:column}.section-heading{align-items:flex-start;flex-direction:column}}`;

const dashboardJs = `const statusElement=document.querySelector('#session-status');

async function loadSession(){
  if(!statusElement)return;
  try{
    const response=await fetch('/api/session',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{accept:'application/json'}});
    if(!response.ok)throw new Error('Sessão não autorizada.');
    const session=await response.json();
    if(session.authenticated!==true||session.actor!=='owner')throw new Error('Sessão não autorizada.');
    statusElement.classList.add('is-ok');
    statusElement.textContent='Sessão autenticada · proprietário';
  }catch{
    statusElement.classList.add('is-error');
    statusElement.textContent='Não foi possível confirmar a sessão. Atualize a autenticação.';
  }
}

async function loadAgents(){
  const grid=document.querySelector('#agent-grid');
  const count=document.querySelector('#agent-count');
  if(!grid||!count)return;
  try{
    const response=await fetch('/api/agents',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{accept:'application/json'}});
    if(!response.ok)throw new Error('Registro indisponível.');
    const result=await response.json();
    if(!Array.isArray(result.agents))throw new Error('Resposta inválida.');
    count.textContent=String(result.agents.length)+' agentes registrados · sem execução automática';
    grid.replaceChildren();
    for(const agent of result.agents){
      const card=document.createElement('article');
      card.className='agent-card';
      const heading=document.createElement('h3');
      heading.textContent=String(agent.name??'Agente sem nome');
      const description=document.createElement('p');
      description.textContent=String(agent.purpose??'Função não informada');
      const meta=document.createElement('div');
      meta.className='agent-meta';
      const state=document.createElement('span');
      state.className='agent-badge pending';
      state.textContent=agent.status==='registered_not_running'?'REGISTRADO · NÃO EXECUTA':'STATUS NÃO CONFIRMADO';
      const approval=document.createElement('span');
      approval.className='agent-badge';
      approval.textContent=agent.mayApprove===true?'APROVAÇÃO NÃO PERMITIDA':'SEM PODER DE APROVAÇÃO';
      meta.append(state,approval);
      card.append(heading,description,meta);
      grid.append(card);
    }
  }catch{
    count.textContent='Registro indisponível';
    grid.replaceChildren();
    const error=document.createElement('p');
    error.className='agents-error';
    error.textContent='Não foi possível consultar o registro de agentes.';
    grid.append(error);
  }
}

loadSession();
loadAgents();`;

export const ADMIN_UI = Object.freeze({
  '/': { body: dashboardHtml, type: 'text/html; charset=utf-8' },
  '/index.html': { body: dashboardHtml, type: 'text/html; charset=utf-8' },
  '/app.css': { body: dashboardCss, type: 'text/css; charset=utf-8' },
  '/app.js': { body: dashboardJs, type: 'application/javascript; charset=utf-8' },
});
