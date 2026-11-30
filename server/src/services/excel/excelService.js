const xlsx = require('xlsx');
const { parsePhoneNumberFromString } = require('libphonenumber-js');

class ExcelService {
  /**
   * Parse uploaded excel buffer or file path
   */
  static parseFile(filePathOrBuffer) {
    const workbook = typeof filePathOrBuffer === 'string' 
      ? xlsx.readFile(filePathOrBuffer) 
      : xlsx.read(filePathOrBuffer, { type: 'buffer' });
    
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rawData = xlsx.utils.sheet_to_json(worksheet, { defval: '', raw: false });

    // Clean and normalize all keys (trim trailing spaces like "Number ") and string values
    return rawData.map(row => {
      const cleanRow = {};
      for (const [key, val] of Object.entries(row)) {
        const cleanKey = String(key).trim();
        cleanRow[cleanKey] = typeof val === 'string' ? val.trim() : String(val ?? '');
      }
      return cleanRow;
    });
  }

  /**
   * Auto-detect columns: name, phone, email, company, city, etc.
   */
  static detectColumns(rows) {
    if (!rows || rows.length === 0) {
      return { name: null, phone: null, email: null, company: null, city: null, customFields: [] };
    }

    const headers = Object.keys(rows[0]);
    const mapping = {
      name: null,
      phone: null,
      email: null,
      company: null,
      city: null,
      customFields: []
    };

    const namePatterns = /^(name|full_?name|contact_?name|client_?name|first_?name|customer_?name|person|naam)$/i;
    const phonePatterns = /^(phone|mobile|whatsapp|contact|contact_?no|phone_?number|cell|tel|number|wa_?number|calling_?number|mob)$/i;
    const emailPatterns = /^(email|e_?mail|mail|email_?id|email_?address)$/i;
    const companyPatterns = /^(company|organization|org|business|company_?name|firm|agency|shop|business_?name)$/i;
    const cityPatterns = /^(city|location|town|state|district|place|address)$/i;

    for (const h of headers) {
      const clean = h.trim();
      const norm = clean.toLowerCase().replace(/[^a-z0-9]/g, '');

      if (!mapping.name && (namePatterns.test(clean) || /^(name|fullname|clientname|contactname)$/.test(norm))) {
        mapping.name = clean;
      } else if (!mapping.phone && (phonePatterns.test(clean) || /^(phone|mobile|whatsapp|contactno|phonenumber|cell|tel|number)$/.test(norm))) {
        mapping.phone = clean;
      } else if (!mapping.email && (emailPatterns.test(clean) || /^(email|mail|emailid)$/.test(norm))) {
        mapping.email = clean;
      } else if (!mapping.company && (companyPatterns.test(clean) || /^(company|business|organization|firm)$/.test(norm))) {
        mapping.company = clean;
      } else if (!mapping.city && (cityPatterns.test(clean) || /^(city|location|town|state)$/.test(norm))) {
        mapping.city = clean;
      } else {
        mapping.customFields.push(clean);
      }
    }

    // Secondary heuristic: inspect first 5 rows to detect phone numbers if header is unusual (like 'NO', 'NUM', '1', etc.)
    if (!mapping.phone) {
      for (const h of headers) {
        const sampleValues = rows.slice(0, 5).map(r => String(r[h] || '').replace(/[\s\-\(\)\+]/g, ''));
        const isPhoneColumn = sampleValues.some(v => /^[0-9]{10,13}$/.test(v));
        if (isPhoneColumn) {
          mapping.phone = h;
          // remove from customFields if it was added there
          mapping.customFields = mapping.customFields.filter(f => f !== h);
          break;
        }
      }
    }

    // Ensure mapped primary columns are not in customFields
    const mapped = [mapping.name, mapping.phone, mapping.email, mapping.company, mapping.city].filter(Boolean);
    mapping.customFields = headers.filter(h => !mapped.includes(h.trim()));

    return mapping;
  }

