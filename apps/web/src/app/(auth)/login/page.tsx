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
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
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
      setError('Email o contraseña incorrectos');
      return;
    }

    router.push('/dashboard');
    router.refresh();
  };

  return (
    <main className="relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-black px-4 py-16 sm:px-8">

      {/* ── Fondo: carrusel de fotos de la empresa (en todos los tamaños de pantalla) ── */}
      <div className="absolute inset-0">
        <CompanyImageCarousel />
        {/* Oscurece la foto para que el formulario y los textos se lean sobre cualquier imagen */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/60" />
      </div>

      <div className="absolute left-4 top-4 z-20 rounded-2xl bg-black/35 p-0.5 backdrop-blur-md sm:left-5 sm:top-5">
        <ThemeToggle compact />
      </div>

      {/* Mensaje de la empresa: solo en pantallas grandes, abajo a la izquierda */}
      <div className="pointer-events-none absolute bottom-10 left-10 z-10 hidden max-w-md lg:block xl:left-14">
        <p className="text-xs font-semibold uppercase tracking-[0.24em]" style={{ color: "#22D3EE" }}>HIDROFLUID SERVICE S.A.C.</p>
        <h2 className="mt-2 text-3xl font-semibold leading-tight text-white xl:text-4xl">
          Control operativo para servicios técnicos de campo.
        </h2>
        <p className="mt-3 text-sm leading-6 text-white/75">
          Captación de clientes, cotizaciones y trabajos en un solo sistema, con agentes de IA supervisados.
        </p>
      </div>

      {/* ── Formulario centrado ── */}
      <section className="relative z-10 w-full max-w-sm">
        <div className="rounded-2xl border border-white/15 bg-bg-card/90 p-5 shadow-2xl backdrop-blur-md sm:p-7">

          {/* Logo */}
          <div className="mb-5 flex flex-col items-center text-center">
            <Image
              src="/hidrofluid-logo-v2.png"
              alt="Hidrofluid Service SAC"
              width={701}
              height={356}
              priority
              className="logo-adaptive h-10 w-auto object-contain sm:h-12"
            />
            <p className="mt-2 text-xs text-text-secondary sm:text-sm">
              Plataforma interna de operaciones y servicios técnicos.
            </p>
          </div>

          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent2">
              Acceso autorizado
            </p>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">
              Iniciar sesión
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
                Contraseña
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
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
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
                  ? 'cursor-not-allowed opacity-50 bg-accent'
                  : 'bg-accent hover:bg-accent-hover'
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
      </section>

    </main>
  );
}
