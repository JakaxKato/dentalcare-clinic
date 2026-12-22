import { AccountPage, AccountSubmit } from './AccountPage';
import Transition from '../../components/common/Transition';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Input from '../../components/common/Input';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services';
import { extractMessage } from '../../services/api';

const ForgotPassword = () => {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authService.forgotPassword(email);
      setSent(true);
    } catch (err) {
      toast.error(extractMessage(err, 'Gagal mengirim email reset'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccountPage title={<>Lupa <em>kata sandi?</em></>}
      subtitle="Masukkan email yang Anda gunakan saat mendaftar.">
        {sent ? (
          <Transition role="status" className="clinic-tint rounded-xl p-5">
            Jika email <strong>{email}</strong> terdaftar, tautan reset password telah dikirim.
            Periksa kotak masuk dan folder spam. Tautan berlaku 30 menit.
          </Transition>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Input
              label="Email"
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="anda@email.com"
              required
              autoComplete="email"
            />
            <AccountSubmit busy={loading}>Kirim tautan</AccountSubmit>
          </form>
        )}

        <p className="text-sm text-center text-stone-600 mt-5">
          <Link to="/login" className="clinic-link underline underline-offset-4">Kembali untuk masuk</Link>
        </p>
    </AccountPage>
  );
};

export default ForgotPassword;
