import { useState } from "react"
import { Modal, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from "react-native"
import Ionicons from "@expo/vector-icons/Ionicons"
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from "@react-native-community/datetimepicker"
import { formatDateOnly, parseDateOnly, toDateOnly } from "@/lib/format"
import { useTheme } from "@/theme/useTheme"
import { Button } from "./Button"

interface DatePickerFieldProps {
  label?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  minimumDate?: string
  maximumDate?: string
  clearable?: boolean
  error?: string
}

export function DatePickerField({
  label,
  value,
  onChange,
  placeholder = "Seleccionar fecha",
  minimumDate,
  maximumDate,
  clearable = true,
  error,
}: DatePickerFieldProps) {
  const theme = useTheme()
  const scheme = useColorScheme()
  const [isOpen, setIsOpen] = useState(false)
  const [draft, setDraft] = useState<Date>(new Date())

  const minDate = parseDateOnly(minimumDate) ?? undefined
  const maxDate = parseDateOnly(maximumDate) ?? undefined
  const currentDate = parseDateOnly(value) ?? maxDate ?? new Date()

  const open = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: currentDate,
        mode: "date",
        minimumDate: minDate,
        maximumDate: maxDate,
        onChange: (event: DateTimePickerEvent, date?: Date) => {
          if (event.type === "set" && date) onChange(toDateOnly(date))
        },
      })
      return
    }
    setDraft(currentDate)
    setIsOpen(true)
  }

  const confirm = () => {
    onChange(toDateOnly(draft))
    setIsOpen(false)
  }

  return (
    <View style={styles.wrapper}>
      {label && <Text style={[styles.label, { color: theme.foreground }]}>{label}</Text>}
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}: ${value ? formatDateOnly(value) : placeholder}` : placeholder}
        style={({ pressed }) => [
          styles.field,
          {
            backgroundColor: theme.card,
            borderColor: error ? theme.destructive : value ? theme.primary : theme.border,
          },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="calendar-outline" size={20} color={value ? theme.primary : theme.mutedForeground} />
        <Text
          numberOfLines={1}
          style={[styles.value, { color: value ? theme.foreground : theme.mutedForeground }]}
        >
          {value ? formatDateOnly(value) : placeholder}
        </Text>
        {clearable && value ? (
          <Pressable onPress={() => onChange("")} hitSlop={10} accessibilityRole="button" accessibilityLabel="Quitar fecha">
            <Ionicons name="close-circle" size={18} color={theme.mutedForeground} />
          </Pressable>
        ) : null}
      </Pressable>
      {error && <Text style={[styles.error, { color: theme.destructive }]}>{error}</Text>}

      {Platform.OS === "ios" && (
        <Modal visible={isOpen} transparent animationType="fade" onRequestClose={() => setIsOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setIsOpen(false)}>
            <Pressable style={[styles.sheet, { backgroundColor: theme.card }]}>
              {label && <Text style={[styles.sheetTitle, { color: theme.foreground }]}>{label}</Text>}
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                locale="es-CO"
                minimumDate={minDate}
                maximumDate={maxDate}
                accentColor={theme.primary}
                themeVariant={scheme === "light" ? "light" : "dark"}
                onChange={(_event: DateTimePickerEvent, date?: Date) => date && setDraft(date)}
              />
              <View style={styles.actions}>
                <Button title="Cancelar" variant="outline" onPress={() => setIsOpen(false)} style={styles.flex} />
                <Button title="Listo" onPress={confirm} style={styles.flex} />
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrapper: { gap: 6 },
  label: { fontSize: 14, fontWeight: "500" },
  field: {
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pressed: { opacity: 0.8 },
  value: { flex: 1, fontSize: 15 },
  error: { fontSize: 12 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 16,
  },
  sheet: { borderRadius: 16, padding: 16, gap: 12 },
  sheetTitle: { fontSize: 16, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 12 },
})
