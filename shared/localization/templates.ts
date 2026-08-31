/**
 * shared/localization/templates.ts
 *
 * Version-aware translations for static/templated agreements (e.g. tpl_rental, tpl_nda).
 * Maps: templateId ➔ version ➔ DocumentLanguage ➔ TemplateVersionTranslation
 */

import { DocumentLanguage, TemplateVersionTranslation } from './types';

export const TEMPLATE_VERSION_TRANSLATIONS: Record<
  string,
  Record<string, Record<DocumentLanguage, TemplateVersionTranslation>>
> = {
  tpl_rental: {
    '1.0': {
      [DocumentLanguage.EN]: {
        title: 'Residential & Commercial Lease Agreement',
        contentTemplate: `<h1>RESIDENTIAL & COMMERCIAL LEASE AGREEMENT</h1>
<p>This Lease Agreement is made and executed on <strong>{{Lease_Start_Date}}</strong> at <strong>{{Jurisdiction_City}}</strong> by and between:</p>
<p><strong>LESSOR (LANDLORD):</strong> <strong>{{Landlord_Name}}</strong>, hereinafter called the LESSOR of the FIRST PART;</p>
<p>AND</p>
<p><strong>LESSEE (TENANT):</strong> <strong>{{Tenant_Name}}</strong>, hereinafter called the LESSEE of the SECOND PART.</p>
<h2>1. DEMISED PREMISES</h2>
<p>The Lessor hereby agrees to lease out and the Lessee hereby agrees to take on lease the premises situated at <strong>{{Property_Address}}</strong> (hereinafter referred to as the "Demised Premises").</p>
<h2>2. TERM AND RENT</h2>
<p>The lease term shall be for a duration of <strong>{{Lease_Term_Months}} months</strong> starting from <strong>{{Lease_Start_Date}}</strong>. The Lessee shall pay to the Lessor a monthly rent of <strong>₹{{Monthly_Rent}}</strong> payable on or before the 5th of each calendar month. The Lessee has deposited a interest-free refundable security deposit of <strong>₹{{Security_Deposit}}</strong> with the Lessor.</p>
<h2>3. TERMINATION AND NOTICE PERIOD</h2>
<p>Either party may terminate this agreement by giving <strong>{{Notice_Period_Months}} months</strong> written notice to the other party.</p>
<h2>4. JURISDICTION</h2>
<p>This agreement shall be governed by the laws of India and courts in <strong>{{Jurisdiction_City}}</strong> shall have exclusive jurisdiction.</p>`
      },
      [DocumentLanguage.KN]: {
        title: 'ವಸತಿ ಮತ್ತು ವಾಣಿಜ್ಯ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದ',
        contentTemplate: `<h1>ವಸತಿ ಮತ್ತು ವಾಣಿಜ್ಯ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದ</h1>
<p>ಈ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದವನ್ನು <strong>{{Lease_Start_Date}}</strong> ರಂದು <strong>{{Jurisdiction_City}}</strong> ನಲ್ಲಿ ಇವರ ನಡುವೆ ಬರೆಯಲಾಗಿದೆ:</p>
<p><strong>ಲೈಸರ್ (ಮಾಲೀಕರು):</strong> <strong>{{Landlord_Name}}</strong>, ಇವರನ್ನು ಇನ್ನು ಮುಂದೆ ಲೈಸರ್ ಎಂದು ಕರೆಯಲಾಗುವುದು ಮೊದಲ ಭಾಗದವರಾಗಿ;</p>
<p>ಮತ್ತು</p>
<p><strong>ಲೈಸಿ (ಬಾಡಿಗೆದಾರರು):</strong> <strong>{{Tenant_Name}}</strong>, ಇವರನ್ನು ಇನ್ನು ಮುಂದೆ ಲೈಸಿ ಎಂದು ಕರೆಯಲಾಗುವುದು ಎರಡನೇ ಭಾಗದವರಾಗಿ.</p>
<h2>1. ಗುತ್ತಿಗೆಗೆ ನೀಡಿದ ಆವರಣ</h2>
<p>ಲೈಸರ್ ಈ ಮೂಲಕ ಗುತ್ತಿಗೆ ನೀಡಲು ಒಪ್ಪುತ್ತಾರೆ ಮತ್ತು ಲೈಸಿಯು ಈ ಮೂಲಕ <strong>{{Property_Address}}</strong> ನಲ್ಲಿರುವ ಆವರಣವನ್ನು (ಇನ್ನು ಮುಂದೆ "ಗುತ್ತಿಗೆ ಪಡೆದ ಆವರಣ" ಎಂದು ಕರೆಯಲಾಗುತ್ತದೆ) ಬಾಡಿಗೆಗೆ ಪಡೆಯಲು ಒಪ್ಪುತ್ತಾರೆ.</p>
<h2>2. ಅವಧಿ ಮತ್ತು ಬಾಡಿಗೆ</h2>
<p>ಗುತ್ತಿಗೆ ಅವಧಿಯು <strong>{{Lease_Start_Date}}</strong> ರಿಂದ ಪ್ರಾರಂಭವಾಗಿ <strong>{{Lease_Term_Months}} ತಿಂಗಳುಗಳ</strong> ಕಾಲ ಇರುತ್ತದೆ. ಲೈಸಿಯು ಪ್ರತಿ ಕ್ಯಾಲೆಂಡರ್ ತಿಂಗಳ 5 ನೇ ತಾರೀಖಿನಂದು ಅಥವಾ ಅದಕ್ಕಿಂತ ಮುಂಚಿತವಾಗಿ ಲೈಸರ್‌ಗೆ ಮಾಸಿಕ ಬಾಡಿಗೆಯಾಗಿ <strong>₹{{Monthly_Rent}}</strong> ಪಾವತಿಸಬೇಕು. ಲೈಸಿಯು ಬಡ್ಡಿರಹಿತ ಮರುಪಾವತಿಸಬಹುದಾದ ಭದ್ರತಾ ಠೇವಣಿಯಾಗಿ <strong>₹{{Security_Deposit}}</strong> ಅನ್ನು ಲೈಸರ್‌ಗೆ ಪಾವತಿಸಿದ್ದಾರೆ.</p>
<h2>3. ಮುಕ್ತಾಯ ಮತ್ತು ಸೂಚನೆ ಅವಧಿ</h2>
<p>ಯಾವುದೇ ಪಕ್ಷವು ಇನ್ನೊಂದು ಪಕ್ಷಕ್ಕೆ <strong>{{Notice_Period_Months}} ತಿಂಗಳ</strong> ಲಿಖಿತ ಸೂಚನೆಯನ್ನು ನೀಡುವ ಮೂಲಕ ಈ ಒಪ್ಪಂದವನ್ನು ಮುಕ್ತಾಯಗೊಳಿಸಬಹುದು.</p>
<h2>4. ನ್ಯಾಯವ್ಯಾಪ್ತಿ</h2>
<p>ಈ ಒಪ್ಪಂದವು ಭಾರತದ ಕಾನೂನುಗಳ ಅನ್ವಯ ನಿರ್ವಹಿಸಲ್ಪಡುತ್ತದೆ ಮತ್ತು <strong>{{Jurisdiction_City}}</strong> ನ ನ್ಯಾಯಾಲಯಗಳು ಮಾತ್ರ ವಿಶೇಷ ನ್ಯಾಯವ್ಯಾಪ್ತಿಯನ್ನು ಹೊಂದಿರುತ್ತವೆ.</p>`
      }
    },
    '1.1': {
      [DocumentLanguage.EN]: {
        title: 'Residential & Commercial Lease Agreement',
        contentTemplate: `<h1>RESIDENTIAL & COMMERCIAL LEASE AGREEMENT</h1>
<p>This Lease Agreement is made and executed on <strong>{{Lease_Start_Date}}</strong> at <strong>{{Jurisdiction_City}}</strong> by and between:</p>
<p><strong>LESSOR (LANDLORD):</strong> <strong>{{Landlord_Name}}</strong>, hereinafter called the LESSOR of the FIRST PART;</p>
<p>AND</p>
<p><strong>LESSEE (TENANT):</strong> <strong>{{Tenant_Name}}</strong>, hereinafter called the LESSEE of the SECOND PART.</p>
<h2>1. DEMISED PREMISES</h2>
<p>The Lessor hereby agrees to lease out and the Lessee hereby agrees to take on lease the premises situated at <strong>{{Property_Address}}</strong> (hereinafter referred to as the "Demised Premises").</p>
<h2>2. TERM AND RENT</h2>
<p>The lease term shall be for a duration of <strong>{{Lease_Term_Months}} months</strong> starting from <strong>{{Lease_Start_Date}}</strong>. The Lessee shall pay to the Lessor a monthly rent of <strong>₹{{Monthly_Rent}}</strong> payable on or before the 5th of each calendar month. The Lessee has deposited a interest-free refundable security deposit of <strong>₹{{Security_Deposit}}</strong> with the Lessor.</p>
<h2>3. TERMINATION AND NOTICE PERIOD</h2>
<p>Either party may terminate this agreement by giving <strong>{{Notice_Period_Months}} months</strong> written notice to the other party.</p>
<h2>4. JURISDICTION</h2>
<p>This agreement shall be governed by the laws of India and courts in <strong>{{Jurisdiction_City}}</strong> shall have exclusive jurisdiction.</p>`
      },
      [DocumentLanguage.KN]: {
        title: 'ವಸತಿ ಮತ್ತು ವಾಣಿಜ್ಯ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದ',
        contentTemplate: `<h1>ವಸತಿ ಮತ್ತು ವಾಣಿಜ್ಯ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದ</h1>
<p>ಈ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದವನ್ನು <strong>{{Lease_Start_Date}}</strong> ರಂದು <strong>{{Jurisdiction_City}}</strong> ನಲ್ಲಿ ಇವರ ನಡುವೆ ಬರೆಯಲಾಗಿದೆ:</p>
<p><strong>ಲೈಸರ್ (ಮಾಲೀಕರು):</strong> <strong>{{Landlord_Name}}</strong>, ಇವರನ್ನು ಇನ್ನು ಮುಂದೆ ಲೈಸರ್ ಎಂದು ಕರೆಯಲಾಗುವುದು ಮೊದಲ ಭಾಗದವರಾಗಿ;</p>
<p>ಮತ್ತು</p>
<p><strong>ಲೈಸಿ (ಬಾಡಿಗೆದಾರರು):</strong> <strong>{{Tenant_Name}}</strong>, ಇವರನ್ನು ಇನ್ನು ಮುಂದೆ ಲೈಸಿ ಎಂದು ಕರೆಯಲಾಗುವುದು ಎರಡನೇ ಭಾಗದವರಾಗಿ.</p>
<h2>1. ಗುತ್ತಿಗೆಗೆ ನೀಡಿದ ಆವರಣ</h2>
<p>ಲೈಸರ್ ಈ ಮೂಲಕ ಗುತ್ತಿಗೆ ನೀಡಲು ಒಪ್ಪುತ್ತಾರೆ ಮತ್ತು ಲೈಸಿಯು ಈ ಮೂಲಕ <strong>{{Property_Address}}</strong> ನಲ್ಲಿರುವ ಆವರಣವನ್ನು (ಇನ್ನು ಮುಂದೆ "ಗುತ್ತಿಗೆ ಪಡೆದ ಆವರಣ" ಎಂದು ಕರೆಯಲಾಗುತ್ತದೆ) ಬಾಡಿಗೆಗೆ ಪಡೆಯಲು ಒಪ್ಪುತ್ತಾರೆ.</p>
<h2>2. ಅವಧಿ ಮತ್ತು ಬಾಡಿಗೆ</h2>
<p>ಗುತ್ತಿಗೆ ಅವಧಿಯು <strong>{{Lease_Start_Date}}</strong> ರಿಂದ ಪ್ರಾರಂಭವಾಗಿ <strong>{{Lease_Term_Months}} ತಿಂಗಳುಗಳ</strong> ಕಾಲ ಇರುತ್ತದೆ. ಲೈಸಿಯು ಪ್ರತಿ ಕ್ಯಾಲೆಂಡರ್ ತಿಂಗಳ 5 ನೇ ತಾರೀಖಿನಂದು ಅಥವಾ ಅದಕ್ಕಿಂತ ಮುಂಚಿತವಾಗಿ ಲೈಸರ್‌ಗೆ ಮಾಸಿಕ ಬಾಡಿಗೆಯಾಗಿ <strong>₹{{Monthly_Rent}}</strong> ಪಾವತಿಸಬೇಕು. ಲೈಸಿಯು ಬಡ್ಡಿರಹಿತ ಮರುಪಾವತಿಸಬಹುದಾದ ಭದ್ರತಾ ಠೇವಣಿಯಾಗಿ <strong>₹{{Security_Deposit}}</strong> ಅನ್ನು ಲೈಸರ್‌ಗೆ ಪಾವತಿಸಿದ್ದಾರೆ.</p>
<h2>3. ಮುಕ್ತಾಯ ಮತ್ತು ಸೂಚನೆ ಅವಧಿ</h2>
<p>ಯಾವುದೇ ಪಕ್ಷವು ಇನ್ನೊಂದು ಪಕ್ಷಕ್ಕೆ <strong>{{Notice_Period_Months}} ತಿಂಗಳ</strong> ಲಿಖಿತ ಸೂಚನೆಯನ್ನು ನೀಡುವ ಮೂಲಕ ಈ ಒಪ್ಪಂದವನ್ನು ಮುಕ್ತಾಯಗೊಳಿಸಬಹುದು.</p>
<h2>4. ನ್ಯಾಯವ್ಯಾಪ್ತಿ</h2>
<p>ಈ ಒಪ್ಪಂದವು ಭಾರತದ ಕಾನೂನುಗಳ ಅನ್ವಯ ನಿರ್ವಹಿಸಲ್ಪಡುತ್ತದೆ ಮತ್ತು <strong>{{Jurisdiction_City}}</strong> ನ ನ್ಯಾಯಾಲಯಗಳು ಮಾತ್ರ ವಿಶೇಷ ನ್ಯಾಯವ್ಯಾಪ್ತಿಯನ್ನು ಹೊಂದಿರುತ್ತವೆ.</p>`
      }
    },
    '1.2': {
      [DocumentLanguage.EN]: {
        title: 'Residential & Commercial Lease Agreement',
        contentTemplate: `<h1>RESIDENTIAL & COMMERCIAL LEASE AGREEMENT</h1>
<p>This Lease Agreement is made and executed on <strong>{{Lease_Start_Date}}</strong> at <strong>{{Jurisdiction_City}}</strong> by and between:</p>
<p><strong>LESSOR (LANDLORD):</strong> <strong>{{Landlord_Name}}</strong>, hereinafter called the LESSOR (which expression shall unless excluded by or repugnant to the context be deemed to include his heirs, executors, administrators, and assigns) of the FIRST PART;</p>
<p>AND</p>
<p><strong>LESSEE (TENANT):</strong> <strong>{{Tenant_Name}}</strong>, hereinafter called the LESSEE (which expression shall unless excluded by or repugnant to the context be deemed to include its successors and permitted assigns) of the SECOND PART.</p>
<h2>1. DEMISED PREMISES</h2>
<p>The Lessor hereby agrees to lease out and the Lessee hereby agrees to take on lease the premises situated at <strong>{{Property_Address}}</strong> (hereinafter referred to as the "Demised Premises").</p>
<h2>2. TERM AND RENT</h2>
<p>The lease term shall be for a duration of <strong>{{Lease_Term_Months}} months</strong> starting from <strong>{{Lease_Start_Date}}</strong>. The Lessee shall pay to the Lessor a monthly rent of <strong>₹{{Monthly_Rent}}</strong> payable on or before the 5th of each calendar month. The Lessee has deposited a interest-free refundable security deposit of <strong>₹{{Security_Deposit}}</strong> with the Lessor.</p>
<h2>3. TERMINATION AND NOTICE PERIOD</h2>
<p>Either party may terminate this agreement by giving <strong>{{Notice_Period_Months}} months</strong> written notice to the other party.</p>
<h2>4. JURISDICTION</h2>
<p>This agreement shall be governed by the laws of India and courts in <strong>{{Jurisdiction_City}}</strong> shall have exclusive jurisdiction.</p>`
      },
      [DocumentLanguage.KN]: {
        title: 'ವಸತಿ ಮತ್ತು ವಾಣಿಜ್ಯ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದ',
        contentTemplate: `<h1>ವಸತಿ ಮತ್ತು ವಾಣಿಜ್ಯ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದ</h1>
<p>ಈ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದವನ್ನು <strong>{{Lease_Start_Date}}</strong> ರಂದು <strong>{{Jurisdiction_City}}</strong> ನಲ್ಲಿ ಇವರ ನಡುವೆ ಬರೆಯಲಾಗಿದೆ:</p>
<p><strong>ಲೈಸರ್ (ಮಾಲೀಕರು):</strong> <strong>{{Landlord_Name}}</strong>, ಇವರನ್ನು ಇನ್ನು ಮುಂದೆ ಲೈಸರ್ ಎಂದು ಕರೆಯಲಾಗುವುದು (ಈ ಪದವು ಸಂದರ್ಭಕ್ಕೆ ವಿರುದ್ಧವಾಗಿರದ ಹೊರತು ಅವರ ವಾರಸುದಾರರು, ನಿಯೋಜಕರು ಮತ್ತು ಆಡಳಿತಗಾರರನ್ನು ಒಳಗೊಂಡಿರುತ್ತದೆ) ಮೊದಲ ಭಾಗದವರಾಗಿ;</p>
<p>ಮತ್ತು</p>
<p><strong>ಲೈಸಿ (ಬಾಡಿಗೆದಾರರು):</strong> <strong>{{Tenant_Name}}</strong>, ಇವರನ್ನು ಇನ್ನು ಮುಂದೆ ಲೈಸಿ ಎಂದು ಕರೆಯಲಾಗುವುದು (ಈ ಪದವು ಸಂದರ್ಭಕ್ಕೆ ವಿರುದ್ಧವಾಗಿರದ ಹೊರತು ಅವರ ಉತ್ತರಾಧಿಕಾರಿಗಳು ಮತ್ತು ಅನುಮತಿ ಪಡೆದ ನಿಯೋಜಕರನ್ನು ಒಳಗೊಂಡಿರುತ್ತದೆ) ಎರಡನೇ ಭಾಗದವರಾಗಿ.</p>
<h2>1. ಗುತ್ತಿಗೆಗೆ ನೀಡಿದ ಆವರಣ</h2>
<p>ಲೈಸರ್ ಈ ಮೂಲಕ ಗುತ್ತಿಗೆ ನೀಡಲು ಒಪ್ಪುತ್ತಾರೆ ಮತ್ತು ಲೈಸಿಯು ಈ ಮೂಲಕ <strong>{{Property_Address}}</strong> ನಲ್ಲಿರುವ ಆವರಣವನ್ನು (ಇನ್ನು ಮುಂದೆ "ಗುತ್ತಿಗೆ ಪಡೆದ ಆವರಣ" ಎಂದು ಕರೆಯಲಾಗುತ್ತದೆ) ಬಾಡಿಗೆಗೆ ಪಡೆಯಲು ಒಪ್ಪುತ್ತಾರೆ.</p>
<h2>2. ಅವಧಿ ಮತ್ತು ಬಾಡಿಗೆ</h2>
<p>ಗುತ್ತಿಗೆ ಅವಧಿಯು <strong>{{Lease_Start_Date}}</strong> ರಿಂದ ಪ್ರಾರಂಭವಾಗಿ <strong>{{Lease_Term_Months}} ತಿಂಗಳುಗಳ</strong> ಕಾಲ ಇರುತ್ತದೆ. ಲೈಸಿಯು ಪ್ರತಿ ಕ್ಯಾಲೆಂಡರ್ ತಿಂಗಳ 5 ನೇ ತಾರೀಖಿನಂದು ಅಥವಾ ಅದಕ್ಕಿಂತ ಮುಂಚಿತವಾಗಿ ಲೈಸರ್‌ಗೆ ಮಾಸಿಕ ಬಾಡಿಗೆಯಾಗಿ <strong>₹{{Monthly_Rent}}</strong> ಪಾವತಿಸಬೇಕು. ಲೈಸಿಯು ಬಡ್ಡಿರಹಿತ ಮರುಪಾವತಿಸಬಹುದಾದ ಭದ್ರತಾ ಠೇವಣಿಯಾಗಿ <strong>₹{{Security_Deposit}}</strong> ಅನ್ನು ಲೈಸರ್‌ಗೆ ಪಾವತಿಸಿದ್ದಾರೆ.</p>
<h2>3. ಮುಕ್ತಾಯ ಮತ್ತು ಸೂಚನೆ ಅವಧಿ</h2>
<p>ಯಾобходи ಪಕ್ಷವು ಇನ್ನೊಂದು ಪಕ್ಷಕ್ಕೆ <strong>{{Notice_Period_Months}} ತಿಂಗಳ</strong> ಲಿಖಿತ ಸೂಚನೆಯನ್ನು ನೀಡುವ ಮೂಲಕ ಈ ಒಪ್ಪಂದವನ್ನು ಮುಕ್ತಾಯಗೊಳಿಸಬಹುದು.</p>
<h2>4. ನ್ಯಾಯವ್ಯಾಪ್ತಿ</h2>
<p>ಈ ಒಪ್ಪಂದವು ಭಾರತದ ಕಾನೂನುಗಳ ಅನ್ವಯ ನಿರ್ವಹಿಸಲ್ಪಡುತ್ತದೆ ಮತ್ತು <strong>{{Jurisdiction_City}}</strong> ನ ನ್ಯಾಯಾಲಯಗಳು ಮಾತ್ರ ವಿಶೇಷ ನ್ಯಾಯವ್ಯಾಪ್ತಿಯನ್ನು ಹೊಂದಿರುತ್ತವೆ.</p>`
      }
    }
  },
  tpl_nda: {
    '1.0': {
      [DocumentLanguage.EN]: {
        title: 'Mutual Non-Disclosure Agreement',
        contentTemplate: `<h1>MUTUAL NON-DISCLOSURE AGREEMENT</h1>
<p>This Mutual Non-Disclosure Agreement ("Agreement") is entered into as of <strong>{{Effective_Date}}</strong> by and between <strong>{{Party_A_Name}}</strong> and <strong>{{Party_B_Name}}</strong>.</p>
<h2>1. PURPOSE</h2>
<p>The parties wish to explore a potential business relationship concerning: <strong>{{Purpose}}</strong> ("Purpose").</p>
<h2>2. CONFIDENTIALITY OBLIGATIONS</h2>
<p>Each party agrees to maintain in strict confidence all proprietary technical, financial, and legal information for a period of <strong>{{Confidentiality_Years}} years</strong> from the Effective Date.</p>`
      },
      [DocumentLanguage.KN]: {
        title: 'ಪರಸ್ಪರ ಮಾಹಿತಿ ಬಹಿರಂಗಪಡಿಸದಿರುವ ಒಪ್ಪಂದ (ಎನ್‌ಡಿಎ)',
        contentTemplate: `<h1>ಪರಸ್ಪರ ಮಾಹಿತಿ ಬಹಿರಂಗಪಡಿಸದಿರುವ ಒಪ್ಪಂದ</h1>
<p>ಈ ಪರಸ್ಪರ ಮಾಹಿತಿ ಬಹಿರಂಗಪಡಿಸದಿರುವ ಒಪ್ಪಂದವನ್ನು ("ಒಪ್ಪಂದ") <strong>{{Effective_Date}}</strong> ರಂದು ಇವರ ನಡುವೆ ಮಾಡಿಕೊಳ್ಳಲಾಗಿದೆ: <strong>{{Party_A_Name}}</strong> ಮತ್ತು <strong>{{Party_B_Name}}</strong>.</p>
<h2>1. ಉದ್ದೇಶ</h2>
<p>ಪಕ್ಷಗಳು ಇವರ ನಡುವಿನ ಸಂಭಾವ್ಯ ವ್ಯವಹಾರ ಸಂಬಂಧದ ಬಗ್ಗೆ ಚರ್ಚಿಸಲು ಬಯಸುತ್ತಾರೆ: <strong>{{Purpose}}</strong> ("ಉದ್ದೇಶ").</p>
<h2>2. ಗೌಪ್ಯತೆಯ ಜವಾಬ್ದಾರಿಗಳು</h2>
<p>ಪ್ರತಿಯೊಂದು ಪಕ್ಷವು ಜಾರಿಗೆ ಬಂದ ದಿನಾಂಕದಿಂದ <strong>{{Confidentiality_Years}} ವರ್ಷಗಳ</strong> ಅವಧಿಗೆ ಎಲ್ಲಾ ಸ್ವಾಮ್ಯದ ತಾಂತ್ರಿಕ, ಹಣಕಾಸು ಮತ್ತು ಕಾನೂನು ಮಾಹಿತಿಯನ್ನು ಕಟ್ಟುನಿಟ್ಟಾದ ಗೌಪ್ಯತೆಯಲ್ಲಿ ಕಾಪಾಡಿಕೊಳ್ಳಲು ಒಪ್ಪಿಕೊಳ್ಳುತ್ತದೆ.</p>`
      }
    },
    '2.0': {
      [DocumentLanguage.EN]: {
        title: 'Mutual Non-Disclosure Agreement',
        contentTemplate: `<h1>MUTUAL NON-DISCLOSURE AGREEMENT</h1>
<p>This Mutual Non-Disclosure Agreement ("Agreement") is entered into as of <strong>{{Effective_Date}}</strong> by and between <strong>{{Party_A_Name}}</strong> and <strong>{{Party_B_Name}}</strong>.</p>
<h2>1. PURPOSE</h2>
<p>The parties wish to explore a potential business relationship concerning: <strong>{{Purpose}}</strong> ("Purpose").</p>
<h2>2. CONFIDENTIALITY OBLIGATIONS</h2>
<p>Each party agrees to maintain in strict confidence all proprietary technical, financial, and legal information for a period of <strong>{{Confidentiality_Years}} years</strong> from the Effective Date.</p>`
      },
      [DocumentLanguage.KN]: {
        title: 'ಪರಸ್ಪರ ಮಾಹಿತಿ ಬಹಿರಂಗಪಡಿಸದಿರುವ ಒಪ್ಪಂದ (ಎನ್‌ಡಿಎ)',
        contentTemplate: `<h1>ಪರಸ್ಪರ ಮಾಹಿತಿ ಬಹಿರಂಗಪಡಿಸದಿರುವ ಒಪ್ಪಂದ</h1>
<p>ಈ ಪರಸ್ಪರ ಮಾಹಿತಿ ಬಹಿರಂಗಪಡಿಸದಿರುವ ಒಪ್ಪಂದವನ್ನು ("ಒಪ್ಪಂದ") <strong>{{Effective_Date}}</strong> ರಂದು ಇವರ ನಡುವೆ ಮಾಡಿಕೊಳ್ಳಲಾಗಿದೆ: <strong>{{Party_A_Name}}</strong> ಮತ್ತು <strong>{{Party_B_Name}}</strong>.</p>
<h2>1. ಉದ್ದೇಶ</h2>
<p>ಪಕ್ಷಗಳು ಇವರ ನಡುವಿನ ಸಂಭಾವ್ಯ ವ್ಯವಹಾರ ಸಂಬಂಧದ ಬಗ್ಗೆ ಚರ್ಚಿಸಲು ಬಯಸುತ್ತಾರೆ: <strong>{{Purpose}}</strong> ("ಉದ್ದೇಶ").</p>
<h2>2. ಗೌಪ್ಯತೆಯ ಜವಾಬ್ದಾರಿಗಳು</h2>
<p>ಪ್ರತಿಯೊಂದು ಪಕ್ಷವು ಜಾರಿಗೆ ಬಂದ ದಿನಾಂಕದಿಂದ <strong>{{Confidentiality_Years}} ವರ್ಷಗಳ</strong> ಅವಧಿಗೆ ಎಲ್ಲಾ ಸ್ವಾಮ್ಯದ ತಾಂತ್ರಿಕ, ಹಣಕಾಸು ಮತ್ತು ಕಾನೂನು ಮಾಹಿತಿಯನ್ನು ಕಟ್ಟುನಿಟ್ಟಾದ ಗೌಪ್ಯತೆಯಲ್ಲಿ ಕಾಪಾಡಿಕೊಳ್ಳಲು ಒಪ್ಪಿಕೊಳ್ಳುತ್ತದೆ.</p>`
      }
    }
  }
};
