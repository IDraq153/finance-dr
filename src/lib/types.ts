export interface Category {
  id: string
  name: string
  icon: string
  color: string
}

export interface Expense {
  id: string
  /** Céntimos, para sumar sin errores de decimales. */
  cents: number
  categoryId: string
  /** Nombre al momento de guardar: sobrevive si la categoría se borra. */
  categoryName: string
  note: string
  /** Fecha local AAAA-MM-DD. */
  date: string
  createdAt: number
  /** Para el envío a Google Sheets (parte 2). */
  synced: boolean
}
