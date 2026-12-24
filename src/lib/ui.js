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
  return box(title, items.map((item, i) => `${i + 1}. ${item}`));
}

module.exports = { box, section };
