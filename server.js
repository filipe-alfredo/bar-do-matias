require('dotenv').config();
const { createServer } = require('./server/routes');
const { PROVIDERS, isProviderConfigured } = require('./server/providers');

const PORT = Number(process.env.PORT) || 8080;
const server = createServer();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Boteco do Matias em http://localhost:${PORT}`);
  console.log(`Endpoint de IA para colocar no jogo: http://localhost:${PORT}/api/chat`);

  const configured = Object.entries(PROVIDERS)
    .filter(([, provider]) => isProviderConfigured(provider))
    .map(([, provider]) => provider.label);
  console.log(`Provedores configurados: ${configured.join(', ') || 'nenhum (defina as chaves no .env)'}`);

  const pending = Object.entries(PROVIDERS)
    .filter(([, provider]) => !isProviderConfigured(provider))
    .map(([, provider]) => provider.label);
  if (pending.length) console.log(`Sem chave/configuração: ${pending.join(', ')}`);
});
