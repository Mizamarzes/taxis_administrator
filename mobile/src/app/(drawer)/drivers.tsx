import { useCallback, useState } from "react"
import { router } from "expo-router"
import { useAuth } from "@/contexts/AuthContext"
import { RequirePermission } from "@/components/RequirePermission"
import { PaginatedScreen } from "@/components/PaginatedScreen"
import { SearchBar } from "@/components/SearchBar"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import { DriverCard } from "@/modules/drivers/components/DriverCard"
import { getDriversService } from "@/modules/drivers/services/driver.service"
import type { Driver } from "@/modules/drivers/types/driver.types"

function DriversContent() {
  const { can } = useAuth()
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebouncedValue(search.trim())

  const fetcher = useCallback(
    (page: number) => getDriversService({ page, limit: 15, search: debouncedSearch || undefined }),
    [debouncedSearch],
  )

  return (
    <PaginatedScreen<Driver>
      fetcher={fetcher}
      keyExtractor={(item) => String(item.id)}
      emptyMessage={debouncedSearch ? "No hay conductores con ese nombre." : "No hay conductores registrados."}
      onCreate={can("drivers.create") ? () => router.push("/drivers/form") : undefined}
      header={<SearchBar placeholder="Buscar por nombre..." value={search} onChangeText={setSearch} />}
      renderItem={(item) => (
        <DriverCard
          driver={item}
          onPress={() => router.push({ pathname: "/drivers/[id]", params: { id: String(item.id) } })}
        />
      )}
    />
  )
}

export default function DriversScreen() {
  return (
    <RequirePermission permission="drivers.read">
      <DriversContent />
    </RequirePermission>
  )
}
