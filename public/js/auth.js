/*
 * auth.js — login and register forms. The server checks the password and creates the session.
 */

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

// Disables the button while waiting for the server, so it can't be clicked twice.
function setBusy(button, busy, label) {
  button.disabled = busy;
  button.textContent = busy ? 'Please wait…' : label;
}

// If already logged in, skip straight to the dashboard.
Store.currentBaker().then((result) => {
  if (result.ok && result.baker) window.location.href = 'dashboard.html';
});

/* ---------- Login ---------- */
const loginForm = document.getElementById('login-form');
if (loginForm) {
  const button = loginForm.querySelector('button[type="submit"]');
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const username = loginForm.username.value.trim();
    const password = loginForm.password.value;

    const errors = {};
    if (!username) errors.username = 'Please enter your username.';
    if (!password) errors.password = 'Please enter your password.';
    showErrors(loginForm, errors);
    if (Object.keys(errors).length) return showFormError('');

    setBusy(button, true, 'Log in');
    const result = await Store.login(username, password);
    setBusy(button, false, 'Log in');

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
  const button = registerForm.querySelector('button[type="submit"]');
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const bakeryName = registerForm.bakeryName.value.trim();
    const username = registerForm.username.value.trim().toLowerCase();
    const password = registerForm.password.value;
    const confirmPassword = registerForm.confirmPassword.value;

    const errors = {};
    if (bakeryName.length < 2) errors.bakeryName = 'Please enter your bakery name.';
    if (!/^[a-z0-9_-]{3,20}$/.test(username)) errors.username = 'Use 3–20 lowercase letters, numbers, - or _.';
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = 'Use at least 8 characters with a letter and a number.';
    }
    if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.';

    showErrors(registerForm, errors);
    if (Object.keys(errors).length) return showFormError('');

    setBusy(button, true, 'Create account');
    const result = await Store.registerBaker({ bakeryName, username, password });
    setBusy(button, false, 'Create account');

    if (!result.ok) {
      showErrors(registerForm, result.errors); // e.g. "That username is already taken."
      return showFormError(result.error);
    }
    window.location.href = 'dashboard.html';
  });
}
