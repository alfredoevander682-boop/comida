const express = require('express');
const axios = require('axios');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const PIXEL_ID = '794498627083693';
const ACCESS_TOKEN = process.env.META_ACCESS_TOKEN || 'EAAWagd4M84kBR5jQCj8untI1aFlZAf3O4iPp5nS3aFQLywxku69SIsh82JPSIR8os4nlC912wdvZC2ZBe6rqwIf57WQk6lkRivMg0ZCCoFfwpX8tFZBDvWZCBZA8ZAIT49nNouMwRZBXQ3ZBkmCPhAls88Hf8LvlOEPD9QWyeBZAwL9qzl5uwtQkBnuLkLxMFkTMwZDZD';
const META_API_URL = `https://graph.facebook.com/v18.0/${PIXEL_ID}/events`;

function hashEmail(email) {
  return crypto.createHash('sha256').update(email.toLowerCase().trim()).digest('hex');
}

app.get('/', (req, res) => {
  res.json({
    status: 'online',
    message: 'Webhook bridge para Meta Pixel',
    endpoints: {
      health: 'GET /health',
      webhook: 'POST /webhook (evento: compra_aprovada)',
    },
    pixel_id: PIXEL_ID,
    token_configurado: !(!ACCESS_TOKEN || ACCESS_TOKEN === 'SEU_TOKEN_AQUI'),
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', pixel_id: PIXEL_ID, token_ok: !(!ACCESS_TOKEN || ACCESS_TOKEN === 'SEU_TOKEN_AQUI') });
});

app.post('/webhook', async (req, res) => {
  const { event, data } = req.body;
  console.log('Webhook recebido:', JSON.stringify(req.body));

  if (!event || event !== 'compra_aprovada') {
    return res.status(200).json({ status: 'ignored', message: 'Evento ignorado' });
  }

  const eventData = {
    data: [{
      event_name: 'Purchase',
      event_time: Math.floor(Date.now() / 1000),
      action_source: 'website',
      user_data: {
        em: data?.email ? [hashEmail(data.email)] : [],
        ph: data?.phone ? [data.phone.replace(/\D/g, '')] : [],
        client_ip_address: req.ip,
        client_user_agent: req.get('User-Agent') || '',
      },
      custom_data: {
        currency: 'AOA',
        value: parseFloat(data?.amount) || 0,
        content_name: data?.product_name || '365 Receitas Sem Açúcar',
        content_type: 'product',
      },
      event_source_url: data?.source_url || '',
    }],
    access_token: ACCESS_TOKEN,
  };

  if (!ACCESS_TOKEN || ACCESS_TOKEN === 'SEU_TOKEN_AQUI') {
    console.log('META_ACCESS_TOKEN não configurado. Evento registrado mas não enviado ao Meta.');
    console.log('Payload que seria enviado:', JSON.stringify(eventData, null, 2));
    return res.status(200).json({ status: 'logged', message: 'Token não configurado. Evento apenas registrado.' });
  }

  try {
    const response = await axios.post(META_API_URL, eventData);
    console.log('Evento enviado ao Meta com sucesso:', response.data);
    res.status(200).json({ status: 'sent', meta_response: response.data });
  } catch (error) {
    console.error('Erro ao enviar para Meta:', error.response?.data || error.message);
    res.status(500).json({ status: 'error', message: 'Falha ao enviar para Meta' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Webhook bridge rodando na porta ${PORT}`);
  console.log(`Pixel ID: ${PIXEL_ID}`);
  console.log(`URL do webhook: http://localhost:${PORT}/webhook`);
});
