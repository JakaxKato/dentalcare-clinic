import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import Input from '../../components/common/Input';
import { useAuth } from '../../context/AuthContext';
import { AccountPage, AccountSubmit } from './AccountPage';
import { useToast } from '../../context/ToastContext';
import { extractMessage } from '../../services/api';

const loginSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const booking = location.state?.from === '/appointment' && location.state.booking;
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = async (form) => {
    try {
      const user = await login(form);
      const from = location.state?.from;
      const canReturn = typeof from === 'string' &&
        (from.startsWith(`/${user.role}/`) || from.startsWith('/print/prescription/') ||
          (from === '/appointment' && user.role === 'patient'));
      if (canReturn) {
        navigate(from, {
          replace: true,
          state: from === '/appointment' ? { booking: location.state.booking } : null,
        });
        return;
      }
      const target =
        user.role === 'admin'
          ? '/admin/dashboard'
          : user.role === 'dentist'
            ? '/dentist/dashboard'
            : '/patient/dashboard';
      navigate(target, { replace: true });
    } catch (error) {
      toast.error(error.response?.status === 401 ? 'Email atau kata sandi salah.' : extractMessage(error, 'Gagal masuk'));
    }
  };

  return (
    <AccountPage booking={booking}>
      <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
        <Input
          label="Email"
          type="email"
          placeholder="nama@email.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Kata sandi"
          type="password"
          placeholder="Masukkan kata sandi"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="text-right text-sm">
          <Link to="/forgot-password" className="font-medium text-brand-900 hover:underline dark:text-brand-300">
            Lupa kata sandi?
          </Link>
        </div>
        <AccountSubmit busy={isSubmitting}>Masuk</AccountSubmit>
      </form>
      <p className="clinic-muted mt-5 text-center">
        Belum punya akun?{' '}
        <Link to="/register" state={booking ? location.state : null} className="clinic-link border-b border-brand-500">
          Daftar sekarang
        </Link>
      </p>
      <details className="clinic-rule mt-7 border-t pt-4 text-sm">
        <summary className="cursor-pointer font-medium">Lihat akun demo</summary>
        <ul className="clinic-muted mt-3 space-y-1">
            {import.meta.env.DEV && <li>admin@dentalcare.id / password123 (Admin)</li>}
            <li>sarah@dentalcare.id / password123 (Dokter)</li>
            <li>patient@dentalcare.id / password123 (Pasien)</li>
        </ul>
        <p className="mt-2 text-xs text-stone-500">
          Gunakan data fiktif saat mencoba akun demo.
        </p>
      </details>
    </AccountPage>
  );
};

export default Login;
