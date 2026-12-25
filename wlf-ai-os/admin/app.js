const statusElement = document.querySelector('#session-status');

async function loadSession() {
  if (!statusElement) return;

  try {
    const response = await fetch('/api/session', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error('Sessão não autorizada.');

    const session = await response.json();
    if (session.authenticated !== true || session.actor !== 'owner') {
      throw new Error('Sessão não autorizada.');
    }

    statusElement.classList.add('is-ok');
    statusElement.textContent = 'Sessão autenticada · proprietário';
  } catch {
    statusElement.classList.add('is-error');
    statusElement.textContent = 'Não foi possível confirmar a sessão. Atualize a autenticação.';
  }
}

loadSession();
