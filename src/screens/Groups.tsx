import React, { useCallback, useEffect, useState } from 'react';
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme, fonts } from '../theme';
import { Card, PillButton } from '../components';
import { useApp, FREE_GROUP_LIMIT, FREE_SESSION_LIMIT } from '../state';
import { getGroups, insertGroup, Group, prettyDate, todayIso } from '../db';
import { LockOverlay } from '../LockGate';
import { requiredHint } from '../hints';
import { HintLine, useHint, useShake } from '../feedback';
import { Icon } from '../icons';
import { homeRowButtonLabel, takeAttendanceAction } from '../rollFlow';
import type { GroupIntent } from './GroupDetail';

export default function GroupsScreen({ onOpenGroup }: { onOpenGroup: (id: number, intent?: GroupIntent) => void }) {
  const theme = useTheme();
  const { isPro, showPaywall, dataVersion, bumpData } = useApp();
  const [groups, setGroups] = useState<Group[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [detail, setDetail] = useState('');
  const nameHint = useHint();
  const nameShake = useShake();
  const nameMissing = requiredHint(name, 'groupName');

  const load = useCallback(async () => setGroups(await getGroups()), []);
  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const startAdd = () => {
    if (!isPro && groups.length >= FREE_GROUP_LIMIT) {
      showPaywall();
      return;
    }
    setName('');
    setDetail('');
    setAdding(true);
  };

  const save = async () => {
    if (nameMissing) {
      nameHint.show(nameMissing);
      nameShake.shake();
      return;
    }
    const id = await insertGroup(name, detail);
    setAdding(false);
    bumpData();
    onOpenGroup(id);
  };

  // The row's button: today's roll call for this group (the existing one if today has one),
  // or the People tab when there is nobody to mark yet.
  const onRowButton = (g: Group) => {
    const action = takeAttendanceAction({
      activePeople: g.peopleCount,
      hasToday: g.lastSessionDate === todayIso(),
      isPro,
      totalSessions: groups.reduce((n, x) => n + x.sessionCount, 0),
      freeLimit: FREE_SESSION_LIMIT,
    });
    if (action === 'paywall') return showPaywall();
    onOpenGroup(g.id, action === 'addPeople' ? 'people' : 'take');
  };

  const renderItem = ({ item }: { item: Group }) => {
    const label = homeRowButtonLabel(item.peopleCount);
    // Two separate buttons (not one inside the other), so VoiceOver can reach both.
    return (
      <Card theme={theme} style={styles.itemCard}>
        <Pressable onPress={() => onOpenGroup(item.id)} style={styles.itemRow} accessibilityRole="button">
          <View style={[styles.avatar, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.avatarText, { color: theme.accent }]}>
              {item.name.trim().slice(0, 1).toUpperCase() || '?'}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemName, { color: theme.text }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.itemMeta, { color: theme.textFaint }]} numberOfLines={1}>
              {item.peopleCount} {item.peopleCount === 1 ? 'person' : 'people'} · {item.sessionCount}{' '}
              {item.sessionCount === 1 ? 'session' : 'sessions'}
              {item.lastSessionDate ? ` · last ${prettyDate(item.lastSessionDate, false)}` : ''}
            </Text>
          </View>
          <Icon name="chevron-right" size={20} color={theme.textFaint} />
        </Pressable>
        <Pressable
          onPress={() => onRowButton(item)}
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${item.name}`}
          style={({ pressed }) => [styles.rowBtn, { backgroundColor: theme.accent, opacity: pressed ? 0.85 : 1 }]}
        >
          <Icon name={item.peopleCount > 0 ? 'check-square' : 'user-plus'} size={17} color={theme.onAccent} />
          <Text style={[styles.rowBtnText, { color: theme.onAccent }]}>{label}</Text>
        </Pressable>
      </Card>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={groups}
        keyExtractor={(g) => String(g.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: theme.text }]}>Groups</Text>
              {!isPro && (
                <Pressable
                  onPress={showPaywall}
                  hitSlop={8}
                  style={({ pressed }) => [styles.proBtn, { backgroundColor: theme.highlight, opacity: pressed ? 0.8 : 1 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Get Attendance Tracker Pro"
                >
                  <Icon name="star" size={14} color="#141B2E" />
                  <Text style={styles.proBtnText}>Get Pro</Text>
                </Pressable>
              )}
            </View>
            <Text style={[styles.sub, { color: theme.textSecondary }]}>
              A class, a team, a room, a crew. Open one to take roll.
            </Text>
          </View>
        }
        ListEmptyComponent={
          <Card theme={theme} style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.accentSoft }]}>
              <Icon name="clipboard" size={28} color={theme.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Set up your first group</Text>
            <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
              Add the roster once. From then on, taking attendance is one tap per exception.
            </Text>
            <PillButton theme={theme} label="Add a group" onPress={startAdd} />
          </Card>
        }
      />
      {groups.length > 0 && (
        <Pressable
          onPress={startAdd}
          style={[styles.fab, { backgroundColor: theme.accent }]}
          accessibilityLabel="Add group"
        >
          <Icon name="plus" size={28} color={theme.onAccent} />
        </Pressable>
      )}

      <Modal visible={adding} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setAdding(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.sheet, { backgroundColor: theme.bg }]}
        >
          <View style={styles.sheetHeader}>
            <Pressable onPress={() => setAdding(false)} hitSlop={10}>
              <Text style={[styles.sheetAction, { color: theme.textSecondary }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>New group</Text>
            <Pressable
              onPress={save}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityState={{ disabled: nameMissing != null }}
            >
              <Text style={[styles.sheetAction, styles.sheetSave, { color: theme.accent, opacity: nameMissing ? 0.4 : 1 }]}>Save</Text>
            </Pressable>
            <HintLine hint={nameHint} theme={theme} style={styles.sheetHint} />
          </View>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Group name</Text>
          <Animated.View style={nameShake.style}>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
              value={name}
              onChangeText={setName}
              placeholder="Period 3 Biology"
              placeholderTextColor={theme.textFaint}
              autoFocus
              returnKeyType="next"
            />
          </Animated.View>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Detail (optional)</Text>
          <TextInput
            style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
            value={detail}
            onChangeText={setDetail}
            placeholder="Fall 2026 · Room 214"
            placeholderTextColor={theme.textFaint}
            returnKeyType="done"
            onSubmitEditing={save}
          />
          <Text style={[styles.hint, { color: theme.textFaint }]}>You add people on the next screen.</Text>
          <LockOverlay />
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  proBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  proBtnText: { fontSize: 13, fontWeight: fonts.weight.bold, color: '#141B2E' },
  list: { padding: 20, paddingBottom: 100 },
  header: { marginBottom: 14 },
  title: { fontSize: 30, fontWeight: fonts.weight.bold, letterSpacing: -0.5 },
  sub: { fontSize: 14, marginTop: 4 },
  itemCard: { marginBottom: 10, paddingVertical: 14 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: fonts.weight.bold },
  itemName: { fontSize: 17, fontWeight: fonts.weight.semibold },
  itemMeta: { fontSize: 13, marginTop: 2 },
  rowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    borderRadius: 10,
    paddingVertical: 10,
  },
  rowBtnText: { fontSize: 15, fontWeight: fonts.weight.semibold },
  empty: { alignItems: 'center', padding: 24, gap: 10, marginTop: 20 },
  emptyIcon: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: fonts.weight.bold },
  emptyBody: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: 6 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  sheet: { flex: 1, padding: 20 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  sheetTitle: { fontSize: 17, fontWeight: fonts.weight.bold },
  sheetAction: { fontSize: 16 },
  sheetSave: { fontWeight: fonts.weight.bold },
  // Hangs just under Save, in the header's bottom margin, so nothing below moves.
  sheetHint: { position: 'absolute', right: 0, top: '100%', marginTop: 2 },
  label: { fontSize: 12, fontWeight: fonts.weight.semibold, marginBottom: 6, marginTop: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 17 },
  hint: { fontSize: 12, marginTop: 14 },
});
