const jsQR = require('jsqr');
const Jimp = require('jimp');
const { downloadMediaMessage } = require('../src/lib/media');
const { box } = require('../src/lib/ui');

function parseTLV(str) {
  const out = [];
  let i = 0;
  while (i + 4 <= str.length) {
    const id = str.slice(i, i + 2);
    const len = parseInt(str.slice(i + 2, i + 4), 10);
    if (Number.isNaN(len) || len < 0 || i + 4 + len > str.length) break;
    const value = str.slice(i + 4, i + 4 + len);
    out.push({ id, len, value });
    i += 4 + len;
  }
  return { items: out, ok: i === str.length };
}

function tlvMap(items) {
  const m = {};
  for (const it of items) m[it.id] = it.value;
  return m;
}

function parseQris(payload) {
  const top = parseTLV(payload);
  if (!top.items.length) return null;
  const m = tlvMap(top.items);

  const info = {
    payloadFormat: m['00'],
    initMethod: m['01'] === '11' ? 'Static' : (m['01'] === '12' ? 'Dynamic' : m['01']),
    merchantName: m['59'],
    merchantCity: m['60'],
    merchantCategory: m['52'],
    currency: m['53'] === '360' ? 'IDR (360)' : m['53'],
    amount: m['54'],
    country: m['58'],
    crc: m['63'],
    merchantAccounts: [],
    additional: {}
  };

  // Merchant account info 26-51
  for (let n = 26; n <= 51; n++) {
    const id = String(n);
    if (!m[id]) continue;
    const nested = parseTLV(m[id]);
    const nm = tlvMap(nested.items);
    info.merchantAccounts.push({
      id,
      gui: nm['00'],
      merchantId: nm['01'] || nm['02'] || nm['03'] || nm['04'],
      subMerchantId: nm['05'] || nm['06'],
      raw: nm
    });
  }

  // Additional data 62
  if (m['62']) {
    const nested = parseTLV(m['62']);
    const nm = tlvMap(nested.items);
    info.additional = {
      billNumber: nm['01'],
      mobileNumber: nm['02'],
      storeLabel: nm['03'],
      loyaltyNumber: nm['04'],
      referenceLabel: nm['05'],
      customerLabel: nm['06'],
      terminalLabel: nm['07'],
      purpose: nm['08'],
      raw: nm
    };
  }

  // Heuristic: is this QRIS/EMVCo?
  const looksEmv = !!(m['00'] && m['59'] && m['58'] && m['63']);
  if (!looksEmv) return null;
  return info;
}

module.exports = {
  name: 'qrleak',
  alias: ['readqr', 'scanqr', 'qris'],
  category: 'tools',
  desc: 'Read a QR code / QRIS image and show its data',
  usage: '.qrleak (reply to a QR/QRIS image)',
  async execute(ctx) {
    const quoted = ctx.m.quoted?.message || {};
    const direct = ctx.msg.message || {};
    const img = quoted.imageMessage || direct.imageMessage;
    if (!img) {
      return ctx.reply(box('QR Leak', [
        `Reply to a QR/QRIS image with ${ctx.prefix}qrleak`,
        'I will decode the QR and extract the data.'
      ]));
    }

    await ctx.react('🔎');
    try {
      const media = await downloadMediaMessage(img, 'image');
      const image = await Jimp.read(media);
      const { data, width, height } = image.bitmap;
      // jsQR expects RGBA Uint8ClampedArray
      const code = jsQR(new Uint8ClampedArray(data), width, height);
      if (!code || !code.data) {
        await ctx.react('❌');
        return ctx.reply(box('QR Leak', ['No QR code found in that image.', 'Try a clearer image.']));
      }

      const payload = code.data.trim();
      const qris = parseQris(payload);
      const lines = [];

      if (qris) {
        lines.push('Type: QRIS / EMVCo QR');
        if (qris.merchantName) lines.push(`Merchant: ${qris.merchantName}`);
        if (qris.merchantCity) lines.push(`City: ${qris.merchantCity}`);
        if (qris.country) lines.push(`Country: ${qris.country}`);
        if (qris.merchantCategory) lines.push(`Category (MCC): ${qris.merchantCategory}`);
        if (qris.currency) lines.push(`Currency: ${qris.currency}`);
        if (qris.amount) lines.push(`Amount: ${qris.amount}`);
        else lines.push('Amount: not set (static/input by payer)');
        if (qris.initMethod) lines.push(`Method: ${qris.initMethod}`);
        if (qris.crc) lines.push(`CRC: ${qris.crc}`);

        if (qris.merchantAccounts.length) {
          lines.push('');
          lines.push('Merchant Account:');
          for (const acc of qris.merchantAccounts) {
            if (acc.gui) lines.push(`  GUI: ${acc.gui}`);
            if (acc.merchantId) lines.push(`  ID: ${acc.merchantId}`);
            if (acc.subMerchantId) lines.push(`  Sub ID: ${acc.subMerchantId}`);
          }
        }

        const add = qris.additional || {};
        const addParts = [];
        if (add.billNumber) addParts.push(`Bill: ${add.billNumber}`);
        if (add.referenceLabel) addParts.push(`Ref: ${add.referenceLabel}`);
        if (add.terminalLabel) addParts.push(`Terminal: ${add.terminalLabel}`);
        if (add.storeLabel) addParts.push(`Store: ${add.storeLabel}`);
        if (add.purpose) addParts.push(`Purpose: ${add.purpose}`);
        if (addParts.length) {
          lines.push('');
          lines.push('Additional:');
          for (const p of addParts) lines.push(`  ${p}`);
        }

        lines.push('');
        lines.push('Raw payload:');
        lines.push(payload.length > 500 ? payload.slice(0, 500) + '...' : payload);
      } else {
        lines.push('Type: QR Code');
        lines.push('');
        lines.push('Content:');
        lines.push(payload.length > 1500 ? payload.slice(0, 1500) + '...' : payload);
      }

      await ctx.react('✅');
      await ctx.reply(box('QR Leak', lines));
    } catch (err) {
      console.error('qrleak error:', err);
      await ctx.react('❌');
      await ctx.reply(box('QR Leak Failed', [err.message]));
    }
  }
};
