exports.handler = async function(event, context) {
  try {
    const SUPABASE_URL = process.env.SUPABASE_URL;
    const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
    const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
    const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

    // Supabase'den lisansları çek (REST API — paket gerekmez)
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/licenses?select=*&order=expiry_date.asc`,
      {
        headers: {
          'apikey': SUPABASE_SERVICE_KEY,
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    if (!res.ok) throw new Error(`Supabase hata: ${res.status}`);
    const licenses = await res.json();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expired = [];
    const day1    = [];
    const day7    = [];
    const day30   = [];

    for (const lic of licenses) {
      const expiry = new Date(lic.expiry_date);
      expiry.setHours(0, 0, 0, 0);

      // Snoozed kontrolü
      if (lic.snoozed_until) {
        const snoozed = new Date(lic.snoozed_until);
        snoozed.setHours(0, 0, 0, 0);
        if (snoozed >= today) continue;
      }

      const diffDays = Math.round((expiry - today) / (1000 * 60 * 60 * 24));

      if (diffDays < 0)        expired.push({ ...lic, diffDays });
      else if (diffDays <= 1)  day1.push({ ...lic, diffDays });
      else if (diffDays <= 7)  day7.push({ ...lic, diffDays });
      else if (diffDays <= 30) day30.push({ ...lic, diffDays });
    }

    if (!expired.length && !day1.length && !day7.length && !day30.length) {
      console.log('Uyarı gerektiren lisans yok.');
      return { statusCode: 200, body: 'OK - bildirim yok' };
    }

    let message = `📋 <b>Lisans Takip Raporu</b>\n📅 ${today.toLocaleDateString('tr-TR')}\n`;

    if (expired.length) {
      message += `\n🔴 <b>SÜRESİ DOLMUŞ (${expired.length})</b>\n`;
      for (const l of expired) {
        message += `• ${l.tenant_name} — ${l.license_type} (${Math.abs(l.diffDays)} gün önce doldu)\n`;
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

    // Telegram'a gönder
    const tgRes = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: message,
          parse_mode: 'HTML'
        })
      }
    );

    if (!tgRes.ok) throw new Error(`Telegram hata: ${tgRes.status}`);

    console.log('Telegram bildirimi gönderildi.');
    return { statusCode: 200, body: 'OK - bildirim gönderildi' };

  } catch (err) {
    console.error('Hata:', err);
    return { statusCode: 500, body: `Hata: ${err.message}` };
  }
};
