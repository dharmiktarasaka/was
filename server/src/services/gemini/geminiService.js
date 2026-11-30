const axios = require('axios');

class GeminiService {
  /**
   * Generate 3 customized WhatsApp marketing message variations using Google Gemini API
   */
  static async generateMarketingMessages({
    topic,
    targetAudience = 'Business Owners and Decision Makers',
    language = 'English',
    tone = 'professional', // professional, friendly, conversational
    length = 'medium', // short, medium, detailed
    businessName = '',
    customInstructions = '',
    availableVariables = ['name']
  }) {
    const apiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : '';
    const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

    // Format allowed and strictly excluded variable guidance
    const allowedVarsList = Array.isArray(availableVariables) && availableVariables.length > 0 
      ? availableVariables 
      : ['name'];
    
    const allowedVarsString = allowedVarsList.map(v => `{{${v}}}`).join(', ');
    const disallowedList = ['company', 'city', 'email'].filter(v => !allowedVarsList.includes(v));
    const exclusionPrompt = disallowedList.length > 0
      ? `CRITICAL VARIABLE RESTRICTION: The uploaded contact spreadsheet DOES NOT CONTAIN ${disallowedList.map(v => `{{${v}}}`).join(' or ')}.
- DO NOT USE ${disallowedList.map(v => `{{${v}}}`).join(' OR ')} ANYWHERE IN ANY MESSAGE.
- DO NOT write phrases like "for {{company}}" or "in {{city}}".
- Instead, phrase sentences smoothly and naturally without needing those placeholders (e.g. write "for your business" or "in your industry" or omit entirely).`
      : '';

    const systemPrompt = `You are an elite WhatsApp Direct Marketing copywriter specializing in high-converting, compliant WhatsApp Business messages.
You write compelling, conversational, and respectful messages that grab attention, outline specific value, and invite a natural dialogue.

Guidelines:
1. Supported Personalization Placeholders:
   You may ONLY use variables from this exact permitted list: ${allowedVarsString}.
   ${exclusionPrompt}
2. Structure:
   - Attention-grabbing opening hook.
   - Genuine customer pain-point or market opportunity.
   - Core value proposition or business solution.
   - Clear and friendly call to action (e.g., "Reply YES for a quick 5-min chat").
   - Polite opt-out note (e.g. "Reply STOP to unsubscribe").
3. Do not invent fake statistics, fake percentage claims or fake discounts.
4. Tone: ${tone}. Length preference: ${length}.
5. Language: ${language} (if Hinglish, write natural Latin-script Hindi-English mix as spoken in Indian business conversations).
6. Return your output strictly as a JSON array of 3 distinct variations with keys: "variantId" ('var_1', 'var_2', 'var_3'), "title", "content", "cta", "variablesUsed".
Do not include Markdown backticks or surrounding text, only the raw JSON array.`;

    const userPrompt = `Campaign Topic: ${topic}
Target Audience: ${targetAudience}
Sender Business Name: ${businessName || 'Our Agency / Company'}
Specific Instructions: ${customInstructions || 'Focus on immediate business growth and high ROI.'}
Allowed Placeholders: ${allowedVarsString}

Generate 3 unique, high-converting WhatsApp message variations now.`;

    if (!apiKey) {
      console.warn('[GeminiService] GEMINI_API_KEY is not configured in .env. Providing realistic AI templates.');
      return this.getFallbackVariations(topic, businessName, language, tone, allowedVarsList);
    }

    try {
      console.log(`[GeminiService] Calling Google Gemini API (${model}) with allowed variables: [${allowedVarsString}]...`);
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await axios.post(endpoint, {
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }]
          }
        ],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: 'application/json'
        }
      }, { timeout: 15000 });

      const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        const cleaned = text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Double sanitize each variation so no disallowed placeholder slips through
          for (const item of parsed) {
            if (item.content) {
              if (!allowedVarsList.includes('company')) {
                item.content = item.content.replace(/for\s+\{\{company\}\}/gi, 'for your business')
                                           .replace(/at\s+\{\{company\}\}/gi, 'at your business')
                                           .replace(/\{\{company\}\}/gi, 'your business');
              }
              if (!allowedVarsList.includes('city')) {
                item.content = item.content.replace(/in\s+\{\{city\}\}/gi, '')
                                           .replace(/across\s+\{\{city\}\}/gi, '')
                                           .replace(/\{\{city\}\}/gi, '');
              }
            }
          }
          console.log(`[GeminiService] Successfully generated ${parsed.length} variations via Google Gemini API!`);
          return parsed;
        }
      }
    } catch (error) {
      console.error('[GeminiService] Gemini API call error:', error.response?.data?.error?.message || error.message);
    }

    // Fallback if API fails or rate limits hit
    return this.getFallbackVariations(topic, businessName, language, tone, allowedVarsList);
  }

  static getFallbackVariations(topic, businessName, language, tone, allowedVars = ['name']) {
    const biz = businessName || 'our team';
    const hasCompany = allowedVars.includes('company');
    const hasCity = allowedVars.includes('city');

    const companyPhrase = hasCompany ? '{{company}}' : 'aapke business';
    const companyPhraseEng = hasCompany ? 'for {{company}}' : 'for your business';
    const cityPhrase = hasCity ? '{{city}} mein' : 'aaj kal market mein';
    const cityPhraseEng = hasCity ? 'in {{city}}' : 'across our industry';

    if (language.toLowerCase() === 'hinglish') {
      return [
        {
          variantId: 'var_1',
          title: 'Direct Value & High Growth',
          content: `Namaste {{name}} ji! 🙏\n\nKya aap ${companyPhrase} ke liye naye customers aur high-converting leads badhana chahte hain?\n\nHumne specific **${topic}** solutions design kiye hain jo businesses ko 2x enquiry growth deliver karte hain.\n\nAapke schedule ke hisaab se kya hum ek quick 5-minute WhatsApp call connect kar sakte hain?\n\nReply *YES* if interested! \n_(Reply STOP to opt out)_`,
          cta: 'Reply YES for a quick discussion',
          variablesUsed: hasCompany ? ['name', 'company'] : ['name']
        },
        {
          variantId: 'var_2',
          title: 'Consultative & Opportunity Focused',
          content: `Hello {{name}}, hope you are doing well!\n\nMain ${biz} se connect kar raha hoon. ${cityPhrase} kai growing companies **${topic}** ke through direct sales scale kar rahi hain.\n\nHum aapke liye free audit aur proposal share kar sakte hain.\n\nInterested in exploring this week?\n\nReply *INFO* for details.`,
          cta: 'Reply INFO to see our work',
          variablesUsed: hasCity ? ['name', 'city'] : ['name']
        },
        {
          variantId: 'var_3',
          title: 'Concise & Direct Action',
          content: `Hi {{name}}, quick question: Are you currently reviewing your strategy for **${topic}**?\n\nHum help karte hain fast implementation and reliable support ke saath.\n\nLet me know if you would like a brief 2-minute overview.\n\nReply *DETAILS* to see samples!`,
          cta: 'Reply DETAILS',
          variablesUsed: ['name']
        }
      ];
    }

    return [
      {
        variantId: 'var_1',
        title: 'High Impact & Value Driven',
        content: `Hello {{name}},\n\nAre you currently looking to elevate your business presence and drive more qualified client enquiries ${companyPhraseEng}?\n\nAt ${biz}, we specialize in results-driven **${topic}** designed to help forward-thinking businesses scale sustainably.\n\nWould you be open to a quick 5-minute conversation this week to see how this can benefit you?\n\nReply *YES* to connect!\n\n_Reply STOP anytime to unsubscribe._`,
        cta: 'Reply YES to connect',
        variablesUsed: hasCompany ? ['name', 'company'] : ['name']
      },
      {
        variantId: 'var_2',
        title: 'Solution & Problem Solver',
        content: `Hi {{name}},\n\nMany businesses ${cityPhraseEng} face challenges when trying to execute effective **${topic}** efficiently.\n\nWe provide an end-to-end modern solution that eliminates manual bottlenecks and accelerates your enquiries.\n\nCould we send over a 2-page brief showcasing our past results with similar companies?\n\nReply *SHARE* to receive the case study!`,
        cta: 'Reply SHARE to receive case study',
        variablesUsed: hasCity ? ['name', 'city'] : ['name']
      },
      {
        variantId: 'var_3',
        title: 'Concise Executive Summary',
        content: `Hello {{name}},\n\nQuick note regarding **${topic}**.\n\nWe help businesses implement high-performing systems quickly without complexity.\n\nIf this aligns with your current priorities, let me know and I'll share our portfolio.\n\nBest regards,\n${biz}`,
        cta: 'Reply to learn more',
        variablesUsed: ['name']
      }
    ];
  }
}

module.exports = GeminiService;
