import { Pressable, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { Panel, ProgressBar, Row, T, Sub, useTheme } from './ui';

export function ActiveBatchCard({
  riderName,
  deliveredCount,
  totalCount,
  onPress,
}: {
  riderName: string;
  deliveredCount: number;
  totalCount: number;
  onPress?: () => void;
}) {
  const c = useTheme();
  const ratio = totalCount > 0 ? deliveredCount / totalCount : 0;
  const initials = riderName
    .replace(/^Rider\s+/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  const body = (
    <Panel variant="tint">
      <Row nowrap>
        <T size={16} semibold color={c.text}>
          Active batch
        </T>
        {onPress && <ChevronRight size={18} color={c.textSecondary} />}
      </Row>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 999,
            backgroundColor: c.primarySoft,
            borderWidth: 1,
            borderColor: c.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T size={13} bold color={c.primaryPressed}>
            {initials || 'R'}
          </T>
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          <Row nowrap>
            <T size={15} semibold color={c.text}>
              {riderName}
            </T>
            <Sub size={12}>
              {deliveredCount} of {totalCount} delivered
            </Sub>
          </Row>
          <ProgressBar
            ratio={ratio}
            dots={totalCount}
            completedDots={deliveredCount}
          />
        </View>
      </View>
    </Panel>
  );

  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Active batch, ${riderName}, ${deliveredCount} of ${totalCount} delivered`}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {body}
    </Pressable>
  );
}
