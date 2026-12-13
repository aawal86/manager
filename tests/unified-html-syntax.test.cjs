const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('unified.html', 'utf8');
const scripts = html.split('<script').slice(1)
  .map(part => part.slice(part.indexOf('>') + 1).split('</script>')[0])
  .filter(source => source.trim());
if (!scripts.length) throw new Error('No inline application script found in unified.html');
for (const [i, source] of scripts.entries()) {
  new vm.Script(source, { filename: 'unified.html:inline-script-' + (i + 1) });
}
console.log('Unified Finance Manager inline JavaScript syntax: OK');
