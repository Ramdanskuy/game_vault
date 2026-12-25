/* assets/js/modules/login.js */
import { Auth } from '../auth.js';
import { loginOnline } from '../account.js';
import { isCloudReady, sendPasswordReset } from '../cloud.js';
import { Toast } from '../components/toast.js';
import { Validation } from '../validation.js';
import { setFieldError, setupForm } from '../ui.js';
import './authPage.js';

const form = document.getElementById('login-form');
const email = document.getElementById('email');
const password = document.getElementById('password');
const forgot = document.getElementById('btn-forgot');

sessionStorage.removeItem('gamevault_masuk_lagi'); // lihat askLogin di app.js
isCloudReady().then(ready => { forgot.hidden = !ready; });

setupForm(form,
    () => [
        [email, Validation.validateEmail(email.value.trim())],
        [password, password.value ? null : 'Kata sandi diperlukan.']
    ],
    async () => {
        // Akun demo dan akun lokal dari sebelum ada akun online tetap bisa masuk
        const result = Auth.login(email.value, password.value);
        try {
            if (!result.success) {
                if (!await isCloudReady()) throw new Error(result.message);
                await loginOnline(email.value, password.value);
            }
            window.location.href = 'index.html';
        } catch (error) {
            setFieldError(password, error.message);
            password.focus();
        }
    });

forgot.addEventListener('click', async () => {
    const invalid = Validation.validateEmail(email.value.trim());
    setFieldError(email, invalid);
    if (invalid) {
        email.focus();
        return;
    }
    forgot.disabled = true;
    try {
        await sendPasswordReset(email.value);
        Toast.success('Bila email itu terdaftar, tautan untuk mengganti kata sandi sudah dikirim. Periksa juga folder spam.', 8000);
    } catch (error) {
        Toast.error(error.message);
    }
    forgot.disabled = false;
});

document.getElementById('btn-demo').addEventListener('click', () => {
    Auth.loginDemo();
    window.location.href = 'index.html';
});
