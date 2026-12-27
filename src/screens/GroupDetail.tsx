import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, fonts } from '../theme';
import { Card, Column, PillButton, SCREEN_ORIENTATIONS } from '../components';
import { column } from '../layout';
import { useApp, FREE_SESSION_LIMIT } from '../state';
import {
  countSessions,
  deleteGroup,
  deletePerson,
  getGroup,
  getPeople,
  getSessions,
  Group,
  insertPeopleBulk,
  insertPerson,
  insertSession,
  parseRosterNames,
  Person,
  prettyDate,
  Session,
  setPersonActive,
  todayIso,
  updateGroup,
  updatePerson,
} from '../db';
import RollCall, { type RollCallOutcome } from './RollCall';
import { maybeRequestReviewAfterRollCall } from '../reviews';
import { LockOverlay } from '../LockGate';
import { HINTS, requiredHint } from '../hints';
import { HintLine, useHint, useShake } from '../feedback';
import { useAfterDismiss } from '../useAfterDismiss';
import { SHOW_TIMEOUT_MS } from '../modalHandoff';
import { Icon } from '../icons';
import { canTakeAttendance, savedMessage, takeAttendanceAction } from '../rollFlow';

type Seg = 'sessions' | 'people';

/** Why the group was opened from the Groups home screen: straight into today's roll call, or to add people. */
export type GroupIntent = 'take' | 'people' | null;

/** How long the "Saved. 3 of 4 present." line stays up. */
const SAVED_MS = 2800;

