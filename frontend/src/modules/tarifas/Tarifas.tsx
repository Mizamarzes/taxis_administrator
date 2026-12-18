import { useState, useMemo, useEffect, useCallback } from "react"
import { format } from "date-fns"
import type { DateRange } from "react-day-picker"
import { DataTable } from "./components/DataTable"
import { getColumns } from "./components/columns"
import { CreateTarifaModal } from "./components/CreateTarifaModal"
import { EditTarifaModal } from "./components/EditTarifaModal"
import { DeleteTarifaModal } from "./components/DeleteTarifaModal"
import { TarifaDetailModal } from "./components/TarifaDetailModal"
import { DateRangeFilter } from "@/components/DateRangeFilter"
import type { ITarifasFilters, PaymentMethod, Tarifa } from "./types/tarifa.types"
import { PAYMENT_METHOD_OPTIONS } from "./constants"
import { exportTarifasService, getTarifasService } from "./services/tarifa.service"
import { downloadBlob } from "@/lib/download"
import { Button } from "@/components/ui/button"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { getVehiclesService } from "@/modules/vehicles/services/vehicle.service"
import type { Vehicle } from "@/modules/vehicles/types/vehicle.types"
import { FileSpreadsheetIcon, Loader2Icon, PlusIcon } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"

const LIMIT = 20
const ALL_VEHICLES = "all"
const ALL_PAYMENT_METHODS = "all"

const Tarifas = () => {
    const { can } = useAuth()
    const [tarifas, setTarifas] = useState<Tarifa[]>([])
    const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined)
    const [vehicles, setVehicles] = useState<Vehicle[]>([])
    const [vehicleFilter, setVehicleFilter] = useState<string>(ALL_VEHICLES)
    const [paymentFilter, setPaymentFilter] = useState<string>(ALL_PAYMENT_METHODS)
    const [search, setSearch] = useState("")
    const [debouncedSearch, setDebouncedSearch] = useState("")
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
    const [selectedTarifa, setSelectedTarifa] = useState<Tarifa | null>(null)
    const [isExporting, setIsExporting] = useState(false)

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search), 400)
        return () => clearTimeout(timer)
    }, [search])

    useEffect(() => {
        getVehiclesService({ page: 1, limit: 100 })
            .then((res) => setVehicles(res.data.items))
            .catch(() => setVehicles([]))
    }, [])

    useEffect(() => {
        setPage(1)
    }, [debouncedSearch, dateRange, vehicleFilter, paymentFilter])

    const filters = useMemo(() => {
        const result: ITarifasFilters = {}
        if (debouncedSearch) result.search = debouncedSearch
        if (dateRange?.from) result.tarifaDateFrom = format(dateRange.from, "yyyy-MM-dd")
        if (dateRange?.to) result.tarifaDateTo = format(dateRange.to, "yyyy-MM-dd")
        if (vehicleFilter !== ALL_VEHICLES) result.vehicleId = Number(vehicleFilter)
        if (paymentFilter !== ALL_PAYMENT_METHODS) result.paymentMethod = paymentFilter as PaymentMethod
        return result
    }, [debouncedSearch, dateRange, vehicleFilter, paymentFilter])

    const fetchTarifas = useCallback(async () => {
        try {
            const response = await getTarifasService({ page, limit: LIMIT, ...filters })
            setTarifas(response.data.items)
            setTotalPages(response.data.totalPages || 1)
        } catch {
        }
    }, [page, filters])

    const handleExport = async () => {
        setIsExporting(true)
        try {
            const { blob, filename } = await exportTarifasService(filters)
            downloadBlob(blob, filename ?? `tarifas_${format(new Date(), "yyyy-MM-dd")}.xlsx`)
        } catch {
            window.alert("No se pudo exportar el Excel de tarifas. Intenta de nuevo.")
        } finally {
            setIsExporting(false)
        }
    }

    useEffect(() => {
        fetchTarifas()
    }, [fetchTarifas])

    const handleView = (tarifa: Tarifa) => {
        setSelectedTarifa(tarifa)
        setIsDetailModalOpen(true)
    }

    const handleEdit = (tarifa: Tarifa) => {
        setSelectedTarifa(tarifa)
        setIsEditModalOpen(true)
    }

    const handleDelete = (tarifa: Tarifa) => {
        setSelectedTarifa(tarifa)
        setIsDeleteModalOpen(true)
    }

    const canEdit = can("tarifas.update")
    const canDelete = can("tarifas.delete")

    const columns = useMemo(
        () =>
            getColumns({
                onView: handleView,
                onEdit: handleEdit,
                onDelete: handleDelete,
                canEdit,
                canDelete,
            }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [canEdit, canDelete]
    )

    return (
        <div className="w-full py-4">
            <DataTable
                columns={columns}
                data={tarifas}
                filterPlaceholder="Buscar por descripción..."
                searchValue={search}
                onSearchChange={setSearch}
                pageCount={totalPages}
                currentPage={page}
                onPageChange={setPage}
                toolbarRight={
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {vehicles.length > 0 && (
                            <Select value={vehicleFilter} onValueChange={setVehicleFilter}>
                                <SelectTrigger className="w-40">
                                    <SelectValue placeholder="Vehículo" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_VEHICLES}>Todos los vehículos</SelectItem>
                                    {vehicles.map((v) => (
                                        <SelectItem key={v.id} value={String(v.id)}>
                                            {v.plate}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                        <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                            <SelectTrigger className="w-40">
                                <SelectValue placeholder="Método de pago" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL_PAYMENT_METHODS}>Todos los métodos</SelectItem>
                                {PAYMENT_METHOD_OPTIONS.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <DateRangeFilter value={dateRange} onChange={setDateRange} />
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-9 gap-2"
                            onClick={handleExport}
                            disabled={isExporting}
                        >
                            {isExporting ? (
                                <Loader2Icon className="h-4 w-4 animate-spin" />
                            ) : (
                                <FileSpreadsheetIcon className="h-4 w-4" />
                            )}
                            <span className="hidden sm:inline">Exportar Excel</span>
                        </Button>
                        {can("tarifas.create") && (
                            <Button onClick={() => setIsCreateModalOpen(true)}>
                                <PlusIcon className="size-4 mr-2" />
                                Nueva tarifa
                            </Button>
                        )}
                    </div>
                }
            />

            <TarifaDetailModal
                open={isDetailModalOpen}
                onOpenChange={setIsDetailModalOpen}
                tarifa={selectedTarifa}
            />

            <CreateTarifaModal
                open={isCreateModalOpen}
                onOpenChange={setIsCreateModalOpen}
                onSuccess={fetchTarifas}
            />

            <EditTarifaModal
                open={isEditModalOpen}
                onOpenChange={setIsEditModalOpen}
                tarifa={selectedTarifa}
                onSuccess={fetchTarifas}
            />

            <DeleteTarifaModal
                open={isDeleteModalOpen}
                onOpenChange={setIsDeleteModalOpen}
                tarifa={selectedTarifa}
                onSuccess={fetchTarifas}
            />
        </div>
    )
}

export default Tarifas
