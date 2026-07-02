const express = require('express');
const axios = require('axios');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const PIXEL_ID = '794498627083693';
const ACCESS_TOKEN = process.env.META_ACCESS_TOKEN || 'SEU_TOKEN_AQUI';
const META_API_URL = `https://graph.facebook.com/v18.0/${PIXEL_ID}/events`;

function hashEmail(email) {
  return crypto.createHash('sha256').update(email.toLowerCase().trim()).digest('hex');
}

app.post('/webhook', async (req, res) => {
  const { event, data } = req.body;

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

  try {
    const response = await axios.post(META_API_URL, eventData);
    console.log('Evento enviado ao Meta com sucesso:', response.data);
    res.status(200).json({ status: 'sent', meta_response: response.data });
  } catch (error) {
    console.error('Erro ao enviar para Meta:', error.response?.data || error.message);
    res.status(500).json({ status: 'error', message: 'Falha ao enviar para Meta' });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', pixel_id: PIXEL_ID });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Webhook bridge rodando na porta ${PORT}`);
  console.log(`Pixel ID: ${PIXEL_ID}`);
  console.log(`URL do webhook: http://localhost:${PORT}/webhook`);
});
