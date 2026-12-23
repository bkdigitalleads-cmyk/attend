import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, fonts } from '../theme';
import { Column, PillButton, SCREEN_ORIENTATIONS } from '../components';
import { LockOverlay } from '../LockGate';

/**
 * Free users: a read-only look at their own report before the upgrade screen.
 * `html` comes from buildPreviewHtml (the real report plus a "Preview" mark on
 * every page). This screen has no print, share, copy or save path on purpose:
 * no expo-print, no expo-sharing, no file writes, JavaScript off in the
 * WebView, no text selection, no long-press menu, no link previews, and it
 * never navigates anywhere. tests/gating.test.ts checks these props.
 */
export default function ReportPreview({
  html,
  onClose,
  onGetPdf,
  onDismiss,
}: {
  html: string | null;
  onClose: () => void;
  onGetPdf: () => void;
  /** The Modal's onDismiss (iOS): the preview has fully gone, so the upgrade screen can open. */
  onDismiss?: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={html != null}
      animationType="slide"
      presentationStyle="fullScreen"
      supportedOrientations={SCREEN_ORIENTATIONS}
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <View
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top, 20) + 8, backgroundColor: theme.card, borderBottomColor: theme.border },
          ]}
        >
          <Column style={styles.headerRow}>
            <Text style={[styles.title, { color: theme.text }]}>Report preview</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
              <Text style={[styles.close, { color: theme.textSecondary }]}>✕</Text>
            </Pressable>
          </Column>
        </View>

        {html != null && (
          <WebView
            style={styles.web}
            source={{ html }}
            originWhitelist={['*']}
            onShouldStartLoadWithRequest={(req) => req.url.startsWith('about:')}
            javaScriptEnabled={false}
            textInteractionEnabled={false}
            menuItems={[]}
            suppressMenuItems={['cut', 'copy', 'paste', 'replace', 'select', 'selectAll', 'translate', 'lookup', 'share']}
            allowsLinkPreview={false}
            dataDetectorTypes="none"
            allowsBackForwardNavigationGestures={false}
            setSupportMultipleWindows={false}
            cacheEnabled={false}
            incognito
            accessibilityLabel="Preview of your attendance report"
          />
        )}

        <View
          style={[
            styles.bottom,
            { backgroundColor: theme.bg, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <Column style={styles.barColumn}>
            <PillButton theme={theme} label="Get this report as a PDF" onPress={onGetPdf} />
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
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  title: { fontSize: 17, fontWeight: fonts.weight.bold },
  close: { fontSize: 22, paddingHorizontal: 4 },
  web: { flex: 1, backgroundColor: '#DFE3EC' },
  bottom: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  barColumn: { paddingHorizontal: 20 },
});
