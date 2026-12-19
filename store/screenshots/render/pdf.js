// Prints the report HTML the way expo-print does (792 x 612 pt, letter landscape) and saves the PDF.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + __dirname + '/report.html');
  await p.addStyleTag({ content: 'body, body * { font-family: Inter, Helvetica, Arial, sans-serif !important; }' });
  await p.pdf({ path: __dirname + '/report.pdf', width: '792px', height: '612px', preferCSSPageSize: true, printBackground: true });
  await b.close();
})();
