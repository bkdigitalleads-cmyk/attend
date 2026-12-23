import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PurchasesOffering, PurchasesPackage } from 'react-native-purchases';
import { useTheme, fonts } from '../theme';
import { Column, PillButton } from '../components';
import { column } from '../layout';
import { useApp } from '../state';
import {
  getOffering,
  purchasePackage,
  restorePurchases,
  isBillingAvailable,
} from '../purchases';
import { getTrialEligibleIds, trialLabel } from '../trial';
import { cancelTrialReminder, scheduleTrialReminderIfTrial } from '../reminder';
import { maybeRequestReview } from '../reviews';
import { HINTS } from '../hints';
import { HintLine, useHint } from '../feedback';
import { Icon, type IconName } from '../icons';

/** On the first-launch paywall the ✕ appears after this delay. */
const ONBOARDING_CLOSE_DELAY_MS = 3000;

/** After a successful purchase, Continue shows its check mark this long before the screen closes. */
const DONE_MS = 1000;

/** Text in the pinned bar grows at most this much with large Dynamic Type, so the bar never pushes Continue off screen. */
const BAR_TEXT_SCALE = 1.3;

// Copy lever 1: the word "free" sits next to a feature.
const FEATURES: { icon: IconName; title: string; sub: string; free?: boolean }[] = [
  { icon: 'check-circle', title: 'Take roll in one tap', sub: 'Everyone starts present. Tap only the exceptions.', free: true },
  { icon: 'file-text', title: 'Attendance report PDF', sub: 'Per-person totals and the full register grid, ready to hand in.' },
  { icon: 'users', title: 'Unlimited groups and sessions', sub: 'Every class, team, room, or crew you run.' },
  { icon: 'grid', title: 'CSV export', sub: 'Every mark as a spreadsheet, yours to keep.' },
  { icon: 'lock', title: 'Face ID lock', sub: 'Your roster stays your business.' },
];

const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

function perUnit(pkg: PurchasesPackage | undefined, unit: 'week' | 'year'): string {
  return pkg ? `${pkg.product.priceString}/${unit}` : '';
}

