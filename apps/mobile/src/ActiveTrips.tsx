import { useState } from 'react';
import { View, Pressable } from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  MapPin,
  Store,
  Truck,
} from 'lucide-react-native';
import { Job, stages } from '@s2c/shared';
import { openJob } from './store';
import { T, Row, styles, useTheme } from './ui';

export function ActiveTrips({
  jobs,
  rider = false,
}: {
  jobs: Job[];
  rider?: boolean;
}) {
  const [selected, select] = useState<string>();
  const c = useTheme();
  const index = Math.max(
    0,
    jobs.findIndex((job) => job.id === selected),
  );
  const job = jobs[index];
  if (!job) return null;
  const stage = stages.indexOf(job.status);
  const pickup = stage < 7 || stage === 12;
  const Stop = pickup ? Store : MapPin;
  const stop = job.fields[pickup ? 'Pickup address' : 'Delivery address'];
  const steps =
    stage === 12
      ? ['Returning', 'Returned']
      : ['Assigned', 'Pickup', 'On route', 'Delivered'];
  const current = stage === 12 ? 0 : stage >= 8 ? 2 : stage >= 6 ? 1 : 0;
  return (
    <View
      style={{
        backgroundColor: c.navy,
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 16,
        gap: 8,
      }}
    >
      <Row>
        <View style={[styles.row, { gap: 8, minHeight: 48 }]}>
          <Truck color={c.mint} size={20} />
          <T size={15} bold color={c.mint}>
            {rider ? 'Current delivery' : 'In progress'}
          </T>
        </View>
        {jobs.length > 1 && (
          <View style={[styles.row, { gap: 0 }]}>
            {[-1, 1].map((dir) => {
              const Icon = dir === 1 ? ChevronRight : ChevronLeft;
              return (
                <View key={dir} style={[styles.row, { gap: 0 }]}>
                  {dir === 1 && (
                    <T size={14} color={c.white}>
                      {index + 1} of {jobs.length}
                    </T>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      dir === 1
                        ? 'Next active delivery'
                        : 'Previous active delivery'
                    }
                    onPress={() =>
                      select(jobs[(index + dir + jobs.length) % jobs.length].id)
                    }
                    style={({ pressed }) => ({
                      width: 48,
                      height: 48,
                      justifyContent: 'center',
                      alignItems: 'center',
                      backgroundColor: pressed ? c.white + '22' : 'transparent',
                      borderRadius: 24,
                    })}
                  >
                    <Icon size={21} color={c.white} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </Row>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Open tracking and delivery details"
        onPress={() => openJob(job.id)}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, gap: 12 })}
      >
        <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
          <T size={23} bold color={c.white}>
            {job.status}
          </T>
          <T color={c.white} size={15}>
            {job.id} · {job.fields['Customer name']}
          </T>
        </View>
        <View
          accessible
          accessibilityLabel={job.status}
          style={{ flexDirection: 'row', gap: 4 }}
        >
          {steps.map((step, i) => (
            <View
              key={step}
              style={{
                height: 5,
                flex: 1,
                borderRadius: 4,
                backgroundColor: i <= current ? c.mint : c.white + '35',
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Stop size={18} color={c.mint} />
          <View style={{ flex: 1 }}>
            <T color={c.white} size={15}>
              {stop}
            </T>
          </View>
          <ArrowUpRight size={21} color={c.mint} />
        </View>
      </Pressable>
    </View>
  );
}
