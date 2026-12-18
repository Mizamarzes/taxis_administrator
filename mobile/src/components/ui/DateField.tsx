import { StyleSheet, View } from "react-native"
import { subDays, toDateOnly } from "@/lib/format"
import { DatePickerField } from "./DatePickerField"
import { OptionSelector } from "./OptionSelector"

interface DateFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  placeholder?: string
  showShortcuts?: boolean
  showPastShortcuts?: boolean
  clearable?: boolean
  minimumDate?: string
  maximumDate?: string
}

export function DateField({
  label,
  value,
  onChange,
  error,
  placeholder,
  showShortcuts = true,
  showPastShortcuts = true,
  clearable = false,
  minimumDate,
  maximumDate,
}: DateFieldProps) {
  const today = new Date()
  const shortcuts = [
    { value: toDateOnly(today), label: "Hoy" },
    ...(showPastShortcuts ? [{ value: toDateOnly(subDays(today, 1)), label: "Ayer" }] : []),
  ]

  return (
    <View style={styles.group}>
      <DatePickerField
        label={label}
        value={value}
        onChange={onChange}
        error={error}
        placeholder={placeholder}
        clearable={clearable}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
      />
      {showShortcuts && (
        <OptionSelector
          options={shortcuts}
          value={value}
          onChange={(selected) => selected && onChange(selected)}
          allowDeselect={false}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: 8 },
})
