import { useState } from 'react';
import { View, Pressable, useWindowDimensions } from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Store,
  Truck,
} from 'lucide-react-native';
import { Job, stages } from '@s2c/shared';
import { openJob } from './store';
import { Label, Surface, s, size, space, useInk } from './sellerDesign';

export function ActiveTrips({ jobs }: { jobs: Job[] }) {
  const [selected, select] = useState<string>();
  const c = useInk(),
    { width, fontScale } = useWindowDimensions();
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
  const stacked = width / fontScale < 320;
  return (
    <View style={s.stack}>
      <View style={s.between}>
        <Label kind="heading">Current delivery</Label>
        {jobs.length > 1 && (
          <View style={s.row}>
            {[-1, 1].map((dir) => {
              const Icon = dir === 1 ? ChevronRight : ChevronLeft;
              return (
                <View key={dir} style={s.row}>
                  {dir === 1 && (
                    <Label kind="caption">
                      {index + 1} of {jobs.length}
                    </Label>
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
                    style={({ pressed }) => [
                      s.target,
                      {
                        borderRadius: size.radius,
                        backgroundColor: pressed ? c.line : c.surface,
                      },
                    ]}
                  >
                    <Icon size={size.icon} color={c.navy} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Open tracking and delivery details"
        onPress={() => openJob(job.id)}
        style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
      >
        <Surface>
          <View style={s.row}>
            <Truck color={c.navy} size={size.icon} />
            <View accessibilityLiveRegion="polite" style={s.grow}>
              <Label strong>{job.status}</Label>
              <Label kind="caption" tone="muted">
                {job.id} · {job.fields['Customer name']}
              </Label>
            </View>
            <ChevronRight size={size.icon} color={c.muted} />
          </View>
          <View
            style={stacked ? s.tight : [s.row, { alignItems: 'flex-start' }]}
          >
            {steps.map((step, i) => (
              <View key={step} style={stacked ? s.row : [s.grow, s.tight]}>
                <View
                  style={[
                    s.track,
                    stacked && { flex: 0, width: space.xl },
                    { backgroundColor: i <= current ? c.accent : c.line },
                  ]}
                />
                <Label
                  strong={i === current}
                  kind="caption"
                  tone={i === current ? 'navy' : 'muted'}
                >
                  {step}
                </Label>
              </View>
            ))}
          </View>
          <View style={s.row}>
            <Stop size={size.icon} color={c.muted} />
            <Label kind="caption" tone="body">
              {stop}
            </Label>
          </View>
        </Surface>
      </Pressable>
    </View>
  );
}
