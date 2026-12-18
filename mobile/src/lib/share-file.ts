import { Platform } from "react-native"
import { File, Paths } from "expo-file-system"
import * as Sharing from "expo-sharing"

export const XLSX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
const XLSX_UTI = "org.openxmlformats.spreadsheetml.sheet"

export function getFilenameFromDisposition(disposition: unknown): string | null {
  if (typeof disposition !== "string") return null
  return disposition.match(/filename="?([^";]+)"?/)?.[1] ?? null
}

export async function shareExcelFile(data: ArrayBuffer, filename: string, dialogTitle: string): Promise<void> {
  if (Platform.OS === "web") {
    throw new Error("La exportación solo está disponible en la app de Android o iOS")
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Este dispositivo no permite compartir archivos")
  }
  const file = new File(Paths.cache, filename)
  file.create({ overwrite: true })
  await file.write(new Uint8Array(data))
  await Sharing.shareAsync(file.uri, { mimeType: XLSX_MIME_TYPE, UTI: XLSX_UTI, dialogTitle })
}
