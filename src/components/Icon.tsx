import {
  Bus, Car, Coffee, Dumbbell, Ellipsis, Gamepad2, Gift, GraduationCap,
  HeartPulse, House, Monitor, PartyPopper, Shirt, Smartphone, Utensils, BookOpen,
  type LucideIcon,
} from 'lucide-react'

export const ICONS: Record<string, LucideIcon> = {
  comida: Utensils, bus: Bus, salidas: PartyPopper, pc: Monitor,
  universidad: GraduationCap, gym: Dumbbell, otros: Ellipsis,
  cafe: Coffee, auto: Car, juegos: Gamepad2, regalo: Gift, salud: HeartPulse,
  casa: House, ropa: Shirt, celular: Smartphone, libros: BookOpen,
}

export function CategoryIcon({ name, size = 28 }: { name: string; size?: number }) {
  const I = ICONS[name] ?? Ellipsis
  return <I size={size} strokeWidth={2} aria-hidden="true" />
}
