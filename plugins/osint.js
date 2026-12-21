const axios = require('axios');
const dns = require('dns').promises;

async function ipLookup(ip) {
  const { data } = await axios.get(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,message,continent,country,countryCode,regionName,city,zip,lat,lon,timezone,isp,org,as,asname,reverse,mobile,proxy,hosting,query`, { timeout: 20000 });
  if (data.status !== 'success') throw new Error(data.message || 'IP not found');
  return data;
}

async function githubUser(username) {
  const { data } = await axios.get(`https://api.github.com/users/${encodeURIComponent(username)}`, {
    timeout: 20000,
    headers: { 'User-Agent': 'RxNzzz-Bot' }
  });
  return data;
}

async function whoisDomain(domain) {
  const clean = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim();
  const { data } = await axios.get(`https://rdap.org/domain/${encodeURIComponent(clean)}`, { timeout: 20000 });
  return { data, clean };
}

function pickRdapName(data) {
  try {
    for (const ent of (data?.entities || [])) {
      const v = ent?.vcardArray?.[1];
      if (Array.isArray(v)) {
        const fn = v.find((x) => x[0] === 'fn');
        if (fn) return fn[3];
      }
    }
  } catch {}
  return '-';
}

async function dnsLookup(domain) {
  const clean = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim();
  const out = { domain: clean };
  const safe = async (fn) => { try { return await fn(); } catch { return []; } };
  out.a = await safe(() => dns.resolve4(clean));
  out.aaaa = await safe(() => dns.resolve6(clean));
  out.mx = (await safe(() => dns.resolveMx(clean))).map((x) => `${x.exchange} (${x.priority})`);
  out.ns = await safe(() => dns.resolveNs(clean));
  out.txt = (await safe(() => dns.resolveTxt(clean))).map((x) => x.join('')).slice(0, 5);
  return out;
}

