import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, fonts } from '../theme';
import { useApp } from '../state';
import { LockOverlay } from '../LockGate';
import { nextDayHint } from '../hints';
import { HintLine, useHint } from '../feedback';
import { Column, PillButton, SCREEN_ORIENTATIONS } from '../components';
import { column } from '../layout';
import { Icon } from '../icons';
import { ROLL_TIP, shouldShowRollTip, type StatusCounts } from '../rollFlow';
import { selectedChip, statusColor } from '../chipColors';
import {
  countSessions,
  deleteSession,
  getMarks,
  getPeople,
  getSession,
  Mark,
  Person,
  Session,
  setAllMarks,
  setMark,
  shiftDate,
  Status,
  STATUSES,
  STATUS_LABEL,
  STATUS_SHORT,
  todayIso,
  updateSession,
  prettyDate,
} from '../db';

/** Set by the first "Save attendance" on this install: the first-run tip stops showing. */
const ROLL_TIP_DONE_KEY = 'attend.rollTipDone.v1';

/** How the roll call was left. Every tap is already saved, so "back" keeps the marks too. */
export type RollCallOutcome = { kind: 'saved'; counts: StatusCounts } | { kind: 'back' } | { kind: 'deleted' };

/**
 * The roll-call screen: everyone starts Present when the session is created,
 * so taking attendance is one tap per exception. Tapping a chip saves at once;
 * "Save attendance" confirms and returns to the group with the totals.
 */
