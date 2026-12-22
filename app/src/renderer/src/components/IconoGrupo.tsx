import { CalendarDays, Church, HeartHandshake, Printer, Settings, Shapes, Wallet, type LucideIcon } from 'lucide-react'

const ICONOS: Record<string, LucideIcon> = {
  cuidado: HeartHandshake,
  culto: Church,
  calendario: CalendarDays,
  tesoreria: Wallet,
  oficina: Printer,
  admin: Settings
}

/** Ícono de cada grupo del Inicio. */
export default function IconoGrupo({ id, tamano = 40 }: { id: string; tamano?: number }) {
  const Icono = ICONOS[id] ?? Shapes
  return <Icono size={tamano} strokeWidth={1.6} aria-hidden="true" />
}
