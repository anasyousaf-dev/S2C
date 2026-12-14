import React from 'react';
import { Pressable, View } from 'react-native';
import {
  MapPin,
  UserRoundPen,
  Landmark,
  Bell,
  FileText,
  ShieldCheck,
  LogOut,
  IdCard,
  Bike,
  CreditCard,
} from 'lucide-react-native';
import { ActionLine } from './TripTools';
import { illustrations } from './illustrations';
import { apiFetch, getStoredToken } from './apiClient';
import {
  B,
  H,
  T,
  Sub,
  Panel,
  Form,
  Select,
  StatusPill,
  Row,
  EmptyState,
  useTheme,
} from './ui';
import {
  go,
  field,
  useApp,
  run,
  reset,
  patch,
  saveToken,
  setThemeMode,
} from './store';

const actions = {
  'Edit profile': UserRoundPen,
  'Bank details': Landmark,
  Notifications: Bell,
  'Terms and conditions': FileText,
  'Privacy policy': ShieldCheck,
};

function Setting({
  title,
  on,
}: {
  title: keyof typeof actions;
  on?: () => void;
}) {
  return (
    <ActionLine
      icon={actions[title]}
      title={title}
      on={
        on ||
        (() => {
          patch({ f: {}, id: '' });
          go(title);
        })
      }
    />
  );
}

