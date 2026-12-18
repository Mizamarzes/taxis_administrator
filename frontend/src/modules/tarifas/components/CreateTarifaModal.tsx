import { useState, useEffect } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ICreateTarifaPayload, PaymentMethod } from "../types/tarifa.types"
import { createTarifaService, createTarifasBulkService } from "../services/tarifa.service"
import { getVehiclesService } from "@/modules/vehicles/services/vehicle.service"
import type { Vehicle } from "@/modules/vehicles/types/vehicle.types"

interface CreateTarifaModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

type DateMode = "single" | "multiple"

const MAX_DATES = 62

const DATE_MODES: { value: DateMode; label: string }[] = [
  { value: "single", label: "Un día" },
  { value: "multiple", label: "Varios días" },
]

const emptyForm: ICreateTarifaPayload = {
  amount: 0,
  description: "",
  paymentMethod: undefined,
  tarifaDate: "",
  vehicleId: undefined,
}

export function CreateTarifaModal({ open, onOpenChange, onSuccess }: CreateTarifaModalProps) {
  const [formData, setFormData] = useState<ICreateTarifaPayload>(emptyForm)
  const [isLoading, setIsLoading] = useState(false)
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [dateMode, setDateMode] = useState<DateMode>("single")
  const [dates, setDates] = useState<Date[]>([])
  const [error, setError] = useState<string | null>(null)

  const sortedDates = [...dates].sort((a, b) => a.getTime() - b.getTime())
  const isBulk = dateMode === "multiple"
  const bulkTotal = (formData.amount || 0) * dates.length
  const submitLabel = !isBulk
    ? "Crear tarifa"
    : dates.length === 0
      ? "Crear tarifas"
      : `Crear ${dates.length} ${dates.length === 1 ? "tarifa" : "tarifas"}`

  const resetForm = () => {
    setFormData(emptyForm)
    setDates([])
    setDateMode("single")
    setError(null)
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) resetForm()
    onOpenChange(next)
  }

  const handleDatesSelect = (selected: Date[] | undefined) => {
    const next = selected ?? []
    if (next.length > MAX_DATES) {
      setError(`Puedes seleccionar máximo ${MAX_DATES} días a la vez`)
      return
    }
    setError(null)
    setDates(next)
  }

  useEffect(() => {
    if (!open) return
    getVehiclesService({ page: 1, limit: 100 })
      .then((res) => setVehicles(res.data.items))
      .catch(() => setVehicles([]))
  }, [open])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [id]: id === "amount" ? (value === "" ? 0 : Number(value)) : value,
    }))
  }

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault()
    if (isBulk && dates.length === 0) {
      setError("Selecciona al menos un día en el calendario")
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      if (isBulk) {
        await createTarifasBulkService({
          amount: formData.amount,
          description: formData.description,
          paymentMethod: formData.paymentMethod,
          vehicleId: formData.vehicleId,
          tarifaDates: sortedDates.map((date) => format(date, "yyyy-MM-dd")),
        })
      } else {
        await createTarifaService({ ...formData, tarifaDate: formData.tarifaDate || undefined })
      }
      handleOpenChange(false)
      onSuccess?.()
    } catch {
      setError(isBulk ? "No se pudieron crear las tarifas. Intenta de nuevo." : "No se pudo crear la tarifa. Intenta de nuevo.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-110 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nueva Tarifa</DialogTitle>
          <DialogDescription>
            Registra la remesa diaria del conductor. Usa "Varios días" para crear la misma tarifa en varias fechas.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="amount">Monto ($)</Label>
              <Input
                id="amount"
                type="number"
                min={0}
                placeholder="50000"
                value={formData.amount || ""}
                onChange={handleChange}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label>Vehículo</Label>
              <Select
                value={formData.vehicleId ? String(formData.vehicleId) : ""}
                onValueChange={(val) =>
                  setFormData((prev) => ({ ...prev, vehicleId: Number(val) }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar vehículo" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles.map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      {v.plate}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={isBulk ? undefined : "tarifaDate"}>{isBulk ? "Fechas" : "Fecha"}</Label>
                <div className="inline-flex rounded-md border p-0.5" role="radiogroup" aria-label="Tipo de fecha">
                  {DATE_MODES.map((mode) => (
                    <button
                      key={mode.value}
                      type="button"
                      role="radio"
                      aria-checked={dateMode === mode.value}
                      onClick={() => {
                        setDateMode(mode.value)
                        setError(null)
                      }}
                      className={cn(
                        "rounded px-2.5 py-1 text-xs font-medium transition-colors",
                        dateMode === mode.value
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
              {isBulk ? (
                <div className="grid gap-2">
                  <div className="flex justify-center rounded-md border">
                    <Calendar
                      mode="multiple"
                      selected={dates}
                      onSelect={handleDatesSelect}
                      defaultMonth={sortedDates[0] ?? new Date()}
                      locale={es}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {dates.length === 0
                        ? "Toca los días en los que quieres registrar la tarifa"
                        : `${dates.length} ${dates.length === 1 ? "día seleccionado" : "días seleccionados"} · Total $${bulkTotal.toLocaleString("es-CO")}`}
                    </span>
                    {dates.length > 0 && (
                      <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setDates([])}>
                        Limpiar
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <Input
                  id="tarifaDate"
                  type="date"
                  value={formData.tarifaDate ?? ""}
                  onChange={handleChange}
                />
              )}
            </div>
            <div className="grid gap-2">
              <Label>Método de pago</Label>
              <Select
                value={formData.paymentMethod ?? ""}
                onValueChange={(val) =>
                  setFormData((prev) => ({
                    ...prev,
                    paymentMethod: val as PaymentMethod,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar método" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Efectivo</SelectItem>
                  <SelectItem value="nequi">Nequi</SelectItem>
                  <SelectItem value="daviplata">Daviplata</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Descripción (opcional)</Label>
              <Input
                id="description"
                placeholder="Observaciones..."
                value={formData.description ?? ""}
                onChange={handleChange}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading || (isBulk && dates.length === 0)}>
              {isLoading ? "Creando..." : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}