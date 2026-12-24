function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clean(s='') { return String(s).trim(); }
function isUrl(s='') { return /^https?:\/\//i.test(String(s).trim()); }
module.exports = { pick, clean, isUrl };
