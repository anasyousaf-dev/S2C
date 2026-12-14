import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Image } from 'expo-image';
import {
  ArrowRight,
  MapPin,
  Bike,
  Store,
  CheckCircle2,
} from 'lucide-react-native';
import handoffArtwork from '../assets/illustrations/handoff.jpg';
import { useTheme, T, Sub, Panel, B } from './ui';
import { go, patch } from './store';

export function Welcome() {
  const c = useTheme();
  return (
    <View style={{ flexGrow: 1, justifyContent: 'space-between', gap: 24 }}>
      <View style={{ gap: 16 }}>
        <View
          style={{
            borderRadius: 16,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.surface,
          }}
        >
          <Image
            source={handoffArtwork}
            contentFit="cover"
            accessibilityLabel="A Lahore seller hands a parcel to an S2C rider"
            style={{ width: '100%', height: 220 }}
          />
        </View>

        <Panel variant="tint">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MapPin size={15} color={c.primary} />
            <T size={12} semibold color={c.primary}>
              Lahore, Pakistan
            </T>
          </View>
          <T size={22} bold color={c.text}>
            Same-city parcel delivery with verified proof
          </T>
          <Sub size={14}>
            Zone-based batches, transparent COD payouts in 2–3 days, and
            real-time delivery tracking.
          </Sub>
        </Panel>

        <View style={{ gap: 12 }}>
          <B
            title="Get started"
            icon={<ArrowRight size={18} color={c.onPrimary} />}
            iconPosition="right"
            on={() => go('Choose your role')}
          />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Sub size={14}>Already have an account?</Sub>
            <B
              title="Sign in"
              kind="link"
              on={() => {
                patch({ f: { Role: 'Seller' }, step: 0 });
                go('Sign in');
              }}
            />
          </View>
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'center',
          gap: 16,
          borderTopWidth: 1,
          borderColor: c.border,
          paddingTop: 12,
        }}
      >
        <B
          title="Privacy policy"
          kind="link"
          on={() => go('Privacy policy')}
        />
        <B title="Terms" kind="link" on={() => go('Terms and conditions')} />
      </View>
    </View>
  );
}

export function Roles() {
  const c = useTheme();
  const [selected, select] = useState<'Seller' | 'Rider' | null>(null);

  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 4 }}>
        <T size={22} bold>
          How will you use S2C?
        </T>
        <Sub size={14}>Choose your role to sign in or create an account.</Sub>
      </View>

      <View style={{ gap: 12 }}>
        {(['Seller', 'Rider'] as const).map((role) => {
          const isSeller = role === 'Seller';
          const isSelected = selected === role;
          const Icon = isSeller ? Store : Bike;
          return (
            <Pressable
              key={role}
              accessibilityRole="radio"
              accessibilityLabel={`I am a ${role}`}
              accessibilityState={{ checked: isSelected }}
              onPress={() => select(role)}
              style={({ pressed }) => ({
                borderRadius: 16,
                backgroundColor: isSelected ? c.surface : c.card,
                borderWidth: isSelected ? 2 : 1,
                borderColor: isSelected ? c.primary : c.border,
                padding: 16,
                gap: 12,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: isSelected ? c.primary : c.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon
                    color={isSelected ? c.onPrimary : c.primary}
                    size={22}
                  />
                </View>
                {isSelected && <CheckCircle2 size={22} color={c.primary} />}
              </View>
              <View style={{ gap: 4 }}>
                <T size={16} semibold color={c.text}>
                  I am a {role}
                </T>
                <Sub size={13}>
                  {isSeller
                    ? 'Create orders, print labels, track batches and receive COD payouts.'
                    : 'Deliver zone batches, track daily earnings and manage COD deposits.'}
                </Sub>
              </View>
            </Pressable>
          );
        })}
      </View>

      <B
        title="Continue"
        disabled={!selected}
        icon={<ArrowRight size={18} color={c.onPrimary} />}
        iconPosition="right"
        on={() => {
          if (!selected) return;
          patch({ f: { Role: selected }, step: 0 });
          go('Sign in');
        }}
      />
    </View>
  );
}
