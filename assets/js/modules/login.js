/* assets/js/modules/login.js */
import { Auth } from '../auth.js';
import { Validation } from '../validation.js';
import { Toast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    if (!loginForm) return;

    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const email = emailInput.value;
        const password = passwordInput.value;

        // Reset errors
        resetErrors();

        // Validate inputs
        let hasError = false;
        
        const emailErr = Validation.validateEmail(email);
        if (emailErr) {
            showError('group-email', emailErr);
            hasError = true;
        }

        const passwordErr = Validation.validatePassword(password);
        if (passwordErr) {
            showError('group-password', passwordErr);
            hasError = true;
        }

        if (hasError) return;

        // Attempt login
        const result = Auth.login(email, password);
        if (result.success) {
            Toast.success(`Selamat datang kembali, ${result.user.username}!`);
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);
        } else {
            Toast.error(result.message);
        }
    });

    function showError(groupId, message) {
        const group = document.getElementById(groupId);
        if (group) {
            group.classList.add('has-error');
            const errorMsg = group.querySelector('.form-error-msg');
            if (errorMsg) {
                errorMsg.textContent = message;
            }
        }
    }

    function resetErrors() {
        const groups = document.querySelectorAll('.form-group');
        groups.forEach(g => g.classList.remove('has-error'));
    }
});
