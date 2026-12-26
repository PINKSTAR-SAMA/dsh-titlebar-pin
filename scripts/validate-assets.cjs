// Run with `node scripts/validate-assets.cjs`. It validates UTF-8 JSON and that
// every runtime/metadata file referenced by the manifest exists.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const manifest = JSON.parse(read('package.json'))
const checked = []
const check = file => {
  if (!fs.existsSync(path.join(root, file))) throw new Error('Missing manifest file: ' + file)
  checked.push(file)
}
for (const file of ['package.json', 'locale/zh.json', 'locale/en.json']) {
  JSON.parse(read(file))
  checked.push(file)
}
for (const [key, target] of Object.entries(manifest.exports)) {
  if (key.includes('*')) {
    const dir = path.dirname(target)
    for (const name of fs.readdirSync(path.join(root, dir))) {
      if (name.endsWith('.json')) check(path.join(dir, name))
    }
  } else {
    check(target)
  }
}
for (const file of ['src/native/AlwaysOnTopHelper.cs', 'scripts/install-helper.ps1', 'docs/DETAIL.md', 'docs/DETAIL.en.md', 'README.md', 'LICENSE', 'cordis.patch.yml', 'assets/titlebar-pin.png']) check(file)
for (const locale of ['zh', 'en']) {
  const detail = JSON.parse(read('locale/' + locale + '.json')).meta.detail
  check(detail)
}
if (!(manifest.dsh.client.inject || []).every(name => typeof name === 'string')) throw new Error('Invalid client inject')
if (!fs.statSync(path.join(root, 'src/native/AlwaysOnTopHelper.cs')).size) throw new Error('Empty helper source')
if (!fs.statSync(path.join(root, 'scripts/install-helper.ps1')).size) throw new Error('Empty helper installer')
if (manifest.private === true) throw new Error('The public release manifest must not be private')
if (!manifest.license || !manifest.repository || !manifest.author) throw new Error('Missing public package metadata')
if (!read('cordis.patch.yml').includes("name: '" + manifest.name + "'")) throw new Error('Bundle patch name does not match the package name')
if (!read('client/client.js').includes("id: '" + manifest.name + "'")) throw new Error('Client module id does not match the package name')
process.stdout.write('Validated ' + checked.length + ' files for ' + manifest.name + '@' + manifest.version + '\n' + checked.join('\n') + '\n')
