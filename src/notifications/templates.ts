export type NotificationLang = 'en' | 'ne';

export type NotificationTemplateKey =
  | 'otp_phone_verification'
  | 'otp_password_reset'
  | 'registration_attempt'
  | 'password_changed'
  | 'claim_approved'
  | 'claim_rejected'
  | 'claim_cancelled'
  | 'account_verified'
  | 'account_rejected'
  | 'account_revoked'
  | 'ward_changed'
  | 'product_flagged'
  | 'product_unflagged'
  | 'vendor_review_required'
  | 'claim_submitted'
  | 'voucher_collected'
  | 'officer_invite';

export type NotificationTemplateParams = Record<string, any> & {
  lang?: NotificationLang | string;
};

export const SECRET_TEMPLATE_KEYS: readonly NotificationTemplateKey[] = [
  'otp_phone_verification',
  'otp_password_reset',
  'officer_invite',
];

export const EMAIL_ONLY_TEMPLATE_KEYS: readonly NotificationTemplateKey[] = [
  'officer_invite',
];

const SIG_SUPPORT = '- AgroSadhan Support';
const SIG_PORTAL = '- AgroSadhan Municipal Portal';

function resolveLang(params?: NotificationTemplateParams): NotificationLang {
  return params?.lang === 'ne' ? 'ne' : 'en';
}

function str(value: unknown, fallback = ''): string {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return fallback;
}

/**
 * Map from templateKey to bilingual message formatter selecting Nepali ('ne') or English ('en', default).
 * SMS texts always end with the AgroSadhan Support or AgroSadhan Municipal Portal signature.
 * Sensitive rejection/moderation reasons remain in-app only and never appear in SMS bodies.
 */
export const NOTIFICATION_TEMPLATES: Record<
  NotificationTemplateKey,
  (params?: NotificationTemplateParams) => string
