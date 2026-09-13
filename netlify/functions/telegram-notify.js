const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

async function sendTelegram(message) {
  const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: message,
      parse_mode: 'HTML'
    })
  });
  if (!res.ok) throw new Error(`Telegram hata: ${res.status}`);
}

exports.handler = async function(event, context) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Süresi dolmuş veya yaklaşan lisansları çek
    const { data: licenses, error } = await supabase
      .from('licenses')
      .select('*')
      .order('expiry_date', { ascending: true });

    if (error) throw error;

    const expired   = [];
    const day1      = [];
    const day7      = [];
    const day30     = [];

    for (const lic of licenses) {
      const expiry = new Date(lic.expiry_date);
      expiry.setHours(0, 0, 0, 0);

      // Snoozed kontrolü
      if (lic.snoozed_until) {
        const snoozed = new Date(lic.snoozed_until);
        snoozed.setHours(0, 0, 0, 0);
        if (snoozed >= today) continue; // Ertelenmiş, atla
      }

      const diffDays = Math.round((expiry - today) / (1000 * 60 * 60 * 24));

      if (diffDays < 0)       expired.push({ ...lic, diffDays });
      else if (diffDays <= 1) day1.push({ ...lic, diffDays });
      else if (diffDays <= 7) day7.push({ ...lic, diffDays });
      else if (diffDays <= 30) day30.push({ ...lic, diffDays });
    }

    // Hiç uyarı yoksa sessiz kal
    if (!expired.length && !day1.length && !day7.length && !day30.length) {
      console.log('Uyarı gerektiren lisans yok.');
      return { statusCode: 200, body: 'OK - bildirim yok' };
    }

    // Mesaj oluştur
    let message = `📋 <b>Lisans Takip Raporu</b>\n📅 ${today.toLocaleDateString('tr-TR')}\n`;

    if (expired.length) {
      message += `\n🔴 <b>SÜRESİ DOLMUŞ (${expired.length})</b>\n`;
      for (const l of expired) {
        const gun = Math.abs(l.diffDays);
        message += `• ${l.tenant_name} — ${l.license_type} (${gun} gün önce doldu)\n`;
      }
    }

    if (day1.length) {
      message += `\n🔴 <b>BUGÜN / YARIN BİTİYOR (${day1.length})</b>\n`;
      for (const l of day1) {
        const label = l.diffDays === 0 ? 'Bugün' : 'Yarın';
        message += `• ${l.tenant_name} — ${l.license_type} (${label})\n`;
      }
    }

    if (day7.length) {
      message += `\n🟠 <b>7 GÜN İÇİNDE BİTİYOR (${day7.length})</b>\n`;
      for (const l of day7) {
        message += `• ${l.tenant_name} — ${l.license_type} (${l.diffDays} gün kaldı)\n`;
      }
    }

    if (day30.length) {
      message += `\n🟡 <b>30 GÜN İÇİNDE BİTİYOR (${day30.length})</b>\n`;
      for (const l of day30) {
        message += `• ${l.tenant_name} — ${l.license_type} (${l.diffDays} gün kaldı)\n`;
      }
    }

    message += `\n🔗 <a href="https://365.nevallc.com">365.nevallc.com</a>`;

    await sendTelegram(message);
    console.log('Telegram bildirimi gönderildi.');

    return { statusCode: 200, body: 'OK - bildirim gönderildi' };

  } catch (err) {
    console.error('Hata:', err);
    return { statusCode: 500, body: `Hata: ${err.message}` };
  }
};
