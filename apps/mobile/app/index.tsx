import {
  SellerDeliveryStyle,
  BookingStyle,
  Label,
  Surface,
  useInk,
  s,
} from '../src/design';
import {
  HomeBar,
  DeliveryHeader,
  HomeNav,
  destinations,
  riderDestinations,
  sellerColors,
  useSellerFonts,
  space,
  size,
} from '../src/sellerDesign';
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
  Notice,
} from '../src/ui';
import { Auth } from '../src/Auth';
import { Booking, BookingAction, DraftAction } from '../src/Booking';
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
const policies = {
  'Privacy policy': {
    icon: ShieldCheck,
    title: 'Your data and location',
    lines: [
      'Delivery addresses and contact details are used for fulfilment.',
      'Riders share location while available or delivering.',
      'Never submit real identity documents in demo mode.',
      'You can request deletion in Profile.',
    ],
    note: 'Retention and legal disclosures await approval.',
  },
  'Terms and conditions': {
    icon: FileText,
    title: 'Delivery responsibilities',
    lines: [
      'Sellers pay per delivery.',
      'Riders must verify pickup and handover, safeguard COD and stop safely before using the app.',
      'Loss or damage is reviewed case by case.',
    ],
    note: 'Commercial terms await approval.',
  },
};
function Screen() {
  const { width, fontScale } = useWindowDimensions();
  const stackedTitle = width / fontScale < 300;
  const ink = useInk();
  const policyColor = React.useContext(Theme).accent;
  const { page, data, f } = useApp();
  if (page === 'Terms and conditions' || page === 'Privacy policy') {
    const { icon: Icon, title, lines, note } = policies[page];
    if (data?.me.role !== 'Seller')
      return (
        <Panel>
          <Icon size={36} color={policyColor} />
          <H>{title}</H>
          <T>{lines.join(' ')}</T>
          <Sub>{note}</Sub>
        </Panel>
      );
    return (
      <Surface>
        <View style={stackedTitle ? s.stack : [s.row, { gap: space.md }]}>
          <View
            style={[
              s.target,
              {
                backgroundColor: ink.tint,
                borderRadius: size.radius,
                alignSelf: 'flex-start',
              },
            ]}
          >
            <Icon size={size.navIcon} color={ink.accent} />
          </View>
          <View style={!stackedTitle && s.grow}>
            <Label
              kind={stackedTitle ? 'body' : 'heading'}
              strong={stackedTitle}
            >
              {title}
            </Label>
          </View>
        </View>
        {lines.map((line) => (
          <Label key={line} tone="body">
            {line}
          </Label>
        ))}
        <View
          style={[s.divider, { borderColor: ink.line, paddingTop: space.lg }]}
        >
          <Label kind="caption" tone="muted">
            {note}
          </Label>
        </View>
      </Surface>
    );
  }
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
  const { page, data, id, history, step, error, message, offline } = useApp();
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
  const [loaded, fontError] = useSellerFonts();

  const palette = sellerColors(c === dark);
  const booking = seller && page === 'New Delivery';
  const sellerDetail = seller && page === 'Delivery';
  const sellerDeliveries = sellerDetail || (seller && page === 'Deliveries');
  const sellerTab = seller && (page === 'Payments' || page === 'Profile');
  const accountForm =
    seller && ['Edit profile', 'Saved pickups', 'Bank details'].includes(page);
  const helpPage =
    seller &&
    (page === 'Notifications' ||
      page === 'Support' ||
      page === 'Privacy policy' ||
      page === 'Terms and conditions');
  const shortTitle = helpPage && width / fontScale < 240;
  const pageTitle =
    shortTitle && page === 'Notifications'
      ? 'Inbox'
      : shortTitle && page === 'Terms and conditions'
        ? 'Terms'
        : page;
  const sellerSection =
    sellerDeliveries || sellerTab || accountForm || helpPage;
  const narrowForm =
    booking ||
    (accountForm && page === 'Bank details') ||
    (helpPage && page !== 'Support');
  const designed = home || booking || sellerSection;
  const canvas = designed ? palette.bg : welcome ? c.surface : c.bg;
  const unread = data?.notices.some((n) => !n.read);

  const scrollError = page === 'New Delivery' ? '' : error;
  useOperationalLocation(data);
  useNotificationNavigation(signed);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page, step, id, offer?.id, delivered]);
  useEffect(() => {
    if (scrollError) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [scrollError]);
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
  const tabs = seller ? destinations : riderDestinations;
  return (
    <Theme.Provider value={c}>
      <BookingStyle.Provider value={booking}>
        <SellerDeliveryStyle.Provider value={sellerSection}>
          <SafeAreaView style={{ flex: 1, backgroundColor: canvas }}>
            <StatusBar style={c === dark ? 'light' : 'dark'} />
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={{ flex: 1 }}
            >
              {(!network || offline) && (
                <View
                  style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}
                >
                  <Notice tone={!network ? 'error' : 'info'} compact>
                    {!network
                      ? 'Offline · Check your connection for updates.'
                      : 'Connection interrupted · Reconnecting for updates.'}
                  </Notice>
                </View>
              )}
              {booking ||
              sellerDetail ||
              sellerTab ||
              accountForm ||
              helpPage ? (
                <View
                  style={[
                    s.bar,
                    {
                      maxWidth:
                        !narrowForm && width / fontScale >= size.breakpoint
                          ? size.max
                          : size.formWidth,
                      paddingHorizontal: sellerTab
                        ? width >= size.breakpoint
                          ? space.xl
                          : space.lg
                        : space.sm,
                    },
                  ]}
                >
                  {!!history.length && (
                    <Pressable
                      accessibilityLabel="Back"
                      accessibilityRole="button"
                      onPress={back}
                      style={s.target}
                    >
                      <ArrowLeft size={size.navIcon} color={palette.navy} />
                    </Pressable>
                  )}
                  <View style={s.grow}>
                    <Label
                      heading
                      kind={
                        sellerTab
                          ? width / fontScale < 280
                            ? 'heading'
                            : 'title'
                          : width / fontScale < 320
                            ? 'body'
                            : 'heading'
                      }
                      strong={!sellerTab}
                    >
                      {sellerTab || accountForm || helpPage
                        ? pageTitle
                        : sellerDetail
                          ? 'Delivery'
                          : width / fontScale < 360
                            ? 'Booking'
                            : 'New delivery'}
                    </Label>
                  </View>
                  {booking && <DraftAction />}
                  {mock && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Demo tools · Simulated GPS, dispatch and payments"
                      accessibilityState={{ expanded: tools }}
                      style={[s.target, { marginEnd: size.target }]}
                      onPress={() => {
                        show(!tools);
                        scroll.current?.scrollTo({ y: 0, animated: false });
                      }}
                    >
                      <SlidersHorizontal
                        size={size.icon}
                        color={palette.muted}
                      />
                    </Pressable>
                  )}
                </View>
              ) : seller && page === 'Deliveries' ? (
                <DeliveryHeader />
              ) : home ? (
                <HomeBar
                  unread={!!unread}
                  tools={() => {
                    show(!tools);
                    scroll.current?.scrollTo({ y: 0, animated: false });
                  }}
                />
              ) : (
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
                    {welcome ? (
                      <Logo />
                    ) : (
                      <T size={history.length ? 22 : 29} bold heading>
                        {page === 'New Delivery' && width / fontScale < 360
                          ? 'Booking'
                          : page}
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
                </View>
              )}
              {data?.offer && page !== 'Home' && (
                <B
                  title="New delivery request · Review"
                  on={() => go('Home', true)}
                />
              )}
              <ScrollView
                ref={scroll}
                keyboardDismissMode={
                  Platform.OS === 'ios' ? 'interactive' : 'on-drag'
                }
                keyboardShouldPersistTaps="handled"
                style={{ flex: 1 }}
                contentContainerStyle={
                  designed
                    ? {
                        paddingHorizontal:
                          width >= size.breakpoint ? space.xl : space.lg,
                        paddingTop: space.sm,
                        paddingBottom: space.xl,
                        gap: space.lg,
                        width: '100%',
                        maxWidth:
                          narrowForm ||
                          (sellerSection && width / fontScale < size.breakpoint)
                            ? size.formWidth
                            : size.max,
                        alignSelf: 'center',
                      }
                    : {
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
                      }
                }
              >
                {tools && (
                  <Panel>
                    <Sub>
                      Demo mode · GPS, assignments and financial transactions
                      are simulated.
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
                {(error || message) && page !== 'New Delivery' ? (
                  <Notice tone={error ? 'error' : 'success'}>
                    {error || message}
                  </Notice>
                ) : null}
                {restoring || (designed && !loaded && !fontError) ? (
                  <Skeleton
                    label={
                      restoring ? 'Restoring your session…' : 'Loading screen…'
                    }
                  />
                ) : (
                  <Screen key={page} />
                )}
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
              {data && !offer && tabs.includes(page) && (
                <HomeNav
                  rider={!seller}
                  top={() =>
                    scroll.current?.scrollTo({ y: 0, animated: false })
                  }
                />
              )}
            </KeyboardAvoidingView>
          </SafeAreaView>
        </SellerDeliveryStyle.Provider>
      </BookingStyle.Provider>
    </Theme.Provider>
  );
}
