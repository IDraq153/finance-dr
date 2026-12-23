import type { Category } from './types'

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'comida', name: 'Comida', icon: 'comida', color: '#ff8a5c' },
  { id: 'pasajes', name: 'Pasajes', icon: 'bus', color: '#5cc8ff' },
  { id: 'salidas', name: 'Salidas', icon: 'salidas', color: '#ff6fb5' },
  { id: 'pc', name: 'Cosas para la PC', icon: 'pc', color: '#a693ff' },
  { id: 'universidad', name: 'Universidad', icon: 'universidad', color: '#4fe0c0' },
  { id: 'gym', name: 'Gym', icon: 'gym', color: '#b7e35c' },
  { id: 'otros', name: 'Otros', icon: 'otros', color: '#c9c0d6' },
]

export const COLORS = [
  '#ff8a5c', '#5cc8ff', '#ff6fb5', '#a693ff',
  '#4fe0c0', '#b7e35c', '#c9c0d6', '#ff6b6b',
]
