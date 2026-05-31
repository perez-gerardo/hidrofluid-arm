'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { signIn } from 'next-auth/react';
import { Zap, Eye, EyeOff, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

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
    <div className="min-h-screen flex items-center justify-center bg-bg-main px-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-brand-blue/10 border border-brand-blue/30 flex items-center justify-center neon-glow-blue">
            <Zap className="w-7 h-7 text-brand-blue" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-text-primary tracking-tight">HIDROFLUID SERVICE</h1>
            <p className="text-text-secondary text-sm mt-1">Sistema de Gestión Operativa</p>
          </div>
        </div>

        {/* Card */}
        <div className="glass-card p-8 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-text-primary">Iniciar Sesión</h2>
            <p className="text-text-secondary text-sm mt-1">Ingresa tus credenciales para continuar</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider">
                Email
              </label>
              <input
                {...register('email')}
                type="email"
                placeholder="admin@hidrofluid.com"
                className={cn(
                  'w-full bg-white/5 border rounded-xl py-3 px-4 text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none transition-colors',
                  errors.email ? 'border-red-500/50 focus:border-red-500' : 'border-border-subtle focus:border-brand-blue/50'
                )}
              />
              {errors.email && <p className="text-red-400 text-xs">{errors.email.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider">
                Contraseña
              </label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className={cn(
                    'w-full bg-white/5 border rounded-xl py-3 px-4 pr-12 text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none transition-colors',
                    errors.password ? 'border-red-500/50 focus:border-red-500' : 'border-border-subtle focus:border-brand-blue/50'
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs">{errors.password.message}</p>}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                'w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold transition-all text-sm',
                isSubmitting
                  ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-brand-blue hover:bg-blue-400 text-bg-main neon-glow-blue'
              )}
            >
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 animate-spin" />Ingresando...</>
              ) : (
                'Ingresar al Sistema'
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-text-secondary text-xs">
          HIDROFLUID SERVICE S.A.C. · Sistema interno
        </p>
      </div>
    </div>
  );
}
