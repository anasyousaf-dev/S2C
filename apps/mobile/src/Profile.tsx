import { ActionLine } from './TripTools';
import PinPicker from './PinPicker';
import React from 'react';
import {
  B,
  H,
  T,
  Sub,
  Panel,
  Form,
  Select,
  Toggle,
  Badge,
  Row,
  useTheme,
} from './ui';
import { Confirm } from './Operations';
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
} from './store';
import {
  MapPin,
  UserRoundPen,
  Landmark,
  Bell,
  Headset,
  FileText,
  ShieldCheck,
  BellRing,
  Inbox,
  ChevronRight,
  SunMoon,
  Smartphone,
  LogOut,
} from 'lucide-react-native';
import { Label, Surface, s, size, space, useInk } from './design';
import { tone } from '@s2c/design-tokens';

import { Pressable, useWindowDimensions, Platform, View } from 'react-native';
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
  first,
  title,
  on,
}: {
  first?: boolean;
  title: keyof typeof actions;
  on?: () => void;
}) {
  const ink = useInk();
  const Icon = actions[title];
  const open =
    on ||
    (() => {
      patch({ f: {}, id: '' });
      go(title);
    });
  if (useApp((state) => state.data?.me.role === 'Rider'))
    return <ActionLine icon={Icon} title={title} on={open} />;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [
        s.item,
        !first && s.divider,
        {
          minHeight: size.button,
          borderColor: ink.line,
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      <Icon size={size.icon} color={ink.body} />
      <View style={s.grow}>
        <Label strong>{title}</Label>
      </View>
      <ChevronRight size={size.icon} color={ink.muted} />
    </Pressable>
  );
}
function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const ink = useInk();
  return (
    <View style={s.stack}>
      <Label kind="heading">{title}</Label>
      <View
        style={[
          s.inset,
          { backgroundColor: ink.surface, borderRadius: size.radius },
        ]}
      >
        {children}
      </View>
    </View>
  );
}
export function Profile() {
  const c = useTheme(),
    ink = useInk();
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= size.breakpoint;

  const [noticeFilter, setNoticeFilter] = React.useState(false);
  const [limit, setLimit] = React.useState(10);
  const { data, page, f, id } = useApp(),
    { me, notices, issues } = data!,
    rider = me.role === 'Rider';
  const visible = noticeFilter ? notices.filter((n) => !n.read) : notices;
  if (page === 'Notifications') {
    const mark = (
      <B
        kind="link"
        disabled={!notices.some((n) => !n.read)}
        title="Mark all read"
        on={() => run(() => api.call('notification/read', {}))}
      />
    );
    const toggle = (
      <Toggle
        settingIcon={
          rider ? undefined : <Bell size={size.icon} color={ink.muted} />
        }
        title="Unread only"
        value={noticeFilter}
        on={(value) => {
          setNoticeFilter(value);
          setLimit(10);
        }}
      />
    );
    const more = (
      <B title="Show more" kind="secondary" on={() => setLimit(limit + 10)} />
    );
    const viewDelivery = (job: string) => (
      <B kind="link" title="View delivery" on={() => openJob(job)} />
    );
    if (!rider)
      return (
        <>
          <View
            style={[
              s.inset,
              { borderRadius: size.radius, backgroundColor: ink.surface },
            ]}
          >
            <View style={s.between}>
              <Label kind="heading">
                {notices.filter((n) => !n.read).length} unread
              </Label>
              {mark}
            </View>
            {!!notices.length && toggle}
          </View>
          {!visible.length ? (
            <Surface>
              <View
                style={[
                  s.stack,
                  { alignItems: 'center', paddingVertical: space.xl },
                ]}
              >
                <View
                  style={[
                    s.target,
                    { borderRadius: size.radius, backgroundColor: ink.tint },
                  ]}
                >
                  <Inbox size={size.navIcon} color={ink.accent} />
                </View>
                <Label kind="heading">
                  {notices.length ? 'All caught up' : 'No notifications yet.'}
                </Label>
                <Label tone="muted">
                  {notices.length
                    ? 'Turn off Unread only to see earlier updates.'
                    : 'Delivery updates will appear here.'}
                </Label>
              </View>
            </Surface>
          ) : (
            <View
              style={[
                s.inset,
                { borderRadius: size.radius, backgroundColor: ink.surface },
              ]}
            >
              {visible.slice(0, limit).map((n, index) => (
                <View
                  key={n.id}
                  style={[
                    s.stack,
                    index > 0 && s.divider,
                    { borderColor: ink.line, paddingVertical: space.lg },
                  ]}
                >
                  <View style={s.between}>
                    <View style={s.row}>
                      <BellRing
                        color={n.read ? ink.muted : ink.accent}
                        size={size.icon}
                      />
                      <Label
                        strong
                        kind="caption"
                        tone={n.read ? 'muted' : 'accent'}
                      >
                        {n.read ? 'Read' : 'Unread'}
                      </Label>
                    </View>
                    {n.job && viewDelivery(n.job)}
                  </View>
                  <Label strong={!n.read} tone={n.read ? 'body' : 'navy'}>
                    {n.message}
                  </Label>
                </View>
              ))}
            </View>
          )}
          {visible.length > limit && more}
        </>
      );

    return (
      <>
        <Row>
          <H>{notices.filter((n) => !n.read).length} unread</H>
          {mark}
        </Row>
        {!notices.length && (
          <View style={{ alignItems: 'center', padding: 24, gap: 12 }}>
            <Inbox size={42} color={c.accent} />
            <T bold>No notifications yet.</T>
            <Sub>Delivery updates will appear here.</Sub>
          </View>
        )}
        {!!notices.length && toggle}
        {noticeFilter && !!notices.length && !visible.length && (
          <Panel>
            <H>All caught up</H>
            <Sub>Turn off Unread only to see earlier updates.</Sub>
          </Panel>
        )}
        {visible.slice(0, limit).map((n) => (
          <Panel key={n.id}>
            <Row>
              <BellRing size={20} color={n.read ? c.muted : c.accent} />
              <Badge value={n.read ? 'Read' : 'Unread'} />
            </Row>
            <T bold={!n.read}>{n.message}</T>
            {n.job && viewDelivery(n.job)}
          </Panel>
        ))}
        {visible.length > limit && more}
      </>
    );
  }
  if (page === 'Support') {
    const fields = (
      <>
        <Select
          filled={!rider}
          label="Issue"
          value={f.Type}
          values={[
            'Lost parcel',
            'Damaged parcel',
            'Seller',
            'Rider',
            'Customer',
            'Other',
          ]}
          on={(v) => field('Type', v)}
        />
        <Form filled={!rider} labels={['Details']} f={f} set={field} />
      </>
    );
    const submit = (
      <B
        title="Submit report"
        on={() =>
          run(async () => {
            required(f, ['Type', 'Details']);
            await api.call('support/report', {
              Type: f.Type,
              Details: f.Details,
              id,
            });
            field('Details', '');
          }, 'Report received')
        }
      />
    );
    const notice =
      'For immediate danger, contact local emergency services directly. This form is for follow-up.';
    const split = wide && issues.length > 0;
    if (!rider)
      return (
        <View
          style={
            split
              ? s.cols
              : [
                  s.stack,
                  {
                    maxWidth: size.formWidth,
                    width: '100%',
                    alignSelf: 'center',
                  },
                ]
          }
        >
          <View style={[s.stack, split && s.column]}>
            <Surface>
              <View style={s.row}>
                <Headset color={ink.accent} size={size.navIcon} />
                <View style={s.grow}>
                  <Label kind="heading">How can we help?</Label>
                </View>
              </View>
              {!!id && (
                <Label strong tone="accent">
                  Delivery · {id}
                </Label>
              )}
              <Label kind="caption" tone="body">
                {notice}
              </Label>
              {fields}
            </Surface>
            {submit}
          </View>
          {issues.length > 0 && (
            <View style={[s.stack, split && s.column]}>
              <Label kind="heading">Your reports</Label>
              <View
                style={[
                  s.inset,
                  { borderRadius: size.radius, backgroundColor: ink.surface },
                ]}
              >
                {issues.map((x, index) => (
                  <View
                    key={x.id}
                    style={[
                      s.stack,
                      index > 0 && s.divider,
                      { borderColor: ink.line, paddingVertical: space.lg },
                    ]}
                  >
                    <View style={s.between}>
                      <Label strong>{x.fields.Type}</Label>
                      <View style={[s.chip, { backgroundColor: ink.soft }]}>
                        <Label kind="caption" strong tone="body">
                          {x.status}
                        </Label>
                      </View>
                    </View>
                    <Label tone="body">{x.fields.Details}</Label>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      );

    return (
      <>
        <View style={{ gap: 8 }}>
          <Headset color={c.accent} size={32} />
          <T bold size={28}>
            How can we help?
          </T>
          {id ? (
            <T color={c.accent} bold>
              Delivery · {id}
            </T>
          ) : null}
          <Sub>{notice}</Sub>
        </View>
        {fields}
        {submit}
        {issues.length > 0 && <H>Your reports</H>}
        {issues.map((x) => (
          <Panel key={x.id}>
            <T>
              {x.fields.Type} · {x.status}
            </T>
            <Sub>{x.fields.Details}</Sub>
          </Panel>
        ))}
      </>
    );
  }
  if (page === 'Edit profile') {
    const save = (
      <B
        title="Save changes"
        on={() => run(() => api.call('account/profile', f), 'Changes saved')}
      />
    );
    if (rider)
      return (
        <>
          <Form
            f={f}
            set={field}
            labels={['Name', 'Email', 'Motorcycle', 'Vehicle registration']}
          />
          {save}
        </>
      );
    return (
      <View style={wide ? s.cols : s.stack}>
        <View style={wide ? s.column : undefined}>
          <Surface>
            <Label kind="heading">Contact details</Label>
            <Form
              filled
              f={f}
              set={field}
              labels={['Name', 'Email', 'Business']}
            />
          </Surface>
        </View>
        <View style={[s.stack, wide && s.column]}>
          <Surface>
            <Label kind="heading">Primary pickup</Label>
            <Form
              filled
              f={f}
              set={field}
              labels={['Pickup address', 'Pickup pin']}
            />
          </Surface>
          {save}
        </View>
      </View>
    );
  }
  if (page === 'Saved pickups' && !rider)
    return (
      <View style={wide ? s.cols : s.stack}>
        <View style={[s.stack, wide && s.column]}>
          <Surface>
            <View style={s.row}>
              <MapPin size={size.icon} color={ink.accent} />
              <View style={s.grow}>
                <Label strong>Primary pickup</Label>
              </View>
            </View>
            <Label>{me.profile['Pickup address']}</Label>
            <Label kind="caption" tone="muted">
              Change your primary pickup in Edit profile.
            </Label>
          </Surface>
          {me.pickups?.map((x) => (
            <Surface key={x.label}>
              <View style={s.tight}>
                <Label strong>{x.label}</Label>
                <Label>{x.address}</Label>
                <Label kind="caption" tone="muted">
                  {x.pin}
                </Label>
              </View>
              <View style={[s.between, s.divider, { borderColor: ink.line }]}>
                <B
                  title={'Edit ' + x.label}
                  kind="link"
                  on={() =>
                    patch({
                      f: { Label: x.label, Address: x.address, Pin: x.pin },
                    })
                  }
                />
                <Confirm
                  title={'Remove ' + x.label}
                  on={() =>
                    run(async () => {
                      await api.call('account/pickup', {
                        action: 'Remove',
                        label: x.label,
                      });
                      patch({ f: {} });
                    }, 'Location removed')
                  }
                />
              </View>
            </Surface>
          ))}
        </View>
        <View style={[s.stack, wide && s.column]}>
          <Surface>
            <View style={s.tight}>
              <Label kind="heading">Save a location</Label>
              <Label kind="caption" tone="muted">
                Use a new label to add a pickup or an existing one to update it.
              </Label>
            </View>
            <Form
              filled
              labels={['Label', 'Address', 'Pin']}
              f={f}
              set={field}
            />
            <Label kind="caption" tone="muted">
              Enter latitude and longitude, separated by a comma.
            </Label>
            <PinPicker value={f.Pin} on={(v) => field('Pin', v)} />
          </Surface>
          <B
            title="Save pickup"
            on={() =>
              run(async () => {
                required(f, ['Label', 'Address', 'Pin']);
                await api.call('account/pickup', {
                  action: 'Save',
                  label: f.Label,
                  address: f.Address,
                  pin: f.Pin,
                });
                patch({ f: {} });
              }, 'Location saved')
            }
          />
        </View>
      </View>
    );
  if (page === 'Bank details') {
    const account = me.profile.Bank
      ? '•••• ' + me.profile.Bank.slice(-4)
      : 'No account saved';
    const save = (
      <B
        title="Save account"
        on={() =>
          run(async () => {
            if (!f.Bank || f.Bank.length < 4)
              throw Error('Enter an account number.');
            await api.call('payment/method', { Bank: f.Bank });
            patch({ f: {} });
          }, 'Account saved')
        }
      />
    );
    if (rider)
      return (
        <>
          <Panel hero>
            <Landmark color={c.mint} size={32} />
            <T color={c.white} bold size={21}>
              Payout account
            </T>
            <T color={c.mint} size={18}>
              {account}
            </T>
          </Panel>
          <Sub>
            {mock ? 'Use sample digits only.' : 'Enter your payout account.'}
          </Sub>
          <Form f={f} set={field} labels={['Bank']} />
          {save}
        </>
      );
    return (
      <>
        <Surface>
          <View style={[s.row, { gap: space.md }]}>
            <View
              style={[
                s.target,
                { borderRadius: size.radius, backgroundColor: ink.tint },
              ]}
            >
              <Landmark color={ink.accent} size={size.navIcon} />
            </View>
            <View style={[s.grow, s.tight]}>
              <Label kind="heading">Payout account</Label>
              <Label tone="muted">{account}</Label>
            </View>
          </View>
          <View
            style={[
              s.stack,
              s.divider,
              { borderColor: ink.line, paddingTop: space.lg },
            ]}
          >
            <Form filled f={f} set={field} labels={['Bank']} />
            <Label kind="caption" tone="muted">
              {mock ? 'Use sample digits only.' : 'Enter your payout account.'}
            </Label>
          </View>
        </Surface>
        {save}
      </>
    );
  }
  const leave = (remove = false) =>
    run(async () => {
      await api.call(remove ? 'auth/delete' : 'auth/logout', undefined);
      await saveToken();
      reset();
    });
  const initials = me.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('');
  const status = tone(me.status);
  const account = (
    <>
      <Setting
        first
        title="Edit profile"
        on={() => {
          patch({
            f: {
              Email: me.profile.Email || '',
              Motorcycle: me.profile.Motorcycle || '',
              'Vehicle registration': me.profile['Vehicle registration'] || '',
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
    </>
  );
  const preferences = (
    <>
      <Select
        settingIcon={
          rider ? undefined : <SunMoon color={ink.body} size={size.icon} />
        }
        label="Appearance"
        values={['System', 'Light', 'Dark']}
        value={me.profile.Theme || 'System'}
        on={(Theme) => run(() => api.call('account/profile', { Theme }))}
      />

      <Toggle
        settingIcon={
          rider ? undefined : <Smartphone color={ink.body} size={size.icon} />
        }
        title="Push notifications"
        value={me.profile.Push === 'Yes'}
        on={(v) =>
          run(async () => {
            if (v && !mock) {
              if (Platform.OS === 'web')
                throw Error('Use the native app for notifications.');
              const notifications = await import('expo-notifications');
              if (Platform.OS === 'android')
                await notifications.setNotificationChannelAsync('dispatch', {
                  name: 'Delivery requests',
                  importance: notifications.AndroidImportance.HIGH,
                  sound: 'default',
                  enableVibrate: true,
                });
              if (!(await notifications.requestPermissionsAsync()).granted)
                throw Error('Notifications disabled in device settings.');
              const token = await notifications.getDevicePushTokenAsync();
              await api.call('notification/device', {
                platform: Platform.OS,
                token: String(token.data),
              });
            }
            await api.call('account/profile', { Push: v ? 'Yes' : 'No' });
          })
        }
      />
      <Setting title="Notifications" />
    </>
  );
  const help = (
    <>
      <Setting first title="Support" />
      <Setting title="Terms and conditions" />
      <Setting title="Privacy policy" />
    </>
  );
  const session = (
    <>
      <B
        kind="outline"
        icon={<LogOut color={rider ? c.accent : ink.accent} size={size.icon} />}
        title="Log out"
        on={() => leave()}
      />
      <Confirm title="Delete account" on={() => leave(true)} />
    </>
  );
  if (rider)
    return (
      <>
        <View style={{ gap: 8, alignItems: 'center', paddingVertical: 12 }}>
          <View
            style={{
              minWidth: 76,
              minHeight: 76,
              padding: 14,
              borderRadius: 48,
              backgroundColor: c.navy,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <T bold color={c.mint} size={26}>
              {initials}
            </T>
          </View>
          <T size={26} bold>
            {me.business || me.name}
          </T>
          <Sub>
            {me.role} · {me.phone}
          </Sub>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Badge value={me.status} />
            <Sub>Rating {me.profile.Rating || 'New'}</Sub>
          </View>

          <>
            <Sub>{me.profile.Motorcycle || me.profile.vehicle}</Sub>
            <Sub>{me.profile.Documents || 'Document status unavailable'}</Sub>
          </>
        </View>
        <H>Account</H>
        <Panel>{account}</Panel>
        <H>Preferences</H>
        <Panel>{preferences}</Panel>
        <H>Help and privacy</H>
        <Panel>{help}</Panel>
        {session}
      </>
    );
  return (
    <View style={wide ? s.cols : s.group}>
      <View style={[s.group, wide && s.column]}>
        <Surface>
          <View style={[s.row, { gap: space.md }]}>
            <View
              style={[
                s.target,
                {
                  padding: space.sm,
                  backgroundColor: ink.tint,
                  borderRadius: size.radius,
                },
              ]}
            >
              <Label kind="heading" tone="accent">
                {initials}
              </Label>
            </View>
            <View style={[s.grow, s.tight]}>
              <Label kind="heading">{me.business || me.name}</Label>
              <Label tone="body">{me.name}</Label>
            </View>
          </View>
          <View style={s.between}>
            <Label kind="caption" tone="body">
              {me.role} · {me.phone}
            </Label>
            <View
              style={[
                s.chip,
                {
                  backgroundColor:
                    ink[status === 'info' ? 'muted' : status] + '16',
                },
              ]}
            >
              <Label
                kind="caption"
                strong
                tone={status === 'info' ? 'muted' : status}
              >
                {me.status}
              </Label>
            </View>
          </View>
          {!!me.profile['Pickup address'] && (
            <View
              style={[
                s.row,
                s.divider,
                { paddingTop: space.md, borderColor: ink.line },
              ]}
            >
              <MapPin size={size.icon} color={ink.muted} />
              <View style={s.grow}>
                <Label kind="caption" tone="muted">
                  {me.profile['Pickup address']}
                </Label>
              </View>
            </View>
          )}
        </Surface>
        <Group title="Account">{account}</Group>
      </View>
      <View style={[s.group, wide && s.column]}>
        <Group title="Preferences">{preferences}</Group>
        <Group title="Help and privacy">{help}</Group>
        <View style={s.tight}>{session}</View>
      </View>
    </View>
  );
}
