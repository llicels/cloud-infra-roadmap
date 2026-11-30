(function () {
  'use strict';

  const providerButton = document.getElementById('login-btn');
  const button = document.getElementById('passkey-login');
  const status = document.getElementById('passkey-status');
  const add = document.getElementById('passkey-add');
  const exit = document.getElementById('edit-exit');
  const webauthn = window.PublicKeyCredential;
  const enrollment = /^#passkey=([a-f0-9]{64})$/.exec(window.location.hash)?.[1];

  if (enrollment) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    button.textContent = 'Criar passkey';
  }

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  const supported = window.isSecureContext && webauthn &&
    typeof webauthn.parseCreationOptionsFromJSON === 'function' &&
    typeof webauthn.parseRequestOptionsFromJSON === 'function';
  function updateButton() {
    button.hidden = providerButton.hidden || !supported;
    add.hidden = exit.hidden || !supported;
  }
  const observer = new MutationObserver(updateButton);
  for (const target of [providerButton, exit]) {
    observer.observe(target, { attributes: true, attributeFilter: ['hidden'] });
  }
  updateButton();
  if (enrollment && !supported) {
    showStatus('Abra o link em uma versão atualizada do Edge, Chrome, Firefox ou Safari para criar a passkey.');
  }

  async function call(action, extra = {}) {
    const response = await fetch('/auth/passkey', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...extra })
    });
    const value = await response.json();
    if (!response.ok) {
      const errors = {
        passkey_not_registered: 'A passkey ainda não foi criada. Abra o link de configuração.',
        passkey_already_registered: 'Esta passkey já está cadastrada.',
        owner_required: 'Entre no modo edição antes de adicionar uma passkey.',
        passkey_enrollment_invalid: 'O link de configuração expirou ou é inválido.',
        passkey_challenge_expired: 'A solicitação expirou. Tente de novo pelo botão.',
        passkey_not_verified: 'A passkey não foi reconhecida pelo site.'
      };
      throw new Error(errors[value.error] || 'A autenticação com passkey falhou. Tente novamente.');
    }
    return value;
  }

  add.addEventListener('click', async function () {
    add.disabled = true;
    showStatus('');
    try {
      const options = await call('add-options');
      const credential = await navigator.credentials.create({ publicKey: webauthn.parseCreationOptionsFromJSON(options) });
      await call('add-verify', { credential: credential.toJSON() });
      showStatus('Passkey adicionada. Agora você pode usá-la para entrar no roadmap.');
    } catch (error) {
      showStatus(error.name === 'NotAllowedError' ? 'O cadastro da passkey foi cancelado ou expirou.' : error.message);
    } finally {
      add.disabled = false;
    }
  });

  button.addEventListener('click', async function () {
    button.disabled = true;
    showStatus('');
    try {
      if (enrollment) {
        const options = await call('register-options', { enrollment });
        const credential = await navigator.credentials.create({ publicKey: webauthn.parseCreationOptionsFromJSON(options) });
        await call('register-verify', { enrollment, credential: credential.toJSON() });
      } else {
        const options = await call('login-options');
        const credential = await navigator.credentials.get({ publicKey: webauthn.parseRequestOptionsFromJSON(options) });
        await call('login-verify', { credential: credential.toJSON() });
      }
      window.location.reload();
    } catch (error) {
      showStatus(error.name === 'NotAllowedError' ? 'A confirmação da passkey foi cancelada ou expirou.' : error.message);
      button.disabled = false;
    }
  });
}());