export default function GroupDetail({
  groupId,
  intent = null,
  onClose,
}: {
  groupId: number | null;
  intent?: GroupIntent;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isPro, showPaywall, dataVersion, bumpData } = useApp();
  const [group, setGroup] = useState<Group | null>(null);
  const [seg, setSeg] = useState<Seg>('sessions');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [rollId, setRollId] = useState<number | null>(null);
  const [newName, setNewName] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [editPerson, setEditPerson] = useState<Person | null>(null);
  const [editName, setEditName] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editGroupOpen, setEditGroupOpen] = useState(false);
  const [gName, setGName] = useState('');
  const [gDetail, setGDetail] = useState('');
  // Buttons that can't act yet say why (hint) and shake the empty field.
  const addHint = useHint();
  const addShake = useShake();
  const pasteHint = useHint();
  const pasteShake = useShake();
  const personHint = useHint();
  const personShake = useShake();
  const groupHint = useHint();
  const groupShake = useShake();
  const addMissing = requiredHint(newName, 'addPerson');
  const pasteMissing = parseRosterNames(pasteText).length === 0 ? HINTS.pasteRoster : null;
  const personMissing = requiredHint(editName, 'personName');
  const groupMissing = requiredHint(gName, 'groupName');
  const afterClose = useAfterDismiss();
  const afterEditGroup = useAfterDismiss();
  // Opened from a "Take attendance" button on the Groups home screen: start the roll call once
  // this sheet is fully on screen (iOS refuses to present a modal over one still sliding in)
  // and this group's roster has loaded.
  const pendingTake = useRef(false);
  const [presented, setPresented] = useState(false);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const savedOpacity = useRef(new Animated.Value(0)).current;
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!groupId) return;
    const g = await getGroup(groupId);
    setGroup(g);
    setSessions(await getSessions(groupId));
    setPeople(await getPeople(groupId, true));
    setLoadedId(groupId);
  }, [groupId]);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  useEffect(() => {
    // Fresh group with no roster: start on People.
    if (group && group.peopleCount === 0 && group.sessionCount === 0) setSeg('people');
  }, [group?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (groupId == null) {
      pendingTake.current = false;
      setPresented(false);
      setLoadedId(null);
      return;
    }
    if (intent === 'people') setSeg('people');
    pendingTake.current = intent === 'take';
    // onShow normally comes in about half a second; never wait on it for ever.
    const t = setTimeout(() => setPresented(true), SHOW_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [groupId, intent]);

  useEffect(
    () => () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    },
    []
  );

  const takeAttendance = async () => {
    if (!groupId) return;
    const existing = sessions.find((s) => s.date === todayIso());
    const action = takeAttendanceAction({
      activePeople: people.filter((p) => p.active).length,
      hasToday: existing != null,
      isPro,
      totalSessions: existing ? 0 : await countSessions(),
      freeLimit: FREE_SESSION_LIMIT,
    });
    switch (action) {
      case 'addPeople':
        setSeg('people');
        return;
      case 'openToday':
        if (existing) setRollId(existing.id);
        return;
      case 'paywall':
        // The paywall can't present over this fullScreen sheet, nor while it slides away:
        // close it, and open the paywall on its onDismiss (fallback timer if that never comes).
        afterClose.queue(showPaywall);
        onClose();
        return;
      case 'create': {
        const id = await insertSession(groupId, todayIso());
        bumpData();
        setRollId(id);
        return;
      }
    }
  };

  useEffect(() => {
    if (!presented || !pendingTake.current || loadedId == null || loadedId !== groupId) return;
    pendingTake.current = false;
    takeAttendance();
  }, [presented, loadedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const markPresented = () => setPresented(true);

  const showSaved = (text: string) => {
    if (savedTimer.current) clearTimeout(savedTimer.current);
    setSaved(text);
    AccessibilityInfo.announceForAccessibility(text);
    Animated.timing(savedOpacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    savedTimer.current = setTimeout(() => {
      Animated.timing(savedOpacity, { toValue: 0, duration: 250, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setSaved(null);
      });
    }, SAVED_MS);
  };

  const rollClosed = (outcome: RollCallOutcome) => {
    setRollId(null);
    if (outcome.kind === 'saved') {
      setSeg('sessions');
      showSaved(savedMessage(outcome.counts));
    }
    // Rating asks after the 1st, 10th and 25th roll call (each once ever; see reviews.ts).
    countSessions()
      .then((n) => maybeRequestReviewAfterRollCall(n))
      .catch(() => {});
  };

  const addPerson = async () => {
    if (addMissing) {
      addHint.show(addMissing);
      addShake.shake();
      return;
    }
    if (!groupId) return;
    await insertPerson(groupId, newName);
    setNewName('');
    bumpData();
  };

  const addPasted = async () => {
    if (pasteMissing) {
      pasteHint.show(pasteMissing);
      pasteShake.shake();
      return;
    }
    if (!groupId) return;
    const n = await insertPeopleBulk(groupId, pasteText);
    setPasteOpen(false);
    setPasteText('');
    bumpData();
    if (n > 0) Alert.alert('Roster added', `${n} ${n === 1 ? 'person' : 'people'} added.`);
  };

  const openEdit = (p: Person) => {
    setEditPerson(p);
    setEditName(p.name);
    setEditNote(p.note);
  };

  const saveEdit = async () => {
    if (!editPerson) return;
    if (personMissing) {
      personHint.show(personMissing);
      personShake.shake();
      return;
    }
    await updatePerson(editPerson.id, editName, editNote);
    setEditPerson(null);
    bumpData();
  };

  const toggleActive = async () => {
    if (!editPerson) return;
    await setPersonActive(editPerson.id, !editPerson.active);
    setEditPerson(null);
    bumpData();
  };

  const removePerson = () => {
    if (!editPerson) return;
    Alert.alert('Delete this person?', 'Their attendance marks are deleted too. Use "Mark inactive" to keep history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deletePerson(editPerson.id);
          setEditPerson(null);
          bumpData();
        },
      },
    ]);
  };

  const openEditGroup = () => {
    if (!group) return;
    setGName(group.name);
    setGDetail(group.detail);
    setEditGroupOpen(true);
  };

  const saveGroup = async () => {
    if (groupMissing) {
      groupHint.show(groupMissing);
      groupShake.shake();
      return;
    }
    if (!group) return;
    await updateGroup(group.id, gName, gDetail);
    setEditGroupOpen(false);
    bumpData();
  };

  const removeGroup = () => {
    if (!group) return;
    Alert.alert('Delete this group?', 'Every person, session, and mark in it is erased. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete group',
        style: 'destructive',
        onPress: async () => {
          await deleteGroup(group.id);
          // iOS can't close this page while the edit sheet is still on it (the screen stays black):
          // close the sheet, and close the page on its onDismiss (fallback timer if that never comes).
          afterEditGroup.queue(onClose);
          setEditGroupOpen(false);
          bumpData();
        },
      },
    ]);
  };

  const activePeople = people.filter((p) => p.active);
  const inactivePeople = people.filter((p) => !p.active);
  const showTake = canTakeAttendance(activePeople.length);

  const renderSession = ({ item }: { item: Session }) => {
    const total = activePeople.length;
    return (
      <Pressable onPress={() => setRollId(item.id)}>
        <Card theme={theme} style={styles.sessionCard}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sessionDate, { color: theme.text }]}>{prettyDate(item.date)}</Text>
            {item.title ? (
              <Text style={[styles.sessionTitle, { color: theme.textSecondary }]} numberOfLines={1}>
                {item.title}
              </Text>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.sessionCount, { color: theme.success }]}>
              {item.presentCount}
              <Text style={{ color: theme.textFaint, fontWeight: fonts.weight.regular }}>/{Math.max(total, item.markedCount)}</Text>
            </Text>
            <Text style={[styles.sessionCountLabel, { color: theme.textFaint }]}>present</Text>
          </View>
        </Card>
      </Pressable>
    );
  };

  const renderPerson = ({ item }: { item: Person }) => (
    <Pressable onPress={() => openEdit(item)} style={[styles.personRow, { borderBottomColor: theme.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.personName, { color: item.active ? theme.text : theme.textFaint }]}>{item.name}</Text>
        {item.note ? <Text style={[styles.personNote, { color: theme.textFaint }]}>{item.note}</Text> : null}
      </View>
      <Text style={{ color: theme.textFaint }}>›</Text>
    </Pressable>
  );

  return (
    <Modal
      visible={groupId != null}
      animationType="slide"
      presentationStyle="fullScreen"
      supportedOrientations={SCREEN_ORIENTATIONS}
      onRequestClose={onClose}
      onShow={markPresented}
      onDismiss={afterClose.dismissed}
    >
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <Column style={styles.headerRow}>
            <Pressable onPress={onClose} hitSlop={10} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Groups">
              <Icon name="chevron-left" size={24} color={theme.accent} />
              <Text style={[styles.headerAction, { color: theme.accent }]}>Groups</Text>
            </Pressable>
            <Pressable onPress={openEditGroup} hitSlop={10}>
              <Text style={[styles.headerAction, { color: theme.accent }]}>Edit</Text>
            </Pressable>
          </Column>
        </View>
        <View style={[styles.titleBlock, column]}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {group?.name ?? ''}
          </Text>
          {group?.detail ? (
            <Text style={[styles.detail, { color: theme.textSecondary }]} numberOfLines={1}>
              {group.detail}
            </Text>
          ) : null}
        </View>

        <Column>
          <View style={[styles.segWrap, { backgroundColor: theme.cardAlt }]}>
            {(['sessions', 'people'] as Seg[]).map((s) => (
              <Pressable
                key={s}
                onPress={() => setSeg(s)}
                style={[styles.segBtn, seg === s && { backgroundColor: theme.card }]}
              >
                <Text style={[styles.segText, { color: seg === s ? theme.text : theme.textSecondary }]}>
                  {s === 'sessions' ? 'Attendance' : `People (${activePeople.length})`}
                </Text>
              </Pressable>
            ))}
          </View>
        </Column>

        {seg === 'sessions' ? (
          <Column fill>
            <FlatList
              data={sessions}
              keyExtractor={(s) => String(s.id)}
              renderItem={renderSession}
              contentContainerStyle={styles.list}
              ListHeaderComponent={
                showTake ? (
                  <View style={{ marginBottom: 14 }}>
                    <PillButton theme={theme} label="Take attendance today" onPress={takeAttendance} />
                  </View>
                ) : (
                  <View style={styles.noPeople}>
                    <Text style={[styles.empty, { color: theme.textSecondary, paddingBottom: 8 }]}>
                      Add the people in this group first. Then you can take attendance here.
                    </Text>
                    <PillButton theme={theme} kind="ghost" label="Add people" onPress={() => setSeg('people')} />
                  </View>
                )
              }
              ListEmptyComponent={
                showTake ? (
                  <Text style={[styles.empty, { color: theme.textSecondary }]}>
                    Nothing saved yet. Tap the button: everyone starts present, and you mark only the exceptions.
                  </Text>
                ) : null
              }
            />
          </Column>
        ) : (
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
            <Column fill>
              <FlatList
                data={[...activePeople, ...inactivePeople]}
                keyExtractor={(p) => String(p.id)}
                renderItem={renderPerson}
                contentContainerStyle={styles.list}
                ListHeaderComponent={
                  <View style={{ marginBottom: 10 }}>
                    <Animated.View style={[styles.addRow, { backgroundColor: theme.card, borderColor: theme.border }, addShake.style]}>
                      <TextInput
                        style={[styles.addInput, { color: theme.text }]}
                        value={newName}
                        onChangeText={setNewName}
                        placeholder="Add a name and press return"
                        placeholderTextColor={theme.textFaint}
                        returnKeyType="done"
                        blurOnSubmit={false}
                        onSubmitEditing={addPerson}
                        autoCapitalize="words"
                      />
                      <Pressable
                        onPress={addPerson}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: addMissing != null }}
                      >
                        <Text style={[styles.addBtn, { color: theme.accent, opacity: addMissing ? 0.4 : 1 }]}>Add</Text>
                      </Pressable>
                    </Animated.View>
                    <HintLine hint={addHint} theme={theme} style={styles.addHint} />
                    <Pressable onPress={() => setPasteOpen(true)} style={styles.pasteLink}>
                      <Text style={[styles.pasteText, { color: theme.accent }]}>Paste a whole roster…</Text>
                    </Pressable>
                  </View>
                }
                ListEmptyComponent={
                  <Text style={[styles.empty, { color: theme.textSecondary }]}>
                    Add each person once. Paste a list from your class roster or team sheet to do it in one go.
                  </Text>
                }
              />
            </Column>
            {showTake && (
              <View
                style={[
                  styles.bottomBar,
                  { backgroundColor: theme.card, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 12) + 4 },
                ]}
              >
                <Column style={styles.barColumn}>
                  <PillButton theme={theme} label="Take attendance today" onPress={takeAttendance} />
                </Column>
              </View>
            )}
          </KeyboardAvoidingView>
        )}

        {saved != null && (
          <Animated.View
            pointerEvents="none"
            style={[styles.savedWrap, { bottom: Math.max(insets.bottom, 12) + 16, opacity: savedOpacity }]}
          >
            <View style={[styles.saved, { backgroundColor: theme.text }]}>
              <Icon name="check-circle" size={18} color={theme.bg} />
              <Text style={[styles.savedText, { color: theme.bg }]}>{saved}</Text>
            </View>
          </Animated.View>
        )}

        <RollCall sessionId={rollId} onClose={rollClosed} />

        {/* Paste roster */}
        <Modal visible={pasteOpen} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setPasteOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: theme.bg }]}>
            <View style={styles.sheetHeader}>
              <Pressable onPress={() => setPasteOpen(false)} hitSlop={10}>
                <Text style={[styles.sheetAction, { color: theme.textSecondary }]}>Cancel</Text>
              </Pressable>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>Paste roster</Text>
              <Pressable
                onPress={addPasted}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityState={{ disabled: pasteMissing != null }}
              >
                <Text style={[styles.sheetAction, styles.sheetSave, { color: theme.accent, opacity: pasteMissing ? 0.4 : 1 }]}>Add</Text>
              </Pressable>
              <HintLine hint={pasteHint} theme={theme} style={styles.sheetHint} />
            </View>
            <Text style={[styles.hint, { color: theme.textSecondary }]}>One name per line, or separated by commas.</Text>
            <Animated.View style={[styles.pasteWrap, pasteShake.style]}>
              <TextInput
                style={[styles.pasteBox, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
                value={pasteText}
                onChangeText={setPasteText}
                multiline
                autoFocus
                placeholder={'Ava Johnson\nLiam Chen\nSofia Martinez'}
                placeholderTextColor={theme.textFaint}
                textAlignVertical="top"
              />
            </Animated.View>
            <LockOverlay />
          </View>
        </Modal>

        {/* Edit person */}
        <Modal visible={editPerson != null} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setEditPerson(null)}>
          <View style={[styles.sheet, { backgroundColor: theme.bg }]}>
            <View style={styles.sheetHeader}>
              <Pressable onPress={() => setEditPerson(null)} hitSlop={10}>
                <Text style={[styles.sheetAction, { color: theme.textSecondary }]}>Cancel</Text>
              </Pressable>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>Edit person</Text>
              <Pressable
                onPress={saveEdit}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityState={{ disabled: personMissing != null }}
              >
                <Text style={[styles.sheetAction, styles.sheetSave, { color: theme.accent, opacity: personMissing ? 0.4 : 1 }]}>Save</Text>
              </Pressable>
              <HintLine hint={personHint} theme={theme} style={styles.sheetHint} />
            </View>
            <Text style={[styles.label, { color: theme.textSecondary }]}>Name</Text>
            <Animated.View style={personShake.style}>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
                value={editName}
                onChangeText={setEditName}
                autoCapitalize="words"
              />
            </Animated.View>
            <Text style={[styles.label, { color: theme.textSecondary }]}>Note (optional)</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
              value={editNote}
              onChangeText={setEditNote}
              placeholder="Jersey 12 · parent: Dana"
              placeholderTextColor={theme.textFaint}
            />
            <View style={{ marginTop: 24, gap: 12 }}>
              <PillButton
                theme={theme}
                kind="ghost"
                label={editPerson?.active ? 'Mark inactive (keep history)' : 'Mark active again'}
                onPress={toggleActive}
              />
              <Pressable onPress={removePerson} style={{ alignSelf: 'center', padding: 8 }}>
                <Text style={{ color: theme.danger, fontSize: 15 }}>Delete person and their marks</Text>
              </Pressable>
            </View>
            <LockOverlay />
          </View>
        </Modal>

        {/* Edit group */}
        <Modal
          visible={editGroupOpen}
          animationType="slide"
          presentationStyle="formSheet"
          onRequestClose={() => setEditGroupOpen(false)}
          onDismiss={afterEditGroup.dismissed}
        >
          <View style={[styles.sheet, { backgroundColor: theme.bg }]}>
            <View style={styles.sheetHeader}>
              <Pressable onPress={() => setEditGroupOpen(false)} hitSlop={10}>
                <Text style={[styles.sheetAction, { color: theme.textSecondary }]}>Cancel</Text>
              </Pressable>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>Edit group</Text>
              <Pressable
                onPress={saveGroup}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityState={{ disabled: groupMissing != null }}
              >
                <Text style={[styles.sheetAction, styles.sheetSave, { color: theme.accent, opacity: groupMissing ? 0.4 : 1 }]}>Save</Text>
              </Pressable>
              <HintLine hint={groupHint} theme={theme} style={styles.sheetHint} />
            </View>
            <Text style={[styles.label, { color: theme.textSecondary }]}>Group name</Text>
            <Animated.View style={groupShake.style}>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
                value={gName}
                onChangeText={setGName}
              />
            </Animated.View>
            <Text style={[styles.label, { color: theme.textSecondary }]}>Detail</Text>
            <TextInput
              style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
              value={gDetail}
              onChangeText={setGDetail}
              placeholder="Fall 2026 · Room 214"
              placeholderTextColor={theme.textFaint}
            />
            <Pressable onPress={removeGroup} style={{ alignSelf: 'center', padding: 8, marginTop: 28 }}>
              <Text style={{ color: theme.danger, fontSize: 15 }}>Delete this group</Text>
            </Pressable>
            <LockOverlay />
          </View>
        </Modal>
        <LockOverlay />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  // The bar runs edge to edge; its row, side padding included, is held to the column (src/layout.ts).
  header: {
    paddingTop: 58,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  headerAction: { fontSize: 16, fontWeight: fonts.weight.semibold },
  backBtn: { flexDirection: 'row', alignItems: 'center', marginLeft: -6 },
  titleBlock: { paddingHorizontal: 20, paddingTop: 14 },
  title: { fontSize: 26, fontWeight: fonts.weight.bold, letterSpacing: -0.5 },
  detail: { fontSize: 14, marginTop: 2 },
  segWrap: { flexDirection: 'row', margin: 20, marginBottom: 6, borderRadius: 10, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segText: { fontSize: 14, fontWeight: fonts.weight.semibold },
  list: { padding: 20, paddingTop: 10, paddingBottom: 60 },
  sessionCard: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, paddingVertical: 14 },
  sessionDate: { fontSize: 16, fontWeight: fonts.weight.semibold },
  sessionTitle: { fontSize: 13, marginTop: 2 },
  sessionCount: { fontSize: 18, fontWeight: fonts.weight.bold },
  sessionCountLabel: { fontSize: 11 },
  empty: { textAlign: 'center', fontSize: 15, lineHeight: 22, padding: 20 },
  noPeople: { marginBottom: 14 },
  bottomBar: { paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  barColumn: { paddingHorizontal: 20 },
  savedWrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  saved: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  savedText: { fontSize: 15, fontWeight: fonts.weight.semibold },
  addRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  addInput: { flex: 1, fontSize: 16, paddingVertical: 12 },
  addBtn: { fontSize: 16, fontWeight: fonts.weight.bold, paddingLeft: 10 },
  pasteLink: { alignSelf: 'flex-start', paddingVertical: 8 },
  pasteText: { fontSize: 14, fontWeight: fonts.weight.semibold },
  personRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  personName: { fontSize: 17 },
  personNote: { fontSize: 12, marginTop: 2 },
  sheet: { flex: 1, padding: 20 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  sheetSave: { fontWeight: fonts.weight.bold },
  // Hangs just under Save, in the header's bottom margin, so nothing below moves.
  sheetHint: { position: 'absolute', right: 0, top: '100%', marginTop: 1 },
  addHint: { marginTop: 6 },
  sheetTitle: { fontSize: 17, fontWeight: fonts.weight.bold },
  sheetAction: { fontSize: 16 },
  hint: { fontSize: 13, marginBottom: 10 },
  pasteWrap: { flex: 1, maxHeight: 360 },
  pasteBox: { flex: 1, borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16, maxHeight: 360 },
  label: { fontSize: 12, fontWeight: fonts.weight.semibold, marginBottom: 6, marginTop: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 17 },
});
