import { useMemo, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import Ionicons from "@expo/vector-icons/Ionicons"
import { parseDateOnly, toDateOnly } from "@/lib/format"
import { useTheme } from "@/theme/useTheme"

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"]

interface MultiDateCalendarProps {
  value: string[]
  onChange: (value: string[]) => void
  maxSelection?: number
  onMaxReached?: () => void
}

const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1)

const buildWeeks = (month: Date): (Date | null)[][] => {
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => new Date(year, monthIndex, index + 1)),
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (Date | null)[][] = []
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7))
  return weeks
}

export function MultiDateCalendar({ value, onChange, maxSelection, onMaxReached }: MultiDateCalendarProps) {
  const theme = useTheme()
  const [month, setMonth] = useState(() => startOfMonth(parseDateOnly(value[0]) ?? new Date()))
  const selected = useMemo(() => new Set(value), [value])
  const weeks = useMemo(() => buildWeeks(month), [month])
  const todayKey = toDateOnly(new Date())

  const monthLabel = month.toLocaleDateString("es-CO", { month: "long", year: "numeric" })
  const selectedInMonth = value.filter((date) => date.startsWith(toDateOnly(month).slice(0, 7))).length

  const changeMonth = (delta: number) => setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))

  const toggle = (key: string) => {
    if (selected.has(key)) {
      onChange(value.filter((date) => date !== key))
      return
    }
    if (maxSelection !== undefined && value.length >= maxSelection) {
      onMaxReached?.()
      return
    }
    onChange([...value, key].sort())
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => changeMonth(-1)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
          style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={20} color={theme.foreground} />
        </Pressable>
        <View style={styles.titleBox}>
          <Text style={[styles.title, { color: theme.foreground }]}>
            {monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}
          </Text>
          {selectedInMonth > 0 && (
            <Text style={[styles.subtitle, { color: theme.primary }]}>
              {selectedInMonth} {selectedInMonth === 1 ? "día" : "días"} este mes
            </Text>
          )}
        </View>
        <Pressable
          onPress={() => changeMonth(1)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-forward" size={20} color={theme.foreground} />
        </Pressable>
      </View>

      <View style={styles.row}>
        {WEEKDAYS.map((day, index) => (
          <Text key={index} style={[styles.weekday, { color: theme.mutedForeground }]}>
            {day}
          </Text>
        ))}
      </View>

      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.row}>
          {week.map((date, dayIndex) => {
            if (!date) return <View key={dayIndex} style={styles.cell} />
            const key = toDateOnly(date)
            const isSelected = selected.has(key)
            const isToday = key === todayKey
            return (
              <View key={dayIndex} style={styles.cell}>
                <Pressable
                  onPress={() => toggle(key)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={date.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" })}
                  style={({ pressed }) => [
                    styles.day,
                    isSelected && { backgroundColor: theme.primary },
                    !isSelected && isToday && { borderWidth: 1, borderColor: theme.primary },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: isSelected ? theme.primaryForeground : isToday ? theme.primary : theme.foreground },
                      (isSelected || isToday) && styles.dayTextStrong,
                    ]}
                  >
                    {date.getDate()}
                  </Text>
                </Pressable>
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  navButton: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  titleBox: { flex: 1, alignItems: "center" },
  title: { fontSize: 15, fontWeight: "600" },
  subtitle: { fontSize: 12, fontWeight: "500" },
  row: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "600", paddingVertical: 4 },
  cell: { flex: 1, alignItems: "center", paddingVertical: 2 },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  dayText: { fontSize: 14 },
  dayTextStrong: { fontWeight: "700" },
  pressed: { opacity: 0.6 },
})
