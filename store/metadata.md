# Attendance Tracker: Check In, App Store metadata (current for 1.0.12)

## Identity
- **App name (28/30):** `Attendance Tracker: Check In`
- **Subtitle (28/30):** `Class, Team & Meeting Roster` (en-US and es-MX, as live in App Store Connect)
- Bundle id: `com.bwk.attend` · slug `attend` · owner `bkdeveloper123`
- Categories: Education (primary), Productivity (secondary)
- Age rating: 4+

Name = the keyword (Young). Exact phrase "Attendance Tracker" is taken, so the second
keyword ("check in", Apple popularity 39, ASOMobile 436) follows the colon. Subtitle carries
"roster" (23 / 162) plus the class/team/meeting audience words. Until it was filled in App Store
Connect the subtitle was `Class & Team Roster` (19/30).

## Keywords (no title or subtitle words; no spaces after commas)

Changed in 1.0.9 (en-US only). The US store indexes both en-US and es-MX, so the two sets do not repeat each other.

**en-US (97/100), from 1.0.9:**
`roll,call,sheet,coach,teacher,student,church,sunday,school,daycare,scout,club,log,absence,manager`

Compared with 1.0.6 to 1.0.8: dropped `sign`, `guest`, `list`; added `absence`, `manager`.

en-US from 1.0.6 to 1.0.8 (97/100): `roll,call,sign,sheet,coach,teacher,student,church,sunday,school,daycare,guest,list,scout,club,log`

**es-MX (99/100), English keywords on purpose:**
`classroom,youth,group,event,visitor,headcount,camp,gym,practice,member,staff,employee,register,kids`

es-MX keeps the English app name and subtitle (`Attendance Tracker: Check In`, `Class, Team & Meeting Roster`). Neither keyword field uses a word from that name or subtitle.

Until 1.0.5 both locales had the same set: `roll,call,register,sign,sheet,coach,teacher,student,club,church,school,log,employee,staff,daycare` (95).

## Extra listings indexed for US search (added for 1.0.7)

Apple also indexes these eight localizations for US search. Each has its own English name, subtitle and keyword field, and uses the English description. Visual Timer and Chores already ship with the same set. Entered in App Store Connect by Brian / Cowork.

Rules: name and subtitle at most 30 characters, keywords at most 100 bytes with no spaces, no word repeated inside a field, and no keyword taken from that listing's own name or subtitle. Every row below was checked with a script (counts in brackets). This repo has no test suite, so there is no committed length test.

Wording rule: only promise what the app does. The leader keeps a roster, everyone starts Present, and the leader taps absent, late or excused; then a PDF or CSV report. No self sign-in by attendees or visitors, no arrival times or hours (not a time clock or payroll), no schedules or shift rosters.

| Locale | Name | Subtitle | Keywords |
|---|---|---|---|
| ar-SA | `Roll Call: Class Attendance` (27) | `Student Check In & Roster` (25) | `teacher,classroom,school,tracker,sheet,register,taker,daily,report,absent,present,late,log` (90) |
| fr-FR | `Meeting Attendance for Clubs` (28) | `Committee & Board Roll Call` (27) | `tracker,register,member,church,headcount,roster,group,volunteer,nonprofit,ministry,council,chapter` (98) |
| ko | `Team Attendance: Roster App` (27) | `Coach Check In for Practice` (27) | `tracker,sports,player,youth,scout,camp,club,dance,gym,class,log,sheet,headcount` (79) |
| pt-BR | `Church Attendance Tracker` (25) | `Sunday School & Youth Group` (27) | `check,in,roll,call,member,visitor,small,class,roster,headcount,register,log,sheet` (81) |
| ru | `Attendance Sheet: Head Count` (28) | `Class Roster & Roll Call App` (28) | `tracker,check,in,student,teacher,daycare,camp,club,event,guest,member,staff,log` (79) |
| vi | `Team Roll Call: Staff & Crew` (28) | `Training & Toolbox Talk Record` (30) | `attendance,tracker,sheet,register,headcount,daily,report,member,group,safety,meeting,workshop` (93) |
| zh-Hans | `Attendance Register: Classes` (28) | `Teacher Roll Call & Roster` (26) | `tracker,student,school,classroom,homeschool,tutor,lesson,course,check,in,sheet,log` (82) |
| zh-Hant | `Volunteer Attendance Tracker` (28) | `Event Check In & Member List` (28) | `roster,guest,visitor,group,headcount,register,sheet,log,society,alumni,fraternity,sorority,charity` (98) |

