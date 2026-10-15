const webpush = require('web-push');

const SUPABASE_URL = 'https://kygbgpvfhbtfxnfcwjqx.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt5Z2JncHZmaGJ0ZnhuZmN3anF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc3OTIwODMsImV4cCI6MjEwMzM2ODA4M30.4DAO74beVomXNp7Oy8MgQATfy_w1tZKTwF9-xFH7H8g';

const VAPID_PUBLIC = 'BIeW1rpBFwe26kU4Z2SOZYmKZmKdX8w67GgFF_4WSCH1p5W7GKhjfxmX7hvUPEkSg3yMoEjB3oHdGEMXIJ9yEmI';
const VAPID_PRIVATE = 'GNrRpjB4bcUJCeg2Kqe4Miyk1PhGgjSjP5Qh_3lwaP8';

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

webpush.setVapidDetails('mailto:info@nevallc.com', VAPID_PUBLIC, VAPID_PRIVATE);

async function sbFetch(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`
    }
  });
  return res.json();
}

async function sendTelegram(message) {
  await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: message,
      parse_mode: 'HTML'
    })
  });
}

exports.handler = async (event) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const licenses = await sbFetch('licenses?select=*&order=expiry_date.asc');
    const subscriptions = await sbFetch('push_subscriptions?select=*');

    // Süresi yaklaşan lisansları filtrele (10 gün)
    const urgent = licenses.filter(l => {
      const expiry = new Date(l.expiry_date);
      expiry.setHours(0, 0, 0, 0);
      const days = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));

      if (l.snoozed_until) {
        const snoozeDate = new Date(l.snoozed_until);
        snoozeDate.setHours(0, 0, 0, 0);
        if (snoozeDate >= today) return false;
      }

      return days <= 10 && days >= 0;
    });

    // --- WEB PUSH ---
    const results = [];
    if (urgent.length && subscriptions.length) {
      for (const sub of subscriptions) {
        for (const l of urgent) {
          const expiry = new Date(l.expiry_date);
          expiry.setHours(0, 0, 0, 0);
          const days = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
          const label = days === 0 ? 'Bugün bitiyor!' : `${days} gün kaldı`;

          const payload = JSON.stringify({
            title: `⚠️ ${l.tenant_name}`,
            body: `${l.license_type} — ${label}`,
            data: { id: l.id }
          });

          try {
            await webpush.sendNotification(sub.subscription, payload);
            results.push(`Sent: ${l.tenant_name}`);
          } catch (e) {
            results.push(`Failed: ${l.tenant_name} — ${e.message}`);
          }
        }
      }
    }

    // --- TELEGRAM ---
    if (urgent.length && TELEGRAM_TOKEN && TELEGRAM_CHAT_ID) {
      const expired  = urgent.filter(l => {
        const d = Math.ceil((new Date(l.expiry_date) - today) / (1000 * 60 * 60 * 24));
        return d < 0;
      });
      const day3  = urgent.filter(l => {
        const d = Math.ceil((new Date(l.expiry_date) - today) / (1000 * 60 * 60 * 24));
        return d >= 0 && d <= 3;
      });
      const day6  = urgent.filter(l => {
        const d = Math.ceil((new Date(l.expiry_date) - today) / (1000 * 60 * 60 * 24));
        return d > 3 && d <= 6;
      });
      const day10 = urgent.filter(l => {
        const d = Math.ceil((new Date(l.expiry_date) - today) / (1000 * 60 * 60 * 24));
        return d > 6 && d <= 10;
      });

      let message = `📋 <b>Lisans Takip Raporu</b>\n📅 ${today.toLocaleDateString('tr-TR')}\n`;

      if (day3.length) {
        message += `\n🔴 <b>KRİTİK — 3 GÜN VE ALTI (${day3.length})</b>\n`;
        for (const l of day3) {
          const d = Math.ceil((new Date(l.expiry_date) - today) / (1000 * 60 * 60 * 24));
          message += `• ${l.tenant_name} — ${l.license_type} (${d === 0 ? 'Bugün bitiyor' : d + ' gün kaldı'})\n`;
        }
      }

      if (day6.length) {
        message += `\n🟠 <b>UYARI — 4-6 GÜN KALDI (${day6.length})</b>\n`;
        for (const l of day6) {
          const d = Math.ceil((new Date(l.expiry_date) - today) / (1000 * 60 * 60 * 24));
          message += `• ${l.tenant_name} — ${l.license_type} (${d} gün kaldı)\n`;
        }
      }

      if (day10.length) {
        message += `\n🟡 <b>BİLGİ — 7-10 GÜN KALDI (${day10.length})</b>\n`;
        for (const l of day10) {
          const d = Math.ceil((new Date(l.expiry_date) - today) / (1000 * 60 * 60 * 24));
          message += `• ${l.tenant_name} — ${l.license_type} (${d} gün kaldı)\n`;
        }
      }

      message += `\n🔗 <a href="https://365.nevallc.com">365.nevallc.com</a>`;

      await sendTelegram(message);
    }

    return { 
      statusCode: 200, 
      body: urgent.length ? results.join('\n') : 'No notifications to send.'
    };

  } catch (e) {
    return { statusCode: 500, body: e.message };
  }
};
