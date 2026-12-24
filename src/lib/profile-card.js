function profileSpec({ title, badge, rows = [], footer, chips = [] }) {
  return {
    title,
    subtitle: 'Bot user profile',
    badge,
    accent: '#a855f7',
    chips,
    sections: [
      { title: 'User Information', items: rows.filter((r) => r && r.label) },
      { title: 'Note', items: ['Data is stored locally in the bot database.'] }
    ],
    footer: footer || ['.me for your own profile']
  };
}

module.exports = { profileSpec };
