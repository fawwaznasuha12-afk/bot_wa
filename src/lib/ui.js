function box(title, content = []) {
  const lines = Array.isArray(content) ? content : String(content).split('\n');
  const out = [`╭─❀─〔 ${title} 〕─────────`];
  for (const line of lines) {
    if (line === '') out.push('│');
    else out.push(`│  ${line}`);
  }
  out.push('╰────────────────────────────❀');
  return out.join('\n');
}

function section(title, items = []) {
  const out = [`*╭──❒ ${title} ❒───⊷*`];
  out.push('│╭──────────✠──❀');
  items.forEach((item, i) => {
    out.push(`││ *${i + 1}.* ${item}`);
  });
  out.push('│╰──────────✠──❀');
  out.push('╰──────────────⊷');
  return out.join('\n');
}

module.exports = { box, section };
