import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
  Pressable,
  Text,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import NetInfo from '@react-native-community/netinfo';
import {
  ChevronLeft,
  ShieldCheck,
  FileText,
  Plus,
  House,
  List,
  Wallet,
  UserCircle2,
  Bell,
  Sun,
  Moon,
  LayoutGrid,
} from 'lucide-react-native';
import {
  useOperationalLocation,
  useNotificationNavigation,
} from '../src/native';
import { light, dark } from '../src/theme';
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
  toggleTheme,
  openPreviewScreen,
} from '../src/store';
import {
  T,
  Sub,
  H,
  Theme,
  B,
  Panel,
  Logo,
  LoadingState,
  Sheet,
} from '../src/ui';
import { Auth } from '../src/Auth';
import { Booking } from '../src/Booking';
import {
  Home,
  BatchOfferScreen,
  RiderStep,
  Delivery,
  Deliveries,
  Finance,
} from '../src/Operations';
import { RiderBatchRoute } from '../src/RiderBatchRoute';
import { RiderStopDetail } from '../src/RiderStopDetail';
import { RiderFailedAttempt } from '../src/RiderFailedAttempt';
import { Profile } from '../src/Profile';

export function ErrorBoundary({ retry }: { retry: () => void }) {
  return (
    <SafeAreaView style={{ flex: 1, padding: 20, justifyContent: 'center' }}>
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

const SCREEN_GROUPS: {
  title: string;
  items: {
    label: string;
    role: 'Auth' | 'Seller' | 'Rider';
    page: string;
  }[];
}[] = [
  {
    title: 'Seller Screens',
    items: [
      { label: 'Seller Home (Ref 1)', role: 'Seller', page: 'Home' },
      { label: 'Create Order (Ref 3)', role: 'Seller', page: 'New Delivery' },
      { label: 'Orders List', role: 'Seller', page: 'Deliveries' },
      { label: 'Order Detail', role: 'Seller', page: 'Delivery' },
      { label: 'Seller Wallet & Invoice', role: 'Seller', page: 'Payments' },
      { label: 'Seller Profile', role: 'Seller', page: 'Profile' },
    ],
  },
  {
    title: 'Rider Screens',
    items: [
      { label: 'Rider Batch Route (Ref 2)', role: 'Rider', page: 'Batch route' },
      { label: 'Rider Wallet (Ref 4)', role: 'Rider', page: 'Earnings' },
      { label: 'Rider Home / Availability', role: 'Rider', page: 'Home' },
      { label: 'Rider Batch Offer', role: 'Rider', page: 'Batch offer' },
      { label: 'Rider Stop Detail', role: 'Rider', page: 'Stop detail' },
      { label: 'Rider Failed Attempt', role: 'Rider', page: 'Failed attempt' },
      { label: 'Rider Profile & Docs', role: 'Rider', page: 'Profile' },
    ],
  },
  {
    title: 'Auth & Shared',
    items: [
      { label: 'Welcome', role: 'Auth', page: 'Welcome' },
      { label: 'Choose Role', role: 'Auth', page: 'Choose your role' },
      { label: 'Sign In', role: 'Auth', page: 'Sign in' },
      { label: 'Register', role: 'Auth', page: 'Register' },
      { label: 'OTP Verify', role: 'Auth', page: 'Verify phone' },
      { label: 'Notifications', role: 'Seller', page: 'Notifications' },
    ],
  },
];

function Screen() {
  const c = React.useContext(Theme);
  const { page, data } = useApp();

  if (page === 'Privacy policy') {
    return (
      <Panel variant="white">
        <ShieldCheck size={28} color={c.primary} />
        <H>Your data and location</H>
        <T>
          Delivery addresses and contact details are used strictly for parcel
          fulfilment in Lahore. Riders share live location only while online or
          completing an active batch.
        </T>
        <Sub>Retention and legal disclosures are governed by S2C policy.</Sub>
      </Panel>
    );
  }
  if (page === 'Terms and conditions') {
    return (
      <Panel variant="white">
        <FileText size={28} color={c.primary} />
        <H>Delivery responsibilities</H>
        <T>
          Companies pay a combined weekly invoice for delivery and system fees.
          Riders verify pickups and handovers with proof and transfer full COD
          collections to S2C via JazzCash.
        </T>
        <Sub>Commercial terms apply across all Lahore zones.</Sub>
      </Panel>
    );
  }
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
    case 'Batch route':
      return <RiderBatchRoute />;
    case 'Batch offer':
      return <BatchOfferScreen />;
    case 'Stop detail':
      return <RiderStopDetail />;
    case 'Failed attempt':
      return <RiderFailedAttempt />;
    case 'Earnings':
    case 'Cash':
    case 'Payments':
      return <Finance />;
    default:
      return <Profile />;
  }
}

export default function Root() {
  const {
    page,
    data,
    id,
    history,
    step,
    error,
    message,
    offline,
    busy,
    themeMode,
  } = useApp();
  const seller = data?.me.role === 'Seller';
  const rider = data?.me.role === 'Rider';
  const isDark = themeMode === 'Dark';
  const c = isDark ? dark : light;

  const [restoring, restore] = useState(!mock);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [network, online] = useState(true);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const signed = !!data;
  const isPreview = !!data?.me.id.startsWith('preview-');
  const welcome = page === 'Welcome';
  const home = page === 'Home';
  const isCreate = page === 'New Delivery';
  const isWallet = page === 'Payments' || page === 'Earnings' || page === 'Cash';
  const unread = data?.notices.some((n) => !n.read);

  useOperationalLocation(isPreview ? undefined : data);
  useNotificationNavigation(signed && !isPreview);

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page, step, error, id]);

  useEffect(() => {
    const sub =
      Platform.OS === 'android'
        ? BackHandler.addEventListener('hardwareBackPress', back)
        : undefined;
    const off = NetInfo.addEventListener((s) => {
      const connected =
        s.isConnected !== false && s.isInternetReachable !== false;
      online(connected);
      if (
        connected &&
        get().offline &&
        get().data &&
        !get().data?.me.id.startsWith('preview-') &&
        !get().busy
      ) {
        void refresh().catch(() => patch({ offline: true }));
      }
    });
    if (!mock) {
      void token()
        .then(async (t) => {
          if (t) {
            await run(async () => {
              await refresh();
              go('Home', true);
            });
          }
        })
        .catch(() => patch({ error: 'Sign in again to continue.' }))
        .finally(() => restore(false));
    }
    return () => {
      sub?.remove();
      off();
    };
  }, []);

  useEffect(() => {
    if (!signed || isPreview) return;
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
    const interval = setInterval(sync, mock ? 3000 : 30000);
    const off = api.subscribe(sync, (v) => patch({ offline: !v }));
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync();
    });
    return () => {
      controller.abort();
      off();
      clearInterval(interval);
      listener.remove();
    };
  }, [signed, isPreview]);

  const sellerTabs = [
    { key: 'Home', label: 'Home', Icon: House },
    { key: 'Deliveries', label: 'Orders', Icon: List },
    { key: 'New Delivery', label: 'Create', Icon: Plus, isCenter: true },
    { key: 'Payments', label: 'Wallet', Icon: Wallet },
    { key: 'Profile', label: 'Profile', Icon: UserCircle2 },
  ];

  const riderTabs = [
    { key: 'Home', label: 'Home', Icon: House },
    { key: 'Batch route', label: 'Orders', Icon: List },
    { key: 'Earnings', label: 'Wallet', Icon: Wallet },
    { key: 'Profile', label: 'Profile', Icon: UserCircle2 },
  ];

  const activeTabs = seller ? sellerTabs : riderTabs;
  const showBottomTabs =
    signed &&
    !isCreate &&
    (activeTabs.some((t) => t.key === page) ||
      (rider && page === 'Deliveries'));

  const pageTitleMap: Record<string, string> = {
    'New Delivery': 'New order',
    Deliveries: 'Orders',
    Payments: 'Wallet',
    Earnings: 'Wallet',
    Cash: 'Wallet',
    Delivery: 'Order detail',
  };
  const headerTitle = pageTitleMap[page] || page;

  return (
    <Theme.Provider value={c}>
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: c.bg,
          alignItems: 'center',
        }}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{
            flex: 1,
            width: '100%',
            maxWidth: 480,
            backgroundColor: c.bg,
          }}
        >
          {(!network || offline) && (
            <View
              accessibilityRole="alert"
              style={{
                paddingHorizontal: 20,
                paddingVertical: 8,
                backgroundColor: c.dangerSoft,
              }}
            >
              <T size={13} semibold color={c.danger}>
                Offline • Check your connection for updates.
              </T>
            </View>
          )}

          {/* Top App Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 20,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderColor: c.border,
              backgroundColor: c.bg,
            }}
          >
            {!home && !welcome && history.length > 0 && (
              <Pressable
                accessibilityLabel="Back"
                accessibilityRole="button"
                onPress={back}
                style={{
                  width: 36,
                  height: 36,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 10,
                }}
              >
                <ChevronLeft size={22} color={c.text} />
              </Pressable>
            )}

            <View style={{ flex: 1 }}>
              {home || welcome ? (
                <Logo />
              ) : (
                <T size={22} bold color={c.text}>
                  {headerTitle}
                </T>
              )}
            </View>

            {/* Quick Screen Switcher button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch screen"
              onPress={() => setSwitcherOpen(true)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                height: 34,
                borderRadius: 999,
                backgroundColor: pressed ? c.primary : c.primarySoft,
              })}
            >
              <LayoutGrid size={14} color={c.primary} />
              <T size={12} semibold color={c.primary}>
                Screens
              </T>
            </Pressable>

            {/* Theme toggle button */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isDark ? 'Switch to light theme' : 'Switch to dark theme'
              }
              onPress={toggleTheme}
              style={({ pressed }) => ({
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: pressed ? c.primarySoft : c.inputFill,
                alignItems: 'center',
                justifyContent: 'center',
              })}
            >
              {isDark ? (
                <Sun size={18} color={c.text} />
              ) : (
                <Moon size={18} color={c.text} />
              )}
            </Pressable>

            {/* Right contextual icon (S2C text on Create Order, Bell on Home/Wallet) */}
            {isCreate ? (
              <T size={18} bold color={c.primary}>
                S2C
              </T>
            ) : (home || isWallet) && signed ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  unread ? 'Notifications, unread' : 'Notifications'
                }
                onPress={() => go('Notifications')}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bell size={21} color={c.text} />
                {unread && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 7,
                      right: 7,
                      backgroundColor: c.primary,
                      width: 8,
                      height: 8,
                      borderRadius: 999,
                    }}
                  />
                )}
              </Pressable>
            ) : null}
          </View>

          {/* Main scrollable body */}
          <ScrollView
            ref={scroll}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 16,
              paddingBottom: 28,
              gap: 16,
              flexGrow: 1,
            }}
          >
            {error || message ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={{
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: error ? c.dangerSoft : c.successSoft,
                  borderWidth: 1,
                  borderColor: error ? c.danger : c.success,
                }}
              >
                <T
                  size={13}
                  semibold
                  color={error ? c.danger : c.success}
                >
                  {error || message}
                </T>
              </View>
            ) : null}

            {restoring ? <LoadingState rows={4} /> : <Screen key={page} />}
          </ScrollView>

          {page === 'Delivery' && data && <RiderStep />}

          {/* Fixed Bottom Tab Bar */}
          {showBottomTabs && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-around',
                backgroundColor: c.card,
                borderTopWidth: 1,
                borderColor: c.border,
                paddingHorizontal: 8,
                paddingVertical: 8,
              }}
            >
              {activeTabs.map((tab) => {
                const Icon = tab.Icon;
                const isSelected =
                  page === tab.key ||
                  (rider && tab.key === 'Batch route' && page === 'Deliveries');
                const tintColor = isSelected ? c.primary : c.textSecondary;

                if ('isCenter' in tab && tab.isCenter) {
                  return (
                    <Pressable
                      key={tab.key}
                      accessibilityRole="tab"
                      accessibilityLabel="Create order"
                      disabled={busy}
                      onPress={() => startBooking()}
                      style={({ pressed }) => ({
                        width: 52,
                        height: 52,
                        borderRadius: 999,
                        backgroundColor: pressed
                          ? c.primaryPressed
                          : c.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginTop: -16,
                      })}
                    >
                      <Plus size={26} color={c.onPrimary} strokeWidth={2.5} />
                    </Pressable>
                  );
                }

                return (
                  <Pressable
                    key={tab.key}
                    accessibilityRole="tab"
                    accessibilityLabel={tab.label}
                    accessibilityState={{ selected: isSelected }}
                    disabled={busy}
                    onPress={() => {
                      if (page === tab.key) {
                        scroll.current?.scrollTo({ y: 0, animated: false });
                        return;
                      }
                      patch({ step: 0, f: {}, filter: 'All', query: '' });
                      go(tab.key, true);
                    }}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                  >
                    <Icon
                      size={21}
                      strokeWidth={isSelected ? 2.2 : 1.75}
                      color={tintColor}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: isSelected ? '600' : '400',
                        color: tintColor,
                      }}
                    >
                      {tab.label}
                    </Text>
                    {rider && isSelected && (
                      <View
                        style={{
                          width: 28,
                          height: 2.5,
                          borderRadius: 999,
                          backgroundColor: c.primary,
                          marginTop: 1,
                        }}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </KeyboardAvoidingView>

        {/* Screen Switcher Sheet */}
        <Sheet open={switcherOpen} close={() => setSwitcherOpen(false)}>
          <H>Switch screen</H>
          <Sub size={13}>
            Jump directly to any Seller, Rider, or Auth screen for review.
          </Sub>
          {SCREEN_GROUPS.map((group) => (
            <View key={group.title} style={{ gap: 8, marginTop: 4 }}>
              <T size={13} semibold color={c.textSecondary}>
                {group.title}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {group.items.map((item) => (
                  <Pressable
                    key={item.role + '-' + item.page}
                    accessibilityRole="button"
                    onPress={() => {
                      openPreviewScreen(item.role, item.page);
                      setSwitcherOpen(false);
                    }}
                    style={({ pressed }) => ({
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: pressed ? c.primary : c.border,
                      backgroundColor: pressed ? c.primarySoft : c.surface,
                    })}
                  >
                    <T size={13} semibold color={c.text}>
                      {item.label}
                    </T>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </Sheet>
      </SafeAreaView>
    </Theme.Provider>
  );
}