  /**
   * Normalize and validate phone number using libphonenumber-js
   */
  static validateAndNormalizePhone(rawPhone, defaultCountry = 'IN') {
    if (!rawPhone) return { isValid: false, normalized: null, reason: 'Missing phone number' };
    
    let str = String(rawPhone).trim().replace(/[\s\-\(\)]/g, '');
    
    // Auto-prefix Indian numbers if 10 digits
    if (/^[6-9]\d{9}$/.test(str)) {
      str = '+91' + str;
    } else if (/^91[6-9]\d{9}$/.test(str)) {
      str = '+' + str;
    } else if (!str.startsWith('+')) {
      str = '+' + str;
    }

    try {
      const parsed = parsePhoneNumberFromString(str, defaultCountry);
      if (parsed && parsed.isValid()) {
        return {
          isValid: true,
          normalized: parsed.number, // E.164 e.g. +919876543210
          country: parsed.country || defaultCountry,
          cleanDigits: parsed.nationalNumber
        };
      }
    } catch (e) {
      // ignore
    }

    // Try parsing with defaultCountry directly
    try {
      const rawDigits = String(rawPhone).trim().replace(/[^0-9]/g, '');
      const parsedAlt = parsePhoneNumberFromString(rawDigits, defaultCountry);
      if (parsedAlt && parsedAlt.isValid()) {
        return {
          isValid: true,
          normalized: parsedAlt.number,
          country: parsedAlt.country || defaultCountry,
          cleanDigits: parsedAlt.nationalNumber
        };
      }
    } catch (err) {
      // ignore
    }

    return { isValid: false, normalized: null, reason: 'Invalid phone format or country code' };
  }

  /**
   * Process and validate rows against existing contacts and suppressions
   */
  static analyzeRows(rows, columnMapping, existingPhoneSet = new Set(), suppressionPhoneSet = new Set()) {
    const { name: nameCol, phone: phoneCol, email: emailCol, company: companyCol, city: cityCol } = columnMapping;

    const validList = [];
    const invalidList = [];
    const duplicateList = [];
    const existingList = [];
    const suppressedList = [];
    const seenBatchPhones = new Set();

    const nameKey = nameCol ? nameCol.trim() : null;
    const phoneKey = phoneCol ? phoneCol.trim() : null;
    const emailKey = emailCol ? emailCol.trim() : null;
    const companyKey = companyCol ? companyCol.trim() : null;
    const cityKey = cityCol ? cityCol.trim() : null;

    rows.forEach((row, index) => {
      const rowNum = index + 2; // considering 1-based index with header

      // Helper to find value by key (case-insensitive, whitespace-trimmed)
      const getVal = (col) => {
        if (!col) return '';
        if (row[col] !== undefined) return String(row[col]).trim();
        const found = Object.keys(row).find(k => k.trim().toLowerCase() === col.toLowerCase());
        return found !== undefined ? String(row[found]).trim() : '';
      };

      const rawName = getVal(nameKey) || 'Valued Customer';
      const rawPhone = getVal(phoneKey);
      const email = getVal(emailKey);
      const company = getVal(companyKey);
      const city = getVal(cityKey);

      const phoneValidation = this.validateAndNormalizePhone(rawPhone);

      if (!phoneValidation.isValid) {
        invalidList.push({
          row: rowNum,
          name: rawName,
          phone: rawPhone || 'N/A',
          reason: phoneValidation.reason
        });
        return;
      }

      const normalizedPhone = phoneValidation.normalized;

      // Check within same file duplicate
      if (seenBatchPhones.has(normalizedPhone)) {
        duplicateList.push({
          row: rowNum,
          name: rawName,
          phone: normalizedPhone,
          reason: 'Duplicate number within uploaded file'
        });
        return;
      }
      seenBatchPhones.add(normalizedPhone);

      // Check user suppression/opt-out list
      if (suppressionPhoneSet.has(normalizedPhone)) {
        suppressedList.push({
          row: rowNum,
          name: rawName,
          phone: normalizedPhone,
          reason: 'Contact is in Suppression / Opt-out list'
        });
        return;
      }

      // Check if already in user contact database
      const isExisting = existingPhoneSet.has(normalizedPhone);
      if (isExisting) {
        existingList.push({
          row: rowNum,
          name: rawName,
          phone: normalizedPhone,
          reason: 'Already exists in your contacts list'
        });
      }

      // Collect custom fields
      const customFields = {};
      for (const key of Object.keys(row)) {
        if (![nameCol, phoneCol, emailCol, companyCol, cityCol].includes(key)) {
          customFields[key] = String(row[key]);
        }
      }

      validList.push({
        row: rowNum,
        name: rawName,
        phone: normalizedPhone,
        countryCode: phoneValidation.country,
        email,
        company,
        city,
        customFields,
        isExisting
      });
    });

    const eligibleList = validList.filter(c => !suppressionPhoneSet.has(c.phone));

    return {
      totalRows: rows.length,
      validContacts: validList,
      invalidContacts: invalidList,
      duplicateContacts: duplicateList,
      existingContacts: existingList,
      suppressedContacts: suppressedList,
      eligibleContacts: eligibleList,
      summary: {
        totalRows: rows.length,
        validCount: validList.length,
        invalidCount: invalidList.length,
        duplicateCount: duplicateList.length,
        existingCount: existingList.length,
        suppressedCount: suppressedList.length,
        eligibleCount: eligibleList.length
      }
    };
  }
}

module.exports = ExcelService;
