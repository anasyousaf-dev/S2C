import { Image } from 'expo-image';
import { View, Pressable, useWindowDimensions } from 'react-native';
import {
  ArrowRight,
  MapPin,
  Bike,
  Store,
  ChevronRight,
} from 'lucide-react-native';
import artwork from '../assets/illustrations/handoff.jpg';
import { useTheme, T, Sub, styles, B } from './ui';
import { go, patch } from './store';

export function Welcome() {
  const c = useTheme(),
    { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 820 && width / fontScale >= 760;
  const gap = width < 360 ? 16 : 20;
  return (
    <View
      style={{
        flexGrow: 1,
        justifyContent: 'center',
        flexDirection: wide ? 'row-reverse' : 'column',
        alignItems: wide ? 'center' : 'stretch',
        marginHorizontal: wide ? 0 : -gap,
        marginBottom: wide ? 0 : -gap,
        gap: wide ? 40 : 0,
      }}
    >
      <Image
        source={artwork}
        contentFit="cover"
        accessibilityLabel="A Lahore seller hands a parcel to a rider"
        style={
          wide
            ? { flex: 1.1, aspectRatio: 1.32, borderRadius: 32 }
            : {
                width: '100%',
                height: Math.min(
                  width * 0.71,
                  Math.max(204, height * 0.365),
                  404,
                ),
                backgroundColor: c.tint,
              }
        }
      />
      <View
        style={{
          flexGrow: 1,
          ...(wide
            ? { flexBasis: 0, flexShrink: 1 }
            : {
                marginTop: -26,
                borderTopLeftRadius: 30,
                borderTopRightRadius: 30,
                padding: 24,
                backgroundColor: c.surface,
              }),
          gap: 16,
          justifyContent: 'center',
        }}
      >
        <View style={[styles.row, { gap: 6 }]}>
          <MapPin size={18} color={c.accent} />
          <T size={15} bold color={c.accent}>
            Lahore, Pakistan
          </T>
        </View>
        <View accessibilityRole="header" style={{ gap: 0 }}>
          <T size={wide ? 48 : width < 360 ? 30 : 37} bold>
            Send a parcel.
          </T>
          <T size={wide ? 48 : width < 360 ? 30 : 37} bold color={c.accent}>
            Or deliver one.
          </T>
        </View>
        <T color={c.muted} size={17}>
          Book instant or same-day delivery, or join S2C as a rider.
        </T>
        <View style={{ gap: 4 }}>
          <B
            title="Get started"
            icon={<ArrowRight size={22} color={c.onAccent} />}
            on={() => go('Choose your role')}
          />
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Sub>Already registered?</Sub>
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
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            flexWrap: 'wrap',
            borderTopWidth: 1,
            borderColor: c.border,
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
    </View>
  );
}
export function Roles() {
  const c = useTheme();
  return (
    <>
      <View style={{ gap: 8, paddingVertical: 12 }}>
        <T size={30} bold>
          How will you use S2C?
        </T>
        <Sub>Choose a role to sign in or create an account.</Sub>
      </View>
      {(['Seller', 'Rider'] as const).map((role) => {
        const seller = role === 'Seller',
          Icon = seller ? Store : Bike;
        return (
          <Pressable
            key={role}
            accessibilityRole="button"
            accessibilityLabel={'I am a ' + role}
            onPress={() => {
              patch({ f: { Role: role }, step: 0 });
              go('Sign in');
            }}
            style={({ pressed }) => ({
              borderRadius: 26,
              backgroundColor: seller ? c.navy : c.surface,
              padding: 20,
              gap: 12,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <View
                style={{
                  backgroundColor: seller ? c.mint : c.tint,
                  borderRadius: 20,
                  padding: 14,
                }}
              >
                <Icon color={seller ? c.navy : c.accent} size={28} />
              </View>
              <ChevronRight color={seller ? c.white : c.text} size={24} />
            </View>
            <View style={{ gap: 4 }}>
              <T size={23} bold color={seller ? c.white : c.text}>
                I am a {role}
              </T>
              <T size={16} color={seller ? c.white : c.muted}>
                {seller
                  ? 'Send parcels, track deliveries and manage COD.'
                  : 'Take requests, deliver parcels and track pay.'}
              </T>
            </View>
          </Pressable>
        );
      })}
    </>
  );
}
