import { useEffect, useState } from "react"
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { router, Stack, useLocalSearchParams } from "expo-router"
import { Button } from "@/components/ui/Button"
import { DateField } from "@/components/ui/DateField"
import { Input } from "@/components/ui/Input"
import { MultiDateCalendar } from "@/components/ui/MultiDateCalendar"
import { OptionSelector } from "@/components/ui/OptionSelector"
import { LoadingView } from "@/components/ui/StateView"
import { formatCurrency, toDateOnly } from "@/lib/format"
import { useTheme } from "@/theme/useTheme"
import { PAYMENT_METHOD_OPTIONS } from "@/modules/tarifas/constants"
import {
  createTarifaService,
  createTarifasBulkService,
  getTarifaByIdService,
  updateTarifaService,
} from "@/modules/tarifas/services/tarifa.service"
import type { PaymentMethod } from "@/modules/tarifas/types/tarifa.types"
import { getVehiclesService } from "@/modules/vehicles/services/vehicle.service"
import type { Vehicle } from "@/modules/vehicles/types/vehicle.types"

interface FormState {
  amount: string
  vehicleId: number | undefined
  tarifaDate: string
  tarifaDates: string[]
  paymentMethod: PaymentMethod | undefined
  description: string
}

type DateMode = "single" | "multiple"

const MAX_DATES = 62

const DATE_MODE_OPTIONS: { value: DateMode; label: string }[] = [
  { value: "single", label: "Un día" },
  { value: "multiple", label: "Varios días" },
]

type FormErrors = Partial<Record<keyof FormState, string>>

const today = () => toDateOnly(new Date())

export default function TarifaFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const isEdit = Boolean(id)
  const theme = useTheme()
  const [dateMode, setDateMode] = useState<DateMode>("single")
  const [form, setForm] = useState<FormState>({
    amount: "",
    vehicleId: undefined,
    tarifaDate: today(),
    tarifaDates: [],
    paymentMethod: undefined,
    description: "",
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [isLoading, setIsLoading] = useState(isEdit)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    getVehiclesService({ page: 1, limit: 100 })
      .then((response) => setVehicles(response.data.items))
      .catch(() => setVehicles([]))
  }, [])

  useEffect(() => {
    if (!id) return
    getTarifaByIdService(Number(id))
      .then(({ data }) =>
        setForm({
          amount: String(Number(data.amount)),
          vehicleId: data.vehicleId ?? undefined,
          tarifaDate: data.tarifaDate?.slice(0, 10) ?? today(),
          tarifaDates: [],
          paymentMethod: data.paymentMethod ?? undefined,
          description: data.description ?? "",
        }),
      )
      .catch((err: Error) => {
        Alert.alert("Error", err.message)
        router.back()
      })
      .finally(() => setIsLoading(false))
  }, [id])

  const isBulk = !isEdit && dateMode === "multiple"
  const selectedCount = form.tarifaDates.length
  const bulkTotal = (Number(form.amount) || 0) * selectedCount
  const submitLabel = isEdit
    ? "Guardar"
    : !isBulk
      ? "Crear tarifa"
      : selectedCount === 0
        ? "Crear tarifas"
        : `Crear ${selectedCount} ${selectedCount === 1 ? "tarifa" : "tarifas"}`

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const validate = (): FormErrors => {
    const result: FormErrors = {}
    const amount = Number(form.amount)
    if (!form.amount || Number.isNaN(amount) || amount <= 0) result.amount = "Ingresa un monto mayor a 0"
    if (isBulk && form.tarifaDates.length === 0) result.tarifaDates = "Selecciona al menos un día"
    return result
  }

  const handleSubmit = async () => {
    const validation = validate()
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }
    setIsSaving(true)
    const common = {
      amount: Number(form.amount),
      vehicleId: form.vehicleId,
      paymentMethod: form.paymentMethod,
      description: form.description.trim() || undefined,
    }
    const payload = { ...common, tarifaDate: form.tarifaDate || undefined }
    try {
      if (isEdit) await updateTarifaService(Number(id), payload)
      else if (isBulk) await createTarifasBulkService({ ...common, tarifaDates: form.tarifaDates })
      else await createTarifaService(payload)
      router.back()
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "No se pudo guardar la tarifa")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) return <LoadingView />

  const vehicleOptions = vehicles.map((vehicle) => ({ value: vehicle.id, label: vehicle.plate }))

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: isEdit ? "Editar tarifa" : "Nueva tarifa" }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Input
          label="Monto ($)"
          placeholder="50000"
          keyboardType="numeric"
          value={form.amount}
          onChangeText={(value) => update("amount", value.replace(/[^0-9.]/g, ""))}
          error={errors.amount}
        />

        <OptionSelector
          label="Vehículo"
          options={vehicleOptions}
          value={form.vehicleId}
          onChange={(value) => update("vehicleId", value)}
          emptyText="No hay vehículos registrados"
        />

        {!isEdit && (
          <OptionSelector
            label="Registrar para"
            options={DATE_MODE_OPTIONS}
            value={dateMode}
            onChange={(value) => {
              if (!value) return
              setDateMode(value)
              setErrors((prev) => ({ ...prev, tarifaDates: undefined }))
            }}
            allowDeselect={false}
          />
        )}

        {isBulk ? (
          <View style={styles.bulkGroup}>
            <Text style={[styles.label, { color: theme.foreground }]}>Fechas</Text>
            <MultiDateCalendar
              value={form.tarifaDates}
              onChange={(value) => update("tarifaDates", value)}
              maxSelection={MAX_DATES}
              onMaxReached={() => Alert.alert("Límite alcanzado", `Puedes seleccionar máximo ${MAX_DATES} días a la vez.`)}
            />
            <View style={styles.summaryRow}>
              <Text
                style={[
                  styles.summary,
                  { color: errors.tarifaDates ? theme.destructive : theme.mutedForeground },
                ]}
              >
                {errors.tarifaDates ??
                  (selectedCount === 0
                    ? "Toca los días en los que quieres registrar la tarifa"
                    : `${selectedCount} ${selectedCount === 1 ? "día" : "días"} · Total ${formatCurrency(bulkTotal)}`)}
              </Text>
              {selectedCount > 0 && (
                <Pressable onPress={() => update("tarifaDates", [])} hitSlop={8} accessibilityRole="button">
                  <Text style={[styles.clear, { color: theme.primary }]}>Limpiar</Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          <DateField
            label="Fecha"
            value={form.tarifaDate}
            onChange={(value) => update("tarifaDate", value)}
            error={errors.tarifaDate}
          />
        )}

        <OptionSelector
          label="Método de pago"
          options={PAYMENT_METHOD_OPTIONS}
          value={form.paymentMethod}
          onChange={(value) => update("paymentMethod", value)}
        />

        <Input
          label="Descripción (opcional)"
          placeholder="Observaciones..."
          value={form.description}
          onChangeText={(value) => update("description", value)}
          multiline
          style={styles.textArea}
        />

        <View style={styles.actions}>
          <Button title="Cancelar" variant="outline" onPress={() => router.back()} style={styles.flex} />
          <Button
            title={submitLabel}
            onPress={handleSubmit}
            loading={isSaving}
            style={styles.flex}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 16, gap: 20 },
  textArea: { height: 96, paddingTop: 12, textAlignVertical: "top" },
  actions: { flexDirection: "row", gap: 12, marginTop: 8 },
  bulkGroup: { gap: 8 },
  label: { fontSize: 14, fontWeight: "500" },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  summary: { flex: 1, fontSize: 13 },
  clear: { fontSize: 14, fontWeight: "600" },
})
