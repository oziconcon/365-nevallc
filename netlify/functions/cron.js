const webpush = require('web-push');

const SUPABASE_URL = 'https://kygbgpvfhbtfxnfcwjqx.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt5Z2JncHZmaGJ0ZnhuZmN3anF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc3OTIwODMsImV4cCI6MjEwMzM2ODA4M30.4DAO74beVomXNp7Oy8MgQATfy_w1tZKTwF9-xFH7H8g';

const VAPID_PUBLIC = 'BIeW1rpBFwe26kU4Z2SOZYmKZmKdX8w67GgFF_4WSCH1p5W7GKhjfxmX7hvUPEkSg3yMoEjB3oHdGEMXIJ9yEmI';
const VAPID_PRIVATE = 'GNrRpjB4bcUJCeg2Kqe4Miyk1PhGgjSjP5Qh_3lwaP8';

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

exports.handler = async (event) => {
  // Sadece GET ile tetiklenebilir (Netlify scheduled function veya cron servisi)
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Süresi 15 gün veya daha az kalan lisansları çek
    const licenses = await sbFetch('licenses?select=*&order=expiry_date.asc');
    const subscriptions = await sbFetch('push_subscriptions?select=*');

    const urgent = licenses.filter(l => {
      const expiry = new Date(l.expiry_date);
      expiry.setHours(0, 0, 0, 0);
      const days = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));

      // Snoozed kontrolü
      if (l.snoozed_until) {
        const snoozeDate = new Date(l.snoozed_until);
        snoozeDate.setHours(0, 0, 0, 0);
        if (snoozeDate >= today) return false;
      }

      return days <= 15 && days >= 0;
    });

    if (!urgent.length || !subscriptions.length) {
      return { statusCode: 200, body: 'No notifications to send.' };
    }

    const results = [];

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

    return { statusCode: 200, body: results.join('\n') };
  } catch (e) {
    return { statusCode: 500, body: e.message };
  }
};
