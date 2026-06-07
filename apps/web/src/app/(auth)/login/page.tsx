'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { signIn } from 'next-auth/react';
import {
  Eye,
  EyeOff,
  Gauge,
  Loader2,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import ThemeToggle from '@/components/layout/ThemeToggle';
import { cn } from '@/lib/utils';

const companyImages = [
  {
    src: 'https://res.cloudinary.com/de4dswweg/image/upload/q_auto/f_auto/v1780758573/images_3_1_qsbubk.jpg',
    alt: 'Servicio técnico de Hidrofluid',
  },
  {
    src: 'https://res.cloudinary.com/de4dswweg/image/upload/q_auto/f_auto/v1780758553/624809091_122147530124956293_1545226865201388743_n_l8z97t.jpg',
    alt: 'Equipo técnico de Hidrofluid',
  },
  {
    src: 'https://res.cloudinary.com/de4dswweg/image/upload/q_auto/f_auto/v1780758554/625862263_122148381338956293_7979244023650224927_n_hk1nkb.jpg',
    alt: 'Mantenimiento realizado por Hidrofluid',
  },
  {
    src: 'https://res.cloudinary.com/de4dswweg/image/upload/q_auto/f_auto/v1780758556/627721114_122148381434956293_2534624074246922504_n_etytmn.jpg',
    alt: 'Trabajo operativo de Hidrofluid',
  },
];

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
    <main className="min-h-screen overflow-hidden bg-bg-main lg:grid lg:grid-cols-[minmax(420px,45%)_1fr]">
      <section className="relative flex min-h-screen items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="absolute right-5 top-5 z-20">
          <ThemeToggle compact />
        </div>

        <div className="w-full max-w-[430px] space-y-7">
          <div className="space-y-3">
            <div className="inline-flex rounded-xl border border-border-subtle bg-bg-card/70 px-4 py-3 backdrop-blur">
              <img
                src="/hidrofluid-logo-v2.png?v=20260606"
                alt="Hidrofluid Service SAC"
                className="h-14 w-auto max-w-[260px] object-contain"
              />
            </div>
            <p className="text-sm font-medium text-text-secondary">
              Sistema de gestión operativa
            </p>
          </div>

          <div className="glass-card rounded-lg p-7 sm:p-8">
            <div className="mb-7 space-y-2">
              <span className="inline-flex rounded-md border border-brand-neon/20 bg-brand-neon/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-neon">
                Acceso interno
              </span>
              <div>
                <h2 className="text-2xl font-bold text-text-primary">
                  Iniciar sesión
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  Ingresa con tu cuenta autorizada para continuar.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary">
                  Email
                </label>
                <input
                  {...register('email')}
                  type="email"
                  placeholder="admin@hidrofluid.com"
                  autoComplete="email"
                  className={cn(
                    'w-full rounded-lg border bg-white/5 px-4 py-3 text-sm text-text-primary placeholder:text-text-secondary/50 transition-colors focus:outline-none',
                    errors.email
                      ? 'border-red-500/50 focus:border-red-500'
                      : 'border-border-subtle focus:border-brand-blue/50'
                  )}
                />
                {errors.email && (
                  <p className="text-xs text-red-400">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    {...register('password')}
                    type={showPassword ? 'text' : 'password'}
                    placeholder="********"
                    autoComplete="current-password"
                    className={cn(
                      'w-full rounded-lg border bg-white/5 px-4 py-3 pr-12 text-sm text-text-primary placeholder:text-text-secondary/50 transition-colors focus:outline-none',
                      errors.password
                        ? 'border-red-500/50 focus:border-red-500'
                        : 'border-border-subtle focus:border-brand-blue/50'
                    )}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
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
                  'mt-2 flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-bold transition-all',
                  isSubmitting
                    ? 'cursor-not-allowed bg-slate-700 text-slate-400'
                    : 'bg-brand-blue text-bg-main neon-glow-blue hover:bg-blue-400'
                )}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Ingresando...
                  </>
                ) : (
                  'Ingresar al sistema'
                )}
              </button>
            </form>
          </div>

          <p className="text-center text-xs text-text-secondary">
            HIDROFLUID SERVICE S.A.C. - Sistema interno
          </p>
        </div>
      </section>

      <section className="login-grid-bg relative hidden min-h-screen overflow-hidden border-l border-border-subtle bg-[#071014] lg:flex">
        <div className="absolute inset-0">
          {companyImages.map((image, index) => (
            <img
              key={image.src}
              src={image.src}
              alt={image.alt}
              className="login-photo absolute inset-0 h-full w-full object-cover"
              style={{ animationDelay: `${index * 4.5}s` }}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-r from-[#071014]/92 via-[#071014]/56 to-[#071014]/34" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_24%,rgba(0,209,255,0.28),transparent_28%),radial-gradient(circle_at_36%_76%,rgba(16,185,129,0.22),transparent_32%)]" />
        </div>

        <div className="absolute left-12 top-12 h-24 w-24 rounded-full border border-brand-blue/20 login-orbit" />
        <div className="absolute bottom-20 right-16 h-40 w-40 rounded-full border border-brand-neon/15 login-orbit-slow" />

        <div className="relative z-10 flex w-full flex-col justify-between p-12 xl:p-16">
          <div className="max-w-2xl">
            <div className="mb-8 inline-flex rounded-xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
              <img
                src="/hidrofluid-logo-v2.png?v=20260606"
                alt="Hidrofluid Service SAC"
                className="h-12 w-auto max-w-[240px] object-contain"
              />
            </div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.32em] text-brand-blue">
              Operación técnica centralizada
            </p>
            <h2 className="max-w-xl text-4xl font-bold leading-tight text-white xl:text-5xl">
              Servicios, órdenes y seguimiento comercial en un solo panel.
            </h2>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-200">
              Registro operativo para clientes, trabajadores, cotizaciones,
              reportes y cierre de órdenes de trabajo.
            </p>
          </div>

          <div className="relative h-[430px] w-full">
            <div className="absolute left-[5%] top-[10%] w-72 overflow-hidden rounded-lg border border-white/15 bg-black/30 shadow-2xl backdrop-blur login-float-a">
              <div className="aspect-[4/3] overflow-hidden">
                <img
                  src={companyImages[1].src}
                  alt={companyImages[1].alt}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-blue/15 text-brand-blue">
                    <Gauge className="h-5 w-5" />
                  </div>
                  <span className="rounded-md bg-brand-neon/15 px-2 py-1 text-xs font-semibold text-brand-neon">
                    Operativo
                  </span>
                </div>
                <h3 className="font-bold text-white">Orden de trabajo</h3>
                <p className="mt-1 text-sm text-slate-300">
                  Control de avance, técnico asignado y evidencia del servicio.
                </p>
              </div>
            </div>

            <div className="absolute right-[6%] top-[26%] w-80 rounded-lg border border-brand-neon/25 bg-[#071014]/82 p-5 shadow-2xl backdrop-blur login-float-b">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-neon/15 text-brand-neon">
                  <Wrench className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-400">
                    Mantenimiento
                  </p>
                  <h3 className="font-bold text-white">Servicio registrado</h3>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Cliente</span>
                  <span className="font-semibold text-white">Validado</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Estado</span>
                  <span className="font-semibold text-brand-blue">En proceso</span>
                </div>
              </div>
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-brand-blue login-progress" />
              </div>
            </div>

            <div className="absolute bottom-[9%] left-[22%] w-80 rounded-lg border border-white/15 bg-[#0d131b]/88 p-5 shadow-2xl backdrop-blur login-float-c">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-blue">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white">Gestión segura</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-300">
                    Roles, trazabilidad y reportes para decisiones operativas.
                  </p>
                </div>
              </div>
            </div>

            <div className="absolute bottom-0 right-[8%] grid w-[310px] grid-cols-4 gap-2 rounded-lg border border-white/15 bg-black/30 p-2 backdrop-blur">
              {companyImages.map((image) => (
                <div key={image.src} className="aspect-square overflow-hidden rounded-md border border-white/10">
                  <img src={image.src} alt={image.alt} className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
