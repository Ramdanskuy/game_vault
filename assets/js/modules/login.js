/* assets/js/modules/login.js */
import { Auth } from '../auth.js';
import { Validation } from '../validation.js';
import { setFieldError } from '../ui.js';
import { setupAuthForm } from './authPage.js';

const form = document.getElementById('login-form');
const email = document.getElementById('email');
const password = document.getElementById('password');

setupAuthForm(form,
    () => [
        [email, Validation.validateEmail(email.value.trim())],
        [password, password.value ? null : 'Kata sandi diperlukan.']
    ],
    () => {
        const result = Auth.login(email.value, password.value);
        if (result.success) {
            window.location.href = 'index.html';
        } else {
            setFieldError(password, result.message);
            password.focus();
        }
    });

document.getElementById('btn-demo').addEventListener('click', () => {
    Auth.loginDemo();
    window.location.href = 'index.html';
});
