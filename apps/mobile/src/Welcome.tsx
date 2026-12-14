import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Image } from 'expo-image';
import {
  ArrowRight,
  Layers,
  Wallet,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react-native';
import { illustrations } from './illustrations';
import { useTheme, T, Sub, Panel, HeroBanner, B } from './ui';
import { go, patch } from './store';

const FEATURES = [
  {
    icon: Layers,
    title: 'Zone batches 5–10 orders',
    detail: 'Optimized 8–10 km Lahore routes for faster drops.',
  },
  {
    icon: Wallet,
    title: 'COD payout in 2–3 days',
    detail: 'Transparent ledger and simple Sunday weekly invoices.',
  },
  {
    icon: ShieldCheck,
    title: 'Photo + code proof on every delivery',
    detail: 'Zero fake returns with OTP and doorstep evidence.',
  },
];

export function Welcome() {
  const c = useTheme();
  return (
    <View style={{ flexGrow: 1, justifyContent: 'space-between', gap: 24 }}>
      <View style={{ gap: 20 }}>
        <HeroBanner
          source={illustrations.welcomeHero}
          height={212}
          alt="Pakistani delivery rider handing a parcel to a boutique shopkeeper with Lahore skyline"
        />

        <View style={{ gap: 8 }}>
          <T size={26} bold color={c.text}>
            Same-city parcel delivery with verified proof
          </T>
          <Sub size={14}>
            Zone-based batches across Lahore, COD payouts in 2–3 days, and live
            tracking for every customer.
          </Sub>
        </View>

        <Panel variant="warm" padding={14}>
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <View
                key={feat.title}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingTop: idx === 0 ? 0 : 10,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderColor: c.border,
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: c.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={20} color={c.primaryPressed} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={14} semibold color={c.text}>
                    {feat.title}
                  </T>
                  <Sub size={12}>{feat.detail}</Sub>
                </View>
              </View>
            );
          })}
        </Panel>

        <View style={{ gap: 8 }}>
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
          alignItems: 'center',
          gap: 8,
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
        <Sub size={13}>·</Sub>
        <B title="Terms" kind="link" on={() => go('Terms and conditions')} />
      </View>
    </View>
  );
}

export function Roles() {
  const c = useTheme();
  const [selected, select] = useState<'Seller' | 'Rider' | null>(null);

  const cards = [
    {
      role: 'Seller' as const,
      title: 'I am a Seller',
      desc: 'Create orders, print labels, track batches and receive COD payouts.',
      image: illustrations.roleSeller,
      alt: 'Lahore boutique storefront illustration',
    },
    {
      role: 'Rider' as const,
      title: 'I am a Rider',
      desc: 'Deliver 5–10 order zone batches, earn daily and settle COD easily.',
      image: illustrations.roleRider,
      alt: 'Lahore motorbike courier rider illustration',
    },
  ];

  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 4 }}>
        <T size={22} bold>
          How will you use S2C?
        </T>
        <Sub size={14}>Choose your role to sign in or create an account.</Sub>
      </View>

      <View style={{ gap: 12 }}>
        {cards.map((item) => {
          const isSelected = selected === item.role;
          return (
            <Pressable
              key={item.role}
              accessibilityRole="radio"
              accessibilityLabel={item.title}
              accessibilityState={{ checked: isSelected }}
              onPress={() => select(item.role)}
              style={({ pressed }) => ({
                borderRadius: 16,
                backgroundColor: isSelected ? c.primaryTintBg : c.card,
                borderWidth: isSelected ? 2 : 1,
                borderColor: isSelected ? c.primary : c.border,
                padding: 14,
                gap: 12,
                opacity: pressed ? 0.88 : 1,
              })}
            >
              <View
                style={{
                  borderRadius: 14,
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: c.border,
                  backgroundColor: c.primaryTintBg,
                  height: 138,
                }}
              >
                <Image
                  source={item.image}
                  contentFit="contain"
                  accessibilityLabel={item.alt}
                  style={{ width: '100%', height: '100%' }}
                />
                {isSelected && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 10,
                      right: 10,
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      backgroundColor: c.primary,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <CheckCircle2 size={18} color={c.onPrimary} />
                  </View>
                )}
              </View>
              <View style={{ gap: 3 }}>
                <T size={16} semibold color={c.text}>
                  {item.title}
                </T>
                <Sub size={13}>{item.desc}</Sub>
              </View>
            </Pressable>
          );
        })}
      </View>

      <B
        title="Continue"
        disabled={!selected}
        icon={
          <ArrowRight
            size={18}
            color={selected ? c.onPrimary : c.primaryPressed}
          />
        }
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
