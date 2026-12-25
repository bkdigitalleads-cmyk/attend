// Prints the report HTML at 792 x 612 pt with 36 pt margins on every side (Chromium), text forced to Inter.
const { chromium } = require(process.env.NPMG + '/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.goto('file://' + __dirname + '/report.html');
  await p.addStyleTag({ content: 'body, body * { font-family: Inter, Helvetica, Arial, sans-serif !important; } @page { size: 11in 8.5in; margin: 0.5in; }' });
  await p.pdf({ path: __dirname + '/report.pdf', width: '11in', height: '8.5in', margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' }, printBackground: true });
  await b.close();
})();
