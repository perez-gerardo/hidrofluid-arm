import EditorCotizacion from '@/features/cotizaciones/components/EditorCotizacion';

export const metadata = { title: 'Nueva cotización' };

export default async function NuevaCotizacionPage({ searchParams }: { searchParams: Promise<{ clienteId?: string }> }) {
  const { clienteId } = await searchParams;
  return <EditorCotizacion clienteInicial={clienteId} />;
}