Changed from the first draft (Nov 25):
- fr-FR name was `Sign In Sheet: Visitor Log`: "sign in sheet" means attendees sign themselves in, and "visitor log" means logging walk-in visitors with arrival times. The app has neither. Subtitle was `Guest Check In & Event List`: reads as arrival check-in at an event desk, which does not fit a roster where everyone starts Present. Now meetings, clubs and boards; keywords adjusted so none repeats the new name or subtitle.
- vi name was `Employee Attendance: Check In`: reads as an employee time clock (clock in/out, hours, payroll). Subtitle was `Staff Roster & Meeting Log`: "staff roster" usually means a shift schedule, and "meeting log" suggests minutes. Now team, staff and crew roll call for training and toolbox talks.
- zh-Hant name was `Meeting Attendance: Sign In`: self sign-in again. Now volunteers, events and members; `Club Member Check In & List` became `Event Check In & Member List`.
- ar-SA, ko, pt-BR, ru, zh-Hans: unchanged.

## Description

Attendance Tracker: Check In takes roll for your class, team, club, or group in one tap and exports the attendance report as PDF or CSV.

Add the roster once. Each session, everyone starts Present and you tap only the exceptions: absent, late, or excused. Every tap saves on the spot. Works offline in the gym, on the field, or in a classroom with no signal.

TAKE ROLL IN SECONDS
• One tap per exception, not one tap per person
• Present, absent, late, excused, with live counts
• Move a session to an earlier date, name it, or delete it

ANY GROUP WITH A ROSTER
• Class periods, sports teams, clubs, Sunday school rooms, crews, staff
• Type names or paste a whole roster at once
• Mark people inactive to keep their history

THE REPORT YOUR OFFICE ASKS FOR
• PDF with per-person totals and percentages plus the full register grid by date, with a signature line
• CSV export, one row per person per session, for spreadsheets and portals

PRIVATE BY DESIGN
• Rosters never leave your device. No account, no cloud, no tracking
• Optional Face ID lock

Free to start with one group and five sessions. Pro unlocks unlimited groups and sessions, the PDF report, CSV export, and Face ID lock. Pro is a Weekly subscription ($4.99/week after 3 days free), a Yearly subscription ($29.99/year), or a one-time Lifetime purchase ($59.99). Subscriptions renew automatically until cancelled in your Apple ID settings.

Terms of Use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://bkdigitalleads-cmyk.github.io/attend/privacy.html

## Promotional text (<=170)
Take roll in one tap: everyone starts present, tap only the exceptions. Export the attendance report as PDF or CSV. Offline, no account.

## What's New (1.0.12), draft for Brian
**en-US:** Attendance Tracker now works on iPad, in portrait and landscape.

**es-MX:** Attendance Tracker ahora funciona en iPad, en vertical y en horizontal.

1.0.12 is the first version for iPad (app.json `supportsTablet`). To do in App Store Connect before it is submitted: a set of 13 inch iPad screenshots (2064 x 2752) for each listing that has iPhone screenshots, and the description line above ("your device", it said "your iPhone"). Apple does not let a later version drop iPad.

## What's New (1.0.11)
**en-US:** On the PDF report, every page of the register now has its own row of dates, so longer lists are easier to read. Also small fixes.

**es-MX:** En el reporte PDF, cada página del registro ahora tiene su propia fila de fechas, así las listas largas se leen mejor. También incluye pequeñas correcciones.

## What's New (1.0.10)
Taking attendance is easier to find. Each group on the home screen now has its own Take attendance button, and the button also shows on the People tab once you have added someone. A roll call ends with a Save attendance button and then shows how many were present. The report lists each person's totals in plain words, Settings has a Rate this app link, and the icons are new.

## What's New (1.0.9)
Free users can now see a preview of their own attendance report before upgrading. Buttons that can't do anything yet now say what is missing.

## What's New (1.0.7)
Small fixes and improvements.

## What's New (1.0.6)
Yearly is now the first plan on the upgrade screen, with small fixes.

## What's New (1.0)
First release. Roster, one-tap roll call, per-person totals, PDF and CSV attendance report.

