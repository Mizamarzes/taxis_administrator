import { useEffect, useState } from "react"
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native"
import { router, Stack, useLocalSearchParams } from "expo-router"
import { Button } from "@/components/ui/Button"
import { DateField } from "@/components/ui/DateField"
import { Input } from "@/components/ui/Input"
import { OptionSelector } from "@/components/ui/OptionSelector"
import { LoadingView } from "@/components/ui/StateView"
import { DRIVER_STATUS } from "@/modules/drivers/constants"
import {
  createDriverService,
  getDriverByIdService,
  updateDriverService,
} from "@/modules/drivers/services/driver.service"
import type { DriverStatus } from "@/modules/drivers/types/driver.types"

interface FormState {
  name: string
  phone: string
  email: string
  address: string
  hireDate: string
  status: DriverStatus
}

type FormErrors = Partial<Record<keyof FormState, string>>

const STATUS_OPTIONS = (Object.keys(DRIVER_STATUS) as DriverStatus[]).map((value) => ({
  value,
  label: DRIVER_STATUS[value].label,
}))

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function DriverFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const isEdit = Boolean(id)
  const [form, setForm] = useState<FormState>({
    name: "",
    phone: "",
    email: "",
    address: "",
    hireDate: "",
    status: "active",
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [isLoading, setIsLoading] = useState(isEdit)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    getDriverByIdService(Number(id))
      .then(({ data }) =>
        setForm({
          name: data.name,
          phone: data.phone ?? "",
          email: data.email ?? "",
          address: data.address ?? "",
          hireDate: data.hireDate?.slice(0, 10) ?? "",
          status: data.status,
        }),
      )
      .catch((err: Error) => {
        Alert.alert("Error", err.message)
        router.back()
      })
      .finally(() => setIsLoading(false))
  }, [id])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const validate = (): FormErrors => {
    const result: FormErrors = {}
    if (!form.name.trim()) result.name = "El nombre es obligatorio"
    if (form.email.trim() && !EMAIL_REGEX.test(form.email.trim())) result.email = "Correo no válido"
    return result
  }

  const handleSubmit = async () => {
    const validation = validate()
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }
    setIsSaving(true)
    try {
      if (isEdit) {
        await updateDriverService(Number(id), {
          name: form.name.trim(),
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
          address: form.address.trim() || null,
          hireDate: form.hireDate || null,
          status: form.status,
        })
      } else {
        await createDriverService({
          name: form.name.trim(),
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
          hireDate: form.hireDate || undefined,
          status: form.status,
        })
      }
      router.back()
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "No se pudo guardar el conductor")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) return <LoadingView />

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: isEdit ? "Editar conductor" : "Nuevo conductor" }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Input
          label="Nombre completo"
          placeholder="Juan Pérez"
          value={form.name}
          onChangeText={(value) => update("name", value)}
          maxLength={100}
          error={errors.name}
        />

        <Input
          label="Teléfono (opcional)"
          placeholder="+573001234567"
          value={form.phone}
          onChangeText={(value) => update("phone", value)}
          keyboardType="phone-pad"
          maxLength={50}
        />

        <Input
          label="Correo (opcional)"
          placeholder="juan@example.com"
          value={form.email}
          onChangeText={(value) => update("email", value)}
          keyboardType="email-address"
          autoCapitalize="none"
          error={errors.email}
        />

        <Input
          label="Dirección (opcional)"
          placeholder="Calle 123 #45-67"
          value={form.address}
          onChangeText={(value) => update("address", value)}
          maxLength={255}
        />

        <DateField
          label="Fecha de contratación (opcional)"
          value={form.hireDate}
          onChange={(value) => update("hireDate", value)}
          showPastShortcuts={false}
          clearable
        />

        <OptionSelector
          label="Estado"
          options={STATUS_OPTIONS}
          value={form.status}
          onChange={(value) => value && update("status", value)}
          allowDeselect={false}
        />

        <View style={styles.actions}>
          <Button title="Cancelar" variant="outline" onPress={() => router.back()} style={styles.flex} />
          <Button
            title={isEdit ? "Guardar" : "Crear conductor"}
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
  actions: { flexDirection: "row", gap: 12, marginTop: 8 },
})