> = {
  otp_phone_verification: (params) => {
    const code = str(params?.code);
    if (resolveLang(params) === 'ne') {
      return `तपाईंको AgroSadhan ६-अङ्कको प्रमाणिकरण कोड: ${code}। १५ मिनेटसम्म मान्य। कसैसँग साझा नगर्नुहोस्। ${SIG_SUPPORT}`;
    }
    return `Your AgroSadhan 6-digit verification code is: ${code}. Valid for 15 minutes. Do not share. ${SIG_SUPPORT}`;
  },

  otp_password_reset: (params) => {
    const code = str(params?.code);
    if (resolveLang(params) === 'ne') {
      return `तपाईंको AgroSadhan पासवर्ड रिसेट OTP: ${code}। १५ मिनेटसम्म मान्य। कसैसँग साझा नगर्नुहोस्। ${SIG_SUPPORT}`;
    }
    return `Your AgroSadhan password reset OTP is: ${code}. Valid for 15 minutes. Do not share. ${SIG_SUPPORT}`;
  },

  registration_attempt: (params) => {
    if (resolveLang(params) === 'ne') {
      return `कसैले तपाईंको नम्बर प्रयोग गरी AgroSadhan मा दर्ता गर्ने प्रयास गर्यो। यदि यो तपाईं हुनुहुन्थ्यो भने लगइन गर्नुहोस् वा पासवर्ड रिसेट गर्नुहोस्। ${SIG_SUPPORT}`;
    }
    return `Someone tried to register with your number. If this was you, log in or reset your password. ${SIG_SUPPORT}`;
  },

  password_changed: (params) => {
    if (resolveLang(params) === 'ne') {
      return `तपाईंको पासवर्ड परिवर्तन गरियो। यदि यो तपाईं हुनुहुन्थ्यो होइन भने सहायतामा सम्पर्क गर्नुहोस्। ${SIG_SUPPORT}`;
    }
    return `Your password was changed. If this was not you, contact support. ${SIG_SUPPORT}`;
  },

  claim_approved: (params) => {
    const schemeTitle = str(params?.schemeTitle, 'Municipal Subsidy');
    const requestedUnits = str(params?.requestedUnits, '1');
    const voucherCode = str(params?.voucherCode);
    if (resolveLang(params) === 'ne') {
      return `${schemeTitle} (${requestedUnits} इकाइ) का लागि तपाईंको अनुदान आवेदन स्वीकृत भएको छ। भौचर: ${voucherCode}। ${SIG_PORTAL}`;
    }
    return `Your subsidy application for ${schemeTitle} (${requestedUnits} unit(s)) has been APPROVED. Voucher: ${voucherCode}. ${SIG_PORTAL}`;
  },

  claim_rejected: (params) => {
    const schemeTitle = str(params?.schemeTitle, 'Municipal Subsidy');
    if (resolveLang(params) === 'ne') {
      return `${schemeTitle} का लागि तपाईंको अनुदान आवेदन अस्वीकृत भएको छ। विस्तृत विवरणका लागि AgroSadhan एप हेर्नुहोस्। ${SIG_PORTAL}`;
    }
    return `Your subsidy application for ${schemeTitle} was REJECTED. Check the AgroSadhan app for details. ${SIG_PORTAL}`;
  },

  claim_cancelled: (params) => {
    const schemeTitle = str(params?.schemeTitle, 'Municipal Subsidy');
    const reason = str(params?.reason, 'Cancelled by municipal administration');
    if (resolveLang(params) === 'ne') {
      return `${schemeTitle} का लागि तपाईंको विचाराधीन अनुदान दाबी रद्द गरिएको छ: ${reason}। ${SIG_PORTAL}`;
    }
    return `Your pending subsidy claim for ${schemeTitle} was cancelled: ${reason}. ${SIG_PORTAL}`;
  },

  account_verified: (params) => {
    if (resolveLang(params) === 'ne') {
      return `तपाईंको AgroSadhan खाताका कागजातहरू प्रमाणित भएका छन्। अब तपाईंले पोर्टलका सम्पूर्ण सेवाहरू प्रयोग गर्न सक्नुहुन्छ। ${SIG_SUPPORT}`;
    }
    return `Your AgroSadhan account documents have been verified. You can now use all marketplace and subsidy services. ${SIG_SUPPORT}`;
  },

  account_rejected: (params) => {
    if (resolveLang(params) === 'ne') {
      return `तपाईंको AgroSadhan खाता प्रमाणीकरण अस्वीकृत भएको छ। कृपया AgroSadhan एपमा विवरण हेरी मान्य कागजात पुनः पेस गर्नुहोस्। ${SIG_SUPPORT}`;
    }
    return `Your AgroSadhan account verification was rejected. Check the AgroSadhan app for details and resubmit valid documents. ${SIG_SUPPORT}`;
  },

  account_revoked: (params) => {
    if (resolveLang(params) === 'ne') {
      return `तपाईंको AgroSadhan खाताको प्रमाणीकरण रद्द गरिएको छ। कृपया AgroSadhan एप हेर्नुहोस् वा नगर कार्यालयमा सम्पर्क गर्नुहोस्। ${SIG_SUPPORT}`;
    }
    return `Your AgroSadhan account verification was revoked. Check the AgroSadhan app or contact your municipal office. ${SIG_SUPPORT}`;
  },

  ward_changed: (params) => {
    const municipalityName = str(params?.municipalityName, 'your municipality');
    const wardNumber = str(params?.wardNumber);
    if (resolveLang(params) === 'ne') {
      return `तपाईंको दर्ता गरिएको वडा ${municipalityName}, वडा नं. ${wardNumber} मा परिवर्तन गरिएको छ। प्रमाणीकरण अवस्थाका लागि AgroSadhan एप हेर्नुहोस्। ${SIG_SUPPORT}`;
    }
    return `Your registered ward changed to ${municipalityName}, Ward ${wardNumber}. Check the AgroSadhan app for your verification status. ${SIG_SUPPORT}`;
  },

  product_flagged: (params) => {
    const productTitle = str(params?.productTitle, 'Product');
    if (resolveLang(params) === 'ne') {
      return `तपाईंको AgroSadhan उत्पादन "${productTitle}" मोडरेसनद्वारा फ्ल्याग गरिएको छ। विवरणका लागि AgroSadhan एप हेर्नुहोस्। ${SIG_SUPPORT}`;
    }
    return `Your AgroSadhan listing "${productTitle}" has been flagged by moderation. Check the AgroSadhan app for details. ${SIG_SUPPORT}`;
  },

  product_unflagged: (params) => {
    const productTitle = str(params?.productTitle, 'Product');
    if (resolveLang(params) === 'ne') {
      return `तपाईंको AgroSadhan उत्पादन "${productTitle}" बाट फ्ल्याग हटाइएको छ र पुनः सार्वजनिक गरिएको छ। ${SIG_SUPPORT}`;
    }
    return `Your AgroSadhan listing "${productTitle}" has been unflagged and is visible again. ${SIG_SUPPORT}`;
  },

  vendor_review_required: (params) => {
    if (resolveLang(params) === 'ne') {
      return `व्यवसायको नाम वा प्यान परिवर्तन भएकाले तपाईंको विक्रेता खाता पुनः पालिकाको जाँचमा पठाइएको छ। अधिकृतले स्वीकृत नगरुन्जेल सामग्री खरिदकर्ताबाट लुकाइनेछन् र सम्पादन रोकिनेछ। ${SIG_SUPPORT}`;
    }
    return `Your vendor account was sent back for municipal review after changing your business name or PAN. Your listings are hidden from buyers until an officer approves.`;
  },

  claim_submitted: (params) => {
    const schemeTitle = str(params?.schemeTitle, 'Municipal Subsidy');
    const claimId = str(params?.applicationId || params?.claimId);
    if (resolveLang(params) === 'ne') {
      return `${schemeTitle} का लागि नयाँ अनुदान दाबी #${claimId} पेश भएको छ। ${SIG_PORTAL}`;
    }
    return `New subsidy claim #${claimId} submitted for ${schemeTitle}. ${SIG_PORTAL}`;
  },

  voucher_collected: (params) => {
    const voucherCode = str(params?.voucherCode);
    const schemeTitle = str(params?.schemeTitle, 'Municipal Subsidy');
    if (resolveLang(params) === 'ne') {
      return `${schemeTitle} को भौचर ${voucherCode} संकलन भएको चिह्न लगाइएको छ। ${SIG_PORTAL}`;
    }
    return `Voucher ${voucherCode} for ${schemeTitle} has been marked as collected. ${SIG_PORTAL}`;
  },

  officer_invite: (params) => {
    const email = str(params?.email);
    const municipalityName = str(params?.municipalityName);
    const officerPost = str(params?.officerPost);
    const inviteCode = str(params?.inviteCode);
    const expiresAt = str(params?.expiresAt);

    if (resolveLang(params) === 'ne') {
      return [
        'AgroSadhan केन्द्रीय प्रशासनद्वारा तपाईंलाई नगरपालिका कृषि अधिकृतको रूपमा दर्ता गर्न निमन्त्रणा पठाइएको छ।',
        '',
        `निमन्त्रित इमेल: ${email}`,
        `तोकिएको नगरपालिका: ${municipalityName}`,
        `पद / कार्यजिम्मेवारी: ${officerPost}`,
        `एकपटक मात्र प्रयोग हुने निमन्त्रणा कोड: ${inviteCode}`,
        `मान्य मिति: ${expiresAt}`,
        '',
        'कृपया यही इमेल ठेगाना र नगरपालिका छनोट गरी AgroSadhan दर्ता पोर्टलमा आफ्नो दर्ता पूरा गर्नुहोस्। यो कोड एकपटक मात्र प्रयोग गर्न सकिन्छ।',
        '',
        '--',
        'AgroSadhan Municipal Portal',
      ].join('\n');
    }

    return [
      'You have been invited by the AgroSadhan Central Administration to register as a Municipal Agriculture Officer.',
      '',
      `Invited Email: ${email}`,
      `Assigned Municipality: ${municipalityName}`,
      `Post / Designation: ${officerPost}`,
      `One-Time Invite Code: ${inviteCode}`,
      `Valid Until: ${expiresAt}`,
      '',
      'Please complete your registration at the AgroSadhan registration portal using this exact email address and municipality. This invite code can only be used once.',
      '',
      '--',
      'AgroSadhan Municipal Portal',
    ].join('\n');
  },
};

export function renderEmailMetadata(
  templateKey: NotificationTemplateKey,
  params?: NotificationTemplateParams,
): { subject: string; text: string; from: string } {
  const lang = resolveLang(params);
  const text = NOTIFICATION_TEMPLATES[templateKey](params);

  const portalFrom =
    process.env.MAIL_FROM_PORTAL?.trim() ||
    'AgroSadhan Municipal Portal <portal@agrosadhan.gov.np>';
  const supportFrom =
    process.env.MAIL_FROM_SUPPORT?.trim() ||
    'AgroSadhan Support <support@agrosadhan.gov.np>';

  if (templateKey === 'officer_invite') {
    const municipalityName = str(params?.municipalityName);
    const subject =
      lang === 'ne'
        ? `AgroSadhan Municipal Portal: एकपटक मात्र प्रयोग हुने अधिकृत निमन्त्रणा - ${municipalityName}`
        : `AgroSadhan Municipal Portal: One-Time Officer Invite - ${municipalityName}`;
    return {
      subject,
      text,
      from: portalFrom,
    };
  }

  return {
    subject: `AgroSadhan Notification`,
    text,
    from: supportFrom,
  };
}