export default function RollCall({
  sessionId,
  onClose,
}: {
  sessionId: number | null;
  onClose: (outcome: RollCallOutcome) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { bumpData } = useApp();
  const [session, setSession] = useState<Session | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState('');
  const [showTip, setShowTip] = useState(false);
  const dateHint = useHint();
  // Mark writes run one after another; Save waits for the last one before the group screen reloads.
  const writes = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback(async () => {
    if (!sessionId) return;
    const s = await getSession(sessionId);
    setSession(s);
    setTitle(s?.title ?? '');
    if (s) {
      setPeople(await getPeople(s.groupId));
      setMarks(await getMarks(s.id));
    }
  }, [sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (sessionId == null) return;
    let live = true;
    (async () => {
      const done = (await AsyncStorage.getItem(ROLL_TIP_DONE_KEY)) === '1';
      const show = shouldShowRollTip(done, done ? 0 : await countSessions());
      if (live) setShowTip(show);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [sessionId]);

  const tap = async (personId: number, status: Status) => {
    if (!session) return;
    Haptics.selectionAsync().catch(() => {});
    setMarks((m) => ({ ...m, [personId]: { sessionId: session.id, personId, status, note: '' } }));
    const write = writes.current.then(() => setMark(session.id, personId, status));
    writes.current = write.catch(() => {});
    await write;
    bumpData();
  };

  const allPresent = async () => {
    if (!session) return;
    await setAllMarks(session.id, session.groupId, 'present');
    await load();
    bumpData();
  };

  const moveDate = async (days: number) => {
    if (!session) return;
    const next = shiftDate(session.date, days);
    if (next > todayIso()) {
      const why = nextDayHint(session.date, todayIso());
      if (why) dateHint.show(why);
      return;
    }
    await updateSession(session.id, next, session.title, session.note);
    await load();
    bumpData();
  };

  const saveTitle = async () => {
    if (!session) return;
    setEditingTitle(false);
    await updateSession(session.id, session.date, title, session.note);
    await load();
    bumpData();
  };

  const back = () => onClose({ kind: 'back' });

  const save = async () => {
    if (!session) return back();
    if (editingTitle) await saveTitle();
    await writes.current;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setShowTip(false);
    AsyncStorage.setItem(ROLL_TIP_DONE_KEY, '1').catch(() => {});
    bumpData();
    onClose({
      kind: 'saved',
      counts: { present: counts.present, late: counts.late, absent: counts.absent, excused: counts.excused },
    });
  };

  const remove = () => {
    if (!session) return;
    Alert.alert('Delete this day?', 'All marks for this date are removed. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteSession(session.id);
          bumpData();
          onClose({ kind: 'deleted' });
        },
      },
    ]);
  };

  const counts = STATUSES.reduce(
    (acc, s) => {
      acc[s] = people.filter((p) => marks[p.id]?.status === s).length;
      return acc;
    },
    {} as Record<Status, number>
  );

  const renderPerson = ({ item }: { item: Person }) => {
    const current = marks[item.id]?.status;
    return (
      <View style={[styles.row, { borderBottomColor: theme.border }]}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.chips}>
          {STATUSES.map((s) => {
            const active = current === s;
            // Selected: at least 4.5:1 in both themes (white or the dark ink, see chipColors.ts).
            const sel = selectedChip(theme, s);
            return (
              <Pressable
                key={s}
                onPress={() => tap(item.id, s)}
                accessibilityLabel={`${item.name} ${STATUS_LABEL[s]}`}
                accessibilityState={{ selected: active }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? sel.bg : theme.card,
                    borderColor: active ? sel.bg : theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? sel.fg : theme.textSecondary }]}>
                  {STATUS_SHORT[s]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={sessionId != null}
      animationType="slide"
      presentationStyle="fullScreen"
      supportedOrientations={SCREEN_ORIENTATIONS}
      onRequestClose={back}
    >
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.card }]}>
          <Column style={styles.headerRow}>
            <View style={styles.headerSide}>
              <Pressable
                onPress={back}
                hitSlop={10}
                style={styles.backBtn}
                accessibilityRole="button"
                accessibilityLabel="Back"
                accessibilityHint="Your marks are kept"
              >
                <Icon name="chevron-left" size={24} color={theme.accent} />
                <Text style={[styles.headerAction, { color: theme.accent }]}>Back</Text>
              </Pressable>
            </View>
            <View style={styles.dateRow}>
              <Pressable onPress={() => moveDate(-1)} hitSlop={10}>
                <Text style={[styles.arrow, { color: theme.accent }]}>‹</Text>
              </Pressable>
              <Text style={[styles.date, { color: theme.text }]}>{session ? prettyDate(session.date, false) : ''}</Text>
              <Pressable
                onPress={() => moveDate(1)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Next day"
                accessibilityState={{ disabled: !session || nextDayHint(session.date, todayIso()) != null }}
              >
                <Text style={[styles.arrow, { color: session && session.date < todayIso() ? theme.accent : theme.border }]}>›</Text>
              </Pressable>
            </View>
            {/* Same width as the left side, so the date stays centered. */}
            <View style={styles.headerSide} />
          </Column>
          {dateHint.text && (
            <View style={styles.dateHintWrap} pointerEvents="none">
              <View style={[styles.dateHint, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <HintLine hint={dateHint} theme={theme} />
              </View>
            </View>
          )}
        </View>

        <View style={[styles.titleRow, column]}>
          {editingTitle ? (
            <TextInput
              style={[styles.titleInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.card }]}
              value={title}
              onChangeText={setTitle}
              placeholder="Add a note for this day (optional)"
              placeholderTextColor={theme.textFaint}
              autoFocus
              onBlur={saveTitle}
              onSubmitEditing={saveTitle}
              returnKeyType="done"
            />
          ) : (
            <Pressable onPress={() => setEditingTitle(true)} hitSlop={6}>
              <Text style={[styles.titleText, { color: session?.title ? theme.text : theme.textFaint }]}>
                {session?.title || 'Add a note for this day (optional)'}
              </Text>
            </Pressable>
          )}
        </View>

        <View style={[styles.summary, column]}>
          {STATUSES.map((s) => (
            <View key={s} style={styles.summaryItem}>
              <Text style={[styles.summaryNum, { color: statusColor(theme, s) }]}>{counts[s]}</Text>
              <Text style={[styles.summaryLabel, { color: theme.textFaint }]}>{STATUS_LABEL[s]}</Text>
            </View>
          ))}
          <Pressable onPress={allPresent} style={[styles.allBtn, { borderColor: theme.accent }]}>
            <Text style={[styles.allBtnText, { color: theme.accent }]}>All present</Text>
          </Pressable>
        </View>
        {showTip && <Text style={[styles.tip, column, { color: theme.textSecondary }]}>{ROLL_TIP}</Text>}

        <Column fill>
          <FlatList
            data={people}
            keyExtractor={(p) => String(p.id)}
            renderItem={renderPerson}
            contentContainerStyle={{ paddingBottom: 16 }}
            ListEmptyComponent={
              <Text style={[styles.empty, { color: theme.textSecondary }]}>
                No people in this group yet. Go back and add the roster under People.
              </Text>
            }
            ListFooterComponent={
              session ? (
                <Pressable onPress={remove} hitSlop={6} style={styles.deleteLink} accessibilityRole="button">
                  <Text style={[styles.deleteText, { color: theme.danger }]}>Delete this day</Text>
                </Pressable>
              ) : null
            }
          />
        </Column>
        <View
          style={[
            styles.saveBar,
            { backgroundColor: theme.card, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 12) + 4 },
          ]}
        >
          <Column style={styles.barColumn}>
            <PillButton theme={theme} label="Save attendance" onPress={save} />
          </Column>
        </View>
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
    zIndex: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  headerAction: { fontSize: 16, fontWeight: fonts.weight.semibold },
  headerSide: { width: 84 },
  backBtn: { flexDirection: 'row', alignItems: 'center', marginLeft: -6 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // Floats just under the date, over the list, so the rows don't jump while someone is tapping.
  dateHintWrap: { position: 'absolute', top: '100%', left: 0, right: 0, alignItems: 'center', marginTop: 6 },
  dateHint: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  arrow: { fontSize: 28, fontWeight: fonts.weight.bold, paddingHorizontal: 6 },
  date: { fontSize: 17, fontWeight: fonts.weight.bold },
  titleRow: { paddingHorizontal: 20, paddingTop: 12 },
  titleText: { fontSize: 15 },
  titleInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15 },
  summary: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 14 },
  summaryItem: { alignItems: 'center' },
  summaryNum: { fontSize: 18, fontWeight: fonts.weight.bold },
  summaryLabel: { fontSize: 10 },
  tip: { fontSize: 13, lineHeight: 18, paddingHorizontal: 20, paddingBottom: 10, marginTop: -2 },
  allBtn: { marginLeft: 'auto', borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  allBtnText: { fontSize: 13, fontWeight: fonts.weight.semibold },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  name: { flex: 1, fontSize: 17, fontWeight: fonts.weight.medium },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 15, fontWeight: fonts.weight.bold },
  empty: { padding: 32, textAlign: 'center', fontSize: 15, lineHeight: 22 },
  deleteLink: { alignSelf: 'center', paddingVertical: 18, paddingHorizontal: 12 },
  deleteText: { fontSize: 14 },
  saveBar: { paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  barColumn: { paddingHorizontal: 20 },
});