## Screenshots (for 1.0.11, made Dec 19, 2026; screenshot 2 redone Dec 21 for build 14)
Files: `store/screenshots/1320x2868/` (6.9 inch) and `store/screenshots/1290x2796/` (6.7 inch), the same six in each, plus `store/screenshots/contact-sheet.png`. They replace the four live ones, which still show 1.0.8 (Done and Delete at the top of the roll, the Sessions tab, emoji tab icons, the old report, and "Starts with 3 days free" on the Settings card). Upload in this order.

Plan: the first three carry the message on their own (fast roll call, the report offices want, any kind of group); 4 to 6 answer the next questions (getting the roster in, what you can see and export, privacy). Dark mode with the amber accent, the app's own look. Every screen is the real 1.0.10 screen with sample data: Period 3 Biology, 12 people, 15 class days from Nov 9 to Dec 14 (Mon, Wed, Fri, Thanksgiving week off), plus Varsity Soccer, Chess Club and Sunday School on the home screen. No price, trial or plan wording in any image. Screenshots 2 and 5 carry a small PRO tag above the headline, drawn like the app's own PRO badge (amber on the soft amber fill), because the PDF report and CSV export need Pro; Apple asks that screenshots make clear which features need a purchase.

| # | File | Headline | Line under it | Screen |
|---|---|---|---|---|
| 1 | 01-roll-call.png | Take attendance in seconds | Everyone starts present. Tap only who is absent, late or excused. | Roll call for Wed, Dec 16: 10 present, 1 absent, 1 late, Save attendance at the bottom |
| 2 | 02-report-pdf.png | The report your office asks for | A PDF with each person's totals, the full register and a signature line. | The real 1.0.11 build 14 PDF, with its half-inch page margins: page 1 (per-person totals) at the back, page 2 in front over its empty lower half (the whole register with its date header, the legend, the signature line and the footer, cut below the footer); PRO tag; label "Period 3 Biology · 12 people · 15 days" |
| 3 | 03-groups.png | Classes, teams and clubs | Every group gets its own Take attendance button. | Groups home with four groups, each with Take attendance |
| 4 | 04-paste-roster.png | Paste your whole roster | One name per line or separated by commas. Everyone is added at once. | Paste roster sheet with 12 names pasted |
| 5 | 05-totals-csv.png | Totals for every person | See each record at a glance, or export a CSV for your spreadsheet. | Report tab: 15 sessions, 12 people, 93% average, Create PDF, Export CSV, By person |
| 6 | 06-private.png | Private. No account. | Rosters and attendance never leave your iPhone. | Settings: On the report, Face ID lock, Privacy & data ("No account, no cloud, no tracking") |

Screens 1 and 3 to 6 are the 1.0.10 screens, which 1.0.11 does not change. Screenshot 2 was re-rendered from the 1.0.11 build 14 PDF, which keeps the register whole with its date header (in 1.0.10 the last two rows of this group spilled onto page 2 with no dates) and prints with half-inch margins on every side. Its pages were printed with WebKitGTK, the WebKit print engine the iPhone also uses, at 792 x 612 pt with 36 pt margins, the way expo-print prints on iOS. Every line matches what 1.0.11 does: new days start with everyone Present (insertSession), paste splits on new lines, commas and semicolons (parseRosterNames), the PDF content is buildReportHtml's, and the privacy line is the Settings text. The PDF report and CSV export (2 and 5) are Pro features: the PRO tag on those two images and the description both say so.

## iPad screenshots (for 1.0.12, made Dec 25, 2026)
Files: `store/screenshots/2064x2752/` (13 inch iPad), five images. Upload in this order to the 13 inch iPad slot of every listing that has iPhone screenshots.

Same look as the iPhone set (navy ground, amber accent, dark mode, the same sample data and the same headlines), with the headline on one line and an iPad in place of the phone. Every screen is the real 1.0.12 screen at 834 x 1194 points (an 11 inch iPad upright), so it shows the centered column an iPad gets. No price, trial or plan wording in any image.