export default function PaywallModal({ privacyUrl, onboarding = false }: { privacyUrl: string; onboarding?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // The plans and Continue sit in a pinned bar, so they are always on screen; only the
  // headline and feature list scroll. Below 700 pt (iPhone SE) the feature rows drop
  // their second line. Checked in the web renderer at 375x667, 390x844, 402x874, 440x956.
  const { height } = useWindowDimensions();
  const compact = height < 700;
  const scrollRef = useRef<ScrollView>(null);
  const [scrollBox, setScrollBox] = useState({ view: 0, content: 0 });
  const { paywallVisible, paywallModalVisible, paywallShown, paywallContext, hidePaywall, setIsPro } = useApp();
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);
  const [selected, setSelected] = useState<PurchasesPackage | null>(null);
  // Product ids whose free trial this Apple ID can still get (RevenueCat eligibility check).
  const [trialEligible, setTrialEligible] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [bought, setBought] = useState(false);
  const continueHint = useHint();
  const [restoring, setRestoring] = useState(false);
  const [canClose, setCanClose] = useState(!onboarding);

  useEffect(() => {
    if (!paywallVisible || !onboarding) return;
    setCanClose(false);
    const t = setTimeout(() => setCanClose(true), ONBOARDING_CLOSE_DELAY_MS);
    return () => clearTimeout(t);
  }, [paywallVisible, onboarding]);

  useEffect(() => {
    if (!paywallVisible) return;
    setBought(false);
    setLoading(true);
    (async () => {
      const off = await getOffering();
      setOffering(off);
      setTrialEligible(await getTrialEligibleIds(off?.availablePackages ?? []));
      // Yearly is the primary plan: it is the only one that has converted (90 days to Nov 2026:
      // 4 weekly trials, none paid). Without Yearly in the offering, Weekly leads as before.
      // During a launch offer the Lifetime price is set to 0 in App Store Connect; then it leads.
      const freeLifetime = off?.lifetime && off.lifetime.product.price === 0 ? off.lifetime : null;
      const primary =
        freeLifetime ?? off?.annual ?? off?.weekly ?? off?.lifetime ?? off?.availablePackages?.[0] ?? null;
      setSelected(primary);
      setLoading(false);
    })();
  }, [paywallVisible]);

  // If the feature list runs past the fold, flash the scroll bar once so it is clear it scrolls.
  const overflows = scrollBox.view > 0 && scrollBox.content > scrollBox.view + 1;
  useEffect(() => {
    if (!paywallVisible || loading || !overflows) return;
    const t = setTimeout(() => scrollRef.current?.flashScrollIndicators(), 500);
    return () => clearTimeout(t);
  }, [paywallVisible, loading, overflows]);

  const buy = async () => {
    if (!selected) return;
    setPurchasing(true);
    const res = await purchasePackage(selected);
    setPurchasing(false);
    if (res.ok && res.isPro) {
      setIsPro(true);
      // A check mark on Continue for about a second, then close.
      setBought(true);
      // Only does anything when this purchase started a free trial and notifications are allowed.
      const reminder = scheduleTrialReminderIfTrial();
      await new Promise((r) => setTimeout(r, DONE_MS));
      hidePaywall();
      const reminded = await reminder;
      Alert.alert(
        'You’re all set',
        `Pro is on. Take roll, then export the report whenever you need it.${
          reminded ? ' We’ll remind you 1 day before your trial ends.' : ''
        }`,
        [{ text: 'OK', onPress: () => onboarding && maybeRequestReview('purchase') }]
      );
    } else if (!res.userCancelled && res.error) {
      Alert.alert('Purchase failed', res.error);
    }
  };

  const onRestore = async () => {
    if (restoring) return;
    setRestoring(true);
    const res = await restorePurchases();
    setRestoring(false);
    if (res.ok) cancelTrialReminder();
    if (res.ok && res.isPro) {
      setIsPro(true);
      hidePaywall();
      Alert.alert('Restored', 'Your Pro purchase is active again.');
    } else if (res.ok) {
      Alert.alert('No purchases found', 'We couldn’t find a previous Pro purchase on this Apple ID.');
    } else {
      Alert.alert('Restore failed', res.error ?? 'Please try again.');
    }
  };

  const lifetimeFree = (offering?.lifetime?.product.price ?? 1) === 0;
  // Order: Yearly (primary), Weekly, Lifetime (anchor). Lifetime leads while it is free.
  const rank = (p: PurchasesPackage) =>
    p.packageType === 'LIFETIME' && lifetimeFree
      ? -1
      : p.packageType === 'ANNUAL' ? 0 : p.packageType === 'WEEKLY' ? 1 : p.packageType === 'LIFETIME' ? 2 : 3;
  const packages = [...(offering?.availablePackages ?? [])].sort((a, b) => rank(a) - rank(b));

  const weeklyPkg = packages.find((p) => p.packageType === 'WEEKLY');
  const annualPkg = packages.find((p) => p.packageType === 'ANNUAL');
  const weeklyTrial = trialLabel(weeklyPkg, trialEligible);
  const annualTrial = trialLabel(annualPkg, trialEligible);
  // The subtitle, button, "No payment now" and legal line all describe the selected plan.
  const selectedTrial = selected ? trialLabel(selected, trialEligible) : null;

  const fmt = (n: number, cur?: string) =>
    n.toLocaleString(undefined, { style: 'currency', currency: cur ?? 'USD' });
  // Copy lever 4: the per-week equivalent of Yearly, and the yearly cost of Weekly.
  const annualPerWeek = annualPkg?.product.price
    ? `About ${fmt(annualPkg.product.price / 52, annualPkg.product.currencyCode)} a week`
    : null;
  const weeklyPerYear = weeklyPkg?.product.price
    ? `${fmt(weeklyPkg.product.price * 52, weeklyPkg.product.currencyCode)}/yr`
    : null;

  // Always-visible 3.1.2(c) disclosure for the selected plan, built from whatever StoreKit returned.
  const trialPart = selectedTrial
    ? `; it starts with ${selectedTrial} and you are not charged until the trial ends`
    : '';
  const selectedDisclosure =
    selected?.packageType === 'WEEKLY'
      ? `Weekly ${perUnit(selected, 'week')} is an auto-renewing subscription billed once per week until cancelled${trialPart}.`
      : selected?.packageType === 'ANNUAL'
        ? `Yearly ${perUnit(selected, 'year')} is an auto-renewing subscription billed once per year until cancelled${trialPart}.`
        : selected?.packageType === 'LIFETIME'
          ? lifetimeFree
            ? 'Lifetime is a one-time purchase, free right now as a launch offer.'
            : `Lifetime ${selected.product.priceString} is a one-time purchase.`
          : null;
  const disclosure =
    (selectedDisclosure ??
      'Pro is offered as a Weekly or Yearly auto-renewing subscription, or a one-time Lifetime purchase.') +
    ' Cancel anytime in your Apple ID settings.';

  return (
    <Modal
      visible={paywallModalVisible}
      onShow={paywallShown}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => canClose && hidePaywall()}
    >
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <ScrollView
          ref={scrollRef}
          style={styles.scrollArea}
          contentContainerStyle={[styles.scroll, column]}
          onLayout={(e) => {
            const view = e.nativeEvent.layout.height;
            setScrollBox((b) => (b.view === view ? b : { ...b, view }));
          }}
          onContentSizeChange={(_w, content) => setScrollBox((b) => (b.content === content ? b : { ...b, content }))}
        >
          {/* Holds its space while hidden so nothing jumps when the ✕ appears. */}
          <Pressable
            onPress={hidePaywall}
            disabled={!canClose}
            hitSlop={12}
            style={[styles.close, { opacity: canClose ? 1 : 0 }]}
            accessibilityLabel="Close"
            accessibilityElementsHidden={!canClose}
          >
            <Text style={[styles.closeText, { color: theme.textFaint }]}>✕</Text>
          </Pressable>

          <Text style={[styles.title, compact && styles.titleCompact, { color: theme.text }]}>
            {paywallContext === 'reportPreview' ? 'Hand in this report.' : 'Take roll in seconds.\nHand in the report.'}
          </Text>
          <Text style={[styles.subtitle, compact && styles.subtitleCompact, { color: theme.textSecondary }]}>
            {lifetimeFree
              ? 'Launch offer: Pro is free right now. Get it once and keep it forever.'
              : `${selectedTrial ? `Start with ${selectedTrial}. ` : ''}Every group, every session, and the PDF attendance report your office or league asks for.`}
          </Text>

          <View style={[styles.features, compact && styles.featuresCompact]}>
            {FEATURES.map((f) => (
              <View key={f.title} style={styles.feature}>
                <Icon name={f.icon} size={20} color={theme.accent} style={styles.featureIcon} />
                <View style={{ flex: 1 }}>
                  <View style={styles.featureTitleRow}>
                    <Text style={[styles.featureTitle, { color: theme.text }]}>{f.title}</Text>
                    {f.free && (
                      <View style={[styles.freeTag, { backgroundColor: theme.accentSoft }]}>
                        <Text style={[styles.freeTagText, { color: theme.accent }]}>FREE</Text>
                      </View>
                    )}
                  </View>
                  {!compact && <Text style={[styles.featureSub, { color: theme.textSecondary }]}>{f.sub}</Text>}
                </View>
              </View>
            ))}
          </View>

        </ScrollView>

        {/*
          Pinned bar: plans, Continue, then the App Review guideline 3.1.2(c)
          lines (title, length, price and functional Terms of Use (EULA) +
          Privacy Policy links). Outside the ScrollView on purpose, so the plans
          and the button are always on screen; the legal lines render even with
          no products.
        */}
        <View style={[styles.bottom, { borderTopColor: theme.border, backgroundColor: theme.bg, paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Column style={styles.bottomColumn}>
            {loading ? (
              <ActivityIndicator style={{ marginVertical: 24 }} color={theme.accent} />
            ) : packages.length === 0 || !isBillingAvailable() ? (
              <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.unavailable, { color: theme.textSecondary }]}>
                Purchases aren’t available right now. Please try again later.
              </Text>
            ) : (
              <View style={styles.packages}>
                {packages.map((p) => {
                  const active = selected?.identifier === p.identifier;
                  const isAnnual = p.packageType === 'ANNUAL';
                  const isLifetime = p.packageType === 'LIFETIME';
                  const isWeekly = p.packageType === 'WEEKLY';
                  const title = isWeekly ? 'Weekly' : isAnnual ? 'Yearly' : isLifetime ? 'Lifetime' : p.product.title;
                  // 3.1.2(c) on the row itself: trial length, then the price after it.
                  const line = isWeekly
                    ? weeklyTrial
                      ? `${weeklyTrial}, then ${p.product.priceString}/week`
                      : `${p.product.priceString}/week`
                    : isAnnual
                      ? annualTrial
                        ? `${annualTrial}, then ${p.product.priceString}/year`
                        : `${p.product.priceString}/year`
                      : isLifetime
                        ? lifetimeFree
                          ? 'Free right now, keep forever'
                          : 'Pay once, keep forever'
                        : '';
                  // Yearly is the best value; without Yearly, Weekly keeps its old tag.
                  const tag = lifetimeFree
                    ? isLifetime ? 'LAUNCH OFFER' : null
                    : isAnnual ? 'BEST VALUE' : isWeekly && !annualPkg ? 'MOST POPULAR' : null;
                  return (
                    <Pressable
                      key={p.identifier}
                      onPress={() => setSelected(p)}
                      style={[
                        styles.pkg,
                        {
                          borderColor: active ? theme.accent : theme.border,
                          backgroundColor: active ? theme.accentSoft : theme.card,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={styles.pkgTitleRow}>
                          <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.pkgTitle, { color: theme.text }]}>{title}</Text>
                          {tag && (
                            <View style={[styles.popular, { backgroundColor: theme.highlight }]}>
                              <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={styles.popularText}>{tag}</Text>
                            </View>
                          )}
                        </View>
                        <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.pkgLine, { color: isWeekly || isAnnual || (isLifetime && lifetimeFree) ? theme.accent : theme.textSecondary }]}>
                          {line}
                        </Text>
                        {isAnnual && annualPerWeek && (
                          <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.pkgEquiv, { color: theme.textFaint }]}>{annualPerWeek}</Text>
                        )}
                        {isWeekly && weeklyPerYear && (
                          <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.pkgEquiv, { color: theme.textFaint }]}>{weeklyPerYear} if kept all year</Text>
                        )}
                      </View>
                      <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.pkgPrice, { color: theme.text }]}>
                        {isLifetime && lifetimeFree ? 'Free' : p.product.priceString}
                        <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={{ color: theme.textSecondary, fontSize: 13 }}>
                          {isAnnual ? '/yr' : isWeekly ? '/wk' : ''}
                        </Text>
                      </Text>
                    </Pressable>
                  );
                })}
                {/* Copy lever 2: the button says Continue, never Subscribe. */}
                <PillButton
                  theme={theme}
                  label={
                    purchasing
                      ? 'One moment…'
                      : lifetimeFree && selected?.packageType === 'LIFETIME'
                        ? 'Get Pro free'
                        : selectedTrial
                          ? `Continue with ${selectedTrial}`
                          : 'Continue'
                  }
                  onPress={buy}
                  disabled={purchasing || bought || !selected}
                  onDisabledPress={() => !selected && continueHint.show(HINTS.pickPlan)}
                  busy={purchasing}
                  done={bought}
                />
                <HintLine hint={continueHint} theme={theme} style={styles.hint} />
                {/* Copy lever 3: "No payment now" on trial tiers. */}
                {selected?.packageType === 'LIFETIME' ? (
                  <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.noPayment, { color: theme.success }]}>
                    {lifetimeFree ? '✓ Free, no subscription, yours for good' : '✓ One-time purchase, no subscription'}
                  </Text>
                ) : selectedTrial ? (
                  <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.noPayment, { color: theme.success }]}>✓ No payment now</Text>
                ) : null}
              </View>
            )}
            <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalText, { color: theme.textSecondary }]}>
              Attendance Tracker Pro. {disclosure}
            </Text>
            <View style={styles.legalLinks}>
              <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalLink, { color: theme.accent }]} onPress={onRestore}>
                {restoring ? 'Restoring…' : 'Restore purchases'}
              </Text>
              <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalDot, { color: theme.textFaint }]}>·</Text>
              <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalLink, { color: theme.accent }]} onPress={() => Linking.openURL(TERMS_URL)}>
                Terms of Use (EULA)
              </Text>
              <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalDot, { color: theme.textFaint }]}>·</Text>
              <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalLink, { color: theme.accent }]} onPress={() => Linking.openURL(privacyUrl)}>
                Privacy Policy
              </Text>
            </View>
          </Column>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollArea: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 14 },
  close: { alignSelf: 'flex-end', padding: 4 },
  closeText: { fontSize: 22 },
  title: { fontSize: 26, fontWeight: fonts.weight.bold, letterSpacing: -0.5, marginTop: 4 },
  titleCompact: { fontSize: 23 },
  subtitle: { fontSize: 15, lineHeight: 21, marginTop: 6, marginBottom: 16 },
  subtitleCompact: { fontSize: 14, lineHeight: 19, marginBottom: 12 },
  features: { gap: 10 },
  featuresCompact: { gap: 7 },
  feature: { flexDirection: 'row', gap: 11, alignItems: 'flex-start' },
  featureIcon: { marginTop: 1 },
  featureTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureTitle: { fontSize: 15, fontWeight: fonts.weight.semibold },
  featureSub: { fontSize: 13, lineHeight: 18, marginTop: 1 },
  freeTag: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  freeTagText: { fontSize: 10, fontWeight: fonts.weight.bold, letterSpacing: 0.5 },
  packages: { gap: 8 },
  pkg: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9 },
  pkgTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pkgTitle: { fontSize: 16, fontWeight: fonts.weight.semibold },
  popular: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  popularText: { fontSize: 9, fontWeight: fonts.weight.bold, color: '#141B2E', letterSpacing: 0.5 },
  pkgLine: { fontSize: 12, fontWeight: fonts.weight.semibold, marginTop: 2 },
  pkgEquiv: { fontSize: 11, marginTop: 1 },
  pkgPrice: { fontSize: 17, fontWeight: fonts.weight.bold, marginLeft: 10 },
  unavailable: { textAlign: 'center', marginVertical: 12, fontSize: 15 },
  noPayment: { fontSize: 13, textAlign: 'center', fontWeight: fonts.weight.semibold },
  hint: { textAlign: 'center' },
  // The bar runs edge to edge; what is in it, side padding included, is held to the column (src/layout.ts).
  bottom: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  bottomColumn: { paddingHorizontal: 20, gap: 6 },
  legalText: { fontSize: 11, lineHeight: 15, textAlign: 'center' },
  legalLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 6 },
  legalLink: { fontSize: 12, fontWeight: fonts.weight.semibold, textDecorationLine: 'underline' },
  legalDot: { fontSize: 12 },
});
