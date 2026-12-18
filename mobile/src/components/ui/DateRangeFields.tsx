import { StyleSheet, View } from "react-native"
import { DatePickerField } from "./DatePickerField"

interface DateRangeFieldsProps {
  from: string
  to: string
  onChangeFrom: (value: string) => void
  onChangeTo: (value: string) => void
  clearable?: boolean
}

export function DateRangeFields({ from, to, onChangeFrom, onChangeTo, clearable = true }: DateRangeFieldsProps) {
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <DatePickerField
          label="Desde"
          placeholder="Inicio"
          value={from}
          onChange={onChangeFrom}
          maximumDate={to || undefined}
          clearable={clearable}
        />
      </View>
      <View style={styles.flex}>
        <DatePickerField
          label="Hasta"
          placeholder="Fin"
          value={to}
          onChange={onChangeTo}
          minimumDate={from || undefined}
          clearable={clearable}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row", gap: 12 },
})
