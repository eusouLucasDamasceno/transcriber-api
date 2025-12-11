import express from 'express';
import axios from 'axios';
import FormData from 'form-data';

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// URL da sua Evolution API (Fixa ou via Variável)
const EVO_API_URL = "https://evolution-api-production-403ff.up.railway.app"; 

app.post('/transcribe', async (req, res) => {
    try {
        console.log("📥 Recebendo pedido...");

        // 1. Verifica sua senha de segurança (TRANSCRIBE_KEY)
        const clientKey = req.headers['x-api-key'];
        const serverKey = process.env.TRANSCRIBE_KEY;
        
        if (clientKey !== serverKey) {
            return res.status(401).json({ error: "Senha incorreta (x-api-key)" });
        }

        // 2. Recebe os dados do Typebot (Versão ID)
        const { remoteJid, messageId, instanceName } = req.body;

        if (!remoteJid || !messageId) {
            return res.status(400).json({ error: "Faltando remoteJid ou messageId no JSON" });
        }

        const instance = instanceName || "Lucas Damasceno";
        // Codifica espaços no nome (Lucas%20Damasceno)
        const safeInstance = encodeURIComponent(instance.trim());
        
        console.log(`📡 Buscando áudio na Evolution (ID: ${messageId})...`);

        // 3. Pede o arquivo para a Evolution
        // A chave AUTHENTICATION_API_KEY vem das variáveis do Railway
        const evoResponse = await axios.post(
            `${EVO_API_URL}/chat/getBase64FromMediaMessage/${safeInstance}`,
            {
                message: { key: { id: messageId, fromMe: false, remoteJid: remoteJid } },
                convertToMp4: false
            },
            {
                headers: { 
                    "apikey": process.env.AUTHENTICATION_API_KEY, 
                    "Content-Type": "application/json" 
                }
            }
        );

        const base64Audio = evoResponse.data.base64;
        if (!base64Audio) {
            console.log("❌ Evolution não retornou o arquivo.");
            return res.status(404).json({ error: "Áudio não encontrado na Evolution." });
        }

        // 4. Converte e Manda para Groq
        const audioBuffer = Buffer.from(base64Audio, 'base64');
        const form = new FormData();
        form.append('file', audioBuffer, 'audio.ogg');
        form.append('model', 'whisper-large-v3');

        console.log("🚀 Transcrevendo com Groq...");
        const groqResponse = await axios.post(
            'https://api.groq.com/openai/v1/audio/transcriptions',
            form,
            {
                headers: {
                    ...form.getHeaders(),
                    'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
                }
            }
        );

        console.log("✅ Sucesso:", groqResponse.data.text);
        res.json({ text: groqResponse.data.text });

    } catch (error) {
        console.error("🚨 Erro:", error.response?.data || error.message);
        res.status(500).json({ error: "Erro interno", details: error.message });
    }
});

app.get('/', (req, res) => res.send('Transcriber V2 (Active Fetch) Online 🟢'));
app.listen(PORT, () => console.log(`Rodando na porta ${PORT}`));
