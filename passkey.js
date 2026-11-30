(function () {
  'use strict';

  const providerButton = document.getElementById('login-btn');
  const button = document.getElementById('passkey-login');
  const status = document.getElementById('passkey-status');
  const add = document.getElementById('passkey-add');
  const exit = document.getElementById('edit-exit');
  const link = document.getElementById('passkey-link');
  const panel = document.getElementById('passkey-link-panel');
  const linkValue = document.getElementById('passkey-link-value');
  const copy = document.getElementById('passkey-link-copy');
  const webauthn = window.PublicKeyCredential;
  const enrollment = /^#passkey=([a-f0-9]{64})$/.exec(window.location.hash)?.[1];

  const pairing = /^#pair-passkey=([a-f0-9]{64})$/.exec(window.location.hash)?.[1];

  if (enrollment || pairing) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    button.textContent = 'Criar passkey';
  }

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  const supported = window.isSecureContext && webauthn && navigator.credentials?.create && navigator.credentials?.get;
  function updateButton() {
    button.hidden = providerButton.hidden || !supported;
    add.hidden = exit.hidden || !supported;
    link.hidden = exit.hidden;
    if (exit.hidden) {
      panel.hidden = true;
      linkValue.value = '';
    }
  }
  const observer = new MutationObserver(updateButton);
  for (const target of [providerButton, exit]) {
    observer.observe(target, { attributes: true, attributeFilter: ['hidden'] });
  }
  updateButton();
  if ((enrollment || pairing) && !supported) {
    showStatus('Abra o link em uma versão atualizada do Edge, Chrome, Firefox ou Safari para criar a passkey.');
  }

  function decode(value) {
    return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  }

  function encode(value) {
    return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function publicKeyOptions(options, create) {
    const parse = create ? webauthn.parseCreationOptionsFromJSON : webauthn.parseRequestOptionsFromJSON;
    if (parse) return parse.call(webauthn, options);
    const converted = { ...options, challenge: decode(options.challenge) };
    if (create) converted.user = { ...options.user, id: decode(options.user.id) };
    const list = create ? 'excludeCredentials' : 'allowCredentials';
    if (options[list]) converted[list] = options[list].map(item => ({ ...item, id: decode(item.id) }));
    return converted;
  }

  function credentialJson(credential, create) {
    if (credential.toJSON) return credential.toJSON();
    const data = credential.response;
    const response = { clientDataJSON: encode(data.clientDataJSON) };
    if (create) {
      response.attestationObject = encode(data.attestationObject);
      response.transports = data.getTransports?.();
    } else {
      response.authenticatorData = encode(data.authenticatorData);
      response.signature = encode(data.signature);
      if (data.userHandle) response.userHandle = encode(data.userHandle);
    }
    return { id: credential.id, rawId: encode(credential.rawId), type: credential.type,
      clientExtensionResults: credential.getClientExtensionResults(), response };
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
        passkey_link_invalid: 'O link foi usado ou expirou. Gere outro pelo PC.',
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
      const credential = await navigator.credentials.create({ publicKey: publicKeyOptions(options, true) });
      await call('add-verify', { credential: credentialJson(credential, true) });
      showStatus('Passkey adicionada. Agora você pode usá-la para entrar no roadmap.');
    } catch (error) {
      showStatus(error.name === 'NotAllowedError' ? 'O cadastro da passkey foi cancelado ou expirou.' : error.message);
    } finally {
      add.disabled = false;
    }
  });

  link.addEventListener('click', async function () {
    link.disabled = true;
    try {
      const { url } = await call('create-link');
      linkValue.value = url;
      panel.hidden = false;
      linkValue.select();
      showStatus('Passe o link ao seu celular em até 10 minutos.');
    } catch (error) {
      showStatus(error.message);
    } finally {
      link.disabled = false;
    }
  });
  copy.addEventListener('click', async function () {
    linkValue.select();
    try {
      await navigator.clipboard.writeText(linkValue.value);
      showStatus('Link copiado. Abra-o no navegador do celular.');
    } catch {
      showStatus('Copie o link selecionado e abra-o no navegador do celular.');
    }
  });

  button.addEventListener('click', async function () {
    button.disabled = true;
    showStatus('');
    try {
      if (enrollment || pairing) {
        const prefix = pairing ? 'pair' : 'register';
        const token = pairing ? { pairing } : { enrollment };
        const options = await call(prefix + '-options', token);
        const credential = await navigator.credentials.create({ publicKey: publicKeyOptions(options, true) });
        await call(prefix + '-verify', { ...token, credential: credentialJson(credential, true) });
      } else {
        const options = await call('login-options');
        const credential = await navigator.credentials.get({ publicKey: publicKeyOptions(options, false) });
        await call('login-verify', { credential: credentialJson(credential, false) });
      }
      window.location.reload();
    } catch (error) {
      showStatus(error.name === 'NotAllowedError' ? 'A confirmação da passkey foi cancelada ou expirou.' : error.message);
      button.disabled = false;
    }
  });
}());
