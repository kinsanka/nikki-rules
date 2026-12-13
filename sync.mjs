import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));

function fetchText(path) {
  const url = path.startsWith('https://') ? path : `https://raw.githubusercontent.com/${path}`;
  return execFileSync('curl', ['-fsS', '--retry', '3', '--max-time', '35',
    url], { encoding: 'utf8' }).replaceAll('\r', '');
}

function steamHelperDomains(text) {
  const hosts = new Set();
  const targets = new Set();
  let section = '';
  let field = '';
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || /^[;#]/.test(line)) continue;
    if (line.startsWith('[')) {
      section = line;
      field = '';
      continue;
    }
    const isHostSet = section === '[HostSet.steam_hosts]';
    if (!isHostSet && !/^\[TargetGroup\.steam_[\w-]+\]$/.test(section)) continue;
    const assignment = line.match(/^([\w-]+)\s*=\s*(.*)$/);
    if (assignment) field = assignment[1];
    else if (!/^\s/.test(raw)) field = '';
    if (field !== (isHostSet ? 'domains' : 'targets')) continue;
    for (const item of (assignment?.[2] ?? line).split(',')) {
      const value = item.trim().toLowerCase();
      if (!value) continue;
      const domain = isHostSet ? value : value.replace(/:\d+$/, '');
      assert(domain.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}[a-z]{2,63}$/.test(domain),
        `Unexpected UsbEAm domain: ${domain}`);
      (isHostSet ? hosts : targets).add(domain);
    }
  }
  assert(hosts.size >= 20 && hosts.has('dl.steam.clngaa.com') && hosts.has('st.dl.eccdnx.com'), 'Incomplete UsbEAm hosts');
  assert(targets.size >= 13 && targets.size + hosts.size <= 200, 'Unexpected UsbEAm target count');
  console.log(`UsbEAm: ${hosts.size} Steam hosts, ${targets.size} targets`);
  return new Set([...hosts, ...targets]);
}

function validate(rule) {
  const [kind, value, flag, ...rest] = rule.split(',');
  assert(value && !rest.length, `Invalid rule: ${rule}`);
  if (kind === 'IP-CIDR') {
    const [address, prefix, ...extra] = value.split('/');
    assert(isIPv4(address) && /^([0-9]|[12][0-9]|3[0-2])$/.test(prefix) && !extra.length);
    assert(flag === undefined || flag === 'no-resolve');
  } else {
    assert(['DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD'].includes(kind) && flag === undefined);
    assert(/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i.test(value), rule);
    assert(kind === 'DOMAIN-KEYWORD' || value.includes('.'), rule);
  }
  return rule;
}

const upstream = fetchText('blackmatrix7/ios_rule_script/master/rule/Clash/Game/Game.yaml');
const game = upstream.split('\n').filter(line => line.trim() && !line.startsWith('#') && line !== 'payload:')
  .map(line => validate(line.match(/^\s+- (\S+)$/)?.[1] ?? ''));
assert(game.length >= 600 && game.length === Number(upstream.match(/^# TOTAL: (\d+)$/m)?.[1]), 'Incomplete Game.yaml');

const steam = new Set(readFileSync('steam-extra.txt', 'utf8').trim().split(/\r?\n/).map(validate));
const community = fetchText('v2fly/domain-list-community/master/data/steam');
const selected = new Set();
for (const line of community.split('\n')) {
  const [entry] = line.split('#')[0].trim().split(/\s+/);
  const domain = entry.replace(/^full:/, '');
  if (!/^(?:steamcontent\.com$|.+\.steamcontent\.com$|steampipe[\w-]*\.|steam\.\w+\.qtlglb\.com$|steam\.cdn\.|edge\.steam-dns\.|(?:dl\d*\.steam|st\.dl|gstore\.val|xz|client-update|static-gslb-\w+)\.|lv\.queniujq\.cn$)/i.test(domain)) continue;
  selected.add(validate(`DOMAIN-SUFFIX,${domain}`));
}
assert(selected.size >= 12 && selected.has('DOMAIN-SUFFIX,steamcontent.com'), 'Unexpected Steam source');
for (const rule of selected) steam.add(rule);
const helper = fetchText('https://www.dogfight360.com/Usbeam/dl2v6_v2.ini');
for (const domain of steamHelperDomains(helper)) steam.add(validate(`DOMAIN-SUFFIX,${domain}`));
for (const rule of steam) {
  assert(rule.startsWith('DOMAIN-SUFFIX,'), rule);
  const labels = rule.split(',')[1].split('.');
  while (labels.length > 2) {
    labels.shift();
    if (steam.has(`DOMAIN-SUFFIX,${labels.join('.')}`)) {
      steam.delete(rule);
      break;
    }
  }
}
const dnsExtras = [
  'bscstorage.net', 'eccdnx.com', 'gdtstream.com',
  'st-dl-eccdnx.tliveapp.com', 'f86a8fa9-rh.wanwang.space',
].map(domain => validate(`DOMAIN-SUFFIX,${domain}`));
const full = new Set([...game, ...steam, ...dnsExtras]);
const outputs = new Map();
for (const [file, rules] of [['Game-Steam-Full.yaml', full], ['Steam-Download.yaml', steam]]) {
  if (existsSync(file)) {
    const previous = readFileSync(file, 'utf8').split(/\r?\n/).filter(line => line.startsWith('  - '));
    if (rules.size < previous.length * 0.9) {
      assert(rules === steam && previous.every(line => {
        const domain = line.match(/^  - 'DOMAIN(?:-SUFFIX)?,([^']+)'$/)?.[1];
        return domain && [...steam].some(rule => {
          const suffix = rule.split(',')[1];
          return domain === suffix || domain.endsWith(`.${suffix}`);
        });
      }), `Unexpected rule count drop in ${file}`);
    }
  }
  outputs.set(file, 'payload:\n' + [...rules].map(rule => `  - '${rule}'\n`).join(''));
  console.log(`${file}: ${rules.size}`);
}
for (const [file, text] of outputs) writeFileSync(file, text);
