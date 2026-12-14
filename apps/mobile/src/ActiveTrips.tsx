import { Pressable, View } from 'react-native';
import { UserRound, ChevronRight } from 'lucide-react-native';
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
            width: 36,
            height: 36,
            borderRadius: 999,
            backgroundColor: c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <UserRound size={18} color={c.primary} />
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
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      {body}
    </Pressable>
  );
}
