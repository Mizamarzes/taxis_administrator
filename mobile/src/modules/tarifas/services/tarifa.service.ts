import api, { extractApiMessage, type ApiResponse } from "@/lib/api"
import { getFilenameFromDisposition } from "@/lib/share-file"
import type {
  ICreateTarifaPayload,
  ICreateTarifasBulkPayload,
  IUpdateTarifaPayload,
  ITarifasFilters,
  ITarifasPaginatedResponse,
  Tarifa,
} from "../types/tarifa.types"

export async function createTarifaService(payload: ICreateTarifaPayload): Promise<ApiResponse<Tarifa>> {
  try {
    const response = await api.post<ApiResponse<Tarifa>>("tarifas/create", payload)
    return response.data
  } catch (error) {
    throw new Error(extractApiMessage(error, "Error al crear la tarifa"))
  }
}

export async function createTarifasBulkService(payload: ICreateTarifasBulkPayload): Promise<ApiResponse<Tarifa[]>> {
  try {
    const response = await api.post<ApiResponse<Tarifa[]>>("tarifas/create-bulk", payload)
    return response.data
  } catch (error) {
    throw new Error(extractApiMessage(error, "Error al crear las tarifas"))
  }
}

export async function getTarifasService(
  params: { page: number; limit: number } & ITarifasFilters,
): Promise<ApiResponse<ITarifasPaginatedResponse>> {
  try {
    const response = await api.get<ApiResponse<ITarifasPaginatedResponse>>("tarifas/get-all", { params })
    return response.data
  } catch (error) {
    throw new Error(extractApiMessage(error, "Error al obtener los registros"))
  }
}

export async function exportTarifasService(
  params: ITarifasFilters,
): Promise<{ data: ArrayBuffer; filename: string | null }> {
  try {
    const response = await api.get<ArrayBuffer>("tarifas/export", {
      params,
      responseType: "arraybuffer",
      timeout: 60000,
    })
    return { data: response.data, filename: getFilenameFromDisposition(response.headers["content-disposition"]) }
  } catch (error) {
    throw new Error(extractApiMessage(error, "Error al exportar las tarifas"))
  }
}

export async function getTarifaByIdService(id: number): Promise<ApiResponse<Tarifa>> {
  try {
    const response = await api.get<ApiResponse<Tarifa>>(`tarifas/get/${id}`)
    return response.data
  } catch (error) {
    throw new Error(extractApiMessage(error, "Error al obtener la tarifa"))
  }
}

export async function updateTarifaService(id: number, payload: IUpdateTarifaPayload): Promise<ApiResponse<Tarifa>> {
  try {
    const response = await api.patch<ApiResponse<Tarifa>>(`tarifas/update/${id}`, payload)
    return response.data
  } catch (error) {
    throw new Error(extractApiMessage(error, "Error al actualizar la tarifa"))
  }
}

export async function deleteTarifaService(id: number): Promise<ApiResponse<{ message: string }>> {
  try {
    const response = await api.delete<ApiResponse<{ message: string }>>(`tarifas/remove/${id}`)
    return response.data
  } catch (error) {
    throw new Error(extractApiMessage(error, "Error al eliminar la tarifa"))
  }
}