| # | File | Headline | Line under it | Screen |
|---|---|---|---|---|
| 1 | 01-roll-call.png | Take attendance in seconds | Everyone starts present. Tap only who is absent, late or excused. | Roll call for Varsity Soccer, Wed, Dec 16: 14 present, 1 absent, 1 late, Save attendance at the bottom |
| 2 | 02-report-pdf.png | The report your office asks for | A PDF with each person's totals, the full register and a signature line. | The 1.0.12 PDF for Period 3 Biology, page 1 behind and page 2 in front, cut below its footer; PRO tag |
| 3 | 03-groups.png | Classes, teams and clubs | Every group gets its own Take attendance button. | Groups home with four groups |
| 4 | 04-totals-csv.png | Totals for every person | See each record at a glance, or export a CSV for your spreadsheet. | Report tab: 15 sessions, 12 people, 93% average, Create PDF, Export CSV, By person; PRO tag |
| 5 | 05-private.png | Private. No account. | Rosters and attendance never leave your iPad. | Settings: On the report, Face ID lock, Privacy & data, version 1.0.12 |

Differences from the iPhone set, on purpose: there is no "Paste your whole roster" image, because on an iPad that screen opens as a card and a browser render cannot show how iOS draws it; the roll call uses Varsity Soccer (16 people), which fills an iPad screen better than a class of 12. The PDF pages were printed with Chromium at 792 x 612 pt with half-inch margins, since the WebKit print tool used for the iPhone set could not be installed in this workspace; the two pages break in the same place. How they were made: `store/screenshots/render/ipad/`.

## Pricing (RevenueCat: entitlement `pro`, offering `default`)
- `attend_pro_yearly`: auto-renewing, **$29.99/year**, no free trial (the 7-day trial was removed in App Store Connect in Dec 2026), $rc_annual (primary since 1.0.6: listed first, preselected, BEST VALUE tag)
- `attend_pro_weekly`: auto-renewing, **$4.99/week**, 3 days free, $rc_weekly (primary until 1.0.5)
- `attend_pro_lifetime`: non-consumable, **$59.99**, $rc_lifetime
- ONE subscription group "Attend Pro" with group-level localization set immediately

## App Review Notes (paste into ASC)
The paywall opens on first launch. Each plan row shows its price. A plan that has a free trial the Apple ID can still get also states the trial length and the price after it; today that is only Weekly ("3 days free, then $4.99/week"). Yearly has no trial. The subscription titles, lengths, prices and functional Terms of Use (EULA) and Privacy Policy links are pinned at the bottom of the paywall, visible without scrolling. Settings > Purchases & support repeats Restore Purchases and the Terms of Use (EULA) and Privacy Policy links. No account is needed; all data is stored on-device. To test: close the paywall with the X, answer or skip the one-tap question, add a group, add a few names under People, then Take attendance today.

## App Review Notes, first launch (written for 1.0.5, updated for 1.0.10)
A short first-launch introduction: three screens explain what the app does, then the paywall opens. Two more screens can come between them, but only when the lead plan on the paywall (Yearly) has a free trial and the Apple ID can still get it: one offers the trial, and one asks for notification permission so the app can send a single reminder 1 day before the trial ends. Yearly has no free trial at the moment, so these two screens do not appear and no notification permission is asked for; the paywall opens straight after the three introduction screens.

The close button (X) at the top right of the first-launch paywall appears after 3 seconds. Tap it to continue without buying. The app is fully usable for free, with no time limit, up to the free limit of one group and five roll-call sessions. Pro adds unlimited groups and sessions, the PDF and CSV attendance report, and Face ID lock.

Each plan row shows its price. The free-trial length is shown only when the Apple ID is eligible for the trial. The subscription titles, lengths, prices and working Terms of Use (EULA) and Privacy Policy links sit at the bottom of the paywall, visible without scrolling. Settings > Purchases & support repeats Restore Purchases and the Terms of Use (EULA) and Privacy Policy links. The reminder, when those screens apply, is a local notification scheduled on the device only after a free trial starts; nothing is sent from a server. No account is needed and all data stays on the device.

To test: tap Continue through the introduction, close the paywall with the X after 3 seconds, answer or skip the one-tap question, add a group, add a few names under People, then tap Take attendance today. The Get Pro button on the Groups screen opens the paywall again.

## App Privacy (App Store Connect label)
Data type collected: Purchases (purchase history), not linked to the user, not used for tracking. It comes from RevenueCat validating purchases. privacy.html says the same in its Purchases section. Rosters and attendance data stay on the device and are not collected.

## URLs
- Privacy: https://bkdigitalleads-cmyk.github.io/attend/privacy.html
- Support: https://bkdigitalleads-cmyk.github.io/attend/support.html
- Marketing: https://bkdigitalleads-cmyk.github.io/attend/