async function headerLookup(url) {
  let target = url.trim();
  if (!/^https?:\/\//i.test(target)) target = 'https://' + target;
  const res = await axios.get(target, { timeout: 20000, maxRedirects: 5, validateStatus: () => true, headers: { 'User-Agent': 'RxNzzz-Bot' } });
  const h = res.headers || {};
  const pick = ['server', 'content-type', 'x-powered-by', 'cf-ray', 'x-frame-options', 'strict-transport-security', 'location'];
  const out = { url: target, status: res.status, headers: {} };
  for (const k of pick) if (h[k]) out.headers[k] = h[k];
  return out;
}

module.exports = {
  name: 'osint',
  alias: ['ip', 'ghuser', 'whois', 'dns', 'header'],
  category: 'osint',
  desc: 'OSINT lookups: ip / github / whois / dns / header',
  usage: '.osint ip 1.1.1.1 | .osint gh <user> | .osint whois <domain> | .osint dns <domain> | .osint header <url>',
  async execute(ctx) {
    const aliasMap = { ip: 'ip', ghuser: 'gh', whois: 'whois', dns: 'dns', header: 'header' };
    const sub = (aliasMap[ctx.command] || ctx.args[0] || '').toLowerCase();
    const target = (aliasMap[ctx.command] ? ctx.text : ctx.args.slice(1).join(' ')).trim();

    if (!sub || !['ip', 'gh', 'github', 'whois', 'domain', 'dns', 'header'].includes(sub)) {
      return ctx.reply(
        `*OSINT*\n` +
        `${ctx.prefix}osint ip <ip/host>\n` +
        `${ctx.prefix}osint gh <username>\n` +
        `${ctx.prefix}osint whois <domain>\n` +
        `${ctx.prefix}osint dns <domain>\n` +
        `${ctx.prefix}osint header <url>\n\n` +
        `Aliases: ${ctx.prefix}ip, ${ctx.prefix}ghuser, ${ctx.prefix}whois, ${ctx.prefix}dns, ${ctx.prefix}header`
      );
    }
    if (!target) return ctx.reply(`Usage: ${ctx.prefix}osint ${sub} <target>`);

    await ctx.react('🔎');
    try {
      if (sub === 'ip') {
        const d = await ipLookup(target);
        const out = [
          '*IP Lookup*',
          `IP: ${d.query}`,
          `Continent: ${d.continent || '-'}`,
          `Country: ${d.country} (${d.countryCode})`,
          `Region: ${d.regionName}`,
          `City: ${d.city}`,
          `ZIP: ${d.zip || '-'}`,
          `Timezone: ${d.timezone}`,
          `ISP: ${d.isp}`,
          `Org: ${d.org || '-'}`,
          `AS: ${d.as || '-'} (${d.asname || '-'})`,
          `Reverse: ${d.reverse || '-'}`,
          `Mobile: ${d.mobile ? 'yes' : 'no'} | Proxy: ${d.proxy ? 'yes' : 'no'} | Hosting: ${d.hosting ? 'yes' : 'no'}`,
          `Location: ${d.lat}, ${d.lon}`,
          `Map: https://www.google.com/maps?q=${d.lat},${d.lon}`
        ].join('\n');
        await ctx.react('✅');
        return ctx.reply(out);
      }

      if (sub === 'gh' || sub === 'github') {
        const d = await githubUser(target);
        const out = [
          '*GitHub User*',
          `Username: ${d.login}`,
          `Name: ${d.name || '-'}`,
          `Bio: ${d.bio || '-'}`,
          `Company: ${d.company || '-'}`,
          `Location: ${d.location || '-'}`,
          `Blog: ${d.blog || '-'}`,
          `Public repos: ${d.public_repos}`,
          `Followers: ${d.followers}`,
          `Following: ${d.following}`,
          `Created: ${d.created_at || '-'}`,
          `URL: ${d.html_url}`
        ].join('\n');
        await ctx.react('✅');
        return ctx.reply(out);
      }

      if (sub === 'whois' || sub === 'domain') {
        const { data, clean } = await whoisDomain(target);
        const ns = (data.nameservers || []).map((n) => n.ldhName || n.unicodeName).filter(Boolean).slice(0, 8);
        const status = (data.status || []).slice(0, 8);
        const events = (data.events || []).slice(0, 8).map((e) => `${e.eventAction}: ${e.eventDate}`);
        const out = [
          '*WHOIS / RDAP*',
          `Domain: ${clean}`,
          `Handle: ${data.handle || '-'}`,
          `LDH: ${data.ldhName || '-'}`,
          `Registrar: ${pickRdapName(data)}`,
          `Status: ${status.join(', ') || '-'}`,
          `Nameservers: ${ns.join(', ') || '-'}`,
          `Events: ${events.join(' | ') || '-'}`
        ].join('\n');
        await ctx.react('✅');
        return ctx.reply(out);
      }

      if (sub === 'dns') {
        const d = await dnsLookup(target);
        const out = [
          '*DNS Lookup*',
          `Domain: ${d.domain}`,
          `A: ${d.a.join(', ') || '-'}`,
          `AAAA: ${d.aaaa.join(', ') || '-'}`,
          `NS: ${d.ns.join(', ') || '-'}`,
          `MX: ${d.mx.join(', ') || '-'}`,
          `TXT: ${d.txt.join(' | ') || '-'}`
        ].join('\n');
        await ctx.react('✅');
        return ctx.reply(out);
      }

      if (sub === 'header') {
        const d = await headerLookup(target);
        const lines = ['*HTTP Headers*', `URL: ${d.url}`, `Status: ${d.status}`];
        for (const [k, v] of Object.entries(d.headers)) lines.push(`${k}: ${v}`);
        await ctx.react('✅');
        return ctx.reply(lines.join('\n'));
      }
    } catch (err) {
      console.error('osint error:', err.message);
      await ctx.react('❌');
      return ctx.reply(`OSINT lookup failed: ${err.response?.data?.message || err.message}`);
    }
  }
};
