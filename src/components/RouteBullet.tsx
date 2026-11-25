import { Pressable, Text, View } from 'react-native';

type Props = {
  color: string;
  label: string;
  size?: number;
  selected?: boolean;
  dimmed?: boolean;
  onPress?: () => void;
};

export default function RouteBullet({ color, label, size = 26, selected, dimmed, onPress }: Props) {
  const content = (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: dimmed ? 0.35 : 1,
        borderWidth: selected ? 2 : 0,
        borderColor: '#FFFFFF',
      }}
    >
      <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: size * 0.48 }}>{label}</Text>
    </View>
  );

  if (!onPress) return content;
  return <Pressable onPress={onPress}>{content}</Pressable>;
}
