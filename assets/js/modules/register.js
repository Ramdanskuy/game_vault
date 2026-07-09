/* assets/js/modules/register.js */
import { Auth } from '../auth.js';
import { Validation } from '../validation.js';
import { Toast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('register-form');
    if (!registerForm) return;

    const usernameInput = document.getElementById('username');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirm-password');

    registerForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const username = usernameInput.value;
        const email = emailInput.value;
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        // Reset errors
        resetErrors();

        // Validate fields
        let hasError = false;

        const usernameErr = Validation.validateUsername(username);
        if (usernameErr) {
            showError('group-username', usernameErr);
            hasError = true;
        }

        const emailErr = Validation.validateEmail(email);
        if (emailErr) {
            showError('group-email', emailErr);
            hasError = true;
        } else if (Validation.checkEmailExists(email)) {
            showError('group-email', 'Email ini sudah terdaftar.');
            hasError = true;
        }

        const passwordErr = Validation.validatePassword(password);
        if (passwordErr) {
            showError('group-password', passwordErr);
            hasError = true;
        }

        const confirmPasswordErr = Validation.validateConfirmPassword(password, confirmPassword);
        if (confirmPasswordErr) {
            showError('group-confirm-password', confirmPasswordErr);
            hasError = true;
        }

        if (hasError) return;

        // Register user
        try {
            Auth.register(username, email, password);
            Toast.success('Akun berhasil dibuat!');
            
            // Automatically log in the user
            Auth.login(email, password);

            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);
        } catch (error) {
            Toast.error('Pendaftaran gagal. Silakan coba lagi.');
            console.error(error);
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
