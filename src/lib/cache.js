class TTLMap {
  constructor(ttlMs = 60000, max = 5000, autoPruneMs = 0) {
    this.ttlMs = ttlMs;
    this.max = max;
    this.map = new Map();
    if (autoPruneMs > 0) {
      this._timer = setInterval(() => this.prune(), autoPruneMs);
      if (typeof this._timer.unref === 'function') this._timer.unref();
    }
  }

  _now() { return Date.now(); }

  get(key) {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expires <= this._now()) {
      this.map.delete(key);
      return undefined;
    }
    // refresh LRU position
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key, value, ttlMs = this.ttlMs) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expires: this._now() + ttlMs });
    if (this.map.size > this.max) this.prune();
    return this;
  }

  has(key) { return this.get(key) !== undefined; }

  delete(key) { return this.map.delete(key); }

  clear() { this.map.clear(); }

  prune() {
    const now = this._now();
    for (const [key, entry] of this.map) {
      if (entry.expires <= now) this.map.delete(key);
    }
    // still over capacity: drop oldest entries (Map keeps insertion order)
    while (this.map.size > this.max) {
      const first = this.map.keys().next().value;
      this.map.delete(first);
    }
  }

  get size() { return this.map.size; }
}

module.exports = { TTLMap };
