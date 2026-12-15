import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import Input from '../../components/common/Input';
import { AccountPage, AccountSubmit } from './AccountPage';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractMessage } from '../../services/api';

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100, 'Nama terlalu panjang'),
    email: z.string().trim().email('Masukkan alamat email yang valid'),
    phone: z.string().trim().max(30, 'Nomor telepon terlalu panjang'),
    password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
    confirm: z.string().min(1, 'Ulangi kata sandi Anda'),
  })
  .refine((data) => data.password === data.confirm, {
    message: 'Kata sandi tidak cocok',
    path: ['confirm'],
  });

const Register = () => {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const booking = state?.from === '/appointment' && state.booking;
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '', confirm: '' },
  });

  const submit = async (values) => {
    try {
      await registerUser({
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
      toast.success('Akun berhasil dibuat!');
      if (booking) navigate('/appointment', { replace: true, state: { booking } });
      else navigate('/patient/dashboard', { replace: true });
    } catch (error) {
      const message = extractMessage(error, 'Pendaftaran gagal');
      toast.error(message === 'Email already registered' ? 'Email sudah terdaftar. Silakan masuk.' : message);
    }
  };

  return (
    <AccountPage signup booking={booking}>
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <Input
          label="Nama lengkap"
          placeholder="Masukkan nama lengkap"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Email"
          type="email"
          placeholder="nama@email.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Nomor WhatsApp (opsional)"
          type="tel"
          placeholder="08…"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
          <Input
            label="Kata sandi"
            type="password"
            autoComplete="new-password"
            hint="Minimal 8 karakter"
            error={errors.password?.message}
            {...register('password')}
          />
          <Input
            label="Ulangi kata sandi"
            type="password"
            autoComplete="new-password"
            error={errors.confirm?.message}
            {...register('confirm')}
          />
        </div>
        <AccountSubmit busy={isSubmitting}>Daftar</AccountSubmit>
      </form>
      <p className="clinic-muted mt-5 text-center">
        Sudah punya akun?{' '}
        <Link to="/login" state={booking ? state : null} className="clinic-link border-b border-brand-500">
          Masuk
        </Link>
      </p>
    </AccountPage>
  );
};

export default Register;
