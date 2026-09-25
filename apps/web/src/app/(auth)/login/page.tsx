'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { signIn } from 'next-auth/react';
import Image from 'next/image';
import { Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react';
import ThemeToggle from '@/components/layout/ThemeToggle';
import { cn } from '@/lib/utils';
import CompanyImageCarousel from './CompanyImageCarousel';

const loginSchema = z.object({
  email: z.string().email('Email invalido'),
  password: z.string().min(6, 'Minimo 6 caracteres'),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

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
    <main className="min-h-screen bg-bg-main lg:grid lg:grid-cols-2">

      {/* ── Panel izquierdo: formulario ── */}
      <section className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12 sm:px-8 lg:px-10">
        <div className="absolute left-4 top-4 z-20 sm:left-5 sm:top-5">
          <ThemeToggle compact />
        </div>

        <div className="w-full max-w-xs sm:max-w-sm">

          {/* Logo */}
          <div className="mb-6 flex flex-col items-center text-center">
            <Image
              src="/hidrofluid-logo-v2.png"
              alt="Hidrofluid Service SAC"
              width={701}
              height={356}
              priority
              className="logo-adaptive h-10 w-auto object-contain sm:h-14"
            />
            <p className="mt-2 text-xs text-text-secondary sm:text-sm">
              Plataforma interna de operaciones y servicios tecnicos.
            </p>
          </div>

          {/* Card */}
          <div className="rounded-xl border border-border-subtle bg-bg-card p-5 shadow-lg sm:p-7">
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent2">
                Acceso autorizado
              </p>
              <h1 className="mt-2 text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">
                Iniciar sesion
              </h1>
              <p className="mt-1 text-xs leading-5 text-text-secondary sm:text-sm sm:leading-6">
                Ingresa con tu cuenta asignada.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 sm:space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-text-primary sm:text-sm">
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
                      'w-full rounded-lg border py-2.5 pl-9 pr-4 text-sm text-text-primary placeholder:text-text-secondary/50 transition-colors focus:outline-none [background:var(--theme-input-bg)] sm:py-3',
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

              <div className="space-y-1">
                <label className="block text-xs font-medium text-text-primary sm:text-sm">
                  Contrasena
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                  <input
                    {...register('password')}
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className={cn(
                      'w-full rounded-lg border py-2.5 pl-9 pr-10 text-sm text-text-primary placeholder:text-text-secondary/50 transition-colors focus:outline-none [background:var(--theme-input-bg)] sm:py-3',
                      errors.password
                        ? 'border-red-500/50 focus:border-red-500'
                        : 'border-border-subtle focus:border-accent/70'
                    )}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar contrasena' : 'Mostrar contrasena'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-text-secondary transition-colors hover:text-text-primary"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-400">{errors.password.message}</p>
                )}
              </div>

              {error && (
                <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-2.5">
                  <p className="text-xs text-red-400">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  'flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors sm:py-3',
                  isSubmitting
                    ? 'cursor-not-allowed opacity-50 bg-accent text-white'
                    : 'bg-accent text-white hover:bg-accent-hover'
                )}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Validando...
                  </>
                ) : (
                  'Entrar al sistema'
                )}
              </button>
            </form>

            <div className="mt-4 border-t border-border-subtle pt-4">
              <p className="text-xs text-text-secondary">
                Uso exclusivo para personal autorizado de HIDROFLUID SERVICE S.A.C.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Panel derecho: imagen (solo lg+) ── */}
      <section className="hidden lg:block min-h-screen border-l border-border-subtle bg-bg-sidebar p-4 xl:p-5">
        <div className="relative h-full overflow-hidden rounded-2xl border border-white/10 bg-black">
          <CompanyImageCarousel />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-black/35 to-black/10" />
          <div className="absolute inset-x-0 bottom-0 z-10 p-6 xl:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-400">
              HIDROFLUID SERVICE S.A.C.
            </p>
            <h2 className="mt-2 max-w-xl text-2xl font-semibold leading-tight text-white xl:text-4xl">
              Control operativo para servicios tecnicos de campo.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-white/70">
              Captacion de clientes, cotizaciones y trabajos en un solo sistema, con agentes de IA supervisados.
            </p>
          </div>
        </div>
      </section>

    </main>
  );
}
