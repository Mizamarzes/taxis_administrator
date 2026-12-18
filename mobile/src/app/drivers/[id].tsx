import { useCallback, useState } from "react"
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from "react-native"
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router"
import { useAuth } from "@/contexts/AuthContext"
import { Avatar } from "@/components/ui/Avatar"
import { Badge } from "@/components/ui/Badge"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { InfoRow } from "@/components/ui/InfoRow"
import { EmptyView, LoadingView } from "@/components/ui/StateView"
import { formatDateOnly, formatDateTime } from "@/lib/format"
import { useTheme } from "@/theme/useTheme"
import { DRIVER_STATUS } from "@/modules/drivers/constants"
import { deleteDriverService, getDriverByIdService } from "@/modules/drivers/services/driver.service"
import type { Driver } from "@/modules/drivers/types/driver.types"

export default function DriverDetailScreen() {
  const { can } = useAuth()
  const theme = useTheme()
  const { id } = useLocalSearchParams<{ id: string }>()
  const [driver, setDriver] = useState<Driver | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useFocusEffect(
    useCallback(() => {
      let active = true
      getDriverByIdService(Number(id))
        .then((response) => active && setDriver(response.data))
        .catch((err: Error) => active && setError(err.message))
        .finally(() => active && setIsLoading(false))
      return () => {
        active = false
      }
    }, [id]),
  )

  const handleDelete = () => {
    if (!driver) return
    Alert.alert(
      "Eliminar conductor",
      `¿Seguro que deseas eliminar a ${driver.name}? Esta acción no se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            setIsDeleting(true)
            try {
              await deleteDriverService(driver.id)
              router.back()
            } catch (err) {
              Alert.alert("Error", err instanceof Error ? err.message : "No se pudo eliminar el conductor")
              setIsDeleting(false)
            }
          },
        },
      ],
    )
  }

  if (isLoading) return <LoadingView />
  if (error || !driver) return <EmptyView icon="alert-circle-outline" message={error ?? "Conductor no encontrado"} />

  const status = DRIVER_STATUS[driver.status]
  const phone = driver.phone?.replace(/\s+/g, "")

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: driver.name }} />
      <Card style={styles.hero}>
        <Avatar name={driver.name} uri={driver.photoUrl} size={88} />
        <Text style={[styles.name, { color: theme.foreground }]}>{driver.name}</Text>
        <Badge label={status.label} tone={status.tone} />
      </Card>

      <Card>
        <InfoRow icon="call-outline" label="Teléfono" value={driver.phone} />
        <InfoRow icon="mail-outline" label="Correo" value={driver.email} />
        <InfoRow icon="location-outline" label="Dirección" value={driver.address} />
        <InfoRow icon="briefcase-outline" label="Contratación" value={formatDateOnly(driver.hireDate)} />
        <InfoRow icon="time-outline" label="Registrado" value={formatDateTime(driver.createdAt)} />
      </Card>

      {phone && (
        <View style={styles.actions}>
          <Button title="Llamar" icon="call" onPress={() => Linking.openURL(`tel:${phone}`)} style={styles.flex} />
          <Button
            title="WhatsApp"
            icon="logo-whatsapp"
            variant="outline"
            onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/^\+/, "")}`)}
            style={styles.flex}
          />
        </View>
      )}

      {(can("drivers.update") || can("drivers.delete")) && (
        <View style={styles.manage}>
          {can("drivers.update") && (
            <Button
              title="Editar"
              icon="create-outline"
              variant="outline"
              onPress={() => router.push({ pathname: "/drivers/form", params: { id: String(driver.id) } })}
            />
          )}
          {can("drivers.delete") && (
            <Button
              title="Eliminar"
              icon="trash-outline"
              variant="destructive"
              loading={isDeleting}
              onPress={handleDelete}
            />
          )}
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  hero: { alignItems: "center", paddingVertical: 24, gap: 10 },
  name: { fontSize: 22, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 12 },
  manage: { gap: 12 },
  flex: { flex: 1 },
})
