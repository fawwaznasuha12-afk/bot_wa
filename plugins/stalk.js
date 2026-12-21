const axios = require('axios');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function fetchBuffer(url) {
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 30000, headers: { 'User-Agent': UA } });
  return Buffer.from(res.data);
}

async function stalkTikTok(username) {
  const user = username.replace(/^@/, '').trim();
  const { data } = await axios.get(`https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(user)}`, {
    timeout: 30000,
    headers: { 'User-Agent': UA }
  });
  if (!data || data.code !== 0 || !data.data) throw new Error(data?.msg || 'TikTok user not found.');
  const u = data.data.user || {};
  const s = data.data.stats || {};
  return {
    platform: 'TikTok',
    username: u.uniqueId || user,
    name: u.nickname || '-',
    bio: u.signature || '-',
    avatar: u.avatarLarger || u.avatarMedium || u.avatarThumb || null,
    stats: {
      followers: s.followerCount,
      following: s.followingCount,
      likes: s.heartCount,
      videos: s.videoCount
    },
    url: `https://www.tiktok.com/@${u.uniqueId || user}`
  };
}

async function stalkInstagram(username) {
  const user = username.replace(/^@/, '').trim();
  const { data } = await axios.get(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(user)}`, {
    timeout: 30000,
    headers: {
      'User-Agent': UA,
      'x-ig-app-id': '936619743392459',
      'Accept-Language': 'en-US,en;q=0.9'
    }
  });
  const u = data?.data?.user;
  if (!u) throw new Error('Instagram user not found or access is restricted.');
  return {
    platform: 'Instagram',
    username: u.username || user,
    name: u.full_name || '-',
    bio: u.biography || '-',
    avatar: u.profile_pic_url_hd || u.profile_pic_url || null,
    stats: {
      followers: u.edge_followed_by?.count,
      following: u.edge_follow?.count,
      posts: u.edge_owner_to_timeline_media?.count
    },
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
  let subs = null;
  const subMatch = html.match(/"subscriberCountText":\{"simpleText":"([^"]+)"\}/);
  if (subMatch) subs = subMatch[1];
  return {
    platform: 'YouTube',
    username: canonical.split('/').pop() || q,
    name: title.replace(/ - YouTube$/, ''),
    bio: desc,
    avatar: image,
    stats: { subscribers: subs || '-' },
    url: canonical
  };
}

function formatProfile(p) {
  const lines = [`*${p.platform} Profile*`];
  lines.push(`Username: ${p.username || '-'}`);
  lines.push(`Name: ${p.name || '-'}`);
  if (p.verified !== undefined) lines.push(`Verified: ${p.verified ? 'yes' : 'no'}`);
  if (p.private !== undefined) lines.push(`Private: ${p.private ? 'yes' : 'no'}`);
  if (p.bio) lines.push(`Bio: ${p.bio}`);
  if (p.stats) {
    for (const [k, v] of Object.entries(p.stats)) {
      if (v === undefined || v === null) continue;
      lines.push(`${k[0].toUpperCase() + k.slice(1)}: ${v}`);
    }
  }
  if (p.url) lines.push(`URL: ${p.url}`);
  return lines.join('\n');
}

module.exports = {
  name: 'stalk',
  alias: ['stalktt', 'stalkig', 'stalkyt', 'stalkgh', 'igstalk', 'ttstalk', 'ytstalk'],
  category: 'osint',
  desc: 'Look up public profiles (TikTok, Instagram, YouTube, GitHub, X)',
  usage: '.stalk tt <username> | .stalk ig <username> | .stalk yt <@channel> | .stalk gh <username> | .stalk x <username>',
  async execute(ctx) {
    const map = { stalktt: 'tt', ttstalk: 'tt', stalkig: 'ig', igstalk: 'ig', stalkyt: 'yt', ytstalk: 'yt', stalkgh: 'gh' };
    let sub = map[ctx.command] || (ctx.args[0] || '').toLowerCase();
    let target = map[ctx.command] ? ctx.text.trim() : ctx.args.slice(1).join(' ').trim();

    if (!map[ctx.command] && !target && ctx.args[0] && /^https?:\/\//i.test(ctx.args[0])) {
      const u = ctx.args[0];
      if (/tiktok\.com/i.test(u)) { sub = 'tt'; target = u.split('@').pop().split(/[/?]/)[0]; }
      else if (/instagram\.com/i.test(u)) { sub = 'ig'; target = u.split('instagram.com/').pop().split(/[/?]/)[0]; }
      else if (/youtube\.com|youtu\.be/i.test(u)) { sub = 'yt'; target = u; }
      else if (/github\.com/i.test(u)) { sub = 'gh'; target = u.split('github.com/').pop().split(/[/?]/)[0]; }
      else if (/x\.com|twitter\.com/i.test(u)) { sub = 'x'; target = u.split('/').filter(Boolean).pop(); }
    }

    if (!['tt', 'tiktok', 'ig', 'instagram', 'yt', 'youtube', 'gh', 'github', 'x', 'twitter'].includes(sub)) {
      return ctx.reply(
        `*Stalker*\n` +
        `${ctx.prefix}stalk tt <username>\n` +
        `${ctx.prefix}stalk ig <username>\n` +
        `${ctx.prefix}stalk yt <@channel|url>\n` +
        `${ctx.prefix}stalk gh <username>\n` +
        `${ctx.prefix}stalk x <username>\n\n` +
        `For TikTok and Instagram, the bot also sends the profile photo when available.`
      );
    }
    if (!target) return ctx.reply('Provide a username or URL.');

    await ctx.react('🔎');
    try {
      let profile;
      if (sub === 'tt' || sub === 'tiktok') profile = await stalkTikTok(target);
      else if (sub === 'ig' || sub === 'instagram') profile = await stalkInstagram(target);
      else if (sub === 'gh' || sub === 'github') profile = await stalkGitHub(target);
      else if (sub === 'yt' || sub === 'youtube') profile = await stalkYouTubeChannel(target);
      else if (sub === 'x' || sub === 'twitter') {
        const user = target.replace(/^@/, '').trim();
        const url = `https://r.jina.ai/http://x.com/${encodeURIComponent(user)}`;
        let bio = '-';
        try {
          const { data } = await axios.get(url, { timeout: 20000, headers: { 'User-Agent': UA } });
          const text = String(data).slice(0, 2000);
          const m = text.match(/(.{0,200}@${user}.{0,200})/i);
          bio = (m ? m[1] : text.split('\n').slice(0, 5).join(' ')).slice(0, 300);
        } catch {}
        profile = { platform: 'X (Twitter)', username: user, name: user, bio, avatar: null, stats: {}, url: `https://x.com/${user}` };
      }

      const caption = formatProfile(profile);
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
      await ctx.reply(`Lookup failed: ${err.response?.data?.message || err.message}\nSome platforms limit public access.`);
    }
  }
};
