import { useCallback, useState } from "react"
import { router } from "expo-router"
import { useAuth } from "@/contexts/AuthContext"
import { RequirePermission } from "@/components/RequirePermission"
import { PaginatedScreen } from "@/components/PaginatedScreen"
import { SearchBar } from "@/components/SearchBar"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import { VehicleCard } from "@/modules/vehicles/components/VehicleCard"
import { getVehiclesService } from "@/modules/vehicles/services/vehicle.service"
import type { Vehicle } from "@/modules/vehicles/types/vehicle.types"

function VehiclesContent() {
  const { can } = useAuth()
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebouncedValue(search.trim())

  const fetcher = useCallback(
    (page: number) => getVehiclesService({ page, limit: 15, search: debouncedSearch || undefined }),
    [debouncedSearch],
  )

  return (
    <PaginatedScreen<Vehicle>
      fetcher={fetcher}
      keyExtractor={(item) => String(item.id)}
      emptyMessage={debouncedSearch ? "No hay vehículos con esa placa." : "No hay vehículos registrados."}
      onCreate={can("vehicles.create") ? () => router.push("/vehicles/form") : undefined}
      header={<SearchBar placeholder="Buscar por placa..." value={search} onChangeText={setSearch} />}
      renderItem={(item) => (
        <VehicleCard
          vehicle={item}
          onPress={() => router.push({ pathname: "/vehicles/[id]", params: { id: String(item.id) } })}
        />
      )}
    />
  )
}

export default function VehiclesScreen() {
  return (
    <RequirePermission permission="vehicles.read">
      <VehiclesContent />
    </RequirePermission>
  )
}
