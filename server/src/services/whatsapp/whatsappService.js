const axios = require('axios');
const { decryptToken } = require('../../utils/encryption');
const WhatsAppAccount = require('../../models/WhatsAppAccount');

class WhatsAppService {
  /**
   * Get decrypted token for user's connected WhatsApp account
   */
  static async getAccountCredentials(userId) {
    let account = null;
    try {
      account = await WhatsAppAccount.findOne({ userId, status: 'connected' });
    } catch (e) {
      // ignore
    }

    if (!account) {
      // In sandbox demo test if user has not yet connected
      return {
        account: { isTestMode: true, displayPhoneNumber: '+91 98765 00000', phoneNumberId: '109283746501928' },
        token: 'demo_token',
        phoneNumberId: '109283746501928',
        wabaId: 'WABA_DEMO'
      };
    }

    const token = decryptToken(account.encryptedAccessToken, account.accessTokenIv, account.accessTokenTag);
    return {
      account,
      token,
      phoneNumberId: account.phoneNumberId,
      wabaId: account.wabaId
    };
  }

  /**
   * Send WhatsApp text message via Cloud API
   */
  static async sendTextMessage({ userId, to, text, previewUrl = false }) {
    const { account, token, phoneNumberId } = await this.getAccountCredentials(userId);
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v19.0';
    const cleanTo = to.replace(/[^0-9]/g, '');

    // In demo/test mode if no real Meta token configured
    if (account.isTestMode || token.startsWith('demo_')) {
      throw new Error('No active WhatsApp connection found. Please scan the QR code in the WhatsApp Connect tab to link your device.');
    }

    const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    try {
      const response = await axios.post(
        url,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanTo,
          type: 'text',
          text: {
            preview_url: previewUrl,
            body: text
          }
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      const msgId = response.data?.messages?.[0]?.id;
      return {
        success: true,
        whatsappMessageId: msgId,
        status: 'accepted'
      };
    } catch (error) {
      console.error('[WhatsAppService] Send Error:', error.response?.data || error.message);
      const metaError = error.response?.data?.error;
      throw new Error(metaError?.message || error.message);
    }
  }

  /**
   * Send WhatsApp Image message with optional caption (Meta Cloud API)
   */
  static async sendImageMessage({ userId, to, imageUrl, caption = '' }) {
    const { account, token, phoneNumberId } = await this.getAccountCredentials(userId);
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v19.0';
    const cleanTo = to.replace(/[^0-9]/g, '');

    if (account.isTestMode || token.startsWith('demo_')) {
      throw new Error('No active WhatsApp connection found. Please scan the QR code in the WhatsApp Connect tab to link your device.');
    }

    const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    try {
      const response = await axios.post(
        url,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanTo,
          type: 'image',
          image: {
            link: imageUrl,
            caption: caption
          }
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 15000
        }
      );

      const msgId = response.data?.messages?.[0]?.id;
      return {
        success: true,
        whatsappMessageId: msgId,
        status: 'accepted'
      };
    } catch (error) {
      console.error('[WhatsAppService] Send Image Error:', error.response?.data || error.message);
      const metaError = error.response?.data?.error;
      throw new Error(metaError?.message || error.message);
    }
  }

  /**
   * Send WhatsApp Template message (for marketing outside 24h window)
   */
  static async sendTemplateMessage({ userId, to, templateName, languageCode = 'en_US', components = [] }) {
    const { account, token, phoneNumberId } = await this.getAccountCredentials(userId);
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v19.0';
    const cleanTo = to.replace(/[^0-9]/g, '');

    if (account.isTestMode || token.startsWith('demo_')) {
      throw new Error('No active WhatsApp connection found. Please scan the QR code in the WhatsApp Connect tab to link your device.');
    }

    const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    try {
      const response = await axios.post(
        url,
        {
          messaging_product: 'whatsapp',
          to: cleanTo,
          type: 'template',
          template: {
            name: templateName,
            language: { code: languageCode },
            components
          }
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      const msgId = response.data?.messages?.[0]?.id;
      return {
        success: true,
        whatsappMessageId: msgId,
        status: 'accepted'
      };
    } catch (error) {
      console.error('[WhatsAppService] Send Template Error:', error.response?.data || error.message);
      const metaError = error.response?.data?.error;
      throw new Error(metaError?.message || error.message);
    }
  }

  /**
   * Verify WhatsApp Cloud API Phone Number and Business Profile
   */
  static async verifyConnection(token, phoneNumberId) {
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v19.0';
    
    // Support demo mode credentials
    if (token.startsWith('demo_')) {
      return {
        verifiedName: 'Demo Business Account',
        displayPhoneNumber: '+91 98765 00000',
        qualityRating: 'GREEN',
        codeVerificationStatus: 'VERIFIED'
      };
    }

    try {
      const response = await axios.get(
        `https://graph.facebook.com/${apiVersion}/${phoneNumberId}?fields=verified_name,display_phone_number,quality_rating,code_verification_status`,
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 8000
        }
      );
      return {
        verifiedName: response.data.verified_name || 'WhatsApp Business User',
        displayPhoneNumber: response.data.display_phone_number || phoneNumberId,
        qualityRating: response.data.quality_rating || 'GREEN',
        codeVerificationStatus: response.data.code_verification_status
      };
    } catch (error) {
      throw new Error(error.response?.data?.error?.message || 'Failed to verify WhatsApp Cloud API connection.');
    }
  }
}

module.exports = WhatsAppService;