export function Profile() {
  const c = useTheme();
  const { user, notifications, page, f, themeMode, busy } = useApp();
  if (!user) return null;
  const rider = user.role === 'RIDER';

  if (page === 'Notifications') {
    const unreadCount = notifications.filter((n) => !n.readAt).length;

    return (
      <View style={{ gap: 16 }}>
        <Row nowrap>
          <H>{unreadCount} unread</H>
          <B
            kind="link"
            disabled={!unreadCount || busy}
            title="Mark all read"
            on={() =>
              void run(async () => {
                await apiFetch('/notifications/read', {
                  method: 'POST',
                  body: {},
                });
              })
            }
          />
        </Row>
        {!notifications.length ? (
          <EmptyState
            illustration={illustrations.emptyNotifications}
            icon={Bell}
            title="You’re all caught up"
            description="Order status, batch assignments and COD payout alerts appear here."
          />
        ) : (
          <Panel variant="white" padding={0}>
            {notifications.map((n, idx) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                onPress={() => {
                  if (!n.readAt) {
                    void run(async () => {
                      await apiFetch('/notifications/read', {
                        method: 'POST',
                        body: { id: n.id },
                      });
                    });
                  }
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 16,
                  backgroundColor: pressed ? c.primaryTintBg : c.card,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderColor: c.border,
                })}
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
                  <Bell size={18} color={c.primaryPressed} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={14} semibold={!n.readAt}>
                    {n.title}
                  </T>
                  <Sub size={12}>
                    {n.body} •{' '}
                    {new Date(n.createdAt).toLocaleTimeString('en-PK', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </Sub>
                </View>
                {!n.readAt && (
                  <View
                    accessibilityLabel="Unread"
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 999,
                      backgroundColor: c.primary,
                    }}
                  />
                )}
              </Pressable>
            ))}
          </Panel>
        )}
      </View>
    );
  }

  if (page === 'Edit profile') {
    return (
      <Panel variant="white">
        <Form
          f={f}
          set={field}
          labels={[
            'Name',
            ...(rider
              ? ['Motorcycle', 'Vehicle registration', 'CNIC', 'Licence']
              : ['Business', 'Pickup address']),
          ]}
        />
        <B
          busy={busy}
          title="Save changes"
          on={() =>
            void run(async () => {
              await apiFetch('/auth/profile', {
                method: 'PATCH',
                body: {
                  name: f.Name || undefined,
                  ...(rider
                    ? {
                        vehicleType: f.Motorcycle || undefined,
                        vehicleNumber: f['Vehicle registration'] || undefined,
                        cnic: f.CNIC || undefined,
                        licenceInfo: f.Licence || undefined,
                      }
                    : {
                        businessName: f.Business || undefined,
                        pickupAddress: f['Pickup address'] || undefined,
                      }),
                },
              });
            }, 'Changes saved.')
          }
        />
      </Panel>
    );
  }

  if (page === 'Bank details') {
    const savedAcct = user.sellerProfile?.payoutAccountNumber || '';
    return (
      <View style={{ gap: 16 }}>
        <Panel variant="primary" pattern padding={20}>
          <Landmark color={c.onPrimary} size={26} />
          <T color={c.onPrimary} semibold size={16}>
            Payout account (JazzCash / Bank)
          </T>
          <T color={c.primarySoft} size={15}>
            {savedAcct
              ? '•••• ' + savedAcct.slice(-4)
              : 'No payout account saved yet'}
          </T>
        </Panel>
        <Panel variant="white">
          <Form f={f} set={field} labels={['Bank']} />
          <B
            busy={busy}
            title="Save account"
            on={() =>
              void run(async () => {
                if (!f.Bank || f.Bank.length < 4)
                  throw Error('Enter an account number.');
                await apiFetch('/auth/profile', {
                  method: 'PATCH',
                  body: {
                    payoutMethod: 'JazzCash / Bank',
                    payoutAccountTitle: user.name,
                    payoutAccountNumber: f.Bank.trim(),
                  },
                });
                patch({ f: {} });
              }, 'Payout account saved.')
            }
          />
        </Panel>
      </View>
    );
  }

  const leave = () =>
    void run(async () => {
      const refreshToken = await getStoredToken('refresh');
      await apiFetch('/auth/logout', {
        method: 'POST',
        skipAuth: true,
        body: { refreshToken },
      }).catch(() => undefined);
      await saveToken();
      reset();
    });

  const displayName = user.sellerProfile?.businessName || user.name;
  const approved = rider
    ? Boolean(user.riderProfile?.approved)
    : Boolean(user.sellerProfile?.approved);
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  const docs = [
    {
      id: 'cnic',
      label: 'CNIC',
      detail: user.riderProfile?.cnic || 'Submit CNIC in Edit profile',
      status: user.riderProfile?.cnicStatus || 'PENDING',
      Icon: IdCard,
    },
    {
      id: 'licence',
      label: 'Driving licence',
      detail:
        user.riderProfile?.licenceInfo || 'Submit licence in Edit profile',
      status: user.riderProfile?.licenceStatus || 'PENDING',
      Icon: CreditCard,
    },
    {
      id: 'vehicle',
      label: 'Vehicle registration',
      detail: [
        user.riderProfile?.vehicleType,
        user.riderProfile?.vehicleNumber,
      ]
        .filter(Boolean)
        .join(' • '),
      status: user.riderProfile?.vehicleStatus || 'PENDING',
      Icon: Bike,
    },
  ];

  return (
    <View style={{ gap: 20 }}>
      {/* Store / Rider header card */}
      <Panel variant="tint">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 999,
              backgroundColor: c.primarySoft,
              borderWidth: 1.5,
              borderColor: c.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <T bold color={c.primaryPressed} size={20}>
              {initials}
            </T>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <T size={18} bold color={c.text}>
              {displayName}
            </T>
            <Sub size={13}>
              {rider ? 'Rider' : 'Seller'} • {user.phone}
            </Sub>
            <View style={{ marginTop: 2 }}>
              <StatusPill value={approved ? 'Approved' : 'Pending approval'} />
            </View>
          </View>
        </View>
      </Panel>

      {/* Seller Pickup Address OR Rider Verification Documents */}
      {!rider ? (
        <Panel variant="white">
          <Row nowrap>
            <T size={15} semibold>
              Pickup address
            </T>
            <StatusPill
              value={user.sellerProfile?.zone?.name || 'Lahore'}
            />
          </Row>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <MapPin size={16} color={c.primaryPressed} />
            <Sub size={14}>
              {user.sellerProfile?.pickupAddress || 'Add pickup address'}
            </Sub>
          </View>
        </Panel>
      ) : (
        <View style={{ gap: 10 }}>
          <H>Verification documents</H>
          <Panel variant="white" padding={0}>
            {docs.map(({ id, label, detail, status, Icon }, idx) => (
              <View
                key={id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderColor: c.border,
                }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    backgroundColor: c.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={18} color={c.primaryPressed} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={15} semibold>
                    {label}
                  </T>
                  <Sub size={12}>{detail}</Sub>
                </View>
                <StatusPill value={status} />
              </View>
            ))}
          </Panel>
        </View>
      )}

      {/* Account section */}
      <View style={{ gap: 10 }}>
        <H>Account</H>
        <Panel variant="white" padding={12}>
          <Setting
            title="Edit profile"
            on={() => {
              patch({
                f: {
                  Name: user.name,
                  Business: user.sellerProfile?.businessName || '',
                  'Pickup address': user.sellerProfile?.pickupAddress || '',
                  Motorcycle: user.riderProfile?.vehicleType || '',
                  'Vehicle registration': user.riderProfile?.vehicleNumber || '',
                  CNIC: user.riderProfile?.cnic || '',
                  Licence: user.riderProfile?.licenceInfo || '',
                },
              });
              go('Edit profile');
            }}
          />
          {!rider && <Setting title="Bank details" />}
        </Panel>
      </View>

      {/* Preferences (Appearance Light/Dark selector lives ONLY here) */}
      <View style={{ gap: 10 }}>
        <H>Preferences</H>
        <Panel variant="white" padding={12}>
          <Select
            label="Appearance"
            values={['Light', 'Dark']}
            value={themeMode}
            on={(mode) => setThemeMode(mode === 'Dark' ? 'Dark' : 'Light')}
          />
          <Setting title="Notifications" />
        </Panel>
      </View>

      {/* Help & Privacy */}
      <View style={{ gap: 10 }}>
        <H>Help & privacy</H>
        <Panel variant="white" padding={12}>
          <Setting title="Terms and conditions" />
          <Setting title="Privacy policy" />
        </Panel>
      </View>

      {/* Logout row in danger color */}
      <Panel variant="white" padding={12}>
        <ActionLine
          icon={LogOut}
          title="Log out"
          detail="Sign out of this device"
          danger
          on={leave}
        />
      </Panel>
    </View>
  );
}
