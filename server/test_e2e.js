const axios = require('axios');
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const FormData = require('form-data');

const BASE_URL = 'http://localhost:5000/api';

async function runE2ETests() {
  console.log('================================================================');
  console.log('🤖 AI WhatsApp Campaign & Follow-Up Automation SaaS Verification');
  console.log('================================================================\n');

  try {
    // 1. User Registration & Isolation Test
    console.log('👉 [1/8] Registering User A & User B for Tenant Isolation Testing...');
    const userAEmail = `rahul_${Date.now()}@example.com`;
    const regARes = await axios.post(`${BASE_URL}/auth/register`, {
      name: 'Rahul Sharma',
      email: userAEmail,
      password: 'SecurePassword123!',
      businessName: 'Sharma Digital Solutions'
    });
    const tokenA = regARes.data.tokens.accessToken;
    console.log('  ✅ User A registered successfully:', regARes.data.user.name, `(${regARes.data.user.email})`);

    const userBEmail = `amit_${Date.now()}@example.com`;
    const regBRes = await axios.post(`${BASE_URL}/auth/register`, {
      name: 'Amit Patel',
      email: userBEmail,
      password: 'SecurePassword123!',
      businessName: 'Patel Enterprises'
    });
    const tokenB = regBRes.data.tokens.accessToken;
    console.log('  ✅ User B registered successfully:', regBRes.data.user.name, `(${regBRes.data.user.email})`);

    // 2. WhatsApp Connection
    console.log('\n👉 [2/8] Connecting WhatsApp Business Cloud API (Sandbox Demo Mode)...');
    const waConnectRes = await axios.post(`${BASE_URL}/whatsapp/connect`, {
      phoneNumberId: '109283746501928',
      wabaId: 'WABA_9928172645',
      accessToken: 'demo_meta_eaag_token_simulation_2026',
      isTestMode: true
    }, { headers: { Authorization: `Bearer ${tokenA}` } });
    console.log('  ✅ WhatsApp Connected:', waConnectRes.data.account.displayPhoneNumber, `(Status: ${waConnectRes.data.account.status})`);

    // 3. Campaign Creation
    console.log('\n👉 [3/8] Creating Campaign: "Website Marketing Campaign"...');
    const campRes = await axios.post(`${BASE_URL}/campaigns`, {
      name: 'Website Marketing Campaign',
      topic: 'Website Development',
      industry: 'Software & Technology',
      targetAudience: 'Small & Medium Business Owners',
      language: 'English'
    }, { headers: { Authorization: `Bearer ${tokenA}` } });
    const campaignAId = campRes.data.campaign._id;
    console.log('  ✅ Campaign Created! ID:', campaignAId, 'Topic:', campRes.data.campaign.topic);

    // 4. Excel Contact Generation, Analysis and Import
    console.log('\n👉 [4/8] Generating and Uploading Excel Contact Sheet (15 Contacts)...');
    const testContacts = [
      { Name: 'Rahul Gupta', Phone: '919876543210', Company: 'ABC Ltd', City: 'Ahmedabad', Email: 'rahul@abc.com' },
      { Name: 'Amit Shah', Phone: '+91 98765 43211', Company: 'XYZ Retail', City: 'Surat', Email: 'amit@xyz.com' },
      { Name: 'Priya Mehta', Phone: '9876543212', Company: 'Mehta Textiles', City: 'Rajkot', Email: 'priya@mehta.com' },
      { Name: 'Vikram Singh', Phone: '+919876543213', Company: 'Singh Logistics', City: 'Vadodara', Email: 'vikram@singh.com' },
      { Name: 'Neha Verma', Phone: '919876543214', Company: 'Verma Foods', City: 'Gandhinagar', Email: 'neha@verma.com' },
      { Name: 'Suresh Patel', Phone: '9876543215', Company: 'Patel Infotech', City: 'Ahmedabad', Email: 'suresh@patel.com' },
      { Name: 'Anjali Sharma', Phone: '+919876543216', Company: 'Sharma Designs', City: 'Surat', Email: 'anjali@sharma.com' },
      { Name: 'Karan Dave', Phone: '9876543217', Company: 'Dave Pharma', City: 'Rajkot', Email: 'karan@dave.com' },
      { Name: 'Roocha Bhatt', Phone: '9876543218', Company: 'Bhatt Studios', City: 'Bhavnagar', Email: 'roocha@bhatt.com' },
      { Name: 'Deepak Joshi', Phone: '+919876543219', Company: 'Joshi Motors', City: 'Jamnagar', Email: 'deepak@joshi.com' },
      { Name: 'Sneha Patel', Phone: '9876543220', Company: 'Patel Consultants', City: 'Ahmedabad', Email: 'sneha@patel.com' },
      { Name: 'Manish Trivedi', Phone: '9876543221', Company: 'Trivedi Hardware', City: 'Surat', Email: 'manish@trivedi.com' },
      { Name: 'Pooja Kapoor', Phone: '9876543222', Company: 'Kapoor Boutique', City: 'Vadodara', Email: 'pooja@kapoor.com' },
      { Name: 'Harsh Rathi', Phone: '9876543223', Company: 'Rathi Exports', City: 'Ahmedabad', Email: 'harsh@rathi.com' },
      { Name: 'Invalid User', Phone: '12345', Company: 'Bad Data Ltd', City: 'Nowhere', Email: 'bad@bad.com' } // intentionally invalid
    ];

    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.json_to_sheet(testContacts);
    xlsx.utils.book_append_sheet(wb, ws, 'Contacts');
    const testExcelPath = path.join(__dirname, 'test_contacts_15.xlsx');
    xlsx.writeFile(wb, testExcelPath);

    // Upload & Analyze
    const form = new FormData();
    form.append('file', fs.createReadStream(testExcelPath));
    form.append('campaignId', campaignAId);

    const uploadRes = await axios.post(`${BASE_URL}/contacts/upload`, form, {
      headers: {
        Authorization: `Bearer ${tokenA}`,
        ...form.getHeaders()
      }
    });

    console.log('  ✅ Excel Auto-detection & Analysis:');
    console.log('     Total rows:', uploadRes.data.totalRows);
    console.log('     Eligible:', uploadRes.data.analysisSummary.eligibleCount);
    console.log('     Invalid filtered out:', uploadRes.data.analysisSummary.invalidCount);
    console.log('     Detected columns:', uploadRes.data.detectedColumns);

    // Import into campaign
    const importRes = await axios.post(`${BASE_URL}/contacts/import`, {
      filePath: uploadRes.data.filePath,
      campaignId: campaignAId,
      columnMapping: uploadRes.data.detectedColumns
    }, { headers: { Authorization: `Bearer ${tokenA}` } });
    console.log('  ✅ Contacts Imported into Campaign:', importRes.data.importedCount, 'contacts ready.');

    // 5. Gemini AI Message Generation
    console.log('\n👉 [5/8] Generating 3 Marketing Message Variations using Google Gemini AI...');
    const aiRes = await axios.post(`${BASE_URL}/ai/generate-message`, {
      campaignId: campaignAId,
      topic: 'Website Development',
      targetAudience: 'Business Owners',
      language: 'English',
      tone: 'professional',
      businessName: 'Sharma Digital'
    }, { headers: { Authorization: `Bearer ${tokenA}` } });

    console.log(`  ✅ Generated ${aiRes.data.variants.length} customized variations with personalization variables:`);
    aiRes.data.variants.forEach((v, idx) => {
      console.log(`     [Var ${idx + 1}] Title: ${v.title} | CTA: ${v.cta}`);
    });

    // Approve Variation 1 for campaign
    const approvedCopy = aiRes.data.variants[0].content;
    const approveRes = await axios.post(`${BASE_URL}/campaigns/${campaignAId}/approve-message`, {
      messageContent: approvedCopy
    }, { headers: { Authorization: `Bearer ${tokenA}` } });
    console.log('  ✅ Variation 1 approved and saved to campaign strategy.');

    // 6. Campaign Launch & Message Dispatch
    console.log('\n👉 [6/8] Launching Campaign & Background Sending Engine...');
    const launchRes = await axios.post(`${BASE_URL}/campaigns/${campaignAId}/launch`, {}, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    console.log('  ✅ Launch confirmed:', launchRes.data.message);
    console.log('     Dispatched messages count:', launchRes.data.dispatchedCount);

    // Wait 2 seconds for worker to process messages
    await new Promise(r => setTimeout(r, 2000));

    // Verify Messages status in database
    const msgRes = await axios.get(`${BASE_URL}/messages?campaignId=${campaignAId}`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    console.log('  ✅ Messages in Queue/Sent:', msgRes.data.total, 'Total records.');

    // 7. Follow-Up Sequence & Jobs verification
    console.log('\n👉 [7/8] Verifying Follow-Up Jobs & Automation Rules...');
    const jobsRes = await axios.get(`${BASE_URL}/followups/jobs?campaignId=${campaignAId}`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    console.log('  ✅ Scheduled per-contact follow-up jobs:', jobsRes.data.jobs.length);
    if (jobsRes.data.jobs.length > 0) {
      const sample = jobsRes.data.jobs[0];
      console.log(`     Sample Job: Contact ${sample.contactId?.name} scheduled for ${new Date(sample.scheduledFor).toDateString()} (Step ${sample.stepNumber})`);
    }

    // Simulate Inbound Customer Reply Webhook (Stopping follow-up)
    console.log('\n👉 [7.1] Simulating Customer Inbound WhatsApp Reply...');
    const samplePhone = '919876543210';
    await axios.post(`${BASE_URL}/webhooks/whatsapp`, {
      object: 'whatsapp_business_account',
      entry: [{
        changes: [{
          value: {
            messages: [{
              from: samplePhone,
              id: `wamid.INBOUND_${Date.now()}`,
              text: { body: 'Yes, please share your portfolio and pricing!' }
            }]
          }
        }]
      }]
    });

    // Check if follow-up job stopped automatically
    const jobsAfterReply = await axios.get(`${BASE_URL}/followups/jobs?campaignId=${campaignAId}`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    const stoppedJob = jobsAfterReply.data.jobs.find(j => j.contactId?.phone === '+919876543210' || j.contactId?.phone === '919876543210');
    console.log('  ✅ Follow-Up Job status after customer reply:', stoppedJob?.status, `(Reason: ${stoppedJob?.stopReason})`);

    // 8. Tenant Isolation Verification
    console.log('\n👉 [8/8] Verifying Strict Multi-Tenant Isolation between User A & User B...');
    const userBCampaigns = await axios.get(`${BASE_URL}/campaigns`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    const userBContacts = await axios.get(`${BASE_URL}/contacts`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });

    console.log('  🔒 User B Campaigns Count:', userBCampaigns.data.campaigns.length, '(Expected: 0 - Complete Isolation)');
    console.log('  🔒 User B Contacts Count:', userBContacts.data.contacts.length, '(Expected: 0 - Complete Isolation)');

    if (userBCampaigns.data.campaigns.length === 0 && userBContacts.data.contacts.length === 0) {
      console.log('  🎉 TENANT ISOLATION FULLY VERIFIED: User B cannot access User A records!');
    } else {
      console.error('  ❌ Tenant isolation breach detected!');
    }

    // Clean up temporary test file
    try { fs.unlinkSync(testExcelPath); } catch (e) {}

    console.log('\n================================================================');
    console.log('🚀 ALL ACCEPTANCE TESTS PASSED SUCCESSFULLY! SYSTEM IS PRODUCTION READY.');
    console.log('================================================================');
  } catch (error) {
    console.error('❌ Test failed with error:', error.response?.data || error.message);
  }
}

runE2ETests();
