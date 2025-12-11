import express from 'express';
import axios from 'axios';
import FormData from 'form-data';

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.post('/transcribe', async (req, res) => {
    try {
        // 1. Segurança: Verifica a senha interna
        const clientKey = req.headers['x-api-key'];
        const serverKey = process.env.TRANSCRIBE_KEY;
        
        if (!serverKey) return res.status(500).json({ error: "TRANSCRIBE_KEY não configurada no servidor" });
        if (clientKey !== serverKey) return res.status(401).json({ error: "Senha incorreta (x-api-key)" });

        // 2. Valida URL do áudio
        const { url } = req.body;
        if (!url) return res.status(400).json({ error: "URL do áudio obrigatória" });

        console.log("Baixando áudio de:", url);

        // 3. Baixa o áudio da URL fornecida (Evolution/WhatsApp)
        const audioResponse = await axios.get(url, { responseType: 'arraybuffer' });
        
        // 4. Prepara envio para a Groq
        const form = new FormData();
        form.append('file', Buffer.from(audioResponse.data), 'audio.ogg');
        form.append('model', 'whisper-large-v3'); // Modelo Turbo da Groq

        // 5. Envia para Groq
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

        // 6. Devolve o texto
        console.log("Transcrição:", groqResponse.data.text);
        res.json({ text: groqResponse.data.text });

    } catch (error) {
        console.error("Erro:", error.response?.data || error.message);
        res.status(500).json({ error: "Erro na transcrição", details: error.message });
    }
});

app.get('/', (req, res) => res.send('Transcriber Online 🟢'));

app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
