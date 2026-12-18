import { useCallback, useEffect, useMemo, useState } from "react"
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native"
import { router } from "expo-router"
import Ionicons from "@expo/vector-icons/Ionicons"
import { useAuth } from "@/contexts/AuthContext"
import { RequirePermission } from "@/components/RequirePermission"
import { PaginatedScreen } from "@/components/PaginatedScreen"
import { DateRangeFields } from "@/components/ui/DateRangeFields"
import { Input } from "@/components/ui/Input"
import { OptionSelector } from "@/components/ui/OptionSelector"
import { subDays, toDateOnly } from "@/lib/format"
import { shareExcelFile } from "@/lib/share-file"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import { useTheme } from "@/theme/useTheme"
import { TarifaCard } from "@/modules/tarifas/components/TarifaCard"
import { exportTarifasService, getTarifasService } from "@/modules/tarifas/services/tarifa.service"
import { PAYMENT_METHOD_OPTIONS } from "@/modules/tarifas/constants"
import type { ITarifasFilters, PaymentMethod, Tarifa } from "@/modules/tarifas/types/tarifa.types"
import { getVehiclesService } from "@/modules/vehicles/services/vehicle.service"
import type { Vehicle } from "@/modules/vehicles/types/vehicle.types"

type Period = "all" | "today" | "week" | "month" | "custom"

const ALL_VEHICLES = 0
const ALL_PAYMENT_METHODS = "all"

type PaymentFilter = PaymentMethod | typeof ALL_PAYMENT_METHODS

const PAYMENT_FILTER_OPTIONS: { value: PaymentFilter; label: string }[] = [
  { value: ALL_PAYMENT_METHODS, label: "Todos" },
  ...PAYMENT_METHOD_OPTIONS,
]

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "today", label: "Hoy" },
  { value: "week", label: "Últimos 7 días" },
  { value: "month", label: "Este mes" },
  { value: "custom", label: "Rango" },
]

interface DateRange {
  from?: string
  to?: string
}

