import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import {
  MapPin,
  UserRoundPen,
  Landmark,
  Bell,
  Headset,
  FileText,
  ShieldCheck,
  LogOut,
  IdCard,
  Bike,
  CreditCard,
} from 'lucide-react-native';
import { ActionLine } from './TripTools';
import PinPicker from './PinPicker';
import { Confirm } from './Operations';
import { MOCK_RIDER_DOCUMENTS } from './mockUi';
import { illustrations } from './illustrations';
import {
  B,
  H,
  T,
  Sub,
  Panel,
  Form,
  Select,
  Toggle,
  StatusPill,
  Row,
  EmptyState,
  useTheme,
} from './ui';
import {
  api,
  go,
  field,
  useApp,
  run,
  reset,
  patch,
  saveToken,
  mock,
  openJob,
  required,
  setThemeMode,
} from './store';

const actions = {
  'Saved pickups': MapPin,
  'Edit profile': UserRoundPen,
  'Bank details': Landmark,
  Notifications: Bell,
  Support: Headset,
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
  const { data, page, f, id, themeMode } = useApp();
  if (!data) return null;
  const { me, notices, issues } = data;
  const rider = me.role === 'Rider';

  if (page === 'Notifications') {
    const displayNotices = notices.map((n) => ({
      id: n.id,
      title: n.message,
      body: n.job ? `Order ${n.job} • Lahore zone update` : 'S2C operations update',
      time: 'Just now',
      read: n.read,
      job: n.job,
    }));

    return (
      <View style={{ gap: 16 }}>
        <Row nowrap>
          <H>
            {displayNotices.filter((n) => !n.read).length} unread
          </H>
          <B
            kind="link"
            disabled={!notices.some((n) => !n.read)}
            title="Mark all read"
            on={() => void run(() => api.call('notification/read', {}))}
          />
        </Row>
        {!displayNotices.length ? (
          <EmptyState
            illustration={illustrations.emptyNotifications}
            icon={Bell}
            title="You’re all caught up"
            description="Order status, batch assignments and COD payout alerts appear here."
          />
        ) : (
          <Panel variant="white" padding={0}>
            {displayNotices.map((n, idx) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                onPress={() => {
                  if (n.job) openJob(n.job);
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
                  <T size={14} semibold={!n.read}>
                    {n.title}
                  </T>
                  <Sub size={12}>
                    {n.body} • {n.time}
                  </Sub>
                </View>
                {!n.read && (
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

  if (page === 'Support') {
    return (
      <View style={{ gap: 16 }}>
        <Panel variant="tint">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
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
              <Headset color={c.primaryPressed} size={20} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T bold size={16}>
                How can we help?
              </T>
              {id ? (
                <T size={12} semibold color={c.primaryPressed}>
                  Order • {id}
                </T>
              ) : (
                <Sub size={12}>S2C Lahore Operations Support</Sub>
              )}
            </View>
          </View>
        </Panel>

        <Panel variant="white">
          <Select
            label="Issue"
            value={f.Type}
            values={[
              'Lost parcel',
              'Damaged parcel',
              'Return dispute',
              'Payout query',
              'Other',
            ]}
            on={(v) => field('Type', v)}
          />
          <Form labels={['Details']} f={f} set={field} />
          <B
            title="Submit report"
            on={() =>
              void run(async () => {
                required(f, ['Type', 'Details']);
                await api.call('support/report', {
                  Type: f.Type,
                  Details: f.Details,
                  id,
                });
                field('Details', '');
              }, 'Report received.')
            }
          />
        </Panel>

        {issues.length > 0 && (
          <View style={{ gap: 10 }}>
            <H>Your reports</H>
            {issues.map((x) => (
              <Panel key={x.id} variant="white">
                <Row nowrap>
                  <T size={15} semibold>
                    {x.fields.Type}
                  </T>
                  <StatusPill value={x.status} />
                </Row>
                <Sub size={13}>{x.fields.Details}</Sub>
              </Panel>
            ))}
          </View>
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
            'Email',
            ...(rider
              ? ['Motorcycle', 'Vehicle registration']
              : ['Business', 'Pickup address', 'Pickup pin']),
          ]}
        />
        <B
          title="Save changes"
          on={() =>
            void run(() => api.call('account/profile', f), 'Changes saved.')
          }
        />
      </Panel>
    );
  }

  if (page === 'Saved pickups' && !rider) {
    return (
      <View style={{ gap: 16 }}>
        <Panel variant="tint">
          <Row nowrap>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MapPin size={18} color={c.primaryPressed} />
              <T semibold size={15}>
                Primary pickup
              </T>
            </View>
            <StatusPill value="Primary" />
          </Row>
          <T size={14}>{me.profile['Pickup address']}</T>
        </Panel>

        {me.pickups?.map((x) => (
          <Panel key={x.label} variant="white">
            <T size={15} semibold>
              {x.label}
            </T>
            <Sub size={13}>{x.address}</Sub>
            <Sub size={12}>{x.pin}</Sub>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <B
                  title={'Edit ' + x.label}
                  kind="outline"
                  on={() =>
                    patch({
                      f: { Label: x.label, Address: x.address, Pin: x.pin },
                    })
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <Confirm
                  title={'Remove ' + x.label}
                  on={() =>
                    void run(async () => {
                      await api.call('account/pickup', {
                        action: 'Remove',
                        label: x.label,
                      });
                      patch({ f: {} });
                    }, 'Location removed.')
                  }
                />
              </View>
            </View>
          </Panel>
        ))}

        <Panel variant="white">
          <H>Save a pickup location</H>
          <Form labels={['Label', 'Address', 'Pin']} f={f} set={field} />
          <PinPicker value={f.Pin} on={(v) => field('Pin', v)} />
          <B
            title="Save pickup"
            on={() =>
              void run(async () => {
                required(f, ['Label', 'Address', 'Pin']);
                await api.call('account/pickup', {
                  action: 'Save',
                  label: f.Label,
                  address: f.Address,
                  pin: f.Pin,
                });
                patch({ f: {} });
              }, 'Location saved.')
            }
          />
        </Panel>
      </View>
    );
  }

  if (page === 'Bank details') {
    return (
      <View style={{ gap: 16 }}>
        <Panel variant="primary" pattern padding={20}>
          <Landmark color={c.onPrimary} size={26} />
          <T color={c.onPrimary} semibold size={16}>
            Payout account (JazzCash / Bank)
          </T>
          <T color={c.primarySoft} size={15}>
            {me.profile.Bank
              ? '•••• ' + me.profile.Bank.slice(-4)
              : 'No payout account saved yet'}
          </T>
        </Panel>
        <Panel variant="white">
          <Form f={f} set={field} labels={['Bank']} />
          <B
            title="Save account"
            on={() =>
              void run(async () => {
                if (!f.Bank || f.Bank.length < 4)
                  throw Error('Enter an account number.');
                await api.call('payment/method', { Bank: f.Bank });
                patch({ f: {} });
              }, 'Payout account saved.')
            }
          />
        </Panel>
      </View>
    );
  }

  const leave = (remove = false) =>
    void run(async () => {
      if (!me.id.startsWith('preview-')) {
        await api.call(remove ? 'auth/delete' : 'auth/logout', undefined);
      }
      await saveToken();
      reset();
    });

  const initials = (me.business || me.name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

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
              {me.business || me.name}
            </T>
            <Sub size={13}>
              {me.role} • {me.phone}
            </Sub>
            <View style={{ marginTop: 2 }}>
              <StatusPill value={me.status} />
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
            <StatusPill value="Lahore" />
          </Row>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <MapPin size={16} color={c.primaryPressed} />
            <Sub size={14}>
              {me.profile['Pickup address'] ||
                'Liberty Market, Gulberg III, Lahore'}
            </Sub>
          </View>
        </Panel>
      ) : (
        <View style={{ gap: 10 }}>
          <H>Verification documents</H>
          <Panel variant="white" padding={0}>
            {MOCK_RIDER_DOCUMENTS.map((doc, idx) => {
              const Icon =
                doc.id === 'cnic'
                  ? IdCard
                  : doc.id === 'licence'
                    ? CreditCard
                    : Bike;
              return (
                <View
                  key={doc.id}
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
                      {doc.label}
                    </T>
                    <Sub size={12}>{doc.detail}</Sub>
                  </View>
                  <StatusPill value={doc.status} />
                </View>
              );
            })}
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
                  Email: me.profile.Email || '',
                  Motorcycle: me.profile.Motorcycle || '',
                  'Vehicle registration':
                    me.profile['Vehicle registration'] || '',
                  'Pickup address': me.profile['Pickup address'] || '',
                  'Pickup pin': me.profile['Pickup pin'] || '',
                  Name: me.name,
                  Business: me.business,
                },
              });
              go('Edit profile');
            }}
          />
          {!rider && <Setting title="Saved pickups" />}
          <Setting title="Bank details" />
        </Panel>
      </View>

      {/* Preferences (Appearance Light/Dark selector lives ONLY here!) */}
      <View style={{ gap: 10 }}>
        <H>Preferences</H>
        <Panel variant="white" padding={12}>
          <Select
            label="Appearance"
            values={['Light', 'Dark']}
            value={themeMode}
            on={(mode) => {
              const next = mode === 'Dark' ? 'Dark' : 'Light';
              setThemeMode(next);
              if (!me.id.startsWith('preview-')) {
                void run(() => api.call('account/profile', { Theme: next }));
              }
            }}
          />
          <Toggle
            title="Push notifications"
            value={me.profile.Push === 'Yes'}
            on={(v) => {
              if (me.id.startsWith('preview-')) {
                patch({
                  data: {
                    ...data,
                    me: {
                      ...me,
                      profile: { ...me.profile, Push: v ? 'Yes' : 'No' },
                    },
                  },
                });
                return;
              }
              void run(async () => {
                if (v && !mock && Platform.OS === 'web') {
                  throw Error('Use the native app for notifications.');
                }
                await api.call('account/profile', { Push: v ? 'Yes' : 'No' });
              });
            }}
          />
          <Setting title="Notifications" />
        </Panel>
      </View>

      {/* Help & Privacy */}
      <View style={{ gap: 10 }}>
        <H>Help & privacy</H>
        <Panel variant="white" padding={12}>
          <Setting title="Support" />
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
          on={() => leave(false)}
        />
      </Panel>
    </View>
  );
}
