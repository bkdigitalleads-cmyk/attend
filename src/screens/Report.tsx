import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { useTheme, fonts, Theme } from '../theme';
import { Card, DEVICE_NAME, PillButton, ProBadge, SectionTitle } from '../components';
import { useApp } from '../state';
import { exportCsv, getGroupReport, getGroups, Group, GroupReport } from '../db';
import { buildPreviewHtml, buildReportHtml, generateAndSharePdf } from '../report';
import { csvTapAction, pdfTapAction } from '../gating';
import { HINTS } from '../hints';
import { HintLine, useHint } from '../feedback';
import ReportPreview from './ReportPreview';
import { useAfterDismiss } from '../useAfterDismiss';
import { maybeRequestReviewAfterExport } from '../reviews';
import { personCountsText } from '../rollFlow';

/** How long the PDF button shows its check mark after a successful export. */
const DONE_MS = 1000;

export default function ReportScreen() {
  const theme = useTheme();
  const { isPro, showPaywall, showPaywallFor, dataVersion, settings } = useApp();
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [rep, setRep] = useState<GroupReport | null>(null);
  const [busy, setBusy] = useState<'pdf' | 'csv' | null>(null);
  const [pdfDone, setPdfDone] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const pdfHint = useHint();
  const csvHint = useHint();
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const gs = await getGroups();
    setGroups(gs);
    const id = groupId && gs.some((g) => g.id === groupId) ? groupId : (gs[0]?.id ?? null);
    setGroupId(id);
    setRep(id ? await getGroupReport(id) : null);
  }, [groupId]);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  useEffect(
    () => () => {
      if (doneTimer.current) clearTimeout(doneTimer.current);
    },
    []
  );

  const sessionCount = rep?.sessions.length ?? 0;

  const nothingYet = () =>
    Alert.alert('Nothing to export yet', 'Take attendance at least once, then create the report.');

  const runExport = async (kind: 'pdf' | 'csv', fn: () => Promise<void>) => {
    try {
      setPdfDone(false);
      setBusy(kind);
      await fn();
      if (kind === 'pdf') {
        setPdfDone(true);
        if (doneTimer.current) clearTimeout(doneTimer.current);
        doneTimer.current = setTimeout(() => setPdfDone(false), DONE_MS);
      }
      maybeRequestReviewAfterExport();
    } catch (e: any) {
      Alert.alert('Export failed', e?.message ?? 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const onPdf = () => {
    switch (pdfTapAction(isPro, sessionCount)) {
      case 'paywall':
        return showPaywall();
      case 'empty':
        return nothingYet();
      case 'preview':
        // Free: their own report, watermarked and read-only. Built from what this screen already shows.
        if (rep) setPreviewHtml(buildPreviewHtml(buildReportHtml(rep, settings)));
        return;
      case 'export':
        return runExport('pdf', async () => {
          if (groupId) await generateAndSharePdf(groupId);
        });
    }
  };

  const onCsv = () => {
    switch (csvTapAction(isPro, sessionCount)) {
      case 'paywall':
        return showPaywall();
      case 'empty':
      case 'preview':
        return nothingYet();
      case 'export':
        return runExport('csv', async () => {
          if (!groupId) return;
          const csv = await exportCsv(groupId);
          const file = new File(Paths.cache, 'attendance.csv');
          if (file.exists) file.delete();
          file.write(csv);
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Export attendance' });
          }
        });
    }
  };

  // "Get this report as a PDF": iOS can't present the upgrade screen while the preview is still
  // on screen or sliding away, so it opens on the preview's onDismiss (fallback timer if that never comes).
  const afterPreview = useAfterDismiss();
  const onPreviewGetPdf = () => {
    afterPreview.queue(() => showPaywallFor('reportPreview'));
    setPreviewHtml(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={[styles.title, { color: theme.text }]}>Report</Text>
      <Text style={[styles.sub, { color: theme.textSecondary }]}>
        Per-person totals and the full register, as a PDF your office, league, or board will accept.
      </Text>

      {groups.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.picker} contentContainerStyle={{ gap: 8 }}>
          {groups.map((g) => {
            const active = g.id === groupId;
            return (
              <Pressable
                key={g.id}
                onPress={() => setGroupId(g.id)}
                style={[styles.pickChip, { backgroundColor: active ? theme.accent : theme.card, borderColor: active ? theme.accent : theme.border }]}
              >
                <Text style={[styles.pickText, { color: active ? theme.onAccent : theme.text }]}>{g.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Stats, then Export, then By person: with a big group Create PDF stays on the first screen. */}
      {rep ? (
        <Card theme={theme} style={styles.statsCard}>
          <View style={styles.statRow}>
            <Stat label="Sessions" value={String(rep.sessions.length)} theme={theme} />
            <Stat label="People" value={String(rep.totals.length)} theme={theme} />
            <Stat label="Average" value={`${rep.avgPct}%`} theme={theme} />
          </View>
        </Card>
      ) : (
        <Card theme={theme} style={{ marginTop: 16 }}>
          <Text style={[styles.emptyRow, { color: theme.textSecondary }]}>Add a group and take attendance to see totals here.</Text>
        </Card>
      )}

      <SectionTitle theme={theme}>Export</SectionTitle>
      <Card theme={theme} style={styles.exportCard}>
        <View style={styles.exportTitleRow}>
          <Text style={[styles.exportTitle, { color: theme.text }]}>Attendance report PDF</Text>
          {!isPro && <ProBadge theme={theme} />}
        </View>
        <Text style={[styles.exportBody, { color: theme.textSecondary }]}>
          Summary per person plus the register grid (P / L / A / E by date), with a signature line. Print it or share it from your {DEVICE_NAME === 'iPad' ? 'iPad' : 'phone'}.
        </Text>
        <PillButton
          theme={theme}
          label={busy === 'pdf' ? 'Working…' : 'Create PDF'}
          onPress={onPdf}
          disabled={busy != null}
          onDisabledPress={() => pdfHint.show(HINTS.exportBusy)}
          busy={busy === 'pdf'}
          done={pdfDone}
        />
        <HintLine hint={pdfHint} theme={theme} style={styles.hint} />
      </Card>
      <Card theme={theme} style={styles.exportCard}>
        <View style={styles.exportTitleRow}>
          <Text style={[styles.exportTitle, { color: theme.text }]}>CSV spreadsheet</Text>
          {!isPro && <ProBadge theme={theme} />}
        </View>
        <Text style={[styles.exportBody, { color: theme.textSecondary }]}>
          One row per person per session. Opens in Excel, Numbers, or Google Sheets.
        </Text>
        <PillButton
          theme={theme}
          label={busy === 'csv' ? 'Working…' : 'Export CSV'}
          onPress={onCsv}
          disabled={busy != null}
          onDisabledPress={() => csvHint.show(HINTS.exportBusy)}
          kind="ghost"
        />
        <HintLine hint={csvHint} theme={theme} style={styles.hint} />
      </Card>

      {rep && (
        <>
          <SectionTitle theme={theme}>By person</SectionTitle>
          <Card theme={theme} style={{ paddingVertical: 4 }}>
            {rep.totals.length === 0 ? (
              <Text style={[styles.emptyRow, { color: theme.textSecondary }]}>No people yet.</Text>
            ) : (
              rep.totals.map((t, i) => (
                <View key={t.person.id} style={[styles.personRow, i > 0 && { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.personName, { color: t.person.active ? theme.text : theme.textFaint }]} numberOfLines={1}>
                      {t.person.name}
                    </Text>
                    <Text style={[styles.personCounts, { color: theme.textSecondary }]} numberOfLines={1}>
                      {personCountsText(t)}
                    </Text>
                  </View>
                  <View style={[styles.pctWrap, { backgroundColor: theme.cardAlt }]}>
                    <View style={[styles.pctBar, { width: `${t.pct}%`, backgroundColor: t.pct >= 90 ? theme.success : t.pct >= 75 ? theme.warn : theme.danger }]} />
                  </View>
                  <Text style={[styles.pct, { color: theme.text }]}>{t.pct}%</Text>
                </View>
              ))
            )}
          </Card>
        </>
      )}
      <ReportPreview
        html={previewHtml}
        onClose={() => setPreviewHtml(null)}
        onGetPdf={onPreviewGetPdf}
        onDismiss={afterPreview.dismissed}
      />
    </ScrollView>
  );
}

function Stat({ label, value, theme }: { label: string; value: string; theme: Theme }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.textFaint }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 60 },
  title: { fontSize: 26, fontWeight: fonts.weight.bold, letterSpacing: -0.5 },
  sub: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  picker: { marginTop: 14, flexGrow: 0 },
  pickChip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  pickText: { fontSize: 14, fontWeight: fonts.weight.semibold },
  statsCard: { marginTop: 16, paddingVertical: 16 },
  statRow: { flexDirection: 'row', justifyContent: 'space-around' },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: fonts.weight.bold },
  statLabel: { fontSize: 12, marginTop: 2 },
  personRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 8 },
  personName: { fontSize: 15, fontWeight: fonts.weight.medium },
  personCounts: { fontSize: 12, marginTop: 2 },
  pctWrap: { width: 54, height: 6, borderRadius: 3, overflow: 'hidden' },
  pctBar: { height: '100%', borderRadius: 3 },
  pct: { width: 42, textAlign: 'right', fontSize: 14, fontWeight: fonts.weight.bold },
  emptyRow: { fontSize: 14, paddingVertical: 8 },
  exportCard: { marginBottom: 12, gap: 10 },
  exportTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exportTitle: { fontSize: 16, fontWeight: fonts.weight.semibold },
  exportBody: { fontSize: 13, lineHeight: 18 },
  hint: { textAlign: 'center', marginTop: -2 },
});
