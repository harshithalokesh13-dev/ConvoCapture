import axios from 'axios';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_KEY;

export async function generateMOM(transcript: string): Promise<string> {
  const prompt = `
Analyze this conversation transcript and generate a structured report.

Format it exactly as:

# Conversation Summary
[2-3 sentence overview of what the conversation was about]

## Key Highlights
- [Most important points discussed]

## Action Items & Decisions
- [What was decided or needs to be done]

## Important Deadlines / Dates Mentioned
- [Any dates, times, deadlines mentioned - write "None mentioned" if absent]

## Tone & Context
[Brief note on the nature - professional meeting, casual chat, argument, etc.]

## Notable Quotes
[1-2 important direct quotes if any - write "None" if absent]

Transcript:
${transcript}
  `;

  const response = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
    {
      contents: [{ parts: [{ text: prompt }] }],
    }
  );

  return response.data.candidates[0].content.parts[0].text;
}