import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  useWindowDimensions,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
  Pressable,
  Text,
  AppState,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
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
} from 'lucide-react-native';
import {
  useOperationalLocation,
  useNotificationNavigation,
} from '../src/native';
import { light, dark } from '../src/theme';
import {
  useApp,
  go,
  get,
  refresh,
  patch,
  reset,
  back,
  startBooking,
  token,
  loadZones,
  subscribeLive,
} from '../src/store';
import { T, Sub, H, Theme, B, Panel, Logo, LoadingState } from '../src/ui';
import { Auth } from '../src/Auth';
import { Booking } from '../src/Booking';
import {
  Home,
  BatchOfferScreen,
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

function Screen() {
  const c = React.useContext(Theme);
  const { page, user } = useApp();

  if (page === 'Privacy policy') {
    return (
      <Panel variant="white">
        <ShieldCheck size={28} color={c.primaryPressed} />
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
        <FileText size={28} color={c.primaryPressed} />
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
  if (!user) return <Auth />;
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
    user,
    id,
    history,
    step,
    error,
    message,
    offline,
    busy,
    themeMode,
    notifications,
    riderCurrent,
  } = useApp();
  const seller = user?.role === 'SELLER';
  const rider = user?.role === 'RIDER';
  const isDark = themeMode === 'Dark';
  const c = isDark ? dark : light;
  const insets = useSafeAreaInsets();

  const [restoring, setRestoring] = useState(true);
  const [network, setNetwork] = useState(true);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const signed = !!user;
  const welcome = page === 'Welcome';
  const home = page === 'Home';
  const isCreate = page === 'New Delivery';
  const isWallet =
    page === 'Payments' || page === 'Earnings' || page === 'Cash';
  const unread = notifications.some((n) => !n.readAt);

  useOperationalLocation(user, Boolean(riderCurrent?.activeBatch));
  useNotificationNavigation(signed);

  // Inject web CSS so browser autofill matches warm input fill (no blue autofill background)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 's2c-web-autofill';
    if (!document.getElementById(styleId)) {
      const el = document.createElement('style');
      el.id = styleId;
      el.textContent = `
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus,
        textarea:-webkit-autofill {
          -webkit-text-fill-color: ${c.text} !important;
          caret-color: ${c.text} !important;
          transition: background-color 9999s ease-in-out 0s !important;
        }
      `;
      document.head.appendChild(el);
    }
  }, [c.text]);

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page, step, error, id]);

  useEffect(() => {
    void loadZones();
    const sub =
      Platform.OS === 'android'
        ? BackHandler.addEventListener('hardwareBackPress', back)
        : undefined;
    const off = NetInfo.addEventListener((s) => {
      const connected =
        s.isConnected !== false && s.isInternetReachable !== false;
      setNetwork(connected);
      if (connected && get().offline && get().user && !get().busy) {
        void refresh().catch(() => patch({ offline: true }));
      }
    });

    void token()
      .then(async (t) => {
        if (t) {
          await refresh();
          if (get().user) {
            go('Home', true);
          }
        }
      })
      .catch(() => {
        patch({ error: '' });
      })
      .finally(() => setRestoring(false));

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

    // 5-second polling fallback ONLY when Socket.IO is disconnected
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;
    const startFallback = () => {
      if (!fallbackTimer) {
        fallbackTimer = setInterval(sync, 5000);
      }
    };
    const stopFallback = () => {
      if (fallbackTimer) {
        clearInterval(fallbackTimer);
        fallbackTimer = null;
      }
    };

    startFallback();
    const disconnectSocket = subscribeLive(
      () => sync(),
      (connected) => {
        if (connected) {
          stopFallback();
          patch({ offline: false });
          sync();
        } else {
          startFallback();
        }
      },
    );
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync();
    });
    return () => {
      controller.abort();
      disconnectSocket();
      stopFallback();
      listener.remove();
    };
  }, [signed]);

  // Refetch live state when returning to key operational tabs
  useEffect(() => {
    if (!signed) return;
    if (
      [
        'Home',
        'Batch route',
        'Deliveries',
        'Payments',
        'Earnings',
        'Profile',
      ].includes(page)
    ) {
      void refresh().catch(() => undefined);
    }
  }, [page, signed]);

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
  const { width, fontScale } = useWindowDimensions();
  const stackedTabs = Math.min(width, 640) / fontScale < (seller ? 300 : 245);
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
            maxWidth: 640,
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
                {!network
                  ? 'Offline · Check your connection for updates.'
                  : 'Connection interrupted · Reconnecting for updates.'}
              </T>
            </View>
          )}

          {/* Clean Production Header */}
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
                  width: 48,
                  height: 48,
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
                <T size={22} bold heading color={c.text}>
                  {isCreate && width / fontScale < 360
                    ? 'Booking'
                    : headerTitle}
                </T>
              )}
            </View>

            {isCreate ? (
              <T size={18} bold color={c.primaryPressed}>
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
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: c.primaryTintBg,
                  borderWidth: 1,
                  borderColor: c.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bell size={20} color={c.text} />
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

          {/* Main scrollable content */}
          <ScrollView
            ref={scroll}
            keyboardDismissMode={
              Platform.OS === 'ios' ? 'interactive' : 'on-drag'
            }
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
                accessibilityRole={error ? 'alert' : undefined}
                aria-live="polite"
                accessibilityLiveRegion="polite"
                style={{
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: error ? c.dangerSoft : c.successSoft,
                  borderWidth: 1,
                  borderColor: error ? c.danger : c.success,
                }}
              >
                <T size={13} semibold color={error ? c.danger : c.success}>
                  {error || message}
                </T>
              </View>
            ) : null}

            {restoring ? <LoadingState rows={4} /> : <Screen key={page} />}
          </ScrollView>

          {/* Fixed Bottom Tab Bar with safe-area padding */}
          {showBottomTabs && (
            <View
              accessibilityRole="tablist"
              accessibilityLabel={
                seller ? 'Seller navigation' : 'Rider navigation'
              }
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: stackedTabs ? 'wrap' : 'nowrap',
                rowGap: 4,
                backgroundColor: c.card,
                borderTopWidth: 1,
                borderColor: c.border,
                paddingHorizontal: 8,
                paddingTop: 8,
                paddingBottom: Math.max(8, insets.bottom),
                shadowColor: c.blackCard,
                shadowOpacity: 0.06,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: -2 },
                elevation: 4,
              }}
            >
              {activeTabs.map((tab) => {
                const Icon = tab.Icon;
                const isSelected =
                  page === tab.key ||
                  (rider && tab.key === 'Batch route' && page === 'Deliveries');
                const tintColor = isSelected ? c.primary : c.textSecondary;

                if ('isCenter' in tab && tab.isCenter) {
                  const sellerBlocked =
                    seller && !user?.sellerProfile?.approved;
                  return (
                    <Pressable
                      key={tab.key}
                      accessibilityRole="tab"
                      accessibilityLabel="Create order"
                      accessibilityState={{ disabled: busy || sellerBlocked }}
                      disabled={busy}
                      onPress={() => {
                        if (sellerBlocked) {
                          patch({
                            error:
                              'Your company is waiting for approval. You can create orders after admin approval.',
                          });
                          return;
                        }
                        startBooking();
                      }}
                      style={({ pressed }) => ({
                        flex: stackedTabs ? 0 : 1,
                        flexBasis: stackedTabs ? '33.33%' : undefined,
                        minWidth: 56,
                        minHeight: 48,
                        padding: 4,
                        gap: 3,
                        borderRadius: 14,
                        backgroundColor: sellerBlocked
                          ? c.border
                          : pressed
                            ? c.primaryPressed
                            : c.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                      })}
                    >
                      <Plus
                        size={21}
                        color={sellerBlocked ? c.textSecondary : c.onPrimary}
                        strokeWidth={2.5}
                        aria-hidden
                      />
                      <T
                        size={12}
                        semibold
                        align="center"
                        color={sellerBlocked ? c.textSecondary : c.onPrimary}
                      >
                        Create
                      </T>
                    </Pressable>
                  );
                }

                return (
                  <Pressable
                    key={tab.key}
                    accessibilityRole="tab"
                    accessibilityLabel={tab.label}
                    aria-selected={isSelected}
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
                      flex: stackedTabs ? 0 : 1,
                      flexBasis: stackedTabs
                        ? seller
                          ? '33.33%'
                          : '50%'
                        : undefined,
                      minWidth: 48,
                      minHeight: 48,
                      borderRadius: 14,
                      padding: 4,
                      backgroundColor: isSelected
                        ? c.primarySoft
                        : 'transparent',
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
                        textAlign: 'center',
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
      </SafeAreaView>
    </Theme.Provider>
  );
}
