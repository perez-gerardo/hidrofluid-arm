'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { signIn } from 'next-auth/react';
import { Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react';
import ThemeToggle from '@/components/layout/ThemeToggle';
import { cn } from '@/lib/utils';

const companyImages = [
  {
    src: 'https://res.cloudinary.com/dv5xr5pyk/image/upload/v1774996731/623461832_122147522696956293_7930199829809806183_n_xovigs.jpg',
    alt: 'Servicio tecnico de Hidrofluid',
  },
  {
    src: 'https://res.cloudinary.com/dv5xr5pyk/image/upload/v1774995537/627721114_122148381434956293_2534624074246922504_n_optyyd.jpg',
    alt: 'Equipo tecnico de Hidrofluid',
  },
  {
    src: 'https://res.cloudinary.com/dv5xr5pyk/image/upload/v1774995517/625862263_122148381338956293_7979244023650224927_n_k9pgef.jpg',
    alt: 'Mantenimiento realizado por Hidrofluid',
  },
];

const loginSchema = z.object({
  email: z.string().email('Email invalido'),
  password: z.string().min(6, 'Minimo 6 caracteres'),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % companyImages.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginValues) => {
    setError(null);
    const result = await signIn('credentials', {
      email: data.email,
      password: data.password,
      redirect: false,
    });

    if (result?.error) {
      setError('Email o contrasena incorrectos');
      return;
    }

    router.push('/dashboard');
    router.refresh();
  };

  return (
    <main className="min-h-screen bg-bg-main lg:grid lg:grid-cols-[minmax(420px,42%)_1fr]">
      <section className="relative flex min-h-screen items-center px-6 py-8 sm:px-10 lg:px-14">
        <div className="absolute right-5 top-5 z-20">
          <ThemeToggle compact />
        </div>

        <div className="w-full max-w-[440px]">
          <div className="mb-10">
            <img
              src="/hidrofluid-logo-v2.png"
              alt="Hidrofluid Service SAC"
              className="h-14 w-auto object-contain brightness-0 dark:brightness-100 dark:invert"
            />
            <p className="mt-4 text-sm font-medium text-text-secondary">
              Plataforma interna de operaciones y servicios tecnicos.
            </p>
          </div>

          <div className="rounded-xl border border-border-subtle bg-bg-card p-7 shadow-xl sm:p-8">
            <div className="mb-7">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent2">
                Acceso autorizado
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-text-primary">
                Iniciar sesion
              </h1>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                Ingresa con tu cuenta asignada para consultar clientes,
                cotizaciones, ordenes de trabajo y reportes.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-text-primary">
                  Correo corporativo
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                  <input
                    {...register('email')}
                    type="email"
                    placeholder="admin@hidrofluid.com"
                    autoComplete="email"
                    className={cn(
                      'w-full rounded-lg border py-3 pl-10 pr-4 text-sm text-text-primary placeholder:text-text-secondary/50 transition-colors focus:outline-none [background:var(--theme-input-bg)]',
                      errors.email
                        ? 'border-red-500/50 focus:border-red-500'
                        : 'border-border-subtle focus:border-accent/70'
                    )}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-red-400">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-text-primary">
                  Contrasena
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                  <input
                    {...register('password')}
                    type={showPassword ? 'text' : 'password'}
                    placeholder="********"
                    autoComplete="current-password"
                    className={cn(
                      'w-full rounded-lg border py-3 pl-10 pr-12 text-sm text-text-primary placeholder:text-text-secondary/50 transition-colors focus:outline-none [background:var(--theme-input-bg)]',
                      errors.password
                        ? 'border-red-500/50 focus:border-red-500'
                        : 'border-border-subtle focus:border-accent/70'
                    )}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar contrasena' : 'Mostrar contrasena'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-text-secondary transition-colors hover:bg-black/5 dark:hover:bg-white/5 hover:text-text-primary"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-400">{errors.password.message}</p>
                )}
              </div>

              {error && (
                <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3">
                  <p className="text-sm text-red-400">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  'mt-2 flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold transition-colors',
                  isSubmitting
                    ? 'cursor-not-allowed opacity-50 bg-accent text-white'
                    : 'bg-accent text-white hover:bg-accent-hover'
                )}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Validando acceso...
                  </>
                ) : (
                  'Entrar al sistema'
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-border-subtle pt-5">
              <p className="text-xs leading-5 text-text-secondary">
                Uso exclusivo para personal autorizado de HIDROFLUID SERVICE
                S.A.C.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="hidden min-h-screen border-l border-border-subtle bg-bg-sidebar p-5 lg:block">
        <div className="relative h-full overflow-hidden rounded-2xl border border-white/10 bg-black">
          {companyImages.map((image, index) => (
            <img
              key={image.src}
              src={image.src}
              alt={image.alt}
              className={cn(
                'absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-in-out',
                index === currentImageIndex ? 'opacity-100' : 'opacity-0'
              )}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/35 to-black/10 pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 p-8 xl:p-10 z-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-400">
                HIDROFLUID SERVICE S.A.C.
              </p>
              <h2 className="mt-3 max-w-xl text-3xl font-semibold leading-tight text-white xl:text-4xl">
                Control operativo para servicios tecnicos de campo.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-7 text-white/70">
                Gestion operativa, cotizaciones y automatizacion de marketing
                tecnico con IA.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
