import { useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { Check, Plus, X } from 'lucide-react-native';
import { BackButton, Button, Input, PhoneInput, Text, spacing, useTheme } from '@ub/ui';
import { ATTENDEE_RELATIONS, type AttendeeDetails, type SavedAttendee } from '@ub/shared-types';
import { useAttendees, useSaveAttendee } from '../hooks/useAttendees';
import { attendeeLabel } from '../services/attendee.service';

interface Props {
  selectedId?: string;
  onSelect: (id: string) => void;
  onDismiss: () => void;
}

export function AttendeeSheet({ selectedId, onSelect, onDismiss }: Props) {
  const { colors } = useTheme();
  const sheet = useRef<TrueSheet>(null);
  const scroll = useRef<ScrollView>(null);
  const { data, isLoading, isError, refetch } = useAttendees();
  const save = useSaveAttendee();
  const [editor, setEditor] = useState<'new' | SavedAttendee | null>(null);

  const changeEditor = (next: typeof editor) => {
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: false });
    save.reset();
    setEditor(next);
  };

  const select = (id: string) => {
    onSelect(id);
    sheet.current?.dismiss();
  };

  return (
    <TrueSheet
      ref={sheet}
      initialDetentIndex={0}
      detents={[0.85, 1]}
      scrollable
      scrollableOptions={{ keyboardScrollOffset: spacing.lg }}
      grabber
      cornerRadius={24}
      backgroundColor={colors.background}
      dismissible={!save.isPending}
      onDidDismiss={onDismiss}
    >
      <View style={styles.header}>
        {editor && !save.isPending && <BackButton onPress={() => changeEditor(null)} />}
        <Text variant="heading" fontWeight="700" style={styles.title}>
          {editor === 'new' ? 'Add attendee' : editor ? 'Edit attendee' : 'Select attendee'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close attendee details"
          hitSlop={10}
          disabled={save.isPending}
          onPress={() => sheet.current?.dismiss()}
        >
          <X size={22} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {editor ? (
          <AttendeeForm
            initial={editor === 'new' ? undefined : editor}
            pending={save.isPending}
            failed={save.isError}
            onSave={(details) => {
              Keyboard.dismiss();
              save.mutate(
                { ...details, id: editor === 'new' ? undefined : editor.id },
                { onSuccess: (saved) => select(saved.id) },
              );
            }}
          />
        ) : (
          <>
            <Button
              label="Add new attendee"
              variant="secondary"
              icon={<Plus size={18} color={colors.ink} />}
              onPress={() => changeEditor('new')}
            />
            {isLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : isError ? (
              <Button
                label="Couldn't load attendees. Try again"
                variant="ghost"
                onPress={() => refetch()}
              />
            ) : !data?.length ? (
              <Text style={{ color: colors.inkMuted }}>No saved attendees yet.</Text>
            ) : null}
            {data?.map((person) => (
              <View key={person.id} style={[styles.row, { borderBottomColor: colors.hairline }]}>
                <Pressable
                  style={styles.person}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selectedId === person.id }}
                  onPress={() => select(person.id)}
                >
                  <Text fontWeight="700">{attendeeLabel(person)}</Text>
                  <Text style={{ color: colors.inkMuted }}>
                    {person.countryCode} {person.mobile}
                  </Text>
                </Pressable>
                {selectedId === person.id && <Check color={colors.primary} size={18} />}
                <Button
                  label="Edit"
                  variant="ghost"
                  size="sm"
                  fullWidth={false}
                  onPress={() => changeEditor(person)}
                />
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </TrueSheet>
  );
}

function AttendeeForm({
  initial,
  pending,
  failed,
  onSave,
}: {
  initial?: SavedAttendee;
  pending: boolean;
  failed: boolean;
  onSave: (details: AttendeeDetails) => void;
}) {
  const { colors } = useTheme();
  const [name, setName] = useState(initial?.name ?? '');
  const [countryCode, setCode] = useState(initial?.countryCode ?? '+91');
  const [mobile, setMobile] = useState(initial?.mobile ?? '');
  const [relation, setRelation] = useState(initial?.relation);
  const [custom, setCustom] = useState(initial?.customRelation ?? '');
  const validMobile =
    countryCode === '+91'
      ? mobile.length === 10
      : mobile.length >= 7 && countryCode.length + mobile.length <= 16;
  const valid =
    !!name.trim() && validMobile && !!relation && (relation !== 'Other' || !!custom.trim());

  return (
    <>
      <View style={styles.field}>
        <Text fontWeight="600">Name</Text>
        <Input
          accessibilityLabel="Attendee name"
          placeholder="Full name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          maxLength={100}
        />
      </View>
      <View style={styles.field}>
        <Text fontWeight="600">Mobile number</Text>
        <PhoneInput
          countryCode={countryCode}
          onChangeCountryCode={setCode}
          value={mobile}
          onChangeText={setMobile}
          placeholder="Mobile number"
        />
        {mobile.length > 0 && !validMobile && (
          <Text style={{ color: colors.inkMuted }}>
            {countryCode === '+91'
              ? 'Enter 10 digits without +91.'
              : 'Enter a valid mobile number.'}
          </Text>
        )}
      </View>
      <View style={styles.field}>
        <Text fontWeight="600">Relationship</Text>
        <View style={styles.options}>
          {ATTENDEE_RELATIONS.map((option) => (
            <Button
              key={option}
              label={option}
              size="sm"
              fullWidth={false}
              variant={relation === option ? 'primary' : 'secondary'}
              onPress={() => setRelation(option)}
            />
          ))}
        </View>
      </View>
      {relation === 'Other' && (
        <Input
          accessibilityLabel="Custom relationship"
          placeholder="Enter relationship"
          value={custom}
          onChangeText={setCustom}
          maxLength={60}
        />
      )}
      {failed && (
        <Text accessibilityRole="alert" style={{ color: colors.error }}>
          Couldn't save attendee. Please try again.
        </Text>
      )}
      <Button
        label="Save and select"
        disabled={!valid}
        loading={pending}
        onPress={() => {
          if (!valid || !relation || pending) return;
          onSave({
            name: name.trim(),
            mobile,
            countryCode,
            relation,
            customRelation: relation === 'Other' ? custom.trim() : null,
          });
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  title: { flex: 1, fontSize: 19 },
  scroll: { flex: 1 },
  content: { paddingVertical: spacing.lg, paddingHorizontal: spacing.md, gap: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: spacing.md,
  },
  person: { flex: 1, gap: spacing.xs },
  field: { gap: spacing.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
