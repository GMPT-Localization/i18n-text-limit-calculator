import { GoogleGenAI } from "@google/genai";

async function test() {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "Translate hello to Spanish",
    });
    console.log("Success:", !!response.text, response.text);
  } catch(e) {
    console.error("Error:", e.message);
  }
}
test();
