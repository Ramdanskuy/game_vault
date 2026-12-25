/* assets/js/modules/register.js */
import { Auth } from '../auth.js';
import { registerOnline } from '../account.js';
import { CloudError, isCloudReady } from '../cloud.js';
import { Validation } from '../validation.js';
import { Toast } from '../components/toast.js';
import { setFieldError, setupForm } from '../ui.js';
import './authPage.js';

const form = document.getElementById('register-form');
const username = document.getElementById('username');
const email = document.getElementById('email');
const password = document.getElementById('password');
const confirm = document.getElementById('confirm-password');

isCloudReady().then(ready => {
    if (ready) document.getElementById('register-lead').textContent = 'Rak tersimpan online, jadi bisa dibuka dari HP dan laptop.';
});

setupForm(form,
    () => [
        [username, Validation.validateUsername(username.value)],
        [email, Validation.validateEmail(email.value.trim())
            || (Validation.checkEmailExists(email.value.trim()) && 'Email ini sudah terdaftar.')],
        [password, Validation.validatePassword(password.value)],
        [confirm, Validation.validateConfirmPassword(password.value, confirm.value)]
    ],
    async () => {
        try {
            if (await isCloudReady()) {
                await registerOnline(username.value, email.value, password.value);
            } else {
                Auth.register(username.value, email.value, password.value);
                Auth.login(email.value, password.value);
            }
            window.location.href = 'index.html';
        } catch (error) {
            if (error instanceof CloudError) {
                const input = error.code === 'WEAK_PASSWORD' ? password : email;
                setFieldError(input, error.message);
                input.focus();
                return;
            }
            console.error(error);
            Toast.error('Akun gagal dibuat karena penyimpanan browser penuh atau diblokir.');
        }
    });
