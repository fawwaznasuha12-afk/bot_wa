const axios = require('axios');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'weather',
  alias: ['cuaca'],
  category: 'tools',
  desc: 'Get weather for a city',
  usage: '.weather <city>',
  async execute(ctx) {
    const city = ctx.text.trim();
    if (!city) return ctx.reply(box('Weather', [`Usage: ${ctx.prefix}weather <city>`]));
    await ctx.react('🔎');
    try {
      // geocode
      const geo = await axios.get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`, { timeout: 20000 });
      const place = geo.data?.results?.[0];
      if (!place) return ctx.reply(box('Weather', ['City not found.']));

      const w = await axios.get(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`, { timeout: 20000 });
      const c = w.data?.current;
      const codes = {
        0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
        45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
        61: 'Slight rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Slight snow', 73: 'Snow', 75: 'Heavy snow',
        80: 'Rain showers', 81: 'Rain showers', 82: 'Heavy showers', 95: 'Thunderstorm'
      };
      const desc = codes[c.weather_code] || `Code ${c.weather_code}`;
      await ctx.react('✅');
      await ctx.reply(box('Weather', [
        `Location: ${place.name}${place.admin1 ? ', ' + place.admin1 : ''}, ${place.country || ''}`,
        `Condition: ${desc}`,
        `Temperature: ${c.temperature_2m}°C`,
        `Feels like: ${c.apparent_temperature}°C`,
        `Humidity: ${c.relative_humidity_2m}%`,
        `Wind: ${c.wind_speed_10m} km/h`,
        `Time: ${c.time} (${w.data.timezone || ''})`
      ]));
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('Weather Failed', [err.message]));
    }
  }
};
