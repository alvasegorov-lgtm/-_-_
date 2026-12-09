(() => {
  'use strict';

  // Эндпоинт Formspree для приёма заявок.
  const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xzegdrzv';

  // Единственный источник форматов и цен. Ключ — подпись, она же уходит в письмо.
  const FORMATS = {
    'Лепка руками': { price: 1800 },
    'Гончарный круг': { price: 2400 }
  };

  const form = document.getElementById('booking-form');
  const radios = Array.from(document.querySelectorAll('input[name="format"]'));
  const nameInput = document.getElementById('name');
  const contactInput = document.getElementById('contact');
  const status = document.getElementById('form-status');
  const formatError = document.getElementById('format-error');
  const formatHint = document.getElementById('format-hint');
  const selectionFormat = document.getElementById('selection-format');
  const selectionPrice = document.getElementById('selection-price');
  const priceField = document.getElementById('format-price-field');
  const formatField = document.getElementById('format-field');
  const submitButton = form.querySelector('button[type="submit"]');
  const gotchaInput = form.elements['_gotcha'];

  // Браузеры иногда подставляют автозаполнение даже в скрытое поле honeypot.
  // Принудительно очищаем его при загрузке (и после неё — автозаполнение бывает отложенным),
  // чтобы реальный пользователь не отсекался как бот.
  const clearGotcha = () => {
    if (gotchaInput) gotchaInput.value = '';
  };
  clearGotcha();
  window.addEventListener('load', clearGotcha);
  window.addEventListener('pageshow', clearGotcha);
  setTimeout(clearGotcha, 500);

  const fieldErrors = {
    name: document.getElementById('name-error'),
    contact: document.getElementById('contact-error')
  };

  const fields = { name: nameInput, contact: contactInput };

  const formatPrice = (value) =>
    `${new Intl.NumberFormat('ru-RU').format(value)}\u00A0₽`;

  const getSelectedFormat = () => {
    const checked = radios.find((radio) => radio.checked);
    return checked ? checked.value : null;
  };

  function updateSummary() {
    const label = getSelectedFormat();
    const format = label ? FORMATS[label] : null;

    selectionFormat.textContent = label || 'Формат не выбран';
    selectionPrice.textContent = format ? formatPrice(format.price) : '';
    if (formatField) {
      formatField.value = label || '';
    }
    if (priceField) {
      priceField.value = format ? String(format.price) : '';
    }

    formatHint.textContent = format
      ? `Выбрано: ${label} · ${formatPrice(format.price)}. `
      : 'Формат пока не выбран. ';

    const hintLink = document.createElement('a');
    hintLink.href = '#booking';
    hintLink.textContent = 'Перейти к заявке';
    formatHint.append(hintLink);

    document.querySelectorAll('[data-format-card]').forEach((card) => {
      const input = card.querySelector('input[name="format"]');
      card.classList.toggle('is-selected', Boolean(input && input.checked));
    });
  }

  function clearStatus() {
    status.textContent = '';
    status.removeAttribute('data-state');
  }

  function clearFieldError(field) {
    const errorElement = fieldErrors[field];
    if (!errorElement) return;
    errorElement.textContent = '';
    errorElement.hidden = true;
    fields[field].removeAttribute('aria-invalid');
  }

  function clearFormatError() {
    formatError.textContent = '';
    formatError.hidden = true;
    radios.forEach((radio) => radio.removeAttribute('aria-invalid'));
  }

  function showError(field, message) {
    if (field === 'format') {
      formatError.textContent = message;
      formatError.hidden = false;
      radios.forEach((radio) => radio.setAttribute('aria-invalid', 'true'));
      return;
    }

    const errorElement = fieldErrors[field];
    errorElement.textContent = message;
    errorElement.hidden = false;
    fields[field].setAttribute('aria-invalid', 'true');
  }

  function focusField(field) {
    if (field === 'format') {
      if (radios[0]) radios[0].focus();
      return;
    }
    fields[field].focus();
  }

  function isValidContact(value) {
    if (value.includes('@')) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
    }
    if (!/^[\d\s()+-]+$/.test(value)) return false;
    const digits = value.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  }

  function validate() {
    const errors = [];

    if (!getSelectedFormat()) {
      errors.push({ field: 'format', message: 'Выберите формат занятия' });
    }

    const name = nameInput.value.trim();
    if (!name) {
      errors.push({ field: 'name', message: 'Укажите имя' });
    } else if (name.length < 2) {
      errors.push({ field: 'name', message: 'Имя должно быть не короче 2 символов' });
    }

    const contact = contactInput.value.trim();
    if (!contact) {
      errors.push({ field: 'contact', message: 'Укажите телефон или email' });
    } else if (!isValidContact(contact)) {
      errors.push({ field: 'contact', message: 'Проверьте телефон или email' });
    }

    return errors;
  }

  radios.forEach((radio) => {
    radio.addEventListener('change', () => {
      clearStatus();
      clearFormatError();
      updateSummary();
    });
  });

  Object.entries(fields).forEach(([field, input]) => {
    input.addEventListener('input', () => {
      clearStatus();
      clearFieldError(field);
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    // Honeypot _gotcha: заполнен только у ботов. Значение, совпадающее с именем
    // или контактом, — следы браузерного автозаполнения: просто очищаем его.
    if (gotchaInput) {
      const honeypot = gotchaInput.value.trim();
      const isAutofill = honeypot &&
        (honeypot === nameInput.value.trim() || honeypot === contactInput.value.trim());
      if (isAutofill) {
        gotchaInput.value = '';
      } else if (honeypot) {
        console.warn('[Форма] Обнаружен бот (honeypot заполнен). Отправка отменена');
        return;
      }
    }

    clearStatus();
    clearFormatError();
    clearFieldError('name');
    clearFieldError('contact');

    const errors = validate();
    if (errors.length) {
      errors.forEach(({ field, message }) => showError(field, message));
      focusField(errors[0].field);
      return;
    }

    const label = getSelectedFormat();
    const payload = {
      format: label,
      price: FORMATS[label].price,
      name: nameInput.value.trim(),
      contact: contactInput.value.trim(),
      submittedAt: new Date().toISOString()
    };

    submitButton.disabled = true;
    submitButton.textContent = 'Отправляем…';

    try {
      const body = new URLSearchParams({
        format: payload.format,
        price: String(payload.price),
        name: payload.name,
        contact: payload.contact
      });

      const response = await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json'
        },
        body
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      status.dataset.state = 'success';
      status.textContent = 'Заявка отправлена. Свяжемся с вами, чтобы согласовать время';
      form.reset();
      updateSummary();
    } catch (error) {
      console.error('[Форма] Не удалось отправить заявку:', error);
      status.dataset.state = 'error';
      status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз или свяжитесь со студией';
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Отправить заявку';
    }
  });

  // Цены в карточках тоже берём из общего источника.
  document.querySelectorAll('[data-format-card]').forEach((card) => {
    const input = card.querySelector('input[name="format"]');
    const priceElement = card.querySelector('.format-price');
    const format = input ? FORMATS[input.value] : null;
    if (format && priceElement) {
      priceElement.textContent = formatPrice(format.price);
    }
  });

  updateSummary();
})();
