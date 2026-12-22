import { AccountPage, AccountSubmit } from './AccountPage';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Input from '../../components/common/Input';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services';
import { extractMessage } from '../../services/api';

const ResetPassword = () => {
  const { token: pathToken } = useParams();
  const { hash } = useLocation();
  const token = hash.slice(1) || pathToken;
  const validToken = /^[a-f0-9]{64}$/i.test(token);
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!validToken) return;
    if (form.password.length < 8) {
      toast.error('Password minimal 8 karakter');
      return;
    }
    if (form.password !== form.confirm) {
      toast.error('Konfirmasi kata sandi tidak cocok');
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword(token, form.password);
      toast.success('Kata sandi berhasil diubah. Silakan masuk.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(extractMessage(err, 'Reset password gagal'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccountPage title={<>Kata sandi <em>baru</em></>} subtitle={validToken
      ? "Gunakan minimal 8 karakter."
      : <>Tautan ini tidak valid. <Link className="underline" to="/forgot-password">Minta tautan baru</Link></>}>
        {validToken && (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Input
              label="Kata sandi baru"
              type="password"
              name="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
              required
              autoComplete="new-password"
              minLength={8}
            />
            <Input
              label="Konfirmasi kata sandi"
              type="password"
              name="confirm"
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
              placeholder="••••••••"
              required
              autoComplete="new-password"
              minLength={8}
            />
            <AccountSubmit busy={loading}>Simpan kata sandi</AccountSubmit>
          </form>
        )}
        <p className="text-sm text-center text-stone-600 mt-5">
          <Link to="/login" className="clinic-link underline underline-offset-4">Kembali untuk masuk</Link>
        </p>
    </AccountPage>
  );
};

export default ResetPassword;
