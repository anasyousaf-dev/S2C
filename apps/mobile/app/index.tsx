import {
  useOperationalLocation,
  useNotificationNavigation,
} from '../src/native';
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
  Pressable,
  Text,
  useWindowDimensions,
  useColorScheme,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import NetInfo from '@react-native-community/netinfo';
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  SlidersHorizontal,
  Plus,
  House,
  Package,
  Wallet,
  UserRound,
  PlusCircle,
  Banknote,
  Bell,
} from 'lucide-react-native';
import { light, dark } from '../src/theme';
import { scenarios } from '@s2c/shared';
import {
  useApp,
  api,
  mock,
  go,
  get,
  run,
  refresh,
  patch,
  reset,
  back,
  startBooking,
  token,
  field,
} from '../src/store';
import {
  T,
  Sub,
  H,
  Theme,
  B,
  Select,
  Panel,
  Badge,
  Logo,
  Input,
  Radio,
  Skeleton,
} from '../src/ui';
import { Auth } from '../src/Auth';
import { Booking, BookingAction } from '../src/Booking';
import {
  Home,
  OfferActions,
  RiderStep,
  Delivery,
  Deliveries,
  Finance,
  Confirm,
} from '../src/Operations';
import { Profile } from '../src/Profile';
export function ErrorBoundary({ retry }: { retry: () => void }) {
  return (
    <SafeAreaView>
      <H>Unable to show this screen</H>
      <B
        title="Start over"
        on={() => {
          reset();
          retry();
        }}
      />
    </SafeAreaView>
  );
}
function Screen() {
  const policyColor = React.useContext(Theme).accent;
  const { page, data, f } = useApp();
  if (page === 'Privacy policy')
    return (
      <Panel>
        <ShieldCheck size={36} color={policyColor} />
        <H>Your data and location</H>
        <T>
          Delivery addresses and contact details are used for fulfilment. Riders
          share location while available or delivering. Never submit real
          identity documents in demo mode. You can request deletion in Profile.
        </T>
        <Sub>Retention and legal disclosures await approval.</Sub>
      </Panel>
    );
  if (page === 'Terms and conditions')
    return (
      <Panel>
        <FileText size={36} color={policyColor} />
        <H>Delivery responsibilities</H>
        <T>
          Sellers pay per delivery. Riders must verify pickup and handover,
          safeguard COD and stop safely before using the app. Loss or damage is
          reviewed case by case.
        </T>
        <Sub>Commercial terms await approval.</Sub>
      </Panel>
    );
  if (mock && page === 'Gallery')
    return (
      <Panel>
        <H>Components</H>
        <Radio
          title="Service"
          value={f.sample || 'Instant'}
          options={['Instant', 'Same-day']}
          on={(v) => field('sample', v)}
        />
        <Skeleton />
        <Badge value="Delivered" />
        <Badge value="Failed delivery" />
        <Input
          label="Example"
          value={f.example || ''}
          on={(v) => field('example', v)}
        />
        <B title="Disabled" disabled on={() => {}} />
        <B busy title="Loading" on={() => {}} />
      </Panel>
    );
  if (!data) return <Auth />;
  switch (page) {
    case 'Home':
      return <Home />;
    case 'New Delivery':
      return <Booking />;
    case 'Delivery':
      return <Delivery />;
    case 'Deliveries':
      return <Deliveries />;
    case 'Earnings':
    case 'Cash':
    case 'Payments':
      return <Finance />;
    default:
      return <Profile />;
  }
}
export default function Root() {
  const { page, data, id, history, step, error, message, offline, busy } =
    useApp();
  const seller = data?.me.role === 'Seller',
    mode = data?.me.profile.Theme,
    system = useColorScheme(),
    c =
      mode === 'Dark' || (mode !== 'Light' && system === 'dark') ? dark : light;
  const [restoring, restore] = useState(!mock),
    [tools, show] = useState(false),
    [network, online] = useState(true);
  const { width, fontScale } = useWindowDimensions(),
    scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const signed = !!data;
  const welcome = page === 'Welcome',
    home = page === 'Home';
  const offer = home && data?.me.role === 'Rider' ? data.offer : undefined;
  const delivered =
    page === 'Delivery' &&
    data?.jobs.some((j) => j.id === id && j.status === 'Delivered');
  const canvas = welcome ? c.surface : c.bg;
  const unread = data?.notices.some((n) => !n.read);

  useOperationalLocation(data);
  useNotificationNavigation(signed);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page, step, error, offer?.id, delivered]);
  useEffect(() => {
    const sub =
      Platform.OS === 'android'
        ? BackHandler.addEventListener('hardwareBackPress', back)
        : undefined;
    const off = NetInfo.addEventListener((s) => {
      const connected =
        s.isConnected !== false && s.isInternetReachable !== false;
      online(connected);
      if (connected && get().offline && get().data && !get().busy)
        void refresh().catch(() => patch({ offline: true }));
    });
    if (!mock)
      void token()
        .then(async (t) => {
          if (t)
            await run(async () => {
              await refresh();
              go('Home', true);
            });
        })
        .catch(() => patch({ error: 'Sign in again to continue.' }))
        .finally(() => restore(false));
    return () => {
      sub?.remove();
      off();
    };
  }, []);
  useEffect(() => {
    if (!signed) return;
    const controller = new AbortController();
    let running = false;
    const sync = () => {
      if (get().busy || running || AppState.currentState === 'background')
        return;
      running = true;
      void refresh(controller.signal)
        .catch(() => {
          if (!controller.signal.aborted) patch({ offline: true });
        })
        .finally(() => {
          running = false;
        });
    };
    const interval = setInterval(sync, mock ? 1500 : 30000),
      off = api.subscribe(sync, (v) => patch({ offline: !v })),
      listener = AppState.addEventListener('change', (s) => {
        if (s === 'active') sync();
      });
    return () => {
      controller.abort();
      off();
      clearInterval(interval);
      listener.remove();
    };
  }, [signed]);
  const tabs = seller
    ? ['Home', 'Deliveries', 'New Delivery', 'Payments', 'Profile']
    : ['Home', 'Deliveries', 'Earnings', 'Cash', 'Profile'];
  const icons = seller
    ? [House, Package, PlusCircle, Wallet, UserRound]
    : [House, Package, Wallet, Banknote, UserRound];
  return (
    <Theme.Provider value={c}>
      <SafeAreaView style={{ flex: 1, backgroundColor: canvas }}>
        <StatusBar style={c === dark ? 'light' : 'dark'} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          {(!network || offline) && (
            <View
              accessibilityRole="alert"
              style={{
                paddingHorizontal: 16,
                paddingVertical: 8,
                backgroundColor: c.error + '14',
              }}
            >
              <T size={15} bold color={c.error}>
                Offline · Check your connection for updates.
              </T>
            </View>
          )}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              width: '100%',
              paddingTop: 8,
              paddingHorizontal: width < 360 ? 16 : 20,
              maxWidth: welcome
                ? width >= 820
                  ? 1160
                  : 580
                : home
                  ? 960
                  : 640,
              alignSelf: 'center',
            }}
          >
            {!home && !welcome && history.length > 0 && (
              <Pressable
                accessibilityLabel="Back"
                accessibilityRole="button"
                onPress={back}
                style={{
                  width: 48,
                  height: 48,
                  alignItems: 'center',
                  borderRadius: 24,
                  marginEnd: 8,
                  backgroundColor: c.surface,
                  justifyContent: 'center',
                }}
              >
                <ArrowLeft color={c.text} />
              </Pressable>
            )}
            <View style={{ flex: 1 }}>
              {home || welcome ? (
                <Logo />
              ) : (
                <T size={history.length ? 22 : 29} bold>
                  {page}
                </T>
              )}
            </View>
            {mock && (
              <Pressable
                onPress={() => {
                  show(!tools);
                  scroll.current?.scrollTo({ y: 0, animated: false });
                }}
                accessibilityRole="button"
                accessibilityLabel="Demo tools · Simulated GPS, dispatch and payments"
                accessibilityState={{ expanded: tools }}
                style={{ minHeight: 48, justifyContent: 'center' }}
              >
                <View
                  style={{
                    alignItems: 'center',
                    flexDirection: 'row',
                    gap: 7,
                    backgroundColor: c.secondary,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 20,
                  }}
                >
                  <SlidersHorizontal size={15} color={c.muted} />
                  <T size={13} bold color={c.muted}>
                    Demo
                  </T>
                </View>
              </Pressable>
            )}
            {home && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  unread ? 'Notifications, unread' : 'Notifications'
                }
                onPress={() => go('Notifications')}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: c.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bell size={23} color={c.text} />
                {unread && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 11,
                      right: 12,
                      backgroundColor: c.error,
                      width: 9,
                      height: 9,
                      borderRadius: 5,
                    }}
                  />
                )}
              </Pressable>
            )}
          </View>
          {data?.offer && page !== 'Home' && (
            <B
              title="New delivery request · Review"
              on={() => go('Home', true)}
            />
          )}
          <ScrollView
            ref={scroll}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: width < 360 ? 16 : 20,
              paddingTop: 12,
              gap: 16,
              width: '100%',
              maxWidth: welcome
                ? width >= 820
                  ? 1160
                  : 580
                : home
                  ? 960
                  : 640,
              flexGrow: 1,
              alignSelf: 'center',
            }}
          >
            {tools && (
              <Panel>
                <Sub>
                  Demo mode · GPS, assignments and financial transactions are
                  simulated.
                </Sub>
                <Select
                  label="Scenario"
                  values={scenarios}
                  value={data?.scenario || 'Choose'}
                  on={(value) =>
                    run(() => api.call('demo/scenario', { value }), value)
                  }
                />
                {data?.me.role === 'Rider' && (
                  <Select
                    label="Simulate verification"
                    values={[
                      'Incomplete',
                      'Under review',
                      'Approved',
                      'Rejected',
                      'Suspended',
                    ]}
                    value={data.me.status}
                    on={(value) =>
                      run(() => api.call('demo/scenario', { value }))
                    }
                  />
                )}
                <B title="Gallery" on={() => go('Gallery')} />
                <Confirm
                  title="Reset demo"
                  on={() =>
                    run(async () => {
                      await api.call('demo/reset', undefined);
                      reset();
                      show(false);
                    })
                  }
                />
              </Panel>
            )}
            {error || message ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={{
                  padding: 16,
                  borderRadius: 16,
                  backgroundColor: (error ? c.error : c.success) + '16',
                }}
              >
                <T bold color={error ? c.error : c.success}>
                  {error || message}
                </T>
              </View>
            ) : null}
            {restoring ? <Skeleton /> : <Screen key={page} />}
            {mock && signed && (
              <View style={{ alignItems: 'center' }}>
                <T size={12} color={c.muted}>
                  Demo · Simulated GPS, dispatch and payments
                </T>
              </View>
            )}
          </ScrollView>
          {page === 'New Delivery' && seller && <BookingAction />}
          {offer && <OfferActions key={offer.id} />}
          {page === 'Delivery' && data && <RiderStep />}
          {!offer && data && tabs.includes(page) && page !== 'New Delivery' && (
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: c.surface,
                borderTopWidth: 1,
                borderColor: c.border,
                paddingVertical: 8,
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                justifyContent: 'center',
              }}
            >
              {tabs.map((tab, i) => {
                const Icon = icons[i],
                  color = page === tab ? c.accent : c.muted;
                return (
                  <Pressable
                    key={tab}
                    accessibilityRole="tab"
                    accessibilityLabel={tab}
                    accessibilityState={{ selected: page === tab }}
                    disabled={busy}
                    onPress={() => {
                      if (page === tab) {
                        scroll.current?.scrollTo({ y: 0, animated: false });
                        return;
                      }
                      if (tab === 'New Delivery') startBooking();
                      else {
                        patch({ step: 0, f: {}, filter: 'All', query: '' });
                        go(tab, true);
                      }
                    }}
                    style={{
                      flex: 1,
                      minHeight: 52,
                      maxWidth: 184,
                      gap: 4,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {tab === 'New Delivery' ? (
                      <View
                        style={{
                          padding: 11,
                          borderRadius: 24,
                          backgroundColor: c.accent,
                        }}
                      >
                        <Plus size={26} color={c.onAccent} />
                      </View>
                    ) : (
                      <View
                        style={{
                          backgroundColor:
                            page === tab ? c.tint : 'transparent',
                          borderRadius: 20,
                          paddingVertical: 4,
                          overflow: 'hidden',
                          width: 52,
                          alignItems: 'center',
                        }}
                      >
                        <Icon
                          size={22}
                          strokeWidth={page === tab ? 2.5 : 1.8}
                          color={color}
                        />
                      </View>
                    )}
                    {tab !== 'New Delivery' &&
                      (width / fontScale >= 330 || page === tab) && (
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: page === tab ? '700' : '500',
                            textAlign: 'center',
                            color,
                          }}
                        >
                          {tab}
                        </Text>
                      )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Theme.Provider>
  );
}
