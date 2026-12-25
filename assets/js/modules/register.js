/* assets/js/modules/register.js */
import { Auth } from '../auth.js';
import { Validation } from '../validation.js';
import { Toast } from '../components/toast.js';
import { setupAuthForm } from './authPage.js';

const form = document.getElementById('register-form');
const username = document.getElementById('username');
const email = document.getElementById('email');
const password = document.getElementById('password');
const confirm = document.getElementById('confirm-password');

setupAuthForm(form,
    () => [
        [username, Validation.validateUsername(username.value)],
        [email, Validation.validateEmail(email.value.trim())
            || (Validation.checkEmailExists(email.value.trim()) && 'Email ini sudah terdaftar.')],
        [password, Validation.validatePassword(password.value)],
        [confirm, Validation.validateConfirmPassword(password.value, confirm.value)]
    ],
    () => {
        try {
            Auth.register(username.value, email.value, password.value);
            Auth.login(email.value, password.value);
            window.location.href = 'index.html';
        } catch (error) {
            console.error(error);
            Toast.error('Akun gagal dibuat karena penyimpanan browser penuh atau diblokir.');
        }
    });
