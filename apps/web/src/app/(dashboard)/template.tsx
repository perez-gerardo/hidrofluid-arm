// Se vuelve a montar en cada cambio de pantalla: el contenido entra con un fundido corto
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animar-entrada">{children}</div>;
}
