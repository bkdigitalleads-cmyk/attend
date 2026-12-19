# Contact sheet: the six 1320x2868 images side by side, numbered, on the app's dark background.
import sys, os
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
names = sorted(f for f in os.listdir(src) if f.endswith('.png'))
TW, GAP, PAD, LAB = 420, 36, 60, 90
th = round(TW * 2868 / 1320)
W = PAD * 2 + TW * 6 + GAP * 5; H = PAD + 70 + th + LAB + PAD
im = Image.new('RGB', (W, H), '#0B1129')
d = ImageDraw.Draw(im)
bold = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 40)
reg = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Regular.otf', 26)
d.text((PAD, PAD - 10), 'Attendance Tracker: Check In, App Store screenshots for 1.0.11 (6.9 inch, 1320 x 2868; 6.7 inch set identical at 1290 x 2796)', font=reg, fill='#C4CBE0')
for i, n in enumerate(names):
    x = PAD + i * (TW + GAP); y = PAD + 70
    t = Image.open(os.path.join(src, n)).convert('RGB').resize((TW, th), Image.LANCZOS)
    im.paste(t, (x, y))
    d.rectangle([x - 1, y - 1, x + TW, y + th], outline='#2A3352', width=2)
    d.text((x, y + th + 22), f'{i + 1}', font=bold, fill='#F2B544')
    d.text((x + 44, y + th + 32), n[3:-4], font=reg, fill='#C4CBE0')
im.save(out, optimize=True)
print(im.size)
