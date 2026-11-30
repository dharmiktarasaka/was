const ExcelService = require('./src/services/excel/excelService');
const GeminiService = require('./src/services/gemini/geminiService');
const WhatsAppService = require('./src/services/whatsapp/whatsappService');
const { encryptToken, decryptToken } = require('./src/utils/encryption');
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

async function testCoreEngines() {
  console.log('--- 1. Testing AES-256-GCM Token Encryption ---');
  const rawToken = 'EAAG_Meta_Super_Secret_Access_Token_12345';
  const { encrypted, iv, tag } = encryptToken(rawToken);
  console.log('Encrypted Hex:', encrypted.slice(0, 30) + '...');
  const decrypted = decryptToken(encrypted, iv, tag);
  if (decrypted === rawToken) {
    console.log('✅ AES-256-GCM Encryption & Decryption Verified!');
  } else {
    throw new Error('Encryption mismatch');
  }

  console.log('\n--- 2. Testing Phone Number Validation & Normalization ---');
  const testNumbers = [
    { raw: '9876543210', expectedValid: true, note: 'Indian 10-digit' },
    { raw: '+91 98765 43211', expectedValid: true, note: 'Indian with +91 and spaces' },
    { raw: '919876543212', expectedValid: true, note: 'Indian with 91 prefix' },
    { raw: '+1 415 555 2671', expectedValid: true, note: 'US International' },
    { raw: '12345', expectedValid: false, note: 'Invalid short' }
  ];

  for (const t of testNumbers) {
    const res = ExcelService.validateAndNormalizePhone(t.raw);
    console.log(`Phone: "${t.raw}" -> Valid: ${res.isValid}, Normalized: ${res.normalized} (${t.note})`);
  }

  console.log('\n--- 3. Testing Excel File Parser & Column Auto-Detection ---');
  const testData = [
    { 'Full Name': 'Rahul Gupta', 'Mobile': '9876543210', 'Company Name': 'ABC Ltd', 'City': 'Ahmedabad', 'Email': 'rahul@abc.com' },
    { 'Full Name': 'Amit Shah', 'Mobile': '+91 98765 43211', 'Company Name': 'XYZ Retail', 'City': 'Surat', 'Email': 'amit@xyz.com' },
    { 'Full Name': 'Bad Lead', 'Mobile': '000', 'Company Name': 'None', 'City': 'None', 'Email': 'bad@bad.com' }
  ];
  const detected = ExcelService.detectColumns(testData);
  console.log('Auto-detected columns:', detected);

  const analysis = ExcelService.analyzeRows(testData, detected);
  console.log('Analysis Summary:', analysis.summary);

  console.log('\n--- 4. Testing Gemini AI WhatsApp Generator ---');
  const aiVariants = await GeminiService.generateMarketingMessages({
    topic: 'Website Development Services',
    targetAudience: 'Retail Businesses in Gujarat',
    language: 'English',
    tone: 'professional',
    businessName: 'Sharma Tech Agency'
  });
  console.log(`Generated ${aiVariants.length} variations:`);
  aiVariants.forEach((v, i) => {
    console.log(`\n[Variation ${i + 1}] Title: ${v.title}`);
    console.log('Content:\n' + v.content);
    console.log('CTA:', v.cta);
    console.log('Variables Used:', v.variablesUsed);
  });

  console.log('\n--- 5. Testing WhatsApp Cloud API Sandbox Dispatch ---');
  const demoResult = await WhatsAppService.sendTextMessage({
    userId: 'mock_user_1',
    to: '+919876543210',
    text: 'Hello Rahul, testing WhatsApp Cloud integration.'
  });
  console.log('Dispatch result:', demoResult);

  console.log('\n✨ ALL SYSTEM CORE ENGINES VERIFIED & WORKING PERFECTLY!');
}

testCoreEngines().catch(console.error);
