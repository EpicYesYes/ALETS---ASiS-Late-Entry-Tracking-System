
import { GoogleGenAI, Type } from "@google/genai";
import { DORM_RULES } from "../constants";

export const analyzeLateReason = async (name: string, reason: string, timestamp: string) => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const date = new Date(timestamp);
    const hour = date.getHours();
    
    const timeContext = (hour >= 5 && hour < 12) ? "pagi (sebelum sekolah/prep)" : 
                        (hour >= 12 && hour < 18) ? "tengah hari/petang" : 
                        "malam (pulang ke asrama)";

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Pelajar ${name} lewat pada waktu ${timeContext}. Sebab: "${reason}". Konteks: ${DORM_RULES}.`,
      config: {
        systemInstruction: `Anda adalah penyelia asrama yang tegas tetapi adil. Analisis alasan pelajar dan kategorikan kepada salah satu: 'Latihan Sukan/Unit', 'Masalah Kesihatan', 'Terbabas Tidur', 'Urusan Keluarga', atau 'Lain-lain'. Berikan ulasan ringkas (maks 15 patah perkataan) dalam Bahasa Melayu.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { 
              type: Type.STRING, 
              enum: ['Latihan Sukan/Unit', 'Masalah Kesihatan', 'Terbabas Tidur', 'Urusan Keluarga', 'Lain-lain'] 
            },
            ulasan: { type: Type.STRING }
          },
          required: ["category", "ulasan"]
        }
      }
    });

    const result = JSON.parse(response.text);
    return result;
  } catch (error) {
    console.error("Gemini Error:", error);
    return { 
      category: 'Lain-lain', 
      ulasan: "Rekod disimpan. Sila pastikan disiplin masa dikekalkan." 
    };
  }
};
