const axios = require('axios');
const { box } = require('../src/lib/ui');
const { siputzx, extractData } = require('../src/lib/siputzx');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function fetchBuffer(url) {
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': UA } });
  return Buffer.from(res.data);
}

function formatProfile(p) {
  const lines = [
    `Platform: ${p.platform || '-'}`,
    `Username: ${p.username || p.handle || '-'}`,
    `Name: ${p.name || '-'}`,
    `Bio: ${p.bio || '-'}`,
    `URL: ${p.url || '-'}`,
    `Verified: ${p.verified ? 'yes' : 'no'}`,
    `Private: ${p.private || p.privateAccount ? 'yes' : 'no'}`
  ];
  if (p.stats) {
    for (const [k, v] of Object.entries(p.stats)) {
      if (v === undefined || v === null) continue;
      lines.push(`${k[0].toUpperCase() + k.slice(1)}: ${v}`);
    }
  }
  return lines;
}

async function stalkViaSiputzx(sub, target) {
  const map = {
    tt: '/api/stalk/tiktok',
    tiktok: '/api/stalk/tiktok',
    ig: '/api/stalk/instagram',
    instagram: '/api/stalk/instagram',
    gh: '/api/stalk/github',
    github: '/api/stalk/github',
    yt: '/api/stalk/youtube',
    youtube: '/api/stalk/youtube',
    x: '/api/stalk/twitter',
    twitter: '/api/stalk/twitter',
    threads: '/api/stalk/threads',
    pinterest: '/api/stalk/pinterest',
    roblox: '/api/stalk/roblox'
  };
  const p = map[sub];
  if (!p) return null;
  let queryName = 'username';
  if (sub === 'threads' || sub === 'pinterest') queryName = 'q';
  const res = await siputzx(p, { [queryName]: target }, { cache: false });
  const data = extractData(res);
  if (!data) throw new Error('No data returned.');
  // Normalize ke bentuk profil umum
  const out = {
    platform: data.platform || sub.charAt(0).toUpperCase() + sub.slice(1),
    username: data.username || data.handle || target,
    name: data.name || data.nickname || data.username || data.handle || target,
    bio: data.bio || data.signature || null,
    avatar: data.avatar || data.avatarLarger || data.profile_pic || data.profile_pic_url || null,
    url: data.url,
    verified: data.verified || false,
    private: data.private || data.privateAccount || false,
    stats: data.stats || {}
  };
  if (data.user && typeof data.user === 'object') {
    out.name = out.name || data.user.nickname || data.user.name;
    out.bio = out.bio || data.user.signature || data.user.bio;
    out.avatar = out.avatar || data.user.avatarLarger || data.user.profile_pic;
    out.stats = { ...out.stats, ...data.user.stats };
    if (!out.url && data.user.url) out.url = data.user.url;
  }
  return out;
}

async function stalkInstagram(username) {
  const user = username.replace(/^@/, '').trim();
  const { data } = await axios.get(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(user)}`, {
    timeout: 30000,
    headers: { 'User-Agent': UA, 'x-ig-app-id': '936619743392459', 'Accept-Language': 'en-US,en;q=0.9' }
  });
  const u = data?.data?.user;
  if (!u) throw new Error('Instagram user not found or access is restricted.');
  return {
    platform: 'Instagram',
    username: u.username || user,
    name: u.full_name || '-',
    bio: u.biography || '-',
    avatar: u.profile_pic_url_hd || u.profile_pic_url || null,
    stats: { followers: u.edge_followed_by?.count, following: u.edge_follow?.count, posts: u.edge_owner_to_timeline_media?.count },
    url: `https://www.instagram.com/${u.username || user}`,
    private: !!u.is_private,
    verified: !!u.is_verified
  };
}

async function stalkGitHub(username) {
  const user = username.replace(/^@/, '').trim();
  const { data } = await axios.get(`https://api.github.com/users/${encodeURIComponent(user)}`, {
    timeout: 20000,
    headers: { 'User-Agent': 'RxNzzz-Bot' }
  });
  return {
    platform: 'GitHub',
    username: data.login,
    name: data.name || '-',
    bio: data.bio || '-',
    avatar: data.avatar_url || null,
    stats: { followers: data.followers, following: data.following, repos: data.public_repos },
    url: data.html_url
  };
}

