import { GoogleGenAI, Type } from "@google/genai";
import { DreamAnalysis } from "../types";

// Initialize the client strictly with the environment variable
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

// Helper to convert Blob to Base64
const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result.split(',')[1]);
      } else {
        reject(new Error('Failed to convert blob to base64'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export const analyzeDreamAudio = async (audioBlob: Blob): Promise<DreamAnalysis> => {
  const base64Audio = await blobToBase64(audioBlob);

  const prompt = `
    You are an expert Jungian dream analyst and psychologist. 
    Listen to this dream description carefully.
    
    1. Transcribe the audio accurately.
    2. Analyze the dream for subconscious messages, hidden meanings, and emotional states.
    3. Identify key archetypes present.
    4. Provide a creative title.
    5. Rate the intensity of primary emotions (0-100).
    6. Generate a list of 5-8 concise, searchable tags (single words or short phrases) relevant to the dream content for categorization.
    
    Return the response in JSON format.
  `;

  // Schema definition for structured output
  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      transcription: { type: Type.STRING },
      interpretation: { type: Type.STRING },
      themes: { 
        type: Type.ARRAY, 
        items: { type: Type.STRING } 
      },
      emotions: {
        type: Type.ARRAY, 
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            value: { type: Type.INTEGER }
          }
        }
      },
      archetypes: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      },
      actionableAdvice: { type: Type.STRING, description: "What the subconscious is asking the user to do." },
      suggestedTags: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Concise keywords for tagging"
      }
    },
    required: ["title", "transcription", "interpretation", "themes", "emotions", "archetypes", "actionableAdvice", "suggestedTags"]
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: audioBlob.type || 'audio/webm',
              data: base64Audio
            }
          },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        systemInstruction: "You are a mystical yet grounded dream interpreter. Your tone is soothing, insightful, and deep.",
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");
    
    return JSON.parse(text) as DreamAnalysis;

  } catch (error) {
    console.error("Error analyzing dream:", error);
    throw error;
  }
};

export const generateDreamVisual = async (analysis: DreamAnalysis): Promise<string> => {
  try {
    // Construct a rich prompt based on analysis data
    const dominantEmotions = analysis.emotions
      .sort((a, b) => b.value - a.value)
      .slice(0, 2)
      .map(e => e.name)
      .join(", ");
    
    const themes = analysis.themes.slice(0, 3).join(", ");

    const prompt = `
      Create a piece of abstract, surrealist digital art representing a dream titled "${analysis.title}".
      
      Visual Elements to include based on dream themes: ${themes}.
      Color Palette and Atmosphere based on these emotions: ${dominantEmotions}.
      
      Style: Abstract Expressionism mixed with Dreamcore. Ethereal, mystical, deep, texture-heavy. 
      Avoid literal interpretations; focus on the feeling and subconscious symbolism.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: prompt }]
      },
      config: {
        imageConfig: {
            aspectRatio: "1:1"
        }
      }
    });

    // Check for inlineData (Base64 image)
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("No image generated");

  } catch (error) {
    console.error("Error generating image:", error);
    // Fallback to a placeholder if generation fails
    return "https://picsum.photos/800/800?grayscale&blur=2"; 
  }
};