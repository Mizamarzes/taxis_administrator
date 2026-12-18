import { StyleSheet, View } from "react-native"
import { Input } from "./ui/Input"

interface SearchBarProps {
  value: string
  onChangeText: (value: string) => void
  placeholder: string
}

export function SearchBar({ value, onChangeText, placeholder }: SearchBarProps) {
  return (
    <View style={styles.box}>
      <Input
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: 16, paddingTop: 12 },
})
