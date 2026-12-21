"""Prints the report HTML to PDF with WebKitGTK (the WebKit print engine), the way expo-print does on iOS:
paper 792 x 612 pt, margins given to the print operation (iOS ignores CSS @page margins), text forced to Inter.

usage (python with gi and WebKit2 4.1, under xvfb-run): python3 wkprint.py <in.html> <out.pdf> <margin_pt>
"""
import os
import sys
import gi
gi.require_version('Gtk', '3.0')
gi.require_version('WebKit2', '4.1')
from gi.repository import Gtk, WebKit2, GLib

src, out, margin = sys.argv[1], sys.argv[2], float(sys.argv[3])
# GTK's Print to File does not replace an existing file, so an old PDF would be left in place.
if os.path.exists(out):
    os.remove(out)
FONT = '<style>body, body * { font-family: Inter, Helvetica, Arial, sans-serif !important; }</style>'

win = Gtk.OffscreenWindow()
view = WebKit2.WebView()
win.add(view)
win.show_all()

def on_load(v, ev):
    if ev != WebKit2.LoadEvent.FINISHED:
        return
    settings = Gtk.PrintSettings()
    settings.set(Gtk.PRINT_SETTINGS_PRINTER, 'Print to File')
    settings.set(Gtk.PRINT_SETTINGS_OUTPUT_FILE_FORMAT, 'pdf')
    settings.set(Gtk.PRINT_SETTINGS_OUTPUT_URI, 'file://' + out)
    setup = Gtk.PageSetup()
    setup.set_paper_size(Gtk.PaperSize.new_custom('report', 'report', 792, 612, Gtk.Unit.POINTS))
    setup.set_orientation(Gtk.PageOrientation.PORTRAIT)  # the custom size is already landscape
    for side in ('top', 'bottom', 'left', 'right'):
        getattr(setup, f'set_{side}_margin')(margin, Gtk.Unit.POINTS)
    op = WebKit2.PrintOperation.new(view)
    op.set_print_settings(settings)
    op.set_page_setup(setup)
    op.connect('finished', lambda *_: Gtk.main_quit())
    op.connect('failed', lambda _o, err: (print('failed', err), Gtk.main_quit()))
    op.print_()

view.connect('load-changed', on_load)
html = open(src, encoding='utf-8').read().replace('</head>', FONT + '</head>', 1)
view.load_html(html, 'file://' + src)
GLib.timeout_add_seconds(30, lambda: (print('timeout'), Gtk.main_quit()))
Gtk.main()
