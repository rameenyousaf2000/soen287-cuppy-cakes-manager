/*
 * auth.js — login.html and register.html
 *
 * Validates the forms and logs the baker in. For now this uses Store (localStorage).
 * Later the same forms will send their data to the server (POST /api/login, /api/register).
 */
Store.seedDemoData();

// If already logged in, skip straight to the dashboard.
if (Store.currentBaker()) {
  window.location.href = 'dashboard.html';
}

function showErrors(form, errors) {
  form.querySelectorAll('[data-error-for]').forEach((p) => {
    const name = p.dataset.errorFor;
    p.textContent = errors[name] || '';
    p.closest('.field').classList.toggle('invalid', Boolean(errors[name]));
  });
  const first = form.querySelector('.field.invalid input');
  if (first) first.focus();
}

function showFormError(message) {
  const box = document.getElementById('form-error');
  box.textContent = message;
  box.hidden = !message;
}

/* ---------- Login ---------- */
const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const username = loginForm.username.value.trim();
    const password = loginForm.password.value;

    const errors = {};
    if (!username) errors.username = 'Please enter your username.';
    if (!password) errors.password = 'Please enter your password.';
    showErrors(loginForm, errors);
    if (Object.keys(errors).length) return showFormError('');

    const result = Store.login(username, password);
    if (!result.ok) {
      loginForm.password.value = '';
      return showFormError(result.error);
    }
    window.location.href = 'dashboard.html';
  });
}

/* ---------- Register ---------- */
const registerForm = document.getElementById('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const bakeryName = registerForm.bakeryName.value.trim();
    const username = registerForm.username.value.trim().toLowerCase();
    const password = registerForm.password.value;
    const confirmPassword = registerForm.confirmPassword.value;

    const errors = {};
    if (bakeryName.length < 2) errors.bakeryName = 'Please enter your bakery name.';
    if (!/^[a-z0-9_-]{3,20}$/.test(username)) {
      errors.username = 'Use 3–20 lowercase letters, numbers, - or _.';
    } else if (Store.findBaker(username)) {
      errors.username = 'That username is already taken.';
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = 'Use at least 8 characters with a letter and a number.';
    }
    if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.';

    showErrors(registerForm, errors);
    if (Object.keys(errors).length) return showFormError('');

    const result = Store.registerBaker({ bakeryName, username, password });
    if (!result.ok) return showFormError(result.error);
    window.location.href = 'dashboard.html';
  });
}
