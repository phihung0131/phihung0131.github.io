import type { ApiError, ContactMessage, ErrorCode } from '@portfolio/contract';
import type { Strings } from '../i18n/strings';
import { $, $$ } from './dom';

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

function loadTurnstile(): Promise<Turnstile> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject());
    script.onerror = reject;
    document.head.append(script);
  });
}

function startForm(form: HTMLFormElement) {
  const messages = JSON.parse(form.dataset.messages ?? '{}') as Strings['form'];
  const status = $('[data-form-status]', form);
  const button = $<HTMLButtonElement>('button', form);
  const widget = $('[data-turnstile]', form);
  const fields = $$<HTMLInputElement | HTMLTextAreaElement>('input[name], textarea', form).filter(
    (field) => field.type !== 'hidden',
  );
  if (!status || !button || !widget) return;

  let token = '';
  let resetCaptcha = () => {};

  const report = (state: 'sending' | 'success' | 'error', message: string) => {
    status.dataset.state = state;
    status.textContent = message;
    button.disabled = state === 'sending';
    button.textContent = state === 'sending' ? messages.sending : messages.submit;
  };

  const errorText = (code: ErrorCode | undefined) => {
    if (code === 'rate_limited') return messages.rateLimited;
    if (code === 'captcha_failed') return messages.captcha;
    if (code === 'invalid_input') return messages.invalid;
    return messages.failed;
  };

  let captcha: 'idle' | 'loading' | 'ready' = 'idle';

  // The bot check loads only when a visitor starts to use the form. After a failure, the next
  // use of the form tries again.
  async function startCaptcha(area: HTMLElement) {
    if (captcha !== 'idle') return;
    captcha = 'loading';
    try {
      const turnstile = await loadTurnstile();
      const id = turnstile.render(area, {
        sitekey: form.dataset.siteKey,
        theme: 'dark',
        size: 'flexible',
        language: form.dataset.locale,
        callback: (value: string) => {
          token = value;
        },
        'expired-callback': () => {
          token = '';
        },
      });
      resetCaptcha = () => {
        token = '';
        turnstile.reset(id);
      };
      captcha = 'ready';
    } catch {
      captcha = 'idle';
      report('error', messages.failed);
    }
  }
  form.addEventListener('focusin', () => startCaptcha(widget));

  for (const field of fields)
    field.addEventListener('input', () => field.removeAttribute('aria-invalid'));

  function findInvalid() {
    // The API trims values before it checks their length.
    for (const field of fields) field.value = field.value.trim();
    const invalid = fields.filter(
      (field) => !field.validity.valid || field.value.length < Math.max(field.minLength, 1),
    );
    for (const field of invalid) field.setAttribute('aria-invalid', 'true');
    return invalid[0];
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const invalid = findInvalid();
    if (invalid) {
      report('error', messages.invalid);
      invalid.focus();
      return;
    }
    if (!token) {
      report('error', messages.captcha);
      await startCaptcha(widget);
      return;
    }

    const data = new FormData(form);
    const message: ContactMessage = {
      name: String(data.get('name')),
      email: String(data.get('email')),
      body: String(data.get('body')),
      locale: form.dataset.locale as ContactMessage['locale'],
      turnstileToken: token,
    };
    report('sending', '');
    try {
      const response = await fetch(form.dataset.action ?? '', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message),
        credentials: 'omit',
      });
      if (response.ok) {
        form.reset();
        report('success', messages.success);
      } else {
        const body = (await response.json().catch(() => null)) as ApiError | null;
        report('error', errorText(body?.error.code));
      }
    } catch {
      report('error', messages.failed);
    }
    // A token works once, whatever the outcome.
    resetCaptcha();
  });
}

const form = $<HTMLFormElement>('[data-contact-form]');
if (form) startForm(form);