function resolveRange(period: Period, customFrom: string, customTo: string): DateRange {
  const now = new Date()
  switch (period) {
    case "today":
      return { from: toDateOnly(now), to: toDateOnly(now) }
    case "week":
      return { from: toDateOnly(subDays(now, 6)), to: toDateOnly(now) }
    case "month":
      return {
        from: toDateOnly(new Date(now.getFullYear(), now.getMonth(), 1)),
        to: toDateOnly(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      }
    case "custom":
      return { from: customFrom || undefined, to: customTo || undefined }
    default:
      return {}
  }
}

function TarifasContent() {
  const { can } = useAuth()
  const theme = useTheme()
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebouncedValue(search.trim())
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [vehicleId, setVehicleId] = useState<number>(ALL_VEHICLES)
  const [paymentMethod, setPaymentMethod] = useState<PaymentFilter>(ALL_PAYMENT_METHODS)
  const [period, setPeriod] = useState<Period>("all")
  const [customFrom, setCustomFrom] = useState("")
  const [customTo, setCustomTo] = useState("")
  const [showFilters, setShowFilters] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  useEffect(() => {
    getVehiclesService({ page: 1, limit: 100 })
      .then((response) => setVehicles(response.data.items))
      .catch(() => setVehicles([]))
  }, [])

  const range = useMemo(() => resolveRange(period, customFrom, customTo), [period, customFrom, customTo])

  const activeFilters =
    (vehicleId !== ALL_VEHICLES ? 1 : 0) +
    (paymentMethod !== ALL_PAYMENT_METHODS ? 1 : 0) +
    (period !== "all" ? 1 : 0)

  const filters = useMemo<ITarifasFilters>(
    () => ({
      search: debouncedSearch || undefined,
      vehicleId: vehicleId !== ALL_VEHICLES ? vehicleId : undefined,
      paymentMethod: paymentMethod !== ALL_PAYMENT_METHODS ? paymentMethod : undefined,
      tarifaDateFrom: range.from,
      tarifaDateTo: range.to,
    }),
    [debouncedSearch, vehicleId, paymentMethod, range.from, range.to],
  )

  const fetcher = useCallback((page: number) => getTarifasService({ page, limit: 15, ...filters }), [filters])

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const { data, filename } = await exportTarifasService(filters)
      await shareExcelFile(data, filename ?? `tarifas_${toDateOnly(new Date())}.xlsx`, "Exportar tarifas")
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "No se pudo exportar el Excel")
    } finally {
      setIsExporting(false)
    }
  }

  const clearFilters = () => {
    setVehicleId(ALL_VEHICLES)
    setPaymentMethod(ALL_PAYMENT_METHODS)
    setPeriod("all")
    setCustomFrom("")
    setCustomTo("")
  }

  const vehicleOptions = [
    { value: ALL_VEHICLES, label: "Todos" },
    ...vehicles.map((vehicle) => ({ value: vehicle.id, label: vehicle.plate })),
  ]

  return (
    <PaginatedScreen<Tarifa>
      fetcher={fetcher}
      keyExtractor={(item) => String(item.id)}
      emptyMessage={activeFilters > 0 || debouncedSearch ? "No hay tarifas con estos filtros." : "No hay tarifas registradas."}
      onCreate={can("tarifas.create") ? () => router.push("/tarifas/form") : undefined}
      header={
        <View style={styles.header}>
          <View style={styles.searchRow}>
            <View style={styles.flex}>
              <Input placeholder="Buscar por descripción..." value={search} onChangeText={setSearch} returnKeyType="search" />
            </View>
            <Pressable
              onPress={() => setShowFilters((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={showFilters ? "Ocultar filtros" : "Mostrar filtros"}
              style={[
                styles.filterButton,
                {
                  borderColor: activeFilters > 0 ? theme.primary : theme.border,
                  backgroundColor: activeFilters > 0 ? theme.primary + "22" : theme.card,
                },
              ]}
            >
              <Ionicons name="options-outline" size={22} color={activeFilters > 0 ? theme.primary : theme.foreground} />
              {activeFilters > 0 && (
                <View style={[styles.badge, { backgroundColor: theme.primary }]}>
                  <Text style={[styles.badgeText, { color: theme.primaryForeground }]}>{activeFilters}</Text>
                </View>
              )}
            </Pressable>
            <Pressable
              onPress={handleExport}
              disabled={isExporting}
              accessibilityRole="button"
              accessibilityLabel="Exportar Excel"
              style={({ pressed }) => [
                styles.filterButton,
                { borderColor: theme.border, backgroundColor: theme.card },
                (pressed || isExporting) && styles.pressed,
              ]}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <Ionicons name="download-outline" size={22} color={theme.success} />
              )}
            </Pressable>
          </View>

          {showFilters && (
            <View style={styles.filters}>
              {vehicles.length > 0 && (
                <OptionSelector
                  label="Vehículo"
                  options={vehicleOptions}
                  value={vehicleId}
                  onChange={(value) => setVehicleId(value ?? ALL_VEHICLES)}
                  allowDeselect={false}
                />
              )}

              <OptionSelector
                label="Método de pago"
                options={PAYMENT_FILTER_OPTIONS}
                value={paymentMethod}
                onChange={(value) => setPaymentMethod(value ?? ALL_PAYMENT_METHODS)}
                allowDeselect={false}
              />

              <OptionSelector
                label="Fecha"
                options={PERIOD_OPTIONS}
                value={period}
                onChange={(value) => setPeriod(value ?? "all")}
                allowDeselect={false}
              />

              {period === "custom" && (
                <DateRangeFields
                  from={customFrom}
                  to={customTo}
                  onChangeFrom={setCustomFrom}
                  onChangeTo={setCustomTo}
                />
              )}

              {activeFilters > 0 && (
                <Pressable onPress={clearFilters} accessibilityRole="button" style={styles.clearButton}>
                  <Text style={[styles.clearText, { color: theme.primary }]}>Limpiar filtros</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      }
      renderItem={(item) => (
        <TarifaCard
          tarifa={item}
          onPress={() => router.push({ pathname: "/tarifas/[id]", params: { id: String(item.id) } })}
        />
      )}
    />
  )
}

export default function TarifasScreen() {
  return (
    <RequirePermission permission="tarifas.read">
      <TarifasContent />
    </RequirePermission>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  filterButton: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 11, fontWeight: "700" },
  pressed: { opacity: 0.7 },
  filters: { gap: 14 },
  clearButton: { alignSelf: "flex-start", paddingVertical: 4 },
  clearText: { fontSize: 14, fontWeight: "600" },
})