async function stalkYouTubeChannel(query) {
  const q = query.trim();
  const url = q.startsWith('http') ? q : `https://www.youtube.com/@${q.replace(/^@/, '')}`;
  const { data: html } = await axios.get(url, { timeout: 30000, headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' } });
  const getMeta = (prop) => {
    const m = html.match(new RegExp(`<meta property="${prop}" content="([^"]+)"`, 'i')) ||
              html.match(new RegExp(`<meta name="${prop}" content="([^"]+)"`, 'i'));
    return m ? m[1] : null;
  };
  const title = getMeta('og:title') || getMeta('twitter:title') || q;
  const image = getMeta('og:image') || getMeta('twitter:image') || null;
  const desc = getMeta('og:description') || getMeta('description') || '-';
  const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/i) || [])[1] || url;
  let subs = '-';
  const subMatch = html.match(/\"subscriberCountText\":{\"simpleText\":\"([^\"]+)\"\}/);
  if (subMatch) subs = subMatch[1];
  return {
    platform: 'YouTube',
    username: canonical.split('/').pop() || q,
    name: title.replace(/ - YouTube$/, ''),
    bio: desc,
    avatar: image,
    stats: { subscribers: subs },
    url: canonical
  };
}

module.exports = {
  name: 'stalk',
  alias: ['stalktt', 'stalkig', 'stalkyt', 'stalkgh', 'igstalk', 'ttstalk', 'ytstalk'],
  category: 'osint',
  desc: 'Look up public profiles via SiputzX API (TikTok/IG/YouTube/GitHub/X/Threads/Pinterest/Roblox)',
  usage: '.stalk tt <username> | .stalk ig <username> | .stalk yt <@channel|url> | .stalk gh <username> | .stalk x <username> | .stalk threads <q> | .stalk pinterest <q> | .stalk roblox <user>',
  async execute(ctx) {
    const map = { stalktt: 'tt', ttstalk: 'tt', stalkig: 'ig', igstalk: 'ig', stalkyt: 'yt', ytstalk: 'yt', stalkgh: 'gh' };
    let sub = map[ctx.command] || (ctx.args[0] || '').toLowerCase();
    let target = map[ctx.command] ? ctx.text.trim() : ctx.args.slice(1).join(' ').trim();

    if (!map[ctx.command] && !target && ctx.args[0] && /^https?:\\/\\//i.test(ctx.args[0])) {
      const u = ctx.args[0];
      if (/tiktok\\.com/i.test(u)) { sub = 'tt'; target = u.split('@').pop().split(/[/?]/)[0]; }
      else if (/instagram\\.com/i.test(u)) { sub = 'ig'; target = u.split('instagram.com/').pop().split(/[/?]/)[0]; }
      else if (/youtube\\.com|youtu\\.be/i.test(u)) { sub = 'yt'; target = u; }
      else if (/github\\.com/i.test(u)) { sub = 'gh'; target = u.split('github.com/').pop().split(/[/?]/)[0]; }
      else if (/x\\.com|twitter\\.com/i.test(u)) { sub = 'x'; target = u.split('/').filter(Boolean).pop(); }
    }

    if (!['tt', 'tiktok', 'ig', 'instagram', 'yt', 'youtube', 'gh', 'github', 'x', 'twitter', 'threads', 'pinterest', 'roblox'].includes(sub)) {
      return ctx.reply(box('Stalker', [
        `${ctx.prefix}stalk tt <username>`,
        `${ctx.prefix}stalk ig <username>`,
        `${ctx.prefix}stalk yt <@channel|url>`,
        `${ctx.prefix}stalk gh <username>`,
        `${ctx.prefix}stalk x <username>`,
        `${ctx.prefix}stalk threads <query>`,
        `${ctx.prefix}stalk pinterest <query>`,
        `${ctx.prefix}stalk roblox <user>`,
        '',
        'TikTok/Instagram/YouTube: sends profile photo when available.'
      ]));
    }
    if (!target) return ctx.reply(box('Stalker', ['Provide a username or URL.']));

    await ctx.react('🔎');
    try {
      let profile;
      if (sub === 'ig' || sub === 'instagram') {
        // SiputzX has no IG stalk endpoint; keep direct scraper.
        profile = await stalkInstagram(target);
      } else if (sub === 'yt' || sub === 'youtube') {
        profile = await stalkYouTubeChannel(target);
      } else {
        try {
          profile = await stalkViaSiputzx(sub, target);
        } catch (apiErr) {
          // Fallback to legacy scrapers when API is down/429.
          if (sub === 'tt' || sub === 'tiktok') profile = await (() => {
            const user = target.replace(/^@/, '').trim();
            return axios.get(`https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(user)}`, { timeout: 30000, headers: { 'User-Agent': UA } })
              .then(({ data }) => {
                if (!data || data.code !== 0 || !data.data) throw new Error(data?.msg || 'TikTok user not found.');
                const u = data.data.user || {}; const s = data.data.stats || {};
                return {
                  platform: 'TikTok', username: u.uniqueId || user, name: u.nickname || '-', bio: u.signature || '-',
                  avatar: u.avatarLarger || u.avatarMedium || u.avatarThumb || null,
                  stats: { followers: s.followerCount, following: s.followingCount, likes: s.heartCount, videos: s.videoCount },
                  url: `https://www.tiktok.com/@${u.uniqueId || user}`
                };
              });
          })();
          else if (sub === 'gh' || sub === 'github') profile = await stalkGitHub(target);
          else throw apiErr;
        }
      }

      const caption = box(`${profile.platform} Profile`, formatProfile(profile));
      if (profile.avatar && ['TikTok', 'Instagram', 'YouTube', 'GitHub'].includes(profile.platform)) {
        try {
          const buf = await fetchBuffer(profile.avatar);
          await ctx.send({ image: buf, caption });
          await ctx.react('✅');
          return;
        } catch {}
      }
      await ctx.react('✅');
      await ctx.reply(caption);
    } catch (err) {
      console.error('stalk error:', err.message);
      await ctx.react('❌');
      await ctx.reply(box('Stalk Failed', [err.response?.data?.message || err.message, 'Some platforms limit public access.']));
    }
  }
};